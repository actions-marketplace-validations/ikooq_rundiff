/**
 * Answers the extension's api.github.com requests during browser checks, so
 * repeated checks do not spend the anonymous quota of 60 requests an hour.
 *
 * mode 'gh':        the same GET request through the GitHub CLI (`gh api`), with
 *                   the person's own sign-in; answers are cached in `dir` so a
 *                   later run replays identical data. The token stays in `gh`.
 * mode 'live':      requests go to GitHub unchanged (anonymous quota).
 * mode 'offline':   every request fails as if the network were down.
 * mode 'ratelimit': every request gets GitHub's rate-limit answer.
 *
 * Only GET requests to https://api.github.com are handled; others fail.
 */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const run = (file, args) => new Promise((resolve, reject) => {
  execFile(file, args, { maxBuffer: 64 * 1024 * 1024, windowsHide: true }, (error, stdout, stderr) => {
    if (error) reject(Object.assign(error, { stdout, stderr })); else resolve(stdout);
  });
});

export function createReplay({ dir, mode = 'gh' }) {
  const log = [];
  // A request passed on with continueRequest reaches the next intercepting session; log it once.
  const seen = new Set();
  let currentMode = mode;
  async function answer(url) {
    const parsed = new URL(url);
    const apiPath = `${parsed.pathname}${parsed.search}`;
    const file = path.join(dir, `${createHash('sha256').update(apiPath).digest('hex').slice(0, 24)}.json`);
    try { return JSON.parse(await readFile(file, 'utf8')); } catch { /* Not cached yet. */ }
    let result;
    try {
      const body = await run('gh', ['api', '-H', 'Accept: application/vnd.github+json', '-H', 'X-GitHub-Api-Version: 2026-03-10', apiPath]);
      result = { status: 200, body };
    } catch (error) {
      const status = /HTTP (\d{3})/.exec(String(error.stderr))?.[1];
      result = { status: status ? Number(status) : 502, body: error.stdout || JSON.stringify({ message: 'Not Found' }) };
    }
    // Keep only stable answers; a failed CLI call or a server error is retried next time.
    if (result.status === 200 || result.status === 404) {
      await mkdir(dir, { recursive: true });
      await writeFile(file, JSON.stringify({ path: apiPath, ...result }));
    }
    return result;
  }
  return {
    log,
    /** The cached or `gh api` answer for one api.github.com URL: { status, body }. */
    answer,
    setMode(value) { currentMode = value; },
    get mode() { return currentMode; },
    /** Handle Fetch.requestPaused for one session. */
    async handle(send, sessionId, params) {
      const { requestId, request } = params;
      const entry = { url: request.url, method: request.method, mode: currentMode, credentials: request.headers?.Cookie ? 'cookie' : request.headers?.Authorization ? 'authorization' : 'none' };
      const key = params.networkId ?? requestId;
      if (!seen.has(key)) { seen.add(key); log.push(entry); }
      const isApi = request.url.startsWith('https://api.github.com/') && request.method === 'GET';
      if (currentMode === 'live' && isApi) return send('Fetch.continueRequest', { requestId }, sessionId);
      if (!isApi || currentMode === 'offline') return send('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' }, sessionId);
      const headers = [{ name: 'Content-Type', value: 'application/json; charset=utf-8' }, { name: 'Access-Control-Allow-Origin', value: '*' }];
      if (currentMode === 'ratelimit') {
        const reset = Math.floor(Date.now() / 1000) + 1800;
        return send('Fetch.fulfillRequest', { requestId, responseCode: 403, responseHeaders: [...headers,
          { name: 'x-ratelimit-remaining', value: '0' }, { name: 'x-ratelimit-reset', value: String(reset) }],
          body: Buffer.from(JSON.stringify({ message: 'API rate limit exceeded for 0.0.0.0.' })).toString('base64') }, sessionId);
      }
      const result = await answer(request.url);
      entry.status = result.status;
      return send('Fetch.fulfillRequest', { requestId, responseCode: result.status, responseHeaders: headers, body: Buffer.from(result.body).toString('base64') }, sessionId);
    },
  };
}
