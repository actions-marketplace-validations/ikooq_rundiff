import test from 'node:test';
import assert from 'node:assert/strict';
import { THEME_KEY, mountThemeSwitch, normalizeTheme, resolveTheme } from '../../src/ui/theme.js';

function element(tag) {
  const attributes = new Map();
  const listeners = new Map();
  const node = {
    tagName: tag.toUpperCase(), id: '', value: '', textContent: '', children: [],
    setAttribute: (name, value) => attributes.set(name, String(value)),
    getAttribute: (name) => attributes.get(name) ?? null,
    append: (...items) => items.forEach((item) => node.children.push(item)),
    addEventListener: (name, callback) => listeners.set(name, [...(listeners.get(name) ?? []), callback]),
    fire: (name) => (listeners.get(name) ?? []).forEach((callback) => callback({ type: name })),
  };
  Object.defineProperty(node, 'className', { set() {}, get() { return ''; } });
  return node;
}

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return { values, getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), removeItem: (key) => values.delete(key) };
}

test('only dark and light are accepted; anything else means the system theme', () => {
  assert.equal(normalizeTheme('dark'), 'dark');
  assert.equal(normalizeTheme('light'), 'light');
  for (const value of [null, '', 'DARK', 'system', '<b>', 1]) assert.equal(normalizeTheme(value), 'system');
  assert.equal(resolveTheme('system', true), 'dark');
  assert.equal(resolveTheme('bogus', false), 'light');
  assert.equal(resolveTheme('light', true), 'light');
});

test('the switch follows the system until a theme is chosen, and stores only the choice', () => {
  const oldDocument = globalThis.document;
  globalThis.document = { createElement: element };
  try {
    const root = element('html');
    const meta = element('meta');
    const media = { matches: true, listeners: [], addEventListener(type, callback) { this.listeners.push(callback); } };
    const storage = memoryStorage();
    const nav = element('nav');
    const { select } = mountThemeSwitch(nav, { storage, media, root, meta });
    assert.equal(select.value, 'system');
    assert.equal(root.getAttribute('data-theme'), 'dark');
    assert.equal(meta.getAttribute('content'), '#0b111c');
    media.matches = false;
    media.listeners.forEach((callback) => callback());
    assert.equal(root.getAttribute('data-theme'), 'light');

    select.value = 'dark';
    select.fire('change');
    assert.equal(root.getAttribute('data-theme'), 'dark');
    assert.deepEqual([...storage.values], [[THEME_KEY, 'dark']]);
    media.matches = false;
    media.listeners.forEach((callback) => callback());
    assert.equal(root.getAttribute('data-theme'), 'dark', 'a chosen theme ignores system changes');

    select.value = 'system';
    select.fire('change');
    assert.equal(storage.values.size, 0);
    assert.equal(root.getAttribute('data-theme'), 'light');
  } finally {
    globalThis.document = oldDocument;
  }
});

test('a stored value that is not a theme is ignored, and refused storage still switches', () => {
  const oldDocument = globalThis.document;
  globalThis.document = { createElement: element };
  try {
    const root = element('html');
    const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() {} };
    const { select } = mountThemeSwitch(element('nav'), { storage: broken, media: { matches: false }, root, meta: null });
    assert.equal(select.value, 'system');
    select.value = 'dark';
    select.fire('change');
    assert.equal(root.getAttribute('data-theme'), 'dark');
    const odd = mountThemeSwitch(element('nav'), { storage: memoryStorage({ [THEME_KEY]: 'javascript:alert(1)' }), media: null, root, meta: null });
    assert.equal(odd.select.value, 'system');
    assert.equal(root.getAttribute('data-theme'), 'light');
  } finally {
    globalThis.document = oldDocument;
  }
});
