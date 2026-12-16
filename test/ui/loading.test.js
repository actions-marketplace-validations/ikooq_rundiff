import test from 'node:test';
import assert from 'node:assert/strict';
import { mountApp } from '../../src/ui/app.js';

function createMockElement(tagName) {
  const attrs = new Map();
  const listeners = new Map();
  const classSet = new Set();
  const el = {
    tagName: tagName.toUpperCase(),
    id: '',
    type: '',
    value: '',
    textContent: '',
    hidden: false,
    disabled: false,
    files: [],
    children: [],
    classList: {
      add: (...names) => names.forEach((n) => classSet.add(n)),
      remove: (...names) => names.forEach((n) => classSet.delete(n)),
      toggle: (name, force) => {
        if (force === undefined) {
          if (classSet.has(name)) classSet.delete(name);
          else classSet.add(name);
        } else if (force) classSet.add(name);
        else classSet.delete(name);
      },
      contains: (name) => classSet.has(name),
    },
    set className(val) {
      classSet.clear();
      String(val).split(/\s+/).filter(Boolean).forEach((n) => classSet.add(n));
    },
    get className() {
      return [...classSet].join(' ');
    },
    setAttribute: (k, v) => attrs.set(k, String(v)),
    getAttribute: (k) => attrs.get(k) ?? null,
    removeAttribute: (k) => attrs.delete(k),
    append: (...nodes) => {
      for (const n of nodes) {
        if (n && typeof n === 'object') el.children.push(n);
      }
    },
    replaceChildren: (...nodes) => {
      el.children = [];
      el.append(...nodes);
    },
    addEventListener: (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatchEvent: (event) => {
      for (const fn of listeners.get(event.type) ?? []) {
        fn(event);
      }
    },
    click: () => {
      el.dispatchEvent({ type: 'click', target: el, preventDefault() {} });
    },
    querySelector: () => null,
    focus: () => {},
  };
  return el;
}

function findAll(root, predicate, out = []) {
  if (!root || typeof root !== 'object') return out;
  if (predicate(root)) out.push(root);
  for (const child of root.children ?? []) {
    findAll(child, predicate, out);
  }
  return out;
}

test('loading shows its stage, can be cancelled, and the last request can be retried', () => {
  const prevDocument = globalThis.document;
  globalThis.document = {
    createElement: (tag) => createMockElement(tag),
    createTextNode: (text) => ({ nodeType: 3, textContent: text }),
  };
  try {
    const root = createMockElement('main');
    const calls = [];
    const ui = mountApp(root, {
      onCompareHistory: (payload) => calls.push(['history', payload.candidateUrl]),
      onHistoryDemo: () => calls.push(['demo']),
      onCancel: () => calls.push(['cancel']),
    });
    const buttons = findAll(root, (n) => n.tagName === 'BUTTON');
    const byText = (text) => buttons.find((b) => b.textContent === text);
    const cancel = byText('Cancel');
    const retry = byText('Retry');
    const offline = byText('Try the offline example');
    const status = findAll(root, (n) => n.className === 'loading')[0];
    const form = findAll(root, (n) => n.tagName === 'FORM')[0];
    const [, candidateInput] = findAll(root, (n) => n.tagName === 'INPUT' && n.type === 'url');
    const submit = buttons.find((b) => b.type === 'submit');

    // Nothing to cancel or retry before a request.
    assert.equal(cancel.hidden, true);
    assert.equal(retry.hidden, true);

    const url = 'https://github.com/owner/repo/actions/runs/100';
    candidateInput.value = url;
    form.dispatchEvent({ type: 'submit', submitter: submit, preventDefault() {} });
    assert.deepEqual(calls, [['history', url]]);

    ui.setLoading(true);
    assert.equal(cancel.hidden, false);
    assert.match(status.textContent, /^Comparing runs\./);
    ui.setProgress('Loading earlier runs: 2 of 5 done.');
    assert.match(status.textContent, /^Loading earlier runs: 2 of 5 done\. /);
    assert.doesNotMatch(status.textContent, /%/);
    cancel.click();
    assert.deepEqual(calls.at(-1), ['cancel']);

    ui.setLoading(false);
    ui.setNotice('Cancelled. Nothing more is requested from GitHub.');
    assert.equal(status.textContent, 'Cancelled. Nothing more is requested from GitHub.');
    assert.equal(cancel.hidden, true);
    assert.equal(retry.hidden, false);
    // Progress after loading stopped is ignored.
    ui.setProgress('Loading earlier runs: 3 of 5 done.');
    assert.equal(status.textContent, 'Cancelled. Nothing more is requested from GitHub.');

    retry.click();
    assert.deepEqual(calls.at(-1), ['history', url]);
    ui.setLoading(true);
    assert.doesNotMatch(status.textContent, /Cancelled/);
    ui.setLoading(false);
    ui.setError('GitHub did not answer in time.');
    assert.equal(offline.className, 'secondary');
    // After a rate limit, retrying soon fails the same way: the offline example becomes the main action.
    ui.setError('GitHub API rate limit reached.', { kind: 'rate-limit' });
    assert.equal(offline.className, 'primary');
    assert.equal(retry.hidden, false);
    ui.setError(null);
    assert.equal(offline.className, 'secondary');
    ui.setError('GitHub API rate limit reached.', { kind: 'rate-limit' });
    offline.click();
    assert.deepEqual(calls.at(-1), ['demo']);
    // An example is not a request to repeat, and clears an earlier notice.
    assert.equal(retry.hidden, true);

    form.dispatchEvent({ type: 'submit', submitter: submit, preventDefault() {} });
    ui.setLoading(true);
    ui.setLoading(false);
    ui.setNotice('Cancelled. Nothing more is requested from GitHub.');
    byText('Five-run history').click();
    assert.equal(retry.hidden, true);
    assert.equal(status.textContent, '');
  } finally {
    globalThis.document = prevDocument;
  }
});
