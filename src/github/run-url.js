/**
 * The run links RunDiff accepts. Kept apart from the REST client so that code
 * which only reads links, such as the browser extension's content script,
 * loads no request or snapshot code.
 */
import { githubError } from './errors.js';

const RUN_PATH = /^\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/actions\/runs\/(\d+)(?:\/attempts\/(\d+))?(?:\/job\/(\d+)|\/workflow|\/usage)?\/?$/;

/**
 * Accepts the pages of one run: its summary, an attempt, a job, the workflow
 * file, and usage. `jobId` is null unless the link names a job.
 */
export function parseRunUrl(value) {
  let url;
  try { url = new URL(value.trim()); } catch { throw new Error('Enter a full GitHub Actions run URL.'); }
  if (url.protocol !== 'https:' || url.hostname !== 'github.com' || url.port || url.username || url.password) {
    throw new Error('Use an HTTPS run URL on github.com without credentials or a custom port.');
  }
  if (/^\/[^/]+\/[^/]+\/pull\/\d+(?:\/|$)/.test(url.pathname)) {
    throw githubError('pull-request', 'This link opens a pull request, which can have many runs. Open one of its checks on GitHub and paste that link.');
  }
  const match = url.pathname.match(RUN_PATH);
  if (!match || ['.', '..'].includes(match[1]) || ['.', '..'].includes(match[2])) {
    throw new Error('Expected https://github.com/owner/repo/actions/runs/123, optionally /attempts/2 or /job/456.');
  }
  const runId = Number(match[3]);
  const attempt = match[4] ? Number(match[4]) : null;
  const jobId = match[5] ? Number(match[5]) : null;
  if (!Number.isSafeInteger(runId) || runId < 1 || [attempt, jobId].some(id => id !== null && (!Number.isSafeInteger(id) || id < 1))) {
    throw new Error('Run, attempt, and job IDs must be positive safe integers.');
  }
  return { repository: `${match[1]}/${match[2]}`, runId, attempt, jobId };
}
