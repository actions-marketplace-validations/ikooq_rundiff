import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeRun, checkComparison, checkHistory, checkOutputs, classifyError, createGhFetch, parseGhResponse, pickRuns, refusalKey, summarize, checkBudget }
  from '../../scripts/validate-public.js';
import { fetchRun } from '../../src/github/client.js';
import { NoBaselineError } from '../../src/github/previous.js';
import { compareRuns } from '../../src/core/compare.js';
import { analyzeHistory } from '../../src/core/history.js';
import { createDemo, createHistoryDemo } from '../../src/samples/demo.js';

const http = (status, body, headers = {}) => [`HTTP/2.0 ${status} X`, ...Object.entries(headers).map(([name, value]) => `${name}: ${value}`), '', typeof body === 'string' ? body : JSON.stringify(body)].join('\r\n');

test('gh output becomes the response a browser would get', async () => {
  const ok = parseGhResponse(http(200, { id: 7 }, { 'X-RateLimit-Remaining': '4990', 'Content-Type': 'application/json' }));
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('x-ratelimit-remaining'), '4990');
  assert.deepEqual(await ok.json(), { id: 7 });
  const missing = parseGhResponse(http(404, { message: 'Not Found' }).replaceAll('\r\n', '\n'));
  assert.equal(missing.status, 404);
  assert.equal(missing.ok, false);
  assert.equal(parseGhResponse(http(204, '')).body, null);
  assert.equal(parseGhResponse('error connecting to api.github.com'), null);
  assert.equal(parseGhResponse(''), null);
});

test('the gh fetch reaches only api.github.com with GET, and fails like a browser without an answer', async () => {
  const calls = [];
  const fetchImpl = createGhFetch({ run: async args => { calls.push(args); return { stdout: http(200, { ok: true }), stderr: '' }; } });
  await fetchImpl('https://api.github.com/repos/o/r/actions/runs/5/attempts/1/jobs?per_page=100&page=2', { headers: { Accept: 'application/vnd.github+json' } });
  assert.equal(calls[0].at(-1), 'repos/o/r/actions/runs/5/attempts/1/jobs?per_page=100&page=2');
  assert.ok(calls[0].includes('accept: application/vnd.github+json'));
  assert.deepEqual(calls[0].slice(0, 4), ['api', '--include', '--method', 'GET']);
  await assert.rejects(fetchImpl('https://example.com/repos/o/r'), TypeError);
  await assert.rejects(fetchImpl('https://api.github.com/repos/o/r', { method: 'POST' }), TypeError);
  assert.equal(calls.length, 1);
  const offline = createGhFetch({ run: async () => ({ stdout: '', stderr: 'could not resolve host' }) });
  await assert.rejects(offline('https://api.github.com/x'), /no HTTP answer: could not resolve host/);
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(fetchImpl('https://api.github.com/x', { signal: controller.signal }), { name: 'AbortError' });
});

test('RunDiff\'s client reads runs and its own errors through the gh fetch', async () => {
  const run = { id: 5, name: 'CI', workflow_id: 1, run_attempt: 1, status: 'completed', conclusion: 'success', run_started_at: '2026-12-01T00:00:00Z' };
  const jobs = { total_count: 1, jobs: [{ id: 50, name: 'test', status: 'completed', conclusion: 'success', started_at: '2026-12-01T00:00:00Z', completed_at: '2026-12-01T00:01:00Z', steps: [] }] };
  const fetchImpl = createGhFetch({ run: async args => ({ stdout: http(200, args.at(-1).endsWith('/jobs?per_page=100&page=1') ? jobs : run), stderr: '' }) });
  const snapshot = await fetchRun('https://github.com/o/r/actions/runs/5', { fetchImpl });
  assert.equal(snapshot.jobs[0].name, 'test');
  assert.equal(snapshot.completedAt, '2026-12-01T00:01:00.000Z');
  const gone = createGhFetch({ run: async () => ({ stdout: http(404, { message: 'Not Found' }), stderr: 'gh: Not Found (HTTP 404)' }) });
  await assert.rejects(fetchRun('https://github.com/o/r/actions/runs/5', { fetchImpl: gone }), /Run or attempt not found/);
  const limited = createGhFetch({ run: async () => ({ stdout: http(403, { message: 'API rate limit exceeded' }, { 'X-RateLimit-Remaining': '0' }), stderr: '' }) });
  const error = await fetchRun('https://github.com/o/r/actions/runs/5', { fetchImpl: limited }).catch(caught => caught);
  assert.equal(classifyError(error), 'rate-limit');
});

