import test from 'node:test';
import assert from 'node:assert/strict';
import { compareRuns } from '../../src/core/compare.js';
import { createDemo } from '../../src/samples/demo.js';
import { renderHistoryMarkdownSummary, renderMarkdownSummary } from '../../src/io/markdown.js';
import { analyzeHistory } from '../../src/core/history.js';
import { createHistoryDemo } from '../../src/samples/demo.js';
import { renderHistoryReport } from '../../src/io/report.js';

const demoComparison = () => {
  const { baseline, candidate } = createDemo();
  return compareRuns(baseline, candidate);
};

test('summarizes wall time, run links, outcomes and bounded job changes deterministically', () => {
  const comparison = demoComparison();
  const before = structuredClone(comparison);
  const first = renderMarkdownSummary(comparison);
  assert.equal(first, renderMarkdownSummary(comparison));
  assert.deepEqual(comparison, before);
  assert.match(first, /Elapsed wall time:\*\* 4 m 8 s → 8 m; change \+3 m 52 s/);
  assert.match(first, /Run #101, attempt 1 \(synthetic example\)/);
  assert.doesNotMatch(first, /\]\(https:\/\/github\.com\/example\/rundiff-demo/);
  assert.ok(first.includes('| test \\(ubuntu, Node 22\\) | matched'));
  assert.match(first, /\| legacy checks \| removed/);
  assert.match(first, /success → success/);
  assert.match(first, /not the sum of parallel jobs/);
  assert.doesNotMatch(first, /cache failure|root cause:/);
});

test('history summaries and standalone report keep outcomes, unknown times and untrusted text safe', () => {
  const demo = createHistoryDemo();
  demo.candidate.conclusion = 'failure';
  demo.candidate.jobs[0].conclusion = 'failure';
  demo.candidate.jobs[0].name = '<img src=x onerror=alert(1)> | @team';
  demo.baselines[0].completedAt = null;
  const history = analyzeHistory(demo.candidate, demo.baselines, { branch: '<script>' });
  const markdown = renderHistoryMarkdownSummary(history);
  const html = renderHistoryReport(history);
  assert.match(markdown, /Candidate.*failure/);
  assert.match(markdown, /Unknown/);
  assert.match(markdown, /&lt;img/);
  assert.match(markdown, /@\u200bteam/);
  assert.doesNotMatch(markdown, /\]\(https:\/\/github\.com\/example\/rundiff-demo/);
  assert.match(html, /&lt;img/);
  assert.doesNotMatch(html, /<script|<img|https:\/\/github\.com\/example\/rundiff-demo/);
  assert.match(html, /default-src 'none'/);
});

test('escapes untrusted Markdown, HTML, line breaks, table pipes and mentions', () => {
  const comparison = demoComparison();
  comparison.jobs[0].name = '<img src=x onerror=alert(1)> | [click](javascript:alert(1))\n@everyone `code`';
  comparison.candidate.workflowName = 'CI | <script>alert(1)</script>';
  comparison.warnings.push('Bad | warning\n<script>danger</script> @team');
  comparison.baseline.url += '?token=private';
  const output = renderMarkdownSummary(comparison);
  assert.doesNotMatch(output, /<img|<script>|token=private|\n@everyone/);
  assert.match(output, /&lt;img/);
  assert.match(output, /\\\|/);
  assert.match(output, /@\u200beveryone/);
  assert.match(output, /\\\[click\\\]\\\(javascript:/);
  assert.match(output, /### Warnings/);
});

test('unknown and zero durations remain distinct; zero baseline has no percentage', () => {
  const comparison = demoComparison();
  comparison.summary = { baselineDurationMs: 0, candidateDurationMs: 1000, deltaMs: 1000, deltaPercent: null };
  comparison.jobs[0].baselineDurationMs = 0;
  comparison.jobs[0].candidateDurationMs = null;
  comparison.jobs[0].deltaMs = null;
  const output = renderMarkdownSummary(comparison);
  assert.match(output, /0 ms → 1 s; change \+1 s \(percentage unavailable\)/);
  assert.match(output, /\| 0 ms \| Unknown \| Unknown \|/);
  comparison.summary = { baselineDurationMs: null, candidateDurationMs: null, deltaMs: null, deltaPercent: null };
  assert.match(renderMarkdownSummary(comparison), /Unknown → Unknown; change Unknown/);
});

test('caps rows, warning text and total output while keeping stable ties', () => {
  const comparison = demoComparison();
  comparison.jobs = Array.from({ length: 25 }, (_, index) => ({
    name: `job ${index} ${'x'.repeat(500)}`, change: 'matched', statusChanged: false,
    baseline: { status: 'completed', conclusion: 'success' },
    candidate: { status: 'completed', conclusion: 'success' },
    baselineDurationMs: 1000, candidateDurationMs: 2000, deltaMs: 1000,
  }));
  comparison.warnings = Array.from({ length: 10 }, (_, index) => `warning ${index} ${'y'.repeat(500)}`);
  const output = renderMarkdownSummary(comparison);
  assert.equal((output.match(/\| job /g) ?? []).length, 10);
  assert.ok(output.indexOf('job 0') < output.indexOf('job 1'));
  assert.match(output, /15 more jobs omitted/);
  assert.match(output, /5 more warnings omitted/);
  assert.ok(output.length <= 12000);
});

test('refuses invalid or inconsistent run hyperlinks', () => {
  const comparison = demoComparison();
  comparison.baseline.url = 'javascript:alert(1)';
  assert.throws(() => renderMarkdownSummary(comparison));
  comparison.baseline.url = 'https://github.com/another/repo/actions/runs/101';
  assert.throws(() => renderMarkdownSummary(comparison), /inconsistent/);
  assert.throws(() => renderMarkdownSummary(null), /Compare two runs/);
});
