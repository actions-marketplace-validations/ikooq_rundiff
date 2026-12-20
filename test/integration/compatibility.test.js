/**
 * The web app, the GitHub Action, and the browser extension read the same runs
 * from one GitHub double and must agree: the same elapsed times, job and step
 * changes, failures, warnings, and "What stands out", as their Markdown shows
 * them. Only differences listed in docs/COMPATIBILITY.md are allowed: the
 * Action's own wording of a few notes, and the web app's matrix warning.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeLoadedHistory, analyzePair } from '../../src/core/analysis.js';
import { DEFAULT_BUDGET, evaluateBudget } from '../../src/core/budgets.js';
import { createJobPaging, fetchRun } from '../../src/github/client.js';
import { loadHistory, loadPrevious } from '../../src/github/load.js';
import { createWorkflowFiles, pairMatrixCheck } from '../../src/github/workflow-file.js';
import { renderHistoryMarkdownSummary, renderMarkdownSummary } from '../../src/io/markdown.js';
import { analyze, forAction } from '../../action/run.js';
import { createAnalysisCache, runAnalysis } from '../../extension/background/analysis.js';
import { REPOSITORY, ciJobs, earlierSuccesses, githubDouble, job, onRunner, run, runUrl, step, success } from '../fixtures/compat/github.js';

/** The web app's live path, as src/main.js runs it, without the page. */
async function web(mode, { fetchImpl, url, baselineUrl = null, files = null }) {
  if (mode === 'history') {
    const loaded = await loadHistory(url, { fetchImpl });
    const history = analyzeLoadedHistory(loaded);
    const budgeted = { ...history, budget: evaluateBudget(history, DEFAULT_BUDGET) };
    return { history, markdown: renderHistoryMarkdownSummary(history), budgeted: renderHistoryMarkdownSummary(budgeted), budget: budgeted.budget };
  }
  let baseline;
  let candidate;
  let branchNote = null;
  if (mode === 'previous') {
    ({ baseline, candidate, branchNote } = await loadPrevious(url, { fetchImpl }));
  } else {
    const paging = createJobPaging();
    [baseline, candidate] = await Promise.all([fetchRun(baselineUrl, { fetchImpl, paging }), fetchRun(url, { fetchImpl, paging })]);
  }
  const matrixWarning = files ? await pairMatrixCheck(baseline, candidate, { files }) : null;
  const comparison = analyzePair(baseline, candidate, { branchNote, matrixWarning });
  const plain = analyzePair(baseline, candidate, { branchNote });
  const budgeted = { ...plain, budget: evaluateBudget(plain, DEFAULT_BUDGET) };
  return { comparison, markdown: renderMarkdownSummary(comparison), plain: renderMarkdownSummary(plain), budgeted: renderMarkdownSummary(budgeted), budget: budgeted.budget };
}

/** The GitHub Action's analysis of a run in this repository. */
function action(mode, { fetchImpl, runId, attempt = null }) {
  return analyze({ repository: REPOSITORY, runId, attempt, mode, token: 'test-token' }, { fetchImpl });
}

/** The extension's background analysis. */
function extension(mode, { fetchImpl, url, baselineUrl = null, matrixFiles = null }) {
  return runAnalysis({ mode, url, baseline: baselineUrl ? { url: baselineUrl } : null }, { fetchImpl, cache: createAnalysisCache(), matrixFiles });
}

const ms = value => (typeof value === 'number' && Number.isFinite(value) ? String(Math.round(value)) : '');

/**
 * Run all three products on one scenario and compare them. Returns the web
 * result, so a test can also check that the scenario shows what it is about.
 */
