/**
 * The RunDiff command line. It reads public runs anonymously (or with a token
 * from GITHUB_TOKEN or RUNDIFF_TOKEN, sent to api.github.com only), compares
 * them with the web app's and the Action's code, and writes text, JSON,
 * Markdown, or HTML. Results go to stdout or --output; everything else goes to
 * stderr, so `--format json` can be piped.
 *
 * Exit codes:
 *   0  the analysis was written (whatever its budget result, unless --fail-on-regression)
 *   1  the performance budget was exceeded and --fail-on-regression was given
 *   2  the command line was wrong
 *   3  GitHub or a snapshot file could not be read, or the output could not be written
 */
import { parseArgs } from 'node:util';
import { analyzeLoadedHistory, analyzePair } from '../src/core/analysis.js';
import { BUDGET_NOTE, BudgetError, RESULT_LABELS, describeLimits, evaluateBudget, normalizeBudget } from '../src/core/budgets.js';
import { investigateHistory, investigatePair } from '../src/core/investigation.js';
import { createJobPaging, fetchRun } from '../src/github/client.js';
import { loadHistory, loadPrevious } from '../src/github/load.js';
import { validateSnapshot } from '../src/github/snapshot.js';
import { createWorkflowFiles, historyMatrixCheck, pairMatrixCheck } from '../src/github/workflow-file.js';
import { plainText, renderHistoryMarkdownSummary, renderMarkdownSummary } from '../src/io/markdown.js';
import { renderHistoryReport, renderReport } from '../src/io/report.js';
import { budgetRows, formatPercent, formatRunDuration, formatSignedDuration } from '../src/ui/format.js';
import { summaryFacts } from '../src/ui/summary.js';

export const EXIT = Object.freeze({ ok: 0, budget: 1, usage: 2, unavailable: 3 });
export const FORMATS = Object.freeze(['text', 'json', 'markdown', 'html']);
export const MAX_SNAPSHOT_BYTES = 10 * 1024 * 1024;
const API_ORIGIN = 'https://api.github.com';

export const HELP = `RunDiff: compare GitHub Actions runs from the terminal.

Usage:
  node scripts/rundiff.js analyze <run-url>                 the run against its previous successful run
  node scripts/rundiff.js history <run-url>                 the run against the median of up to 5 earlier successes
  node scripts/rundiff.js compare <baseline-url> <candidate-url>
  node scripts/rundiff.js compare --baseline-file a.json --candidate-file b.json

Options:
  --format <text|json|markdown|html>   output format (default: text)
  --output <file>                      write the result to a new file instead of stdout
  --force                              let --output replace an existing file
  --no-color                           plain text without colour (also when NO_COLOR is set)
  --max-increase-percent <n>           budget: flag an increase only above this percentage (default 25; '' for off)
  --min-increase-seconds <n>           budget: and only above this many seconds (default 30; '' for off)
  --minimum-samples <n>                budget: earlier runs with a known time needed, 1 to 5 (default 3; a pair is 1)
  --max-duration-seconds <n>           budget: the most seconds the run itself may take
  --fail-on-regression                 exit 1 when the budget is exceeded
  --help, --version

Public runs need no token. GITHUB_TOKEN or RUNDIFF_TOKEN, if set, is sent to
api.github.com only, for a higher rate limit or private repositories.

Exit codes: 0 written, 1 budget exceeded with --fail-on-regression,
2 wrong command line, 3 GitHub, a file, or the output could not be read or written.
`;

/** A command-line mistake, reported with exit code 2. */
export class UsageError extends Error {}

const OPTIONS = {
  format: { type: 'string', default: 'text' },
  output: { type: 'string' },
  force: { type: 'boolean', default: false },
  'no-color': { type: 'boolean', default: false },
  'baseline-file': { type: 'string' },
  'candidate-file': { type: 'string' },
  'max-increase-percent': { type: 'string' },
  'min-increase-seconds': { type: 'string' },
  'minimum-samples': { type: 'string' },
  'max-duration-seconds': { type: 'string' },
  'fail-on-regression': { type: 'boolean', default: false },
  help: { type: 'boolean', short: 'h', default: false },
  version: { type: 'boolean', short: 'v', default: false },
};

const BUDGET_FLAGS = {
  'max-increase-percent': 'maxIncreasePercent',
  'min-increase-seconds': 'minIncreaseSeconds',
  'minimum-samples': 'minimumSamples',
  'max-duration-seconds': 'maxDurationSeconds',
};

