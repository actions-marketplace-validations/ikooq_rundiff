import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_CACHED_ITEMS, createRunCache, fetchRun } from '../../src/github/client.js';
import { MAX_ITEMS } from '../../src/github/snapshot.js';
import { loadHistory, loadPrevious } from '../../src/github/load.js';

const time = '2026-12-01T00:00:00Z';
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const job = (id, status = 'completed', steps = 0) => ({ id, name: `test ${id}`, status, conclusion: status === 'completed' ? 'success' : null,
  started_at: time, completed_at: status === 'completed' ? '2026-12-01T00:01:00Z' : null,
  steps: Array.from({ length: steps }, (_, index) => ({ number: index + 1, name: `step ${index + 1}`, status: 'completed', conclusion: 'success',
    started_at: time, completed_at: '2026-12-01T00:01:00Z' })) });

/**
 * Runs 100 (candidate, two attempts, job 7 in attempt 1) and 90..94 (earlier
 * successes) of one workflow. `state` changes what GitHub reports: `running`
 * keeps run 100 going, and `steps` gives each job that many steps.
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
    return json({ total_count: 1, jobs: [job(id, id === 100 && state.running ? 'in_progress' : 'completed', state.steps)] });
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

test('the cache keeps at most maxItems jobs and steps, dropping the least recently used', () => {
  const cache = createRunCache({ maxItems: 10 });
  cache.set('a', 'A', 6);
  cache.set('b', 'B', 4);
  assert.equal(cache.get('a'), 'A');
  // b is now the least recently used: adding 3 more drops it, not a.
  cache.set('c', 'C', 3);
  assert.deepEqual(['a', 'b', 'c'].map(key => cache.get(key)), ['A', undefined, 'C']);
  // Replacing an entry counts only its new size.
  cache.set('a', 'A2', 1);
  cache.set('d', 'D', 6);
  assert.deepEqual(['a', 'c', 'd'].map(key => cache.get(key)), ['A2', 'C', 'D']);
  // A value larger than the cache is not kept and leaves the others in place.
  cache.set('e', 'E', 11);
  assert.deepEqual(['a', 'c', 'd', 'e'].map(key => cache.get(key)), ['A2', 'C', 'D', undefined]);
  // Metadata, set without a size, is bounded by the number of entries only.
  for (const key of ['f', 'g', 'h']) cache.set(key, key);
  assert.deepEqual(['a', 'c', 'd', 'h'].map(key => cache.get(key)), ['A2', 'C', 'D', 'h']);
  const few = createRunCache({ maxRuns: 1, maxItems: 10 });
  for (const key of ['f', 'g', 'h', 'i']) few.set(key, key);
  assert.deepEqual(['f', 'g', 'h', 'i'].map(key => few.get(key)), [undefined, 'g', 'h', 'i']);
});

test('by default the cache holds seven runs at the per-run limit, and no more', () => {
  assert.equal(MAX_CACHED_ITEMS, 7 * MAX_ITEMS);
  const cache = createRunCache();
  const ids = [0, 1, 2, 3, 4, 5, 6];
  for (const id of ids) cache.set(`run ${id}`, id, MAX_ITEMS);
  assert.deepEqual(ids.map(id => cache.get(`run ${id}`)), ids);
  cache.set('run 7', 7, MAX_ITEMS);
  assert.equal(cache.get('run 0'), undefined);
  assert.equal(cache.get('run 7'), 7);
});

test('a snapshot counts its jobs and steps', async () => {
  // Each run has one job of four steps: five items. Two fit in ten, not in nine.
  for (const [maxItems, kept] of [[10, true], [9, false]]) {
    const api = github({ steps: 4 });
    const cache = createRunCache({ maxItems });
    for (const id of [93, 94]) await fetchRun(`https://github.com/owner/repo/actions/runs/${id}/attempts/1`, { ...api, cache });
    api.calls.length = 0;
    const again = await fetchRun('https://github.com/owner/repo/actions/runs/93/attempts/1', { ...api, cache });
    assert.equal(again.jobs[0].steps.length, 4);
    assert.equal(jobs(api.calls).length, kept ? 0 : 1, `maxItems ${maxItems}`);
  }
});

test('after one history, the history of the next run reads only that run', async () => {
  // Runs 80..110 of one workflow, each one job of four steps (five items).
  const calls = [];
  const run = id => ({ id, run_attempt: 1, workflow_id: 12, run_number: id, name: 'CI', status: 'completed', conclusion: 'success',
    run_started_at: time, created_at: new Date(Date.UTC(2026, 11, 1, 0, id)).toISOString(), head_branch: 'main', event: 'push',
    head_repository: { id: 42 }, repository: { id: 42 } });
  const fetchImpl = async target => {
    const path = new URL(target).pathname.replace('/repos/owner/repo', '');
    calls.push(path);
    if (path === '') return json({ id: 42, default_branch: 'main' });
    if (path.includes('/workflows/')) return json({ total_count: 31, workflow_runs: Array.from({ length: 31 }, (_, index) => run(110 - index)) });
    const id = Number(path.match(/runs\/(\d+)/)[1]);
    return json(path.endsWith('/jobs') ? { total_count: 1, jobs: [job(id, 'completed', 4)] } : run(id));
  };
  const read = async (id, cache) => {
    calls.length = 0;
    await loadHistory(`https://github.com/owner/repo/actions/runs/${id}`, { fetchImpl, cache });
    return jobs(calls).map(path => Number(path.match(/runs\/(\d+)/)[1]));
  };
  // Room for seven such runs: the next history shares five runs with the last.
  const seven = createRunCache({ maxItems: 7 * 5 });
  assert.deepEqual(await read(100, seven), [100, 99, 98, 97, 96, 95]);
  assert.deepEqual(await read(101, seven), [101]);
  assert.deepEqual(await read(102, seven), [102]);
  assert.deepEqual(await read(102, seven), []);
  // With room for six, the new run pushes out runs the history still needs.
  const six = createRunCache({ maxItems: 6 * 5 });
  await read(100, six);
  const again = await read(101, six);
  assert.equal(again[0], 101);
  assert.ok(again.length > 2, String(again));
});
