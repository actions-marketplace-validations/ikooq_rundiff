import test from 'node:test';
import assert from 'node:assert/strict';
import { createRunCache } from '../../src/github/client.js';
import { loadHistory, loadPrevious, unavailableReason } from '../../src/github/load.js';
import { analyzeHistory } from '../../src/core/history.js';
import { renderHistoryMarkdownSummary } from '../../src/io/markdown.js';

const time = '2026-12-01T00:00:00Z';
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });
const url = 'https://github.com/owner/repo/actions/runs/100';

/**
 * Candidate 100 and earlier successes 90..94 of one workflow. `fail(id, query)` may
 * return a Response (or throw) to break the jobs of one run.
 */
function github(fail = () => undefined) {
  const calls = [];
  const run = id => ({ id, run_attempt: 1, workflow_id: 12, run_number: id, name: 'CI', status: 'completed',
    conclusion: 'success', run_started_at: time, created_at: `2026-12-01T00:${String(id - 50).padStart(2, '0')}:00Z`,
    head_branch: 'main', event: 'push', head_repository: { id: 42, full_name: 'owner/repo' }, repository: { id: 42 } });
  return { calls, fetchImpl: async (target, options) => {
    const { pathname } = new URL(target);
    const path = pathname.replace('/repos/owner/repo', '');
    calls.push(path);
    if (options?.signal?.aborted) throw options.signal.reason;
    if (path === '') return json({ id: 42, default_branch: 'main' });
    if (path.includes('/workflows/')) return json({ total_count: 5, workflow_runs: [94, 93, 92, 91, 90].map(run) });
    const id = Number(path.match(/runs\/(\d+)/)[1]);
    if (!path.endsWith('/jobs')) return json(run(id));
    const failure = fail(id, new URL(target).searchParams);
    if (failure) return failure;
    return json({ total_count: 1, jobs: [{ id, name: 'build', status: 'completed', conclusion: 'success',
      started_at: time, completed_at: `2026-12-01T00:0${id % 5 + 1}:00Z`, steps: [] }] });
  } };
}
const ids = loaded => loaded.baselines.map(run => run.runId);
const analyze = loaded => analyzeHistory(loaded.candidate, loaded.baselines, loaded);
const quota = () => json({ message: 'API rate limit exceeded' }, 403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 3600) });

test('five loaded runs are a full history with no partial warning', async () => {
  const loaded = await loadHistory(url, github());
  assert.deepEqual(ids(loaded), [94, 93, 92, 91, 90]);
  assert.deepEqual(loaded.unavailable, []);
  const history = analyze(loaded);
  assert.equal(history.unavailableCount, 0);
  assert.ok(!history.warnings.some(warning => /Compared with|Not loaded/.test(warning)));
});

test('one missing earlier run leaves the other four, and says so first', async () => {
  const loaded = await loadHistory(url, github(id => id === 92 ? json({}, 404) : undefined));
  assert.deepEqual(ids(loaded), [94, 93, 91, 90]);
  assert.deepEqual(loaded.unavailable, [{ runId: 92, reason: 'not found' }]);
  const history = analyze(loaded);
  assert.equal(history.warnings[0], 'Compared with 4 of 5 earlier successful runs. Not loaded: #92 (not found).');
  assert.equal(history.discoveredCount, 4);
  assert.equal(history.unavailableCount, 1);
  assert.match(renderHistoryMarkdownSummary(history), /Compared with 4 of 5 earlier successful runs/);
});

