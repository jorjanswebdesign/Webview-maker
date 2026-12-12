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

import { randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { AppConfigSchema } from '../src/utils/validation.ts';

const GITHUB_API = 'https://api.github.com';
const WORKFLOW = 'build-apk.yml';
const MAX_CONFIG_BYTES = 58_000;
const README_URL = 'https://github.com/jorjanswebdesign/Webview-maker#deploy-to-vercel';
const DEMO_LIMIT = 3;
const DEMO_WINDOW_MS = 60 * 60 * 1000;

function send(res: VercelResponse, status: number, body: unknown) {
  return res.status(status).json(body);
}
function parseBody(body: unknown): any {
  if (typeof body !== 'string') return body;
  try { return JSON.parse(body); } catch { return null; }
}
function header(req: VercelRequest, name: string): string {
  const value = req.headers?.[name.toLowerCase()];
  return typeof value === 'string' ? value.trim() : '';
}
function isAuthorized(req: VercelRequest): boolean {
  const expected = process.env.BUILD_API_KEY;
  const supplied = header(req, 'x-build-key');
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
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
function validRepo(repo: string) {
  return /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo) && !repo.includes('..');
}
function requestGithub(req: VercelRequest, mode: string) {
  const userToken = header(req, 'x-github-token');
  const userRepo = header(req, 'x-github-repo');
  if (userToken || userRepo) {
    if (!userToken || !userRepo || !validRepo(userRepo)) {
      throw new Error('For your own GitHub worker, provide both a valid owner/repo and a GitHub token.');
    }
    if (mode === 'demo') throw new Error('Demo builds use the hosted demo worker. Remove custom GitHub credentials or choose Production.');
    return { token: userToken, repo: userRepo, source: 'user' as const };
  }
  const token = process.env.GH_TOKEN || '';
  const repo = process.env.GITHUB_REPO || '';
  const missing = [!token && 'GH_TOKEN', !repo && 'GITHUB_REPO'].filter(Boolean);
  if (missing.length || !validRepo(repo)) {
    throw new Error(`Server build worker is not configured. Missing or invalid: ${missing.join(', ') || 'GITHUB_REPO'}. The site owner must configure these Vercel environment variables. See Deploy to Vercel: ${README_URL}`);
  }
  return { token, repo, source: 'server' as const };
}
async function githubJson(url: string, token: string) {
  const response = await fetch(url, { headers: githubHeaders(token) });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 300);
    throw new Error(`GitHub API returned ${response.status}: ${detail}`);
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
async function allowDemo(req: VercelRequest): Promise<{ allowed: boolean; retryAfter?: number }> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!redisUrl || !redisToken) {
    throw new Error(`Public demo builds are not enabled yet. The site owner must configure UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN for reliable rate limiting. See Deploy to Vercel: ${README_URL}`);
  }
  const forwarded = header(req, 'x-forwarded-for').split(',')[0].trim();
  const ip = header(req, 'x-real-ip') || forwarded || 'unknown';
  const key = createHash('sha256').update(ip).digest('hex');
  const now = Date.now();
  const redisKey = `webview-maker:demo:${key}:${Math.floor(now / DEMO_WINDOW_MS)}`;
  const response = await fetch(`${redisUrl.replace(/\/$/, '')}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${redisToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify([['INCR', redisKey], ['EXPIRE', redisKey, 3600]]),
  });
  if (!response.ok) throw new Error('Demo rate-limit service is temporarily unavailable. Please try again later.');
  const results = await response.json() as any[];
  const count = Number(results?.[0]?.result || 0);
  return count <= DEMO_LIMIT
    ? { allowed: true }
    : { allowed: false, retryAfter: 3600 - Math.floor((now % DEMO_WINDOW_MS) / 1000) };
}
function buildError(error: unknown) {
  const message = error instanceof Error ? error.message : 'Unexpected API error.';
  return { error: message, helpUrl: README_URL };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const route = new URL(req.url || '/', 'https://vercel.invalid').pathname.replace(/^\/api\/?/, '');
  try {
    if (route === 'validate' && req.method === 'POST') {
      const parsed = AppConfigSchema.safeParse(parseBody(req.body));
      if (!parsed.success) return send(res, 400, { valid: false, errors: parsed.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })) });
      return send(res, 200, { valid: true });
    }

    if (route === 'build' && req.method === 'POST') {
      const body = parseBody(req.body);
      const configInput = body?.config || body;
      const mode = body?.mode === 'demo' ? 'demo' : 'production';
      if (mode !== 'demo' && !header(req, 'x-github-token')) {
        if (!process.env.BUILD_API_KEY) return send(res, 503, { error: `Hosted production builds are not configured: BUILD_API_KEY is missing. The site owner must also set GH_TOKEN and GITHUB_REPO for the hosted worker. See Deploy to Vercel: ${README_URL}`, helpUrl: README_URL });
        if (!isAuthorized(req)) return send(res, 401, { error: 'Invalid production access key. Enter the owner-provided BUILD_API_KEY or use your own GitHub token and repository.' });
      }
      const parsed = AppConfigSchema.safeParse(configInput);
      if (!parsed.success) return send(res, 400, { error: 'Configuration validation failed.', issues: parsed.error.issues });
      const config = parsed.data;
      if (mode === 'demo') {
        const limit = await allowDemo(req);
        if (!limit.allowed) {
          res.setHeader('Retry-After', String(limit.retryAfter || 3600));
          return send(res, 429, { error: 'Demo limit reached: up to 3 builds per hour per IP. Please wait before trying again.' });
        }
        config.outputFormat = 'apk';
      }
      const safeConfig = { ...config, demoMode: mode === 'demo', buildApiKey: undefined, githubToken: undefined, githubRepo: undefined, keystoreBase64: undefined, keystorePass: undefined, keyPass: undefined };
      const configJson = JSON.stringify(safeConfig);
      if (Buffer.byteLength(configJson, 'utf8') > MAX_CONFIG_BYTES) {
        return send(res, 413, { error: 'Build configuration exceeds the 58 KB GitHub workflow input limit. Use a remote HTTPS URL for large web content.' });
      }
      const { token, repo } = requestGithub(req, mode);
      const [owner, repository] = repo.split('/');
      const buildId = `build_${randomBytes(8).toString('hex')}`;
      const dispatch = await fetch(`${GITHUB_API}/repos/${owner}/${repository}/actions/workflows/${WORKFLOW}/dispatches`, {
        method: 'POST',
        headers: githubHeaders(token),
        body: JSON.stringify({
          ref: mode === 'demo' ? (process.env.GITHUB_BUILD_REF || 'main') : (header(req, 'x-github-ref') || process.env.GITHUB_BUILD_REF || 'main'),
          inputs: { jobId: buildId, configJson, demoMode: mode === 'demo' ? 'true' : 'false' },
        }),
      });
      if (!dispatch.ok) {
        const detail = (await dispatch.text()).slice(0, 300);
        return send(res, 502, { error: `GitHub workflow dispatch failed (${dispatch.status}). Check that the selected repository contains an enabled build-apk.yml workflow and that the token has Actions: write and Contents: read. ${detail}` });
      }
      return send(res, 202, { buildId, status: 'queued', provider: 'github', mode, repo, message: mode === 'demo' ? 'Demo build queued. It uses a temporary signing key and is for testing only.' : 'Production build queued on GitHub Actions.' });
    }

    if (route === 'status' && req.method === 'GET') {
      const buildId = String(req.query.buildId || '');
      if (!/^build_[a-f0-9]{16}$/.test(buildId)) return send(res, 400, { error: 'Invalid buildId.' });
      const mode = header(req, 'x-build-mode') || 'production';
      const { token, repo } = requestGithub(req, mode);
      const [owner, repository] = repo.split('/');
      const run = await findBuildRun(owner, repository, token, buildId);
      if (!run) return send(res, 404, { error: 'Build run not found yet. Refresh in a few seconds.' });
      const status = run.status === 'completed' ? (run.conclusion === 'success' ? 'success' : 'failed') : (run.status === 'in_progress' ? 'running' : 'queued');
      const result: Record<string, unknown> = {
        buildId, status, progress: status === 'success' ? 100 : status === 'failed' ? 0 : status === 'running' ? 55 : 10,
        logs: [`GitHub Actions workflow: ${run.status}`, run.conclusion ? `Build result: ${run.conclusion}` : 'Android build is processing.'],
        timestamp: new Date(run.created_at).getTime(), provider: 'github', mode,
      };
      if (status === 'success') {
        result.downloadUrl = `/api/download?buildId=${encodeURIComponent(buildId)}`;
        result.projectZipUrl = `/api/download?buildId=${encodeURIComponent(buildId)}&kind=project`;
      }
      if (status === 'failed') result.error = 'GitHub Actions build failed. Open the workflow run in the selected repository to inspect logs.';
      return send(res, 200, result);
    }

    if (route === 'download' && req.method === 'GET') {
      const buildId = String(req.query.buildId || '');
      if (!/^build_[a-f0-9]{16}$/.test(buildId)) return res.status(400).send('Invalid buildId.');
      const mode = header(req, 'x-build-mode') || 'production';
      const { token, repo } = requestGithub(req, mode);
      const [owner, repository] = repo.split('/');
      const run = await findBuildRun(owner, repository, token, buildId);
      if (!run || run.status !== 'completed' || run.conclusion !== 'success') return res.status(404).send('Build artifact is not ready.');
      const artifacts = await githubJson(`${GITHUB_API}/repos/${owner}/${repository}/actions/runs/${run.id}/artifacts`, token);
      const kind = String(req.query.kind || 'app');
      const artifactName = kind === 'project' ? `android-studio-project-${buildId}` : `app-release-${buildId}`;
      const artifact = (artifacts.artifacts || []).find((item: any) => item.name === artifactName && !item.expired);
      if (!artifact) return res.status(410).send('Build artifact is missing or expired. GitHub retains it for seven days; rebuild to create a new artifact.');
      const download = await fetch(artifact.archive_download_url, { headers: githubHeaders(token), redirect: 'manual' });
      const location = download.headers.get('location');
      if (download.status < 300 || download.status >= 400 || !location) return res.status(502).send('GitHub artifact download redirect is unavailable.');
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('Location', location);
      return res.status(302).send('Redirecting to build artifact.');
    }
    return send(res, 404, { error: 'API route not found.' });
  } catch (error) {
    const payload = buildError(error);
    const status = payload.error.includes('not configured') || payload.error.includes('not enabled yet') ? 503 : 500;
    return send(res, status, payload);
  }
}
