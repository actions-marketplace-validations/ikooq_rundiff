import { createJobPaging, fetchRun } from './client.js';
import { NoBaselineError, findHistoricalSuccessfulRuns, findPreviousSuccessfulRun } from './previous.js';

const aborted = (error, signal) => signal?.aborted || error?.name === 'AbortError';

/** A short reason for one earlier run that could not be loaded. */
function unavailableReason(error) {
  if (error?.kind === 'rate-limit') return 'API rate limit reached';
  if (error?.status === 404) return 'not found';
  if (error?.status) return `HTTP ${error.status}`;
  if (/invalid|inconsistent|incomplete|duplicate|changed/i.test(error?.message ?? '')) return 'invalid response from GitHub';
  return 'GitHub could not be reached';
}

/**
 * Discover and load a candidate with its earlier successes. Run metadata from
 * discovery is reused, so each snapshot costs only its job pages. Without a
 * usable baseline, the candidate is still loaded with the reason.
 *
 * An earlier run that cannot be loaded is reported in `unavailable` instead of
 * ending the analysis. After a rate-limit answer, no further run is requested.
 * Errors about the candidate itself, cancellation, and discovery still reject.
 */
export async function loadHistory(candidateUrl, { fetchImpl = globalThis.fetch, signal, cache = null, onProgress = () => {} } = {}) {
  const paging = createJobPaging();
  onProgress({ stage: 'discovery' });
  let found;
  try { found = await findHistoricalSuccessfulRuns(candidateUrl, { fetchImpl, signal, cache }); } catch (error) {
    if (!(error instanceof NoBaselineError)) throw error;
    onProgress({ stage: 'candidate' });
    const candidate = await fetchRun(error.candidateUrl, { fetchImpl, signal, paging, cache, runMetadata: error.candidateRun });
    return { candidate, baselines: [], branch: null, branchNote: null, excludedReruns: 0, noBaselineReason: error.message, unavailable: [], rateLimit: null };
  }
  onProgress({ stage: 'candidate' });
  const candidate = await fetchRun(found.candidateUrl, { fetchImpl, signal, paging, cache, runMetadata: found.candidateRun });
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
      throw new Error(`${error.message} To see this run on its own, choose Compare with history.`);
    }
    throw error;
  }
  onProgress({ stage: 'pair' });
  const [baseline, candidate] = await Promise.all([
    fetchRun(found.baselineUrl, { fetchImpl, signal, paging, cache, runMetadata: found.baselineRun }).catch(error => {
      if (aborted(error, signal)) throw error;
      // Say which run failed: the one that was pasted loaded fine.
      throw Object.assign(new Error(`Could not load the previous successful run #${found.baselineRun?.id ?? ''}: ${error.message}`), { kind: error.kind, status: error.status });
    }),
    fetchRun(found.candidateUrl, { fetchImpl, signal, paging, cache, runMetadata: found.candidateRun }),
  ]);
  return { baseline, candidate, branchNote: found.branchNote, baselineUrl: found.baselineUrl, candidateUrl: found.candidateUrl };
}
