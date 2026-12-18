import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { authorizedFetch, errorMessage, escapeData, forAction, isUnavailable, readInputs, repositoryIsPublic, runAction } from '../../action/run.js';

const TOKEN = 'ghs_example_token_for_tests';
const start = Date.parse('2026-12-01T00:00:00Z');
const at = minutes => new Date(start + minutes * 60_000).toISOString().replace('.000Z', 'Z');
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const makeRun = (index, rest = {}) => ({ id: 1000 + index, name: 'CI', workflow_id: 12, head_branch: 'main',
  head_repository: { id: 42 }, repository: { id: 42 }, run_number: index * 3 + 1, run_attempt: 1, status: 'completed',
  conclusion: 'success', created_at: at(index * 10), run_started_at: at(index * 10), ...rest });
const HOSTILE = '@team #1 ::error::injected';

/** A GitHub double that records every request with its Authorization header. */
function github({ history = Array.from({ length: 8 }, (_, i) => makeRun(1999 - i)), candidate = makeRun(2000, { id: 9000, conclusion: 'failure' }), status = 200, makeJobs = null } = {}) {
  const calls = [];
  const runs = [candidate, ...history];
  const fetchImpl = async (target, init) => {
    const { origin, pathname, searchParams } = new URL(target);
    calls.push({ origin, pathname, auth: init.headers.get('authorization'), agent: init.headers.get('user-agent') });
    if (status !== 200) return json({ message: 'Not Found' }, status);
    if (pathname === '/repos/owner/repo') return json({ id: 42, default_branch: 'main' });
    if (pathname.includes('/workflows/')) {
      const [from, to] = searchParams.get('created').split('..').map(Date.parse);
      const rows = history.filter(run => Date.parse(run.created_at) >= from && Date.parse(run.created_at) <= to);
      return json({ total_count: rows.length, workflow_runs: rows.slice(0, 100) });
    }
    const run = runs.find(item => item.id === Number(pathname.match(/runs\/(\d+)/)[1]));
    if (!pathname.endsWith('/jobs')) return json(run);
    if (makeJobs) { const jobs = makeJobs(run, run.id === candidate.id); return json({ total_count: jobs.length, jobs }); }
    const seconds = run.id === candidate.id ? 75 : 60;
    return json({ total_count: 1, jobs: [{ id: run.id * 10, name: HOSTILE, status: 'completed', conclusion: run.conclusion,
      started_at: run.run_started_at, completed_at: new Date(Date.parse(run.run_started_at) + seconds * 1000).toISOString(), steps: [] }] });
  };
  return { calls, fetchImpl };
}

const runnerEnv = (extra = {}) => ({
  GITHUB_REPOSITORY: 'owner/repo', GITHUB_RUN_ID: '5', GITHUB_SERVER_URL: 'https://github.com', GITHUB_API_URL: 'https://api.github.com',
  GITHUB_STEP_SUMMARY: '/summary.md', GITHUB_OUTPUT: '/output.txt', GITHUB_EVENT_PATH: '/event.json',
  'INPUT_RUN-ID': '9000', 'INPUT_RUN-ATTEMPT': '1', 'INPUT_COMPARE-WITH': 'history', INPUT_TOKEN: TOKEN, ...extra,
});

/** Run the action against the double, with files and the log kept in memory. */
async function run({ env = runnerEnv(), event = { repository: { private: true, visibility: 'private' } }, api = github() } = {}) {
  const files = new Map();
  const lines = [];
  const code = await runAction({
    env, fetchImpl: api.fetchImpl,
    readText: async path => { if (path !== '/event.json') throw new Error('unexpected read'); return JSON.stringify(event); },
    appendText: async (path, text) => { files.set(path, (files.get(path) ?? '') + text); },
    log: line => lines.push(line),
  });
  const outputs = Object.fromEntries((files.get('/output.txt') ?? '').trim().split('\n').filter(Boolean).map(line => line.split('=')));
  return { code, summary: files.get('/summary.md') ?? '', outputs, lines, calls: api.calls };
}

const inputsOf = value => { const { budget, onUnavailable, ...rest } = value; return rest; };

