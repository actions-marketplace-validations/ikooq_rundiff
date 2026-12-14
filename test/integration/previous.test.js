import test from 'node:test';
import assert from 'node:assert/strict';
import { findPreviousSuccessfulRun } from '../../src/github/previous.js';

const url = 'https://github.com/owner/repo/actions/runs/500';
const candidate = {
  id: 500, workflow_id: 12, head_branch: 'feature/one', run_number: 50,
  created_at: '2026-12-01T12:00:30Z',
  head_repository: { id: 42 }, run_attempt: 2, status: 'completed', conclusion: 'failure'
};
const listed = (id, runNumber, overrides = {}) => ({
  id, workflow_id: 12, head_branch: 'feature/one', run_number: runNumber,
  head_repository: { id: 42 }, run_attempt: 1, status: 'completed', conclusion: 'success', ...overrides
});
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });

test('selects the highest earlier run_number, not response order, and pins attempts', async () => {
  const calls = [];
  const result = await findPreviousSuccessfulRun(`${url}/attempts/2`, { fetchImpl: async (target, options) => {
    calls.push(target);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'no-referrer');
    if (calls.length === 1) return json(candidate);
    return json({ total_count: 7, workflow_runs: [
      listed(490, 42), listed(500, 50), listed(600, 51),
      listed(497, 47, { head_branch: 'main' }),
      listed(498, 48, { workflow_id: 13 }),
      listed(499, 49, { conclusion: 'failure' }),
      listed(496, 46, { run_attempt: 3 })
    ] });
  } });
  assert.equal(result.baselineUrl, 'https://github.com/owner/repo/actions/runs/496/attempts/3');
  assert.equal(result.candidateUrl, `${url}/attempts/2`);
  assert.equal(result.baselineRun.id, 496);
  assert.equal(result.candidateRun.id, 500);
  assert.match(calls[0], /\/runs\/500\/attempts\/2$/);
  const search = new URL(calls[1]);
  assert.match(search.pathname, /\/workflows\/12\/runs$/);
  assert.equal(search.searchParams.get('branch'), 'feature/one');
  assert.equal(search.searchParams.get('created'), '1970-01-01T00:00:00Z..2026-12-01T12:00:30Z');
});

test('scans all pages and chooses the highest run_number across unordered pages', async () => {
  const calls = [];
  const first = Array.from({ length: 100 }, (_, index) => listed(index + 1, index < 40 ? index + 1 : index + 100));
  const result = await findPreviousSuccessfulRun(url, { fetchImpl: async target => {
    calls.push(target);
    if (calls.length === 1) return json(candidate);
    return calls.length === 2
      ? json({ total_count: 101, workflow_runs: first })
      : json({ total_count: 101, workflow_runs: [listed(499, 49)] });
  } });
  assert.equal(result.baselineUrl, 'https://github.com/owner/repo/actions/runs/499/attempts/1');
  assert.equal(result.candidateUrl, `${url}/attempts/2`);
  assert.equal(calls.length, 3);
});

test('does not select a fork with the same branch name as the candidate', async () => {
  const found = await findPreviousSuccessfulRun(url, { fetchImpl: async target => json(
    target.includes('/workflows/')
      ? { total_count: 2, workflow_runs: [listed(499, 49, { head_repository: { id: 99 } }), listed(498, 48)] }
      : candidate,
  ) });
  assert.match(found.baselineUrl, /runs\/498\/attempts\/1$/);
  await assert.rejects(findPreviousSuccessfulRun(url, { fetchImpl: async () => json({ ...candidate, head_repository: null }) }), /no identifiable head repository/);
});

test('reports missing branch or creation time and no earlier success', async () => {
  await assert.rejects(findPreviousSuccessfulRun(url, { fetchImpl: async () => json({ ...candidate, head_branch: null }) }), /no branch/);
  await assert.rejects(findPreviousSuccessfulRun(url, { fetchImpl: async () => json({ ...candidate, created_at: null }) }), /no valid creation time/);
  await assert.rejects(findPreviousSuccessfulRun(url, { fetchImpl: async target =>
    json(target.includes('/workflows/') ? { total_count: 1, workflow_runs: [listed(600, 51)] } : candidate)
  }), /No previous successful run/);
});

test('rejects inconsistent metadata, malformed listing and pagination', async () => {
  for (const bad of [
    { ...candidate, id: 501 }, { ...candidate, workflow_id: null },
    { ...candidate, run_number: 0 }, { ...candidate, run_attempt: 3 }
  ]) {
    await assert.rejects(findPreviousSuccessfulRun(`${url}/attempts/2`, { fetchImpl: async () => json(bad) }), /inconsistent/);
  }
  for (const listing of [
    {}, { total_count: -1, workflow_runs: [] },
    { total_count: 2, workflow_runs: [listed(1, 1)] },
    { total_count: 1, workflow_runs: [{ ...listed(1, 1), run_number: '1' }] }
  ]) {
    await assert.rejects(findPreviousSuccessfulRun(url, { fetchImpl: async target => json(target.includes('/workflows/') ? listing : candidate) }), /invalid|incomplete/);
  }
  let calls = 0;
  await assert.rejects(findPreviousSuccessfulRun(url, { fetchImpl: async () => {
    calls++;
    return calls === 1 ? json(candidate) : json({ total_count: 101, workflow_runs: Array.from({ length: 100 }, (_, i) => listed(i + 1, i + 100)) });
  } }), /duplicate workflow runs/);
});

test('reuses actionable HTTP and network errors', async () => {
  for (const [status, headers, message] of [
    [404, {}, /not found/], [403, { 'x-ratelimit-remaining': '0' }, /rate limit/],
    [429, {}, /rate limit/], [503, {}, /503/]
  ]) {
    await assert.rejects(findPreviousSuccessfulRun(url, { fetchImpl: async () => json({}, status, headers) }), message);
  }
  await assert.rejects(findPreviousSuccessfulRun(url, { fetchImpl: async () => { throw new TypeError('offline'); } }), /Could not reach/);
});
