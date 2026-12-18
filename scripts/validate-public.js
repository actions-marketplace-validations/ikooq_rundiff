// Runs RunDiff's own loaders, calculations, exports, and views on recent public
// GitHub Actions runs, and checks every result for problems a reader would not
// see. Requests go through the GitHub CLI, so its sign-in raises the hourly
// limit; the token stays inside `gh` and is never read, logged, or saved here.
//
//   npm run validate:public -- [--per-repo 5] [--concurrency 3] owner/repo ...
//   npm run validate:public -- --urls work/public-validation/sample.txt [--timeout 240]
//
// Results go to the ignored work/public-validation/ folder. Only public runs are
// requested; GitHub workflow content is never executed.
import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { createRunCache, parseRunUrl } from '../src/github/client.js';
import { loadHistory, loadPrevious } from '../src/github/load.js';
import { compareRuns, withSearchNote } from '../src/core/compare.js';
import { analyzeHistory } from '../src/core/history.js';
import { analyzeLoadedHistory, analyzePair } from '../src/core/analysis.js';
import { BUDGET_RESULTS, DEFAULT_BUDGET, evaluateBudget } from '../src/core/budgets.js';
import { investigateHistory, investigatePair } from '../src/core/investigation.js';
import { stoppedEarly } from '../src/core/outcome.js';
import { buildTimeline } from '../src/core/timeline.js';
import { renderHistoryMarkdownSummary, renderMarkdownSummary } from '../src/io/markdown.js';
import { renderHistoryReport, renderReport } from '../src/io/report.js';
import { renderComparisonImage, renderHistoryImage } from '../src/io/image.js';
import { summarizeChange } from '../src/ui/format.js';
import { summaryFacts } from '../src/ui/summary.js';
import { renderDifferentJobs, renderFailures, renderRun, renderStandsOut, renderWarnings } from '../src/ui/sections.js';
import { renderHistory } from '../src/ui/history-view.js';
import { createJobsView } from '../src/ui/jobs-view.js';
import { createReplayView } from '../src/ui/replay-view.js';
import { createDemo, createHistoryDemo } from '../src/samples/demo.js';
import { withDocument } from '../test/ui/fake-dom.js';

export const MODES = ['previous', 'history'];
const API = 'https://api.github.com';
const TOKEN = /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/;
// Words that mean a value was lost on the way to the page.
const LEAK = /\b(?:NaN|undefined|Infinity)\b|\[object \w+\]/;

/** Turn `gh api --include` output into a Response, or null when there is no HTTP answer. */
export function parseGhResponse(stdout) {
  const text = String(stdout ?? '');
  const status = /^HTTP\/[\d.]+ (\d{3})[^\r\n]*/.exec(text);
  if (!status) return null;
  // The first blank line ends the headers; the status line holds none.
  const gap = /\r?\n\r?\n/.exec(text);
  const head = text.slice(status[0].length, gap ? gap.index : text.length);
  const body = gap ? text.slice(gap.index + gap[0].length) : '';
  const headers = new Headers();
  for (const line of head.split(/\r?\n/)) {
    const colon = line.indexOf(':');
    if (colon > 0) {
      try { headers.append(line.slice(0, colon).trim(), line.slice(colon + 1).trim()); } catch { /* Skip a header Node cannot hold. */ }
    }
  }
  const code = Number(status[1]);
  return new Response([101, 204, 205, 304].includes(code) ? null : body, { status: code, headers });
}

function runGh(args, signal) {
  return new Promise((resolve, reject) => {
    execFile('gh', args, { maxBuffer: 64 * 1024 * 1024, windowsHide: true, signal }, (error, stdout, stderr) => {
      if (error?.name === 'AbortError') reject(signal?.reason ?? error);
      else resolve({ stdout: String(stdout ?? ''), stderr: String(stderr ?? '') });
    });
  });
}

