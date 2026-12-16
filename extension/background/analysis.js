/**
 * Analyses the background worker can run, built from the web app's loaders.
 * Each takes a run URL that already passed `validatePortMessage`; GitHub API
 * paths are built by `src/github/` from the parsed run, never taken from a page.
 */
import { compareRuns, withMatrixNote, withSearchNote } from '../../src/core/compare.js';
import { analyzeHistory } from '../../src/core/history.js';
import { createJobPaging, createRunCache, fetchRun, getGithubJson, parseRunUrl } from '../../src/github/client.js';
import { loadHistory, loadPrevious } from '../../src/github/load.js';
import { MAX_ITEMS } from '../../src/github/snapshot.js';
import { createWorkflowFiles, historyMatrixCheck, pairMatrixCheck } from '../../src/github/workflow-file.js';
import { buildHistoryView, buildPairView } from '../shared/view-model.js';

/** Plain words for each loading stage, as on the web page. */
export function describeProgress({ stage, done, total } = {}) {
  if (stage === 'candidate') return 'Reading the run and its jobs.';
  if (stage === 'discovery') return 'Finding earlier successful runs.';
  if (stage === 'history') return done < total ? `Loading earlier runs: ${done} of ${total} done.` : 'Analyzing timing data.';
  if (stage === 'pair') return 'Loading the jobs of both runs.';
  if (stage === 'workflow') return 'Reading the workflow file.';
  return 'Comparing runs.';
}

/**
 * Completed attempts do not change, so the analyses of one worker lifetime
 * share them. Smaller than the web page's cache: three runs at the item limit.
 */
export function createAnalysisCache() {
  return createRunCache({ maxRuns: 12, maxItems: 3 * MAX_ITEMS });
}

/**
 * Workflow files for the optional matrix check, read from raw.githubusercontent.com
 * with the web app's rules (credential-free, 1 MiB cap, 10 s timeout, cached per
 * commit). `null` when the check is off: then no file is read.
 */
export function createMatrixFiles({ fetchImpl = globalThis.fetch } = {}) {
  return createWorkflowFiles({ fetchImpl, maxFiles: 20 });
}

/** Run one analysis and return the panel view. `matrixFiles` turns on the matrix check. */
export async function runAnalysis({ mode, url, baseline = null, swap = false, baselineUrl = null }, { fetchImpl = globalThis.fetch, signal, cache, matrixFiles = null, onProgress = () => {} }) {
  const pairWarning = async (left, right) => {
    if (!matrixFiles) return null;
    onProgress({ stage: 'workflow' });
    return pairMatrixCheck(left, right, { files: matrixFiles, signal });
  };
  if (mode === 'history') {
    const loaded = await loadHistory(url, { fetchImpl, signal, cache, onProgress });
    let matrixWarning = null;
    // As on the web page: with no earlier run there is nothing to compare the workflow file with.
    if (matrixFiles && loaded.baselines.length) {
      onProgress({ stage: 'workflow' });
      matrixWarning = (await historyMatrixCheck(loaded.candidate, loaded.baselines, { files: matrixFiles, signal })).warning;
    }
    const history = analyzeHistory(loaded.candidate, loaded.baselines, {
      branch: loaded.branch, branchNote: loaded.branchNote, excludedReruns: loaded.excludedReruns,
      noBaselineReason: loaded.noBaselineReason, unavailable: loaded.unavailable, rateLimit: loaded.rateLimit, matrixWarning,
    });
    return buildHistoryView(history);
  }
  if (mode === 'previous') {
    const loaded = await loadPrevious(url, { fetchImpl, signal, cache, onProgress });
    const matrixWarning = await pairWarning(loaded.baseline, loaded.candidate);
    const comparison = withSearchNote(withMatrixNote(compareRuns(loaded.baseline, loaded.candidate), matrixWarning), loaded.branchNote);
    return buildPairView(comparison, { source: 'previous', branchNote: loaded.branchNote });
  }
  if (mode === 'pair') {
    // Two runs the person selected on a run list; validatePortMessage made both canonical and different.
    if (!baselineUrl || baselineUrl === url) throw Object.assign(new Error('Choose two different runs to compare.'), { kind: 'same-run' });
    onProgress({ stage: 'pair' });
    const paging = createJobPaging();
    const [baselineRun, candidateRun] = await Promise.all([
      fetchRun(baselineUrl, { fetchImpl, signal, paging, cache }),
      fetchRun(url, { fetchImpl, signal, paging, cache }),
    ]);
    const matrixWarning = await pairWarning(baselineRun, candidateRun);
    return buildPairView(withMatrixNote(compareRuns(baselineRun, candidateRun), matrixWarning), { source: 'selected' });
  }
  if (mode === 'baseline') {
    if (!baseline?.url) throw Object.assign(new Error('Save a baseline on another run first, then compare this run with it.'), { kind: 'no-baseline' });
    const [left, right] = swap ? [url, baseline.url] : [baseline.url, url];
    if (left === right) throw Object.assign(new Error('This run is the saved baseline. Open another run to compare it with.'), { kind: 'same-run' });
    onProgress({ stage: 'pair' });
    const paging = createJobPaging();
    const [baselineRun, candidateRun] = await Promise.all([
      fetchRun(left, { fetchImpl, signal, paging, cache }),
      fetchRun(right, { fetchImpl, signal, paging, cache }),
    ]);
    const matrixWarning = await pairWarning(baselineRun, candidateRun);
    return buildPairView(withMatrixNote(compareRuns(baselineRun, candidateRun), matrixWarning), { source: swap ? 'swapped' : 'baseline' });
  }
  throw new Error('Unknown analysis mode.');
}

/**
 * Whether GitHub says a repository is public, asked anonymously. A private
 * repository answers 404 to an anonymous request, exactly like a missing one.
 */
export async function isPublicRepository(runUrl, { fetchImpl = globalThis.fetch, signal } = {}) {
  const { repository } = parseRunUrl(runUrl);
  try {
    const metadata = await getGithubJson(`/repos/${repository}`, { fetchImpl, signal });
    return metadata?.private === false && metadata.full_name?.toLowerCase() === repository.toLowerCase();
  } catch (error) {
    if (error?.status === 404) return false;
    throw error;
  }
}

/** A short title and message for an error, chosen by its kind, never by its wording. */
export function describeError(error) {
  const kind = typeof error?.kind === 'string' ? error.kind : error?.status ? `http-${error.status}` : 'other';
  const message = String(error?.message ?? 'Something went wrong.')
    // The web app's advice about its offline demo does not apply on GitHub.
    .replace(/ or use the built-in demo or local JSON snapshots/g, '')
    .replace(/, then retry or use the built-in demo/g, ', then retry')
    .slice(0, 900);
  const titles = {
    'rate-limit': 'GitHub API limit reached',
    network: 'GitHub could not be reached',
    invalid: 'GitHub returned data RunDiff cannot read',
    changed: 'The run changed while loading',
    'too-large': 'This run is too large',
    'no-baseline': 'No saved baseline',
    'same-run': 'Same run',
    'http-404': 'Run not found or not public',
    'http-403': 'GitHub denied access',
  };
  const retry = !['too-large', 'no-baseline', 'same-run', 'http-404'].includes(kind);
  if (kind === 'http-404') {
    return { kind, retry, title: titles[kind], message: 'GitHub did not return this run to an anonymous request. RunDiff reads public repositories only; private repositories are not supported and nothing about them is sent anywhere.' };
  }
  return { kind, retry, title: titles[kind] ?? (error?.noBaseline ? 'No earlier success to compare with' : 'Could not analyze this run'), message };
}
