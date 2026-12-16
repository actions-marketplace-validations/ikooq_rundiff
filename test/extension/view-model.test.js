import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeHistory } from '../../src/core/history.js';
import { compareRuns } from '../../src/core/compare.js';
import { renderHistoryMarkdownSummary } from '../../src/io/markdown.js';
import { buildHistoryView, buildPairView } from '../../extension/shared/view-model.js';
import { failureDemo, historyDemo, pairDemo, relocate } from './helpers.js';

/** A view is plain data: it survives JSON unchanged and holds no markup. */
function assertPlain(view) {
  assert.deepEqual(JSON.parse(JSON.stringify(view)), view);
  const walk = value => {
    if (typeof value === 'number') assert.ok(Number.isFinite(value));
    else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') Object.values(value).forEach(walk);
  };
  walk(view);
}

test('a history view carries the web app figures, chart, changes, and Markdown', () => {
  const demo = historyDemo();
  const history = analyzeHistory(demo.candidate, demo.baselines, { branch: 'main' });
  const view = buildHistoryView(history);
  assertPlain(view);
  assert.equal(view.kind, 'history');
  assert.equal(view.run.repository, 'octo/demo');
  assert.deepEqual(view.figures.map(item => item.label), ['This run', 'Earlier median', 'Difference']);
  assert.equal(view.figures[0].value, '8 m');
  assert.equal(view.figures[1].value, '4 m 20 s');
  assert.match(view.figures[2].value, /^\+3 m 40 s$/);
  assert.match(view.headline.text, /slower than the median of 5 timed earlier successes on main/);
  assert.equal(view.headline.tone, 'slower');
  assert.equal(view.chart.points.length, 6);
  assert.equal(view.chart.points.at(-1).role, 'current');
  assert.deepEqual(view.chart.points.slice(0, 5).map(item => item.label), ['Run 91', 'Run 92', 'Run 93', 'Run 94', 'Run 95']);
  assert.equal(view.chart.medianMs, 260000);
  assert.ok(view.changes.length > 0 && view.changes.length <= 5);
  assert.equal(view.markdown, renderHistoryMarkdownSummary(history));
  assert.equal(view.links.app, 'https://ikooq.github.io/rundiff/?mode=history&candidate=https%3A%2F%2Fgithub.com%2Focto%2Fdemo%2Factions%2Fruns%2F102%2Fattempts%2F1');
});

test('unknown durations stay unknown in figures and chart', () => {
  const demo = historyDemo();
  demo.baselines[0].completedAt = null;
  const history = analyzeHistory(demo.candidate, demo.baselines, { branch: 'main' });
  const view = buildHistoryView(history);
  const unknown = view.chart.points.find(item => item.label === 'Run 91');
  assert.equal(unknown.ms, null);
  assert.equal(unknown.text, 'Unknown');
  assert.match(view.figures[1].note, /4 of 5 runs/);
  assert.ok(view.warnings.some(item => /unknown elapsed time/.test(item)));
});

test('a run without a baseline is shown alone, without comparison figures', () => {
  const demo = historyDemo();
  const history = analyzeHistory(demo.candidate, [], { noBaselineReason: 'No previous successful run found for this workflow on this branch.' });
  const view = buildHistoryView(history);
  assert.equal(view.kind, 'alone');
  assert.deepEqual(view.figures.map(item => item.label), ['This run']);
  assert.equal(view.chart, null);
  assert.match(view.headline.text, /No earlier run to compare with/);
});

test('a failed run names the first observed failure without calling it the cause', () => {
  const { baseline, candidate } = failureDemo();
  const view = buildPairView(compareRuns(baseline, candidate), { source: 'previous' });
  assert.equal(view.failure.heading, 'What failed first');
  assert.equal(view.failure.items[0].name, 'test (ubuntu, Node 22)');
  assert.equal(view.failure.items[0].step, 'Run tests');
  assert.equal(view.failure.items[0].at, '3:16 after the run started');
  assert.equal(view.failure.items[0].url, 'https://github.com/octo/demo/actions/runs/122/job/31');
  assert.ok(view.failure.notes.some(note => /not a proven cause/.test(note)));
  // A shorter failed run is not called faster.
  assert.doesNotMatch(view.headline.text, /faster/);
  assert.equal(view.figures[2].note, 'Not a speedup');
});

test('a pair view labels the previous success, a saved baseline, and a swapped pair', () => {
  const { baseline, candidate } = pairDemo();
  const comparison = compareRuns(baseline, candidate);
  assert.equal(buildPairView(comparison).figures[1].label, 'Previous success');
  assert.equal(buildPairView(comparison, { source: 'baseline' }).figures[1].label, 'Saved baseline');
  const swapped = buildPairView(comparison, { source: 'swapped' });
  assert.equal(swapped.figures[0].label, 'Saved run');
  assert.equal(swapped.figures[1].label, "This page's run");
  assert.match(buildPairView(comparison).links.app, /baseline=.*&candidate=/);
  assertPlain(buildPairView(comparison));
});

test('names from GitHub are kept as text, bounded, and never as markup', () => {
  const { baseline, candidate } = pairDemo();
  const evil = '<img src=x onerror=alert(1)>'.repeat(40);
  for (const run of [baseline, candidate]) { run.jobs[0].name = evil; run.workflowName = '<script>alert(1)</script>'; }
  const view = buildPairView(compareRuns(baseline, candidate));
  assert.equal(view.run.workflowName, '<script>alert(1)</script>');
  assert.ok(view.changes.every(item => item.name.length <= 200));
  assert.ok(view.markdown.includes('&lt;script&gt;'));
});

test('a repository the web app treats as a demo gets no links', () => {
  const { baseline, candidate } = pairDemo();
  const demoCandidate = relocate(candidate, 'example/rundiff-demo');
  const view = buildPairView(compareRuns(relocate(baseline, 'example/rundiff-demo'), demoCandidate));
  assert.equal(view.links.app, null);
  assert.equal(view.run.url, null);
});

test('large histories stay within bounds', () => {
  const demo = historyDemo();
  for (const run of [demo.candidate, ...demo.baselines]) {
    const template = run.jobs[0];
    run.jobs = Array.from({ length: 400 }, (_, index) => ({ ...structuredClone(template), id: index + 1, name: `job ${index}` }));
  }
  const view = buildHistoryView(analyzeHistory(demo.candidate, demo.baselines, { branch: 'main' }));
  assert.ok(view.changes.length <= 5);
  assert.ok(view.facts.length <= 10);
  assert.ok(JSON.stringify(view).length < 256 * 1024);
});
