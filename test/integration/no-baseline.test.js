import test from 'node:test';
import assert from 'node:assert/strict';
import { loadHistory, loadPrevious } from '../../src/github/load.js';
import { analyzeHistory } from '../../src/core/history.js';
import { renderHistoryMarkdownSummary } from '../../src/io/markdown.js';
import { renderHistoryReport } from '../../src/io/report.js';

const url = 'https://github.com/owner/repo/actions/runs/900';
const at = seconds => new Date(Date.UTC(2026, 11, 1, 0, 0, seconds)).toISOString();
const subject = { id: 900, name: 'CI', workflow_id: 12, run_number: 50, run_attempt: 1, head_branch: 'feature/new',
  head_repository: { id: 42, full_name: 'owner/repo' }, repository: { id: 42 }, status: 'completed', conclusion: 'failure',
  created_at: at(0), run_started_at: at(0) };
const job = (id, name, conclusion, end) => ({ id, name, status: 'completed', conclusion, started_at: at(1), completed_at: at(end),
  steps: [{ number: 1, name: `run ${name}`, status: 'completed', conclusion, started_at: at(1), completed_at: at(end) }] });
const jobs = [job(1, 'build', 'success', 30), job(2, 'rustfmt', 'failure', 12), job(3, 'test', 'success', 90)];

/** `listing` answers the workflow-run search: a status code or a response body. */
function github({ candidate = subject, listing = { total_count: 0, workflow_runs: [] }, headers = {} } = {}) {
  const calls = [];
  return { calls, fetchImpl: async target => {
    const { pathname } = new URL(target);
    calls.push(pathname);
    if (pathname.includes('/workflows/')) {
      return typeof listing === 'number' ? new Response('{}', { status: listing, headers }) : new Response(JSON.stringify(listing));
    }
    if (pathname === '/repos/owner/repo') return new Response(JSON.stringify({ id: 42, default_branch: 'main' }));
    return new Response(JSON.stringify(pathname.endsWith('/jobs') ? { total_count: jobs.length, jobs } : candidate));
  } };
}

test('a failed run without a baseline still shows its failure, jobs, and the reason', async () => {
  const api = github();
  const loaded = await loadHistory(url, api);
  assert.deepEqual(loaded.baselines, []);
  assert.equal(api.calls.length, 5);
  const history = analyzeHistory(loaded.candidate, loaded.baselines, loaded);
  assert.deepEqual([history.candidateDurationMs, history.baselineMedianMs, history.deltaMs, history.deltaPercent, history.sampleCount],
    [90_000, null, null, null, 0]);
  // The failure leads; the rest are ordered by duration.
  assert.deepEqual(history.jobs.map(item => item.name), ['rustfmt', 'test', 'build']);
  assert.deepEqual(history.warnings, []);
  const markdown = renderHistoryMarkdownSummary(history);
  assert.match(markdown, /No baseline:\*\* No previous successful run found/);
  assert.match(markdown, /What failed first\n\n- rustfmt \/ run rustfmt/);
  assert.doesNotMatch(markdown, /median|Unknown|Coverage/);
  const report = renderHistoryReport(history);
  assert.match(report, /No baseline:<\/strong> No previous successful run found[\s\S]*What failed first/);
  assert.doesNotMatch(report, /median|Unknown|Coverage|Earlier runs/);
});

test('a workflow GitHub does not list here is explained instead of reported as a missing run', async () => {
  const api = github({ listing: 404 });
  const loaded = await loadHistory(url, api);
  assert.match(loaded.noBaselineReason, /does not list earlier runs of this workflow/);
  assert.equal(loaded.candidate.jobs.length, 3);
  assert.equal(api.calls.length, 3);
});

test('a run whose fork was deleted is still shown', async () => {
  const loaded = await loadHistory(url, github({ candidate: { ...subject, head_repository: null } }));
  assert.match(loaded.noBaselineReason, /no identifiable head repository/);
  assert.equal(loaded.candidate.conclusion, 'failure');
});

test('outages, quota, and malformed listings stay errors instead of looking like a missing baseline', async () => {
  await assert.rejects(loadHistory(url, github({ listing: 500 })), /HTTP 500/);
  await assert.rejects(loadHistory(url, github({ listing: 403, headers: { 'x-ratelimit-remaining': '0' } })), /rate limit/);
  await assert.rejects(loadHistory(url, github({ listing: { total_count: -1 } })), /invalid workflow runs listing/);
  await assert.rejects(loadHistory(url, { fetchImpl: async () => new Response('{}', { status: 404 }) }), /Run or attempt not found/);
  await assert.rejects(loadHistory(url, github({ candidate: { ...subject, status: 'in_progress' } })), /not finished yet/);
});

test('previous-run mode points to the single-run view only when it would work', async () => {
  await assert.rejects(loadPrevious(url, github()), /No previous successful run found.*choose Compare with history/);
  await assert.rejects(loadPrevious(url, github({ candidate: { ...subject, status: 'in_progress', conclusion: null } })),
    error => /No previous successful run/.test(error.message) && !/Compare with history/.test(error.message));
});

test('an empty sample is accepted only with a reason', async () => {
  const { candidate } = await loadHistory(url, github());
  assert.throws(() => analyzeHistory(candidate, []), /between one and five/);
  assert.throws(() => analyzeHistory(candidate, [candidate], { noBaselineReason: 'x' }), /between one and five/);
});

test('hostile reasons and job names stay inert', async () => {
  const { candidate } = await loadHistory(url, github());
  candidate.jobs[0].name = '<img src=x>|';
  const history = analyzeHistory(candidate, [], { noBaselineReason: '<script>[x](javascript:1)' });
  assert.doesNotMatch(renderHistoryReport(history), /<img|<script/);
  assert.doesNotMatch(renderHistoryMarkdownSummary(history), /<img|<script|\[x\]\(javascript/);
});