test('reads the inputs under the names the runner gives them', () => {
  assert.deepEqual(inputsOf(readInputs(runnerEnv())),
    { repository: 'owner/repo', runId: 9000, attempt: 1, mode: 'history', token: TOKEN });
  // workflow_dispatch and schedule leave the workflow_run defaults empty.
  assert.deepEqual(inputsOf(readInputs(runnerEnv({ 'INPUT_RUN-ATTEMPT': '', 'INPUT_COMPARE-WITH': ' previous ' }))),
    { repository: 'owner/repo', runId: 9000, attempt: null, mode: 'previous', token: TOKEN });
  assert.equal(readInputs(runnerEnv({ 'INPUT_COMPARE-WITH': '' })).mode, 'history');
  // Without run-id, the run and attempt come from the workflow_run event; with one, never its attempt.
  const event = { workflow_run: { id: 777, run_attempt: 2 } };
  assert.deepEqual(inputsOf(readInputs(runnerEnv({ 'INPUT_RUN-ID': '', 'INPUT_RUN-ATTEMPT': '' }), event)),
    { repository: 'owner/repo', runId: 777, attempt: 2, mode: 'history', token: TOKEN });
  assert.deepEqual(inputsOf(readInputs(runnerEnv({ 'INPUT_RUN-ATTEMPT': '' }), event)),
    { repository: 'owner/repo', runId: 9000, attempt: null, mode: 'history', token: TOKEN });
  assert.throws(() => readInputs(runnerEnv({ 'INPUT_RUN-ID': '' }), { workflow_run: { id: 'x' } }), /run-id must/);
});

test('refuses inputs that cannot name a finished run of this repository', () => {
  const cases = [
    [{ 'INPUT_RUN-ID': '' }, /workflow_run, or set the run-id/],
    [{ 'INPUT_RUN-ID': '12abc' }, /run-id must be a positive whole number/],
    [{ 'INPUT_RUN-ID': '0' }, /run-id must/],
    [{ 'INPUT_RUN-ID': '99999999999999999999' }, /run-id must/],
    [{ 'INPUT_RUN-ID': '5' }, /has not finished/],
    [{ 'INPUT_RUN-ATTEMPT': '-1' }, /run-attempt must/],
    [{ 'INPUT_COMPARE-WITH': 'median' }, /history or previous/],
    [{ INPUT_TOKEN: '' }, /No token/],
    [{ INPUT_TOKEN: 'ghs_a b' }, /not a valid token/],
    [{ INPUT_TOKEN: 'ghs_a\nb' }, /not a valid token/],
    [{ INPUT_TOKEN: 'ghs_\u00e4' }, /not a valid token/],
    [{ GITHUB_API_URL: 'https://ghe.example.com/api/v3' }, /github\.com only/],
    [{ GITHUB_SERVER_URL: 'https://octo.ghe.com' }, /github\.com only/],
    [{ GITHUB_REPOSITORY: 'owner/..' }, /GITHUB_REPOSITORY/],
    [{ GITHUB_REPOSITORY: 'owner/repo/extra' }, /GITHUB_REPOSITORY/],
    [{ GITHUB_REPOSITORY: undefined }, /GITHUB_REPOSITORY/],
  ];
  for (const [extra, message] of cases) {
    assert.throws(() => readInputs(runnerEnv(extra)), error => message.test(error.message) && !error.message.includes('ghs_'), JSON.stringify(extra));
  }
});

test('sends the token to api.github.com only', async () => {
  const seen = [];
  const fetchImpl = authorizedFetch(TOKEN, async (url, init) => { seen.push([url, init.headers.get('authorization'), init.headers.get('accept')]); return json({}); });
  await fetchImpl('https://api.github.com/repos/o/r', { headers: { Accept: 'application/vnd.github+json' } });
  assert.deepEqual(seen, [['https://api.github.com/repos/o/r', `Bearer ${TOKEN}`, 'application/vnd.github+json']]);
  for (const url of ['https://example.com/x', 'http://api.github.com/x', 'https://api.github.com.evil.example/x', 'https://github.com/o/r']) {
    await assert.rejects(fetchImpl(url), /api\.github\.com only/);
  }
  assert.equal(seen.length, 1);
});

