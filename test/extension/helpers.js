// Shared helpers for the extension tests. Not a test file itself.
import { element } from '../ui/fake-dom.js';
import { createDemo, createFailureDemo, createHistoryDemo } from '../../src/samples/demo.js';

/** A demo snapshot moved to a public-looking repository, so links are kept. */
export function relocate(snapshot, repository = 'octo/demo') {
  const copy = structuredClone(snapshot);
  copy.repository = repository;
  copy.url = `https://github.com/${repository}/actions/runs/${copy.runId}/attempts/${copy.attempt}`;
  copy.context = { workflowId: 7, branch: 'main', event: 'push', headRepository: repository };
  return copy;
}

export function pairDemo() {
  const { baseline, candidate } = createDemo();
  return { baseline: relocate(baseline), candidate: relocate(candidate) };
}

export function failureDemo() {
  const { baseline, candidate } = createFailureDemo();
  return { baseline: relocate(baseline), candidate: relocate(candidate) };
}

export function historyDemo() {
  const demo = createHistoryDemo();
  return { ...demo, candidate: relocate(demo.candidate), baselines: demo.baselines.map(run => relocate(run)) };
}

/** A document with the few DOM methods the extension's views use. */
export function fakeDocument() {
  const make = tag => {
    const node = element(tag);
    node.remove = () => {
      const parent = node.parentNode;
      if (parent) parent.children = parent.children.filter(child => child !== node);
      node.parentNode = null;
    };
    const append = node.append;
    node.append = (...items) => append(...items.map(item => (typeof item === 'string' ? { nodeType: 3, textContent: item } : item)));
    node.focus = () => {};
    return node;
  };
  return { createElement: make, createElementNS: (namespace, tag) => make(tag), createTextNode: text => ({ nodeType: 3, textContent: text }) };
}

/** All text below a fake node, in document order. */
export function textOf(node) {
  if (!node) return '';
  if (node.nodeType === 3) return node.textContent;
  return [node.textContent ?? '', ...(node.children ?? []).map(textOf)].filter(Boolean).join(' ');
}

/** Every node below `root` (inclusive) that passes `test`. */
export function findAll(root, test, found = []) {
  if (!root || root.nodeType !== 1) return found;
  if (test(root)) found.push(root);
  for (const child of root.children ?? []) findAll(child, test, found);
  return found;
}

export const byText = (root, tag, text) => findAll(root, node => node.tagName === tag.toUpperCase() && textOf(node).trim() === text)[0] ?? null;

/** A storage area like chrome.storage.session or .local. */
export function fakeStorage(initial = {}) {
  const data = structuredClone(initial);
  return {
    data,
    async get(key) { return Object.hasOwn(data, key) ? { [key]: structuredClone(data[key]) } : {}; },
    async set(values) { Object.assign(data, structuredClone(values)); },
    async remove(key) { delete data[key]; },
  };
}
