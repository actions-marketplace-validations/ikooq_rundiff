import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchRun, parseRunUrl } from '../../src/github/client.js';
import { loadHistory } from '../../src/github/load.js';
import { buildHistoryShareUrl, normalizePublicRunUrl, parseShareParams } from '../../src/ui/share.js';

const url = 'https://github.com/owner/repo/actions/runs/123';
const jobUrl = `${url}/job/7`;
const time = '2026-12-01T00:00:00Z';
const run = attempt => ({ id: 123, run_attempt: attempt, workflow_id: 12, run_number: 5, name: 'CI', status: 'completed',
  conclusion: attempt === 1 ? 'failure' : 'success', run_started_at: time, created_at: time, head_branch: 'main',
  head_repository: { id: 42 }, repository: { id: 42 } });
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

/** A run whose latest attempt is `latest`; `job` answers the single-job request. */
function github(latest, job = { id: 7, run_id: 123, run_attempt: 1 }, jobStatus = 200) {
  const calls = [];
  return { calls, fetchImpl: async target => {
    const { pathname } = new URL(target);
    calls.push(pathname.replace('/repos/owner/repo/actions/', ''));
    if (pathname.includes('/actions/jobs/')) return json(job, jobStatus);
    if (pathname.includes('/workflows/')) return json({ total_count: 0, workflow_runs: [] });
    if (pathname === '/repos/owner/repo') return json({ id: 42, default_branch: 'main' });
    const attempt = Number(pathname.match(/attempts\/(\d+)/)?.[1] ?? latest);
    if (!pathname.endsWith('/jobs')) return json(run(attempt));
    return json({ total_count: 1, jobs: [{ id: 7, name: 'test', status: 'completed', conclusion: run(attempt).conclusion,
      started_at: time, completed_at: '2026-12-01T00:01:00Z', steps: [] }] });
  } };
}

test('the link GitHub gives for a pull request check is read as its run', () => {
  for (const suffix of ['', '/', '?pr=8', '#step:4:12', '?pr=8#step:4:12']) {
    assert.deepEqual(parseRunUrl(jobUrl + suffix), { repository: 'owner/repo', runId: 123, attempt: null, jobId: 7 });
  }
  for (const bad of ['/job/0', '/job/x', '/job/', '/job/7/8', '/jobs/7', '/job/9007199254740993', '/artifacts/3']) {
    assert.throws(() => parseRunUrl(url + bad), bad);
  }
});

test('a pull request link explains what to paste', () => {
  for (const page of ['', '/checks', '/files']) {
    assert.throws(() => parseRunUrl(`https://github.com/owner/repo/pull/8${page}`), /opens a pull request.*Open one of its checks/);
  }
});

test('a run with one attempt needs no extra request', async () => {
  const api = github(1);
  assert.equal((await fetchRun(jobUrl, api)).conclusion, 'failure');
  assert.deepEqual(api.calls, ['runs/123', 'runs/123/attempts/1/jobs']);
});

test('the link of a failed job opens its own attempt, not a later successful rerun', async () => {
  const api = github(2);
  const snapshot = await fetchRun(jobUrl, api);
  assert.deepEqual([snapshot.attempt, snapshot.conclusion], [1, 'failure']);
  assert.deepEqual(api.calls, ['runs/123', 'jobs/7', 'runs/123/attempts/1', 'runs/123/attempts/1/jobs']);
  const loaded = await loadHistory(jobUrl, github(2));
  assert.deepEqual([loaded.candidate.attempt, loaded.candidate.conclusion], [1, 'failure']);
  // The plain run link still means the latest attempt.
  assert.equal((await fetchRun(url, github(2))).attempt, 2);
  assert.equal((await fetchRun(jobUrl, github(2, { id: 7, run_id: 123, run_attempt: 2 }))).attempt, 2);
});

test('a job that cannot be tied to an attempt is never replaced by the latest one', async () => {
  await assert.rejects(fetchRun(jobUrl, github(2, {}, 404)), /no longer finds the linked job/);
  for (const job of [null, { id: 8, run_id: 123, run_attempt: 1 }, { id: 7, run_id: 124, run_attempt: 1 },
    { id: 7, run_id: 123, run_attempt: 3 }, { id: 7, run_id: 123, run_attempt: 0 }]) {
    await assert.rejects(fetchRun(jobUrl, github(2, job)), /inconsistent job metadata/);
  }
});

test('share links keep the job until an attempt is known', () => {
  assert.equal(normalizePublicRunUrl(`${jobUrl}?pr=8#step:4:12`), jobUrl);
  assert.equal(normalizePublicRunUrl(`${url}/attempts/2/job/7`), `${url}/attempts/2`);
  assert.equal(normalizePublicRunUrl(`${url}/workflow`), url);
  const shared = parseShareParams(new URL(buildHistoryShareUrl('https://example.org/rundiff/', `${jobUrl}?pr=8`)).search);
  assert.deepEqual([shared.candidateUrl, shared.hadInvalid], [jobUrl, false]);
});
