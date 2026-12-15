import test from 'node:test';
import assert from 'node:assert/strict';
import { describeFailures, stoppedEarly, stoppedEarlyWarning } from '../../src/core/outcome.js';
import { compareRuns } from '../../src/core/compare.js';
import { analyzeHistory } from '../../src/core/history.js';
import { renderHistoryMarkdownSummary, renderMarkdownSummary } from '../../src/io/markdown.js';
import { renderHistoryReport, renderReport } from '../../src/io/report.js';
import { describeDelta, summarizeChange } from '../../src/ui/format.js';

const at = seconds => new Date(Date.UTC(2026, 11, 1, 0, 0, seconds)).toISOString();
const timed = (conclusion, start, end) => ({ status: 'completed', conclusion, startedAt: at(start), completedAt: at(end) });
const step = (name, conclusion, number = 1) => ({ number, name, ...timed(conclusion, 0, 1) });
const job = (id, name, conclusion, end, steps = []) => ({ id, name, ...timed(conclusion, 0, end), steps });
const run = (runId, conclusion, end, jobs) => ({ schemaVersion: 1, repository: 'owner/repo', workflowName: 'CI', runId, attempt: 1,
  url: `https://github.com/owner/repo/actions/runs/${runId}/attempts/1`, ...timed(conclusion, 0, end), jobs });
const passed = id => run(id, 'success', 1459, [job(id * 10, 'fmt', 'success', 40), job(id * 10 + 1, 'test', 'success', 1459)]);
// Listed out of order, as GitHub may return them: the report job is last to finish.
const failed = run(9, 'failure', 86, [
  job(91, 'all checks', 'failure', 86, [step('exit 1', 'failure')]),
  job(92, 'fmt', 'failure', 10, [step('checkout', 'success', 1), step('rustfmt --check', 'failure', 2)]),
  job(93, 'test', 'cancelled', 80, [step('cargo test', 'cancelled')]),
]);

test('only the shorter unsuccessful side makes a difference incomparable', () => {
  const ok = { conclusion: 'success' };
  const bad = { conclusion: 'failure' };
  assert.equal(stoppedEarly(-10, ok, bad), true);
  assert.equal(stoppedEarly(10, bad, ok), true);
  // A failed run that took longer really did take longer.
  assert.equal(stoppedEarly(10, ok, bad), false);
  assert.equal(stoppedEarly(-10, bad, ok), false);
  assert.equal(stoppedEarly(-10, ok, ok), false);
  for (const delta of [0, null, NaN]) assert.equal(stoppedEarly(delta, bad, bad), false);
  assert.match(stoppedEarlyWarning(10, bad, ok), /baseline run did not succeed.*not a slowdown/);
});

test('failures are ordered by finish time with the failed step and a log link', () => {
  const result = describeFailures(failed);
  assert.deepEqual(result.items.map(item => [item.name, item.step, item.elapsedMs]),
    [['fmt', 'rustfmt --check', 10_000], ['all checks', 'exit 1', 86_000]]);
  assert.equal(result.items[0].url, 'https://github.com/owner/repo/actions/runs/9/job/92');
  assert.equal(result.otherCancelled, 1);
});

test('cancelled runs, runs without jobs, and successful runs are told apart', () => {
  const cancelled = describeFailures(run(8, 'cancelled', 20, [job(81, 'test', 'cancelled', 20, [step('cargo test', 'cancelled')])]));
  assert.deepEqual([cancelled.items[0].conclusion, cancelled.items[0].step, cancelled.otherCancelled], ['cancelled', 'cargo test', 0]);
  const empty = describeFailures(run(7, 'failure', 0, []));
  assert.deepEqual([empty.unsuccessful, empty.noJobs, empty.items.length], [true, true, 0]);
  const fine = describeFailures(run(6, 'success', 20, [job(61, 'optional', 'cancelled', 5), job(62, 'test', 'success', 20)]));
  assert.deepEqual([fine.unsuccessful, fine.items.length], [false, 0]);
  const unknown = describeFailures(run(5, 'failure', 20, [{ ...job(51, 'a', 'failure', 1), completedAt: null }, job(52, 'b', 'failure', 9)]));
  assert.deepEqual(unknown.items.map(item => [item.name, item.step, item.elapsedMs]), [['b', null, 9000], ['a', null, null]]);
});