test('one loaded run out of five still gives a small, labeled history', async () => {
  const loaded = await loadHistory(url, github(id => id < 100 && id !== 94 ? json({}, 500) : undefined));
  assert.deepEqual(ids(loaded), [94]);
  const history = analyze(loaded);
  assert.match(history.warnings[0], /^Compared with 1 of 5 earlier successful runs\. Not loaded: #93 \(HTTP 500\), #92 \(HTTP 500\), #91 \(HTTP 500\) and 1 more\.$/);
  assert.ok(history.warnings.some(warning => /Fewer than three timed baseline runs/.test(warning)));
});

test('when no earlier run loads, the run is shown on its own with the reasons', async () => {
  const loaded = await loadHistory(url, github(id => id < 100 ? json({}, 404) : undefined));
  assert.deepEqual(loaded.baselines, []);
  assert.equal(loaded.candidate.runId, 100);
  assert.equal(loaded.noBaselineReason, 'None of the 5 earlier successful runs could be loaded (not found). This run is shown on its own.');
  const history = analyze(loaded);
  assert.equal(history.sampleCount, 0);
  assert.equal(history.noBaselineReason, loaded.noBaselineReason);
});

test('after a rate-limit answer no further earlier run is requested', async () => {
  const api = github(id => id === 93 ? quota() : undefined);
  const loaded = await loadHistory(url, api);
  // 94 and 93 run together; 92, 91, and 90 are never requested.
  assert.deepEqual(ids(loaded), [94]);
  for (const id of [92, 91, 90]) assert.ok(!api.calls.some(path => path.includes(`/runs/${id}/`)), `run ${id} was requested`);
  assert.deepEqual(loaded.unavailable.map(item => item.reason), ['API rate limit reached', ...Array(3).fill('not requested after the API rate limit was reached')]);
  const history = analyze(loaded);
  assert.match(history.warnings[0], /^Compared with 1 of 5/);
  assert.match(history.warnings[1], /rate limit reached\. GitHub reports that its primary limit resets at \d\d:\d\d UTC, in about (59|60) minutes\./);
});

test('a rate limit before any earlier run loads still shows the run on its own', async () => {
  const loaded = await loadHistory(url, github(id => id < 100 ? quota() : undefined));
  assert.match(loaded.noBaselineReason, /API rate limit reached/);
  assert.match(analyze(loaded).warnings.join(' '), /resets at \d\d:\d\d UTC/);
});

test('a failure of the pasted run itself is not hidden behind its history', async () => {
  await assert.rejects(loadHistory(url, github(id => id === 100 ? json({}, 404) : undefined)), /not found/);
  await assert.rejects(loadHistory(url, github(id => id === 100 ? json({}, 403, { 'x-ratelimit-remaining': '0' }) : undefined)), /rate limit/);
});

test('network failures and invalid answers are named, not hidden', async () => {
  const offline = await loadHistory(url, github(id => { if (id === 91) throw new TypeError('Failed to fetch'); }));
  assert.deepEqual(offline.unavailable, [{ runId: 91, reason: 'GitHub could not be reached' }]);
  const invalid = await loadHistory(url, github(id => id === 90 ? json({ total_count: 1, jobs: 'none' }) : undefined));
  assert.deepEqual(invalid.unavailable, [{ runId: 90, reason: 'invalid response from GitHub' }]);
});

test('cancelling stops the history and requests nothing more', async () => {
  const controller = new AbortController();
  const api = github(id => { if (id === 93) controller.abort(); });
  await assert.rejects(loadHistory(url, { ...api, signal: controller.signal }), error => error.name === 'AbortError');
  for (const id of [92, 91, 90]) assert.ok(!api.calls.some(path => path.includes(`/runs/${id}/`)), `run ${id} was requested`);
});

test('a retry after a failure can load the full history', async () => {
  const cache = createRunCache();
  let broken = true;
  const api = github(id => broken && id === 91 ? json({}, 502) : undefined);
  assert.equal((await loadHistory(url, { ...api, cache })).baselines.length, 4);
  broken = false;
  assert.equal((await loadHistory(url, { ...api, cache })).baselines.length, 5);
});

test('progress reports stages and counts, never a percentage', async () => {
  const seen = [];
  await loadHistory(url, { ...github(), onProgress: progress => seen.push(progress) });
  assert.deepEqual(seen.map(item => item.stage === 'history' ? `history ${item.done}/${item.total}` : item.stage),
    ['candidate', 'discovery', 'history 0/5', 'history 1/5', 'history 2/5', 'history 3/5', 'history 4/5', 'history 5/5']);
});

test('the previous-run mode says which of the two runs failed to load', async () => {
  await assert.rejects(loadPrevious(url, github(id => id === 94 ? json({}, 404) : undefined)),
    /^Error: Could not load the previous successful run #94: Run or attempt not found/);
  await assert.rejects(loadPrevious(url, github(id => id === 100 ? json({}, 404) : undefined)), /^Error: Run or attempt not found/);
});

test('a run in which no job started is shown alone without looking for earlier runs', async () => {
  const api = github(id => id === 100 ? json({ total_count: 0, jobs: [] }) : undefined);
  const loaded = await loadHistory(url, api);
  assert.deepEqual(api.calls, ['/actions/runs/100', '/actions/runs/100/attempts/1/jobs']);
  assert.deepEqual(loaded.baselines, []);
  assert.equal(loaded.noBaselineReason, 'No job started in this run (success), so there is nothing to compare with earlier runs.');
  assert.equal(analyze(loaded).sampleCount, 0);
});

test('a run that has not finished stops after one request', async () => {
  const api = github();
  const unfinished = { ...api, fetchImpl: async (target, options) => {
    const response = await api.fetchImpl(target, options);
    if (new URL(target).pathname.endsWith('/runs/100')) return json({ ...(await response.json()), status: 'in_progress', conclusion: null });
    return response;
  } };
  await assert.rejects(loadHistory(url, unfinished), /has not finished yet/);
  assert.equal(api.calls.length, 1);
});

test('each earlier run that did not load says why, from the kind of failure and not its wording', async () => {
  const step = number => ({ number, name: `s${number}`, status: 'completed', conclusion: 'success', started_at: time, completed_at: time });
  const buildJob = (id, steps) => ({ id, name: `j${id}`, status: 'completed', conclusion: 'success', started_at: time,
    completed_at: '2026-12-01T00:01:00Z', steps: Array.from({ length: steps }, (_, i) => step(i + 1)) });
  const longName = buildJob(1, 1);
  longName.steps[0].name = 'x'.repeat(20001);
  let pagesOf90 = 0;
  // Pages follow the size asked for: a failed run makes the whole analysis ask for smaller ones.
  const page = (query, total, steps, offset = 0) => {
    const size = Number(query.get('per_page'));
    const first = (Number(query.get('page')) - 1) * size;
    return Array.from({ length: Math.min(size, total - first) }, (_, i) => buildJob(offset + first + i + 1, steps));
  };
  const loaded = await loadHistory(url, github((id, query) => {
    if (id === 94) throw new TypeError('Failed to fetch');
    if (id === 93) return new Response('{"total_count": 1');
    if (id === 92) return json({ total_count: 1, jobs: [longName] });
    // 100 jobs of 200 steps: 20,100 items in all.
    if (id === 91) return json({ total_count: 100, jobs: page(query, 100, 200) });
    if (id === 90) {
      pagesOf90++;
      return json({ total_count: 150 + pagesOf90, jobs: page(query, 150, 0) });
    }
  }));
  assert.deepEqual([...loaded.unavailable].sort((a, b) => b.runId - a.runId), [
    { runId: 94, reason: 'GitHub could not be reached' },
    { runId: 93, reason: 'invalid response from GitHub' },
    { runId: 92, reason: 'invalid response from GitHub' },
    { runId: 91, reason: 'too many jobs and steps to read' },
    { runId: 90, reason: 'its jobs changed while loading' },
  ]);
  assert.equal(pagesOf90, 2);
  // Wording no longer decides: an error of no known kind is not called a lost connection.
  assert.equal(unavailableReason(new Error('GitHub returned something invalid.')), 'could not be loaded');
  assert.equal(unavailableReason(new TypeError('x is undefined')), 'could not be loaded');
  assert.equal(unavailableReason(Object.assign(new Error('Anything at all.'), { kind: 'invalid' })), 'invalid response from GitHub');
});
