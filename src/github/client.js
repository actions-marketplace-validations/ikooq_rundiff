import { MAX_ITEMS, normalizeRun } from './snapshot.js';

/**
 * An error that says what went wrong by its kind, never by its wording:
 * 'network' (no answer), 'invalid' (an answer RunDiff cannot use), 'changed'
 * (the run changed while it was read), 'too-large', 'rate-limit', or
 * 'pull-request' (a pasted link to a pull request, not a run). HTTP
 * answers carry their status instead.
 */
export function githubError(kind, message, extra = {}) {
  return Object.assign(new Error(message), { kind, ...extra });
}

/** "07:23 UTC, in about 45 minutes", with the date only when it is not today. */
function resetTime(seconds, now = Date.now()) {
  const at = new Date(seconds * 1000);
  const iso = at.toISOString();
  const clock = `${iso.slice(11, 16)} UTC`;
  const day = iso.slice(0, 10) === new Date(now).toISOString().slice(0, 10) ? clock : `${iso.slice(0, 10)} ${clock}`;
  const minutes = Math.max(1, Math.ceil((at.getTime() - now) / 60000));
  const wait = minutes < 120 ? `${minutes} minute${minutes === 1 ? '' : 's'}` : `${Math.round(minutes / 60)} hours`;
  return `${day}, in about ${wait}`;
}

function rateLimitGuidance(headers) {
  const guidance = [];
  const retryAfter = headers.get('retry-after');
  if (retryAfter && /^\d+$/.test(retryAfter)) {
    const seconds = Number(retryAfter);
    if (Number.isSafeInteger(seconds) && seconds > 0 && seconds <= 604800) {
      guidance.push(`GitHub asks you to wait at least ${seconds} seconds.`);
    }
  }
  if (headers.get('x-ratelimit-remaining') === '0') {
    const reset = headers.get('x-ratelimit-reset');
    if (reset && /^\d+$/.test(reset)) {
      const seconds = Number(reset);
      if (Number.isSafeInteger(seconds) && seconds > Date.now() / 1000 && seconds < 253402300800) {
        guidance.push(`GitHub reports that its primary limit resets at ${resetTime(seconds)}.`);
      }
    }
  }
  return guidance.join(' ');
}

/** A failure that another request may not repeat. */
function transientError(message, kind) {
  return Object.assign(new Error(message), { transient: true }, kind ? { kind } : {});
}

async function requestJson(path, { fetchImpl = globalThis.fetch, signal } = {}) {
  let response;
  try {
    response = await fetchImpl(`https://api.github.com${path}`, {
      headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2026-03-10' },
      credentials: 'omit', referrerPolicy: 'no-referrer',
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(20000)]) : AbortSignal.timeout(20000)
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    // Browsers also land here for a gateway timeout: GitHub sends it without
    // CORS headers, so its status cannot be read.
    throw transientError('Could not reach GitHub, or it did not answer in time. Check your connection, then retry or use the built-in demo.', 'network');
  }
  if (!response.ok) {
    if (response.status === 404) {
      throw Object.assign(new Error('Run or attempt not found. This version supports public repositories only.'), { status: 404 });
    }
    if (response.status === 403 || response.status === 429) {
      let secondaryLimit = false;
      try { secondaryLimit = /secondary rate limit|abuse detection/i.test((await response.json())?.message ?? ''); } catch { /* Status and headers still provide a useful fallback. */ }
      const limited = secondaryLimit || response.status === 429 || response.headers.get('x-ratelimit-remaining') === '0' || response.headers.has('retry-after');
      throw Object.assign(new Error(limited
        ? `GitHub API rate limit reached. ${rateLimitGuidance(response.headers)} Try again later or use the built-in demo or local JSON snapshots. Anonymous access is usually limited to 60 requests per hour per IP address, shared by everyone on the same network or VPN.`.replace(/\s+/g, ' ')
        : 'GitHub denied access. Check that the repository and its Actions runs are public.'),
        // Later requests would fail the same way until the limit resets.
        limited ? { kind: 'rate-limit' } : { status: response.status });
    }
    const message = `GitHub returned HTTP ${response.status}. Try again later.`;
    throw Object.assign([502, 503, 504].includes(response.status) ? transientError(message) : new Error(message), { status: response.status });
  }
  try { return await response.json(); } catch (error) {
    if (signal?.aborted) throw error;
    throw transientError('GitHub returned an incomplete or invalid JSON response. Try again later.', 'invalid');
  }
}

