interface VercelRequest {
  method?: string;
  url?: string;
  body?: unknown;
  query: Record<string, string | string[] | undefined>;
  headers?: Record<string, string | string[] | undefined>;
}
interface VercelResponse {
  status(code: number): VercelResponse;
  json(body: unknown): VercelResponse;
  send(body: string): VercelResponse;
  setHeader(name: string, value: string): void;
}

import { randomBytes, timingSafeEqual } from 'node:crypto';
import { AppConfigSchema } from '../src/utils/validation.ts';

const GITHUB_API = 'https://api.github.com';
const WORKFLOW = 'build-apk.yml';
const MAX_CONFIG_BYTES = 58_000;

function send(res: VercelResponse, status: number, body: unknown) {
  return res.status(status).json(body);
}

function parseBody(body: unknown): unknown {
  if (typeof body !== 'string') return body;
  try { return JSON.parse(body); } catch { return null; }
}

function isAuthorized(req: VercelRequest): boolean {
  const expected = process.env.BUILD_API_KEY;
  const supplied = req.headers?.['x-build-key'];
  if (!expected || typeof supplied !== 'string') return false;
  const expectedBytes = Buffer.from(expected);
  const suppliedBytes = Buffer.from(supplied);
  return expectedBytes.length === suppliedBytes.length && timingSafeEqual(expectedBytes, suppliedBytes);
}

function githubHeaders(token: string) {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
    'User-Agent': 'webview-maker-vercel',
  };
}

function githubSettings() {
  const token = process.env.GH_TOKEN;
  const repo = process.env.GITHUB_REPO;
  if (!token || !repo || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) {
    throw new Error('Configure GH_TOKEN and GITHUB_REPO in Vercel environment variables.');
  }
  return { token, repo };
}

async function githubJson(url: string, token: string) {
  const response = await fetch(url, { headers: githubHeaders(token) });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`GitHub API returned ${response.status}: ${detail.slice(0, 400)}`);
  }
  return response.json();
}

