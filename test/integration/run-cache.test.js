import test from 'node:test';
import assert from 'node:assert/strict';
import { createRunCache, fetchRun } from '../../src/github/client.js';
import { loadHistory, loadPrevious } from '../../src/github/load.js';

const time = '2026-12-01T00:00:00Z';
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const job = (id, status = 'completed') => ({ id, name: `test ${id}`, status, conclusion: status === 'completed' ? 'success' : null,
  started_at: time, completed_at: status === 'completed' ? '2026-12-01T00:01:00Z' : null, steps: [] });

/**
 * Runs 100 (candidate, two attempts, job 7 in attempt 1) and 90..94 (earlier
 * successes) of one workflow. `state` changes what GitHub reports.
 */
function github(state = {}) {
  const calls = [];
  const run = (id, attempt = 1) => ({ id, run_attempt: attempt, workflow_id: 12, run_number: id, name: 'CI',
    status: id === 100 && state.running ? 'in_progress' : 'completed', conclusion: id === 100 && attempt === 1 ? 'failure' : 'success',
    run_started_at: time, created_at: `2026-12-01T00:${String(id - 50).padStart(2, '0')}:00Z`, head_branch: 'main', event: 'push',
    head_repository: { id: 42 }, repository: { id: 42 } });
  return { calls, fetchImpl: async target => {
    const { pathname } = new URL(target);
    const path = pathname.replace('/repos/owner/repo', '');
    calls.push(path);
    if (path === '') return json({ id: 42, default_branch: 'main' });
    if (path.startsWith('/actions/jobs/')) return json({ id: 7, run_id: 100, run_attempt: 1, status: 'completed' });
    if (path.includes('/workflows/')) return json({ total_count: 5, workflow_runs: [94, 93, 92, 91, 90].map(id => run(id)) });
    const [, id, attempt] = path.match(/runs\/(\d+)(?:\/attempts\/(\d+))?/).map(Number);
    if (!path.endsWith('/jobs')) return json(run(id, attempt || (id === 100 ? 2 : 1)));
    return json({ total_count: 1, jobs: [job(id, id === 100 && state.running ? 'in_progress' : 'completed')] });
  } };
}
const url = 'https://github.com/owner/repo/actions/runs/100';
const jobs = calls => calls.filter(path => path.endsWith('/jobs'));

test('a second analysis reads only what can still change', async () => {
  const api = github();
  const cache = createRunCache();
  const first = await loadHistory(`${url}/job/7`, { ...api, cache });
  const firstCalls = api.calls.length;
  api.calls.length = 0;
  const second = await loadHistory(`${url}/job/7`, { ...api, cache });
  assert.deepEqual(second, first);
  // The latest attempt and the listing are asked again; attempt 1, the job, and all jobs are not.
  assert.deepEqual(api.calls, ['/actions/runs/100', '/actions/workflows/12/runs']);
  assert.ok(firstCalls >= 10);
});

test('another mode and another link of the same run reuse it', async () => {
  const api = github();
  const cache = createRunCache();
  await loadHistory(`${url}/attempts/1`, { ...api, cache });
  api.calls.length = 0;
  const previous = await loadPrevious(`${url}/attempts/1`, { ...api, cache });
  assert.equal(previous.baseline.runId, 94);
  assert.deepEqual(jobs(api.calls), []);
  api.calls.length = 0;
  await fetchRun(`${url}/attempts/2`, { ...api, cache });
  assert.deepEqual(api.calls, ['/actions/runs/100/attempts/2', '/actions/runs/100/attempts/2/jobs']);
});

test('a run that is still going is read again every time', async () => {
  const api = github({ running: true });
  const cache = createRunCache();
  for (let i = 0; i < 2; i++) await fetchRun(`${url}/attempts/2`, { ...api, cache });
  assert.equal(jobs(api.calls).length, 2);
  assert.equal(api.calls.filter(path => path === '/actions/runs/100/attempts/2').length, 2);
});

test('a cached snapshot cannot be changed by its reader', async () => {
  const api = github();
  const cache = createRunCache();
  const first = await fetchRun(`${url}/attempts/2`, { ...api, cache });
  first.jobs[0].name = 'changed';
  first.jobs.length = 0;
  const second = await fetchRun(`${url}/attempts/2`, { ...api, cache });
  assert.equal(second.jobs[0].name, 'test 100');
});

test('failures are not cached, and the cache forgets the oldest runs', async () => {
  const cache = createRunCache({ maxRuns: 1 });
  let fail = true;
  const api = github();
  const flaky = { fetchImpl: async (target, options) => fail && target.endsWith('/jobs?per_page=100&page=1') ? json({}, 500) : api.fetchImpl(target, options) };
  await assert.rejects(fetchRun(`${url}/attempts/2`, { ...flaky, cache }), /HTTP 500/);
  fail = false;
  // The failed page left nothing behind: the next call reads the jobs, the one after does not.
  for (let i = 0; i < 2; i++) await fetchRun(`${url}/attempts/2`, { ...flaky, cache });
  assert.equal(jobs(api.calls).length, 1);
  for (const id of [90, 91, 92, 93]) await fetchRun(`https://github.com/owner/repo/actions/runs/${id}/attempts/1`, { ...api, cache });
  api.calls.length = 0;
  await fetchRun(`${url}/attempts/2`, { ...api, cache });
  assert.equal(jobs(api.calls).length, 1);
});

test('without a cache every analysis reads everything again', async () => {
  const api = github();
  await loadHistory(url, api);
  const once = api.calls.length;
  await loadHistory(url, api);
  assert.equal(api.calls.length, once * 2);
});
