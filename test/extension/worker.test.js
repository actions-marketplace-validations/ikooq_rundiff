import test from 'node:test';
import assert from 'node:assert/strict';
import { BASELINE_KEY, clearBaseline, normalizeBaseline, readBaseline, saveBaseline } from '../../extension/background/baseline.js';
import { senderKind } from '../../extension/background/senders.js';
import { createAnalysisCache, createMatrixFiles, describeError, describeProgress, isPublicRepository, runAnalysis } from '../../extension/background/analysis.js';
import { handleMenuClick, MENU_ITEMS } from '../../extension/background/menus.js';
import { DEFAULT_PREFERENCES, normalizePreferences, readPreferences, writePreferences } from '../../extension/shared/preferences.js';
import { fakeStorage } from './helpers.js';

const RUN = 'https://github.com/octo/demo/actions/runs/123';
const runtime = { id: 'abcdefghijklmnopabcdefghijklmnop', getURL: path => `chrome-extension://abcdefghijklmnopabcdefghijklmnop/${path}` };

test('the session baseline is saved, pinned to an analyzed attempt, read back, and cleared', async () => {
  const storage = fakeStorage();
  assert.equal(await readBaseline(storage), null);
  const saved = await saveBaseline(storage, RUN, { url: `${RUN}/attempts/2`, attempt: 2, workflowName: 'CI', branch: 'main' }, 1000);
  assert.deepEqual(saved, { url: `${RUN}/attempts/2`, repository: 'octo/demo', runId: 123, attempt: 2, workflowName: 'CI', branch: 'main', savedAt: 1000 });
  assert.deepEqual(await readBaseline(storage), saved);
  assert.deepEqual(Object.keys(storage.data), [BASELINE_KEY], 'one key, nothing else');
  await clearBaseline(storage);
  assert.equal(await readBaseline(storage), null);
});

test('a stored baseline that does not parse is ignored', async () => {
  for (const value of [null, 'x', [], { url: 'https://evil.example/actions/runs/1' }, { url: `${RUN}?x=1` }, { url: `${RUN}/job/5#a` }]) {
    assert.equal(normalizeBaseline(value), null, JSON.stringify(value));
  }
  assert.equal(normalizeBaseline({ url: RUN, workflowName: 'x'.repeat(500) }).workflowName, null);
  await assert.rejects(saveBaseline(fakeStorage(), 'https://example.com/'), /Not a GitHub Actions run URL/);
});

test('only the extension pages and its content script in a github.com top frame are trusted', () => {
  assert.equal(senderKind({ id: runtime.id, url: runtime.getURL('popup/popup.html') }, runtime), 'extension');
  assert.equal(senderKind({ id: runtime.id, url: RUN, tab: { id: 1 }, frameId: 0 }, runtime), 'github');
  assert.equal(senderKind({ id: runtime.id, url: RUN, tab: { id: 1 }, frameId: 3 }, runtime), null, 'not a frame');
  assert.equal(senderKind({ id: runtime.id, url: 'https://example.com/', tab: { id: 1 }, frameId: 0 }, runtime), null);
  assert.equal(senderKind({ id: 'another-extension', url: runtime.getURL('popup/popup.html') }, runtime), null);
  assert.equal(senderKind({ id: runtime.id, url: 'chrome-extension://otherotherotherotherotherotherot/x' }, runtime), null);
  assert.equal(senderKind(undefined, runtime), null);
});

/** A fake api.github.com that records every request. */
function fakeApi(routes) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    const path = url.replace('https://api.github.com', '');
    const route = Object.entries(routes).find(([pattern]) => path.startsWith(pattern));
    if (!route) return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 });
    const value = route[1];
    if (value instanceof Error) throw value;
    if (value instanceof Response) return value.clone();
    return new Response(JSON.stringify(value), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  return { calls, fetchImpl };
}

const runMeta = (id, extra = {}) => ({ id, run_attempt: 1, run_number: id, workflow_id: 7, name: 'CI', status: 'completed', conclusion: 'success',
  run_started_at: '2026-01-01T00:00:00Z', created_at: '2026-01-01T00:00:00Z', head_branch: 'main', event: 'push',
  head_repository: { id: 1, full_name: 'octo/demo' }, repository: { id: 1, full_name: 'octo/demo' }, ...extra });
const jobs = seconds => ({ total_count: 1, jobs: [{ id: 1, name: 'test', status: 'completed', conclusion: 'success', started_at: '2026-01-01T00:00:00Z',
  completed_at: new Date(Date.UTC(2026, 0, 1, 0, 0, seconds)).toISOString(), steps: [] }] });