test('the sample takes each kind of run once, then other workflows, then the newest', () => {
  const run = (id, rest) => ({ id, workflow_id: 1, event: 'push', conclusion: 'success', run_attempt: 1, ...rest });
  const runs = [run(1), run(2), run(3, { conclusion: 'failure' }), run(4, { event: 'pull_request' }), run(5, { run_attempt: 2, conclusion: 'failure' }),
    run(6, { conclusion: 'cancelled' }), run(7, { workflow_id: 2 }), run(8, { workflow_id: 2 })];
  assert.deepEqual(pickRuns(runs, 5).map(item => item.id), [1, 4, 3, 5, 6]);
  assert.deepEqual(pickRuns(runs, 7).map(item => item.id), [1, 4, 3, 5, 6, 7, 2]);
  assert.deepEqual(pickRuns(runs, 2).map(item => item.id), [1, 4]);
  assert.deepEqual(pickRuns([run(1), run(2)], 5).map(item => item.id), [1, 2]);
});

test('only refusals written for a reader count as explained', () => {
  assert.equal(classifyError(new Error('No earlier successful run of this workflow was found.')), 'refused');
  assert.equal(classifyError(new NoBaselineError('none')), 'refused');
  assert.equal(classifyError(new TypeError('Cannot read properties of undefined (reading \'jobs\')')), 'unexplained');
  assert.equal(classifyError(new RangeError('Invalid time value')), 'unexplained');
  assert.equal(classifyError('a string'), 'unexplained');
  assert.equal(classifyError(Object.assign(new Error('limit'), { kind: 'rate-limit' })), 'rate-limit');
  assert.equal(classifyError(new DOMException('late', 'TimeoutError')), 'timeout');
  assert.equal(refusalKey('Could not load the previous successful run #49543093948: gone'), 'Could not load the previous successful run N: gone');
});

test('a comparison that loses a job or a step, or miscounts a change, is reported', () => {
  const { baseline, candidate } = createDemo();
  const clean = compareRuns(baseline, candidate);
  assert.deepEqual(checkComparison(clean), []);
  const lost = structuredClone(clean);
  lost.jobs = lost.jobs.filter(row => row.name !== 'lint');
  assert.match(checkComparison(lost).join(), /jobs: 2 rows show 3 baseline items/);
  const step = structuredClone(clean);
  step.jobs[0].steps.pop();
  assert.match(checkComparison(step).join(), /steps of "test \(ubuntu, Node 22\)"/);
  const wrong = structuredClone(clean);
  wrong.summary.deltaMs += 1000;
  wrong.jobs[0].candidateDurationMs = Number.NaN;
  assert.deepEqual(checkComparison(wrong).slice(0, 3), ['run change is not candidate minus baseline',
    'jobs "test (ubuntu, Node 22)": a duration is not null or a non-negative number', 'jobs "test (ubuntu, Node 22)": change is not candidate minus baseline']);
  const late = structuredClone(clean);
  late.candidate.completedAt = '2099-01-01T00:00:00Z';
  assert.deepEqual(checkComparison(late), []);
});

test('a history whose median, counts, or job list do not add up is reported', () => {
  const { candidate, baselines, branch } = createHistoryDemo();
  const history = analyzeHistory(candidate, baselines, { branch });
  assert.deepEqual(checkHistory(history), []);
  const alone = analyzeHistory(candidate, [], { noBaselineReason: 'No earlier successful run.' });
  assert.deepEqual(checkHistory(alone), []);
  const broken = structuredClone(history);
  broken.baselineMedianMs = broken.baselineMaxMs + 1;
  broken.jobs.pop();
  broken.sampleRuns[0].durationMs = -1;
  assert.deepEqual(checkHistory(broken).slice(0, 3), ['a sample run has an impossible duration or is the candidate',
    'median is not within the sample', 'change is not candidate minus median']);
  assert.match(checkHistory(broken).join(), /job list does not show each candidate job name once/);
});

test('outputs with lost values, active content, revealed names, or a token are reported', () => {
  assert.deepEqual(checkOutputs({ texts: ['Took 4 m 8 s.'], html: ['<p>&lt;script&gt;</p>'] }), []);
  assert.deepEqual(checkOutputs({ texts: ['Took NaN s.'] }), ['output contains "NaN"']);
  assert.deepEqual(checkOutputs({ texts: ['Job undefined-check took 4 s.'], names: ['undefined-check'] }), []);
  assert.deepEqual(checkOutputs({ texts: ['[object Object]'] }), ['output contains "[object Object]"']);
  assert.deepEqual(checkOutputs({ html: ['<p onclick="x()">'] }), ['HTML report contains "onclick="']);
  assert.deepEqual(checkOutputs({ html: ['<a href="javascript:x">'] }), ['HTML report contains "javascript:"']);
  assert.deepEqual(checkOutputs({ hiddenImages: ['<text>Job 1</text><text>acme/a &amp; b</text>'], hidden: ['acme/a & b', 'ab'] }),
    ['image with hidden names shows "acme/a & b"']);
  // RunDiff's own words are not a workflow's name, even when they are the same.
  assert.deepEqual(checkOutputs({ hiddenImages: ['<text>RunDiff comparison</text><text>Baseline</text>'], hidden: ['RunDiff', 'Baseline'] }), []);
  assert.deepEqual(checkOutputs({ texts: [`token ghp_${'a'.repeat(36)}`] }), ['output contains something shaped like a GitHub token']);
});

