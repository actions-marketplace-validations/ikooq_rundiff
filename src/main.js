import { analyzeLoadedHistory, analyzePair } from './core/analysis.js';
import { evaluateBudget } from './core/budgets.js';
import { parseBudgetParams } from './ui/budget-params.js';
import { mountApp } from './ui/app.js';
import { createJobPaging, createRunCache, fetchRun, messageWithAdvice } from './github/client.js';
import { createWorkflowFiles, historyMatrixCheck, pairMatrixCheck } from './github/workflow-file.js';

// Completed runs do not change, so the analyses of one visit share what they read.
const runCache = createRunCache();
// Workflow files at a commit never change; they are read from raw.githubusercontent.com, outside the API quota.
const workflowFiles = createWorkflowFiles();
import { loadHistory, loadPrevious } from './github/load.js';
import { importSnapshot } from './github/snapshot.js';
import { createDemo, createFailureDemo, createHistoryDemo, isSyntheticDemoUrl } from './samples/demo.js';
import { mountThemeSwitch } from './ui/theme.js';
import { renderReport, renderHistoryReport, downloadFile } from './io/report.js';
import { renderHistoryMarkdownSummary, renderMarkdownSummary } from './io/markdown.js';
import { renderComparisonImage, renderHistoryImage, svgToPngBlob } from './io/image.js';

let result = null;
let historyResult = null;
// Snapshots behind the last history, kept in memory so one baseline can be
// replayed without spending more API requests.
let historySession = null;
let requestNumber = 0;
let activeController;

/** Plain words for each loading stage. There is no percentage: the work per stage is not known in advance. */
function describeProgress({ stage, done, total } = {}) {
  if (stage === 'candidate') return 'Reading the run and its jobs.';
  if (stage === 'discovery') return 'Finding earlier successful runs.';
  if (stage === 'history') return done < total ? `Loading earlier runs: ${done} of ${total} done.` : 'Analyzing timing data.';
  if (stage === 'pair') return 'Loading the jobs of both runs.';
  if (stage === 'workflow') return 'Reading the workflow file.';
  return 'Comparing runs.';
}

/** Report progress only while this request is still the current one. */
function progressFor(currentRequest) {
  return progress => { if (currentRequest === requestNumber) ui.setProgress(describeProgress(progress)); };
}

// A budget only when the link asks for one; the page then shows it and every export includes it.
const budgetSetting = parseBudgetParams(window.location.search);

function withBudget(analysis) {
  return budgetSetting.budget ? { ...analysis, budget: evaluateBudget(analysis, budgetSetting.budget) } : analysis;
}

function comparePair(baseline, candidate, branchNote, matrixWarning = null) {
  return withBudget(analyzePair(baseline, candidate, { branchNote, matrixWarning }));
}

/** Live runs only: imported snapshots and examples are compared without a request. */
async function withMatrixCheck([baseline, candidate, resolvedUrls = null, branchNote = null], signal, onProgress) {
  onProgress({ stage: 'workflow' });
  const matrixWarning = await pairMatrixCheck(baseline, candidate, { files: workflowFiles, signal });
  return [baseline, candidate, resolvedUrls, branchNote, matrixWarning];
}

async function compare(load) {
  const currentRequest = ++requestNumber;
  activeController?.abort();
  const controller = new AbortController();
  activeController = controller;
  ui.setError(null);
  ui.setLoading(true);
  // Never leave an older result available for export after a failed new request.
  result = null;
  historyResult = null;
  historySession = null;
  ui.setResult(null);
  try {
    const [baseline, candidate, resolvedUrls, branchNote, matrixWarning] = await load(controller.signal, progressFor(currentRequest));
    if (currentRequest !== requestNumber) return;
    if (resolvedUrls) ui.setResolvedUrls(resolvedUrls);
    result = comparePair(baseline, candidate, branchNote, matrixWarning);
    ui.setResult(result);
  } catch (error) {
    if (currentRequest === requestNumber) {
      controller.abort();
      ui.setError(messageWithAdvice(error, 'Comparison failed. Please try again.'), { kind: error?.kind });
    }
  } finally {
    if (currentRequest === requestNumber) ui.setLoading(false);
  }
}

