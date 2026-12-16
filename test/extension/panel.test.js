import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeHistory } from '../../src/core/history.js';
import { buildHistoryView } from '../../extension/shared/view-model.js';
import { chart, renderResult, safeLink } from '../../extension/shared/render.js';
import { createPanel } from '../../extension/shared/panel.js';
import { byText, fakeDocument, findAll, historyDemo, textOf } from './helpers.js';

const RUN = 'https://github.com/octo/demo/actions/runs/102';
const page = { kind: 'run', page: 'summary', repository: 'octo/demo', runId: 102, attempt: null, jobId: null, runUrl: RUN };
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

function fakeTransport({ baseline = null } = {}) {
  const ports = [];
  const requests = [];
  return {
    ports, requests,
    connect() {
      const listeners = { message: [], disconnect: [] };
      const port = {
        sent: [], disconnected: false,
        postMessage(message) { if (port.disconnected) throw new Error('gone'); port.sent.push(message); },
        disconnect() { port.disconnected = true; },
        onMessage: { addListener: fn => listeners.message.push(fn) },
        onDisconnect: { addListener: fn => listeners.disconnect.push(fn) },
        reply: message => listeners.message.forEach(fn => fn(message)),
        drop: () => { port.disconnected = true; listeners.disconnect.forEach(fn => fn()); },
      };
      ports.push(port);
      return port;
    },
    async request(message) {
      requests.push(message);
      if (message.type === 'baseline:get') return { ok: true, baseline };
      if (message.type === 'baseline:set') return { ok: true, baseline: { url: message.url, repository: 'octo/demo', runId: 102, attempt: 1, workflowName: 'CI', branch: 'main', savedAt: 1 } };
      if (message.type === 'baseline:clear') return { ok: true, baseline: null };
      return { ok: false };
    },
  };
}

function view() {
  const demo = historyDemo();
  return buildHistoryView(analyzeHistory(demo.candidate, demo.baselines, { branch: 'main' }));
}

function mount(options = {}) {
  const doc = fakeDocument();
  const container = doc.createElement('div');
  const transport = fakeTransport(options);
  const copied = [];
  const panel = createPanel({ doc, container, page, transport, copyText: async text => { copied.push(text); return options.copyFails ? false : true; }, onClose: options.onClose ?? (() => {}) });
  return { doc, container, transport, panel, copied };
}

test('nothing is requested from GitHub until analyze is called', async () => {
  const { transport } = mount();
  await tick();
  assert.equal(transport.ports.length, 0);
  assert.deepEqual(transport.requests, [{ type: 'baseline:get' }]);
});

test('analyze posts one start for the canonical run and shows the result', async () => {
  const { transport, panel, container } = mount();
  panel.analyze('history');
  const [port] = transport.ports;
  assert.equal(port.sent.length, 1);
  const [{ type, url, mode, requestId }] = port.sent;
  assert.deepEqual({ type, url, mode }, { type: 'start', url: RUN, mode: 'history' });
  port.reply({ type: 'progress', requestId, text: 'Finding earlier successful runs.' });
  assert.match(textOf(container), /Finding earlier successful runs/);
  port.reply({ type: 'result', requestId, view: view() });
  const text = textOf(container);
  assert.match(text, /Earlier median/);
  assert.match(text, /Open full investigation/);
  assert.ok(panel.busy === false);
});

test('replies for another request, malformed replies, and late replies are ignored', async () => {
  const { transport, panel, container } = mount();
  panel.analyze('history');
  const [port] = transport.ports;
  const first = port.sent[0].requestId;
  port.reply({ type: 'result', requestId: '00000000-0000-0000-0000-000000000000', view: view() });
  port.reply({ type: 'result', requestId: first, view: 'not an object' });
  assert.doesNotMatch(textOf(container), /Earlier median/);
  panel.analyze('previous');
  port.reply({ type: 'result', requestId: first, view: view() });
  assert.doesNotMatch(textOf(container), /Earlier median/, 'the first request was replaced');
});