test('a run without jobs says why from its own conclusion, on the page and in both exports', async () => {
  const { renderFailures } = await import('../../src/ui/sections.js');
  const { withDocument } = await import('../ui/fake-dom.js');
  const texts = (node, output = []) => { if (node?.textContent) output.push(node.textContent); for (const child of node?.children ?? []) texts(child, output); return output; };
  const expected = {
    action_required: /waiting for approval \(Action required\).*No job has started\./,
    startup_failure: /the workflow failed to start \(Startup failure\)\. The run page on GitHub shows the reason\./,
    failure: /GitHub lists no jobs for this run, so it ended before any job started\./,
  };
  for (const [conclusion, reason] of Object.entries(expected)) {
    const empty = run(70, conclusion, 0, []);
    assert.match(describeFailures(empty).noJobsReason, reason);
    const page = texts(withDocument(() => renderFailures(empty, 'u'))).join(' ');
    assert.match(page, /Why no job ran/);
    assert.match(page, reason);
    const pair = compareRuns(passed(1), empty);
    assert.match(renderMarkdownSummary(pair), new RegExp(`### Why no job ran\\n\\n[^\\n]*${reason.source}`));
    assert.match(renderReport(pair), new RegExp(`<h2>Why no job ran</h2><p>[^<]*${reason.source}`));
  }
  assert.equal(describeFailures(passed(1)).noJobsReason, null);
  // The warnings say why there is no time, instead of calling it unknown. Like normalizeRun,
  // these runs have no completion time when no job finished.
  const untimedRun = (...args) => ({ ...run(...args), completedAt: null });
  const empty = untimedRun(72, 'action_required', 0, []);
  assert.ok(compareRuns(passed(1), empty).warnings.includes('The candidate run has no jobs, so it has no elapsed time.'));
  assert.ok(compareRuns(empty, passed(1)).warnings.includes('The baseline run has no jobs, so it has no elapsed time.'));
  assert.ok(analyzeHistory(empty, [passed(1)], { branch: 'main' }).warnings
    .includes('The candidate run has no jobs, so it has no elapsed time and no run-level change is calculated.'));
  const skipped = untimedRun(73, 'skipped', 0, [{ ...job(731, 'deploy', 'skipped', 0), startedAt: null, completedAt: null }]);
  assert.ok(compareRuns(passed(1), skipped).warnings.includes('The candidate run skipped every job, so it has no elapsed time.'));
  const untimed = untimedRun(74, 'success', 0, [{ ...job(741, 'test', 'success', 5), completedAt: null }]);
  assert.ok(compareRuns(passed(1), untimed).warnings.includes('Candidate run duration is unknown.'));
  assert.equal(describeFailures(run(71, 'skipped', 0, [])).unsuccessful, false);
  assert.doesNotMatch(renderMarkdownSummary(compareRuns(passed(1), run(71, 'skipped', 0, []))), /Why no job ran/);
});

test('a run in which no job ran says so in every figure and export, not Unknown', async () => {
  const { renderHistory } = await import('../../src/ui/history-view.js');
  const { withDocument } = await import('../ui/fake-dom.js');
  const { renderComparisonImage, renderHistoryImage } = await import('../../src/io/image.js');
  const texts = (node, output = []) => { if (node?.textContent) output.push(node.textContent); for (const child of node?.children ?? []) texts(child, output); return output; };
  const untimedRun = (...args) => ({ ...run(...args), completedAt: null });
  const empty = untimedRun(80, 'action_required', 0, []);
  const skipped = untimedRun(81, 'skipped', 0, [{ ...job(811, 'deploy', 'skipped', 0), startedAt: null, completedAt: null }]);
  const untimed = untimedRun(82, 'success', 0, [{ ...job(821, 'test', 'success', 5), completedAt: null }]);

  const expected = [[passed(1), empty, 'candidate', 'No jobs', 'has no jobs'], [empty, passed(1), 'baseline', 'No jobs', 'has no jobs'],
    [passed(1), skipped, 'candidate', 'Every job skipped', 'skipped every job']];
  for (const [baseline, candidate, side, label, reason] of expected) {
    const pair = compareRuns(baseline, candidate);
    const summary = summarizeChange(pair.summary, false, false, pair);
    assert.equal(summary[side], label);
    assert.equal(summary.change, '—');
    assert.equal(summary.qualifier, 'No time to compare');
    assert.equal(summary.sentence, `Wall-clock change is not calculated: the ${side} run ${reason}.`);
    const cells = side === 'candidate' ? `[^|]+ \\| ${label}` : `${label} \\| [^|]+`;
    assert.match(renderMarkdownSummary(pair), new RegExp(`\\| Elapsed wall time \\| ${cells} \\| — \\|`));
    assert.match(renderReport(pair), new RegExp(`Run elapsed time: [^<]*${label}[^<]*\\(—\\)`));
    const image = renderComparisonImage(pair);
    assert.match(image, new RegExp(`>${label}<`));
    assert.match(image, /No time to compare\./);
    assert.match(image, /change not calculated\./);
    assert.doesNotMatch(image, /Unknown|A time is unknown/);
  }
  // A time GitHub left out is still unknown.
  const unknown = compareRuns(passed(1), untimed);
  assert.equal(summarizeChange(unknown.summary, false, false, unknown).candidate, 'Unknown');
  assert.equal(summarizeChange(unknown.summary, false, false, unknown).change, 'Unknown');
  assert.match(renderMarkdownSummary(unknown), /\| Elapsed wall time \| [^|]+ \| Unknown \| Unknown \|/);

  // History: the figures, the chart, the job table, and both exports.
  const history = analyzeHistory(skipped, [passed(1), passed(2)], { branch: 'main' });
  const figures = withDocument(() => renderHistory(history, { uid: 'u' }));
  const page = texts(figures).join(' ');
  for (const figure of figures.querySelectorAll('.figure')) assert.doesNotMatch(texts(figure).join(' '), /Unknown/);
  assert.match(page, /Every job skipped/);
  assert.match(texts([...figures.querySelectorAll('.history-point')].at(-1)).join(' '), /^Candidate Every job skipped/);
  assert.match(page, /No time to compare/);
  assert.match(page, /The candidate run skipped every job, so it has no time to place among 2 timed earlier runs\./);
  assert.doesNotMatch(page, /Candidate time unknown/);
  assert.match(page, /Candidate skipped · Median — · Candidate — · — · 0\/2 baseline runs/);
  const markdown = renderHistoryMarkdownSummary(history);
  assert.match(markdown, /\| Elapsed time \| [^|]+ \| Every job skipped \| — \|/);
  assert.match(markdown, /\| deploy \| skipped \| — \| — \| — \| 0\/2 \|/);
  assert.match(markdown, /no time to place among 2 timed earlier runs/);
  const report = renderHistoryReport(history);
  assert.match(report, /candidate Every job skipped; observed change —/);
  assert.match(report, /<td>skipped<\/td><td>—<\/td><td>—<\/td><td>—<\/td><td>0\/2<\/td>/);
  const historyImage = renderHistoryImage(history);
  assert.match(historyImage, />Every job skipped</);
  assert.match(historyImage, /change not calculated\./);
  const alone = analyzeHistory(empty, [], { noBaselineReason: 'No job started in this run (action_required), so there is nothing to compare with earlier runs.' });
  assert.match(texts(withDocument(() => renderHistory(alone, { uid: 'u' }))).join(' '), /Elapsed time No jobs/);
  assert.match(renderHistoryMarkdownSummary(alone), /- \*\*Elapsed time:\*\* No jobs\./);
  assert.match(renderHistoryReport(alone), /<p>Elapsed time: No jobs\.<\/p>/);
  assert.match(renderHistoryImage(alone), /Candidate No jobs; no earlier run to compare with\./);
});

