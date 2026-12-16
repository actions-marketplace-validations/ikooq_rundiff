import test from 'node:test';
import assert from 'node:assert/strict';
import { compareRuns } from '../../src/core/compare.js';
import { analyzeHistory } from '../../src/core/history.js';
import {
  countOutcomes, describeCacheSteps, describeHistoryCacheSteps, describeParallelism, describeSpread, investigateHistory, investigatePair,
  isCacheStep, rankChanges, rankHistoryChanges,
} from '../../src/core/investigation.js';

const at = seconds => new Date(Date.UTC(2026, 11, 1) + seconds * 1000).toISOString();
const step = (name, from, to, conclusion = 'success') => ({ name, number: 1, status: 'completed', conclusion, startedAt: at(from), completedAt: at(to) });
const job = (name, from, to, extra = {}) => ({ id: from + 1, name, status: 'completed', conclusion: 'success', startedAt: at(from), completedAt: at(to), steps: [], ...extra });
const run = (runId, jobs, extra = {}) => ({ schemaVersion: 1, repository: 'owner/repo', workflowName: 'CI', runId, attempt: 1,
  url: `https://github.com/owner/repo/actions/runs/${runId}/attempts/1`, status: 'completed', conclusion: 'success',
  // Like a loaded run, it completes when its last job does.
  startedAt: at(0), completedAt: jobs.map(item => item.completedAt).filter(Boolean).sort().at(-1) ?? at(0), jobs, ...extra });

test('changes are ranked by absolute change, then relative change, then name', () => {
  const baseline = run(1, [job('a', 0, 100), job('b', 0, 10), job('c', 0, 100), job('d', 0, 50), job('e', 0, 40)]);
  const candidate = run(2, [job('a', 0, 160), job('b', 0, 70), job('c', 0, 40), job('d', 0, 50), job('e', 0, 30)]);
  const { items, changed } = rankChanges(compareRuns(baseline, candidate));
  // a, b, and c each moved 60 s; b moved most relative to its baseline (+600%), and a sorts before c by name.
  assert.deepEqual(items.map(item => [item.name, item.deltaMs]), [['b', 60000], ['a', 60000], ['c', -60000], ['e', -10000]]);
  assert.equal(changed, 4, 'an unchanged job is not a change');
  assert.equal(items[0].deltaPercent, 600);
});

test('the order does not depend on the order of jobs in the run', () => {
  const jobs = [job('x', 0, 30), job('y', 0, 30), job('z', 0, 30)];
  const later = [job('x', 0, 60), job('y', 0, 60), job('z', 0, 60)];
  const forward = rankChanges(compareRuns(run(1, jobs), run(2, later))).items.map(item => item.name);
  const reversed = rankChanges(compareRuns(run(1, [...jobs].reverse()), run(2, [...later].reverse()))).items.map(item => item.name);
  assert.deepEqual(forward, ['x', 'y', 'z']);
  assert.deepEqual(reversed, forward);
});

test('each ranked job names the step that changed most inside it', () => {
  const baseline = run(1, [job('build', 0, 100, { steps: [step('setup', 0, 10), step('test', 10, 90), step('upload', 90, 100)] })]);
  const candidate = run(2, [job('build', 0, 200, { steps: [step('setup', 0, 12), step('test', 12, 185), step('upload', 185, 200)] })]);
  const [item] = rankChanges(compareRuns(baseline, candidate)).items;
  assert.equal(item.largestStep.name, 'test');
  assert.equal(item.largestStep.deltaMs, 93000);
});

test('unknown, added, removed, and ambiguous jobs are not ranked', () => {
  const baseline = run(1, [job('known', 0, 10), job('gone', 0, 10), job('dup', 0, 10), job('dup', 0, 20),
    job('open', 0, 10)]);
  const candidate = run(2, [job('known', 0, 20), job('new', 0, 99), job('dup', 0, 10), job('dup', 0, 20),
    { ...job('open', 0, 10), status: 'in_progress', conclusion: null, completedAt: null }]);
  const result = rankChanges(compareRuns(baseline, candidate));
  assert.deepEqual(result.items.map(item => item.name), ['known']);
  assert.equal(result.unknown, 1);
});

test('spread says where the candidate lies, with a small-sample flag', () => {
  assert.deepEqual(describeSpread([100, 120, 130, 110, 400], 500), {
    count: 5, medianMs: 120, minMs: 100, maxMs: 400, rangeMs: 300, madMs: 10, position: 'above', smallSample: false,
  });
  assert.equal(describeSpread([100, 200], 150).position, 'within');
  assert.equal(describeSpread([100, 200], 50).position, 'below');
  assert.equal(describeSpread([100, 200], 150).smallSample, true);
  assert.equal(describeSpread([100, null, 200], null).position, null);
  assert.equal(describeSpread([null, undefined], 100), null);
});

