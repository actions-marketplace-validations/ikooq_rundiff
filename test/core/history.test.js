import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeHistory } from '../../src/core/history.js';
import { createDemo } from '../../src/samples/demo.js';

const at = (seconds) => new Date(Date.UTC(2026, 0, 15, 12, 0, seconds)).toISOString();

function fixture(durations = [248, 256, 260, 268, 280]) {
  const { baseline, candidate } = createDemo();
  const baselines = durations.map((seconds, index) => {
    const run = structuredClone(baseline);
    run.runId = 201 + index;
    run.url = `https://github.com/example/rundiff-demo/actions/runs/${run.runId}`;
    run.completedAt = at(seconds);
    run.jobs[0].completedAt = at(seconds);
    run.jobs[0].steps.at(-1).completedAt = at(seconds - 3);
    return run;
  });
  return { candidate, baselines };
}

test('five-run median, spread, candidate delta and job coverage are deterministic', () => {
  const { candidate, baselines } = fixture();
  const result = analyzeHistory(candidate, baselines, { branch: 'main' });
  assert.deepEqual([result.sampleCount, result.baselineMinMs, result.baselineMedianMs, result.baselineMaxMs],
    [5, 248000, 260000, 280000]);
  assert.equal(result.candidateDurationMs, 480000);
  assert.equal(result.deltaMs, 220000);
  assert.equal(result.branch, 'main');
  const testJob = result.jobs.find((job) => job.name === 'test (ubuntu, Node 22)');
  assert.deepEqual([testJob.coverage, testJob.baselineMedianMs, testJob.deltaMs], [5, 260000, 220000]);
  assert.equal(result.jobs.find((job) => job.name === 'typecheck').coverage, 0);
  assert.deepEqual(result.jobs.map((job) => job.name),
    ['test (ubuntu, Node 22)', 'lint', 'typecheck']);
  assert.deepEqual(analyzeHistory(candidate, baselines).jobs, analyzeHistory(candidate, baselines).jobs);
});

test('even sample median, missing run timing, zero baseline and rerun warnings stay explicit', () => {
  const { candidate, baselines } = fixture([0, 10, 20]);
  baselines[0].jobs[0].completedAt = at(0);
  baselines[1].completedAt = null;
  baselines[2].completedAt = at(20);
  candidate.attempt = 2;
  const result = analyzeHistory(candidate, baselines, { excludedReruns: 2 });
  assert.equal(result.sampleCount, 2);
  assert.equal(result.baselineMedianMs, 10000);
  assert.match(result.warnings.join(' '), /rerun|unknown elapsed|Fewer than three/);
  baselines[2].completedAt = null;
  const one = analyzeHistory(candidate, baselines);
  assert.equal(one.baselineMedianMs, 0);
  assert.equal(one.deltaPercent, null);
});

test('rejects malformed, partial, foreign or uncompleted history inputs', () => {
  const { candidate, baselines } = fixture();
  assert.throws(() => analyzeHistory(candidate, []), /between one and five/);
  assert.throws(() => analyzeHistory({ ...candidate, status: 'in_progress' }, baselines), /completed candidate/);
  for (const change of [
    { attempt: 2 }, { status: 'in_progress' }, { conclusion: 'failure' },
    { repository: 'other/repo' }, { runId: candidate.runId },
  ]) {
    assert.throws(() => analyzeHistory(candidate, [{ ...baselines[0], ...change }]), /baseline changed/);
  }
  assert.throws(() => analyzeHistory(candidate, [baselines[0], { ...baselines[0] }]), /duplicate baseline/);
});

test('a matrix warning from the workflow files is listed with the other warnings about different work', () => {
  const { candidate, baselines } = fixture();
  const warning = 'The workflow file gives job "build" different matrix values in 2 of 5 earlier runs than in this run.';
  const history = analyzeHistory(candidate, baselines, { matrixWarning: warning, excludedReruns: 1 });
  assert.equal(history.warnings[0], warning);
  assert.ok(history.warnings.indexOf(warning) < history.warnings.findIndex(item => /excluded/.test(item)));
  assert.ok(!analyzeHistory(candidate, baselines).warnings.includes(warning));
  // Without earlier runs there is nothing to mix into a median.
  assert.ok(!analyzeHistory(candidate, [], { noBaselineReason: 'None found.', matrixWarning: warning }).warnings.includes(warning));
});

