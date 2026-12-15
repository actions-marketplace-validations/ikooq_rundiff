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

test('previous-successful-run mode toggles, validates single URL, clears stale result, and resolves pair', () => {
  const prevDocument = globalThis.document;
  globalThis.document = {
    createElement: (tag) => createMockElement(tag),
    createTextNode: (text) => ({ nodeType: 3, textContent: text }),
  };

  try {
    const root = createMockElement('main');
    const calls = [];
    const ui = mountApp(root, {
      onComparePrevious: (payload) => calls.push(payload),
    });

    const buttons = findAll(root, (n) => n.tagName === 'BUTTON');
    const pairBtn = buttons.find((b) => b.textContent === 'Compare two runs');
    const prevBtn = buttons.find((b) => b.textContent === 'Previous successful run');
    const submitBtn = buttons.find((b) => b.type === 'submit');
    const exportBtn = buttons.find((b) => b.textContent === 'Export report');
    const inputs = findAll(root, (n) => n.tagName === 'INPUT' && n.type === 'url');
    const [baselineInput, candidateInput] = inputs;
    const form = findAll(root, (n) => n.tagName === 'FORM')[0];
    const formStatus = findAll(root, (n) => n.getAttribute('role') === 'alert')[0];
    const modeHint = findAll(root, (n) => n.id?.endsWith('-mode-hint'))[0];
    const urlHelp = findAll(root, (n) => n.id?.endsWith('-url-help'))[0];

    assert.equal(pairBtn.getAttribute('aria-pressed'), 'false');
    assert.equal(prevBtn.getAttribute('aria-pressed'), 'false');
    assert.match(urlHelp.textContent, /open Actions, select a workflow run, and copy its URL/);
    assert.ok(candidateInput.getAttribute('aria-describedby').includes(urlHelp.id));
    assert.equal(buttons.find((b) => b.textContent === 'Compare with history').getAttribute('aria-pressed'), 'true');
    assert.match(modeHint.textContent, /Paste one completed run URL/);
    pairBtn.click();
    assert.match(modeHint.textContent, /Paste two run URLs/);
    assert.ok(baselineInput.getAttribute('aria-describedby').includes(modeHint.id));
    assert.ok(candidateInput.getAttribute('aria-describedby').includes(modeHint.id));
    buttons.find((b) => b.textContent === 'Compare with history').click();
    assert.match(modeHint.textContent, /Paste one completed run URL/);
    pairBtn.click();

    // Switch to previous-successful-run mode
    prevBtn.click();
    assert.match(modeHint.textContent, /Paste one run URL to compare with the previous successful run/);
    assert.equal(pairBtn.getAttribute('aria-pressed'), 'false');
    assert.equal(prevBtn.getAttribute('aria-pressed'), 'true');
    assert.equal(submitBtn.textContent, 'Find & compare');

    // Seed a comparison result, then submit invalid empty candidate URL -> must clear stale result
    ui.setResult({
      baseline: { repository: 'o/r', workflowName: 'CI', runId: 1, attempt: 1, status: 'completed', conclusion: 'success', url: 'https://github.com/o/r/actions/runs/1', jobs: [] },
      candidate: { repository: 'o/r', workflowName: 'CI', runId: 2, attempt: 1, status: 'completed', conclusion: 'success', url: 'https://github.com/o/r/actions/runs/2', jobs: [] },
      warnings: [],
      summary: { baselineDurationMs: 1000, candidateDurationMs: 1000, deltaMs: 0, deltaPercent: 0 },
      jobs: [],
    });
    assert.equal(exportBtn.disabled, false);
    assert.equal(pairBtn.getAttribute('aria-pressed'), 'true');

    candidateInput.value = '';
    form.dispatchEvent({ type: 'submit', submitter: submitBtn, preventDefault() {} });
    assert.equal(formStatus.textContent, 'Enter a baseline URL and a candidate URL.');
    assert.equal(exportBtn.disabled, true);
    assert.equal(calls.length, 0);

    prevBtn.click();

    candidateInput.value = 'https://example.com/not-a-run';
    form.dispatchEvent({ type: 'submit', submitter: submitBtn, preventDefault() {} });
    assert.match(formStatus.textContent, /public GitHub Actions run URL/);
    assert.equal(calls.length, 0);

    // Submit valid candidate URL
    const candidateUrl = 'https://github.com/actions/runner/actions/runs/47853886128/attempts/2';
    candidateInput.value = candidateUrl;
    form.dispatchEvent({ type: 'submit', submitter: submitBtn, preventDefault() {} });
    assert.deepEqual(calls, [{ candidateUrl }]);

    // Resolve pair via setResolvedUrls
    const baselineUrl = 'https://github.com/actions/runner/actions/runs/47853886128/attempts/1';
    ui.setResolvedUrls({ baselineUrl, candidateUrl });
    assert.equal(baselineInput.value, baselineUrl);
    assert.equal(candidateInput.value, candidateUrl);
    assert.equal(pairBtn.getAttribute('aria-pressed'), 'true');

    ui.setResult({
      baseline: { repository: 'o/r', workflowName: 'CI', runId: 1, attempt: 1, status: 'completed', conclusion: 'success', url: 'https://github.com/o/r/actions/runs/1', jobs: [] },
      candidate: { repository: 'o/r', workflowName: 'CI', runId: 2, attempt: 1, status: 'completed', conclusion: 'success', url: 'https://github.com/o/r/actions/runs/2', jobs: [] },
      warnings: [],
      summary: { baselineDurationMs: 1000, candidateDurationMs: 1000, deltaMs: 0, deltaPercent: 0 },
      jobs: [],
    });
    assert.equal(exportBtn.disabled, false);
    prevBtn.click();
    assert.equal(exportBtn.disabled, true);

    ui.destroy();
  } finally {
    globalThis.document = prevDocument;
  }
});
