import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_WARNING_LENGTH, historyRunnerChange, historyRunnerWarning, pairRunnerWarning, runnerChange, runnerLabels, runnerRowText } from '../../src/core/runner.js';
import { compareRuns } from '../../src/core/compare.js';
import { analyzeHistory } from '../../src/core/history.js';
import { normalizeRun, validateSnapshot } from '../../src/github/snapshot.js';
import { createDemo, createHistoryDemo } from '../../src/samples/demo.js';
import { renderHistoryMarkdownSummary, renderMarkdownSummary } from '../../src/io/markdown.js';
import { renderHistoryReport, renderReport } from '../../src/io/report.js';
import { withDocument } from '../ui/fake-dom.js';
import { createJobsView } from '../../src/ui/jobs-view.js';
import { renderHistory } from '../../src/ui/history-view.js';

const NAME = 'test (ubuntu, Node 22)';
/** The demo runs with runner labels on every job, and `labels` on the named job of the candidate. */
function labeled(snapshot, labels = null, name = NAME) {
  const copy = structuredClone(snapshot);
  for (const job of copy.jobs) job.labels = job.name === name && labels ? labels : ['ubuntu-latest'];
  return copy;
}

test('runner labels: unknown never changes, order does not matter, a different list does', () => {
  assert.equal(runnerLabels({ labels: null }), null);
  assert.equal(runnerLabels({ labels: [] }), null);
  assert.equal(runnerLabels({}), null);
  assert.equal(runnerChange({ labels: null }, { labels: ['macos-15'] }), null, 'an older snapshot without labels says nothing');
  assert.equal(runnerChange({ labels: ['self-hosted', 'linux'] }, { labels: ['linux', 'self-hosted'] }), null);
  assert.deepEqual(runnerChange({ labels: ['macos-14'] }, { labels: ['macos-15'] }), { baseline: ['macos-14'], candidate: ['macos-15'] });
  assert.equal(runnerRowText({ baseline: ['macos-14'], candidate: ['macos-15'] }), 'Runner macos-14 → macos-15');
});

test('a history names the most common other labels and how many earlier runs had any', () => {
  assert.equal(historyRunnerChange(['macos-15'], [['macos-15'], ['macos-15']]), null);
  assert.equal(historyRunnerChange(null, [['macos-14']]), null);
  assert.equal(historyRunnerChange(['macos-15'], []), null);
  assert.deepEqual(historyRunnerChange(['macos-15'], [['macos-14'], ['macos-13'], ['macos-14'], ['macos-15']]),
    { candidate: ['macos-15'], earlier: ['macos-14'], differing: 3, known: 4 });
});

test('runner warnings name at most two jobs and stay short enough for a summary', () => {
  const change = name => ({ name, baseline: ['macos-14'], candidate: ['macos-15'] });
  assert.equal(pairRunnerWarning([]), null);
  assert.equal(pairRunnerWarning([change('mac')]), 'Runner labels changed: "mac" macos-14 → macos-15. Its time may not be comparable; RunDiff shows it as measured.');
  assert.equal(pairRunnerWarning([change('a'), change('b'), change('c')]),
    'Runner labels changed: "a" macos-14 → macos-15; "b" macos-14 → macos-15, and 1 more job. Their times may not be comparable; RunDiff shows them as measured.');
  const long = 'x'.repeat(200);
  for (const warning of [
    pairRunnerWarning([{ name: long, baseline: [long], candidate: [long, long] }, change(long), change(long)]),
    historyRunnerWarning([{ name: long, earlier: [long], candidate: [long], differing: 5, known: 5 }, { name: long, earlier: [long], candidate: [long], differing: 1, known: 5 }]),
  ]) assert.ok(warning.length <= MAX_WARNING_LENGTH, `${warning.length}: ${warning}`);
});

test('snapshots keep labels from GitHub, leave odd ones unknown, and refuse a bad imported list', () => {
  const run = { id: 9, name: 'CI', workflow_id: 3, run_attempt: 1, status: 'completed', conclusion: 'success', run_started_at: '2026-01-01T00:00:00Z' };
  const job = labels => ({ id: 1, name: 'mac', status: 'completed', conclusion: 'success', started_at: '2026-01-01T00:00:00Z', completed_at: '2026-01-01T00:01:00Z', steps: [], labels });
  assert.deepEqual(normalizeRun(run, [job(['macos-15'])], 'o/r').jobs[0].labels, ['macos-15']);
  for (const odd of [undefined, null, [], 'macos-15', [7], ['a\nb'], Array(21).fill('x')]) {
    assert.equal(normalizeRun(run, [job(odd)], 'o/r').jobs[0].labels, null, JSON.stringify(odd));
  }
  const snapshot = normalizeRun(run, [job(['macos-15'])], 'o/r');
  assert.deepEqual(validateSnapshot(JSON.parse(JSON.stringify(snapshot))).jobs[0].labels, ['macos-15']);
  const older = JSON.parse(JSON.stringify(snapshot));
  delete older.jobs[0].labels;
  assert.equal(validateSnapshot(older).jobs[0].labels, null, 'a snapshot from before labels stays valid');
  older.jobs[0].labels = ['ok', 3];
  assert.throws(() => validateSnapshot(older), /labels must be a list of 1 to 20 runner labels/);
});