test('duplicate candidate job names remain ambiguous', () => {
  const { candidate, baselines } = fixture();
  candidate.jobs.push({ ...candidate.jobs[0], id: 999 });
  const result = analyzeHistory(candidate, baselines);
  const duplicate = result.jobs.find((job) => job.name === 'test (ubuntu, Node 22)');
  assert.equal(duplicate.ambiguous, true);
  assert.equal(duplicate.baselineMedianMs, null);
  assert.equal(duplicate.deltaMs, null);
});

test('history retains candidate failure or cancellation and each measured sample', () => {
  const { candidate, baselines } = fixture([0, 10, 20]);
  baselines[0].jobs[0].completedAt = at(0);
  baselines[1].completedAt = null;
  for (const conclusion of ['success', 'failure', 'cancelled']) {
    candidate.conclusion = conclusion;
    candidate.jobs[0].conclusion = conclusion;
    const history = analyzeHistory(candidate, baselines);
    assert.equal(history.candidate.conclusion, conclusion);
    assert.deepEqual(history.sampleRuns.map((run) => run.durationMs), [0, null, 20000]);
    assert.equal(history.jobs.find((job) => job.name === 'test (ubuntu, Node 22)').candidateConclusion, conclusion);
  }
});

test('large matrix history keeps ordering and coverage with missing and ambiguous jobs', () => {
  const { candidate, baselines } = fixture([10, 20, 30, 40, 50]);
  const matrixJobs = (seconds) => Array.from({ length: 2048 }, (_, index) => ({
    id: index + 1,
    name: `matrix ${String(index).padStart(4, '0')}`,
    status: 'completed', conclusion: 'success', startedAt: at(0), completedAt: at(seconds), steps: [],
  }));
  candidate.jobs = matrixJobs(45);
  const failed = candidate.jobs.at(-1);
  failed.conclusion = 'failure';
  for (const [index, baseline] of baselines.entries()) {
    baseline.jobs = matrixJobs(10 * (index + 1)).reverse();
  }
  baselines[0].jobs.push({ ...baselines[0].jobs.at(-1), id: 2049 });
  baselines[1].jobs.at(-1).completedAt = null;
  baselines[2].completedAt = null;
  baselines[3].jobs.pop();

  const result = analyzeHistory(candidate, baselines);

  assert.equal(result.sampleCount, 4);
  assert.equal(result.jobs.length, 2048);
  assert.deepEqual(result.jobs.slice(0, 2).map(({ name }) => name), [failed.name, 'matrix 0001']);
  assert.deepEqual(result.jobs.at(-1), {
    name: 'matrix 0000', ambiguous: false, coverage: 1, candidateDurationMs: 45000,
    candidateConclusion: 'success', baselineMedianMs: 50000, deltaMs: -5000, runnerChange: null, steps: [],
  });
});

test('each job keeps its matched steps against their own medians', () => {
  const step = (name, seconds) => ({ name, number: 1, status: 'completed', conclusion: 'success', startedAt: at(0), completedAt: at(seconds) });
  const build = (seconds, steps) => ({ id: 1, name: 'build', status: 'completed', conclusion: 'success', startedAt: at(0), completedAt: at(seconds), steps });
  const { candidate, baselines } = fixture([100, 100, 100]);
  candidate.jobs = [build(60, [step('install', 5), step('test', 50), step('new', 3), step('twice', 1), step('twice', 1)])];
  baselines[0].jobs = [build(30, [step('install', 10), step('test', 20), step('twice', 1)])];
  baselines[1].jobs = [build(40, [step('install', 20), step('test', 30)])];
  // In this run the job has another name, so neither it nor its steps are counted.
  baselines[2].jobs = [{ ...build(90, [step('install', 90), step('test', 90)]), name: 'build (old)' }];
  for (const run of baselines) run.completedAt = run.jobs[0].completedAt;
  const { steps } = analyzeHistory(candidate, baselines).jobs.find(job => job.name === 'build');
  // A step only in the candidate, and a name used twice, have nothing to match.
  assert.deepEqual(steps, [
    { name: 'install', coverage: 2, candidateDurationMs: 5000, candidateConclusion: 'success', baselineMedianMs: 15000, deltaMs: -10000 },
    { name: 'test', coverage: 2, candidateDurationMs: 50000, candidateConclusion: 'success', baselineMedianMs: 25000, deltaMs: 25000 },
  ]);
});
