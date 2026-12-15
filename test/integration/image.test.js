import test from 'node:test';
import assert from 'node:assert/strict';
import { compareRuns } from '../../src/core/compare.js';
import { analyzeHistory } from '../../src/core/history.js';
import { createDemo, createFailureDemo, createHistoryDemo } from '../../src/samples/demo.js';
import { axisTicks, imageSize, renderComparisonImage, renderHistoryImage } from '../../src/io/image.js';

// Everything a reader sees: text, title and description.
const words = (svg) => [...svg.matchAll(/<(text|title|desc)\b[^>]*>([^<]*)<\/\1>/g)].map((match) => match[2]).join('\n');

function secretPair() {
  const { baseline, candidate } = createDemo();
  for (const [run, id] of [[baseline, 987654321], [candidate, 987654322]]) {
    run.repository = 'secret-org/secret-repo';
    run.workflowName = 'Secret Workflow';
    run.runId = id;
    run.attempt = 3;
    run.url = `https://github.com/secret-org/secret-repo/actions/runs/${id}`;
    run.jobs.forEach((job, index) => { job.name = `secret job ${index}`; });
  }
  return compareRuns(baseline, candidate);
}

test('a comparison image shows totals and each job on one clock, deterministically', () => {
  const comparison = compareRuns(createDemo().baseline, createDemo().candidate);
  const before = structuredClone(comparison);
  const svg = renderComparisonImage(comparison);
  assert.equal(svg, renderComparisonImage(comparison));
  assert.deepEqual(comparison, before);
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="1200" height="\d+"/);
  const shown = words(svg);
  for (const expected of ['4 m 8 s', '8 m', '+3 m 52 s', '+93.5%', 'test (ubuntu, Node 22)', 'Synthetic example', 'Observed timing, not causes']) {
    assert.ok(shown.includes(expected), expected);
  }
  assert.deepEqual(imageSize(svg).width, 1200);
});

test('a failed candidate is not drawn as a speedup', () => {
  const { baseline, candidate } = createFailureDemo();
  const shown = words(renderComparisonImage(compareRuns(baseline, candidate)));
  assert.match(shown, /Failed \(failure\)/);
  assert.match(shown, /stopped early, not a speedup/);
  assert.match(shown, /Skipped/);
});

test('images escape untrusted text and contain no links, scripts or outside resources', () => {
  const comparison = secretPair();
  comparison.candidate.workflowName = 'CI "quoted" & <b>bold</b>\u0000\u202e';
  comparison.jobs[0].name = '<script>alert(1)</script>" onload="alert(2)';
  const history = createHistoryDemo();
  history.candidate.jobs[0].name = '</text><image href="https://evil.example/x.png"/>';
  for (const svg of [renderComparisonImage(comparison), renderHistoryImage(analyzeHistory(history.candidate, history.baselines, { branch: '<main>' }))]) {
    // Every tag is one this module writes.
    for (const [tag] of svg.matchAll(/<\/?[a-zA-Z][^\s>/]*/g)) assert.match(tag, /^<\/?(svg|title|desc|rect|text|line)$/, tag);
    // Outside of text, no attribute links, loads, styles or runs anything.
    assert.doesNotMatch(svg.replace(/>[^<]*</g, '><'), /href|url\(|\bon[a-z]+=|style=/);
    assert.doesNotMatch(svg, /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u202a-\u202e]/);
  }
  const shown = renderComparisonImage(comparison);
  assert.match(shown, /&lt;script&gt;alert\(1\)&lt;\/script&gt;&quot; onload=&quot;/);
  assert.match(shown, /CI &quot;quoted&quot; &amp; &lt;b&gt;bold&lt;\/b&gt;/);
});