async function findBuildRun(owner: string, repo: string, token: string, buildId: string) {
  const data = await githubJson(
    `${GITHUB_API}/repos/${owner}/${repo}/actions/workflows/${WORKFLOW}/runs?event=workflow_dispatch&per_page=100`,
    token,
  );
  return (data.workflow_runs || []).find((run: any) =>
    run.display_title === `APK Build: ${buildId}` || run.name === `APK Build: ${buildId}`,
  );
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const route = new URL(req.url || '/', 'https://vercel.invalid').pathname.replace(/^\/api\/?/, '');

  try {
    if (route === 'validate' && req.method === 'POST') {
      const parsed = AppConfigSchema.safeParse(parseBody(req.body));
      if (!parsed.success) {
        return send(res, 400, {
          valid: false,
          errors: parsed.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        });
      }
      return send(res, 200, { valid: true });
    }

    if (route === 'build' && req.method === 'POST') {
      if (!process.env.BUILD_API_KEY) {
        return send(res, 503, { error: 'Server setup incomplete: configure BUILD_API_KEY in Vercel environment variables.' });
      }
      if (!isAuthorized(req)) return send(res, 401, { error: 'Invalid build access key. Enter the BUILD_API_KEY configured in Vercel.' });

      const parsed = AppConfigSchema.safeParse(parseBody(req.body));
      if (!parsed.success) {
        return send(res, 400, { error: 'Configuration validation failed.', issues: parsed.error.issues });
      }

      const config = parsed.data;
      const safeConfig = {
        ...config,
        buildApiKey: undefined,
        githubToken: undefined,
        keystoreBase64: undefined,
        keystorePass: undefined,
        keyPass: undefined,
      };
      const configJson = JSON.stringify(safeConfig);
      if (Buffer.byteLength(configJson, 'utf8') > MAX_CONFIG_BYTES) {
        return send(res, 413, {
          error: 'Build configuration exceeds GitHub workflow input limit (58 KB). Use a remote URL for large web content.',
        });
      }

      const { token, repo } = githubSettings();
      const [owner, repository] = repo.split('/');
      const buildId = `build_${randomBytes(8).toString('hex')}`;
      const dispatch = await fetch(
        `${GITHUB_API}/repos/${owner}/${repository}/actions/workflows/${WORKFLOW}/dispatches`,
        {
          method: 'POST',
          headers: githubHeaders(token),
          body: JSON.stringify({
            ref: process.env.GITHUB_BUILD_REF || 'main',
            inputs: { jobId: buildId, configJson },
          }),
        },
      );

      if (!dispatch.ok) {
        const detail = await dispatch.text();
        return send(res, 502, {
          error: `GitHub workflow dispatch failed (${dispatch.status}). Check GH_TOKEN Actions write permission and workflow enablement. ${detail.slice(0, 300)}`,
        });
      }

      return send(res, 202, {
        buildId,
        status: 'queued',
        provider: 'github',
        message: 'Build queued on GitHub Actions.',
      });
    }

    if (route === 'status' && req.method === 'GET') {
      const buildId = String(req.query.buildId || '');
      if (!/^build_[a-f0-9]{16}$/.test(buildId)) return send(res, 400, { error: 'Invalid buildId.' });

      const { token, repo } = githubSettings();
      const [owner, repository] = repo.split('/');
      const run = await findBuildRun(owner, repository, token, buildId);
      if (!run) return send(res, 404, { error: 'Build run not found yet.' });

      const status = run.status === 'completed'
        ? (run.conclusion === 'success' ? 'success' : 'failed')
        : (run.status === 'in_progress' ? 'running' : 'queued');
      const result: Record<string, unknown> = {
        buildId,
        status,
        progress: status === 'success' ? 100 : status === 'failed' ? 0 : status === 'running' ? 55 : 10,
        logs: [
          `GitHub Actions workflow: ${run.status}`,
          run.conclusion ? `Build result: ${run.conclusion}` : 'Android build is processing.',
        ],
        timestamp: new Date(run.created_at).getTime(),
        provider: 'github',
      };
      if (status === 'success') result.downloadUrl = `/api/download?buildId=${encodeURIComponent(buildId)}`;
      if (status === 'failed') result.error = 'GitHub Actions build failed. Inspect the workflow run logs.';
      return send(res, 200, result);
    }

    if (route === 'download' && req.method === 'GET') {
      const buildId = String(req.query.buildId || '');
      if (!/^build_[a-f0-9]{16}$/.test(buildId)) return res.status(400).send('Invalid buildId.');

      const { token, repo } = githubSettings();
      const [owner, repository] = repo.split('/');
      const run = await findBuildRun(owner, repository, token, buildId);
      if (!run || run.status !== 'completed' || run.conclusion !== 'success') {
        return res.status(404).send('Build artifact is not ready.');
      }

      const artifacts = await githubJson(
        `${GITHUB_API}/repos/${owner}/${repository}/actions/runs/${run.id}/artifacts`,
        token,
      );
      const artifact = (artifacts.artifacts || []).find((item: any) =>
        item.name === `app-release-${buildId}` && !item.expired,
      );
      if (!artifact) return res.status(404).send('Build artifact is missing or expired.');

      const download = await fetch(artifact.archive_download_url, {
        headers: githubHeaders(token),
        redirect: 'manual',
      });
      const location = download.headers.get('location');
      if (download.status < 300 || download.status >= 400 || !location) {
        return res.status(502).send('GitHub artifact download redirect is unavailable.');
      }

      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('Location', location);
      return res.status(302).send('Redirecting to build artifact.');
    }

    return send(res, 404, { error: 'API route not found.' });
  } catch (error) {
    console.error('[vercel-api]', error);
    const message = error instanceof Error ? error.message : 'Unexpected API error.';
    return send(res, 500, { error: message });
  }
}
