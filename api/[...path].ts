import type { VercelRequest, VercelResponse } from '@vercel/node';
import { randomBytes } from 'node:crypto';
import { AppConfigSchema } from '../src/utils/validation.ts';

const GITHUB_API = 'https://api.github.com';
const WORKFLOW = 'build-apk.yml';
const MAX_CONFIG_BYTES = 58_000;

function send(res: VercelResponse, status: number, body: unknown) {
  return res.status(status).json(body);
}

function getConfig(body: unknown): unknown {
  if (typeof body === 'string') {
    try { return JSON.parse(body); } catch { return null; }
  }
  return body;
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
    throw new Error('Server is not configured. Add GH_TOKEN and GITHUB_REPO to Vercel environment variables.');
  }
  return { token, repo };
}

async function githubJson(url: string, token: string) {
  const response = await fetch(url, { headers: githubHeaders(token) });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`GitHub API returned ${response.status}: ${detail.slice(0, 500)}`);
  }
  return response.json();
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const pathname = new URL(req.url || '/', 'https://vercel.invalid').pathname.replace(/^\/api\/?/, '');
  try {
    if (pathname === 'validate' && req.method === 'POST') {
      const parsed = AppConfigSchema.safeParse(getConfig(req.body));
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

    if (pathname === 'build' && req.method === 'POST') {
      const parsed = AppConfigSchema.safeParse(getConfig(req.body));
      if (!parsed.success) {
        return send(res, 400, {
          error: 'Configuration validation failed.',
          issues: parsed.error.issues,
        });
      }

      const config = parsed.data;
      const safeConfig = {
        ...config,
        // Credentials must be configured as GitHub Actions secrets, never sent
        // in workflow_dispatch inputs or stored in browser-visible build state.
        githubToken: undefined,
        keystoreBase64: undefined,
        keystorePass: undefined,
        keyPass: undefined,
      };
      const configJson = JSON.stringify(safeConfig);
      if (Buffer.byteLength(configJson, 'utf8') > MAX_CONFIG_BYTES) {
        return send(res, 413, {
          error: 'This build configuration is too large for GitHub Actions dispatch (maximum 58 KB). Reduce the HTML/assets or use a remote URL for your web content.',
        });
      }

      const { token, repo } = githubSettings();
      const buildId = `build_${randomBytes(8).toString('hex')}`;
      const ref = process.env.GITHUB_BUILD_REF || 'main';
      const [owner, repository] = repo.split('/');
      const dispatch = await fetch(
        `${GITHUB_API}/repos/${owner}/${repository}/actions/workflows/${WORKFLOW}/dispatches`,
        {
          method: 'POST',
          headers: githubHeaders(token),
          body: JSON.stringify({
            ref,
            inputs: { jobId: buildId, configJson },
          }),
        },
      );
      if (!dispatch.ok) {
        const detail = await dispatch.text();
        return send(res, 502, {
          error: `Could not start GitHub Actions build (${dispatch.status}). Check that the workflow exists, is enabled, and GH_TOKEN has Actions write permission. ${detail.slice(0, 350)}`,
        });
      }
      return send(res, 202, {
        buildId,
        status: 'queued',
        provider: 'github',
        message: 'Build queued on GitHub Actions.',
      });
    }

    if (pathname === 'status' && req.method === 'GET') {
      const buildId = String(req.query.buildId || '');
      if (!/^build_[a-f0-9]{16}$/.test(buildId)) {
        return send(res, 400, { error: 'A valid buildId is required.' });
      }
      const { token, repo } = githubSettings();
      const [owner, repository] = repo.split('/');
      const data = await githubJson(
        `${GITHUB_API}/repos/${owner}/${repository}/actions/workflows/${WORKFLOW}/runs?event=workflow_dispatch&per_page=100`,
        token,
      );
      const run = (data.workflow_runs || []).find((item: any) => item.name === `APK Build: ${buildId}`);
      if (!run) return send(res, 404, { error: 'Build not found. It may still be waiting for GitHub to register the workflow run.' });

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
      if (status === 'success') {
        result.downloadUrl = `/api/download?buildId=${encodeURIComponent(buildId)}`;
        result.message = 'Build artifacts are ready. Download the ZIP and extract the APK/AAB.';
      }
      if (status === 'failed') result.error = 'GitHub Actions build failed. Open the workflow run to inspect the job logs.';
      return send(res, 200, result);
    }

    if (pathname === 'download' && req.method === 'GET') {
      const buildId = String(req.query.buildId || '');
      if (!/^build_[a-f0-9]{16}$/.test(buildId)) return res.status(400).send('Invalid buildId.');
      const { token, repo } = githubSettings();
      const [owner, repository] = repo.split('/');
      const runs = await githubJson(
        `${GITHUB_API}/repos/${owner}/${repository}/actions/workflows/${WORKFLOW}/runs?event=workflow_dispatch&per_page=100`,
        token,
      );
      const run = (runs.workflow_runs || []).find((item: any) => item.name === `APK Build: ${buildId}`);
      if (!run || run.status !== 'completed' || run.conclusion !== 'success') {
        return res.status(404).send('Build artifact is not ready.');
      }
      const artifactData = await githubJson(
        `${GITHUB_API}/repos/${owner}/${repository}/actions/runs/${run.id}/artifacts`,
        token,
      );
      const artifact = (artifactData.artifacts || []).find((item: any) => item.name === `app-release-${buildId}` && !item.expired);
      if (!artifact) return res.status(404).send('Build artifact not found or expired.');
      const download = await fetch(artifact.archive_download_url, {
        headers: githubHeaders(token),
        redirect: 'manual',
      });
      const location = download.headers.get('location');
      if (download.status < 300 || download.status >= 400 || !location) {
        return res.status(502).send('GitHub did not provide an artifact download redirect.');
      }
      res.setHeader('Cache-Control', 'private, no-store');
      return res.redirect(302, location);
    }

    return send(res, 404, { error: 'API route not found.' });
  } catch (error) {
    console.error('[api]', error);
    const message = error instanceof Error ? error.message : 'Unexpected server error.';
    return send(res, 500, { error: message });
  }
}