test('cancel tells the worker and stops showing progress', async () => {
  const { transport, panel, container } = mount();
  panel.analyze('history');
  const [port] = transport.ports;
  panel.cancel();
  assert.deepEqual(port.sent.at(-1), { type: 'cancel', requestId: port.sent[0].requestId });
  assert.match(textOf(container), /Cancelled\. Nothing more is requested/);
});

test('a worker restart during loading becomes a retryable error', async () => {
  const { transport, panel, container } = mount();
  panel.analyze('history');
  transport.ports[0].drop();
  assert.match(textOf(container), /The analysis was interrupted/);
  byText(container, 'button', 'Retry').click();
  assert.equal(transport.ports.length, 2, 'a new port after the old one closed');
});

test('errors are shown as text with retry only when it can help', async () => {
  const { transport, panel, container } = mount();
  panel.analyze('history');
  const [port] = transport.ports;
  port.reply({ type: 'error', requestId: port.sent[0].requestId, error: { kind: 'http-404', title: 'Run not found or not public', message: '<b>private</b>', retry: false } });
  assert.match(textOf(container), /Run not found or not public/);
  assert.match(textOf(container), /<b>private<\/b>/, 'shown literally');
  assert.equal(byText(container, 'button', 'Retry'), null);
});

test('copy Markdown and share link, with a visible fallback when copying is blocked', async () => {
  const { transport, panel, container, copied } = mount({ copyFails: true });
  panel.analyze('history');
  const [port] = transport.ports;
  const result = view();
  port.reply({ type: 'result', requestId: port.sent[0].requestId, view: result });
  byText(container, 'button', 'Copy Markdown').click();
  await tick();
  assert.equal(copied[0], result.markdown);
  assert.match(textOf(container), /Copying was blocked/);
  const area = findAll(container, node => node.tagName === 'TEXTAREA')[0];
  assert.equal(area.value, result.markdown);
});

test('baseline: save, compare, swap, and clear', async () => {
  const { transport, panel, container } = mount();
  await tick();
  assert.notEqual(byText(container, 'button', 'Saved baseline').getAttribute('disabled'), null, 'nothing saved yet');
  panel.analyze('history');
  const [port] = transport.ports;
  port.reply({ type: 'result', requestId: port.sent[0].requestId, view: view() });
  byText(container, 'button', 'Set as baseline').click();
  await tick();
  assert.match(textOf(container), /Saved as the baseline for this browser session/);
  byText(container, 'button', 'Clear').click();
  await tick();
  assert.equal(transport.requests.at(-1).type, 'baseline:clear');
  assert.match(textOf(container), /Baseline cleared/);
});

test('a saved baseline from another run offers compare and swap', async () => {
  const other = { url: 'https://github.com/octo/demo/actions/runs/90/attempts/1', repository: 'octo/demo', runId: 90, attempt: 1, workflowName: 'Release', branch: 'dev', savedAt: 1 };
  const { transport, panel, container } = mount({ baseline: other });
  await tick();
  panel.analyze('history');
  const [port] = transport.ports;
  port.reply({ type: 'result', requestId: port.sent[0].requestId, view: view() });
  assert.match(textOf(container), /Different workflow\. Different branch\./);
  byText(container, 'button', 'Swap').click();
  assert.deepEqual({ mode: port.sent.at(-1).mode, swap: port.sent.at(-1).swap }, { mode: 'baseline', swap: true });
});

test('after Swap the result shows the saved run, but the page run stays the subject', async () => {
  const other = { url: 'https://github.com/octo/demo/actions/runs/90/attempts/1', repository: 'octo/demo', runId: 90, attempt: 1, workflowName: 'CI', branch: 'main', savedAt: 1 };
  const { transport, panel, container } = mount({ baseline: other });
  await tick();
  panel.analyze('baseline', { swap: true });
  const [port] = transport.ports;
  const swapped = view();
  swapped.run = { ...swapped.run, runId: 90, url: other.url };
  port.reply({ type: 'result', requestId: port.sent.at(-1).requestId, view: swapped });
  const text = textOf(container);
  assert.doesNotMatch(text, /This run is the baseline/);
  assert.match(text, /octo\/demo · run 102/, 'the subtitle names the page run');
  findAll(container, node => node.getAttribute?.('aria-label') === 'Save this run as the baseline instead')[0].click();
  await tick();
  assert.equal(transport.requests.at(-1).url, RUN, 'Replace saves the page run, not the saved one');
});

