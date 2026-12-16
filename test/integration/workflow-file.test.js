import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeRun } from '../../src/github/snapshot.js';
import {
  MAX_WORKFLOW_BYTES, RAW_HOST, createWorkflowFiles, historyMatrixCheck, pairMatrixCheck, readWorkflowFile, workflowFileUrl,
} from '../../src/github/workflow-file.js';

const time = '2026-12-01T00:00:00Z';
const sha = digit => digit.repeat(40);
/** A loaded run, as fetchRun returns it. */
function run(id, { event = 'push', head = sha('a'), path = '.github/workflows/release.yml', jobs = ['Package linux-x64', 'Package win32-x64', 'Docs'] } = {}) {
  return normalizeRun({ id, run_attempt: 1, workflow_id: 7, name: 'Release', status: 'completed', conclusion: 'success', run_started_at: time,
    head_branch: 'main', event, head_repository: { full_name: 'owner/repo' }, head_sha: head, path },
  jobs.map((name, index) => ({ id: id * 100 + index, name, status: 'completed', conclusion: 'success', started_at: time, completed_at: '2026-12-01T00:01:00Z', steps: [] })),
  'owner/repo');
}
const file = (linuxOs, windowsOs = 'windows-2022') => [
  'on: push', 'jobs:', '  build:', '    name: Package ${{ matrix.target }}', '    strategy:', '      matrix:', '        include:',
  `          - { target: linux-x64, os: ${linuxOs} }`, `          - { target: win32-x64, os: ${windowsOs} }`, '  docs:', '    runs-on: ubuntu-latest', ''].join('\n');

/** A raw.githubusercontent.com double that records what was asked for. */
function rawHost(files) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    if (init?.signal?.aborted) throw init.signal.reason;
    const text = files[url];
    return text === undefined ? new Response('404: Not Found', { status: 404 }) : new Response(text, { headers: { 'content-type': 'text/plain' } });
  };
  return { calls, fetchImpl };
}
const urlOf = head => `${RAW_HOST}/owner/repo/${head}/.github/workflows/release.yml`;

test('the file is read at the run\'s commit, only for triggers that run the file at that commit', () => {
  assert.equal(workflowFileUrl(run(1)), urlOf(sha('a')));
  for (const event of ['schedule', 'workflow_dispatch', 'merge_group']) assert.ok(workflowFileUrl(run(1, { event })), event);
  for (const event of ['pull_request', 'pull_request_target', 'workflow_run', 'issue_comment', 'release']) {
    assert.equal(workflowFileUrl(run(1, { event })), null, event);
  }
  assert.equal(workflowFileUrl(run(1, { path: '.github/workflows/a b#?.yml' })), `${RAW_HOST}/owner/repo/${sha('a')}/.github/workflows/a%20b%23%3F.yml`);
  assert.equal(workflowFileUrl(run(1, { path: 'dynamic/pages/pages-build-deployment' })), null);
  assert.equal(workflowFileUrl(run(1, { head: 'main' })), null);
  const imported = { ...run(1) };
  delete imported.context;
  assert.equal(workflowFileUrl(imported), null);
  assert.equal(workflowFileUrl({ ...run(1), repository: 'a/b/c' }), null);
  assert.equal(workflowFileUrl(null), null);
});

test('reading a file sends no credentials, and gives up quietly unless the analysis was cancelled', async () => {
  const { calls, fetchImpl } = rawHost({ [urlOf(sha('a'))]: 'jobs: {}' });
  assert.equal(await readWorkflowFile(urlOf(sha('a')), { fetchImpl }), 'jobs: {}');
  assert.equal(calls[0].init.credentials, 'omit');
  assert.equal(calls[0].init.referrerPolicy, 'no-referrer');
  assert.equal(await readWorkflowFile(urlOf(sha('b')), { fetchImpl }), null, 'not found');
  assert.equal(await readWorkflowFile('x', { fetchImpl: async () => { throw new TypeError('Failed to fetch'); } }), null, 'network');
  const big = async () => new Response('x', { headers: { 'content-length': String(MAX_WORKFLOW_BYTES + 1) } });
  assert.equal(await readWorkflowFile('x', { fetchImpl: big }), null, 'declared too large');
  assert.equal(await readWorkflowFile('x', { fetchImpl: async () => new Response('x'.repeat(MAX_WORKFLOW_BYTES + 1)) }), null, 'too large');
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(readWorkflowFile(urlOf(sha('a')), { fetchImpl, signal: controller.signal }), { name: 'AbortError' });
});

test('a file is read once per commit, and a cancelled read is repeated for the next analysis', async () => {
  const { calls, fetchImpl } = rawHost({ [urlOf(sha('a'))]: file('ubuntu-24.04') });
  const files = createWorkflowFiles({ fetchImpl, maxFiles: 2 });
  const [a, b] = await Promise.all([files.names(run(1)), files.names(run(2))]);
  assert.equal(a, b);
  assert.deepEqual([...a.keys()], ['Package linux-x64', 'Package win32-x64']);
  assert.equal(calls.length, 1);
  assert.equal(await files.names(run(3, { event: 'pull_request' })), null);
  assert.equal(calls.length, 1, 'no request for a run whose file is unknown');

  const controller = new AbortController();
  controller.abort();
  const cancelled = createWorkflowFiles({ fetchImpl });
  await assert.rejects(cancelled.names(run(1), { signal: controller.signal }), { name: 'AbortError' });
  assert.ok((await cancelled.names(run(1))).size, 'read again for an analysis that was not cancelled');
});

