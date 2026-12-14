import test from 'node:test';
import assert from 'node:assert/strict';
import { loadHistory, loadPrevious } from '../../src/github/load.js';
import { findHistoricalSuccessfulRuns } from '../../src/github/previous.js';

const url = 'https://github.com/owner/repo/actions/runs/9000';
const start = Date.parse('2026-12-01T00:00:00Z');
const at = minutes => new Date(start + minutes * 60_000).toISOString().replace('.000Z', 'Z');
const json = body => new Response(JSON.stringify(body));
// Other branches share the workflow counter, so these numbers have gaps.
const makeRun = (index, rest = {}) => ({ id: 1000 + index, name: 'CI', workflow_id: 12, head_branch: 'main',
  head_repository: { id: 42 }, run_number: index * 3 + 1, run_attempt: 1, status: 'completed', conclusion: 'success',
  created_at: at(index * 10), run_started_at: at(index * 10), ...rest });
const candidateRun = makeRun(2000, { id: 9000, conclusion: 'failure' });

/** A GitHub double that honors created ranges, pagination, and attempt paths. */
function github(history, candidate = candidateRun) {
  const calls = [];
  const runs = [candidate, ...history];
  const fetchImpl = async target => {
    const { pathname, searchParams } = new URL(target);
    calls.push(pathname + (searchParams.get('created') ? `?${searchParams.get('created')}#${searchParams.get('page')}` : ''));
    if (pathname.includes('/workflows/')) {
      const [from, to] = searchParams.get('created').split('..').map(Date.parse);
      const page = Number(searchParams.get('page'));
      const rows = history.filter(run => Date.parse(run.created_at) >= from && Date.parse(run.created_at) <= to);
      return json({ total_count: rows.length, workflow_runs: rows.slice((page - 1) * 100, page * 100) });
    }
    const run = runs.find(item => item.id === Number(pathname.match(/runs\/(\d+)/)[1]));
    if (!pathname.endsWith('/jobs')) return json(run);
    return json({ total_count: 1, jobs: [{ id: run.id * 10, name: 'test', status: 'completed', conclusion: run.conclusion,
      started_at: run.run_started_at, completed_at: new Date(Date.parse(run.run_started_at) + 60_000).toISOString(), steps: [] }] });
  };
  return { calls, fetchImpl };
}
const newestFirst = count => Array.from({ length: count }, (_, i) => makeRun(1999 - i));
const ids = runs => runs.map(run => run.runId);

test('a small history costs one metadata, one listing, and one jobs request per run', async () => {
  const api = github(newestFirst(40));
  const loaded = await loadHistory(url, api);
  assert.deepEqual(ids(loaded.baselines), [2999, 2998, 2997, 2996, 2995]);
  assert.equal(loaded.candidate.runId, 9000);
  assert.equal(loaded.baselines[0].startedAt, at(19990));
  assert.equal(api.calls.length, 8);
  assert.equal(api.calls.filter(call => /runs\/\d+(\/attempts\/\d+)?$/.test(call)).length, 1);
});

test('a long history with gaps needs two listing requests instead of every page', async () => {
  for (const count of [900, 1500]) {
    const api = github(newestFirst(count));
    const loaded = await loadHistory(url, api);
    assert.deepEqual(ids(loaded.baselines), [2999, 2998, 2997, 2996, 2995]);
    const listings = api.calls.filter(call => call.includes('/workflows/'));
    assert.deepEqual(listings.map(call => call.split('?')[1]), [
      `1970-01-01T00:00:00Z..${at(20000)}#1`, `${at(19950)}..${at(20000)}#1`,
    ]);
    assert.equal(api.calls.length, 9);
  }
});

test('narrowing finds closer runs that the first page omitted', async () => {
  const rows = newestFirst(400);
  // The two nearest successes are listed last, on page four.
  rows.push(...rows.splice(0, 2));
  const found = await findHistoricalSuccessfulRuns(url, github(rows));
  assert.deepEqual(found.baselineRuns.map(run => run.id), [2999, 2998, 2997, 2996, 2995]);
});

test('run numbers that contradict creation times force a complete search', async () => {
  for (const hiddenOnPageOne of [true, false]) {
    const rows = newestFirst(400);
    const misplaced = makeRun(100, { id: 77, run_number: candidateRun.run_number - 1 });
    rows.splice(hiddenOnPageOne ? 50 : 350, 0, misplaced);
    // Evidence inside the narrowed window must also disable the shortcut.
    if (!hiddenOnPageOne) {
      const tail = makeRun(1999, { id: 78, run_number: 4, created_at: at(19995) });
      rows.splice(300, 0, tail);
    }
    const api = github(rows);
    const found = await findHistoricalSuccessfulRuns(url, api);
    assert.equal(found.baselineRuns[0].id, 77);
    assert.ok(api.calls.length >= 6);
  }
});

test('an unfinished candidate is rejected after one request', async () => {
  const api = github(newestFirst(40), { ...candidateRun, status: 'in_progress', conclusion: null });
  await assert.rejects(loadHistory(url, api), /not finished yet/);
  assert.equal(api.calls.length, 1);
});

test('previous-run mode loads a pair in four requests and pins a rerun attempt', async () => {
  const rows = newestFirst(40);
  rows[0] = { ...rows[0], run_attempt: 3 };
  const api = github(rows);
  const loaded = await loadPrevious(url, api);
  assert.equal(loaded.baseline.runId, 2999);
  assert.equal(loaded.baseline.attempt, 3);
  assert.equal(loaded.baselineUrl, 'https://github.com/owner/repo/actions/runs/2999/attempts/3');
  assert.ok(api.calls.includes('/repos/owner/repo/actions/runs/2999/attempts/3/jobs'));
  assert.equal(api.calls.length, 4);
});
