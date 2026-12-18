import test from 'node:test';
import assert from 'node:assert/strict';
import { mountApp } from '../../src/ui/app.js';
import { createDemo, createHistoryDemo } from '../../src/samples/demo.js';
import { analyzeHistory } from '../../src/core/history.js';
import { compareRuns } from '../../src/core/compare.js';
import { evaluateBudget } from '../../src/core/budgets.js';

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

test('history mode validates one URL, routes callbacks, shows sample, and clears stale actions', () => {
  const oldDocument = globalThis.document;
  globalThis.document = { createElement: element, createTextNode: (text) => ({ textContent: text }) };
  try {
    const root = element('main');
    const calls = [];
    const ui = mountApp(root, {
      onCompareHistory: (value) => calls.push(['live', value]),
      onHistoryDemo: () => calls.push(['demo']),
    });
    const button = (name) => find(root, (node) => node.tagName === 'BUTTON' && node.textContent === name)[0];
    const candidate = find(root, (node) => node.tagName === 'INPUT' && node.type === 'url')[1];
    const form = find(root, (node) => node.tagName === 'FORM')[0];
    button('Compare with history').click();
    assert.equal(button('Compare with history').getAttribute('aria-pressed'), 'true');
    assert.equal(button('Compare two runs').getAttribute('aria-pressed'), 'false');
    assert.equal(button('Analyze run').type, 'submit');
    form.dispatchEvent({ type: 'submit', submitter: button('Analyze run'), preventDefault() {} });
    assert.equal(calls.length, 0);
    candidate.value = 'https://github.com/owner/repo/actions/runs/123';
    form.dispatchEvent({ type: 'submit', submitter: button('Analyze run'), preventDefault() {} });
    assert.deepEqual(calls[0], ['live', { candidateUrl: candidate.value }]);
    button('Try history example').click();
    assert.deepEqual(calls[1], ['demo']);
    const demo = createHistoryDemo();
    ui.setHistoryResult(analyzeHistory(demo.candidate, demo.baselines, { branch: demo.branch }));
    assert.equal(find(root, (node) => node.textContent === 'History baseline').length, 1);
    const hostile = createHistoryDemo();
    hostile.candidate.jobs[0].name = '<img src=x onerror=alert(1)>';
    ui.setHistoryResult(analyzeHistory(hostile.candidate, hostile.baselines, { branch: '<script>' }));
    // Once as a job, once among the jobs that only the candidate ran.
    assert.equal(find(root, (node) => node.textContent === '<img src=x onerror=alert(1)>').length, 2);
    assert.equal(find(root, (node) => node.tagName === 'IMG').length, 0);
    assert.equal(button('Export report').disabled, false);
    assert.equal(button('Copy Markdown summary').disabled, false);
    assert.equal(find(root, (node) => typeof node.textContent === 'string' && node.textContent.startsWith('Candidate Passed')).length, 1);
    assert.equal(find(root, (node) => node.tagName === 'A' && node.getAttribute('href')?.includes('rundiff-demo')).length, 0);
    assert.equal(find(root, (node) => node.className === 'history-point').length, 5);
    assert.equal(find(root, (node) => node.className === 'history-point is-candidate').length, 1);
    const pair = createDemo();
    ui.setResult(compareRuns(pair.baseline, pair.candidate));
    assert.equal(button('Compare two runs').getAttribute('aria-pressed'), 'true');
    assert.equal(find(root, (node) => node.textContent === 'History baseline').length, 0);
    ui.setHistoryResult(analyzeHistory(demo.candidate, demo.baselines, { branch: demo.branch }));
    button('Compare two runs').click();
    assert.equal(find(root, (node) => node.textContent === 'History baseline').length, 0);
    button('Five-run history').click();
    assert.deepEqual(calls.at(-1), ['demo']);
    assert.equal(button('Compare with history').getAttribute('aria-pressed'), 'true');
    ui.destroy();
  } finally {
    globalThis.document = oldDocument;
  }
});

