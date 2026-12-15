import { createJobPaging, fetchRun } from './client.js';
import { NoBaselineError, findHistoricalSuccessfulRuns, findPreviousSuccessfulRun } from './previous.js';

/**
 * Discover and load a candidate with its earlier successes. Run metadata from
 * discovery is reused, so each snapshot costs only its job pages. Without a
 * usable baseline, the candidate is still loaded with the reason.
 */
export async function loadHistory(candidateUrl, { fetchImpl = globalThis.fetch, signal, cache = null } = {}) {
  const paging = createJobPaging();
  let found;
  try { found = await findHistoricalSuccessfulRuns(candidateUrl, { fetchImpl, signal, cache }); } catch (error) {
    if (!(error instanceof NoBaselineError)) throw error;
    const candidate = await fetchRun(error.candidateUrl, { fetchImpl, signal, paging, cache, runMetadata: error.candidateRun });
    return { candidate, baselines: [], branch: null, branchNote: null, excludedReruns: 0, noBaselineReason: error.message };
  }
  const candidate = await fetchRun(found.candidateUrl, { fetchImpl, signal, paging, cache, runMetadata: found.candidateRun });
  const baselines = [];
  for (let index = 0; index < found.baselineUrls.length; index += 2) {
    baselines.push(...await Promise.all(found.baselineUrls.slice(index, index + 2).map((url, offset) =>
      fetchRun(url, { fetchImpl, signal, paging, cache, runMetadata: found.baselineRuns[index + offset] }))));
  }
  return { candidate, baselines, branch: found.branch, branchNote: found.branchNote, excludedReruns: found.excludedReruns,
    noBaselineReason: null };
}

/** Discover and load the nearest earlier success with its candidate. */
export async function loadPrevious(candidateUrl, { fetchImpl = globalThis.fetch, signal, cache = null } = {}) {
  const paging = createJobPaging();
  let found;
  try { found = await findPreviousSuccessfulRun(candidateUrl, { fetchImpl, signal, cache }); } catch (error) {
    if (error instanceof NoBaselineError && error.candidateRun?.status === 'completed') {
      throw new Error(`${error.message} To see this run on its own, choose Compare with history.`);
    }
    throw error;
  }
  const [baseline, candidate] = await Promise.all([
    fetchRun(found.baselineUrl, { fetchImpl, signal, paging, cache, runMetadata: found.baselineRun }),
    fetchRun(found.candidateUrl, { fetchImpl, signal, paging, cache, runMetadata: found.candidateRun }),
  ]);
  return { baseline, candidate, branchNote: found.branchNote, baselineUrl: found.baselineUrl, candidateUrl: found.candidateUrl };
}
