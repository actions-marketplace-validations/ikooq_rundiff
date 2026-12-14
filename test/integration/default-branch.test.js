import test from 'node:test';
import assert from 'node:assert/strict';
import { loadHistory, loadPrevious } from '../../src/github/load.js';
import { analyzeHistory } from '../../src/core/history.js';
import { renderHistoryMarkdownSummary } from '../../src/io/markdown.js';
import { renderHistoryReport } from '../../src/io/report.js';

const url = 'https://github.com/owner/repo/actions/runs/900';
const base = { id: 42, full_name: 'owner/repo' };
const fork = { id: 77, full_name: 'contributor/repo' };
const at = minutes => new Date(Date.parse('2026-12-01T00:00:00Z') + minutes * 60_000).toISOString();
const run = (id, number, rest = {}) => ({ id, name: 'CI', workflow_id: 12, run_number: number, run_attempt: 1,
  head_branch: 'main', head_repository: base, repository: { id: 42 }, status: 'completed', conclusion: 'success',
  created_at: at(number), run_started_at: at(number), ...rest });
const candidate = run(900, 50, { head_branch: 'feature/new' });

function github(runs, { subject = candidate, repositoryId = 42 } = {}) {
  const calls = [];
  const json = body => new Response(JSON.stringify(body));
  return { calls, fetchImpl: async target => {
    const { pathname, searchParams } = new URL(target);
    const branch = searchParams.get('branch');
    calls.push(branch ? `list ${branch}` : pathname);
    if (pathname === '/repos/owner/repo') return json({ id: repositoryId, default_branch: 'main' });
    if (branch) {
      const rows = runs.filter(item => item.head_branch === branch);
      return json({ total_count: rows.length, workflow_runs: rows });
    }
    const found = [subject, ...runs].find(item => item.id === Number(pathname.match(/runs\/(\d+)/)[1]));
    if (!pathname.endsWith('/jobs')) return json(found);
    return json({ total_count: 1, jobs: [{ id: found.id, name: 'test', status: 'completed', conclusion: 'success',
      started_at: found.run_started_at, completed_at: new Date(Date.parse(found.run_started_at) + 60_000).toISOString(), steps: [] }] });
  } };
}

test('a new branch uses the default branch and says so in every output', async () => {
  const api = github([run(1, 40), run(2, 41), run(3, 51), run(4, 42, { head_repository: fork })]);
  const loaded = await loadHistory(url, api);
  assert.deepEqual(loaded.baselines.map(item => item.runId), [2, 1]);
  assert.equal(loaded.branch, 'main');
  assert.match(loaded.branchNote, /feature\/new has no usable earlier success.*comes from main/);
  assert.equal(api.calls.length, 7);
  const history = analyzeHistory(loaded.candidate, loaded.baselines, loaded);
  assert.equal(history.warnings[0], loaded.branchNote);
  assert.match(renderHistoryMarkdownSummary(history), /Baseline branch:\*\* main[\s\S]*Different branches/);
  assert.match(renderHistoryReport(history), /Baseline branch:<\/strong> main[\s\S]*Different branches/);
});

test('one success on the candidate branch prevents the fallback', async () => {
  const api = github([run(1, 40), run(2, 41, { head_branch: 'feature/new' })]);
  const loaded = await loadHistory(url, api);
  assert.deepEqual(loaded.baselines.map(item => item.runId), [2]);
  assert.equal(loaded.branchNote, null);
  assert.ok(!api.calls.includes('/repos/owner/repo') && !api.calls.includes('list main'));
});

test('a fork branch named like the default branch is compared with the base repository and labeled', async () => {
  const subject = run(900, 50, { head_repository: fork });
  const loaded = await loadPrevious(url, github([run(1, 40)], { subject }));
  assert.equal(loaded.baseline.runId, 1);
  assert.match(loaded.branchNote, /contributor:main has no usable earlier success.*from main/);
});

test('the default branch itself and an empty default branch keep clear reasons', async () => {
  const own = github([], { subject: run(900, 50) });
  assert.match((await loadHistory(url, own)).noBaselineReason, /on this branch\. Compare/);
  assert.equal(own.calls.filter(call => call.startsWith('list')).length, 1);
  assert.match((await loadHistory(url, github([]))).noBaselineReason, /on this branch or the default branch/);
  assert.match((await loadHistory(url, github([run(1, 40, { run_attempt: 2 })]))).noBaselineReason, /only as reruns/);
  await assert.rejects(loadHistory(url, github([run(1, 40)], { repositoryId: 43 })), /invalid repository metadata/);
});

test('both branch searches share one request limit', async () => {
  const api = github([]);
  let listings = 0;
  const fetchImpl = async target => {
    if (!target.includes('/workflows/')) return api.fetchImpl(target);
    listings++;
    const own = target.includes('feature');
    // The own-branch search ends empty; the default branch never stops splitting.
    const rows = own ? [] : Array.from({ length: 100 }, (_, i) => run(1000 + i, 1000 + i));
    return new Response(JSON.stringify({ total_count: own ? 0 : 1000, workflow_runs: rows }));
  };
  assert.match((await loadHistory(url, { fetchImpl })).noBaselineReason, /request limit/);
  assert.equal(listings, 24);
});

test('long branch names keep the whole note within the Markdown warning limit', async () => {
  const subject = { ...candidate, head_branch: 'x'.repeat(250) };
  const { branchNote } = await loadHistory(url, github([run(1, 40)], { subject }));
  assert.ok(branchNote.length <= 220);
  assert.match(branchNote, /different jobs\.$/);
});