test('a failed run is never described as faster and every export names the first failure', () => {
  const pair = compareRuns(passed(1), failed);
  const history = analyzeHistory(failed, [passed(1), passed(2), passed(3)], { branch: 'main' });
  for (const result of [pair, history]) assert.match(result.warnings[0], /did not succeed \(failure\).*not a speedup/);
  const summary = summarizeChange(pair.summary, true);
  assert.equal(summary.tone, 'neutral');
  assert.equal(summary.qualifier, 'Not a speedup');
  assert.doesNotMatch(`${summary.sentence} ${describeDelta(-5, -50, true).text}`, /faster/);
  for (const output of [renderMarkdownSummary(pair), renderHistoryMarkdownSummary(history)]) {
    assert.match(output, /What failed first\n\n- fmt \/ rustfmt --check — failure after 10 s \(\[log\]\(https:\/\/github\.com\/owner\/repo\/actions\/runs\/9\/job\/92\)\)/);
  }
  for (const output of [renderReport(pair), renderHistoryReport(history)]) {
    assert.match(output, /What failed first[\s\S]*<strong>fmt<\/strong> \/ rustfmt --check — failure after 10 s/);
  }
  const clean = compareRuns(passed(1), passed(2));
  assert.doesNotMatch(renderMarkdownSummary(clean) + renderReport(clean), /What failed first/);
});

test('hostile failure names stay inert and within the Markdown size limit', () => {
  const hostile = run(9, 'failure', 50, Array.from({ length: 30 }, (_, i) =>
    job(900 + i, `${i}${'&'.repeat(300)}<img src=x>`, 'failure', i + 1, [step(`[x](javascript:1)${'&'.repeat(300)}`, 'failure')])));
  const pair = compareRuns(passed(1), hostile);
  const history = analyzeHistory(hostile, [passed(1)], { branch: '&'.repeat(300) });
  for (const output of [renderMarkdownSummary(pair), renderHistoryMarkdownSummary(history)]) {
    assert.doesNotMatch(output, /<img|\[x\]\(javascript/);
    assert.match(output, /25 more not shown/);
  }
  assert.doesNotMatch(renderReport(pair), /<img/);
});

test('an imported repository name cannot inject a link', () => {
  // A synthetic run URL skips the check that the URL and repository agree.
  const imported = { ...failed, repository: 'x/y) [click](https://evil.example', url: 'https://github.com/example/rundiff-demo/actions/runs/9' };
  assert.ok(describeFailures(imported).items.every(item => item.url === null));
  const pair = compareRuns(passed(1), imported);
  assert.doesNotMatch(renderMarkdownSummary(pair), /\]\(https:\/\/evil|\[log\]/);
  assert.match(renderReport(pair), /What failed first/);
});
