import test from 'node:test';
import assert from 'node:assert/strict';
import { createJobPaging, fetchRun, getGithubJson } from '../../src/github/client.js';

const run = { id: 123, run_attempt: 1, name: 'CI', status: 'completed', conclusion: 'success', run_started_at: '2026-12-01T00:00:00Z' };
const url = 'https://github.com/owner/repo/actions/runs/123';
const step = number => ({ number, name: `step ${number}`, status: 'completed', conclusion: 'success',
  started_at: '2026-12-01T00:00:00Z', completed_at: '2026-12-01T00:00:01Z' });
const job = (id, steps = 0) => ({ id, name: `test ${id}`, status: 'completed', conclusion: 'success',
  started_at: '2026-12-01T00:00:00Z', completed_at: '2026-12-01T00:01:00Z', steps: Array.from({ length: steps }, (_, i) => step(i + 1)) });
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

/** `fail(size, page, call)` returns a response or throws to break a jobs request; undefined serves it. */
function github(total, fail = () => undefined, steps = 0) {
  const pages = [];
  return { pages, fetchImpl: async target => {
    const { pathname, searchParams } = new URL(target);
    if (!pathname.endsWith('/jobs')) return json(run);
    const size = Number(searchParams.get('per_page'));
    const page = Number(searchParams.get('page'));
    pages.push(`${size}#${page}`);
    const failure = fail(size, page, pages.length);
    if (failure) return failure;
    const first = (page - 1) * size + 1;
    return json({ total_count: total, jobs: Array.from({ length: Math.max(0, Math.min(size, total - first + 1)) }, (_, i) => job(first + i, steps)) });
  } };
}
const ids = snapshot => snapshot.jobs.map(item => item.id);
const range = total => Array.from({ length: total }, (_, i) => i + 1);

test('a jobs page that GitHub cannot finish is read in smaller pages', async () => {
  const unreadable = () => { throw new TypeError('Failed to fetch'); };
  for (const failure of [() => json({}, 502), () => json({}, 504), unreadable, () => new Response('{"total_count": 1')]) {
    const api = github(110, size => size === 100 ? failure() : undefined);
    assert.deepEqual(ids(await fetchRun(url, api)), range(110));
    assert.deepEqual(api.pages, ['100#1', '50#1', '50#2', '50#3']);
  }
});

test('a failure on a later page keeps the jobs already read', async () => {
  const api = github(230, (size, page) => (size === 100 && page === 2) || (size === 50 && page === 4) ? json({}, 502) : undefined);
  assert.deepEqual(ids(await fetchRun(url, api)), range(230));
  assert.deepEqual(api.pages, ['100#1', '100#2', '50#3', '50#4', '25#7', '25#8', '25#9', '25#10']);
});

test('an ordinary run still needs one jobs request', async () => {
  const api = github(100);
  await fetchRun(url, api);
  assert.deepEqual(api.pages, ['100#1']);
});

test('a lasting outage stops after the smallest page', async () => {
  const api = github(110, () => json({}, 502));
  await assert.rejects(fetchRun(url, api), /HTTP 502/);
  assert.deepEqual(api.pages, ['100#1', '50#1', '25#1']);
});

test('runs of one analysis share the size that worked, including in parallel', async () => {
  const paging = createJobPaging();
  const api = github(60, size => size === 100 ? json({}, 502) : undefined);
  const both = await Promise.all([fetchRun(url, { ...api, paging }), fetchRun(url, { ...api, paging })]);
  for (const snapshot of both) assert.deepEqual(ids(snapshot), range(60));
  // Two runs failing together lower the size once, not twice.
  assert.deepEqual([...api.pages].sort(), ['100#1', '100#1', '50#1', '50#1', '50#2', '50#2']);
  api.pages.length = 0;
  await fetchRun(url, { ...api, paging });
  assert.deepEqual(api.pages, ['50#1', '50#2']);
});

test('quota, missing, and malformed answers are not repeated', async () => {
  for (const [answer, message] of [[() => json({}, 429), /rate limit/], [() => json({}, 404), /not found/],
    [() => json({}, 500), /HTTP 500/], [() => json({ total_count: 10001, jobs: range(100).map(job) }), /10,000-job/]]) {
    const api = github(110, answer);
    await assert.rejects(fetchRun(url, api), message);
    assert.equal(api.pages.length, 1);
  }
});

test('other resources are repeated once, and never after cancellation', async () => {
  let calls = 0;
  assert.deepEqual(await getGithubJson('/x', { fetchImpl: async () => ++calls === 1 ? json({}, 502) : json({ ok: true }) }), { ok: true });
  calls = 0;
  await assert.rejects(getGithubJson('/x', { fetchImpl: async () => { calls++; return json({}, 503); } }), /503/);
  assert.equal(calls, 2);
  calls = 0;
  const controller = new AbortController();
  await assert.rejects(getGithubJson('/x', { signal: controller.signal, fetchImpl: async () => {
    calls++;
    controller.abort();
    throw controller.signal.reason;
  } }), { name: 'AbortError' });
  assert.equal(calls, 1);
});

test('a run with more jobs and steps than RunDiff reads stops at the page that crosses the limit', async () => {
  // 1,000 jobs of 25 steps: 2,600 items a page, so the eighth page passes 20,000.
  const api = github(1000, () => undefined, 25);
  await assert.rejects(fetchRun(url, api), error => error.kind === 'too-large' &&
    /more than 20,000 jobs and steps together/.test(error.message) && !/Snapshot/.test(error.message));
  assert.equal(api.pages.length, 8);
});

test('run data that RunDiff cannot read is called that, with the field, not a lost connection', async () => {
  const long = job(1, 1);
  long.steps[0].name = 'x'.repeat(20001);
  const api = github(1, () => json({ total_count: 1, jobs: [long] }));
  await assert.rejects(fetchRun(url, api), error => error.kind === 'invalid' &&
    error.message === 'GitHub returned run data that RunDiff cannot read: jobs[0].steps[0].name must be a string of at most 20,000 characters.');
});