test('one run is analyzed both ways, as the page would, and summarized', async () => {
  const at = minutes => new Date(Date.parse('2026-12-01T00:00:00Z') + minutes * 60_000).toISOString();
  const run = (id, minutes, rest = {}) => ({ id, name: 'CI', workflow_id: 3, head_branch: 'main', event: 'push', run_number: id, run_attempt: 1,
    repository: { id: 42 }, head_repository: { id: 42, full_name: 'o/r' },
    status: 'completed', conclusion: 'success', created_at: at(minutes), run_started_at: at(minutes), ...rest });
  const runs = [run(9000, 100, { conclusion: 'failure' }), run(8999, 80), run(8998, 60)];
  const jobs = (item, length) => ({ total_count: 2, jobs: ['build', 'test'].map((name, index) => ({ id: item.id * 10 + index, name, status: 'completed',
    conclusion: index ? item.conclusion : 'success', started_at: item.run_started_at, completed_at: at(Date.parse(item.run_started_at) / 60_000 - Date.parse('2026-12-01T00:00:00Z') / 60_000 + length + index), steps: [] })) });
  const answer = target => {
    const { pathname } = new URL(`https://api.github.com/${target}`);
    if (pathname === '/repos/o/r') return { id: 42, default_branch: 'main' };
    if (pathname.includes('/workflows/')) return { total_count: 2, workflow_runs: runs.slice(1) };
    const item = runs.find(candidate => candidate.id === Number(pathname.match(/runs\/(\d+)/)[1]));
    return pathname.endsWith('/jobs') ? jobs(item, item.id === 9000 ? 9 : 4) : item;
  };
  const fetchImpl = createGhFetch({ run: async args => ({ stdout: http(200, answer(args.at(-1))), stderr: '' }) });
  const result = await analyzeRun('https://github.com/o/r/actions/runs/9000', { fetchImpl });
  assert.equal(result.modes.previous.outcome, 'result');
  assert.equal(result.modes.previous.deltaMs, 5 * 60_000);
  assert.equal(result.modes.history.outcome, 'result');
  assert.equal(result.modes.history.discovered, 2);
  assert.ok(result.modes.previous.requests > 0 && result.modes.history.requests > 0);
  const missing = await analyzeRun('https://github.com/o/r/actions/runs/9000', {
    fetchImpl: createGhFetch({ run: async () => ({ stdout: http(404, { message: 'Not Found' }), stderr: '' }) }) });
  assert.equal(missing.modes.previous.outcome, 'refused');
  const report = summarize([result, missing]);
  assert.match(report, /2 runs from 1 repository,/);
  assert.match(report, /\| previous \| 1 \| 1 \| 0 \| 0 \| 0 \|/);
  assert.match(report, /## Unexplained\n\nNone\./);
  assert.match(report, /1 × previous · Run or attempt not found\. This version supports public repositories only\. \(for example https:\/\/github\.com\/o\/r\/actions\/runs\/9000\)/);
  assert.match(report, /1 × history · Run or attempt not found/);
});

test('the budget check: a known result, finite or null numbers, never a failure by default', async () => {
  const { evaluateBudget } = await import('../../src/core/budgets.js');
  const { analyzeHistory } = await import('../../src/core/history.js');
  const { createHistoryDemo } = await import('../../src/samples/demo.js');
  const demo = createHistoryDemo();
  const good = evaluateBudget(analyzeHistory(demo.candidate, demo.baselines));
  assert.deepEqual(checkBudget(good), []);
  assert.deepEqual(checkBudget({ ...good, result: 'maybe' }), ['budget: unknown result maybe']);
  assert.deepEqual(checkBudget({ ...good, measurements: { ...good.measurements, changeMs: NaN } }), ['budget: changeMs is NaN']);
  assert.ok(checkBudget({ ...good, shouldFail: true }).includes('budget: shouldFail without fail-on-regression'));
  assert.ok(checkBudget({ ...good, measurements: { ...good.measurements, changeMs: -5 } }).includes('budget: exceeded without an increase'));
});
