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

const runUrl = (id) => `https://github.com/o/r/actions/runs/${id}`;
const byClass = (root, name) => find(root, (node) => node.classList?.contains(name))[0];
const urlInputs = (root) => find(root, (node) => node.tagName === 'INPUT' && node.type === 'url');

test('a shared link fills the form and says nothing is requested until the reader chooses to', async () => {
  await withPage(`?mode=history&candidate=${encodeURIComponent(runUrl(5))}`, async () => {
    let ui = null;
    const mounted = mount('', { onCompareHistory: () => { calls.push('live'); ui.setLoading(true); } });
    const { root, calls, button } = mounted;
    ui = mounted.ui;
    const note = byClass(root, 'shared-note');
    const [, candidate] = urlInputs(root);
    assert.equal(candidate.value, runUrl(5));
    assert.equal(note.hidden, false);
    assert.equal(note.textContent, 'Filled in from a shared link. Nothing is requested from GitHub until you choose Analyze history.');
    assert.ok(candidate.getAttribute('aria-describedby').split(' ').includes(note.id));
    assert.deepEqual(calls, []);
    // Once an analysis starts, the note has done its job and does not come back.
    const form = find(root, (node) => node.tagName === 'FORM')[0];
    form.dispatchEvent({ type: 'submit', submitter: button('Analyze history'), preventDefault() {} });
    assert.deepEqual(calls, ['live']);
    assert.equal(note.hidden, true);
    ui.setLoading(false);
    assert.equal(note.hidden, true);
    assert.equal(note.textContent, '');
  });

  await withPage(`?baseline=${encodeURIComponent(runUrl(4))}&candidate=${encodeURIComponent(runUrl(5))}`, async () => {
    const { root } = mount();
    const note = byClass(root, 'shared-note');
    assert.match(note.textContent, /until you choose Compare runs\.$/);
    const [, candidate] = urlInputs(root);
    candidate.value = runUrl(6);
    candidate.dispatchEvent({ type: 'input', target: candidate });
    assert.equal(note.hidden, true);
  });

  for (const search of ['', '?candidate=not-a-run', '?demo=failure']) {
    await withPage(search, async () => {
      const { root } = mount();
      assert.equal(byClass(root, 'shared-note').hidden, true, search);
    });
  }
});

test('the share button says why it is unavailable, or what its link holds', () => withPage('', async () => {
  const { root, ui, button } = mount();
  const hint = byClass(root, 'share-hint');
  const share = button('Copy share link');
  assert.equal(share.getAttribute('aria-describedby'), hint.id);
  const [baseline, candidate] = urlInputs(root);
  const type = (input, value) => { input.value = value; input.dispatchEvent({ type: 'input', target: input }); };

  assert.equal(share.disabled, true);
  assert.equal(hint.textContent, 'Enter a run URL to make a share link.');
  type(candidate, runUrl(5));
  assert.equal(share.disabled, false);
  assert.equal(hint.textContent, 'The link holds only the run URL. Opening it fills in this form and requests nothing until Analyze history is chosen.');

  button('Compare two runs').click();
  assert.equal(hint.textContent, 'Enter both run URLs to make a share link.');
  type(baseline, runUrl(4));
  assert.match(hint.textContent, /^The link holds only the run URLs\. .* until Compare runs is chosen\.$/);

  button('Previous successful run').click();
  assert.equal(share.disabled, true);
  assert.equal(hint.textContent, 'A share link is ready once the result shows. It names both runs.');

  // A live result, then a field that no longer matches it.
  button('Compare two runs').click();
  const { baseline: before, candidate: after } = createDemo();
  for (const [run, id] of [[before, 4], [after, 5]]) Object.assign(run, { repository: 'o/r', runId: id, url: runUrl(id) });
  ui.setResult(compareRuns(before, after));
  assert.equal(share.disabled, false);
  type(candidate, runUrl(6));
  assert.equal(share.disabled, true);
  assert.equal(hint.textContent, 'The run URLs in the form differ from the result on screen. Compare them before sharing.');

  button('Compare with history').click();
  const history = createHistoryDemo();
  for (const [run, id] of [[history.candidate, 9], ...history.baselines.map((run, index) => [run, index + 1])]) Object.assign(run, { repository: 'o/r', runId: id, url: runUrl(id) });
  ui.setHistoryResult(analyzeHistory(history.candidate, history.baselines, { branch: 'main' }));
  assert.equal(hint.textContent, 'The run URL in the form differs from the result on screen. Analyze it before sharing.');
  type(candidate, runUrl(9));
  assert.equal(share.disabled, false);

  type(baseline, ''); type(candidate, '');
  button('Failed run').click();
  const failed = createFailureDemo();
  ui.setResult(compareRuns(failed.baseline, failed.candidate));
  assert.equal(hint.textContent, 'The link opens this offline example, which makes no API request.');
}));

test('a copy that worked is not shown as an error', () => withPage('', async () => {
  const { root, button, status } = mount();
  const [, candidate] = urlInputs(root);
  candidate.value = runUrl(5);
  candidate.dispatchEvent({ type: 'input', target: candidate });
  await button('Copy share link').click()[0];
  assert.match(status.textContent, /^Share link (copied to clipboard\.|ready: )/);
  assert.equal(status.getAttribute('data-tone'), 'ok');
  await withPage('?candidate=not-a-run', async () => {
    const { status: refused } = mount();
    assert.equal(refused.textContent, 'Ignored invalid or unsupported share link parameters.');
    assert.equal(refused.getAttribute('data-tone'), 'error');
  });
}));

test('with a clipboard, both copies report success in the plain tone', () => withPage('', async () => {
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const copied = [];
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async (text) => { copied.push(text); } } } });
  try {
    const { root, ui, button, status } = mount('', { onCopyMarkdown: () => '## RunDiff' });
    const [, candidate] = urlInputs(root);
    candidate.value = runUrl(5);
    candidate.dispatchEvent({ type: 'input', target: candidate });
    await button('Copy share link').click()[0];
    assert.equal(status.textContent, 'Share link copied to clipboard.');
    assert.equal(status.getAttribute('data-tone'), 'ok');
    const demo = createHistoryDemo();
    ui.setHistoryResult(analyzeHistory(demo.candidate, demo.baselines, { branch: 'main' }));
    await button('Copy Markdown summary').click()[0];
    assert.equal(status.textContent, 'Markdown summary copied to clipboard.');
    assert.equal(status.getAttribute('data-tone'), 'ok');
    assert.equal(copied.length, 2);
  } finally {
    Object.defineProperty(globalThis, 'navigator', saved);
  }
}));
