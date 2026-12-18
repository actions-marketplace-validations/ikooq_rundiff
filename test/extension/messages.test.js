import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_VIEW_BYTES, hasExactKeys, validatePortMessage, validateRequest, validateTabCommand, validateWorkerMessage } from '../../extension/shared/messages.js';

const RUN = 'https://github.com/octo/demo/actions/runs/123';
const ID = '1b4e28ba-2fa1-11d2-883f-0016d3cca427';
const start = extra => ({ type: 'start', requestId: ID, url: RUN, mode: 'history', ...extra });

test('a start message is accepted with exactly its fields, and its URL is made canonical', () => {
  assert.deepEqual(validatePortMessage(start({ url: `${RUN}/job/9?pr=3#x` })),
    { ok: true, value: { type: 'start', requestId: ID, url: `${RUN}/job/9`, mode: 'history', swap: false } });
  assert.equal(validatePortMessage(start({ mode: 'baseline', swap: true })).value.swap, true);
});

test('start messages with extra fields, other URLs, or unknown modes are refused', () => {
  for (const message of [start({ extra: 1 }), start({ url: 'https://api.github.com/repos/octo/demo' }), start({ url: 'https://evil.example/actions/runs/1' }),
    start({ url: `${RUN}${'x'.repeat(600)}` }), start({ mode: 'fetch' }), start({ mode: 'history', swap: true }), start({ swap: 'yes', mode: 'baseline' }),
    start({ requestId: 'short' }), start({ requestId: 'x'.repeat(65) }), start({ requestId: '../../etc' }), start({ url: 42 }),
    { ...start(), __proto__: { polluted: true } }, Object.assign(Object.create(null), start()), [], null, 'start']) {
    assert.equal(validatePortMessage(message).ok, false, JSON.stringify(message));
  }
});

test('a cancel needs only its request id', () => {
  assert.equal(validatePortMessage({ type: 'cancel', requestId: ID }).ok, true);
  assert.equal(validatePortMessage({ type: 'cancel', requestId: ID, url: RUN }).ok, false);
  assert.equal(validatePortMessage({ type: 'fetch', url: 'https://api.github.com/user' }).ok, false);
});

test('requests are a fixed list with checked run URLs', () => {
  assert.deepEqual(validateRequest({ type: 'baseline:get' }), { ok: true, value: { type: 'baseline:get' } });
  assert.deepEqual(validateRequest({ type: 'baseline:set', url: `${RUN}?q` }), { ok: true, value: { type: 'baseline:set', url: RUN } });
  assert.deepEqual(validateRequest({ type: 'app:open', url: RUN }), { ok: true, value: { type: 'app:open', url: RUN, baselineUrl: null } });
  for (const message of [{ type: 'baseline:get', url: RUN }, { type: 'baseline:set', url: 'https://example.com' }, { type: 'app:open', url: RUN, baselineUrl: 'nope' },
    { type: 'app:open', url: RUN, target: 'https://evil.example' }, { type: 'storage:get', key: 'preferences' }, { type: 'fetch', url: 'https://api.github.com/user' }]) {
    assert.equal(validateRequest(message).ok, false, JSON.stringify(message));
  }
});

test('tab commands are a fixed list', () => {
  assert.deepEqual(validateTabCommand({ type: 'panel:analyze' }), { ok: true, value: { type: 'panel:analyze', mode: null } });
  assert.deepEqual(validateTabCommand({ type: 'panel:analyze', mode: 'previous' }), { ok: true, value: { type: 'panel:analyze', mode: 'previous' } });
  assert.equal(validateTabCommand({ type: 'panel:analyze', mode: 'all' }).ok, false);
  assert.equal(validateTabCommand({ type: 'page:state', extra: true }).ok, false);
  assert.equal(validateTabCommand({ type: 'eval', code: '1' }).ok, false);
});

test('worker replies are checked for shape and size', () => {
  assert.equal(validateWorkerMessage({ type: 'progress', requestId: ID, text: 'Loading' }).ok, true);
  assert.equal(validateWorkerMessage({ type: 'progress', requestId: ID, text: 'x'.repeat(600) }).ok, false);
  assert.equal(validateWorkerMessage({ type: 'error', requestId: ID, error: { title: 'A', message: 'B', kind: 'network', retry: true } }).ok, true);
  assert.equal(validateWorkerMessage({ type: 'error', requestId: ID, error: { title: 'A', message: 'B', kind: 'network', retry: true, html: '<b>' } }).ok, false);
  assert.equal(validateWorkerMessage({ type: 'result', requestId: ID, view: { kind: 'history' } }).ok, true);
  assert.equal(validateWorkerMessage({ type: 'result', requestId: ID, view: { blob: 'x'.repeat(MAX_VIEW_BYTES) } }).ok, false);
  assert.equal(validateWorkerMessage({ type: 'result', requestId: 'bad', view: {} }).ok, false);
});

test('exact keys reject missing and extra keys', () => {
  assert.equal(hasExactKeys({ a: 1 }, ['a']), true);
  assert.equal(hasExactKeys({ a: 1, b: 2 }, ['a']), false);
  assert.equal(hasExactKeys({ a: 1, b: 2 }, ['a'], ['b']), true);
  assert.equal(hasExactKeys({}, ['a']), false);
});

test('a pair start names exactly one other run, canonical and different; other modes cannot carry one', () => {
  const OTHER = 'https://github.com/octo/demo/actions/runs/99';
  assert.deepEqual(validatePortMessage(start({ mode: 'pair', baselineUrl: `${OTHER}/attempts/2?x=1` })),
    { ok: true, value: { type: 'start', requestId: ID, url: RUN, mode: 'pair', swap: false, baselineUrl: `${OTHER}/attempts/2` } });
  for (const message of [start({ mode: 'pair' }), start({ mode: 'pair', baselineUrl: RUN }), start({ mode: 'pair', baselineUrl: `${RUN}?again` }),
    start({ mode: 'pair', baselineUrl: 'https://api.github.com/repos/octo/demo/actions/runs/99' }), start({ mode: 'pair', baselineUrl: 7 }),
    start({ mode: 'history', baselineUrl: OTHER }), start({ mode: 'baseline', baselineUrl: OTHER }), start({ mode: 'pair', baselineUrl: OTHER, swap: true })]) {
    assert.equal(validatePortMessage(message).ok, false, JSON.stringify(message));
  }
  // A tab command can never start a pair: only the panel, from two runs the person selected, can.
  assert.equal(validateTabCommand({ type: 'panel:analyze', mode: 'pair' }).ok, false);
});
