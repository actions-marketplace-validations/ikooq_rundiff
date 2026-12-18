import test from 'node:test';
import assert from 'node:assert/strict';
import { BUDGET_RESULTS, BudgetError, DEFAULT_BUDGET, evaluateBudget, normalizeBudget } from '../../src/core/budgets.js';
import { analyzeHistory } from '../../src/core/history.js';
import { compareRuns } from '../../src/core/compare.js';
import { createDemo, createFailureDemo } from '../../src/samples/demo.js';

const at = seconds => new Date(Date.UTC(2026, 0, 15, 12, 0, 0) + seconds * 1000).toISOString();

/** A one-job run that took `seconds`, or whose end is unknown when `seconds` is null. */
function snapshot(runId, seconds, { conclusion = 'success', attempt = 1, workflowId = 7, start = 0 } = {}) {
  const run = structuredClone(createDemo().baseline);
  run.runId = runId;
  run.url = `https://github.com/example/rundiff-demo/actions/runs/${runId}`;
  run.attempt = attempt;
  run.conclusion = conclusion;
  run.startedAt = at(start);
  run.completedAt = seconds === null ? null : at(start + seconds);
  run.context = { workflowId, branch: 'main', event: 'push', headRepository: 'example/rundiff-demo', headSha: null, workflowPath: null };
  run.jobs = [{ ...run.jobs[0], conclusion, startedAt: at(start), completedAt: seconds === null ? null : at(start + seconds), steps: [] }];
  return run;
}

const history = (candidateSeconds, earlier, options = {}) =>
  analyzeHistory(snapshot(200, candidateSeconds, options), earlier.map((seconds, index) => snapshot(100 + index, seconds)));
const pair = (baselineSeconds, candidateSeconds, options = {}) =>
  compareRuns(snapshot(100, baselineSeconds, options.baseline), snapshot(200, candidateSeconds, options.candidate));

test('budget settings: defaults, strings from an input, empty turns a limit off, and nothing unknown', () => {
  assert.deepEqual({ ...normalizeBudget() }, { ...DEFAULT_BUDGET });
  assert.deepEqual({ ...normalizeBudget({ maxIncreasePercent: '10', minIncreaseSeconds: ' 5 ', minimumSamples: '1', maxDurationSeconds: '600', failOnRegression: 'TRUE' }) },
    { maxIncreasePercent: 10, minIncreaseSeconds: 5, minimumSamples: 1, maxDurationSeconds: 600, failOnRegression: true });
  assert.equal(normalizeBudget({ maxIncreasePercent: '' }).maxIncreasePercent, null);
  for (const input of [{ maxIncreasePercent: -1 }, { maxIncreasePercent: 'abc' }, { minIncreaseSeconds: Infinity }, { minimumSamples: 0 },
    { minimumSamples: 6 }, { minimumSamples: 2.5 }, { maxDurationSeconds: 0 }, { failOnRegression: 'yes' }, { maxIncrease: 5 }, [], null]) {
    assert.throws(() => normalizeBudget(input), BudgetError, JSON.stringify(input));
  }
  assert.deepEqual(BUDGET_RESULTS, ['within_budget', 'budget_exceeded', 'insufficient_data', 'not_comparable', 'unavailable']);
});

test('history: an increase beyond both limits exceeds the budget; one of them alone does not', () => {
  const earlier = [100, 100, 100, 100, 100];
  const slow = evaluateBudget(history(160, earlier));
  assert.equal(slow.result, 'budget_exceeded');
  assert.deepEqual(slow.measurements, { mode: 'history', candidateMs: 160_000, baselineMs: 100_000, changeMs: 60_000, changePercent: 60, sampleCount: 5 });
  assert.equal(slow.shouldFail, false, 'informational by default');
  assert.match(slow.reason, /not a proven cause/);
  // 20 s and 20 %: under both.
  assert.equal(evaluateBudget(history(120, earlier)).result, 'within_budget');
  // 40 s but only 10 % of a long run: the percentage holds it back.
  assert.equal(evaluateBudget(history(440, [400, 400, 400])).result, 'within_budget');
  // 50 % but only 5 s of a short run: the seconds hold it back.
  assert.equal(evaluateBudget(history(15, [10, 10, 10])).result, 'within_budget');
  // Exactly at the limits is not over them.
  assert.equal(evaluateBudget(history(130, [100, 100, 100]), { maxIncreasePercent: 30, minIncreaseSeconds: 30 }).result, 'within_budget');
  assert.equal(evaluateBudget(history(130, [100, 100, 100]), { maxIncreasePercent: 5, minIncreaseSeconds: 30 }).result, 'within_budget', 'exactly the seconds');
  assert.equal(evaluateBudget(history(130, [100, 100, 100]), { maxIncreasePercent: 30, minIncreaseSeconds: 5 }).result, 'within_budget', 'exactly the percentage');
  // Faster is never a regression.
  assert.equal(evaluateBudget(history(40, earlier)).result, 'within_budget');
});

test('failing only when asked, and never for anything but an exceeded budget', () => {
  const earlier = [100, 100, 100];
  assert.equal(evaluateBudget(history(200, earlier), { failOnRegression: true }).shouldFail, true);
  assert.equal(evaluateBudget(history(100, earlier), { failOnRegression: true }).shouldFail, false);
  assert.equal(evaluateBudget(history(200, [100]), { failOnRegression: true }).shouldFail, false, 'insufficient data does not fail');
  assert.equal(evaluateBudget(null, { failOnRegression: true }, { unavailableReason: 'GitHub could not be reached.' }).shouldFail, false);
});

