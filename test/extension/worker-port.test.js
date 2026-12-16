// The analysis port of the real background script, with stubbed extension APIs and fetch.
// A "baseline" start first reads the saved baseline (asynchronously); messages that arrive
// meanwhile must win, and a cancel must stop the request it names.
import test from 'node:test';
import assert from 'node:assert/strict';

const ID = 'x'.repeat(32);
const RUN = 'https://github.com/octo/demo/actions/runs/123';
const fetches = [];
let answer = 'hang';
globalThis.fetch = (url, init) => new Promise((resolve, reject) => {
  const entry = { url: String(url), aborted: false };
  fetches.push(entry);
  init?.signal?.addEventListener('abort', () => { entry.aborted = true; reject(init.signal.reason); });
  if (answer === '404') setTimeout(() => resolve(new Response('{"message":"Not Found"}', { status: 404, headers: { 'content-type': 'application/json' } })), 30);
});
let connect = null;
globalThis.chrome = {
  runtime: { id: ID, getURL: file => `chrome-extension://${ID}/${file}`,
    onConnect: { addListener: fn => { connect = fn; } }, onMessage: { addListener: () => {} }, onInstalled: { addListener: () => {} } },
  // The saved baseline is read slowly, so other messages can arrive during the read.
  storage: { session: { get: () => new Promise(resolve => setTimeout(() => resolve({}), 20)) } },
};
await import('../../extension/background/service-worker.js');

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
function openPort() {
  const port = { name: 'rundiff-analysis', posted: [], sender: { id: ID, url: `chrome-extension://${ID}/popup/popup.html` },
    onMessage: { addListener: fn => { port.send = fn; } }, onDisconnect: { addListener: () => {} },
    postMessage: message => port.posted.push(message), disconnect: () => {} };
  connect(port);
  return port;
}
const outcomes = port => port.posted.filter(message => message.type === 'result' || message.type === 'error');

test('a start that arrives while a baseline start reads storage wins and gets its outcome', async () => {
  fetches.length = 0;
  answer = '404';
  const port = openPort();
  port.send({ type: 'start', requestId: 'aaaaaaaa', url: RUN, mode: 'baseline' });
  port.send({ type: 'start', requestId: 'bbbbbbbb', url: RUN, mode: 'history' });
  await sleep(200);
  const done = outcomes(port);
  assert.deepEqual(done.map(message => message.requestId), ['bbbbbbbb'], 'only the newer request gets an outcome');
  assert.equal(done[0].error.title, 'Run not found or not public');
});

test('a cancel of the newer request aborts its fetch, even after a baseline start', async () => {
  fetches.length = 0;
  answer = 'hang';
  const port = openPort();
  port.send({ type: 'start', requestId: 'cccccccc', url: RUN, mode: 'baseline' });
  port.send({ type: 'start', requestId: 'dddddddd', url: RUN, mode: 'history' });
  await sleep(100);
  assert.ok(fetches.length > 0, 'the newer request asked GitHub');
  port.send({ type: 'cancel', requestId: 'dddddddd' });
  await sleep(50);
  assert.ok(fetches.every(entry => entry.aborted), 'every request was aborted');
  assert.deepEqual(outcomes(port), [], 'nothing is reported after the cancel');
});

test('a cancel that arrives while a baseline start reads storage stops it before any request', async () => {
  fetches.length = 0;
  answer = 'hang';
  const port = openPort();
  port.send({ type: 'start', requestId: 'eeeeeeee', url: RUN, mode: 'baseline' });
  port.send({ type: 'cancel', requestId: 'eeeeeeee' });
  await sleep(100);
  assert.equal(fetches.length, 0, 'no request after the cancel');
  assert.deepEqual(port.posted, [], 'nothing is posted');
});