/**
 * A fetch for RunDiff's GitHub client that asks `gh api` instead. Only
 * api.github.com is reachable, and only with GET. A failure without any HTTP
 * answer becomes a rejected fetch, as it would in a browser.
 */
export function createGhFetch({ run = runGh, onResponse = () => {} } = {}) {
  return async (url, init = {}) => {
    const target = new URL(url);
    if (target.origin !== API) throw new TypeError(`Refusing to request ${target.origin}.`);
    if ((init.method ?? 'GET') !== 'GET') throw new TypeError('Only GET requests are made.');
    init.signal?.throwIfAborted();
    const args = ['api', '--include', '--method', 'GET'];
    for (const [name, value] of new Headers(init.headers)) args.push('--header', `${name}: ${value}`);
    args.push(target.pathname.slice(1) + target.search);
    const { stdout, stderr } = await run(args, init.signal);
    const response = parseGhResponse(stdout);
    if (!response) throw new TypeError(`gh api gave no HTTP answer: ${stderr.trim().slice(0, 200)}`);
    onResponse(response);
    return response;
  };
}

/**
 * Up to `perRepo` runs from one repository's newest completed runs: a push
 * success, a pull-request success, a failure, a rerun, another conclusion, and
 * then the newest runs of workflows not chosen yet.
 */
export function pickRuns(runs, perRepo = 5) {
  const picks = [];
  const take = predicate => {
    if (picks.length >= perRepo) return false;
    const found = runs.find(run => !picks.includes(run) && predicate(run));
    if (found) picks.push(found);
    return Boolean(found);
  };
  take(run => run.conclusion === 'success' && run.event === 'push');
  take(run => run.conclusion === 'success' && run.event === 'pull_request');
  take(run => run.conclusion === 'failure');
  take(run => run.run_attempt > 1);
  take(run => !['success', 'failure'].includes(run.conclusion));
  while (take(run => !picks.some(pick => pick.workflow_id === run.workflow_id))) { /* Prefer new workflows. */ }
  while (take(() => true)) { /* Then the newest of any. */ }
  return picks;
}

/** What a thrown error means for the check: a reader-facing refusal, or not. */
export function classifyError(error) {
  if (error?.name === 'AbortError' || error?.name === 'TimeoutError') return 'timeout';
  if (error?.kind === 'rate-limit') return 'rate-limit';
  // The page shows error.message. Programming errors make no sense to a reader.
  if (!(error instanceof Error) || [TypeError, RangeError, ReferenceError, SyntaxError].some(type => error instanceof type)) {
    return 'unexplained';
  }
  return 'refused';
}

