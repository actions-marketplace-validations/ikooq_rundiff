import test from 'node:test';
import assert from 'node:assert/strict';
import { compareRuns } from '../../src/core/compare.js';
import { analyzeHistory } from '../../src/core/history.js';
import { investigateHistory, investigatePair } from '../../src/core/investigation.js';
import { describeOutcomes, summaryFacts } from '../../src/ui/summary.js';
import { renderHistoryMarkdownSummary, renderMarkdownSummary } from '../../src/io/markdown.js';
import { renderHistoryReport, renderReport } from '../../src/io/report.js';

const at = seconds => new Date(Date.UTC(2026, 11, 1) + seconds * 1000).toISOString();
const step = (name, from, to) => ({ name, number: 1, status: 'completed', conclusion: 'success', startedAt: at(from), completedAt: at(to) });
const job = (name, from, to, extra = {}) => ({ id: from + 1, name, status: 'completed', conclusion: 'success', startedAt: at(from), completedAt: at(to), steps: [], ...extra });
const run = (runId, jobs, extra = {}) => ({ schemaVersion: 1, repository: 'owner/repo', workflowName: 'CI', runId, attempt: 1,
  url: `https://github.com/owner/repo/actions/runs/${runId}/attempts/1`, status: 'completed', conclusion: 'success',
  startedAt: at(0), completedAt: jobs.map(item => item.completedAt).sort().at(-1) ?? at(0), jobs, ...extra });
const text = facts => facts.map(fact => `${fact.label}: ${fact.text}`);

test('a pair summary names the largest changes, outcomes, and run shape', () => {
  const baseline = run(1, [job('build', 0, 100, { steps: [step('test', 0, 90)] }), job('lint', 0, 20), job('docs', 30, 40), job('legacy', 0, 5)]);
  const candidate = run(2, [job('build', 0, 190, { steps: [step('test', 0, 180)] }), job('lint', 0, 20, { conclusion: 'failure' }), job('docs', 200, 210),
    job('types', 0, 30)], { conclusion: 'failure' });
  assert.deepEqual(text(summaryFacts(investigatePair(compareRuns(baseline, candidate)))), [
    'Changed: build: +1 m 30 s (+90%); most in step "test" +1 m 30 s (+100%)',
    'Ran in one run only: Candidate only: types. Baseline only: legacy.',
    'Job outcomes: Candidate: 3 succeeded, 1 failed. Baseline: 4 succeeded.',
    'Jobs at once: Candidate: up to 3. Baseline: up to 3.',
  ]);
});

test('a history summary says where the candidate lies and how much earlier runs varied', () => {
  const history = analyzeHistory(run(10, [job('build', 0, 300)]),
    [run(5, [job('build', 0, 100)]), run(6, [job('build', 0, 120)])]);
  const facts = text(summaryFacts(investigateHistory(history)));
  assert.equal(facts[0], 'Compared with earlier runs: Longer than all 2 timed earlier runs. They typically differed from their median by 10 s. With so few runs, the range says little about normal variation.');
  assert.equal(facts[1], 'Changed: build: +3 m 10 s (+173%) against its median, from 2 of 2 earlier runs');
});

test('a history summary names the step that changed most, and from how many runs when fewer', () => {
  const history = analyzeHistory(run(10, [job('build', 0, 300, { steps: [step('test', 0, 280), step('lint', 0, 10)] })]), [
    run(5, [job('build', 0, 100, { steps: [step('test', 0, 80), step('lint', 0, 10)] })]),
    run(6, [job('build', 0, 120, { steps: [step('tests', 0, 100), step('lint', 0, 10)] })]),
  ]);
  const facts = text(summaryFacts(investigateHistory(history)));
  assert.equal(facts[1], 'Changed: build: +3 m 10 s (+173%) against its median, from 2 of 2 earlier runs; most in step "test" +3 m 20 s (+250%) against its median from 1 of 2 earlier runs');
  assert.match(renderHistoryMarkdownSummary(history), /most in step "test" \+3 m 20 s/);
  const same = analyzeHistory(run(10, [job('build', 0, 300, { steps: [step('test', 0, 280)] })]), [run(5, [job('build', 0, 100, { steps: [step('test', 0, 80)] })])]);
  assert.equal(text(summaryFacts(investigateHistory(same)))[1], 'Changed: build: +3 m 20 s (+200%) against its median, from 1 of 1 earlier runs; most in step "test" +3 m 20 s (+250%)');
});

test('a run on its own gets outcomes and shape, without comparison claims', () => {
  const alone = analyzeHistory(run(10, []), [], { noBaselineReason: 'No job started in this run (startup_failure), so there is nothing to compare with earlier runs.' });
  assert.deepEqual(text(summaryFacts(investigateHistory(alone))), [
    'Job outcomes: No jobs.',
  ]);
  const untimed = analyzeHistory(run(10, [{ ...job('a', 0, 10), startedAt: null }]), [], { noBaselineReason: 'None.' });
  assert.equal(text(summaryFacts(investigateHistory(untimed)))[1], 'Run shape: No job has a known start and finish. Concurrency and gaps are not shown.');
  // Short waits are left out; long ones are shown with the longest gap.
  const quick = analyzeHistory(run(10, [job('a', 8, 20), job('b', 30, 40)]), [], { noBaselineReason: 'None.' });
  assert.deepEqual(text(summaryFacts(investigateHistory(quick))).slice(1), ['Jobs at once: Up to 1.']);
  const late = analyzeHistory(run(10, [job('a', 45, 60), job('b', 70, 80), job('c', 100, 110)]), [], { noBaselineReason: 'None.' });
  assert.deepEqual(text(summaryFacts(investigateHistory(late))).slice(1), [
    'Jobs at once: Up to 1.',
    'No job running: 30 s in 2 gaps, longest 20 s from 1 m 20 s.',
    'Before the first job: 45 s.',
  ]);
  const cancelled = analyzeHistory(run(10, [job('slow', 0, 500, { conclusion: 'cancelled' })], { conclusion: 'cancelled' }), [run(5, [job('slow', 0, 100)])]);
  assert.match(text(summaryFacts(investigateHistory(cancelled)))[1], /^Changed: slow \(cancelled\): \+6 m 40 s \(\+400%\) against its median/);
  assert.equal(describeOutcomes({ total: 3, success: 0, failure: 0, cancelled: 0, timed_out: 0, skipped: 3, in_progress: 0, other: 0 }), '3 skipped');
});

