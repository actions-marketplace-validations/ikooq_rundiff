import test from 'node:test';
import assert from 'node:assert/strict';
import { watchNavigation, watchSubtree } from '../../extension/content/navigation.js';
import { detectTheme, findButtonSlot, findPanelSlot } from '../../extension/content/github.js';

function target() {
  const listeners = new Map();
  return {
    listeners,
    addEventListener: (type, fn) => listeners.set(type, [...(listeners.get(type) ?? []), fn]),
    removeEventListener: (type, fn) => listeners.set(type, (listeners.get(type) ?? []).filter(item => item !== fn)),
    fire: type => (listeners.get(type) ?? []).forEach(fn => fn({ type })),
    count: () => [...listeners.values()].reduce((sum, list) => sum + list.length, 0),
  };
}

function fakeWindow() {
  const win = target();
  const frames = [];
  win.requestAnimationFrame = fn => { frames.push(fn); return frames.length; };
  win.cancelAnimationFrame = id => { frames[id - 1] = null; };
  win.flush = () => { const list = frames.splice(0); list.forEach(fn => fn?.()); };
  win.navigation = target();
  return win;
}

test('GitHub page changes are coalesced into one callback per frame', () => {
  const win = fakeWindow();
  const doc = target();
  let calls = 0;
  const watcher = watchNavigation({ win, doc, onChange: () => calls++ });
  doc.fire('turbo:load');
  doc.fire('turbo:render');
  win.fire('popstate');
  win.navigation.fire('navigatesuccess');
  win.flush();
  assert.equal(calls, 1);
  doc.fire('turbo:frame-load');
  win.flush();
  assert.equal(calls, 2);
  watcher.stop();
  assert.equal(doc.count() + win.count() + win.navigation.count(), 0, 'every listener removed');
  doc.fire('turbo:load');
  win.flush();
  assert.equal(calls, 2);
});

test('the subtree observer is throttled to one callback per frame and disconnects', () => {
  const win = fakeWindow();
  let observer;
  win.MutationObserver = class { constructor(fn) { this.fn = fn; observer = this; } observe(node, options) { this.options = options; } disconnect() { this.off = true; } };
  const stats = { mutationBatches: 0 };
  let calls = 0;
  const watch = watchSubtree({ win, target: {}, onChange: () => calls++, stats });
  observer.fn([]); observer.fn([]); observer.fn([]);
  win.flush();
  assert.equal(calls, 1);
  assert.equal(stats.mutationBatches, 3);
  assert.deepEqual(observer.options, { childList: true, subtree: true });
  watch.stop();
  assert.equal(observer.off, true);
  assert.deepEqual(watchSubtree({ win, target: null, onChange() {} }).stop(), undefined);
});

test('slots are found from GitHub markup, and missing markup gives no slot', () => {
  const actions = { parentElement: { id: 'bar' } };
  const summary = { parentElement: { id: 'column' } };
  const doc = { querySelector: selector => (selector.includes('PageHeader-actions') ? actions : selector.includes('Workflow run summary') ? summary : null) };
  assert.deepEqual(findButtonSlot(doc), { parent: actions.parentElement, before: actions });
  assert.deepEqual(findPanelSlot(doc), { parent: summary.parentElement, before: summary });
  const empty = { querySelector: () => null };
  assert.equal(findButtonSlot(empty), null);
  assert.equal(findPanelSlot(empty), null);
});

test('the theme follows the background GitHub paints', () => {
  const doc = { documentElement: {}, body: {} };
  const win = color => ({ getComputedStyle: () => ({ getPropertyValue: () => color, backgroundColor: 'rgb(255, 255, 255)' }), matchMedia: () => ({ matches: false }) });
  assert.equal(detectTheme(doc, win('#0d1117')), 'dark');
  assert.equal(detectTheme(doc, win('#ffffff')), 'light');
  assert.equal(detectTheme(doc, win('#22272e')), 'dark', 'dark dimmed');
  assert.equal(detectTheme(doc, win('')), 'light', 'falls back to the painted body');
});
