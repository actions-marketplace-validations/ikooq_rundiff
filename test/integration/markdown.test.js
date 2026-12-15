import test from 'node:test';
import assert from 'node:assert/strict';
import { compareRuns } from '../../src/core/compare.js';
import { createDemo } from '../../src/samples/demo.js';
import { plainText, renderHistoryMarkdownSummary, renderMarkdownSummary, safeText } from '../../src/io/markdown.js';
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
  assert.match(first, /\| Elapsed wall time \| 4 m 8 s \| 8 m \| \+3 m 52 s \(\+93\.5%\) \|/);
  assert.match(first, /\| Run \| Run #\u200b101, attempt 1 \(synthetic example\) \| Run #\u200b102, attempt 1 \(synthetic example\) \| \|/);
  assert.doesNotMatch(first, /\]\(https:\/\/github\.com\/example\/rundiff-demo/);
  assert.ok(first.includes('| test (ubuntu, Node 22) | matched'));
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
  assert.match(markdown, /\| Outcome \| success \| failure \|/);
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
  assert.match(output, /\\\[\u200bclick\\\]\(javascript:/);
  assert.match(output, /### Warnings/);
});

test('unknown and zero durations remain distinct; zero baseline has no percentage', () => {
  const comparison = demoComparison();
  comparison.summary = { baselineDurationMs: 0, candidateDurationMs: 1000, deltaMs: 1000, deltaPercent: null };
  comparison.jobs[0].baselineDurationMs = 0;
  comparison.jobs[0].candidateDurationMs = null;
  comparison.jobs[0].deltaMs = null;
  const output = renderMarkdownSummary(comparison);
  assert.match(output, /\| Elapsed wall time \| 0 ms \| 1 s \| \+1 s \(percentage unavailable\) \|/);
  assert.match(output, /\| 0 ms \| Unknown \| Unknown \|/);
  comparison.summary = { baselineDurationMs: null, candidateDurationMs: null, deltaMs: null, deltaPercent: null };
  assert.match(renderMarkdownSummary(comparison), /\| Elapsed wall time \| Unknown \| Unknown \| Unknown \|/);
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

test('keeps plain punctuation readable and escapes only what starts Markdown (AUDIT A6)', () => {
  for (const plain of ['test (ubuntu-latest, 3.11) / Run tests!', 'build_linux_x64 & test', 'Run {x}: 1.5 s', '漢字_テスト']) {
    assert.equal(safeText(plain), plain);
  }
  assert.equal(safeText('_bar_ *x* ~~s~~ `c` [a](b) a|b \\'), '\\_bar\\_ \\*x\\* \\~\\~s\\~\\~ \\`c\\` \\[\u200ba\\](b) a\\|b \\\\');
  assert.equal(safeText('&copy; <img src=x>'), '&amp;copy; &lt;img src=x&gt;');
  assert.equal(safeText('see https://evil.example and www.evil.example'), 'see https:\\/\\/evil.example and www\\.evil.example');
  for (const [line, expected] of [['# x', '\\# x'], ['- x', '\\- x'], ['+ x', '\\+ x'], ['1. x', '1\\. x'], ['2) x', '2\\) x'], ['> x', '&gt; x'], ['[ ] x', '\\[\u200b \\] x'], ['- [ ] x', '\\- \\[\u200b \\] x']]) {
    assert.equal(safeText(line), expected);
  }
  // GitHub links these through backslash escapes and notifies the issue or person.
  assert.equal(safeText('fix #12, o/r#3, GH-4, gh-5, @team, a@b.com'), 'fix #\u200b12, o/r#\u200b3, GH-\u200b4, gh-\u200b5, @\u200bteam, a@\u200bb.com');
  assert.equal(safeText('1.5 s and #hash'), '1.5 s and #hash');
});

test('closes the bypasses an independent review found', () => {
  // "_" is a word character to a regular expression, but GitHub links "a_www.example.com".
  assert.equal(safeText('a_www.example.com and _www.x.y'), 'a_www\\.example.com and \\_www\\.x.y');
  // A checkbox follows any list marker, with or without a space, escaped or not.
  for (const line of ['1. [ ] deploy', '-[ ] x', '*[ ] x', '+[x] x', '10.[X] x']) assert.match(safeText(line), /\\\[\u200b/, line);
  // Emoji codes draw an image.
  assert.equal(safeText(':shipit: and :+1: at 12:30'), ':\u200bshipit: and :\u200b+1: at 12:30');
  // Escaping must not make a field much longer than its limit.
  assert.ok(safeText('<'.repeat(300), 120).length <= 240);
  assert.equal(safeText('<'.repeat(300), 120), `${'&lt;'.repeat(59)}…`);
  // Issue, pull request and discussion paths link from the rendered text, even without a host.
  assert.equal(safeText('https://github.com/o/r/issues/1 www.github.com/o/r/pull/2 o/r/discussions/3'),
    'https:\\/\\/github.com/o/r/issues/\u200b1 www\\.github.com/o/r/pull/\u200b2 o/r/discussions/\u200b3');
  // XML cannot hold U+FFFF or half of a surrogate pair.
  assert.equal(plainText('W\uffff\ud800 \udc00x \u{1F680}'), 'W\ufffd \ufffdx \u{1F680}');
});
