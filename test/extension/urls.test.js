import test from 'node:test';
import assert from 'node:assert/strict';
import { appHistoryUrl, appPairUrl, canonicalRunUrl, classifyPage, MAX_PAGE_URL } from '../../extension/shared/urls.js';
import { parseRunUrl } from '../../src/github/client.js';

const RUN = 'https://github.com/octo/demo/actions/runs/123';

test('run pages of every supported form are recognized', () => {
  assert.deepEqual(classifyPage(RUN), { kind: 'run', page: 'summary', repository: 'octo/demo', runId: 123, attempt: null, jobId: null, runUrl: RUN });
  assert.equal(classifyPage(`${RUN}/`).page, 'summary');
  assert.deepEqual(classifyPage(`${RUN}/attempts/2`), { kind: 'run', page: 'attempt', repository: 'octo/demo', runId: 123, attempt: 2, jobId: null, runUrl: `${RUN}/attempts/2` });
  assert.deepEqual(classifyPage(`${RUN}/job/456`), { kind: 'run', page: 'job', repository: 'octo/demo', runId: 123, attempt: null, jobId: 456, runUrl: `${RUN}/job/456` });
  assert.equal(classifyPage(`${RUN}/attempts/3/job/9`).runUrl, `${RUN}/attempts/3`);
  assert.equal(classifyPage(`${RUN}/workflow`).page, 'workflow');
  assert.equal(classifyPage(`${RUN}/usage`).page, 'usage');
});

test('query strings and fragments never change the run', () => {
  assert.equal(classifyPage(`${RUN}?pr=5&check_suite_focus=true`).runUrl, RUN);
  assert.equal(classifyPage(`${RUN}/job/456#step:3:12`).runUrl, `${RUN}/job/456`);
  assert.equal(classifyPage(`${RUN}/job/456?pr=1#logs`).jobId, 456);
});

test('invalid IDs and other paths are not runs', () => {
  for (const href of [`https://github.com/octo/demo/actions/runs/0`, `https://github.com/octo/demo/actions/runs/abc`,
    `https://github.com/octo/demo/actions/runs/99999999999999999999`, `https://github.com/octo/demo/actions/runs/123/attempts/0`,
    `https://github.com/octo/demo/actions/runs/123/job/`, `https://github.com/octo/demo/actions/runs/123/logs`,
    'https://github.com/octo/demo/actions/runs', 'https://github.com/octo/demo/pull/5/checks', 'https://github.com/./demo/actions/runs/1',
    'https://github.com/octo/demo', 'https://github.com/', 'https://github.com/octo/de%20mo/actions/runs/1']) {
    assert.notEqual(classifyPage(href).kind, 'run', href);
  }
});

test('a pull request Checks tab is a list of its own, with its number', () => {
  assert.deepEqual(classifyPage('https://github.com/octo/demo/pull/5/checks?check_run_id=9#x'), { kind: 'checks', repository: 'octo/demo', pull: 5 });
  for (const href of ['https://github.com/octo/demo/pull/5', 'https://github.com/octo/demo/pull/0/checks', 'https://github.com/octo/demo/pull/5/checks/extra',
    'https://github.com/octo/demo/pull/12345678901/checks', 'https://github.com/./demo/pull/5/checks', 'http://github.com/octo/demo/pull/5/checks']) {
    assert.notEqual(classifyPage(href).kind, 'checks', href);
  }
});

test('only https://github.com itself is GitHub', () => {
  for (const href of ['http://github.com/octo/demo/actions/runs/1', 'https://github.com.evil.example/octo/demo/actions/runs/1',
    'https://evilgithub.com/octo/demo/actions/runs/1', 'https://gist.github.com/octo/demo/actions/runs/1',
    'https://github.com:8443/octo/demo/actions/runs/1', 'https://user:pw@github.com/octo/demo/actions/runs/1',
    'https://example.com/?u=https://github.com/octo/demo/actions/runs/1', 'javascript:alert(1)//github.com', 'chrome://extensions',
    '', null, undefined, 42, 'not a url']) {
    assert.equal(classifyPage(href).kind, 'foreign', String(href));
  }
});

test('actions lists and other GitHub pages are classified', () => {
  assert.deepEqual(classifyPage('https://github.com/octo/demo/actions'), { kind: 'actions', repository: 'octo/demo' });
  assert.deepEqual(classifyPage('https://github.com/octo/demo/actions/workflows/ci.yml?query=branch%3Amain'), { kind: 'actions', repository: 'octo/demo' });
  assert.deepEqual(classifyPage('https://github.com/octo/demo/issues'), { kind: 'other' });
  assert.deepEqual(classifyPage('https://github.com/settings/profile'), { kind: 'other' });
});

test('very long addresses are not parsed', () => {
  assert.equal(classifyPage(`${RUN}?${'a'.repeat(MAX_PAGE_URL)}`).kind, 'foreign');
});

test('every run the extension accepts, the web app accepts the same way', () => {
  for (const href of [RUN, `${RUN}/attempts/2`, `${RUN}/job/456`, `${RUN}/attempts/2/job/7`, `${RUN}/usage`, `${RUN}/workflow`, `${RUN}/`]) {
    const page = classifyPage(href);
    const app = parseRunUrl(href);
    assert.equal(page.repository, app.repository);
    assert.equal(page.runId, app.runId);
    assert.equal(page.attempt, app.attempt);
    assert.equal(page.jobId, app.jobId);
    assert.deepEqual(parseRunUrl(page.runUrl).runId, app.runId);
  }
});

test('web app links carry only canonical public run URLs', () => {
  assert.equal(canonicalRunUrl(`${RUN}/job/5?x=1`), `${RUN}/job/5`);
  assert.equal(canonicalRunUrl('https://example.com/a'), null);
  const history = new URL(appHistoryUrl(`${RUN}/attempts/1`));
  assert.equal(history.origin + history.pathname, 'https://ikooq.github.io/rundiff/');
  assert.equal(history.searchParams.get('mode'), 'history');
  assert.equal(history.searchParams.get('candidate'), `${RUN}/attempts/1`);
  const pair = new URL(appPairUrl(`${RUN}/attempts/1`, 'https://github.com/octo/demo/actions/runs/124/attempts/1'));
  assert.equal(pair.searchParams.get('baseline'), `${RUN}/attempts/1`);
  assert.equal(appHistoryUrl('https://example.com/'), null);
  // The web app's synthetic demo runs are never linked as if they were real.
  assert.equal(canonicalRunUrl('https://github.com/example/rundiff-demo/actions/runs/101'), null);
});
