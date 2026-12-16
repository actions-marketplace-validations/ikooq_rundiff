/**
 * Which GitHub page a tab shows, decided only from its URL. Run pages reuse the
 * web app's own parser (`parseRunUrl`) and canonical form (`normalizePublicRunUrl`),
 * so the extension accepts exactly the run links RunDiff accepts.
 */
import { parseRunUrl } from '../../src/github/client.js';
import { buildHistoryShareUrl, buildShareUrl, normalizePublicRunUrl } from '../../src/ui/share.js';

export const APP_URL = 'https://ikooq.github.io/rundiff/';
export const REPOSITORY_URL = 'https://github.com/ikooq/rundiff';
export const LINKS = Object.freeze({
  source: `${REPOSITORY_URL}/tree/main/extension`,
  documentation: `${REPOSITORY_URL}/blob/main/extension/README.md`,
  issues: `${REPOSITORY_URL}/issues/new?labels=extension`,
  privacy: `${REPOSITORY_URL}/blob/main/extension/PRIVACY.md`,
  app: APP_URL,
  /** A public run of RunDiff's own checks, to try the extension on. */
  example: 'https://github.com/ikooq/rundiff/actions/runs/49722476415',
});

/** Longer addresses are never run pages and are not parsed. */
export const MAX_PAGE_URL = 2048;
const NAME = /^[A-Za-z0-9_.-]+$/;
const ACTIONS_PATH = /^\/([^/]+)\/([^/]+)\/actions(?:\/workflows\/[^/]+)?\/?$/;
const CHECKS_PATH = /^\/([^/]+)\/([^/]+)\/pull\/([1-9]\d{0,8})\/checks\/?$/;

function parseGithubUrl(href) {
  if (typeof href !== 'string' || !href || href.length > MAX_PAGE_URL) return null;
  let url;
  try { url = new URL(href); } catch { return null; }
  // Exactly github.com over HTTPS: "contains github.com" is not enough.
  if (url.protocol !== 'https:' || url.hostname !== 'github.com' || url.port || url.username || url.password) return null;
  return url;
}

const validName = name => NAME.test(name) && name !== '.' && name !== '..';

/**
 * `{ kind: 'run', repository, runId, attempt, jobId, page, runUrl }` for a run,
 * `{ kind: 'actions', repository }` for an Actions run list, `{ kind: 'checks', repository, pull }`
 * for a pull request's Checks tab, `{ kind: 'other' }`
 * for any other github.com page, and `{ kind: 'foreign' }` elsewhere. Query
 * strings and fragments never change the result.
 */
export function classifyPage(href) {
  const url = parseGithubUrl(href);
  if (!url) return { kind: 'foreign' };
  const page = `https://github.com${url.pathname}`;
  let run = null;
  try { run = parseRunUrl(page); } catch { run = null; }
  if (run) {
    const runUrl = normalizePublicRunUrl(page);
    if (!runUrl) return { kind: 'other' };
    const tail = url.pathname.replace(/\/$/, '');
    const kind = run.jobId !== null ? 'job' : tail.endsWith('/workflow') ? 'workflow' : tail.endsWith('/usage') ? 'usage'
      : run.attempt !== null ? 'attempt' : 'summary';
    return { kind: 'run', page: kind, repository: run.repository, runId: run.runId, attempt: run.attempt, jobId: run.jobId, runUrl };
  }
  const list = url.pathname.match(ACTIONS_PATH);
  if (list && validName(list[1]) && validName(list[2])) return { kind: 'actions', repository: `${list[1]}/${list[2]}` };
  const checks = url.pathname.match(CHECKS_PATH);
  if (checks && validName(checks[1]) && validName(checks[2])) return { kind: 'checks', repository: `${checks[1]}/${checks[2]}`, pull: Number(checks[3]) };
  return { kind: 'other' };
}

/** The canonical run URL for a link or page, or null. */
export function canonicalRunUrl(value) {
  const page = classifyPage(value);
  return page.kind === 'run' ? page.runUrl : null;
}

/** The web app with one run filled in for a history comparison. */
export function appHistoryUrl(runUrl) {
  return buildHistoryShareUrl(APP_URL, runUrl);
}

/** The web app with two runs filled in. */
export function appPairUrl(baselineUrl, candidateUrl) {
  return buildShareUrl(APP_URL, baselineUrl, candidateUrl);
}

/** A short, human label such as "owner/repo · run 123 · attempt 2". */
export function runLabel({ repository, runId, attempt }) {
  return `${repository} · run ${runId}${attempt ? ` · attempt ${attempt}` : ''}`;
}