test('destroy cancels the request and removes the panel', () => {
  const { transport, panel, container } = mount();
  panel.analyze('history');
  const [port] = transport.ports;
  panel.destroy();
  assert.equal(port.sent.at(-1).type, 'cancel');
  assert.equal(port.disconnected, true);
  assert.equal(container.children.length, 0);
});

test('links are kept only for github.com and the web app', () => {
  assert.equal(safeLink('https://github.com/octo/demo/actions/runs/1'), 'https://github.com/octo/demo/actions/runs/1');
  assert.equal(safeLink('https://ikooq.github.io/rundiff/?mode=history'), 'https://ikooq.github.io/rundiff/?mode=history');
  for (const bad of ['javascript:alert(1)', 'http://github.com/a', 'https://github.com.evil.example/', 'https://ikooq.github.io/other/', 'data:text/html,x', 'https://user@github.com/', '']) {
    assert.equal(safeLink(bad), null, bad);
  }
});

test('chart bars stay within the track and unknown times have no width', () => {
  const doc = fakeDocument();
  const node = chart(doc, { points: [{ label: 'Run 1', ms: 5000, role: 'earlier', url: null, text: '5 s' }, { label: 'This run', ms: null, role: 'current', url: null, text: 'Unknown' },
    { label: 'Huge', ms: 1e12, role: 'earlier', url: null, text: 'x' }], medianMs: 5000, maxMs: 10000, summary: 'Run 1: 5 s', currentTone: 'slower' });
  const bars = findAll(node, item => item.className.split(' ').includes('rd-bar'));
  assert.equal(bars[0].style.width, '50.00%');
  assert.equal(bars[1].style.width, undefined);
  assert.ok(bars[1].className.includes('rd-bar-unknown'));
  assert.equal(bars[2].style.width, '100.00%');
});

test('every text from GitHub is set as text content', () => {
  const doc = fakeDocument();
  const result = view();
  result.changes[0].name = '<img src=x onerror=alert(1)>';
  const node = renderResult(doc, result);
  assert.ok(findAll(node, item => item.textContent === '<img src=x onerror=alert(1)>').length === 1);
  assert.equal(findAll(node, item => item.tagName === 'IMG').length, 0);
});

test('with a second selected run, the panel offers it first and starts a pair with it as the baseline', async () => {
  const doc = fakeDocument();
  const container = doc.createElement('div');
  const transport = fakeTransport();
  const OTHER = 'https://github.com/octo/demo/actions/runs/99';
  const panel = createPanel({ doc, container, page, transport, copyText: async () => true,
    pairWith: { kind: 'run', repository: 'octo/demo', runId: 99, attempt: null, runUrl: OTHER, label: 'CI #7' } });
  await tick();
  assert.ok(byText(container, 'button', 'Run CI #7'), 'the pair is a mode of its own');
  assert.equal(transport.ports.length, 0, 'nothing is requested before analyze');
  panel.analyze();
  const [{ mode, url, baselineUrl }] = transport.ports[0].sent;
  assert.deepEqual({ mode, url, baselineUrl }, { mode: 'pair', url: RUN, baselineUrl: OTHER });
  panel.analyze('history');
  assert.equal(transport.ports[0].sent.at(-1).baselineUrl, undefined, 'other modes do not carry the other run');
  panel.destroy();
});

test('a panel without a second run refuses the pair mode', () => {
  const { transport, panel } = mount();
  panel.analyze('pair');
  assert.equal(transport.ports.length, 0);
  panel.destroy();
});