/** Read one GitHub resource, repeating the request once after a transient failure. */
export async function getGithubJson(path, options = {}) {
  try { return await requestJson(path, options); } catch (error) {
    if (!error.transient || options.signal?.aborted) throw error;
    return requestJson(path, options);
  }
}

// GitHub gives up on a response after about ten seconds, and 100 jobs with many
// steps can take that long. Smaller pages of the same list answer sooner.
const JOB_PAGE_SIZES = [100, 50, 25];
const MAX_JOBS = 10000;

/** Share one between the runs of an analysis, so a slow list is learned once. */
export function createJobPaging() {
  return { sizeIndex: 0 };
}

/** Read the jobs after the first `loaded`, with smaller pages when GitHub fails. */
async function fetchJobPage(path, loaded, paging, options) {
  for (;;) {
    const size = JOB_PAGE_SIZES[paging.sizeIndex];
    try {
      return { size, result: await requestJson(`${path}?per_page=${size}&page=${loaded / size + 1}`, options) };
    } catch (error) {
      if (!error.transient || options.signal?.aborted) throw error;
      // Another run of this analysis may have lowered the size meanwhile.
      if (JOB_PAGE_SIZES[paging.sizeIndex] < size) continue;
      if (paging.sizeIndex === JOB_PAGE_SIZES.length - 1) throw error;
      paging.sizeIndex++;
    }
  }
}

/**
 * Jobs and steps the run cache keeps in all: seven runs at the per-run limit,
 * enough for a history (a candidate and five earlier runs) and then the history
 * of the next run, which shares five of them. About 300 bytes each in memory,
 * so about 40 MB (docs/PERFORMANCE.md).
 */
export const MAX_CACHED_ITEMS = 7 * MAX_ITEMS;

/**
 * Remembers, for this page only, what GitHub cannot change any more: the jobs
 * and metadata of a completed attempt, and completed jobs. Listings and a run's
 * latest attempt are always requested again. Nothing is written to storage.
 * `set` takes the jobs and steps a snapshot holds (metadata counts none); the
 * least recently used entries go first once there are more than
 * `maxRuns * 3` entries or more than `maxItems` jobs and steps.
 */
export function createRunCache({ maxRuns = 30, maxItems = MAX_CACHED_ITEMS } = {}) {
  const entries = new Map();
  let items = 0;
  const drop = key => { items -= entries.get(key).items; entries.delete(key); };
  return {
    get(key) {
      const entry = entries.get(key);
      if (entry === undefined) return undefined;
      entries.delete(key);
      entries.set(key, entry);
      return entry.value;
    },
    set(key, value, size = 0) {
      if (entries.has(key)) drop(key);
      // A value larger than the whole cache is not kept, and does not push the others out.
      if (size > maxItems) return;
      entries.set(key, { value, items: size });
      items += size;
      while (entries.size > maxRuns * 3 || items > maxItems) drop(entries.keys().next().value);
    },
  };
}

/** Read a resource that never changes once `isFinal(result)` is true. */
async function getFinal(path, isFinal, { cache, ...options }) {
  const cached = cache?.get(path);
  if (cached !== undefined) return cached;
  const result = await getGithubJson(path, options);
  if (cache && isFinal(result)) cache.set(path, result);
  return result;
}
const isCompleted = value => value?.status === 'completed';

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

/**
 * Read a run's metadata for the attempt a link refers to. A job belongs to one
 * attempt, so after a rerun the link of a failed job must not open the newer
 * attempt. Runs with a single attempt need no extra request.
 */
