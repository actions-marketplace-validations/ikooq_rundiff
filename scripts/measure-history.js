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
    const { candidate, baselines, branch, branchNote, excludedReruns } = await loadHistory(candidateUrl, { fetchImpl });
    const result = analyzeHistory(candidate, baselines, { branch, branchNote, excludedReruns });
    console.log(JSON.stringify({ requests, elapsedMs: Math.round(performance.now() - started),
      baselineCount: result.discoveredCount, timedCount: result.sampleCount,
      branch, branchNote, candidateConclusion: candidate.conclusion, deltaMs: result.deltaMs }));
  } catch (error) {
    console.error(JSON.stringify({ requests, elapsedMs: Math.round(performance.now() - started),
      error: error instanceof Error ? error.message : String(error) }));
    process.exitCode = 1;
  }
}
