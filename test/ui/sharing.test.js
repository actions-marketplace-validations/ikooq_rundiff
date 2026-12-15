import test from 'node:test';
import assert from 'node:assert/strict';
import { mountApp } from '../../src/ui/app.js';
import { createDemo, createFailureDemo, createHistoryDemo } from '../../src/samples/demo.js';
import { analyzeHistory } from '../../src/core/history.js';
import { compareRuns } from '../../src/core/compare.js';

function element(tag) {
  const attributes = new Map();
  const classes = new Set();
  const listeners = new Map();
  const node = {
    tagName: tag.toUpperCase(), id: '', type: '', value: '', textContent: '',
    disabled: false, hidden: false, children: [], style: {},
    classList: {
      add: (...names) => names.forEach((name) => classes.add(name)),
      remove: (...names) => names.forEach((name) => classes.delete(name)),
      contains: (name) => classes.has(name),
      toggle: (name, force) => force ? classes.add(name) : classes.delete(name),
    },
    set className(value) { classes.clear(); value.split(/\s+/).filter(Boolean).forEach((name) => classes.add(name)); },
    get className() { return [...classes].join(' '); },
    setAttribute: (name, value) => attributes.set(name, String(value)),
    getAttribute: (name) => attributes.get(name) ?? null,
    removeAttribute: (name) => attributes.delete(name),
    append: (...items) => items.forEach((item) => { if (item && typeof item === 'object') node.children.push(item); }),
    replaceChildren: (...items) => { node.children = []; node.append(...items); },
    addEventListener: (name, callback) => {
      if (!listeners.has(name)) listeners.set(name, []);
      listeners.get(name).push(callback);
    },
    dispatchEvent: (event) => (listeners.get(event.type) ?? []).map((callback) => callback(event)),
    click: () => node.dispatchEvent({ type: 'click', target: node, preventDefault() {} }),
    querySelector: () => null,
    focus: () => {},
  };
  return node;
}

function find(root, predicate, output = []) {
  if (predicate(root)) output.push(root);
  for (const child of root.children ?? []) find(child, predicate, output);
  return output;
}

function mount(search, callbacks = {}) {
  const root = element('main');
  const calls = [];
  const ui = mountApp(root, {
    onDemo: () => calls.push('slowdown'),
    onFailureDemo: () => calls.push('failure'),
    onHistoryDemo: () => calls.push('history'),
    onCompareHistory: () => calls.push('live'),
    ...callbacks,
  });
  const button = (name) => find(root, (node) => node.tagName === 'BUTTON' && node.textContent === name)[0];
  const status = find(root, (node) => node.tagName === 'P' && node.className === 'form-status')[0];
  return { root, ui, calls, button, status };
}

function withPage(search, run) {
  const saved = { document: globalThis.document, window: globalThis.window };
  globalThis.document = { createElement: element, createTextNode: (text) => ({ textContent: text }) };
  globalThis.window = { location: { href: `https://ikooq.github.io/rundiff/${search}`, search }, setTimeout: () => 0 };
  return Promise.resolve(run()).finally(() => Object.assign(globalThis, saved));
}

test('a ?demo= link opens that offline example once, after mounting', () => withPage('?demo=failure', async () => {
  const { calls } = mount();
  assert.deepEqual(calls, []);
  await Promise.resolve();
  assert.deepEqual(calls, ['failure']);
}));

test('an unknown or ambiguous ?demo= link opens nothing and says so', async () => {
  for (const search of ['?demo=evil', '?demo=failure&demo=history', `?demo=history&mode=history&candidate=${encodeURIComponent('https://github.com/o/r/actions/runs/5')}`]) {
    await withPage(search, async () => {
      const { calls, status } = mount();
      await Promise.resolve();
      assert.deepEqual(calls, [], search);
      assert.equal(status.textContent, 'Ignored invalid or unsupported share link parameters.');
    });
  }
});

test('a shown example is shared as its ?demo= link, and a typed run URL takes over', () => withPage('', async () => {
  const { ui, button, status, root } = mount();
  button('Failed run').click();
  const { baseline, candidate } = createFailureDemo();
  ui.setResult(compareRuns(baseline, candidate));
  assert.equal(button('Copy share link').disabled, false);
  await button('Copy share link').click()[0];
  assert.match(status.textContent, /https:\/\/ikooq\.github\.io\/rundiff\/\?demo=failure$/);

  button('Five-run history').click();
  const demo = createHistoryDemo();
  ui.setHistoryResult(analyzeHistory(demo.candidate, demo.baselines, { branch: 'main' }));
  await button('Copy share link').click()[0];
  assert.match(status.textContent, /\?demo=history$/);

  const candidateInput = find(root, (node) => node.tagName === 'INPUT' && node.type === 'url')[1];
  candidateInput.value = 'https://github.com/o/r/actions/runs/5';
  candidateInput.dispatchEvent({ type: 'input', target: candidateInput });
  await button('Copy share link').click()[0];
  assert.match(status.textContent, /\?mode=history&candidate=https%3A%2F%2Fgithub\.com%2Fo%2Fr%2Factions%2Fruns%2F5$/);
}));

test('a live result is never shared as an example', () => withPage('', async () => {
  const { ui, button } = mount();
  button('Slower run').click();
  const { baseline, candidate } = createDemo();
  for (const run of [baseline, candidate]) run.url = `https://github.com/o/r/actions/runs/${run.runId}`;
  ui.setResult(compareRuns(baseline, candidate));
  assert.equal(button('Copy share link').disabled, true);
}));

test('image buttons wait for a result and pass the format and the hide-names choice', () => withPage('', async () => {
  const exports = [];
  const { ui, button, root } = mount('', { onExportImage: (value) => exports.push(value) });
  assert.equal(button('Download PNG').disabled, true);
  assert.equal(button('Download SVG').disabled, true);
  button('Download SVG').click();
  assert.deepEqual(exports, []);
  const { baseline, candidate } = createDemo();
  ui.setResult(compareRuns(baseline, candidate));
  button('Download SVG').click();
  find(root, (node) => node.tagName === 'INPUT' && node.type === 'checkbox')[0].checked = true;
  button('Download PNG').click();
  assert.deepEqual(exports, [{ format: 'svg', hideNames: false }, { format: 'png', hideNames: true }]);
  ui.setLoading(true);
  assert.equal(button('Download PNG').disabled, true);
}));
