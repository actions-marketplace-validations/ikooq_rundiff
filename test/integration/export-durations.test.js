import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeHistory } from '../../src/core/history.js';
import { renderHistoryMarkdownSummary, renderMarkdownSummary } from '../../src/io/markdown.js';
import { renderHistoryReport, renderReport } from '../../src/io/report.js';
import { createDemo } from '../../src/samples/demo.js';
import { compareRuns } from '../../src/core/compare.js';

const at = seconds => new Date(Date.UTC(2026, 11, 1) + seconds * 1000).toISOString();
/** A run of one job that took `seconds`; null leaves it unfinished. */
function run(id, seconds) {
  const end = seconds === null ? null : at(seconds);
  return { schemaVersion: 1, source: 'github', repository: 'owner/repo', runId: id, attempt: 1, workflowName: 'CI',
    url: `https://github.com/owner/repo/actions/runs/${id}`, status: 'completed', conclusion: 'success',
    startedAt: at(0), completedAt: end,
    jobs: [{ id: id * 10, name: 'build', status: 'completed', conclusion: 'success', startedAt: at(0), completedAt: end, steps: [] }] };
}
const exports = (pair, history) => [renderMarkdownSummary(pair), renderReport(pair), renderHistoryMarkdownSummary(history), renderHistoryReport(history)];

test('exports show durations in the units of the page', () => {
  const baselines = [run(1, 8262), run(2, 6189), run(3, 6430)];
  const candidate = run(9, 8677);
  for (const output of exports(compareRuns(baselines[2], candidate), analyzeHistory(candidate, baselines, { branch: 'main' }))) {
    assert.match(output, /2 h 24 m 37 s/);
    assert.match(output, /1 h 47 m 10 s/);
    assert.match(output, /\+37 m 27 s/);
    assert.doesNotMatch(output, /\d\.\d\d s|NaN|8677/);
  }
});

test('short, zero, and unknown durations stay distinct in every export', () => {
  const pair = compareRuns(run(1, 0), run(2, null));
  const history = analyzeHistory(run(9, 4.5), [run(1, 0), run(2, 0.25), run(3, 61)], { branch: 'main' });
  const [markdown, report] = exports(pair, history);
  assert.match(markdown, /\| Elapsed wall time \| 0 ms \| Unknown \| Unknown \|/);
  assert.match(report, /0 ms → Unknown/);
  for (const output of exports(pair, history).slice(2)) {
    assert.match(output, /4\.5 s/);
    assert.match(output, /250 ms/);
    assert.match(output, /1 m 1 s/);
  }
});

test('the HTML report never prints a broken duration', () => {
  const pair = createDemo().comparison ?? compareRuns(createDemo().baseline, createDemo().candidate);
  pair.summary = { ...pair.summary, baselineDurationMs: undefined, candidateDurationMs: -5000, deltaMs: Number.NaN };
  const output = renderReport(pair);
  assert.match(output, /Run elapsed time: Unknown → Unknown \(—\)/);
  assert.doesNotMatch(output, /NaN|undefined|-5/);
});
