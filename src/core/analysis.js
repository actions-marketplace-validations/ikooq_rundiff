/**
 * How every RunDiff product turns loaded runs into a result: the web app, the
 * GitHub Action, and (proposed) the browser extension. Keeping the order of
 * notes and options here means the same runs give the same numbers and
 * warnings everywhere; only the wording around them may differ.
 */
import { compareRuns, withMatrixNote, withSearchNote } from './compare.js';
import { analyzeHistory } from './history.js';

/**
 * Two runs, with the search note first (why the baseline is on another branch)
 * and a matrix warning after it, when the product can read workflow files.
 */
export function analyzePair(baseline, candidate, { branchNote = null, matrixWarning = null } = {}) {
  return withSearchNote(withMatrixNote(compareRuns(baseline, candidate), matrixWarning), branchNote);
}

/**
 * A history from what `loadHistory` resolved with. A product may say a note in
 * its own words (`branchNote`, `noBaselineReason`, `rateLimit`); the numbers
 * come from the same runs either way.
 */
export function analyzeLoadedHistory(loaded, { branchNote = loaded.branchNote, noBaselineReason = loaded.noBaselineReason,
  rateLimit = loaded.rateLimit, matrixWarning = null } = {}) {
  return analyzeHistory(loaded.candidate, loaded.baselines, {
    branch: loaded.branch, branchNote, excludedReruns: loaded.excludedReruns, noBaselineReason,
    unavailable: loaded.unavailable, rateLimit, matrixWarning,
  });
}
