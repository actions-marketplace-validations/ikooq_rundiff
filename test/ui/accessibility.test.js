import test from 'node:test';
import assert from 'node:assert/strict';
import { mountApp } from '../../src/ui/app.js';
import { compareRuns } from '../../src/core/compare.js';
import { analyzeHistory } from '../../src/core/history.js';
import { createDemo, createFailureDemo, createHistoryDemo } from '../../src/samples/demo.js';
import { element, withDocument } from './fake-dom.js';

const walk = (node, visit) => { visit(node); for (const child of node.children ?? []) walk(child, visit); };
const textOf = (node) => { let text = node.textContent ?? ''; walk(node, (n) => { if (n !== node) text += ` ${n.textContent ?? ''}`; }); return text.trim(); };

// Structural rules a screen reader depends on, checked on every state the page can show.
function problems(root) {
  const found = [];
  const ids = new Map();
  walk(root, (node) => { if (node.id) ids.set(node.id, (ids.get(node.id) ?? 0) + 1); });
  for (const [id, count] of ids) if (count > 1) found.push(`duplicate id ${id}`);
  walk(root, (node) => {
    if (!node.tagName) return;
    const tag = node.tagName.toLowerCase();
    const attr = (name) => node.getAttribute?.(name) ?? null;
    // An aria-label on an element without a role is ignored by screen readers.
    if (['div', 'span', 'p'].includes(tag) && attr('aria-label') && !attr('role')) found.push(`aria-label on a plain ${tag}: ${attr('aria-label')}`);
    for (const name of ['aria-labelledby', 'aria-describedby', 'aria-controls', 'for']) {
      for (const ref of (attr(name) ?? '').split(/\s+/).filter(Boolean)) if (!ids.has(ref)) found.push(`${name} points at missing ${ref}`);
    }
    const labelled = attr('aria-label') || attr('aria-labelledby') || attr('title') ||
      (node.id && [...ids.keys()].includes(node.id) && labelFor(root, node.id));
    if (['button', 'summary'].includes(tag) && !labelled && !textOf(node)) found.push(`${tag} without a name`);
    if (['input', 'select', 'textarea'].includes(tag) && node.type !== 'hidden' && !labelled) found.push(`${tag}#${node.id} without a label`);
  });
  return found;
}

function labelFor(root, id) {
  let found = false;
  walk(root, (node) => {
    if (node.tagName === 'LABEL' && node.getAttribute?.('for') === id && textOf(node)) found = true;
  });
  return found;
}

test('every state of the page keeps names, references, and ids a screen reader relies on', () => {
  withDocument(() => {
    const root = element('main');
    const ui = mountApp(root, {});
    const states = {
      start: () => {},
      slower: () => { const demo = createDemo(); ui.setResult(compareRuns(demo.baseline, demo.candidate)); },
      failure: () => { const demo = createFailureDemo(); ui.setResult(compareRuns(demo.baseline, demo.candidate)); },
      history: () => { const demo = createHistoryDemo(); ui.setHistoryResult(analyzeHistory(demo.candidate, demo.baselines, { branch: demo.branch })); },
      replayFromHistory: () => { const demo = createHistoryDemo(); ui.setResult(compareRuns(demo.baselines[0], demo.candidate), { fromHistory: true }); },
      error: () => ui.setError('GitHub did not answer in time.'),
    };
    for (const [name, show] of Object.entries(states)) {
      show();
      assert.deepEqual(problems(root), [], name);
    }
  });
});

test('the checker itself notices an ignored label, a dangling reference, and a nameless control', () => {
  withDocument(() => {
    const root = element('main');
    const plain = element('div');
    plain.setAttribute('aria-label', 'Example');
    const input = element('input');
    input.id = 'field';
    input.setAttribute('aria-describedby', 'gone');
    const button = element('button');
    root.append(plain, input, button);
    assert.deepEqual(problems(root), [
      'aria-label on a plain div: Example',
      'aria-describedby points at missing gone',
      'input#field without a label',
      'button without a name',
    ]);
  });
});

test('focus stays with the reader through loading, a result, an error, and a cancel', async () => {
  const { focusedNode } = await import('./fake-dom.js');
  withDocument(() => {
    const root = element('main');
    let ui = null;
    // As src/main.js does when an analysis starts.
    ui = mountApp(root, { onCompareHistory: () => { ui.setError(null); ui.setHistoryResult(null); ui.setLoading(true); }, onCancel: () => {} });
    const button = (text) => root.querySelectorAll('button').find((node) => node.textContent === text);
    const form = root.querySelector('form');
    const candidate = root.querySelectorAll('input').filter((node) => node.type === 'url').at(-1);
    button('Compare with history').click();
    const analyze = button('Analyze history');
    const cancel = button('Cancel');
    const start = () => {
      candidate.value = 'https://github.com/o/r/actions/runs/1';
      analyze.focus();
      form.dispatchEvent({ type: 'submit', submitter: analyze, preventDefault() {} });
    };
    const demo = createHistoryDemo();
    const history = analyzeHistory(demo.candidate, demo.baselines, { branch: demo.branch });

    // Analyze is disabled while loading, so focus moves to Cancel, then to the new result.
    start();
    assert.equal(analyze.disabled, true);
    assert.equal(focusedNode(), cancel);
    ui.setHistoryResult(history);
    ui.setLoading(false);
    assert.equal(focusedNode()?.textContent, 'History baseline');

    // An error leaves focus on Retry; a cancel, on Analyze.
    start();
    ui.setError('GitHub did not answer in time.');
    ui.setLoading(false);
    assert.equal(focusedNode(), button('Retry'));
    ui.setError(null);
    // After a rate limit, retrying soon fails again: focus goes to the offline example instead.
    start();
    ui.setError('GitHub API rate limit reached.', { kind: 'rate-limit' });
    ui.setLoading(false);
    assert.equal(focusedNode(), button('Try the offline example'));
    ui.setError(null);
    start();
    ui.setLoading(false);
    assert.equal(focusedNode(), analyze);

    // A two-run result moves focus to its first heading.
    const pair = createDemo();
    ui.setLoading(true);
    assert.equal(focusedNode(), cancel);
    ui.setResult(compareRuns(pair.baseline, pair.candidate));
    ui.setLoading(false);
    assert.equal(focusedNode()?.textContent, 'Wall-clock change');

    // Focus the reader put somewhere still usable is left where it is.
    start();
    const help = root.querySelector('summary');
    help.focus();
    ui.setLoading(false);
    assert.equal(focusedNode(), help);
  });
});

test('the image checkbox is a target as tall as the buttons beside it, through its label', async () => {
  // The box itself is 16 px; WCAG 2.5.8 asks for 24. The label toggles it, so the label carries the size.
  const { readFile } = await import('node:fs/promises');
  const css = (await readFile(new URL('../../styles/app.css', import.meta.url), 'utf8')).replaceAll('\r\n', '\n');
  const rule = css.match(/^\.hide-names \{([^}]*)\}/m);
  assert.ok(rule, '.hide-names rule');
  const height = Number(rule[1].match(/min-height:(\d+)px/)?.[1] ?? 0);
  assert.ok(height >= 24, `.hide-names min-height is ${height}px`);
  withDocument(() => {
    const root = element('main');
    mountApp(root, {});
    const box = root.querySelectorAll('input').find((node) => node.type === 'checkbox');
    const label = box.parentNode;
    assert.equal(label.tagName, 'LABEL');
    assert.equal(label.getAttribute('for'), box.id);
    assert.ok(label.classList.contains('hide-names'));
  });
});