test('writes a history summary and outputs, and keeps imported names out of the log', async () => {
  const result = await run();
  assert.equal(result.code, 0);
  assert.match(result.summary, /^## RunDiff history\n/);
  assert.match(result.summary, /\| Elapsed time \| 1 m \| 1 m 15 s \| \+15 s \(\+25\.0%\) \|/);
  assert.match(result.summary, /@​team #​1 ::​error::injected/);
  assert.doesNotMatch(result.summary, /Open this run in RunDiff/);
  assert.deepEqual(result.outputs, { result: 'compared', 'candidate-ms': '75000', 'baseline-ms': '60000', 'change-ms': '15000', 'change-percent': '25', 'sample-count': '5', 'budget-result': 'not_comparable' });
  // The double's candidate failed, so its time is not judged against the budget.
  assert.match(result.summary, /### Performance budget: Not comparable/);
  // Only the mask and one line of numbers reach the log.
  assert.equal(result.lines.length, 2);
  assert.equal(result.lines[0], `::add-mask::${TOKEN}`);
  assert.match(result.lines[1], /^RunDiff compared the run: candidate 75000 ms, baseline 60000 ms, change 15000 ms\./);
  assert.ok(result.calls.length > 0);
  assert.ok(result.calls.every(call => call.origin === 'https://api.github.com' && call.auth === `Bearer ${TOKEN}` && call.agent === 'rundiff-action'));
});

test('links to the web app only for a public repository', async () => {
  for (const [event, linked] of [
    [{ repository: { private: false, visibility: 'public' } }, true],
    [{ repository: { private: false } }, true],
    [{ repository: { private: false, visibility: 'internal' } }, false],
    [{ repository: { private: true } }, false],
    [{}, false],
    [null, false],
  ]) {
    assert.equal(repositoryIsPublic(event), linked);
    const result = await run({ event });
    assert.equal(result.summary.includes('[Open this run in RunDiff](https://ikooq.github.io/rundiff/?mode=history&candidate=https%3A%2F%2Fgithub.com%2Fowner%2Frepo%2Factions%2Fruns%2F9000%2Fattempts%2F1)'), linked);
  }
  const unreadable = await runAction({ env: runnerEnv(), fetchImpl: github().fetchImpl, readText: async () => '{not json',
    appendText: async () => {}, log: () => {} });
  assert.equal(unreadable, 0);
});

test('compares with the previous success when asked', async () => {
  const result = await run({ env: runnerEnv({ 'INPUT_COMPARE-WITH': 'previous' }), event: { repository: { private: false, visibility: 'public' } } });
  assert.equal(result.code, 0);
  assert.match(result.summary, /^## RunDiff comparison\n/);
  assert.match(result.summary, /\[Open this run in RunDiff\]\(https:\/\/ikooq\.github\.io\/rundiff\/\?baseline=https%3A%2F%2Fgithub\.com%2Fowner%2Frepo%2Factions%2Fruns%2F2999%2Fattempts%2F1&candidate=/);
  assert.deepEqual(result.outputs, { result: 'compared', 'candidate-ms': '75000', 'baseline-ms': '60000', 'change-ms': '15000',
    'change-percent': '25', 'sample-count': '1', 'budget-result': 'not_comparable' });
});

test('a run without earlier successes is summarized alone, with unknown outputs left empty', async () => {
  const result = await run({ api: github({ history: [] }) });
  assert.equal(result.code, 0);
  assert.match(result.summary, /^## RunDiff run summary\n/);
  assert.match(result.summary, /No previous successful run found for this workflow on this branch\./);
  assert.doesNotMatch(result.summary, /Compare two run URLs manually/);
  assert.deepEqual(result.outputs, { result: 'alone', 'candidate-ms': '75000', 'baseline-ms': '', 'change-ms': '', 'change-percent': '', 'sample-count': '0', 'budget-result': 'not_comparable' });

  const previous = await run({ env: runnerEnv({ 'INPUT_COMPARE-WITH': 'previous' }), api: github({ history: [] }) });
  assert.equal(previous.code, 0);
  assert.match(previous.summary, /^## RunDiff run summary\n/);
  assert.deepEqual(previous.outputs, result.outputs);
});

test('refuses a run that has not finished in either mode', async () => {
  for (const mode of ['history', 'previous']) {
    const result = await run({ env: runnerEnv({ 'INPUT_COMPARE-WITH': mode }),
      api: github({ candidate: makeRun(2000, { id: 9000, status: 'in_progress', conclusion: null }) }) });
    assert.equal(result.code, 1, mode);
    assert.equal(result.summary, '');
    assert.match(result.lines.at(-1), /^::error title=RunDiff::This run has not finished yet\./);
  }
});

test('hostile names that grow when escaped keep the summary within its limit', async () => {
  // "<" becomes "&lt;": names, steps, and failures made of it once pushed the summary past 16,000 characters.
  const lt = count => '<'.repeat(count);
  const job = (run, id, name, seconds, conclusion) => ({ id, name, status: 'completed', conclusion, started_at: run.run_started_at,
    completed_at: new Date(Date.parse(run.run_started_at) + seconds * 1000).toISOString(),
    steps: [{ number: 1, name: lt(300), status: 'completed', conclusion, started_at: run.run_started_at,
      completed_at: new Date(Date.parse(run.run_started_at) + seconds * 1000).toISOString() }] });
  const makeJobs = (run, candidate) => [
    ...Array.from({ length: 12 }, (_, k) => job(run, run.id * 100 + k, lt(300) + k, candidate ? 1000 + k * 50 : 100, candidate ? 'failure' : 'success')),
    ...Array.from({ length: 5 }, (_, k) => job(run, run.id * 100 + 50 + k, lt(300) + (candidate ? 'c' : 'b') + k, 50, candidate ? 'failure' : 'success')),
  ];
  const history = Array.from({ length: 8 }, (_, i) => makeRun(1999 - i, { name: lt(200) }));
  const candidate = makeRun(2000, { id: 9000, name: lt(200), conclusion: 'failure', head_branch: lt(200), head_repository: { id: 77, full_name: 'evil/repo' } });
  for (const mode of ['history', 'previous']) {
    const result = await run({ env: runnerEnv({ 'INPUT_COMPARE-WITH': mode }), api: github({ history, candidate, makeJobs }) });
    assert.equal(result.code, 0, `${mode}: ${result.lines.at(-1)}`);
    assert.ok(result.summary.length <= 16001, `${mode}: ${result.summary.length}`);
    assert.match(result.summary, /&lt;&lt;/);
  }
});

test('fails with one annotation that says what to change, and writes nothing else', async () => {
  for (const [status, message] of [[404, /not found in this repository, or the token cannot read Actions/], [403, /permissions: actions: read/], [401, /did not accept the token/]]) {
    const result = await run({ api: github({ status }) });
    assert.equal(result.code, 1);
    assert.equal(result.summary, '');
    assert.deepEqual(result.outputs, {});
    assert.match(result.lines.at(-1), new RegExp(`^::error title=RunDiff::.*${message.source}`));
  }
  const bad = await run({ env: runnerEnv({ 'INPUT_RUN-ID': 'x' }) });
  assert.deepEqual(bad.lines, ['::error title=RunDiff::run-id must be a positive whole number.']);
  assert.equal(bad.calls.length, 0);
});

test('error text cannot start another workflow command', () => {
  assert.equal(escapeData(errorMessage(new Error('a\r\n::add-mask::b 100% ##[error]c'))), 'a%0D%0A::add-mask::b 100%25 # #[error]c');
  assert.match(errorMessage(Object.assign(new Error('GitHub API rate limit reached. Anonymous access is usually limited'), { kind: 'rate-limit' })), /this repository's token/);
  assert.match(errorMessage(Object.assign(new Error('Could not reach GitHub… use the built-in demo.'), { transient: true })), /again later/);
  assert.equal(forAction('No previous successful run found. Compare two run URLs manually.'), 'No previous successful run found.');
  assert.equal(forAction(null), null);
});

test('action.yml runs the entry point on a current Node.js and declares the inputs it reads', () => {
  // A Windows checkout may turn line endings into CRLF.
  const metadata = readFileSync(new URL('../../action.yml', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  assert.match(metadata, /^runs:\n {2}using: node24\n {2}main: action\/main\.js\n/m);
  assert.ok(existsSync(new URL('../../action/main.js', import.meta.url)));
  const inputs = [...metadata.split('\noutputs:')[0].matchAll(/^ {2}([a-z-]+):$/gm)].map(match => match[1]);
  assert.deepEqual(inputs, ['run-id', 'run-attempt', 'compare-with', 'token', 'max-increase-percent', 'min-increase-seconds',
    'minimum-samples', 'max-duration-seconds', 'fail-on-regression', 'on-unavailable']);
  const outputs = [...metadata.split('\noutputs:')[1].split('\nruns:')[0].matchAll(/^ {2}([a-z-]+):$/gm)].map(match => match[1]);
  assert.deepEqual(outputs, ['result', 'candidate-ms', 'baseline-ms', 'change-ms', 'change-percent', 'sample-count', 'budget-result']);
  assert.match(metadata, /fail-on-regression:[\s\S]*?default: 'false'/);
  assert.match(metadata, /default: \$\{\{ github\.token \}\}/);
  assert.doesNotMatch(metadata, /pull_request_target|secrets\./);
});

test('budget inputs: defaults, the runner\'s empty string turns a limit off, and bad values are refused before any request', async () => {
  assert.deepEqual({ ...readInputs(runnerEnv()).budget }, { maxIncreasePercent: 25, minIncreaseSeconds: 30, minimumSamples: 3, maxDurationSeconds: null, failOnRegression: false });
  assert.equal(readInputs(runnerEnv()).onUnavailable, 'warn');
  const set = readInputs(runnerEnv({ 'INPUT_MAX-INCREASE-PERCENT': '', 'INPUT_MIN-INCREASE-SECONDS': '10', 'INPUT_MINIMUM-SAMPLES': '1',
    'INPUT_MAX-DURATION-SECONDS': '900', 'INPUT_FAIL-ON-REGRESSION': 'true', 'INPUT_ON-UNAVAILABLE': 'fail' }));
  assert.deepEqual({ ...set.budget }, { maxIncreasePercent: null, minIncreaseSeconds: 10, minimumSamples: 1, maxDurationSeconds: 900, failOnRegression: true });
  assert.equal(set.onUnavailable, 'fail');
  for (const [name, value, message] of [
    ['INPUT_MINIMUM-SAMPLES', '7', /^::error title=RunDiff::minimum-samples must be a whole number from 1 to 5/],
    ['INPUT_MAX-INCREASE-PERCENT', 'ten', /^::error title=RunDiff::max-increase-percent must be a number/],
    ['INPUT_FAIL-ON-REGRESSION', 'yes', /^::error title=RunDiff::fail-on-regression must be true or false/],
    ['INPUT_ON-UNAVAILABLE', 'ignore', /^::error title=RunDiff::on-unavailable must be warn or fail/],
  ]) {
    const result = await run({ env: runnerEnv({ [name]: value }) });
    assert.equal(result.code, 1);
    assert.equal(result.calls.length, 0, name);
    assert.match(result.lines.at(-1), message);
  }
});

const slower = () => github({ makeJobs: (run, isCandidate) => [{ id: run.id * 10, name: 'build', status: 'completed', conclusion: 'success',
  started_at: run.run_started_at, completed_at: new Date(Date.parse(run.run_started_at) + (isCandidate ? 200 : 60) * 1000).toISOString(), steps: [] }],
  candidate: makeRun(2000, { id: 9000 }) });

test('an exceeded budget warns by default and fails only with fail-on-regression', async () => {
  const informational = await run({ api: slower() });
  assert.equal(informational.code, 0);
  assert.equal(informational.outputs['budget-result'], 'budget_exceeded');
  assert.equal(informational.outputs['change-percent'], '233.3');
  assert.match(informational.summary, /### Performance budget: Budget exceeded/);
  assert.match(informational.lines.at(-1), /^::warning title=RunDiff performance budget::The run exceeded its performance budget\. Increase: Change 140 s \(233\.3 %25\); the budget allows[^:]*fail-on-regression is off/);
  const failing = await run({ env: runnerEnv({ 'INPUT_FAIL-ON-REGRESSION': 'true' }), api: slower() });
  const limit = await run({ env: runnerEnv({ 'INPUT_MAX-DURATION-SECONDS': '1', 'INPUT_MAX-INCREASE-PERCENT': '', 'INPUT_MIN-INCREASE-SECONDS': '' }), api: slower() });
  assert.match(limit.lines.at(-1), /budget\. Elapsed time: 200 s against a limit of 1 s\./);
  assert.equal(failing.code, 1);
  assert.match(failing.lines.at(-1), /^::error title=RunDiff performance budget::/);
  assert.equal(failing.outputs['budget-result'], 'budget_exceeded', 'outputs and summary are written before failing');
  assert.match(failing.summary, /Budget exceeded/);
  // A failed run is not judged, so it never fails the budget.
  const failed = await run({ env: runnerEnv({ 'INPUT_FAIL-ON-REGRESSION': 'true' }), api: github() });
  assert.equal(failed.code, 0);
  assert.equal(failed.outputs['budget-result'], 'not_comparable');
});

test('GitHub not answering is "unavailable": a warning by default, a failure only with on-unavailable: fail', async () => {
  for (const status of [503, 429]) {
    const warned = await run({ api: github({ status }) });
    assert.equal(warned.code, 0, String(status));
    assert.deepEqual(warned.outputs, { result: 'unavailable', 'candidate-ms': '', 'baseline-ms': '', 'change-ms': '', 'change-percent': '', 'sample-count': '0', 'budget-result': 'unavailable' });
    assert.match(warned.summary, /### Performance budget: Unavailable/);
    assert.match(warned.lines.at(-1), /^::warning title=RunDiff::.*No timing was judged; set on-unavailable: fail/);
    const failed = await run({ env: runnerEnv({ 'INPUT_ON-UNAVAILABLE': 'fail' }), api: github({ status }) });
    assert.equal(failed.code, 1);
    assert.match(failed.lines.at(-1), /^::error title=RunDiff::/);
  }
  assert.equal(isUnavailable(Object.assign(new Error('x'), { status: 404 })), false, 'a wrong run or permission is a setup problem');
});
