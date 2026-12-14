import { fetchRun } from './client.js';
import { findHistoricalSuccessfulRuns, findPreviousSuccessfulRun } from './previous.js';

/**
 * Discover and load a candidate with its earlier successes. Run metadata from
 * discovery is reused, so each snapshot costs only its job pages.
 */
export async function loadHistory(candidateUrl, { fetchImpl = globalThis.fetch, signal } = {}) {
  const found = await findHistoricalSuccessfulRuns(candidateUrl, { fetchImpl, signal });
  const candidate = await fetchRun(found.candidateUrl, { fetchImpl, signal, runMetadata: found.candidateRun });
  const baselines = [];
  for (let index = 0; index < found.baselineUrls.length; index += 2) {
    baselines.push(...await Promise.all(found.baselineUrls.slice(index, index + 2).map((url, offset) =>
      fetchRun(url, { fetchImpl, signal, runMetadata: found.baselineRuns[index + offset] }))));
  }
  return { candidate, baselines, branch: found.branch, branchNote: found.branchNote, excludedReruns: found.excludedReruns };
}

/** Discover and load the nearest earlier success with its candidate. */
export async function loadPrevious(candidateUrl, { fetchImpl = globalThis.fetch, signal } = {}) {
  const found = await findPreviousSuccessfulRun(candidateUrl, { fetchImpl, signal });
  const [baseline, candidate] = await Promise.all([
    fetchRun(found.baselineUrl, { fetchImpl, signal, runMetadata: found.baselineRun }),
    fetchRun(found.candidateUrl, { fetchImpl, signal, runMetadata: found.candidateRun }),
  ]);
  return { baseline, candidate, branchNote: found.branchNote, baselineUrl: found.baselineUrl, candidateUrl: found.candidateUrl };
}