async function agree(runs, { mode, runId, attempt = null, defaultBranch = 'main' }) {
  const url = runUrl(runId, attempt);
  const double = githubDouble(runs, { defaultBranch });
  const fromWeb = await web(mode, { fetchImpl: double.fetchImpl, url });
  const fromAction = await action(mode, { fetchImpl: double.fetchImpl, runId, attempt });
  const fromExtension = await extension(mode, { fetchImpl: double.fetchImpl, url });
  assert.equal(fromExtension.markdown, fromWeb.markdown, 'extension and web app');
  // The Action always judges its default budget; the web app does when its link asks for one.
  assert.equal(fromAction.markdown, forAction(fromWeb.budgeted), 'Action and web app with the same budget, in the Action\'s words');
  assert.equal(fromAction.outputs['budget-result'], fromWeb.budget.result);
  const numbers = mode === 'history'
    ? [fromWeb.history.candidateDurationMs, fromWeb.history.baselineMedianMs, fromWeb.history.deltaMs]
    : [fromWeb.comparison.summary.candidateDurationMs, fromWeb.comparison.summary.baselineDurationMs, fromWeb.comparison.summary.deltaMs];
  assert.deepEqual([fromAction.outputs['candidate-ms'], fromAction.outputs['baseline-ms'], fromAction.outputs['change-ms']], numbers.map(ms));
  assert.equal(fromAction.outputs.result, mode === 'history' && fromWeb.history.noBaselineReason ? 'alone' : 'compared');
  assert.ok(double.calls.every(call => call.credentials === 'omit'), 'no cookies are sent');
  return fromWeb;
}

const candidate = (jobs, { conclusion = 'success', id = 106, number = 46, minute = 300, ...options } = {}) =>
  run(id, number, minute, [{ status: 'completed', conclusion, jobs }], options);

test('elapsed, job, and step times: a slower run against history and the previous success', async () => {
  const runs = [...earlierSuccesses(), candidate(ciJobs(1.6))];
  const history = await agree(runs, { mode: 'history', runId: 106 });
  assert.equal(history.history.sampleCount, 5);
  assert.match(history.markdown, /test \(ubuntu\)/);
  assert.match(history.markdown, /Run tests/, 'the step that changed most');
  const previous = await agree(runs, { mode: 'previous', runId: 106 });
  assert.equal(previous.comparison.summary.deltaMs, 50_000, 'the test job, the last to finish, ends at 180 s instead of 130 s');
});

test('a failed run: the first failed job and step', async () => {
  const runs = [...earlierSuccesses(), candidate(ciJobs(1, { testConclusion: 'failure' }), { conclusion: 'failure' })];
  for (const mode of ['history', 'previous']) {
    const result = await agree(runs, { mode, runId: 106 });
    assert.match(result.markdown, /Run tests/);
    assert.match(result.markdown, /fail/i);
  }
});

test('a partial rerun: only the jobs that ran again, and a warning', async () => {
  const rerun = run(106, 46, 300, [
    { status: 'completed', conclusion: 'failure', jobs: ciJobs(1, { testConclusion: 'failure' }) },
    { status: 'completed', conclusion: 'success', jobs: [ciJobs(1.2)[1]] },
  ]);
  // An earlier success that is itself a rerun is left out of a history, which uses first attempts only.
  const earlier = earlierSuccesses();
  earlier[4] = run(105, 45, 240, [{ status: 'completed', conclusion: 'failure', jobs: ciJobs(1) }, success(ciJobs(1.1))]);
  const runs = [...earlier, rerun];
  const history = await agree(runs, { mode: 'history', runId: 106, attempt: 2 });
  assert.match(history.markdown, /rerun/i);
  assert.match(history.markdown, /1 successful rerun\(s\) were excluded/);
  const previous = await agree(runs, { mode: 'previous', runId: 106, attempt: 2 });
  assert.match(previous.markdown, /rerun/i);
});

test('cancelled jobs and a cancelled run', async () => {
  const jobs = ciJobs(1);
  jobs[1] = job('test (ubuntu)', 0, 50, [step('Set up job', 0, 3), step('Run tests', 3, 50, 'cancelled')], 'cancelled');
  jobs[2] = job('build', 0, 50, [step('Set up job', 0, 2), step('Compile', 2, 50, 'cancelled')], 'cancelled');
  const runs = [...earlierSuccesses(), candidate(jobs, { conclusion: 'cancelled' })];
  for (const mode of ['history', 'previous']) {
    const result = await agree(runs, { mode, runId: 106 });
    assert.match(result.markdown, /cancel/i);
  }
});

