import test from 'node:test';
import assert from 'node:assert/strict';
import { compareRuns } from '../../src/core/compare.js';
import { analyzeHistory } from '../../src/core/history.js';
import { createHistoryDemo } from '../../src/samples/demo.js';
import { renderHistoryMarkdownSummary, renderMarkdownSummary } from '../../src/io/markdown.js';
import { renderHistoryReport, renderReport } from '../../src/io/report.js';
import { summarizeChange } from '../../src/ui/format.js';

const at = seconds => new Date(Date.UTC(2026, 11, 1, 0, 0, seconds)).toISOString();
const job = (id, name, end, conclusion = 'success') => ({ id, name, status: 'completed', conclusion,
  startedAt: at(0), completedAt: at(end), steps: [] });
/** Jobs are given as [name, end seconds, conclusion]; skipped jobs do not extend the run. */
const run = (runId, jobs, conclusion = 'success') => ({ schemaVersion: 1, repository: 'owner/repo', workflowName: 'CI', runId, attempt: 1,
  url: `https://github.com/owner/repo/actions/runs/${runId}/attempts/1`, status: 'completed', conclusion, startedAt: at(0),
  completedAt: at(Math.max(...jobs.filter(item => item[2] !== 'skipped').map(item => item[1]))),
  jobs: jobs.map((item, index) => job(runId * 100 + index, ...item)) });
const full = id => run(id, [['changes', 20], ['bench', 1600], ['done', 1610]]);

test('a short run that skipped the long job is not a speedup, even with a shared final job', () => {
  const candidate = run(9, [['changes', 20], ['bench', 0, 'skipped'], ['done', 30]]);
  const history = analyzeHistory(candidate, [full(1), full(2), full(3)], { branch: 'main' });
  assert.deepEqual(history.differentJobs, { onlyIn: 'baseline', jobs: [{ name: 'bench', count: 3 }], affected: 3, compared: 3 });
  const pair = compareRuns(full(1), candidate);
  assert.equal(pair.differentJobs.onlyIn, 'baseline');
  for (const output of [renderHistoryMarkdownSummary(history), renderHistoryReport(history), renderMarkdownSummary(pair), renderReport(pair)]) {
    assert.match(output, /Different jobs ran; see Warnings\.[\s\S]*Different jobs ran, so this is not a speedup of the same work\\?\. Only in (the baseline|earlier runs) and still running after the candidate ended: bench\\?\./);
  }
  const summary = summarizeChange(pair.summary, false, true);
  assert.deepEqual([summary.tone, summary.qualifier, summary.percent], ['neutral', 'Different jobs ran', null]);
  assert.doesNotMatch(summary.sentence, /faster|slower/);
});

test('a long run with an extra job is not a slowdown', () => {
  const short = id => run(id, [['changes', 20], ['done', 30]]);
  const pair = compareRuns(short(1), full(9));
  assert.deepEqual(pair.differentJobs.jobs, [{ name: 'bench', count: 1 }]);
  assert.match(pair.warnings[0], /not a slowdown of the same work\. Only in the candidate and still running after the baseline ended: bench\./);
  assert.equal(analyzeHistory(full(9), [short(1), short(2)]).differentJobs.onlyIn, 'candidate');
});

