import test from 'node:test';
import assert from 'node:assert/strict';
import { compareRuns } from '../../src/core/compare.js';
import { createDemo } from '../../src/samples/demo.js';
import { activityAt, buildTimeline, MAX_TIMELINE_JOBS } from '../../src/core/timeline.js';

test('shared run-relative ruler identifies the demo moment', () => {
  const { baseline, candidate } = createDemo();
  const timeline = buildTimeline(compareRuns(baseline, candidate));
  assert.equal(timeline.maxMs, 480000);
  assert.equal(timeline.baselineFinishMs, 248000);
  assert.equal(timeline.candidateFinishMs, 480000);
  assert.deepEqual(activityAt(timeline, 248000).baseline, []);
  assert.deepEqual(activityAt(timeline, 248000).candidate,
    [{ name: 'test (ubuntu, Node 22)', step: 'Run tests' }]);
  assert.equal(activityAt(timeline, 154000).candidate[0].step, 'Run tests');
  assert.equal(activityAt(timeline, 480000).candidate.length, 0);
});

test('invalid or unknown intervals stay absent; zero intervals never show active', () => {
  const { baseline, candidate } = createDemo();
  baseline.jobs[0].startedAt = '2026-02-30T12:00:00Z';
  candidate.jobs[0].steps[0].completedAt = candidate.jobs[0].steps[0].startedAt;
  const timeline = buildTimeline(compareRuns(baseline, candidate));
  assert.equal(timeline.rows[0].baseline, null);
  assert.equal(timeline.rows[0].baselineBeforeStart, false);
  assert.equal(timeline.rows[0].candidate.steps[0].endMs, 0);
  assert.equal(activityAt(timeline, 0).candidate[0].step, null);
  candidate.startedAt = null;
  assert.equal(buildTimeline(compareRuns(baseline, candidate)).available, false);
});

test('replay excludes earlier rerun work and clips valid spans that cross the attempt start', () => {
  const { baseline, candidate } = createDemo();
  candidate.attempt = 2;
  candidate.startedAt = '2026-01-15T12:00:52.000Z';

  const timeline = buildTimeline(compareRuns(baseline, candidate));
  for (const name of ['lint', 'typecheck']) {
    const row = timeline.rows.find((item) => item.name === name);
    assert.equal(row.candidatePresent, true);
    assert.equal(row.candidateBeforeStart, true);
    assert.equal(row.candidate, null);
  }

  const testJob = timeline.rows.find((row) => row.name === 'test (ubuntu, Node 22)').candidate;
  assert.equal(testJob.startMs, 0);
  assert.equal(testJob.endMs, 428000);
  assert.deepEqual(testJob.steps[0], { name: 'Install dependencies', startMs: 0, endMs: 102000 });
  assert.deepEqual(activityAt(timeline, 0).candidate,
    [{ name: 'test (ubuntu, Node 22)', step: 'Install dependencies' }]);
});

test('earlier work alone does not produce an artificial zero-time frame', () => {
  const { baseline, candidate } = createDemo();
  candidate.attempt = 2;
  candidate.startedAt = '2026-01-15T12:09:00.000Z';
  candidate.completedAt = null;
  baseline.completedAt = null;
  baseline.jobs = [];

  assert.equal(buildTimeline(compareRuns(baseline, candidate)).available, false);
});

test('large input has a fixed number of visible rows and the same ruler', () => {
  const { baseline, candidate } = createDemo();
  for (let i = 0; i < 30; i += 1) {
    baseline.jobs.push({ ...baseline.jobs[1], id: 100 + i, name: `extra ${i}` });
    candidate.jobs.push({ ...candidate.jobs[1], id: 200 + i, name: `extra ${i}` });
  }
  const timeline = buildTimeline(compareRuns(baseline, candidate));
  assert.equal(timeline.rows.length, MAX_TIMELINE_JOBS);
  assert.equal(timeline.hiddenCount, 22);
  assert.equal(timeline.maxMs, 480000);
});

test('hidden late jobs still define the ruler when run finish is unknown', () => {
  const { baseline, candidate } = createDemo();
  baseline.completedAt = null;
  candidate.completedAt = null;
  for (let i = 0; i < MAX_TIMELINE_JOBS; i += 1) {
    baseline.jobs.push({ ...baseline.jobs[1], id: 300 + i, name: `early ${i}` });
    candidate.jobs.push({ ...candidate.jobs[1], id: 400 + i, name: `early ${i}` });
  }
  candidate.jobs.push({ ...candidate.jobs[0], id: 999, name: 'late', completedAt: '2026-01-15T12:12:00.000Z' });
  const timeline = buildTimeline(compareRuns(baseline, candidate));
  assert.equal(timeline.candidateFinishMs, null);
  assert.equal(timeline.maxMs, 720000);
  assert.ok(timeline.hiddenCount > 0);
  assert.ok(activityAt(timeline, 600000).candidate.some((job) => job.name === 'late'));
});

test('in-progress runs do not expose a false finish even with an end timestamp', () => {
  const { baseline, candidate } = createDemo();
  baseline.status = 'in_progress';
  const timeline = buildTimeline(compareRuns(baseline, candidate));
  assert.equal(timeline.baselineFinishMs, null);
  assert.equal(timeline.candidateFinishMs, 480000);
});

test('an entirely untimed pair is unavailable, while valid zero timing remains explicit', () => {
  const { baseline, candidate } = createDemo();
  for (const run of [baseline, candidate]) {
    run.completedAt = null;
    for (const job of run.jobs) {
      job.completedAt = null;
    }
  }
  assert.equal(buildTimeline(compareRuns(baseline, candidate)).available, false);
  baseline.completedAt = baseline.startedAt;
  candidate.completedAt = candidate.startedAt;
  const timeline = buildTimeline(compareRuns(baseline, candidate));
  assert.equal(timeline.available, true);
  assert.equal(timeline.staticFrame, true);
  assert.equal(timeline.baselineFinishMs, 0);
});

test('a skipped job is marked as skipped on the ruler, not as unknown time', async () => {
  const { createFailureDemo } = await import('../../src/samples/demo.js');
  const { compareRuns } = await import('../../src/core/compare.js');
  const { baseline, candidate } = createFailureDemo();
  const row = buildTimeline(compareRuns(baseline, candidate)).rows.find((item) => item.name === 'package');
  assert.equal(row.candidate, null);
  assert.equal(row.candidateSkipped, true);
  assert.equal(row.baselineSkipped, false);
});