/** Group refusals by their wording, without run numbers. */
export function refusalKey(message) {
  return String(message ?? '').replace(/#?\b\d{4,}\b/g, 'N').slice(0, 240);
}

const isDuration = value => value === null || (Number.isFinite(value) && value >= 0);
const isSigned = value => value === null || Number.isFinite(value);
const differenceOf = (base, cand) => (base === null || cand === null ? null : cand - base);

function checkRows(rows, baselineItems, candidateItems, where, problems) {
  const count = side => rows.filter(row => row[side] != null).length;
  if (count('baseline') !== baselineItems.length) problems.push(`${where}: ${count('baseline')} rows show ${baselineItems.length} baseline items`);
  if (count('candidate') !== candidateItems.length) problems.push(`${where}: ${count('candidate')} rows show ${candidateItems.length} candidate items`);
  for (const row of rows) {
    if (!isDuration(row.baselineDurationMs) || !isDuration(row.candidateDurationMs)) problems.push(`${where} "${row.name}": a duration is not null or a non-negative number`);
    if (!isSigned(row.deltaMs) || !isSigned(row.deltaPercent ?? null)) problems.push(`${where} "${row.name}": a change is not null or a number`);
    if (row.change === 'matched' && row.deltaMs !== differenceOf(row.baselineDurationMs, row.candidateDurationMs)) {
      problems.push(`${where} "${row.name}": change is not candidate minus baseline`);
    }
    if (row.change !== 'matched' && row.deltaMs !== null) problems.push(`${where} "${row.name}": an unmatched row has a change`);
  }
}

/** Problems in one two-run comparison: lost jobs or steps, impossible numbers, a broken replay scale. */
export function checkComparison(comparison) {
  const problems = [];
  const { summary, jobs, baseline, candidate } = comparison;
  if (!isDuration(summary.baselineDurationMs) || !isDuration(summary.candidateDurationMs)) problems.push('run duration is not null or a non-negative number');
  if (summary.deltaMs !== differenceOf(summary.baselineDurationMs, summary.candidateDurationMs)) problems.push('run change is not candidate minus baseline');
  if (!isSigned(summary.deltaPercent)) problems.push('run change percent is not null or a number');
  checkRows(jobs, baseline.jobs, candidate.jobs, 'jobs', problems);
  for (const row of jobs) {
    if (row.change === 'matched') checkRows(row.steps, row.baseline.steps, row.candidate.steps, `steps of "${row.name}"`, problems);
  }
  const timeline = buildTimeline(comparison);
  if (!timeline.available) {
    if (!timeline.reason) problems.push('replay is unavailable without a reason');
  } else {
    const within = value => value === null || (Number.isFinite(value) && value >= 0 && value <= timeline.maxMs);
    if (!(Number.isFinite(timeline.maxMs) && timeline.maxMs >= 1)) problems.push('replay scale is not a positive number');
    if (!within(timeline.baselineFinishMs) || !within(timeline.candidateFinishMs)) problems.push('a run finish is outside the replay scale');
    for (const row of timeline.activityRows) {
      for (const span of [row.baseline, row.candidate]) {
        if (span && !(within(span.startMs) && within(span.endMs) && span.startMs <= span.endMs)) {
          problems.push(`replay bar of "${row.name}" is outside the scale`);
        }
      }
    }
  }
  return problems;
}

/** Problems in one history result: a sample, median, or job list that does not add up. */
export function checkHistory(history) {
  const problems = [];
  const { sampleRuns, sampleCount, discoveredCount, baselineMedianMs: median, baselineMinMs: min, baselineMaxMs: max } = history;
  if (sampleRuns.length !== discoveredCount || discoveredCount > 5 || sampleCount > discoveredCount) problems.push('sample counts do not add up');
  if (history.noBaselineReason && discoveredCount !== 0) problems.push('a run alone also has earlier runs');
  if (sampleRuns.some(run => !isDuration(run.durationMs) || run.runId === history.candidate.runId)) problems.push('a sample run has an impossible duration or is the candidate');
  if (sampleRuns.filter(run => run.durationMs !== null).length !== sampleCount) problems.push('timed sample count is wrong');
  if ((median === null) !== (sampleCount === 0) || (median !== null && !(min <= median && median <= max))) problems.push('median is not within the sample');
  if (!isDuration(history.candidateDurationMs)) problems.push('candidate duration is not null or a non-negative number');
  if (history.deltaMs !== differenceOf(median, history.candidateDurationMs)) problems.push('change is not candidate minus median');
  const names = new Set(history.candidate.jobs.map(job => job.name));
  if (history.jobs.length !== names.size || new Set(history.jobs.map(job => job.name)).size !== names.size) problems.push('job list does not show each candidate job name once');
  for (const job of history.jobs) {
    if (job.coverage > sampleCount || !isDuration(job.candidateDurationMs) || !isDuration(job.baselineMedianMs)) problems.push(`job "${job.name}" has impossible numbers`);
    if (job.deltaMs !== differenceOf(job.baselineMedianMs, job.candidateDurationMs)) problems.push(`job "${job.name}" change is not candidate minus median`);
  }
  return problems;
}

// A name inside a longer word or path, like o/r in ikooq.github.io/rundiff, is not that name.
const wholeIn = (text, value) => new RegExp(`(?<![\\w./-])${value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w./-])`).test(text);
// What every image with hidden names says, whatever the run. A workflow called
// "RunDiff" or a job called "Baseline" is not revealed by those words.
let imageWords = null;
function alwaysInImages() {
  if (imageWords === null) {
    const { baseline, candidate } = createDemo();
    const { candidate: latest, baselines, branch } = createHistoryDemo();
    imageWords = renderComparisonImage(compareRuns(baseline, candidate), { hideNames: true }) +
      renderHistoryImage(analyzeHistory(latest, baselines, { branch }), { hideNames: true });
  }
  return imageWords;
}

const escapeXml = value => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

/**
 * Problems in what a reader receives: lost values in text, active content in
 * the HTML report, names in an image that promises to hide them, or a token.
 */
export function checkOutputs({ texts = [], html = [], hiddenImages = [], names = [], hidden = [] }) {
  const problems = [];
  // Names come from repositories, so a job may really be called "undefined".
  const known = [...new Set(names.filter(name => typeof name === 'string' && name))].sort((a, b) => b.length - a.length);
  const withoutNames = text => known.reduce((rest, name) => rest.split(name).join('‹name›'), text);
  for (const text of [...texts, ...html]) {
    const leak = LEAK.exec(withoutNames(text));
    if (leak) problems.push(`output contains "${leak[0]}"`);
    if (TOKEN.test(text)) problems.push('output contains something shaped like a GitHub token');
  }
  for (const page of html) {
    const active = /<script|<iframe|<object|<embed|\son[a-z]+\s*=|javascript:/i.exec(page);
    if (active) problems.push(`HTML report contains "${active[0].trim()}"`);
  }
  for (const svg of hiddenImages) {
    for (const value of hidden) {
      const text = String(value ?? '');
      if (text.length >= 3 && !wholeIn(alwaysInImages(), text) && [text, escapeXml(text)].some(form => wholeIn(svg, form))) problems.push(`image with hidden names shows "${text.slice(0, 60)}"`);
    }
  }
  return [...new Set(problems)];
}

const factText = fact => `${fact.label}: ${fact.text}`;

/** Every text in a view the page would show, read from the test DOM. */
function viewText(node, output = []) {
  if (!node) return output;
  if (node.textContent) output.push(node.textContent);
  for (const child of node.children ?? []) viewText(child, output);
  return output;
}

const runNames = run => [run.repository, run.workflowName, run.context?.branch,
  ...run.jobs.flatMap(job => [job.name, ...(job.steps ?? []).map(step => step.name)])];
// Job and step names are hidden by numbering, so only longer ones are distinctive enough to look for.
const hiddenValues = runs => [...new Set(runs.flatMap(run => [run.repository, run.workflowName, run.context?.branch, String(run.runId),
  ...run.jobs.map(job => job.name).filter(name => name?.length >= 12)]))].filter(Boolean);

function pairOutputs(comparison) {
  const { summary, baseline, candidate } = comparison;
  const sentence = summarizeChange(summary, stoppedEarly(summary.deltaMs, baseline, candidate), Boolean(comparison.differentJobs), comparison).sentence;
  const investigation = investigatePair(comparison);
  const views = withDocument(() => {
    const jobs = createJobsView('v');
    const replay = createReplayView('v', { reducedMotion: () => true });
    replay.load(comparison);
    return [renderRun('Baseline', baseline), renderRun('Candidate', candidate), renderStandsOut(investigation, 'v'),
      renderFailures(candidate, 'v'), comparison.differentJobs ? renderDifferentJobs(comparison.differentJobs, 'v') : null,
      renderWarnings(comparison, 'v'), replay.section(), jobs.section(comparison)];
  });
  return checkOutputs({
    texts: [sentence, ...summaryFacts(investigation).map(factText), renderMarkdownSummary(comparison), renderComparisonImage(comparison),
      ...views.flatMap(view => viewText(view))],
    html: [renderReport(comparison)],
    hiddenImages: [renderComparisonImage(comparison, { hideNames: true })],
    names: [...runNames(baseline), ...runNames(candidate)],
    hidden: hiddenValues([baseline, candidate]),
  });
}

function historyOutputs(history, baselines) {
  const views = withDocument(() => [renderHistory(history, { uid: 'v', onReplay: () => {} })]);
  return checkOutputs({
    texts: [...summaryFacts(investigateHistory(history)).map(factText), renderHistoryMarkdownSummary(history), renderHistoryImage(history),
      ...views.flatMap(view => viewText(view))],
    html: [renderHistoryReport(history)],
    hiddenImages: [renderHistoryImage(history, { hideNames: true })],
    names: [...runNames(history.candidate), ...baselines.flatMap(runNames)],
    hidden: hiddenValues([history.candidate, ...baselines]),
  });
}

const facts = run => ({ jobs: run.jobs.length, attempt: run.attempt, conclusion: run.conclusion });

/**
 * The performance budget with the defaults the Action and the command line use:
 * a known result, numbers that are null or finite, and never a failure unless asked.
 */
export function checkBudget(budget) {
  const problems = [];
  if (!BUDGET_RESULTS.includes(budget?.result)) problems.push(`budget: unknown result ${budget?.result}`);
  for (const [key, value] of Object.entries(budget?.measurements ?? {})) {
    if (key !== 'mode' && value !== null && !(typeof value === 'number' && Number.isFinite(value))) problems.push(`budget: ${key} is ${value}`);
  }
  if (budget?.shouldFail) problems.push('budget: shouldFail without fail-on-regression');
  if (budget?.result === 'budget_exceeded' && budget.measurements.changeMs !== null && budget.measurements.changeMs <= 0 &&
      !budget.checks.some(check => check.name === 'max-duration' && check.status === 'exceeded')) problems.push('budget: exceeded without an increase');
  if (typeof budget?.reason !== 'string' || !budget.reason) problems.push('budget: no reason');
  return problems;
}

async function previousMode(url, options) {
  const { baseline, candidate, branchNote, baselineUrl } = await loadPrevious(url, options);
  // The path the web app, the Action, and the command line share, with the Action's default budget.
  const analysis = analyzePair(baseline, candidate, { branchNote });
  const comparison = { ...analysis, budget: evaluateBudget(analysis, DEFAULT_BUDGET) };
  const problems = [...checkComparison(comparison), ...pairOutputs(comparison), ...checkBudget(comparison.budget)];
  return { baselineUrl, candidate: facts(candidate), baselineJobs: baseline.jobs.length, deltaMs: comparison.summary.deltaMs,
    warnings: comparison.warnings, timeline: buildTimeline(comparison).available, budget: comparison.budget.result, problems };
}

async function historyMode(url, options) {
  const loaded = await loadHistory(url, options);
  const { candidate, baselines, noBaselineReason } = loaded;
  const analysis = analyzeLoadedHistory(loaded);
  const history = { ...analysis, budget: evaluateBudget(analysis, DEFAULT_BUDGET) };
  const problems = [...checkHistory(history), ...historyOutputs(history, baselines), ...checkBudget(history.budget)];
  // Replay from history compares the candidate with one earlier run, without a request.
  for (const baseline of baselines) {
    for (const problem of checkComparison(compareRuns(baseline, candidate))) problems.push(`replay of #${baseline.runId}: ${problem}`);
  }
  return { candidate: facts(candidate), discovered: history.discoveredCount, timed: history.sampleCount,
    unavailable: history.unavailableCount, noBaselineReason, deltaMs: history.deltaMs, warnings: history.warnings, budget: history.budget.result, problems };
}

/** Both of the page's one-URL analyses for one public run, as the page would run them. */
export async function analyzeRun(url, { fetchImpl, timeoutMs = 240_000 } = {}) {
  const cache = createRunCache();
  const result = { url, modes: {} };
  for (const mode of MODES) {
    let requests = 0;
    const counted = (...args) => { requests++; return fetchImpl(...args); };
    const started = performance.now();
    let entry;
    try {
      const run = mode === 'previous' ? previousMode : historyMode;
      entry = await run(url, { fetchImpl: counted, signal: AbortSignal.timeout(timeoutMs), cache });
      entry.outcome = entry.problems.length ? 'unexplained' : 'result';
    } catch (error) {
      entry = { outcome: classifyError(error), message: String(error?.message ?? error).slice(0, 400) };
      if (entry.outcome === 'unexplained') entry.stack = String(error?.stack ?? '').split('\n').slice(0, 5).join('\n');
    }
    result.modes[mode] = { ...entry, requests, ms: Math.round(performance.now() - started) };
  }
  return result;
}

const percentile = (values, p) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] : null;
};