test('comparing with a saved baseline reads both runs anonymously and builds a pair view', async () => {
  const api = fakeApi({
    '/repos/octo/demo/actions/runs/100/attempts/1/jobs': jobs(60),
    '/repos/octo/demo/actions/runs/100/attempts/1': runMeta(100),
    '/repos/octo/demo/actions/runs/123/attempts/1/jobs': jobs(90),
    '/repos/octo/demo/actions/runs/123': runMeta(123),
  });
  const view = await runAnalysis({ mode: 'baseline', url: RUN, baseline: { url: 'https://github.com/octo/demo/actions/runs/100/attempts/1' } },
    { fetchImpl: api.fetchImpl, cache: createAnalysisCache() });
  assert.equal(view.kind, 'pair');
  assert.equal(view.figures[2].value, '+30 s');
  assert.ok(api.calls.every(call => call.url.startsWith('https://api.github.com/repos/octo/demo/')));
  assert.ok(api.calls.every(call => call.init.credentials === 'omit' && !('Authorization' in call.init.headers)), 'anonymous, without cookies');
});

test('the optional matrix check reads workflow files only when on, and warns about hidden matrix values', async () => {
  const workflow = os => `on: push
jobs:
  test:
    name: test (\${{ matrix.label }})
    runs-on: \${{ matrix.os }}
    strategy:
      matrix:
        include:
          - label: linux
            os: ${os}
    steps:
      - run: npm test
`;
  const sha = digit => digit.repeat(40);
  const matrixJobs = seconds => ({ ...jobs(seconds), jobs: jobs(seconds).jobs.map(job => ({ ...job, name: 'test (linux)' })) });
  const api = fakeApi({
    '/repos/octo/demo/actions/runs/100/attempts/1/jobs': matrixJobs(60),
    '/repos/octo/demo/actions/runs/100/attempts/1': runMeta(100, { head_sha: sha('a'), path: '.github/workflows/ci.yml' }),
    '/repos/octo/demo/actions/runs/123/attempts/1/jobs': matrixJobs(90),
    '/repos/octo/demo/actions/runs/123': runMeta(123, { head_sha: sha('b'), path: '.github/workflows/ci.yml' }),
  });
  const raw = [];
  const fetchImpl = async (url, init) => {
    if (!url.startsWith('https://raw.githubusercontent.com/')) return api.fetchImpl(url, init);
    raw.push({ url, init });
    const os = url.includes(sha('a')) ? 'ubuntu-22.04' : 'ubuntu-24.04';
    return new Response(workflow(os), { status: 200, headers: { 'content-type': 'text/plain' } });
  };
  const request = { mode: 'baseline', url: RUN, baseline: { url: 'https://github.com/octo/demo/actions/runs/100/attempts/1' } };

  const off = await runAnalysis(request, { fetchImpl, cache: createAnalysisCache() });
  assert.equal(raw.length, 0, 'no workflow file is read while the check is off');
  assert.ok(!off.warnings.some(warning => /matrix/i.test(warning)));

  const on = await runAnalysis(request, { fetchImpl, cache: createAnalysisCache(), matrixFiles: createMatrixFiles({ fetchImpl }) });
  assert.deepEqual(raw.map(call => call.url).sort(), [
    `https://raw.githubusercontent.com/octo/demo/${sha('a')}/.github/workflows/ci.yml`,
    `https://raw.githubusercontent.com/octo/demo/${sha('b')}/.github/workflows/ci.yml`]);
  assert.ok(raw.every(call => call.init.credentials === 'omit'), 'workflow files are read without credentials');
  assert.ok(on.warnings.some(warning => /matrix/i.test(warning) && /ubuntu-24\.04/.test(warning)), `matrix warning expected: ${on.warnings.join(' | ')}`);
});

test('two selected runs are compared as a pair: the named baseline first, anonymously', async () => {
  const api = fakeApi({
    '/repos/octo/demo/actions/runs/100/attempts/1/jobs': jobs(60),
    '/repos/octo/demo/actions/runs/100': runMeta(100),
    '/repos/octo/demo/actions/runs/123/attempts/1/jobs': jobs(90),
    '/repos/octo/demo/actions/runs/123': runMeta(123),
  });
  const view = await runAnalysis({ mode: 'pair', url: RUN, baselineUrl: 'https://github.com/octo/demo/actions/runs/100' },
    { fetchImpl: api.fetchImpl, cache: createAnalysisCache() });
  assert.equal(view.kind, 'pair');
  assert.equal(view.source, 'selected');
  assert.deepEqual(view.figures.map(figure => figure.label), ['Candidate run', 'Baseline run', 'Difference']);
  assert.equal(view.figures[2].value, '+30 s');
  assert.ok(api.calls.every(call => call.init.credentials === 'omit'));
  await assert.rejects(runAnalysis({ mode: 'pair', url: RUN, baselineUrl: RUN }, { fetchImpl: api.fetchImpl, cache: createAnalysisCache() }), /two different runs/);
});

test('the same run as the baseline, or no baseline, is a clear error without requests', async () => {
  const api = fakeApi({});
  await assert.rejects(runAnalysis({ mode: 'baseline', url: RUN, baseline: { url: RUN } }, { fetchImpl: api.fetchImpl }), error => error.kind === 'same-run');
  await assert.rejects(runAnalysis({ mode: 'baseline', url: RUN, baseline: null }, { fetchImpl: api.fetchImpl }), error => error.kind === 'no-baseline');
  assert.equal(api.calls.length, 0);
});