test('two runs: the baseline\'s file is read only when the candidate\'s names could hide values', async () => {
  const { calls, fetchImpl } = rawHost({ [urlOf(sha('a'))]: file('ubuntu-22.04'), [urlOf(sha('b'))]: file('ubuntu-24.04'), [urlOf(sha('c'))]: 'jobs:\n  docs:\n    runs-on: x\n' });
  const files = createWorkflowFiles({ fetchImpl });
  assert.equal(await pairMatrixCheck(run(1, { head: sha('a') }), run(2, { head: sha('b') }), { files }),
    'The workflow file at each run\'s commit gives job "Package linux-x64" different matrix values, which its name does not show: os: ubuntu-22.04 → ubuntu-24.04. Matched by name, the two jobs may not have done the same work.');
  assert.deepEqual(calls.map(call => call.url), [urlOf(sha('b')), urlOf(sha('a'))], 'the candidate first');

  calls.length = 0;
  assert.equal(await pairMatrixCheck(run(1, { head: sha('f') }), run(3, { head: sha('c') }), { files }), null);
  assert.deepEqual(calls.map(call => call.url), [urlOf(sha('c'))], 'no job named by matrix values: nothing more to read');
  calls.length = 0;
  assert.equal(await pairMatrixCheck(run(1, { head: sha('a') }), run(2, { head: sha('a') }), { files }), null, 'the same commit');
  assert.equal(await pairMatrixCheck(run(1, { head: sha('a') }), run(2, { head: sha('b'), event: 'pull_request' }), { files }), null);
  assert.equal(await pairMatrixCheck(run(1, { head: sha('d') }), run(2, { head: sha('b') }), { files }), null, 'the baseline file is missing');
  // A job that ran in only one of the two runs is not matched, so not compared.
  assert.equal(await pairMatrixCheck(run(1, { head: sha('a'), jobs: ['Docs'] }), run(2, { head: sha('b') }), { files }), null);
});

test('history: one warning for the earlier runs, and one for each replay beside the candidate', async () => {
  const { fetchImpl } = rawHost({ [urlOf(sha('a'))]: file('ubuntu-22.04', 'windows-2025'), [urlOf(sha('b'))]: file('ubuntu-24.04', 'windows-2025'), [urlOf(sha('c'))]: file('ubuntu-22.04') });
  const files = createWorkflowFiles({ fetchImpl });
  const candidate = run(10, { head: sha('b') });
  const earlier = [run(9, { head: sha('a') }), run(8, { head: sha('a') }), run(7, { head: sha('c') }), run(6, { head: sha('e') }), run(5, { head: sha('b'), event: 'pull_request' })];
  const { warning, pairWarnings } = await historyMatrixCheck(candidate, earlier, { files });
  assert.equal(warning, 'The workflow file gives 2 jobs different matrix values in some earlier runs than in this run, which their names do not show: "Package linux-x64" (3 of 3 earlier runs; os: ubuntu-22.04 → ubuntu-24.04) and "Package win32-x64" (1 of 3 earlier runs; os: windows-2022 → windows-2025). Their medians may mix runs that did not do the same work.');
  assert.equal(pairWarnings.length, 5);
  assert.match(pairWarnings[0], /^The workflow file at each run's commit gives job "Package linux-x64"/);
  assert.match(pairWarnings[2], /gives 2 jobs/);
  assert.deepEqual(pairWarnings.slice(3), [null, null]);

  const same = await historyMatrixCheck(candidate, [run(9, { head: sha('b') })], { files });
  assert.deepEqual(same, { warning: null, pairWarnings: [null] });
  const unknown = await historyMatrixCheck(run(10, { event: 'pull_request' }), earlier, { files });
  assert.deepEqual(unknown, { warning: null, pairWarnings: [null, null, null, null, null] });
});

test('a check that fails gives no warning and lets the analysis go on, unless it was cancelled', async () => {
  const broken = { names: async () => { throw new TypeError('unexpected'); } };
  assert.equal(await pairMatrixCheck(run(1), run(2), { files: broken }), null);
  assert.deepEqual(await historyMatrixCheck(run(2), [run(1)], { files: broken }), { warning: null, pairWarnings: [null] });
  const controller = new AbortController();
  controller.abort();
  const cancelled = { names: async () => { throw controller.signal.reason; } };
  await assert.rejects(pairMatrixCheck(run(1), run(2), { files: cancelled, signal: controller.signal }), { name: 'AbortError' });
  await assert.rejects(historyMatrixCheck(run(2), [run(1)], { files: cancelled, signal: controller.signal }), { name: 'AbortError' });
});