test('summaries in exports escape job and step names', () => {
  const hostile = '<img src=x onerror=alert(1)>|**x**';
  const baseline = run(1, [job(hostile, 0, 10, { steps: [step(hostile, 0, 10)] })]);
  const candidate = run(2, [job(hostile, 0, 50, { steps: [step(hostile, 0, 50)] })]);
  const comparison = compareRuns(baseline, candidate);
  const markdown = renderMarkdownSummary(comparison);
  assert.match(markdown, /### What stands out/);
  assert.ok(!markdown.includes('<img') && !markdown.includes('|**x**'));
  const html = renderReport(comparison);
  assert.match(html, /<h2>What stands out<\/h2>/);
  assert.ok(!html.includes('<img'));

  const history = analyzeHistory(candidate, [baseline]);
  assert.match(renderHistoryMarkdownSummary(history), /- \*\*Compared with earlier runs:\*\* /);
  assert.ok(!renderHistoryReport(history).includes('<img'));
});

test('a spread under a second is described in words, never as milliseconds (AUDIT A7)', () => {
  const candidate = run(10, [job('build', 0, 14)]);
  const earlier = (seconds) => seconds.map((value, index) => run(index + 1, [job('build', 0, value)]));
  const first = (baselines) => text(summaryFacts(investigateHistory(analyzeHistory(candidate, baselines))))[0];
  // The public case: 10 to 18 s, most of them exactly 18 s.
  assert.equal(first(earlier([10, 18, 18, 18, 18])),
    'Compared with earlier runs: Within the range of 5 timed earlier runs. At least half of them took within a second of their median.');
  assert.equal(first(earlier([18, 18, 18])),
    'Compared with earlier runs: Shorter than all 3 timed earlier runs. They all took the same time, to within a second.');
  assert.equal(first(earlier([20])),
    'Compared with earlier runs: Shorter than the one timed earlier run. With so few runs, the range says little about normal variation.');
  for (const fact of [first(earlier([10, 18, 18, 18, 18])), first(earlier([18, 18, 18]))]) assert.doesNotMatch(fact, /\bms\b/);
});

test('a cache step that took almost no time is a possibility to check in its log, never a cause', () => {
  const steps = (deps, restore, tools) => [step('Cache deps', 0, deps), step('Restore cache', 0, restore), step('Cache tools', 0, tools)];
  const baseline = run(1, [job('build', 0, 100, { steps: steps(80, 1, 30) })]);
  const candidate = run(2, [job('build', 0, 100, { steps: steps(0, 40, 1) })]);
  const facts = text(summaryFacts(investigatePair(compareRuns(baseline, candidate)))).filter(fact => fact.startsWith('Cache step'));
  assert.deepEqual(facts, [
    'Cache step: build: "Cache deps" took under a second, against 1 m 20 s in the baseline. It may have found nothing to restore; its log says whether it did.',
    'Cache step: build: "Restore cache" took 40 s, against 1 s in the baseline. In the baseline it may have found nothing to restore; that log says whether it did. 1 more cache step like this.',
  ]);
  const history = analyzeHistory(run(10, [job('build', 0, 300, { steps: [step('Cache deps', 0, 0)] })]),
    [run(5, [job('build', 0, 100, { steps: [step('Cache deps', 0, 80)] })]), run(6, [job('build', 0, 100, { steps: [step('Cache deps', 0, 70)] })])]);
  assert.ok(text(summaryFacts(investigateHistory(history))).includes(
    'Cache step: build: "Cache deps" took under a second, against its median of 1 m 15 s from 2 of 2 earlier runs. It may have found nothing to restore; its log says whether it did.'));
  const hits = analyzeHistory(run(10, [job('build', 0, 100, { steps: [step('Cache deps', 0, 80)] })]),
    [run(5, [job('build', 0, 100, { steps: [step('Cache deps', 0, 1)] })])]);
  assert.match(text(summaryFacts(investigateHistory(hits))).join('\n'), /against its median of 1 s from 1 of 1 earlier runs\. In at least half of those runs it may have found nothing to restore\.$/m);
  assert.match(renderHistoryMarkdownSummary(history), /- \*\*Cache step:\*\* build: "Cache deps" took under a second/);

  const hostile = '<img src=x onerror=alert(1)> cache';
  const evil = (seconds) => run(seconds + 1, [job('build', 0, 100, { steps: [step(hostile, 0, seconds)] })]);
  const comparison = compareRuns(evil(80), evil(0));
  assert.match(renderMarkdownSummary(comparison), /Cache step/);
  assert.ok(!renderMarkdownSummary(comparison).includes('<img') && !renderReport(comparison).includes('<img'));
});