async function compareHistory(load) {
  const currentRequest = ++requestNumber;
  activeController?.abort();
  const controller = new AbortController();
  activeController = controller;
  result = null;
  historyResult = null;
  historySession = null;
  ui.setError(null);
  ui.setHistoryResult(null);
  ui.setLoading(true);
  try {
    const loaded = await load(controller.signal, progressFor(currentRequest));
    if (currentRequest !== requestNumber) return;
    const { candidate, baselines, matrix = null } = loaded;
    historyResult = withBudget(analyzeLoadedHistory(loaded, { matrixWarning: matrix?.warning ?? null }));
    historySession = { history: historyResult, candidate, baselines, pairWarnings: matrix?.pairWarnings ?? [] };
    ui.setHistoryResult(historyResult);
  } catch (error) {
    if (currentRequest === requestNumber) {
      controller.abort();
      ui.setError(messageWithAdvice(error, 'Could not analyze run history.'), { kind: error?.kind });
    }
  } finally {
    if (currentRequest === requestNumber) ui.setLoading(false);
  }
}

const ui = mountApp(document.querySelector('#app'), {
  onCompare: ({ baselineUrl, candidateUrl }) => compare(async (signal, onProgress) => {
    const paging = createJobPaging();
    onProgress({ stage: 'pair' });
    const runs = await Promise.all([fetchRun(baselineUrl, { signal, paging, cache: runCache }), fetchRun(candidateUrl, { signal, paging, cache: runCache })]);
    return withMatrixCheck(runs, signal, onProgress);
  }),
  onComparePrevious: ({ candidateUrl }) => compare(async (signal, onProgress) => {
    const { baseline, candidate, branchNote, ...resolvedUrls } = await loadPrevious(candidateUrl, { signal, cache: runCache, onProgress });
    return withMatrixCheck([baseline, candidate, resolvedUrls, branchNote], signal, onProgress);
  }),
  onCompareHistory: ({ candidateUrl }) => compareHistory(async (signal, onProgress) => {
    const loaded = await loadHistory(candidateUrl, { signal, cache: runCache, onProgress });
    if (!loaded.baselines.length) return loaded;
    onProgress({ stage: 'workflow' });
    return { ...loaded, matrix: await historyMatrixCheck(loaded.candidate, loaded.baselines, { files: workflowFiles, signal }) };
  }),
  onCancel: () => {
    if (!activeController) return;
    // A newer request number makes any late answer of the cancelled one ignored.
    requestNumber++;
    activeController.abort();
    activeController = null;
    ui.setLoading(false);
    ui.setNotice('Cancelled. Nothing more is requested from GitHub.');
  },
  onReplayBaseline: ({ runId }) => {
    const baseline = historySession?.baselines.find(run => run.runId === runId);
    if (!baseline) return;
    const { candidate, history, pairWarnings } = historySession;
    result = comparePair(baseline, candidate, history.branchNote, pairWarnings[historySession.baselines.indexOf(baseline)] ?? null);
    historyResult = null;
    if (!isSyntheticDemoUrl(candidate.url)) {
      ui.setResolvedUrls({ baselineUrl: baseline.url, candidateUrl: candidate.url });
    }
    ui.setResult(result, { fromHistory: true });
  },
  onReturnToHistory: () => {
    if (!historySession) return;
    result = null;
    historyResult = historySession.history;
    ui.setHistoryResult(historyResult);
  },
  onHistoryDemo: () => compareHistory(() => createHistoryDemo()),
  onDemo: () => compare(() => {
    const { baseline, candidate } = createDemo();
    return [baseline, candidate];
  }),
  onFailureDemo: () => compare(() => {
    const { baseline, candidate } = createFailureDemo();
    return [baseline, candidate];
  }),
  onImport: ({ baselineFile, candidateFile }) => compare(() => Promise.all([
    importSnapshot(baselineFile), importSnapshot(candidateFile)
  ])),
  onExport: () => {
    try { downloadFile(historyResult ? renderHistoryReport(historyResult) : renderReport(result), 'rundiff-report.html'); }
    catch (error) { ui.setError(error.message); }
  },
  onExportImage: async ({ format, hideNames }) => {
    try {
      const svg = historyResult ? renderHistoryImage(historyResult, { hideNames }) : renderComparisonImage(result, { hideNames });
      const name = historyResult ? 'rundiff-history' : 'rundiff-comparison';
      if (format === 'svg') downloadFile(svg, `${name}.svg`, 'image/svg+xml');
      else downloadFile(await svgToPngBlob(svg), `${name}.png`, 'image/png');
    } catch (error) {
      ui.setError(error instanceof Error ? error.message : 'Could not create the image.');
    }
  },
  onCopyMarkdown: () => historyResult ? renderHistoryMarkdownSummary(historyResult) : renderMarkdownSummary(result)
});

const navTools = document.querySelector(".nav-tools");
if (navTools) mountThemeSwitch(navTools);

// A budget in the link that cannot be used is said, not silently dropped.
if (budgetSetting.error) ui.setNotice(budgetSetting.error);