test('share links pin the attempt shown in history and pair results', async () => {
  const oldDocument = globalThis.document;
  const oldWindow = globalThis.window;
  const oldNavigator = globalThis.navigator;
  globalThis.document = { createElement: element, createTextNode: (text) => ({ textContent: text }) };
  globalThis.window = { location: { href: 'https://ikooq.github.io/rundiff/', search: '' } };
  let copied = '';
  Object.defineProperty(globalThis, 'navigator', { configurable: true,
    value: { clipboard: { writeText: async (value) => { copied = value; } } } });
  try {
    const root = element('main');
    const ui = mountApp(root, {});
    const button = (name) => find(root, (node) => node.tagName === 'BUTTON' && node.textContent === name)[0];
    const [baselineInput, candidateInput] = find(root, (node) => node.tagName === 'INPUT' && node.type === 'url');
    const demo = createHistoryDemo();
    demo.candidate.repository = 'owner/repo';
    demo.candidate.runId = 900;
    demo.candidate.attempt = 2;
    demo.candidate.url = 'https://github.com/owner/repo/actions/runs/900/attempts/2';
    for (const baseline of demo.baselines) baseline.repository = 'owner/repo';
    candidateInput.value = 'https://github.com/owner/repo/actions/runs/900';
    ui.setHistoryResult(analyzeHistory(demo.candidate, demo.baselines));
    await Promise.all(button('Copy share link').click());
    assert.equal(new URL(copied).searchParams.get('candidate'), demo.candidate.url);

    const pair = createDemo();
    pair.baseline.repository = pair.candidate.repository = 'owner/repo';
    pair.baseline.runId = 901;
    pair.candidate.runId = 902;
    pair.baseline.url = 'https://github.com/owner/repo/actions/runs/901/attempts/1';
    pair.candidate.url = 'https://github.com/owner/repo/actions/runs/902/attempts/2';
    pair.candidate.attempt = 2;
    baselineInput.value = 'https://github.com/owner/repo/actions/runs/901';
    candidateInput.value = 'https://github.com/owner/repo/actions/runs/902';
    ui.setResult(compareRuns(pair.baseline, pair.candidate));
    await Promise.all(button('Copy share link').click());
    assert.equal(new URL(copied).searchParams.get('baseline'), pair.baseline.url);
    assert.equal(new URL(copied).searchParams.get('candidate'), pair.candidate.url);
    ui.destroy();
  } finally {
    globalThis.document = oldDocument;
    globalThis.window = oldWindow;
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: oldNavigator });
  }
});

test('prefilled history link does not fetch and remains shareable after an implicit first attempt resolves', () => {
  const oldDocument = globalThis.document;
  const oldWindow = globalThis.window;
  const url = 'https://github.com/ikooq/rundiff/actions/runs/48256689554';
  globalThis.document = { createElement: element, createTextNode: (text) => ({ textContent: text }) };
  globalThis.window = { location: { href: `https://ikooq.github.io/rundiff/?mode=history&candidate=${encodeURIComponent(url)}`,
    search: `?mode=history&candidate=${encodeURIComponent(url)}` } };
  try {
    let requests = 0;
    const root = element('main');
    const ui = mountApp(root, { onCompareHistory: () => requests++ });
    const button = (name) => find(root, (node) => node.tagName === 'BUTTON' && node.textContent === name)[0];
    assert.equal(requests, 0);
    assert.equal(button('Compare with history').getAttribute('aria-pressed'), 'true');
    assert.equal(button('Analyze run').disabled, false);
    assert.equal(button('Copy share link').disabled, false);
    const demo = createHistoryDemo();
    demo.candidate.repository = 'ikooq/rundiff';
    demo.candidate.runId = 48256689554;
    demo.candidate.url = `${url}/attempts/1`;
    for (const baseline of demo.baselines) baseline.repository = 'ikooq/rundiff';
    ui.setHistoryResult(analyzeHistory(demo.candidate, demo.baselines));
    assert.equal(button('Copy share link').disabled, false);
    ui.destroy();
  } finally {
    globalThis.document = oldDocument;
    globalThis.window = oldWindow;
  }
});

