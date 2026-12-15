import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// WCAG 2.2 relative luminance and contrast ratio.
function luminance(hex) {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? [...value].map((c) => c + c).join('') : value;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

function tokens(css, selector) {
  const start = css.indexOf(`${selector} {`);
  assert.ok(start >= 0, `${selector} block`);
  const block = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,6})\b/g)].map((m) => [m[1], m[2]]));
}

// [foreground, background] pairs as the stylesheet uses them.
const TEXT = [
  ['ink', 'paper'], ['ink', 'surface'], ['ink', 'surface-2'], ['ink', 'input-bg'],
  ['muted', 'paper'], ['muted', 'surface'], ['muted', 'surface-2'], ['muted', 'neutral-bg'],
  ['link', 'paper'], ['link', 'surface'], ['candidate', 'surface'],
  ['primary-ink', 'primary-bg'], ['primary-ink', 'primary-hover'],
  ['night-text', 'midnight'], ['night-text', 'night-panel'], ['night-muted', 'midnight'], ['night-muted', 'night-panel'],
  ['violet', 'midnight'], ['violet', 'night-panel'], ['mint', 'midnight'], ['mint', 'night-panel'], ['midnight', 'mint'],
  ['error-text', 'error-bg'], ['error-text', 'surface'], ['info-text', 'info-bg'],
  ['slower', 'slower-bg'], ['slower', 'surface'], ['faster', 'faster-bg'], ['faster', 'surface'],
  ['added-text', 'added-bg'], ['removed-text', 'removed-bg'],
  ['warning-text', 'warning-bg'], ['warning-text', 'warning-panel-bg'],
  ['progress-text', 'progress-bg'], ['neutral-text', 'neutral-bg'],
  ['ink', 'outcome-bg'], ['ink', 'slower-bg'], ['ink', 'faster-bg'], ['ink', 'error-bg'], ['ink', 'warning-panel-bg'], ['ink', 'history-warn-bg'],
];
// Bars, dots, borders that identify a control, and the focus ring: 3:1 (WCAG 1.4.11).
const GRAPHIC = [
  ['candidate', 'track'], ['baseline', 'track'], ['candidate', 'surface'], ['baseline', 'surface'], ['ink', 'surface'],
  ['rule-strong', 'input-bg'], ['rule-strong', 'surface'], ['focus', 'paper'], ['focus', 'surface'], ['amber', 'midnight'],
  ['failure', 'surface'], ['error-rule', 'error-bg'], ['slower', 'history-warn-bg'],
  ['amber', 'night-panel'],
];

test('text and graphics meet WCAG contrast in the light and the dark theme', async () => {
  const css = (await readFile(new URL('../../styles/app.css', import.meta.url), 'utf8')).replaceAll('\r\n', '\n');
  const light = tokens(css, ':root');
  const dark = { ...light, ...tokens(css, ':root[data-theme=dark]') };
  const failures = [];
  for (const [name, theme] of [['light', light], ['dark', dark]]) {
    for (const [pairs, minimum] of [[TEXT, 4.5], [GRAPHIC, 3]]) {
      for (const [fg, bg] of pairs) {
        assert.ok(theme[fg] && theme[bg], `${name}: --${fg} and --${bg} are defined`);
        const ratio = contrast(theme[fg], theme[bg]);
        if (ratio < minimum) failures.push(`${name}: --${fg} on --${bg} is ${ratio.toFixed(2)}, needs ${minimum}`);
      }
    }
  }
  assert.deepEqual(failures, []);
});

test('controls on the dark bands get the amber focus ring, the same set as everywhere else', async () => {
  // --focus is a dark violet in the light theme: on the midnight replay and masthead it fell to 2.6:1.
  const css = (await readFile(new URL('../../styles/app.css', import.meta.url), 'utf8')).replaceAll('\r\n', '\n');
  const elements = (selector) => selector.match(/:is\(([a-z,]+)\):focus-visible/)[1].split(',').sort();
  const global = css.match(/^:is\([a-z,]+\):focus-visible \{/m);
  const bands = css.match(/^:is\(\.mast,\.replay\) :is\([a-z,]+\):focus-visible \{\n  outline-color:var\(--amber\)/m);
  assert.ok(global && bands, 'both focus rules exist');
  assert.deepEqual(elements(bands[0]), elements(global[0]));
});
