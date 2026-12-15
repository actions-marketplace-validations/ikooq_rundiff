import test from 'node:test';
import assert from 'node:assert/strict';
import { mountApp } from '../../src/ui/app.js';
import { createDemo } from '../../src/samples/demo.js';
import { compareRuns } from '../../src/core/compare.js';
import { MIN_WINDOW_MS, placeIn, positionIn, usableZoom, viewWindow, zoomLevels } from '../../src/ui/zoom.js';
import { PLAY_SECONDS, advance, createPlayer } from '../../src/ui/player.js';

test('zoom levels keep at least ten seconds in view', () => {
  assert.deepEqual(zoomLevels(480_000), [1, 2, 4, 8, 16]);
  assert.deepEqual(zoomLevels(30_000), [1, 2]);
  assert.deepEqual(zoomLevels(MIN_WINDOW_MS), [1]);
  assert.deepEqual(zoomLevels(0), [1]);
  assert.equal(usableZoom(30_000, 16), 2, 'a level the run cannot use falls back to the closest one');
  assert.equal(usableZoom(480_000, 3), 2);
  assert.equal(usableZoom(480_000, Number.NaN), 1);
});

test('the window keeps still while the moment is inside it, and re-centres when it leaves', () => {
  assert.deepEqual(viewWindow(480_000, 1, 300_000, 999), { startMs: 0, endMs: 480_000, spanMs: 480_000 });
  // 4x of eight minutes is two minutes, centred on the moment.
  assert.deepEqual(viewWindow(480_000, 4, 248_000, Number.NaN), { startMs: 188_000, endMs: 308_000, spanMs: 120_000 });
  assert.equal(viewWindow(480_000, 4, 300_000, 188_000).startMs, 188_000, 'still inside: no movement');
  assert.equal(viewWindow(480_000, 4, 320_000, 188_000).startMs, 260_000, 'left it: centred again');
  assert.equal(viewWindow(480_000, 4, 10_000, 188_000).startMs, 0, 'never before zero');
  assert.equal(viewWindow(480_000, 4, 479_000, 0).startMs, 360_000, 'never past the end');
  assert.deepEqual(viewWindow(0, 4, 0, 0), { startMs: 0, endMs: 0, spanMs: 0 });
});

test('bars are placed in the window, cut at its edges, or left out', () => {
  const view = { startMs: 100_000, endMs: 200_000, spanMs: 100_000 };
  assert.deepEqual(placeIn(view, 120_000, 150_000), { left: 20, width: 30, continuesBefore: false, continuesAfter: false });
  assert.deepEqual(placeIn(view, 0, 480_000), { left: 0, width: 100, continuesBefore: true, continuesAfter: true });
  assert.deepEqual(placeIn(view, 50_000, 110_000), { left: 0, width: 10, continuesBefore: true, continuesAfter: false });
  assert.equal(placeIn(view, 0, 100_000), null, 'ends exactly where the window starts');
  assert.equal(placeIn(view, 200_000, 300_000), null, 'starts exactly where it ends');
  assert.equal(placeIn(view, 0, 29_000), null);
  assert.deepEqual(placeIn(view, 150_000, 150_000), { left: 50, width: 0, continuesBefore: false, continuesAfter: false }, 'an instant is shown where it happened');
  assert.equal(placeIn(view, 300_000, 300_000), null);
  assert.equal(placeIn(view, 150_000, 120_000), null, 'an interval that ends before it starts');
  assert.equal(positionIn(view, 150_000), 50);
  assert.equal(positionIn(view, 99_000), null);
  // Both runs took no time: the zero window still shows its instants and the line at 0:00.
  const zero = viewWindow(0, 4, 0, 0);
  assert.deepEqual(placeIn(zero, 0, 0), { left: 0, width: 0, continuesBefore: false, continuesAfter: false });
  assert.equal(positionIn(zero, 0), 0);
  // At 1x the placement is the plain share of the whole run, as before zoom existed.
  const whole = viewWindow(480_000, 1, 0);
  assert.deepEqual(placeIn(whole, 0, 248_000), { left: 0, width: (248_000 / 480_000) * 100, continuesBefore: false, continuesAfter: false });
});

test('playback crosses the visible part of the ruler in the same wall time', () => {
  assert.equal(advance(0, 480_000, PLAY_SECONDS * 1000, 1, 120_000), 120_000);
  assert.equal(advance(0, 480_000, PLAY_SECONDS * 1000, 1), 480_000, 'unzoomed: the whole run');
  assert.equal(advance(0, 480_000, 1000, 1, 0), 24_000, 'a missing span means the whole run');
  assert.equal(advance(0, 480_000, 1000, 1, 999_999), 24_000, 'a span longer than the run means the whole run');
  let now = 0;
  const queued = [];
  const ticks = [];
  const player = createPlayer({
    onTick: (ms) => ticks.push(ms),
    clock: () => now,
    frame: (fn) => { queued.push(fn); return fn; },
    cancelFrame: () => {},
  });
  player.play(0, 480_000, 1, 120_000);
  now += 1000; queued.shift()();
  assert.equal(ticks.at(-1), 6_000);
  player.setSpan(480_000);
  now += 1000; queued.shift()();
  assert.equal(ticks.at(-1), 30_000, 'zooming out while playing speeds the moment up to match');
  player.pause({ quiet: true });
});