test('outcomes are counted per job; unfinished jobs are in progress', () => {
  const jobs = [job('a', 0, 1), job('b', 0, 1, { conclusion: 'failure' }), job('c', 0, 1, { conclusion: 'startup_failure' }),
    job('d', 0, 1, { conclusion: 'cancelled' }), job('e', 0, 1, { conclusion: 'timed_out' }), job('f', 0, 1, { conclusion: 'skipped' }),
    job('g', 0, 1, { status: 'queued', conclusion: 'failure' }), job('h', 0, 1, { conclusion: 'neutral' })];
  assert.deepEqual(countOutcomes(run(1, jobs)),
    { total: 8, success: 1, failure: 2, cancelled: 1, timed_out: 1, skipped: 1, in_progress: 1, other: 1 });
  assert.deepEqual(countOutcomes(run(1, [])).total, 0);
});

test('parallelism counts jobs at once and gaps without adding job times', () => {
  // 0-10 a; 5-20 b; 20-30 c (touches b, no overlap); 40-50 d and 40-45 e; 45-46 f.
  const result = describeParallelism(run(1, [job('a', 5, 10), job('b', 5, 20), job('c', 20, 30), job('d', 40, 50), job('e', 40, 45),
    job('f', 45, 46), job('skipped', 0, 0, { conclusion: 'skipped' })]));
  assert.equal(result.available, true);
  assert.equal(result.jobs, 6);
  assert.equal(result.timedJobs, 6);
  assert.equal(result.maxConcurrent, 2, 'a job that starts when another ends does not overlap it');
  assert.equal(result.firstStartMs, 5000);
  assert.deepEqual([result.gapCount, result.gapMs, result.longestGap], [1, 10000, { startMs: 30000, endMs: 40000 }]);
  assert.equal(result.lastEndMs, 50000);
  assert.ok(!('totalJobMs' in result));
});

test('parallelism ignores jobs reused from an earlier attempt and sub-second gaps', () => {
  const reused = job('reused', -100, -50);
  const result = describeParallelism(run(1, [reused, { ...job('a', 0, 10), completedAt: new Date(Date.parse(at(10)) - 500).toISOString() }, job('b', 10, 20)]));
  assert.equal(result.timedJobs, 2);
  assert.equal(result.gapCount, 0);
  assert.equal(describeParallelism(run(1, [job('a', 0, 10)], { startedAt: null })).available, false);
  assert.deepEqual(describeParallelism(run(1, [])).available, false);
});

test('a pair and a history give the same kind of summary', () => {
  const baseline = run(1, [job('build', 0, 100), job('lint', 0, 20)]);
  const candidate = run(2, [job('build', 0, 160), job('lint', 0, 20, { conclusion: 'failure' })], { conclusion: 'failure' });
  const pair = investigatePair(compareRuns(baseline, candidate));
  assert.equal(pair.kind, 'pair');
  assert.equal(pair.changes.items[0].name, 'build');
  assert.equal(pair.candidate.outcomes.failure, 1);
  assert.equal(pair.candidate.parallelism.maxConcurrent, 2);

  const history = analyzeHistory(run(10, [job('build', 0, 200)]), [run(5, [job('build', 0, 100)]), run(6, [job('build', 0, 120)]), run(7, [job('build', 0, 110)])]);
  const summary = investigateHistory(history);
  assert.equal(summary.kind, 'history');
  assert.equal(summary.spread.position, 'above');
  assert.deepEqual(summary.changes.items.map(item => [item.name, item.deltaMs, item.coverage, item.sampleCount]), [['build', 90000, 3, 3]]);
  assert.equal(rankHistoryChanges(history).items[0].deltaPercent, 90000 / 110000 * 100);

  const alone = investigateHistory(analyzeHistory(run(10, []), [], { noBaselineReason: 'No job started in this run.' }));
  assert.equal(alone.kind, 'alone');
  assert.equal(alone.spread, null);
  assert.equal(alone.candidate.parallelism.available, false);
});

test('jobs that ran in one run only are listed in source order', async () => {
  const { describePresence } = await import('../../src/core/investigation.js');
  const presence = describePresence(compareRuns(run(1, [job('a', 0, 1), job('gone', 0, 1)]), run(2, [job('new 2', 0, 1), job('a', 0, 1), job('new 1', 0, 1)])));
  assert.deepEqual(presence, { candidateOnly: ['new 2', 'new 1'], baselineOnly: ['gone'] });
});