test('a pair share link still opens in two-run mode without fetching', () => {
  const oldDocument = globalThis.document;
  const oldWindow = globalThis.window;
  const baseline = 'https://github.com/owner/repo/actions/runs/1/attempts/1';
  const candidate = 'https://github.com/owner/repo/actions/runs/2/attempts/2';
  globalThis.document = { createElement: element, createTextNode: (text) => ({ textContent: text }) };
  globalThis.window = { location: { href: 'https://ikooq.github.io/rundiff/',
    search: `?baseline=${encodeURIComponent(baseline)}&candidate=${encodeURIComponent(candidate)}` } };
  try {
    let requests = 0;
    const root = element('main');
    const ui = mountApp(root, { onCompare: () => requests++ });
    const button = (name) => find(root, (node) => node.tagName === 'BUTTON' && node.textContent === name)[0];
    const [baselineInput, candidateInput] = find(root, (node) => node.tagName === 'INPUT' && node.type === 'url');
    assert.equal(button('Compare two runs').getAttribute('aria-pressed'), 'true');
    assert.equal(button('Compare with history').getAttribute('aria-pressed'), 'false');
    assert.equal(baselineInput.value, baseline);
    assert.equal(candidateInput.value, candidate);
    assert.equal(requests, 0);
    ui.destroy();
  } finally {
    globalThis.document = oldDocument;
    globalThis.window = oldWindow;
  }
});

test('replay labels jobs reused before a rerun instead of drawing a zero-time bar', () => {
  const oldDocument = globalThis.document;
  globalThis.document = { createElement: element, createTextNode: (text) => ({ textContent: text }) };
  try {
    const root = element('main');
    const ui = mountApp(root, {});
    const demo = createDemo();
    demo.candidate.attempt = 2;
    demo.candidate.startedAt = new Date(Date.parse(demo.candidate.startedAt) + 60_000).toISOString();
    ui.setResult(compareRuns(demo.baseline, demo.candidate));
    assert.ok(find(root, (node) => node.textContent === 'Finished before this attempt started').length >= 1);
    ui.destroy();
  } finally {
    globalThis.document = oldDocument;
  }
});