// A small DOM: enough for the replay to render, be found by class, and receive events.
function element(tag) {
  const attributes = new Map();
  const classes = new Set();
  const listeners = new Map();
  const node = {
    nodeType: 1, tagName: tag.toUpperCase(), id: '', type: '', value: '', textContent: '',
    disabled: false, hidden: false, children: [], parentNode: null, style: {},
    classList: {
      add: (...names) => names.forEach((name) => classes.add(name)),
      remove: (...names) => names.forEach((name) => classes.delete(name)),
      contains: (name) => classes.has(name),
      toggle: (name, force) => { const on = force ?? !classes.has(name); if (on) classes.add(name); else classes.delete(name); return on; },
    },
    set className(value) { classes.clear(); value.split(/\s+/).filter(Boolean).forEach((name) => classes.add(name)); },
    get className() { return [...classes].join(' '); },
    setAttribute: (name, value) => attributes.set(name, String(value)),
    getAttribute: (name) => attributes.get(name) ?? null,
    hasAttribute: (name) => attributes.has(name),
    removeAttribute: (name) => attributes.delete(name),
    append: (...items) => items.forEach((item) => { if (item && typeof item === 'object') { item.parentNode = node; node.children.push(item); } }),
    replaceChildren: (...items) => { node.children = []; node.append(...items); },
    addEventListener: (name, callback) => {
      if (!listeners.has(name)) listeners.set(name, []);
      listeners.get(name).push(callback);
    },
    dispatchEvent: (event) => {
      for (let at = node; at; at = at.parentNode) (at.listeners?.get(event.type) ?? []).forEach((callback) => callback(event));
    },
    listeners,
    click: () => node.dispatchEvent({ type: 'click', target: node, preventDefault() {} }),
    matches: (selector) => matches(node, selector),
    closest: (selector) => { for (let at = node; at; at = at.parentNode) if (at.matches?.(selector)) return at; return null; },
    querySelectorAll: (selector) => all(node, (item) => item !== node && matches(item, selector)),
    querySelector: (selector) => node.querySelectorAll(selector)[0] ?? null,
    focus: () => {},
  };
  return node;
}

function matches(node, selector) {
  const simple = /^([a-z0-9]+)?((?:\.[\w-]+)*)$/i.exec(selector.trim());
  if (!simple || (!simple[1] && !simple[2])) return false;
  if (simple[1] && node.tagName !== simple[1].toUpperCase()) return false;
  return simple[2].split('.').filter(Boolean).every((name) => node.classList.contains(name));
}

function all(root, predicate, output = []) {
  for (const child of root.children ?? []) {
    if (predicate(child)) output.push(child);
    all(child, predicate, output);
  }
  return output;
}

function withDocument(run) {
  const oldDocument = globalThis.document;
  globalThis.document = { createElement: element, createTextNode: (text) => ({ nodeType: 3, textContent: text }) };
  try { run(); } finally { globalThis.document = oldDocument; }
}

