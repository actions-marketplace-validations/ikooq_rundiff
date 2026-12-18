import { createJobPaging, fetchRun, fetchRunMetadata, parseRunUrl } from './client.js';
import { NoBaselineError, attemptUrl, checkCandidateRun, findHistoricalSuccessfulRuns, findPreviousSuccessfulRun } from './previous.js';

const aborted = (error, signal) => signal?.aborted || error?.name === 'AbortError';

const REASONS = {
  'rate-limit': 'API rate limit reached',
  network: 'GitHub could not be reached',
  invalid: 'invalid response from GitHub',
  changed: 'its jobs changed while loading',
  'too-large': 'too many jobs and steps to read',
};

/**
 * A short reason for one earlier run that could not be loaded, from the kind
 * the client gave the error. An error of no known kind is not guessed at.
 */
export function unavailableReason(error) {
  if (Object.hasOwn(REASONS, error?.kind ?? '')) return REASONS[error.kind];
  if (error?.status === 404) return 'not found';
  if (error?.status) return `HTTP ${error.status}`;
  return 'could not be loaded';
}

/**
 * Load a candidate, then discover and load its earlier successes. Run metadata
 * is reused, so each snapshot costs only its job pages. Without a usable
 * baseline, or when no job of the candidate started, the candidate is shown
 * alone with the reason.
 *
 * An earlier run that cannot be loaded is reported in `unavailable` instead of
 * ending the analysis. After a rate-limit answer, no further run is requested.
 * Errors about the candidate itself, cancellation, and discovery still reject.
 */
export async function loadHistory(candidateUrl, { fetchImpl = globalThis.fetch, signal, cache = null, onProgress = () => {} } = {}) {
  const paging = createJobPaging();
  const alone = (candidate, noBaselineReason) => ({ candidate, baselines: [], branch: null, branchNote: null, excludedReruns: 0, noBaselineReason, unavailable: [], rateLimit: null });
  // The pasted run comes first: if no job started, earlier runs cannot be compared with it.
  onProgress({ stage: 'candidate' });
  const metadata = checkCandidateRun(await fetchRunMetadata(candidateUrl, { fetchImpl, signal, cache }), candidateUrl);
  const { repository } = parseRunUrl(candidateUrl);
  const candidate = await fetchRun(attemptUrl(repository, metadata.id, metadata.run_attempt), { fetchImpl, signal, paging, cache, runMetadata: metadata });
  if (!candidate.jobs.length) {
    return alone(candidate, `No job started in this run${candidate.conclusion ? ` (${candidate.conclusion})` : ''}, so there is nothing to compare with earlier runs.`);
  }
  onProgress({ stage: 'discovery' });
  let found;
  try { found = await findHistoricalSuccessfulRuns(candidateUrl, { fetchImpl, signal, cache, candidateRun: metadata }); } catch (error) {
    if (!(error instanceof NoBaselineError)) throw error;
    return alone(candidate, error.message);
  }
  const total = found.baselineUrls.length;
  const loaded = new Array(total).fill(null);
  const unavailable = [];
  let rateLimit = null;
  let settled = 0;
  onProgress({ stage: 'history', done: 0, total });
  const loadOne = async index => {
    const runId = found.baselineRuns[index]?.id ?? null;
    if (rateLimit) {
      unavailable.push({ index, runId, reason: 'not requested after the API rate limit was reached' });
    } else {
      try {
        loaded[index] = await fetchRun(found.baselineUrls[index], { fetchImpl, signal, paging, cache, runMetadata: found.baselineRuns[index] });
      } catch (error) {
        if (aborted(error, signal)) throw error;
        if (error?.kind === 'rate-limit') rateLimit ??= error.message;
        unavailable.push({ index, runId, reason: unavailableReason(error) });
      }
    }
    onProgress({ stage: 'history', done: ++settled, total });
  };
  // Two at a time, as before: enough to overlap slow answers, gentle on the quota.
  for (let index = 0; index < total; index += 2) {
    signal?.throwIfAborted();
    await Promise.all([index, index + 1].filter(item => item < total).map(loadOne));
  }
  unavailable.sort((a, b) => a.index - b.index);
  const baselines = loaded.filter(Boolean);
  const report = unavailable.map(({ runId, reason }) => ({ runId, reason }));
  const base = { candidate, branch: found.branch, branchNote: found.branchNote, excludedReruns: found.excludedReruns, unavailable: report, rateLimit };
  if (!baselines.length) {
    return { ...base, baselines, noBaselineReason: `None of the ${total} earlier successful run${total === 1 ? '' : 's'} could be loaded (${[...new Set(report.map(item => item.reason))].join('; ')}). This run is shown on its own.` };
  }
  return { ...base, baselines, noBaselineReason: null };
}

/** Discover and load the nearest earlier success with its candidate. */
export async function loadPrevious(candidateUrl, { fetchImpl = globalThis.fetch, signal, cache = null, onProgress = () => {} } = {}) {
  const paging = createJobPaging();
  onProgress({ stage: 'discovery' });
  let found;
  try { found = await findPreviousSuccessfulRun(candidateUrl, { fetchImpl, signal, cache }); } catch (error) {
    if (error instanceof NoBaselineError && error.candidateRun?.status === 'completed') {
      throw Object.assign(new Error(`${error.message} To see this run on its own, choose Compare with history.`), { noBaseline: true });
    }
    throw error;
  }
  onProgress({ stage: 'pair' });
  const [baseline, candidate] = await Promise.all([
    fetchRun(found.baselineUrl, { fetchImpl, signal, paging, cache, runMetadata: found.baselineRun }).catch(error => {
      if (aborted(error, signal)) throw error;
      // Say which run failed: the one that was pasted loaded fine.
      throw Object.assign(new Error(`Could not load the previous successful run #${found.baselineRun?.id ?? ''}: ${error.message}`), { kind: error.kind, status: error.status, advice: error.advice });
    }),
    fetchRun(found.candidateUrl, { fetchImpl, signal, paging, cache, runMetadata: found.candidateRun }),
  ]);
  return { baseline, candidate, branchNote: found.branchNote, baselineUrl: found.baselineUrl, candidateUrl: found.candidateUrl };
}
