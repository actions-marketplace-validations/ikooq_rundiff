import { performance } from 'node:perf_hooks';
import { loadHistory } from '../src/github/load.js';
import { analyzeHistory } from '../src/core/history.js';

const candidateUrl = process.argv[2];
if (!candidateUrl) {
  console.error('Usage: npm run measure:history -- PUBLIC_GITHUB_RUN_URL');
  process.exitCode = 2;
} else {
  let requests = 0;
  const fetchImpl = async (...args) => {
    requests++;
    return fetch(...args);
  };
  const started = performance.now();
  try {
    const loaded = await loadHistory(candidateUrl, { fetchImpl });
    const { candidate, branch, branchNote } = loaded;
    // Pass every option, so a run without a baseline or with missing earlier runs is measured too.
    const result = analyzeHistory(candidate, loaded.baselines, loaded);
    console.log(JSON.stringify({ requests, elapsedMs: Math.round(performance.now() - started),
      baselineCount: result.discoveredCount, timedCount: result.sampleCount, unavailableCount: result.unavailableCount,
      noBaselineReason: result.noBaselineReason,
      branch, branchNote, candidateConclusion: candidate.conclusion, deltaMs: result.deltaMs }));
  } catch (error) {
    console.error(JSON.stringify({ requests, elapsedMs: Math.round(performance.now() - started),
      error: error instanceof Error ? error.message : String(error) }));
    process.exitCode = 1;
  }
}