export async function fetchRunMetadata(value, { fetchImpl = globalThis.fetch, signal, cache = null } = {}) {
  const { repository, runId, attempt, jobId } = parseRunUrl(value);
  const get = path => getGithubJson(path, { fetchImpl, signal });
  // The latest attempt of a run can change; a numbered attempt cannot once it completes.
  const final = path => getFinal(path, isCompleted, { fetchImpl, signal, cache });
  const base = `/repos/${repository}/actions/runs/${runId}`;
  const run = await (attempt === null ? get(base) : final(`${base}/attempts/${attempt}`));
  if (attempt !== null || jobId === null || !(run?.run_attempt > 1)) return run;
  let job;
  try { job = await final(`/repos/${repository}/actions/jobs/${jobId}`); } catch (error) {
    if (error.status !== 404) throw error;
    throw new Error('This run has several attempts, and GitHub no longer finds the linked job. Paste the run link, or add /attempts/1 to choose an attempt.');
  }
  if (job?.id !== jobId || job.run_id !== runId || !Number.isSafeInteger(job.run_attempt) ||
      job.run_attempt < 1 || job.run_attempt > run.run_attempt) {
    throw githubError('invalid', 'GitHub returned inconsistent job metadata.');
  }
  return job.run_attempt === run.run_attempt ? run : final(`${base}/attempts/${job.run_attempt}`);
}

export async function fetchRun(value, { fetchImpl = globalThis.fetch, signal, runMetadata = null, paging = createJobPaging(), cache = null } = {}) {
  const { repository, runId, attempt } = parseRunUrl(value);
  const base = `/repos/${repository}/actions/runs/${runId}`;
  const run = runMetadata ?? await fetchRunMetadata(value, { fetchImpl, signal, cache });
  if (!run || typeof run !== 'object' || Array.isArray(run)) {
    throw githubError('invalid', 'GitHub returned invalid run metadata.');
  }
  const selectedAttempt = attempt ?? run.run_attempt;
  if (run.id !== runId || !Number.isSafeInteger(selectedAttempt) || selectedAttempt < 1 || run.run_attempt !== selectedAttempt) {
    throw githubError('invalid', 'GitHub returned inconsistent run or attempt metadata.');
  }
  // A completed attempt is final, whichever page size read it. The snapshot is
  // kept rather than GitHub's much larger answers, and handed out as a copy.
  const snapshotKey = `${base}/attempts/${selectedAttempt}/snapshot`;
  const cachedSnapshot = run.status === 'completed' ? cache?.get(snapshotKey) : undefined;
  if (cachedSnapshot) return structuredClone(cachedSnapshot);
  const jobs = [];
  let expectedTotal = null;
  const seenIds = new Set();
  let items = 0;
  for (;;) {
    const { size, result } = await fetchJobPage(`${base}/attempts/${selectedAttempt}/jobs`, jobs.length, paging, { fetchImpl, signal });
    if (!result || typeof result !== 'object' || Array.isArray(result) || !Array.isArray(result.jobs) || !Number.isSafeInteger(result.total_count) || result.total_count < 0 || result.jobs.length > size) {
      throw githubError('invalid', 'GitHub returned an invalid jobs page.');
    }
    if (expectedTotal !== null && result.total_count !== expectedTotal) throw githubError('changed', 'Run jobs changed while loading. Retry after the run has completed.');
    expectedTotal = result.total_count;
    if (expectedTotal > MAX_JOBS) throw githubError('too-large', 'This run exceeds the 10,000-job safety limit. Use a smaller run.');
    for (const job of result.jobs) {
      if (seenIds.has(job.id)) throw githubError('invalid', 'GitHub returned duplicate jobs across pages. Retry this comparison.');
      seenIds.add(job.id);
      jobs.push(job);
      items += 1 + (Array.isArray(job?.steps) ? job.steps.length : 0);
    }
    // Stop at the page that crosses the limit, rather than spend the quota on the rest.
    if (items > MAX_ITEMS) throw githubError('too-large', 'This run has more than 20,000 jobs and steps together, the most RunDiff reads. Use a smaller run.');
    if (jobs.length > expectedTotal) throw githubError('invalid', 'GitHub returned inconsistent job counts.');
    if (jobs.length === expectedTotal) {
      let snapshot;
      try { snapshot = normalizeRun(run, jobs, repository); } catch (error) {
        throw githubError('invalid', `GitHub returned run data that RunDiff cannot read: ${error.message}`);
      }
      if (cache && run.status === 'completed' && jobs.every(isCompleted)) cache.set(snapshotKey, structuredClone(snapshot), items);
      return snapshot;
    }
    // Only the last page may be short; the next offset depends on it.
    if (result.jobs.length < size) throw githubError('invalid', 'GitHub returned an incomplete jobs listing. Retry this comparison.');
  }
}