/** A Markdown summary of one validation run. */
export function summarize(results) {
  const repositories = new Set(results.map(item => parseRunUrl(item.url).repository));
  const lines = [`# Public run validation`, '',
    `${results.length} runs from ${repositories.size} ${repositories.size === 1 ? 'repository' : 'repositories'}, each analyzed with **Previous successful run** and **Compare with history**.`, ''];
  lines.push('| Mode | Result | Refused | Rate limit | Timeout | Unexplained | Requests (median, max) | Seconds (median, max) |', '| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |');
  for (const mode of MODES) {
    const entries = results.map(item => item.modes[mode]).filter(Boolean);
    const count = outcome => entries.filter(entry => entry.outcome === outcome).length;
    const requests = entries.map(entry => entry.requests);
    const seconds = entries.map(entry => entry.ms / 1000);
    lines.push(`| ${mode} | ${count('result')} | ${count('refused')} | ${count('rate-limit')} | ${count('timeout')} | ${count('unexplained')} | ${percentile(requests, 0.5)}, ${Math.max(0, ...requests)} | ${percentile(seconds, 0.5)?.toFixed(1)}, ${Math.max(0, ...seconds).toFixed(1)} |`);
  }
  const unexplained = results.flatMap(item => MODES.filter(mode => item.modes[mode]?.outcome === 'unexplained')
    .map(mode => `- ${mode} · ${item.url}: ${(item.modes[mode].problems ?? [item.modes[mode].message]).join('; ')}`));
  lines.push('', '## Unexplained', '', ...(unexplained.length ? unexplained : ['None.']));
  const refusals = new Map();
  for (const item of results) {
    for (const mode of MODES) {
      const entry = item.modes[mode];
      if (entry?.outcome !== 'refused') continue;
      const key = `${mode} · ${refusalKey(entry.message)}`;
      const group = refusals.get(key) ?? { count: 0, example: item.url };
      group.count++;
      refusals.set(key, group);
    }
  }
  lines.push('', '## Refusals shown to the reader', '', ...(refusals.size
    ? [...refusals].sort((a, b) => b[1].count - a[1].count).map(([key, group]) => `- ${group.count} × ${key} (for example ${group.example})`)
    : ['None.']));
  const warnings = new Map();
  for (const item of results) {
    for (const mode of MODES) {
      for (const warning of item.modes[mode]?.warnings ?? []) {
        const key = `${mode} · ${refusalKey(warning).replace(/"[^"]*"/g, '"…"').slice(0, 120)}`;
        warnings.set(key, (warnings.get(key) ?? 0) + 1);
      }
    }
  }
  lines.push('', '## Warnings shown with results', '', ...[...warnings].sort((a, b) => b[1] - a[1]).map(([key, count]) => `- ${count} × ${key}`));
  const shapes = results.map(item => item.modes.history?.candidate ?? item.modes.previous?.candidate).filter(Boolean);
  const conclusions = new Map();
  for (const shape of shapes) conclusions.set(shape.conclusion, (conclusions.get(shape.conclusion) ?? 0) + 1);
  lines.push('', '## Runs', '',
    `- Conclusions: ${[...conclusions].map(([name, count]) => `${name ?? 'none'} ${count}`).join(', ')}.`,
    `- Reruns (attempt above 1): ${shapes.filter(shape => shape.attempt > 1).length}.`,
    `- Jobs per run: ${Math.min(...shapes.map(shape => shape.jobs))} to ${Math.max(...shapes.map(shape => shape.jobs))}, median ${percentile(shapes.map(shape => shape.jobs), 0.5)}.`);
  return `${lines.join('\n')}\n`;
}