test('choosing a zoom shows part of the ruler around the moment, and a new result shows all of it', () => {
  withDocument(() => {
    const root = element('main');
    const ui = mountApp(root, {});
    const demo = createDemo();
    ui.setResult(compareRuns(demo.baseline, demo.candidate));
    const one = (selector) => root.querySelector(selector);
    const zoom = one('.replay-zoom');
    const caption = one('.replay-window');
    const marks = () => root.querySelectorAll('.replay-axis-mark').map((mark) => mark.textContent);
    const bar = (side, name) => root.querySelectorAll('.replay-row')
      .find((row) => row.classList.contains(`replay-${side}`) && row.children[0].textContent === `${side === 'baseline' ? 'Baseline' : 'Candidate'} · ${name}`)
      .querySelector('.replay-segment');
    const change = (target) => target.dispatchEvent({ type: 'change', target });

    assert.deepEqual(zoom.children.map((option) => option.textContent), ['Whole run', '2×', '4×', '8×', '16×']);
    assert.equal(zoom.value, '1');
    assert.equal(zoom.getAttribute('aria-describedby'), caption.id);
    assert.equal(caption.textContent, 'Showing the whole run.');
    assert.deepEqual(marks(), ['0:00', '4:00', '8:00']);
    assert.equal(bar('candidate', 'test (ubuntu, Node 22)').style.left, '0%');
    assert.equal(bar('candidate', 'test (ubuntu, Node 22)').style.width, '100%');

    // The example opens at the baseline finish, 4:08; 4x shows two minutes around it.
    zoom.value = '4';
    change(zoom);
    assert.equal(caption.textContent, 'Showing 3:08–5:08 of 8:00. A bar that fades at an edge continues past it.');
    assert.deepEqual(marks(), ['3:08', '4:08', '5:08']);
    const longTest = bar('candidate', 'test (ubuntu, Node 22)');
    assert.equal(longTest.hidden, false);
    assert.deepEqual([longTest.style.left, longTest.style.width], ['0%', '100%']);
    assert.ok(longTest.classList.contains('continues-before') && longTest.classList.contains('continues-after'));
    assert.equal(bar('candidate', 'lint').hidden, true, 'a job that ended at 0:29 is outside 3:08–5:08');
    const outside = (side, name) => bar(side, name).parentNode.querySelector('.replay-outside');
    assert.equal(outside('candidate', 'lint').hidden, false);
    assert.equal(outside('candidate', 'lint').textContent, 'Ended at 0:29');
    assert.equal(outside('candidate', 'test (ubuntu, Node 22)').hidden, true);
    assert.ok(root.querySelectorAll('.replay-playhead').every((line) => line.style.left === '50%'));

    // Moving the moment out of view brings the window along.
    const slider = one('.replay-slider');
    slider.value = '0';
    slider.dispatchEvent({ type: 'input', target: slider });
    assert.equal(caption.textContent, 'Showing 0:00–2:00 of 8:00. A bar that fades at an edge continues past it.');
    assert.equal(bar('candidate', 'lint').hidden, false);
    assert.equal(outside('candidate', 'lint').hidden, true);
    assert.equal(bar('candidate', 'lint').classList.contains('continues-before'), false);

    // At the end of the run, a job that starts later than the window is named too.
    slider.value = '4800';
    slider.dispatchEvent({ type: 'input', target: slider });
    assert.equal(caption.textContent, 'Showing 6:00–8:00 of 8:00. A bar that fades at an edge continues past it.');
    assert.equal(outside('baseline', 'test (ubuntu, Node 22)').textContent, 'Ended at 4:08');

    zoom.value = '1';
    change(zoom);
    assert.equal(caption.textContent, 'Showing the whole run.');
    assert.ok(root.querySelectorAll('.replay-outside').every((label) => label.hidden));
    assert.equal(bar('candidate', 'lint').classList.contains('continues-after'), false);

    zoom.value = '16';
    change(zoom);
    ui.setResult(compareRuns(demo.baseline, demo.candidate));
    assert.equal(one('.replay-zoom').value, '1', 'a new result starts with the whole run');
    assert.equal(one('.replay-window').textContent, 'Showing the whole run.');
    ui.destroy();
  });
});

test('runs that took no time keep their instants on the ruler, with zoom disabled', () => {
  withDocument(() => {
    const root = element('main');
    const ui = mountApp(root, {});
    const demo = createDemo();
    for (const run of [demo.baseline, demo.candidate]) {
      run.completedAt = run.startedAt;
      for (const job of run.jobs) { job.startedAt = run.startedAt; job.completedAt = run.startedAt; job.steps = []; }
    }
    ui.setResult(compareRuns(demo.baseline, demo.candidate));
    const segments = root.querySelectorAll('.replay-segment');
    assert.ok(segments.length > 0);
    assert.ok(segments.every((segment) => !segment.hidden && segment.style.left === '0%' && segment.style.width === '3px'));
    assert.ok(root.querySelectorAll('.replay-outside').every((label) => label.hidden));
    assert.ok(root.querySelectorAll('.replay-playhead').every((line) => !line.hidden && line.style.left === '0%'));
    assert.equal(root.querySelector('.replay-zoom').disabled, true);
    ui.destroy();
  });
});

test('a run too short to zoom offers only the whole run', () => {
  withDocument(() => {
    const root = element('main');
    const ui = mountApp(root, {});
    const demo = createDemo();
    const shrink = (run) => {
      const start = Date.parse(run.startedAt);
      const squeeze = (iso) => iso && new Date(start + (Date.parse(iso) - start) / 48).toISOString();
      run.completedAt = squeeze(run.completedAt);
      for (const job of run.jobs) {
        job.startedAt = squeeze(job.startedAt);
        job.completedAt = squeeze(job.completedAt);
        for (const step of job.steps ?? []) { step.startedAt = squeeze(step.startedAt); step.completedAt = squeeze(step.completedAt); }
      }
    };
    shrink(demo.baseline);
    shrink(demo.candidate);
    ui.setResult(compareRuns(demo.baseline, demo.candidate));
    const zoom = root.querySelector('.replay-zoom');
    assert.deepEqual(zoom.children.map((option) => option.textContent), ['Whole run']);
    assert.equal(zoom.disabled, true);
    ui.destroy();
  });
});