test('hiding names leaves no repository, workflow, branch, run number or job name', () => {
  const comparison = secretPair();
  const named = words(renderComparisonImage(comparison));
  assert.match(named, /secret-org\/secret-repo/);
  assert.match(named, /987654321/);
  assert.match(named, /secret job 0/);
  const hidden = renderComparisonImage(comparison, { hideNames: true });
  assert.doesNotMatch(hidden, /secret|Secret|98765432/);
  assert.match(words(hidden), /Names and run numbers hidden[\s\S]*Job 1[\s\S]*Job 2/);

  const demo = createHistoryDemo();
  for (const run of [demo.candidate, ...demo.baselines]) {
    run.repository = 'secret-org/secret-repo';
    run.workflowName = 'Secret Workflow';
    run.url = `https://github.com/secret-org/secret-repo/actions/runs/${run.runId}`;
    run.jobs.forEach((job) => { job.name = `secret ${job.name}`; });
  }
  const history = analyzeHistory(demo.candidate, demo.baselines, { branch: 'secret-branch' });
  assert.match(words(renderHistoryImage(history)), /secret-branch/);
  assert.doesNotMatch(renderHistoryImage(history, { hideNames: true }), /secret|Secret/);
  const alone = analyzeHistory(demo.candidate, [], { branch: 'secret-branch', noBaselineReason: 'No earlier successful run on secret-branch.' });
  assert.match(words(renderHistoryImage(alone)), /No earlier successful run on secret-branch/);
  const hiddenAlone = renderHistoryImage(alone, { hideNames: true });
  assert.doesNotMatch(hiddenAlone, /secret|Secret/);
  assert.match(words(hiddenAlone), /No earlier run to compare with/);
});

test('hidden names cover imported status text, and odd characters keep the image valid', () => {
  const comparison = secretPair();
  comparison.candidate.status = 'secret status';
  comparison.baseline.conclusion = 'secret conclusion';
  const hidden = words(renderComparisonImage(comparison, { hideNames: true }));
  assert.doesNotMatch(hidden, /secret/);
  assert.match(hidden, /Unknown/);
  comparison.candidate.workflowName = 'W\uffff\ud800';
  comparison.jobs[0].name = '\udc00job';
  const svg = renderComparisonImage(comparison);
  assert.ok(svg.isWellFormed());
  assert.doesNotMatch(svg, /\uffff/);
  assert.doesNotThrow(() => encodeURIComponent(svg));
});

test('unknown times stay unknown, never zero-length bars', () => {
  const comparison = compareRuns(createDemo().baseline, createDemo().candidate);
  comparison.summary = { ...comparison.summary, candidateDurationMs: null, deltaMs: null, deltaPercent: null };
  const shown = words(renderComparisonImage(comparison));
  assert.match(shown, /Unknown/);
  assert.match(shown, /A time is unknown\./);

  const demo = createHistoryDemo();
  const history = analyzeHistory(demo.candidate, demo.baselines, { branch: 'main' });
  const typecheck = history.jobs.find((job) => job.baselineMedianMs === null);
  assert.ok(typecheck, 'the demo has a job without earlier times');
  assert.match(words(renderHistoryImage(history)), /No earlier time/);
});

test('long runs are capped at twelve rows and say how many are not shown', () => {
  const { baseline, candidate } = createDemo();
  for (const run of [baseline, candidate]) {
    const [first] = run.jobs;
    run.jobs = Array.from({ length: 20 }, (_, index) => ({ ...first, id: index + 1, name: `job ${index}`, steps: [] }));
  }
  const svg = renderComparisonImage(compareRuns(baseline, candidate));
  assert.match(words(svg), /job 11/);
  assert.doesNotMatch(words(svg), /job 12\b/);
  assert.match(words(svg), /8 more jobs not shown\./);
  assert.throws(() => renderComparisonImage(null), /Compare two runs/);
  assert.throws(() => renderHistoryImage({}), /Analyze a run history/);
});

test('the time axis uses round steps', () => {
  assert.deepEqual(axisTicks(292000), [0, 60000, 120000, 180000, 240000]);
  assert.deepEqual(axisTicks(900), [0, 200, 400, 600, 800]);
  assert.ok(axisTicks(26 * 3600000).length <= 6);
});