test('the warning says which new jobs it names, and fits a Markdown summary whole', () => {
  // AUDIT A8: three new jobs, of which only the last was still running when the earlier runs had ended.
  const earlier = id => run(id, [['test', 15]]);
  const candidate = run(9, [['action', 9], ['test (22)', 9], ['test (24)', 18]]);
  const history = analyzeHistory(candidate, [earlier(1), earlier(2), earlier(3)], { branch: 'main' });
  assert.ok(history.warnings.includes('Different jobs ran, so this is not a slowdown of the same work. Only in the candidate and still running after the earlier runs ended: test (24).'));
  assert.match(renderHistoryMarkdownSummary(history), /- Different jobs ran, so this is not a slowdown of the same work\. Only in the candidate and still running after the earlier runs ended: test \(24\)\.\n/);
  // The longest sentence: four or more long names on either side.
  const long = index => `integration (ubuntu-latest, node ${index}, postgres 16, shard ${index} of 8)`;
  const many = run(9, [['test', 15], ...[1, 2, 3, 4, 5].map(index => [long(index), 60 + index])]);
  const slower = analyzeHistory(many, [earlier(1), earlier(2)], { branch: 'main' });
  const sentence = slower.warnings.find(warning => warning.startsWith('Different jobs ran'));
  assert.ok(sentence.length <= 260, String(sentence.length));
  assert.match(sentence, / and 2 more\.$/);
  assert.ok(renderHistoryMarkdownSummary(slower).includes(`- ${sentence.replace(/[()]/g, '$&')}\n`));
  const faster = analyzeHistory(earlier(20), [many, run(2, [['test', 15], ...[1, 2, 3, 4, 5].map(index => [long(index), 60 + index])])], { branch: 'main' });
  const fasterSentence = faster.warnings.find(warning => warning.startsWith('Different jobs ran'));
  assert.match(fasterSentence, /^Different jobs ran, so this is not a speedup of the same work\. Only in earlier runs and still running after the candidate ended: /);
  assert.ok(fasterSentence.length <= 260, String(fasterSentence.length));
});

test('a job that cannot account for the difference does not hide a real change', () => {
  // The missing job ended before the faster candidate did.
  const baseline = run(1, [['lint', 10], ['test', 300]]);
  assert.equal(compareRuns(baseline, run(2, [['test', 200]])).differentJobs, null);
  // The candidate is slower although it ran fewer jobs.
  assert.equal(compareRuns(baseline, run(3, [['test', 400]])).differentJobs, null);
  assert.equal(compareRuns(baseline, run(4, [['lint', 10], ['test', 300]])).differentJobs, null);
  const { candidate, baselines } = createHistoryDemo();
  assert.equal(analyzeHistory(candidate, baselines).differentJobs, null);
});

test('one unusual baseline is not enough; half of the timed sample is', () => {
  const candidate = run(9, [['test', 100]]);
  const same = id => run(id, [['test', 200]]);
  const extra = id => run(id, [['test', 200], ['bench', 250]]);
  assert.equal(analyzeHistory(candidate, [same(1), same(2), extra(3)]).differentJobs, null);
  assert.equal(analyzeHistory(candidate, [same(1), extra(2)]).differentJobs.affected, 1);
  const untimed = { ...extra(3), completedAt: null };
  assert.equal(analyzeHistory(candidate, [same(1), same(2), untimed]).differentJobs, null);
});

test('a failed short run keeps its own explanation', () => {
  const pair = compareRuns(full(1), run(9, [['changes', 20, 'failure'], ['bench', 0, 'skipped']], 'failure'));
  assert.equal(pair.differentJobs, null);
  assert.match(pair.warnings[0], /did not succeed/);
  assert.ok(!pair.warnings.some(item => /Different jobs/.test(item)));
});

test('many long hostile names stay bounded and inert', () => {
  const names = Array.from({ length: 40 }, (_, i) => [`${i}<img src=x>${'|'.repeat(300)}`, 500 + i]);
  const pair = compareRuns(run(1, [['test', 600], ...names]), run(2, [['test', 100]]));
  const warning = pair.warnings.find(item => item.startsWith('Different jobs'));
  assert.ok(warning.length <= 260 && /and 37 more\.$/.test(warning), String(warning.length));
  assert.doesNotMatch(renderMarkdownSummary(pair) + renderReport(pair), /<img/);
});

test('shortened matrix names stay distinguishable', () => {
  const matrix = ['group_a', 'group_b'].map((group, index) => [`loom multi-thread scheduler (loom_multi_thread::${group})`, 500 + index]);
  const pair = compareRuns(run(1, [['test', 600], ...matrix]), run(2, [['test', 100]]));
  assert.match(pair.warnings[0], /group_a\).*group_b\)/);
});