/** What the command line asks for, checked; throws UsageError. */
export function parseCommandLine(argv) {
  let parsed;
  try {
    parsed = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true, strict: true });
  } catch (error) {
    throw new UsageError(String(error.message).replace(/\. To specify a positional argument.*$/s, '.'));
  }
  const { values, positionals } = parsed;
  if (values.help || values.version) return { help: values.help, version: values.version && !values.help };
  const [command, ...args] = positionals;
  if (!command) throw new UsageError('Name a command: analyze, history, or compare. See --help.');
  if (!['analyze', 'history', 'compare'].includes(command)) throw new UsageError(`Unknown command "${plainText(command, 40)}". Use analyze, history, or compare.`);
  if (!FORMATS.includes(values.format)) throw new UsageError('--format must be text, json, markdown, or html.');
  const files = values['baseline-file'] !== undefined || values['candidate-file'] !== undefined;
  if (files && command !== 'compare') throw new UsageError('--baseline-file and --candidate-file work with compare only.');
  if (command === 'compare') {
    if (files) {
      if (!values['baseline-file'] || !values['candidate-file'] || args.length) {
        throw new UsageError('compare takes either two run URLs or --baseline-file and --candidate-file.');
      }
    } else if (args.length !== 2) throw new UsageError('compare takes two run URLs: the baseline, then the candidate.');
  } else if (args.length !== 1) throw new UsageError(`${command} takes one run URL.`);
  if (values.force && !values.output) throw new UsageError('--force works with --output only.');
  const budgetInput = { failOnRegression: values['fail-on-regression'] };
  for (const [flag, key] of Object.entries(BUDGET_FLAGS)) if (values[flag] !== undefined) budgetInput[key] = values[flag];
  let budget;
  try { budget = normalizeBudget(budgetInput); } catch (error) {
    if (!(error instanceof BudgetError)) throw error;
    const flag = Object.keys(BUDGET_FLAGS).find(name => error.message.startsWith(BUDGET_FLAGS[name]));
    throw new UsageError(flag ? error.message.replace(/^\w+/, `--${flag}`) : error.message);
  }
  return {
    command, urls: files ? [] : args, files: files ? [values['baseline-file'], values['candidate-file']] : null,
    format: values.format, output: values.output ?? null, force: values.force, color: !values['no-color'], budget,
  };
}