test('unknown timing stays unknown, never zero', async () => {
  const jobs = ciJobs(1);
  jobs[2] = job('build', 0, null, [step('Set up job', 0, 2), step('Compile', null, null)]);
  const runs = [...earlierSuccesses(), candidate(jobs)];
  const history = await agree(runs, { mode: 'history', runId: 106 });
  assert.equal(history.history.candidateDurationMs, null);
  const previous = await agree(runs, { mode: 'previous', runId: 106 });
  assert.equal(previous.comparison.summary.candidateDurationMs, null, 'the Action\'s candidate-ms is empty, as agree() checked');
  assert.match(previous.markdown, /\| build \| matched \| 1 m 30 s \| Unknown \| Unknown \|/);
  assert.match(previous.markdown, /Step "Compile" in job "build" has an unknown duration/);
});

test('jobs that ran in only one of the runs', async () => {
  const jobs = ciJobs(1).filter(item => item.name !== 'lint');
  jobs.push(job('docs', 0, 30, [step('Build docs', 0, 30)]));
  const runs = [...earlierSuccesses(), candidate(jobs)];
  // A history lists the candidate's jobs; the pair also names the job that ran only before.
  assert.match((await agree(runs, { mode: 'history', runId: 106 })).markdown, /\| docs \| success \| — \| 30 s \| — \| 0\/5 \|/);
  const previous = await agree(runs, { mode: 'previous', runId: 106 });
  assert.match(previous.markdown, /docs/);
  assert.match(previous.markdown, /lint/);
});

test('a branch without earlier successes is compared with the default branch, and says so', async () => {
  const runs = [...earlierSuccesses(), candidate(ciJobs(1.3), { branch: 'feature/x', event: 'pull_request' })];
  for (const mode of ['history', 'previous']) {
    const result = await agree(runs, { mode, runId: 106 });
    assert.match(result.markdown, /Different branches/);
  }
});

test('a run with too few or no earlier successes', async () => {
  const few = [...earlierSuccesses().slice(0, 2), candidate(ciJobs(1.2), { number: 43 })];
  const history = await agree(few, { mode: 'history', runId: 106 });
  assert.equal(history.history.sampleCount, 2);
  const alone = await agree([candidate(ciJobs(1), { number: 1 })], { mode: 'history', runId: 106 });
  assert.ok(alone.history.noBaselineReason);
  assert.equal(alone.history.baselineMedianMs, null);
  // Previous success: the web app and the extension stop with an error; the Action summarizes the run alone.
  const double = githubDouble([candidate(ciJobs(1), { number: 1 })]);
  await assert.rejects(web('previous', { fetchImpl: double.fetchImpl, url: runUrl(106) }), /To see this run on its own, choose Compare with history/);
  await assert.rejects(extension('previous', { fetchImpl: double.fetchImpl, url: runUrl(106) }), /choose Compare with history/);
  const fromAction = await action('previous', { fetchImpl: double.fetchImpl, runId: 106 });
  assert.equal(fromAction.outputs.result, 'alone');
});

test('two runs of different workflows: the web app and the extension\'s saved baseline agree; the Action has no such mode', async () => {
  const release = run(301, 7, 100, [success([job('publish', 0, 70, [step('Publish', 0, 70)])])], { workflowId: 12, workflowName: 'CI', path: '.github/workflows/ci-copy.yml' });
  const runs = [...earlierSuccesses(), candidate(ciJobs(1)), release];
  const double = githubDouble(runs);
  const fromWeb = await web('pair', { fetchImpl: double.fetchImpl, url: runUrl(106), baselineUrl: runUrl(301) });
  const fromExtension = await extension('baseline', { fetchImpl: double.fetchImpl, url: runUrl(106), baselineUrl: runUrl(301) });
  assert.equal(fromExtension.markdown, fromWeb.markdown);
  assert.match(fromWeb.markdown, /Different workflow files/);
});