test('a history names the step that differs most from its own median', () => {
  const steps = (install, tests, lint) => [step('install', 0, install), step('test', 0, tests), step('lint', 0, lint)];
  const history = analyzeHistory(run(10, [job('build', 0, 200, { steps: steps(10, 170, 20) }), job('docs', 0, 30, { steps: [step('docs', 0, 30)] }), job('flat', 0, 50, { steps: [step('same', 0, 50)] })]), [
    run(5, [job('build', 0, 100, { steps: steps(60, 30, 10) }), job('docs', 0, 25, { steps: [step('docs', 0, 25)] }), job('flat', 0, 40, { steps: [step('same', 0, 50)] })]),
    run(6, [job('build', 0, 120, { steps: steps(70, 40, 10) }), job('docs', 0, 25, { steps: [step('docs', 0, 25)] }), job('flat', 0, 40, { steps: [step('same', 0, 50)] })]),
  ]);
  const { items } = rankHistoryChanges(history);
  // build: test +135 s beats install −55 s; flat: its only step did not change.
  assert.deepEqual(items.map(item => [item.name, item.largestStep && [item.largestStep.name, item.largestStep.deltaMs, item.largestStep.coverage]]), [
    ['build', ['test', 135000, 2]], ['flat', null], ['docs', ['docs', 5000, 2]],
  ]);
  assert.equal(items[0].largestStep.deltaPercent, 135000 / 35000 * 100);
  // Older history results without steps still rank their jobs.
  const old = { ...history, jobs: history.jobs.map(({ steps: _, ...rest }) => rest) };
  assert.deepEqual(rankHistoryChanges(old).items.map(item => item.largestStep), [null, null, null]);
});

test('a cache step is noted when it took almost no time on one side and a while on the other', () => {
  const steps = (cache, restore, small, saved, post, failed, partial) => [step('Cache deps', 0, cache), step('Restore cache', 0, restore),
    step('Cache docs', 0, small), step('Save cache', 0, saved), step('Post Cache deps', 0, post),
    step('Cache tools', 0, failed[0], failed[1]), step('Cache wheels', 0, partial)];
  const baseline = run(1, [job('build', 0, 300, { steps: steps(80, 1, 5, 60, 0, [80, 'success'], 80) }), job('dup', 0, 9), job('dup', 0, 9)]);
  const candidate = run(2, [job('build', 0, 300, { steps: steps(0, 40, 0, 0, 90, [0, 'failure'], 3) }), job('dup', 0, 9), job('dup', 0, 9)]);
  // Noted either way; not when the long side is short, the step saves or runs after the job, it failed, or it still took 3 s.
  assert.deepEqual(describeCacheSteps(compareRuns(baseline, candidate)).map(item => [item.job, item.name, item.baselineMs, item.candidateMs, item.empty]), [
    ['build', 'Cache deps', 80000, 0, 'candidate'], ['build', 'Restore cache', 1000, 40000, 'baseline'],
  ]);
  assert.equal(investigatePair(compareRuns(baseline, candidate)).cache.length, 2);
  assert.deepEqual(describeCacheSteps(compareRuns(baseline, baseline)), []);
});

test('only step names that restore a cache count; the workflow is never read', () => {
  // Names seen in public workflows: steps that restore a cache, and steps that build, save, clean, or report on one.
  for (const name of ['Cache', 'Rust Cache', 'Restore Go build cache on pull requests', 'Cache Go build outputs on release branches',
    'Run Swatinem/rust-cache@v2', 'Run actions/cache/restore@v4', 'Get mitmproxy cache', 'Setup Gradle caches']) assert.ok(isCacheStep(name), name);
  for (const name of ['Post Cache', 'Save cache', 'Run actions/cache/save@v4', 'Clean up cache', 'Remove wheels from cache', 'Build dev cache',
    'Generate Python cache key', 'Pre-cache Playwright MCP server in the background (Linux)', 'Run ./golangci-lint cache status', 'Run tests']) assert.ok(!isCacheStep(name), name);
});

test('a history notes a cache step against its median in earlier runs', () => {
  const build = (cache, conclusion = 'success') => job('build', 0, 300, { steps: [step('Cache deps', 0, cache, conclusion)] });
  const earlier = [run(5, [build(80)]), run(6, [build(70)])];
  const [item] = describeHistoryCacheSteps(analyzeHistory(run(10, [build(0)]), earlier));
  assert.deepEqual(item, { job: 'build', name: 'Cache deps', baselineMs: 75000, candidateMs: 0, empty: 'candidate', coverage: 2, sampleCount: 2 });
  assert.deepEqual(describeHistoryCacheSteps(analyzeHistory(run(10, [build(0, 'failure')]), earlier)), [], 'a failed step is not read');
  assert.deepEqual(investigateHistory(analyzeHistory(run(10, [build(0)]), [], { noBaselineReason: 'None.' })).cache, []);
});