test('rate limits, network failures, and private or missing runs get clear messages', async () => {
  const limited = fakeApi({ '/repos/': new Response('{"message":"API rate limit exceeded"}', { status: 403, headers: { 'x-ratelimit-remaining': '0' } }) });
  const rate = await runAnalysis({ mode: 'history', url: RUN }, { fetchImpl: limited.fetchImpl }).catch(describeError);
  assert.equal(rate.kind, 'rate-limit');
  assert.equal(rate.title, 'GitHub API limit reached');
  assert.doesNotMatch(rate.message, /built-in demo/);
  assert.equal(limited.calls.length, 1, 'no request after a rate-limit answer');

  const offline = fakeApi({ '/repos/': new TypeError('Failed to fetch') });
  const network = await runAnalysis({ mode: 'previous', url: RUN }, { fetchImpl: offline.fetchImpl }).catch(describeError);
  assert.equal(network.kind, 'network');
  assert.equal(network.retry, true);

  const missing = await runAnalysis({ mode: 'history', url: RUN }, { fetchImpl: fakeApi({}).fetchImpl }).catch(describeError);
  assert.equal(missing.kind, 'http-404');
  assert.equal(missing.retry, false);
  assert.match(missing.message, /public repositories only/);
});

test('cancellation stops the analysis', async () => {
  const controller = new AbortController();
  const api = fakeApi({ '/repos/octo/demo/actions/runs/123': runMeta(123) });
  controller.abort();
  await assert.rejects(runAnalysis({ mode: 'history', url: RUN }, { fetchImpl: api.fetchImpl, signal: controller.signal }));
});

test('an unfinished run is reported without searching history', async () => {
  const api = fakeApi({ '/repos/octo/demo/actions/runs/123': runMeta(123, { status: 'in_progress', conclusion: null }) });
  const error = await runAnalysis({ mode: 'history', url: RUN }, { fetchImpl: api.fetchImpl }).catch(describeError);
  assert.match(error.message, /has not finished yet/);
  assert.equal(api.calls.length, 1);
});

test('a repository is public only when GitHub says so to an anonymous request', async () => {
  assert.equal(await isPublicRepository(RUN, { fetchImpl: fakeApi({ '/repos/octo/demo': { full_name: 'octo/demo', private: false } }).fetchImpl }), true);
  assert.equal(await isPublicRepository(RUN, { fetchImpl: fakeApi({ '/repos/octo/demo': { full_name: 'octo/demo', private: true } }).fetchImpl }), false);
  assert.equal(await isPublicRepository(RUN, { fetchImpl: fakeApi({ '/repos/octo/demo': { full_name: 'other/repo', private: false } }).fetchImpl }), false);
  assert.equal(await isPublicRepository(RUN, { fetchImpl: fakeApi({}).fetchImpl }), false);
});

test('progress words match the stages of the loaders', () => {
  assert.equal(describeProgress({ stage: 'candidate' }), 'Reading the run and its jobs.');
  assert.equal(describeProgress({ stage: 'history', done: 2, total: 5 }), 'Loading earlier runs: 2 of 5 done.');
});

test('context menu items act only on run links', async () => {
  const storage = fakeStorage();
  const api = { storage: { session: storage } };
  assert.deepEqual(MENU_ITEMS.map(item => item.id), ['rundiff-set-baseline', 'rundiff-open-app']);
  assert.deepEqual(await handleMenuClick(api, { menuItemId: 'rundiff-set-baseline', linkUrl: 'https://example.com/actions/runs/1' }), { ok: false });
  assert.deepEqual(await handleMenuClick(api, { menuItemId: 'rundiff-set-baseline', linkUrl: `${RUN}?pr=1` }), { ok: true });
  assert.equal(storage.data.baseline.url, RUN);
  const opened = [];
  await handleMenuClick(api, { menuItemId: 'rundiff-open-app', linkUrl: `${RUN}/job/4` }, { id: 3 }, { openApp: (request, sender) => opened.push([request, sender]) });
  assert.deepEqual(opened[0][0], { url: `${RUN}/job/4`, baselineUrl: null });
});

test('preferences keep only known keys and values', async () => {
  assert.deepEqual(normalizePreferences({ showButton: false, defaultMode: 'previous', extra: 'x', expandDetails: 'yes' }),
    { showButton: false, defaultMode: 'previous', expandDetails: false, matrixCheck: false });
  assert.equal(DEFAULT_PREFERENCES.matrixCheck, false, 'the matrix check is off until the person turns it on');
  assert.equal(normalizePreferences({ matrixCheck: true }).matrixCheck, true);
  assert.deepEqual(normalizePreferences(null), DEFAULT_PREFERENCES);
  assert.equal(normalizePreferences({ defaultMode: 'all' }).defaultMode, 'history');
  const storage = fakeStorage();
  await writePreferences(storage, { showButton: false });
  assert.equal((await readPreferences(storage)).showButton, false);
  assert.deepEqual(await readPreferences({ get: async () => { throw new Error('denied'); } }), DEFAULT_PREFERENCES);
});