async function mapLimited(items, limit, work) {
  const output = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      output[index] = await work(items[index], index);
    }
  }));
  return output;
}

function parseArgs(args) {
  const options = { perRepo: 5, concurrency: 3, minRemaining: 300, timeoutSeconds: 240, urls: null, repositories: [] };
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    const value = () => args[++index];
    if (arg === '--per-repo') options.perRepo = Number(value());
    else if (arg === '--concurrency') options.concurrency = Number(value());
    else if (arg === '--min-remaining') options.minRemaining = Number(value());
    else if (arg === '--timeout') options.timeoutSeconds = Number(value());
    else if (arg === '--urls') options.urls = value();
    else if (/^[\w.-]+\/[\w.-]+$/.test(arg)) options.repositories.push(arg);
    else throw new Error(`Unknown argument: ${arg}`);
  }
  if (!options.urls && !options.repositories.length) throw new Error('Name repositories as owner/repo, or pass --urls FILE.');
  return options;
}

async function main(args) {
  const options = parseArgs(args);
  let remaining = Infinity;
  const fetchImpl = createGhFetch({ onResponse: response => {
    const value = Number(response.headers.get('x-ratelimit-remaining'));
    if (response.headers.has('x-ratelimit-remaining') && Number.isFinite(value)) remaining = value;
  } });
  let urls;
  if (options.urls) {
    urls = (await readFile(options.urls, 'utf8')).split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith('#'));
  } else {
    urls = [];
    for (const repository of options.repositories) {
      const response = await fetchImpl(`${API}/repos/${repository}/actions/runs?status=completed&per_page=100`, {});
      if (!response.ok) { console.error(`${repository}: HTTP ${response.status}, skipped`); continue; }
      const { workflow_runs: runs = [] } = await response.json();
      urls.push(...pickRuns(runs, options.perRepo).map(run => run.html_url));
    }
  }
  const target = fileURLToPath(new URL('../work/public-validation/', import.meta.url));
  await mkdir(target, { recursive: true });
  if (!options.urls) await writeFile(path.join(target, 'sample.txt'), `${urls.join('\n')}\n`);
  console.error(`${urls.length} runs; analyzing with ${options.concurrency} at a time.`);
  const results = (await mapLimited(urls, options.concurrency, async (url, index) => {
    if (remaining < options.minRemaining) {
      console.error(`${index + 1}/${urls.length} skipped: ${remaining} requests left this hour`);
      return null;
    }
    const result = await analyzeRun(url, { fetchImpl, timeoutMs: options.timeoutSeconds * 1000 });
    console.error(`${index + 1}/${urls.length} ${MODES.map(mode => `${mode} ${result.modes[mode].outcome}`).join(', ')} · ${url}`);
    return result;
  })).filter(Boolean);
  const report = summarize(results);
  const serialized = JSON.stringify({ checkedAt: new Date().toISOString(), results }, null, 2);
  if (TOKEN.test(serialized) || TOKEN.test(report)) throw new Error('Refusing to save output that contains something shaped like a token.');
  await writeFile(path.join(target, 'results.json'), serialized);
  await writeFile(path.join(target, 'summary.md'), report);
  console.log(report);
  if (results.some(item => MODES.some(mode => item.modes[mode].outcome === 'unexplained'))) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(error => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 2;
  });
}
