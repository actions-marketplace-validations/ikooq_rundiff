import test from 'node:test';
import assert from 'node:assert/strict';
import { findHistoricalSuccessfulRuns } from '../../src/github/previous.js';

const url = 'https://github.com/owner/repo/actions/runs/500';
const candidate = { id: 500, workflow_id: 12, head_branch: 'main', run_number: 50,
  created_at: '2026-12-01T12:00:30Z',
  head_repository: { id: 42 }, run_attempt: 1, status: 'completed', conclusion: 'failure' };
const listed = (id, run_number, rest = {}) => ({ id, workflow_id: 12, head_branch: 'main',
  head_repository: { id: 42 }, run_number, run_attempt: 1, status: 'completed', conclusion: 'success', ...rest });
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });

test('selects five highest earlier first attempts across unordered pages', async () => {
  const calls = [];
  const first = Array.from({ length: 100 }, (_, i) => listed(i + 1, 100 + i));
  const second = [listed(450, 45), listed(449, 49), listed(448, 48), listed(447, 47),
    listed(446, 46), listed(445, 44, { run_attempt: 2 }), listed(444, 43, { head_branch: 'other' })];
  const result = await findHistoricalSuccessfulRuns(url, { fetchImpl: async (target) => {
    calls.push(target);
    if (calls.length === 1) return json(candidate);
    return json({ total_count: 107, workflow_runs: calls.length === 2 ? first : second });
  } });
  assert.deepEqual(result.baselineUrls.map((item) => Number(item.match(/runs\/(\d+)/)[1])),
    [449, 448, 447, 446, 450]);
  // Run 44 is older than every selected baseline, so it displaced nothing.
  assert.equal(result.excludedReruns, 0);
  assert.equal(result.candidateUrl, `${url}/attempts/1`);
  assert.equal(calls.length, 3);
});

test('history excludes successful reruns and reports missing first-attempt sample', async () => {
  await assert.rejects(findHistoricalSuccessfulRuns(url, { fetchImpl: async (target) => json(
    target.includes('/workflows/')
      ? { total_count: 1, workflow_runs: [listed(499, 49, { run_attempt: 2 })] }
      : candidate,
  ) }), /only as reruns/);
});

test('history ignores successes from forks sharing the branch name', async () => {
  const found = await findHistoricalSuccessfulRuns(url, { fetchImpl: async target => json(
    target.includes('/workflows/')
      ? { total_count: 2, workflow_runs: [listed(499, 49, { head_repository: { id: 99 } }), listed(498, 48)] }
      : candidate,
  ) });
  assert.deepEqual(found.baselineUrls, ['https://github.com/owner/repo/actions/runs/498/attempts/1']);
});

test('finds closer eligible baselines beyond page three of an unordered listing', async () => {
  const rows = Array.from({ length: 300 }, (_, i) => listed(1000 + i, 1000 + i));
  rows.push(listed(494, 44), listed(499, 49, { run_attempt: 2 }),
    listed(498, 48), listed(497, 47), listed(496, 46), listed(495, 45));
  const found = await findHistoricalSuccessfulRuns(url, { fetchImpl: async (target) => {
    const page = Number(new URL(target).searchParams.get('page'));
    if (!page) return json(candidate);
    return json({ total_count: rows.length, workflow_runs: rows.slice((page - 1) * 100, page * 100) });
  } });
  assert.deepEqual(found.baselineUrls.map(item => Number(item.match(/runs\/(\d+)/)[1])), [498, 497, 496, 495, 494]);
  assert.equal(found.excludedReruns, 1);
});

test('splits saturated date ranges and selects highest run numbers across partitions', async () => {
  const current = { ...candidate, id: 500, run_number: 1501 };
  const searchRanges = [];
  const found = await findHistoricalSuccessfulRuns(url, { fetchImpl: async (target) => {
    const filter = new URL(target).searchParams.get('created');
    if (!filter) return json(current);
    searchRanges.push(filter);
    const old = Array.from({ length: 100 }, (_, i) => listed(1000 + i, i + 1));
    if (searchRanges.length === 1) return json({ total_count: 1000, workflow_runs: old });
    if (searchRanges.length === 2) return json({ total_count: 2, workflow_runs: [
      listed(1499, 1499, { run_attempt: 2 }), listed(1498, 1498),
    ] });
    return json({ total_count: 5, workflow_runs: [
      listed(1500, 1500, { head_repository: { id: 99 } }), listed(1497, 1497), listed(1495, 1495),
      listed(1496, 1496), listed(1494, 1494),
    ] });
  } });
  assert.deepEqual(searchRanges, [
    '1970-01-01T00:00:00Z..2026-12-01T12:00:30Z',
    '2026-11-01T12:00:31Z..2026-12-01T12:00:30Z',
    '1970-01-01T00:00:00Z..2026-11-01T12:00:30Z',
  ]);
  assert.deepEqual(found.baselineUrls.map(item => Number(item.match(/runs\/(\d+)/)[1])), [1498, 1497, 1496, 1495, 1494]);
  assert.equal(found.excludedReruns, 1);
});

test('stops on a saturated page only when all closest run numbers are verified', async () => {
  let count = 0;
  const found = await findHistoricalSuccessfulRuns(url, { fetchImpl: async () => {
    if (++count === 1) return json(candidate);
    const workflow_runs = Array.from({ length: 95 }, (_, i) => listed(1000 + i, 1000 + i));
    workflow_runs.push(listed(45, 45), listed(48, 48), listed(47, 47), listed(49, 49), listed(46, 46));
    return json({ total_count: 1000, workflow_runs });
  } });
  assert.equal(found.baselineUrls.length, 5);
  assert.equal(count, 2);
});

test('history bounds request count without treating a partial search as complete', async () => {
  let count = 0;
  await assert.rejects(findHistoricalSuccessfulRuns(url, { fetchImpl: async () => {
    if (++count === 1) return json(candidate);
    if (count % 2 === 1) return json({ total_count: 0, workflow_runs: [] });
    const workflow_runs = Array.from({ length: 100 }, (_, i) => listed(1000 + i, 1000 + i));
    return json({ total_count: 1000, workflow_runs });
  } }), /request limit/);
  assert.equal(count, 25);
  await assert.rejects(findHistoricalSuccessfulRuns(url, { fetchImpl: async () => json({}, 429) }), /rate limit/);
  await assert.rejects(findHistoricalSuccessfulRuns(url, { limit: 6 }), /between one and five/);
});