test('two runs: the changed job carries the labels, one warning says so, and no time changes', () => {
  const { baseline, candidate } = createDemo();
  const plain = compareRuns(labeled(baseline), labeled(candidate));
  const moved = compareRuns(labeled(baseline, ['macos-14']), labeled(candidate, ['macos-15']));
  const row = moved.jobs.find(item => item.name === NAME);
  assert.deepEqual(row.runnerChange, { baseline: ['macos-14'], candidate: ['macos-15'] });
  assert.ok(moved.jobs.filter(item => item.name !== NAME).every(item => item.runnerChange === null));
  assert.equal(plain.warnings.some(warning => warning.startsWith('Runner labels changed')), false);
  assert.deepEqual(moved.summary, plain.summary);
  assert.deepEqual(moved.jobs.map(item => item.deltaMs), plain.jobs.map(item => item.deltaMs));
  assert.equal(moved.warnings.filter(warning => warning.startsWith('Runner labels changed')).length, 1);
  // A step with an unknown time adds a per-job note after it, which a five-warning summary may cut.
  const unknown = labeled(candidate, ['macos-15']);
  unknown.jobs.find(item => item.name === NAME).steps[0].completedAt = null;
  const ordered = compareRuns(labeled(baseline, ['macos-14']), unknown).warnings;
  const at = ordered.findIndex(warning => warning.startsWith('Runner labels changed'));
  const note = ordered.findIndex(warning => /has an unknown duration/.test(warning));
  assert.ok(at >= 0 && note > at, ordered.join(' | '));
  assert.equal(compareRuns(baseline, candidate).jobs.every(item => item.runnerChange === null), true, 'snapshots without labels');
});

test('history: the job is marked, its earlier times all count, and the median does not move', () => {
  const demo = createHistoryDemo();
  const baselines = demo.baselines.map((run, index) => labeled(run, index < 2 ? ['macos-15'] : ['macos-14']));
  const plain = analyzeHistory(labeled(demo.candidate, ['macos-15']), demo.baselines.map(run => labeled(run, ['macos-15'])), { branch: demo.branch });
  const moved = analyzeHistory(labeled(demo.candidate, ['macos-15']), baselines, { branch: demo.branch });
  const job = moved.jobs.find(item => item.name === NAME);
  assert.deepEqual(job.runnerChange, { candidate: ['macos-15'], earlier: ['macos-14'], differing: 3, known: 5 });
  assert.equal(job.coverage, 5);
  assert.deepEqual([moved.baselineMedianMs, moved.deltaMs, job.baselineMedianMs], [plain.baselineMedianMs, plain.deltaMs, plain.jobs.find(item => item.name === NAME).baselineMedianMs]);
  assert.ok(moved.warnings.includes(`Runner labels changed: "${NAME}" macos-14 → macos-15 in 3 of 5 earlier runs. Its time may not be comparable; RunDiff shows it as measured.`));
  assert.equal(plain.warnings.some(warning => warning.startsWith('Runner labels changed')), false);
});

test('every output shows the changed labels beside the job, and as text only', () => withDocument(() => {
  const hostile = '<img src=x onerror=alert(1)>';
  const { baseline, candidate } = createDemo();
  const comparison = compareRuns(labeled(baseline, ['macos-14']), labeled(candidate, [hostile]));
  assert.match(renderMarkdownSummary(comparison), /\| test \(ubuntu, Node 22\) \(Runner macos-14 → &lt;img src=x onerror=alert\(1\)&gt;\) \|/);
  const report = renderReport(comparison);
  assert.ok(report.includes('<small>Runner macos-14 → &lt;img src=x onerror=alert(1)&gt;</small>'));
  assert.equal(report.includes(hostile), false);
  const section = createJobsView('u').section(comparison);
  const badge = section.querySelectorAll('.badge-text').map(node => node.textContent).find(text => text.startsWith('Runner'));
  assert.equal(badge, `Runner macos-14 → ${hostile}`);
  assert.equal(section.querySelectorAll('img').length, 0);

  const demo = createHistoryDemo();
  const history = analyzeHistory(labeled(demo.candidate, ['macos-15']), demo.baselines.map(run => labeled(run, ['macos-14'])), { branch: demo.branch });
  assert.match(renderHistoryMarkdownSummary(history), /\| test \(ubuntu, Node 22\) \(Runner macos-14 → macos-15 in 5 of 5 earlier runs\) \|/);
  assert.ok(renderHistoryReport(history).includes('<small>Runner macos-14 → macos-15 in 5 of 5 earlier runs</small>'));
  const view = renderHistory(history, { uid: 'u' });
  assert.ok(view.querySelectorAll('.badge-text').map(node => node.textContent).includes('Runner macos-14 → macos-15 in 5 of 5 earlier runs'));
}));
