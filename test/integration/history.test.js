import test from 'node:test';
import assert from 'node:assert/strict';
import { findHistoricalSuccessfulRuns } from '../../src/github/previous.js';

const url = 'https://github.com/owner/repo/actions/runs/500';
const candidate = { id: 500, workflow_id: 12, head_branch: 'main', run_number: 50,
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
  assert.equal(result.excludedReruns, 1);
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

test('history keeps pagination and HTTP error boundaries', async () => {
  let count = 0;
  await assert.rejects(findHistoricalSuccessfulRuns(url, { fetchImpl: async () => {
    count++;
    return count === 1 ? json(candidate) : json({ total_count: 301,
      workflow_runs: Array.from({ length: 100 }, (_, i) => listed((count - 2) * 100 + i + 1, i + 1)) });
  } }), /limited to 300/);
  assert.equal(count, 4);
  await assert.rejects(findHistoricalSuccessfulRuns(url, { fetchImpl: async () => json({}, 429) }), /rate limit/);
  await assert.rejects(findHistoricalSuccessfulRuns(url, { limit: 6 }), /between one and five/);
});
