/**
 * Compares the extension's analysis with the web app's for the same public
 * runs. The web side calls the shared loaders and analysis the way src/main.js
 * does (with its matrix check); the extension side calls runAnalysis with the
 * matrix check off (the default) and on. API answers come from api-replay.js
 * ('gh' mode, cached), so the anonymous quota is not spent; workflow files are
 * read from raw.githubusercontent.com directly.
 *
 * Usage: node extension/scripts/parity.js [--fixtures <dir>] [run URL ...]
 */
import os from 'node:os';
import path from 'node:path';
import { compareRuns, withMatrixNote, withSearchNote } from '../../src/core/compare.js';
import { analyzeHistory } from '../../src/core/history.js';
import { createRunCache } from '../../src/github/client.js';
import { loadHistory, loadPrevious } from '../../src/github/load.js';
import { createWorkflowFiles, historyMatrixCheck, pairMatrixCheck } from '../../src/github/workflow-file.js';
import { createAnalysisCache, createMatrixFiles, runAnalysis } from '../background/analysis.js';
import { buildHistoryView, buildPairView } from '../shared/view-model.js';
import { createReplay } from './api-replay.js';

const args = process.argv.slice(2);
const index = args.indexOf('--fixtures');
const fixtures = index >= 0 ? args.splice(index, 2)[1] : path.join(os.tmpdir(), 'rundiff-qa-fixtures');
const RUNS = args.length ? args : [
  'https://github.com/ikooq/rundiff/actions/runs/49722476415',
  'https://github.com/nodejs/node/actions/runs/49684144908',
  'https://github.com/rust-lang/rust-analyzer/actions/runs/49774290224',
];

const replay = createReplay({ dir: fixtures, mode: 'gh' });
let apiRequests = 0;
let rawRequests = 0;
const fetchImpl = async (url, init) => {
  if (String(url).startsWith('https://api.github.com/')) {
    apiRequests++;
    const { status, body } = await replay.answer(String(url));
    return new Response(body, { status, headers: { 'content-type': 'application/json' } });
  }
  if (String(url).startsWith('https://raw.githubusercontent.com/')) { rawRequests++; return fetch(url, init); }
  throw new Error(`Unexpected request: ${url}`);
};

/** The parts of a view a person reads: headline, figures, changes, warnings. */
const essence = view => JSON.stringify({ headline: view.headline, figures: view.figures, changes: view.changes ?? view.jobs ?? null, warnings: view.warnings });

async function webHistory(url) {
  const loaded = await loadHistory(url, { fetchImpl, cache: createRunCache() });
  const matrix = loaded.baselines.length ? await historyMatrixCheck(loaded.candidate, loaded.baselines, { files: createWorkflowFiles({ fetchImpl }) }) : null;
  return buildHistoryView(analyzeHistory(loaded.candidate, loaded.baselines, { branch: loaded.branch, branchNote: loaded.branchNote,
    excludedReruns: loaded.excludedReruns, noBaselineReason: loaded.noBaselineReason, unavailable: loaded.unavailable, rateLimit: loaded.rateLimit,
    matrixWarning: matrix?.warning ?? null }));
}

async function webPrevious(url) {
  const { baseline, candidate, branchNote } = await loadPrevious(url, { fetchImpl, cache: createRunCache() });
  const matrixWarning = await pairMatrixCheck(baseline, candidate, { files: createWorkflowFiles({ fetchImpl }) });
  return buildPairView(withSearchNote(withMatrixNote(compareRuns(baseline, candidate), matrixWarning), branchNote), { source: 'previous', branchNote });
}

let mismatches = 0;
for (const url of RUNS) {
  for (const [mode, web] of [['history', webHistory], ['previous', webPrevious]]) {
    const label = `${url.replace('https://github.com/', '')} ${mode}`;
    try {
      const reference = await web(url);
      const off = await runAnalysis({ mode, url }, { fetchImpl, cache: createAnalysisCache() });
      const on = await runAnalysis({ mode, url }, { fetchImpl, cache: createAnalysisCache(), matrixFiles: createMatrixFiles({ fetchImpl }) });
      const matrixWarnings = reference.warnings.filter(warning => /matrix/i.test(warning));
      const sameOn = essence(on) === essence(reference);
      const offDiffers = essence(off) !== essence(reference);
      const offExplained = !offDiffers || (matrixWarnings.length > 0 && essence({ ...reference, warnings: reference.warnings.filter(w => !matrixWarnings.includes(w)) }) === essence(off));
      if (!sameOn || !offExplained) mismatches++;
      console.log(`${sameOn && offExplained ? 'same' : 'DIFF'}  ${label}: ${reference.headline?.text ?? reference.headline ?? ''}`.slice(0, 200));
      console.log(`      matrix check on: ${sameOn ? 'identical to web' : 'differs from web'}; off: ${offDiffers ? `lacks ${matrixWarnings.length} matrix warning(s) only` : 'identical to web'}${matrixWarnings.length ? `; web warns: ${matrixWarnings[0].slice(0, 140)}` : ''}`);
    } catch (error) {
      console.log(`error ${label}: ${error.message}`);
    }
  }
}
console.log(`\n${mismatches} mismatch(es); ${apiRequests} API answers from the gh replay, ${rawRequests} workflow-file reads from raw.githubusercontent.com.`);
if (mismatches) process.exitCode = 1;
