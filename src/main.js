import { compareRuns } from './core/compare.js';
import { analyzeHistory } from './core/history.js';
import { mountApp } from './ui/app.js';
import { fetchRun } from './github/client.js';
import { loadHistory, loadPrevious } from './github/load.js';
import { importSnapshot } from './github/snapshot.js';
import { createDemo, createHistoryDemo, isSyntheticDemoUrl } from './samples/demo.js';
import { renderReport, renderHistoryReport, downloadFile } from './io/report.js';
import { renderHistoryMarkdownSummary, renderMarkdownSummary } from './io/markdown.js';

let result = null;
let historyResult = null;
// Snapshots behind the last history, kept in memory so one baseline can be
// replayed without spending more API requests.
let historySession = null;
let requestNumber = 0;
let activeController;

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
    const [baseline, candidate, resolvedUrls] = await load(controller.signal);
    if (currentRequest !== requestNumber) return;
    if (resolvedUrls) ui.setResolvedUrls(resolvedUrls);
    result = compareRuns(baseline, candidate);
    ui.setResult(result);
  } catch (error) {
    if (currentRequest === requestNumber) {
      controller.abort();
      ui.setError(error instanceof Error ? error.message : 'Comparison failed. Please try again.');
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
    const { candidate, baselines, branch, excludedReruns } = await load(controller.signal);
    if (currentRequest !== requestNumber) return;
    historyResult = analyzeHistory(candidate, baselines, { branch, excludedReruns });
    historySession = { history: historyResult, candidate, baselines };
    ui.setHistoryResult(historyResult);
  } catch (error) {
    if (currentRequest === requestNumber) {
      controller.abort();
      ui.setError(error instanceof Error ? error.message : 'Could not analyze run history.');
    }
  } finally {
    if (currentRequest === requestNumber) ui.setLoading(false);
  }
}

const ui = mountApp(document.querySelector('#app'), {
  onCompare: ({ baselineUrl, candidateUrl }) => compare(signal => Promise.all([
    fetchRun(baselineUrl, { signal }), fetchRun(candidateUrl, { signal })
  ])),
  onComparePrevious: ({ candidateUrl }) => compare(async signal => {
    const { baseline, candidate, ...resolvedUrls } = await loadPrevious(candidateUrl, { signal });
    return [baseline, candidate, resolvedUrls];
  }),
  onCompareHistory: ({ candidateUrl }) => compareHistory(signal => loadHistory(candidateUrl, { signal })),
  onReplayBaseline: ({ runId }) => {
    const baseline = historySession?.baselines.find(run => run.runId === runId);
    if (!baseline) return;
    const { candidate } = historySession;
    result = compareRuns(baseline, candidate);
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
  onImport: ({ baselineFile, candidateFile }) => compare(() => Promise.all([
    importSnapshot(baselineFile), importSnapshot(candidateFile)
  ])),
  onExport: () => {
    try { downloadFile(historyResult ? renderHistoryReport(historyResult) : renderReport(result), 'rundiff-report.html'); }
    catch (error) { ui.setError(error.message); }
  },
  onCopyMarkdown: () => historyResult ? renderHistoryMarkdownSummary(historyResult) : renderMarkdownSummary(result)
});