/** fetch that adds a token for api.github.com only, and never for any other origin. */
export function tokenFetch(token, fetchImpl = globalThis.fetch) {
  if (!token) return fetchImpl;
  if (!/^[\x21-\x7e]{1,1000}$/.test(token)) throw new UsageError('GITHUB_TOKEN or RUNDIFF_TOKEN is not a valid token.');
  return (url, init = {}) => {
    const target = new URL(String(url));
    if (target.origin !== API_ORIGIN) return fetchImpl(url, init);
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${token}`);
    return fetchImpl(target.href, { ...init, headers });
  };
}

async function readSnapshot(path, readFile) {
  let text;
  try { text = await readFile(path); } catch (error) {
    throw Object.assign(new Error(`Could not read ${plainText(path, 200)}: ${error.code ?? 'unreadable'}.`), { kind: 'file' });
  }
  if (Buffer.byteLength(text) > MAX_SNAPSHOT_BYTES) throw Object.assign(new Error(`${plainText(path, 200)} is larger than 10 MiB.`), { kind: 'file' });
  let input;
  try { input = JSON.parse(text); } catch { throw Object.assign(new Error(`${plainText(path, 200)} is not valid JSON. Expected a RunDiff snapshot.`), { kind: 'file' }); }
  try { return validateSnapshot(input); } catch (error) { throw Object.assign(new Error(`${plainText(path, 200)}: ${error.message}`), { kind: 'file' }); }
}

/** Load and analyze; returns { kind: 'pair'|'history', result } with the budget attached. */
export async function run(options, { fetchImpl, rawFetch = fetchImpl, readFile }) {
  // As in the web app: workflow files from raw.githubusercontent.com, read without the token, for the matrix warning.
  const files = createWorkflowFiles({ fetchImpl: rawFetch });
  let analysis;
  if (options.command === 'history') {
    const loaded = await loadHistory(options.urls[0], { fetchImpl });
    const matrix = loaded.baselines.length ? await historyMatrixCheck(loaded.candidate, loaded.baselines, { files }) : null;
    analysis = { kind: 'history', result: analyzeLoadedHistory(loaded, { matrixWarning: matrix?.warning ?? null }) };
  } else if (options.command === 'analyze') {
    const loaded = await loadPrevious(options.urls[0], { fetchImpl });
    const matrixWarning = await pairMatrixCheck(loaded.baseline, loaded.candidate, { files });
    analysis = { kind: 'pair', result: analyzePair(loaded.baseline, loaded.candidate, { branchNote: loaded.branchNote, matrixWarning }) };
  } else {
    let baseline;
    let candidate;
    if (options.files) {
      [baseline, candidate] = [await readSnapshot(options.files[0], readFile), await readSnapshot(options.files[1], readFile)];
    } else {
      const paging = createJobPaging();
      [baseline, candidate] = await Promise.all(options.urls.map(url => fetchRun(url, { fetchImpl, paging })));
    }
    // Snapshot files are compared offline, like an import in the web app.
    const matrixWarning = options.files ? null : await pairMatrixCheck(baseline, candidate, { files });
    analysis = { kind: 'pair', result: analyzePair(baseline, candidate, { matrixWarning }) };
  }
  analysis.result = { ...analysis.result, budget: evaluateBudget(analysis.result, options.budget) };
  return analysis;
}

const ANSI = { within_budget: '32', budget_exceeded: '31', insufficient_data: '33', not_comparable: '33', unavailable: '33' };

function runLine(label, snapshot) {
  return `${label}: ${plainText(snapshot.repository, 100)} · ${plainText(snapshot.workflowName, 100)} · run ${snapshot.runId}, attempt ${snapshot.attempt} · ${plainText(snapshot.conclusion ?? snapshot.status, 30)}`;
}

/** Plain text for a terminal. Every name from GitHub loses control characters, so it cannot move the cursor or change colours. */
export function renderText({ kind, result }, { color = false } = {}) {
  const lines = [];
  if (kind === 'history') {
    lines.push('RunDiff history', runLine('Run', result.candidate));
    lines.push(`Elapsed: ${formatRunDuration(result.candidate, result.candidateDurationMs)}` +
      (result.baselineMedianMs === null ? ` · ${plainText(result.noBaselineReason ?? 'no earlier median', 200)}`
        : ` · median of ${result.sampleCount} earlier run${result.sampleCount === 1 ? '' : 's'} ${formatRunDuration(null, result.baselineMedianMs)} · change ${formatSignedDuration(result.deltaMs)}${typeof result.deltaPercent === 'number' ? ` (${formatPercent(result.deltaPercent)})` : ''}`));
  } else {
    lines.push('RunDiff comparison', runLine('Baseline', result.baseline), runLine('Candidate', result.candidate));
    const s = result.summary;
    lines.push(`Elapsed: ${formatRunDuration(result.baseline, s.baselineDurationMs)} → ${formatRunDuration(result.candidate, s.candidateDurationMs)}` +
      (typeof s.deltaMs === 'number' ? ` · change ${formatSignedDuration(s.deltaMs)}${typeof s.deltaPercent === 'number' ? ` (${formatPercent(s.deltaPercent)})` : ''}` : ''));
  }
  const facts = summaryFacts(kind === 'history' ? investigateHistory(result) : investigatePair(result));
  if (facts.length) lines.push('', 'What stands out:', ...facts.map(fact => `  - ${plainText(fact.label, 60)}: ${plainText(fact.text, 400)}`));
  if (result.warnings.length) lines.push('', 'Warnings:', ...result.warnings.slice(0, 8).map(warning => `  - ${plainText(warning, 400)}`));
  const budget = result.budget;
  const label = `Performance budget: ${RESULT_LABELS[budget.result]}`;
  lines.push('', color ? `\u001b[1;${ANSI[budget.result]}m${label}\u001b[0m` : label, `  ${plainText(budget.reason, 400)}`);
  for (const [name, value] of budgetRows(budget, describeLimits).slice(2)) lines.push(`  ${name}: ${value}`);
  for (const warning of budget.warnings) lines.push(`  ! ${plainText(warning, 300)}`);
  lines.push(`  ${BUDGET_NOTE}`, '', 'Timing differences are observations, not causes.');
  return `${lines.join('\n')}\n`;
}

function jobsOf(kind, result) {
  return result.jobs.map(job => kind === 'history'
    ? { name: job.name, ambiguous: job.ambiguous, candidateMs: job.candidateDurationMs ?? null, medianMs: job.baselineMedianMs ?? null, deltaMs: job.deltaMs ?? null, samples: job.coverage }
    : { name: job.name, change: job.change, baselineMs: job.baselineDurationMs ?? null, candidateMs: job.candidateDurationMs ?? null, deltaMs: job.deltaMs ?? null });
}

const runOf = snapshot => (snapshot ? { url: snapshot.url, repository: snapshot.repository, workflowName: snapshot.workflowName, runId: snapshot.runId,
  attempt: snapshot.attempt, status: snapshot.status, conclusion: snapshot.conclusion } : null);

/** Machine-readable result: plain JSON, with unknown values as null, never 0. */
export function renderJson({ kind, result }) {
  const measurements = kind === 'history'
    ? { candidateMs: result.candidateDurationMs, baselineMs: result.baselineMedianMs, changeMs: result.deltaMs, changePercent: result.deltaPercent, sampleCount: result.sampleCount }
    : { candidateMs: result.summary.candidateDurationMs, baselineMs: result.summary.baselineDurationMs, changeMs: result.summary.deltaMs, changePercent: result.summary.deltaPercent, sampleCount: 1 };
  const facts = summaryFacts(kind === 'history' ? investigateHistory(result) : investigatePair(result));
  return `${JSON.stringify({
    schema: 'rundiff-cli/1', kind,
    candidate: runOf(result.candidate), baseline: kind === 'pair' ? runOf(result.baseline) : null,
    earlierRuns: kind === 'history' ? result.sampleRuns.map(sample => ({ url: sample.url, runId: sample.runId, attempt: sample.attempt, elapsedMs: sample.durationMs ?? null })) : null,
    measurements: Object.fromEntries(Object.entries(measurements).map(([key, value]) => [key, typeof value === 'number' && Number.isFinite(value) ? value : null])),
    standsOut: facts.map(fact => ({ label: fact.label, text: fact.text })),
    warnings: result.warnings, jobs: jobsOf(kind, result), budget: result.budget,
  }, null, 2)}\n`;
}

export function render(analysis, format, { color = false } = {}) {
  if (format === 'json') return renderJson(analysis);
  if (format === 'markdown') return `${analysis.kind === 'history' ? renderHistoryMarkdownSummary(analysis.result) : renderMarkdownSummary(analysis.result)}\n`;
  if (format === 'html') return analysis.kind === 'history' ? renderHistoryReport(analysis.result) : renderReport(analysis.result);
  return renderText(analysis, { color });
}

/**
 * Run the command line. Every effect goes through `io`, so tests run it
 * without a network, files, or a terminal. Returns the exit code.
 */
export async function main(argv, io) {
  const { env = {}, fetchImpl = globalThis.fetch, readFile, writeFile, exists = async () => false, stdout, stderr, isTTY = false, version = '0.0.0' } = io;
  let options;
  try {
    options = parseCommandLine(argv);
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    stderr(`rundiff: ${error.message}\n`);
    return EXIT.usage;
  }
  if (options.help) { stdout(HELP); return EXIT.ok; }
  if (options.version) { stdout(`${version}\n`); return EXIT.ok; }
  // Before any request: a file that would not be replaced is a command-line mistake.
  if (options.output && !options.force && await exists(options.output)) {
    stderr(`rundiff: ${plainText(options.output, 200)} exists; add --force to replace it.\n`);
    return EXIT.usage;
  }
  let analysis;
  try {
    const token = String(env.RUNDIFF_TOKEN || env.GITHUB_TOKEN || '').trim();
    analysis = await run(options, { fetchImpl: tokenFetch(token, fetchImpl), rawFetch: fetchImpl, readFile });
  } catch (error) {
    if (error instanceof UsageError) { stderr(`rundiff: ${error.message}\n`); return EXIT.usage; }
    // Messages come from RunDiff; a URL in them came from the command line. The token never is in one.
    // The web app's advice (its offline demo) does not apply in a terminal, so only what happened is said.
    stderr(`rundiff: ${plainText(error instanceof Error ? error.message : 'The analysis failed.', 600)}\n`);
    return EXIT.unavailable;
  }
  const color = options.color && options.format === 'text' && !options.output && isTTY && !env.NO_COLOR;
  const text = render(analysis, options.format, { color });
  if (options.output) {
    try {
      await writeFile(options.output, text, { flag: options.force ? 'w' : 'wx' });
    } catch (error) {
      stderr(`rundiff: could not write ${plainText(options.output, 200)}: ${error.code === 'EEXIST' ? 'it exists; add --force to replace it' : error.code ?? 'write failed'}.\n`);
      return EXIT.unavailable;
    }
    stderr(`rundiff: wrote ${plainText(options.output, 200)}.\n`);
  } else {
    stdout(text);
  }
  const budget = analysis.result.budget;
  if (budget.result === 'budget_exceeded') {
    stderr(`rundiff: performance budget exceeded${budget.shouldFail ? '' : ' (add --fail-on-regression to exit 1)'}.\n`);
    if (budget.shouldFail) return EXIT.budget;
  }
  return EXIT.ok;
}