test('a history baseline opens in replay and returns without losing the history', () => {
  const oldDocument = globalThis.document;
  globalThis.document = { createElement: element, createTextNode: (text) => ({ textContent: text }) };
  try {
    const root = element('main');
    const demo = createHistoryDemo();
    const history = analyzeHistory(demo.candidate, demo.baselines, { branch: demo.branch });
    const calls = [];
    const ui = mountApp(root, {
      onReplayBaseline: ({ runId }) => {
        calls.push(runId);
        ui.setResult(compareRuns(demo.baselines.find((run) => run.runId === runId), demo.candidate), { fromHistory: true });
      },
      onReturnToHistory: () => ui.setHistoryResult(history),
    });
    const buttons = (name) => find(root, (node) => node.tagName === 'BUTTON' && node.textContent === name);
    const headings = (name) => find(root, (node) => node.textContent === name).length;
    ui.setHistoryResult(history);
    assert.equal(buttons('Replay').length, 5);
    assert.match(buttons('Replay')[2].getAttribute('aria-label'), /#93/);
    ui.setLoading(true);
    buttons('Replay')[2].click();
    assert.deepEqual(calls, []);
    ui.setLoading(false);
    buttons('Replay')[2].click();
    assert.deepEqual(calls, [93]);
    assert.equal(headings('Run replay'), 1);
    assert.equal(headings('History baseline'), 0);
    buttons('← Back to history')[0].click();
    assert.equal(headings('History baseline'), 1);
    assert.equal(buttons('Compare with history')[0].getAttribute('aria-pressed'), 'true');
    ui.setResult(compareRuns(demo.baselines[0], demo.candidate));
    assert.equal(buttons('← Back to history').length, 0);
    ui.destroy();
  } finally {
    globalThis.document = oldDocument;
  }
});

test('a failed candidate shows the first failure and neutral timing in both views', () => {
  const oldDocument = globalThis.document;
  globalThis.document = { createElement: element, createTextNode: (text) => ({ textContent: text }) };
  try {
    const root = element('main');
    const ui = mountApp(root, {});
    const demo = createHistoryDemo();
    demo.candidate = { ...demo.baselines[0], repository: 'owner/repo', runId: 500, url: 'https://github.com/owner/repo/actions/runs/500',
      conclusion: 'failure', completedAt: demo.baselines[0].jobs[1].completedAt,
      jobs: [{ ...demo.baselines[0].jobs[1], name: '<b>lint</b>', conclusion: 'failure',
        steps: demo.baselines[0].jobs[1].steps.map((step, index) => ({ ...step, conclusion: index ? 'failure' : 'success' })) }] };
    for (const baseline of demo.baselines) baseline.repository = 'owner/repo';
    const texts = () => find(root, (node) => typeof node.textContent === 'string' && node.textContent).map((node) => node.textContent);
    const check = () => {
      assert.ok(texts().includes('What failed first'));
      assert.ok(texts().includes('<b>lint</b>'));
      assert.ok(texts().includes(' / Lint'));
      assert.ok(texts().includes('Not a speedup'));
      assert.ok(!texts().some((text) => /faster|Faster/.test(text)));
      const log = find(root, (node) => node.tagName === 'A' && node.textContent === 'Open log on GitHub')[0];
      assert.equal(log.getAttribute('href'), 'https://github.com/owner/repo/actions/runs/500/job/2');
      assert.equal(log.getAttribute('rel'), 'noopener noreferrer');
    };
    ui.setHistoryResult(analyzeHistory(demo.candidate, demo.baselines));
    check();
    ui.setResult(compareRuns(demo.baselines[0], demo.candidate));
    check();
    const success = createDemo();
    ui.setResult(compareRuns(success.baseline, success.candidate));
    assert.ok(!texts().includes('What failed first'));
    ui.destroy();
  } finally {
    globalThis.document = oldDocument;
  }
});

test('a run without a baseline shows its reason, failure, and jobs without empty comparison figures', () => {
  const oldDocument = globalThis.document;
  globalThis.document = { createElement: element, createTextNode: (text) => ({ textContent: text }) };
  try {
    const root = element('main');
    const ui = mountApp(root, { onReplayBaseline: () => {}, onCopyMarkdown: () => 'summary' });
    const { candidate } = createHistoryDemo();
    candidate.conclusion = 'failure';
    candidate.jobs[0].conclusion = 'failure';
    ui.setHistoryResult(analyzeHistory(candidate, [], { noBaselineReason: '<b>No earlier success.</b>' }));
    const texts = find(root, (node) => typeof node.textContent === 'string' && node.textContent).map((node) => node.textContent);
    for (const text of ['This run on its own', 'What failed first', 'Jobs in this run', 'No baseline to compare with. <b>No earlier success.</b>']) {
      assert.ok(texts.includes(text), text);
    }
    assert.ok(!texts.some((text) => /Earlier median|Observed change|Every measured run|^Replay$/.test(text)));
    assert.equal(find(root, (node) => node.textContent === 'Copy Markdown summary')[0].disabled, false);
    ui.destroy();
  } finally {
    globalThis.document = oldDocument;
  }
});

test('a candidate that skipped the long job names it and drops the speedup in both views', () => {
  const oldDocument = globalThis.document;
  globalThis.document = { createElement: element, createTextNode: (text) => ({ textContent: text }) };
  try {
    const root = element('main');
    const ui = mountApp(root, {});
    const { baselines } = createHistoryDemo();
    const candidate = { ...structuredClone(baselines[0]), runId: 500, completedAt: baselines[0].jobs[1].completedAt, jobs: [baselines[0].jobs[1]] };
    const texts = () => find(root, (node) => typeof node.textContent === 'string' && node.textContent).map((node) => node.textContent);
    const check = () => {
      assert.ok(texts().filter((text) => text === 'Different jobs ran').length >= 2);
      assert.ok(texts().includes(baselines[0].jobs[0].name));
      assert.ok(!texts().some((text) => /^Faster$|^▼/.test(text)));
    };
    ui.setHistoryResult(analyzeHistory(candidate, baselines));
    check();
    assert.ok(texts().includes(' · in 5 of 5 earlier runs'));
    ui.setResult(compareRuns(baselines[0], candidate));
    check();
    ui.destroy();
  } finally {
    globalThis.document = oldDocument;
  }
});

test('the form accepts a job link and explains a pull request link', () => {
  const oldDocument = globalThis.document;
  globalThis.document = { createElement: element, createTextNode: (text) => ({ textContent: text }) };
  try {
    const root = element('main');
    const calls = [];
    const ui = mountApp(root, { onCompareHistory: (value) => calls.push(value) });
    const button = (name) => find(root, (node) => node.tagName === 'BUTTON' && node.textContent === name)[0];
    const candidate = find(root, (node) => node.tagName === 'INPUT' && node.type === 'url')[1];
    const form = find(root, (node) => node.tagName === 'FORM')[0];
    const submit = () => form.dispatchEvent({ type: 'submit', submitter: button('Analyze run'), preventDefault() {} });
    button('Compare with history').click();
    candidate.value = 'https://github.com/owner/repo/pull/8/checks';
    submit();
    assert.equal(calls.length, 0);
    assert.ok(find(root, (node) => /opens a pull request/.test(node.textContent)).length);
    candidate.value = 'https://github.com/owner/repo/actions/runs/123/job/7?pr=8';
    submit();
    assert.deepEqual(calls, [{ candidateUrl: 'https://github.com/owner/repo/actions/runs/123/job/7' }]);
    ui.destroy();
  } finally {
    globalThis.document = oldDocument;
  }
});

test('the earlier median names how many earlier runs it comes from, beside the figure', () => {
  const oldDocument = globalThis.document;
  globalThis.document = { createElement: element, createTextNode: (text) => ({ textContent: text }) };
  try {
    const root = element('main');
    const ui = mountApp(root, {});
    const texts = () => find(root, (node) => typeof node.textContent === 'string' && node.textContent).map((node) => node.textContent);
    const { candidate, baselines } = createHistoryDemo();
    ui.setHistoryResult(analyzeHistory(candidate, baselines));
    assert.ok(texts().includes('From 5 of 5 earlier successes'));
    ui.setHistoryResult(analyzeHistory(candidate, baselines.slice(0, 4), { unavailable: [{ runId: 9, reason: 'not found' }] }));
    assert.ok(texts().includes('From 4 of 5 earlier successes'));
    const partial = find(root, (node) => node.className?.includes?.('tone-partial'));
    assert.equal(partial.length, 1);
    ui.setHistoryResult(analyzeHistory(candidate, baselines.slice(0, 2)));
    assert.ok(texts().includes('From 2 of 2 earlier successes · few runs'));
  } finally {
    globalThis.document = oldDocument;
  }
});

test('a performance budget shows as its own section in history and pair results, and only when there is one', () => {
  const oldDocument = globalThis.document;
  globalThis.document = { createElement: element, createTextNode: (text) => ({ textContent: text }) };
  try {
    const root = element('main');
    const ui = mountApp(root, {});
    const heading = () => find(root, (node) => node.tagName === 'H2' && node.textContent.startsWith('Performance budget')).map((node) => node.textContent);
    const demo = createHistoryDemo();
    const history = analyzeHistory(demo.candidate, demo.baselines);
    ui.setHistoryResult(history);
    assert.deepEqual(heading(), []);
    ui.setHistoryResult({ ...history, budget: evaluateBudget(history) });
    assert.deepEqual(heading(), ['Performance budget: Budget exceeded']);
    assert.equal(find(root, (node) => node.tagName === 'DD' && node.textContent === '+3 m 40 s (+84.6%)').length, 1);
    ui.setHistoryResult(null);
    const { baseline, candidate } = createDemo();
    const comparison = compareRuns(baseline, candidate);
    ui.setResult({ ...comparison, budget: evaluateBudget(comparison) });
    assert.deepEqual(heading(), ['Performance budget: Not enough data'], 'two runs are one measurement; the default asks for three');
  } finally {
    globalThis.document = oldDocument;
  }
});

test('actions on a result appear with the result, and the main button says Analyze run', () => {
  const oldDocument = globalThis.document;
  globalThis.document = { createElement: element, createTextNode: (text) => ({ textContent: text }) };
  try {
    const root = element('main');
    const ui = mountApp(root, {});
    const button = (name) => find(root, (node) => node.tagName === 'BUTTON' && node.textContent === name)[0];
    const group = () => find(root, (node) => node.getAttribute?.('aria-label') === 'Image of the result')[0];
    assert.equal(button('Analyze run').type, 'submit');
    assert.equal(button('Copy Markdown summary').hidden, true);
    assert.equal(button('Export report').hidden, true);
    assert.equal(group().hidden, true);
    const demo = createHistoryDemo();
    ui.setHistoryResult(analyzeHistory(demo.candidate, demo.baselines));
    assert.equal(button('Copy Markdown summary').hidden, false);
    assert.equal(button('Export report').hidden, false);
    assert.equal(group().hidden, false);
    ui.setHistoryResult(null);
    assert.equal(button('Export report').hidden, true, 'and go with it');
  } finally {
    globalThis.document = oldDocument;
  }
});