test('too few timed earlier runs is insufficient data, not a regression', () => {
  const result = evaluateBudget(history(300, [100, 100]));
  assert.equal(result.result, 'insufficient_data');
  assert.match(result.reason, /2 timed earlier runs, fewer than the 3/);
  assert.equal(evaluateBudget(history(300, [100, 100]), { minimumSamples: 2 }).result, 'budget_exceeded');
  // An earlier run without a known time does not count.
  assert.equal(evaluateBudget(history(300, [100, 100, null])).result, 'insufficient_data');
});

test('unknown time is never zero: insufficient data', () => {
  const unknown = evaluateBudget(history(null, [100, 100, 100]));
  assert.equal(unknown.result, 'insufficient_data');
  assert.equal(unknown.measurements.candidateMs, null);
  assert.equal(unknown.measurements.changeMs, null);
  const alone = evaluateBudget(analyzeHistory(snapshot(200, 100), [], { noBaselineReason: 'No earlier successful run was found.' }));
  assert.equal(alone.result, 'insufficient_data');
  assert.match(alone.reason, /No earlier successful run/);
});

test('runs that did not do the same work are not comparable', () => {
  const earlier = [100, 100, 100];
  const failed = evaluateBudget(history(30, earlier, { conclusion: 'failure' }));
  assert.equal(failed.result, 'not_comparable', 'a failed run that stopped early is not faster');
  assert.match(failed.reason, /did not succeed \(failure\)/);
  assert.equal(evaluateBudget(history(500, earlier, { conclusion: 'cancelled' })).result, 'not_comparable');
  assert.equal(evaluateBudget(history(200, earlier, { attempt: 2 })).result, 'not_comparable', 'a partial rerun');
  const { baseline, candidate } = createFailureDemo();
  assert.equal(evaluateBudget(compareRuns(baseline, candidate), { minimumSamples: 1 }).result, 'not_comparable');
  assert.equal(evaluateBudget(pair(100, 300, { baseline: { conclusion: 'failure' } }), { minimumSamples: 1 }).result, 'not_comparable');
  assert.equal(evaluateBudget(pair(100, 300, { baseline: { workflowId: 8 } }), { minimumSamples: 1 }).result, 'not_comparable');
});

test('two runs count as one measurement', () => {
  assert.equal(evaluateBudget(pair(100, 300)).result, 'insufficient_data', 'the default asks for three');
  const judged = evaluateBudget(pair(100, 300), { minimumSamples: 1 });
  assert.equal(judged.result, 'budget_exceeded');
  assert.equal(judged.measurements.mode, 'pair');
  assert.equal(judged.measurements.sampleCount, 1);
});

test('a zero baseline gives no percentage and no division by zero', () => {
  const zero = evaluateBudget(pair(0, 100), { minimumSamples: 1 });
  assert.equal(zero.measurements.changePercent, null);
  assert.equal(zero.result, 'budget_exceeded', 'any increase from zero is beyond any percentage');
  assert.equal(evaluateBudget(pair(0, 10), { minimumSamples: 1 }).result, 'within_budget', 'but still under the seconds floor');
  assert.equal(evaluateBudget(pair(0, 0), { minimumSamples: 1 }).result, 'within_budget');
});

test('a maximum duration needs only this run, and is reported apart', () => {
  const long = evaluateBudget(history(700, [690, 700]), { maxDurationSeconds: 600 });
  assert.equal(long.result, 'budget_exceeded', 'over the limit even with too few earlier runs to judge an increase');
  assert.deepEqual(long.checks.map(check => [check.name, check.status]), [['max-duration', 'exceeded'], ['increase', 'unknown']]);
  assert.equal(evaluateBudget(history(500, [100, 100, 100]), { maxDurationSeconds: 600, maxIncreasePercent: null, minIncreaseSeconds: null }).result, 'within_budget');
  assert.equal(evaluateBudget(history(null, [100]), { maxDurationSeconds: 600, maxIncreasePercent: null, minIncreaseSeconds: null }).result, 'insufficient_data');
  const off = evaluateBudget(history(500, [100]), { maxIncreasePercent: null, minIncreaseSeconds: null });
  assert.equal(off.result, 'within_budget');
  assert.match(off.reason, /No limit is set/);
});

test('warnings: an increase within the earlier range, and jobs that ran in only one run', () => {
  const noisy = evaluateBudget(history(160, [100, 100, 100, 100, 170]), { minIncreaseSeconds: 10, maxIncreasePercent: 10 });
  assert.equal(noisy.result, 'budget_exceeded');
  assert.match(noisy.warnings.join(' '), /within the range of the earlier runs/);
  // The candidate also ran a job that finished after the baseline's whole run.
  const before = snapshot(100, 100);
  const after = snapshot(200, 100);
  after.jobs.push({ ...after.jobs[0], id: 99, name: 'e2e', completedAt: at(250) });
  after.completedAt = at(250);
  const different = evaluateBudget(compareRuns(before, after), { minimumSamples: 1 });
  assert.equal(different.result, 'budget_exceeded');
  assert.match(different.warnings.join(' '), /ran in only one of the runs/);
  assert.equal(evaluateBudget(pair(100, 250), { minimumSamples: 1 }).warnings.length, 0);
});

test('unavailable: no result, with the reason given', () => {
  const missing = evaluateBudget(null, DEFAULT_BUDGET, { unavailableReason: 'GitHub API rate limit reached.' });
  assert.equal(missing.result, 'unavailable');
  assert.equal(missing.reason, 'GitHub API rate limit reached.');
  assert.equal(missing.exceeded, false);
});

test('the result is plain data that survives JSON', () => {
  const result = evaluateBudget(history(160, [100, 100, 100]));
  assert.deepEqual(JSON.parse(JSON.stringify(result)), { ...result, limits: { ...result.limits } });
});