test('matrix values a job name hides: the web app warns, the extension when its check is on, the Action never', async () => {
  const packages = os => [job('Package linux', 0, os === 'ubuntu-24.04' ? 95 : 80, [step('Build', 0, 80)]), job('Package windows', 0, 120, [step('Build', 0, 120)])];
  const runs = [
    run(201, 61, 0, [success(packages('ubuntu-22.04'))], { workflowId: 21, workflowName: 'Package', path: '.github/workflows/package.yml' }),
    run(202, 62, 60, [success(packages('ubuntu-24.04'))], { workflowId: 21, workflowName: 'Package', path: '.github/workflows/package.yml' }),
  ];
  const workflow = os => `jobs:\n  package:\n    name: Package \${{ matrix.target }}\n    strategy:\n      matrix:\n        include:\n          - { target: linux, os: ${os} }\n          - { target: windows, os: windows-2022 }\n`;
  const raw = { 201: workflow('ubuntu-22.04'), 202: workflow('ubuntu-24.04') };
  const files = createWorkflowFiles({
    fetchImpl: async target => {
      const id = Object.keys(raw).find(key => String(target).includes(`/${String(key).padStart(40, 'a').slice(-40).replace(/[^0-9a-f]/g, 'a')}/`));
      return id ? new Response(raw[id]) : new Response('404: Not Found', { status: 404 });
    },
  });
  const double = githubDouble(runs);
  const fromWeb = await web('previous', { fetchImpl: double.fetchImpl, url: runUrl(202), files });
  const fromAction = await action('previous', { fetchImpl: double.fetchImpl, runId: 202 });
  const fromExtension = await extension('previous', { fetchImpl: double.fetchImpl, url: runUrl(202) });
  assert.match(fromWeb.markdown, /os: ubuntu-22\.04 → ubuntu-24\.04/);
  assert.notEqual(fromWeb.markdown, fromWeb.plain);
  assert.equal(fromExtension.markdown, fromWeb.plain, 'the extension\'s matrix check is off by default');
  const checked = await extension('previous', { fetchImpl: double.fetchImpl, url: runUrl(202), matrixFiles: files });
  assert.equal(checked.markdown, fromWeb.markdown, 'with the check on, the same warning as the web app');
  assert.equal(fromAction.markdown, forAction(fromWeb.budgeted));
});

test('a job whose runner labels changed: every product warns on that job, and keeps its time as measured', async () => {
  // As in a public case: a macOS job moved from macos-14 to macos-15 between runs.
  const earlier = earlierSuccesses().map(entry => ({ ...entry,
    attempts: entry.attempts.map(attempt => ({ ...attempt, jobs: onRunner(attempt.jobs, 'build', ['macos-14']) })) }));
  const moved = earlier.map((entry, index) => (index < 2 ? entry : { ...entry,
    attempts: entry.attempts.map(attempt => ({ ...attempt, jobs: onRunner(attempt.jobs, 'build', ['macos-15']) })) }));
  const runs = [...moved, candidate(onRunner(ciJobs(1), 'build', ['macos-15']))];
  const history = await agree(runs, { mode: 'history', runId: 106 });
  const build = history.history.jobs.find(item => item.name === 'build');
  assert.deepEqual(build.runnerChange, { candidate: ['macos-15'], earlier: ['macos-14'], differing: 2, known: 5 });
  assert.equal(build.coverage, 5, 'no earlier time is left out');
  assert.match(history.markdown, /\| build \(Runner macos-14 → macos-15 in 2 of 5 earlier runs\) \|/);
  assert.match(history.markdown, /Runner labels changed: "build" macos-14 → macos-15 in 2 of 5 earlier runs\. Its time may not be comparable/);

  const pairRuns = [...earlier, candidate(onRunner(ciJobs(1), 'build', ['macos-15']))];
  const previous = await agree(pairRuns, { mode: 'previous', runId: 106 });
  const row = previous.comparison.jobs.find(item => item.name === 'build');
  assert.deepEqual(row.runnerChange, { baseline: ['macos-14'], candidate: ['macos-15'] });
  assert.equal(row.deltaMs, 0, 'the time is compared as measured');
  assert.match(previous.markdown, /\| build \(Runner macos-14 → macos-15\) \|/);
  assert.match(previous.markdown, /Runner labels changed: "build" macos-14 → macos-15\./);
});
