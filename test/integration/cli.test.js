import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXIT, HELP, main, parseCommandLine, tokenFetch } from '../../scripts/cli.js';
import { createDemo } from '../../src/samples/demo.js';
import { ciJobs, earlierSuccesses, githubDouble, job, run, runUrl, step } from '../fixtures/compat/github.js';

const ENTRY = fileURLToPath(new URL('../../scripts/rundiff.js', import.meta.url));
const TOKEN = 'ghp_exampleexampleexampleexample00';

/** Run main() with everything in memory. */
async function cli(argv, { runs = [...earlierSuccesses(), run(106, 46, 300, [{ status: 'completed', conclusion: 'success', jobs: ciJobs(1.6) }])],
  env = {}, files = {}, isTTY = false, raw = null } = {}) {
  const double = githubDouble(runs);
  const rawCalls = [];
  const out = [];
  const err = [];
  const written = new Map();
  const fetchImpl = async (url, init) => {
    if (String(url).startsWith('https://raw.githubusercontent.com/')) {
      rawCalls.push({ url: String(url), auth: new Headers(init?.headers).get('authorization') });
      return raw ? raw(String(url)) : new Response('404', { status: 404 });
    }
    return double.fetchImpl(url, init);
  };
  const authorizations = [];
  const watched = async (url, init) => { authorizations.push(new Headers(init?.headers).get('authorization')); return fetchImpl(url, init); };
  const code = await main(argv, {
    env, fetchImpl: watched, isTTY, version: '9.9.9',
    readFile: async name => { if (!(name in files)) throw Object.assign(new Error('missing'), { code: 'ENOENT' }); return files[name]; },
    writeFile: async (name, text, { flag }) => { if (flag === 'wx' && (written.has(name) || name in files)) throw Object.assign(new Error('exists'), { code: 'EEXIST' }); written.set(name, text); },
    exists: async name => name in files,
    stdout: text => out.push(text), stderr: text => err.push(text),
  });
  return { code, stdout: out.join(''), stderr: err.join(''), written, calls: double.calls, rawCalls, authorizations };
}

test('the command line: commands, formats, budget flags, and mistakes', () => {
  assert.deepEqual(parseCommandLine(['--help']), { help: true, version: false });
  assert.equal(parseCommandLine(['history', runUrl(1)]).format, 'text');
  const options = parseCommandLine(['compare', '--baseline-file', 'a.json', '--candidate-file', 'b.json', '--format', 'json', '--minimum-samples', '1', '--max-increase-percent', '', '--fail-on-regression']);
  assert.deepEqual(options.files, ['a.json', 'b.json']);
  assert.deepEqual({ ...options.budget }, { maxIncreasePercent: null, minIncreaseSeconds: 30, minimumSamples: 1, maxDurationSeconds: null, failOnRegression: true });
  for (const [argv, message] of [
    [[], /Name a command/], [['deploy'], /Unknown command "deploy"/], [['history'], /takes one run URL/],
    [['history', 'a', 'b'], /takes one run URL/], [['compare', 'a'], /two run URLs/], [['analyze', 'a', '--format', 'pdf'], /--format must be/],
    [['history', 'a', '--baseline-file', 'x'], /compare only/], [['compare', '--baseline-file', 'a.json'], /either two run URLs/],
    [['history', 'a', '--minimum-samples', '9'], /--minimum-samples must be a whole number from 1 to 5/],
    [['history', 'a', '--max-increase-percent', 'lots'], /--max-increase-percent must be a number/],
    [['history', 'a', '--force'], /--force works with --output only/], [['history', 'a', '--colour'], /Unknown option/],
  ]) assert.throws(() => parseCommandLine(argv), message, JSON.stringify(argv));
});

test('text: what stands out, warnings, and the budget, from the shared engine', async () => {
  const result = await cli(['history', runUrl(106)]);
  assert.equal(result.code, EXIT.ok);
  assert.match(result.stdout, /^RunDiff history\nRun: octo\/compat · CI · run 106, attempt 1 · success\nElapsed: 3 m · median of 5 earlier runs 2 m · change \+1 m \(\+50%\)/);
  assert.match(result.stdout, /What stands out:\n {2}- /);
  assert.match(result.stdout, /Performance budget: Budget exceeded/);
  assert.match(result.stdout, /Timing differences are observations, not causes\.\n$/);
  assert.match(result.stderr, /performance budget exceeded \(add --fail-on-regression to exit 1\)/);
  assert.doesNotMatch(result.stdout, /\u001b/, 'no colour when stdout is not a terminal');
  const colored = await cli(['history', runUrl(106)], { isTTY: true });
  assert.match(colored.stdout, /\u001b\[1;31mPerformance budget: Budget exceeded\u001b\[0m/);
  assert.doesNotMatch((await cli(['history', runUrl(106), '--no-color'], { isTTY: true })).stdout, /\u001b/);
  assert.doesNotMatch((await cli(['history', runUrl(106)], { isTTY: true, env: { NO_COLOR: '1' } })).stdout, /\u001b/);
});

test('json goes to stdout alone, with unknown values as null', async () => {
  const jobs = ciJobs(1);
  jobs[2] = job('build', 0, null, [step('Compile', null, null)]);
  const result = await cli(['analyze', runUrl(106), '--format', 'json'], { runs: [...earlierSuccesses(), run(106, 46, 300, [{ status: 'completed', conclusion: 'success', jobs }])] });
  assert.equal(result.code, EXIT.ok);
  const data = JSON.parse(result.stdout);
  assert.equal(data.schema, 'rundiff-cli/1');
  assert.equal(data.kind, 'pair');
  assert.equal(data.measurements.candidateMs, null);
  assert.equal(data.measurements.changeMs, null);
  assert.equal(data.budget.result, 'insufficient_data');
  assert.equal(data.jobs.find(item => item.name === 'build').candidateMs, null);
  assert.equal(result.stderr, '', 'nothing else on either stream');
  const history = JSON.parse((await cli(['history', runUrl(106), '--format', 'json'])).stdout);
  assert.equal(history.earlierRuns.length, 5);
  assert.equal(history.measurements.sampleCount, 5);
});

test('markdown and html are the web app\'s exports, with the budget', async () => {
  const markdown = await cli(['history', runUrl(106), '--format', 'markdown']);
  assert.match(markdown.stdout, /^## RunDiff history\n/);
  assert.match(markdown.stdout, /### Performance budget: Budget exceeded/);
  const html = await cli(['history', runUrl(106), '--format', 'html']);
  assert.match(html.stdout, /^<!doctype html>/);
  assert.match(html.stdout, /Performance budget: Budget exceeded/);
});

test('snapshot files: compared offline, refused when unreadable, too large, or not a snapshot', async () => {
  const { baseline, candidate } = createDemo();
  const files = { 'a.json': JSON.stringify(baseline), 'b.json': JSON.stringify(candidate) };
  const ok = await cli(['compare', '--baseline-file', 'a.json', '--candidate-file', 'b.json', '--minimum-samples', '1'], { files });
  assert.equal(ok.code, EXIT.ok);
  assert.match(ok.stdout, /Elapsed: 4 m 8 s → 8 m · change \+3 m 52 s/);
  assert.equal(ok.calls.length + ok.rawCalls.length, 0, 'no request at all');
  for (const [name, content, message] of [['missing.json', undefined, /Could not read missing\.json: ENOENT/],
    ['bad.json', '{', /not valid JSON/], ['wrong.json', '{"schemaVersion":2}', /wrong\.json: /], ['huge.json', 'x'.repeat(10 * 1024 * 1024 + 1), /larger than 10 MiB/]]) {
    const result = await cli(['compare', '--baseline-file', name, '--candidate-file', 'b.json'], { files: content === undefined ? files : { ...files, [name]: content } });
    assert.equal(result.code, EXIT.unavailable, name);
    assert.match(result.stderr, message);
    assert.equal(result.stdout, '');
  }
});

test('exit codes: budget only with --fail-on-regression; GitHub errors are 3', async () => {
  assert.equal((await cli(['history', runUrl(106), '--fail-on-regression'])).code, EXIT.budget);
  assert.equal((await cli(['history', runUrl(106), '--fail-on-regression', '--max-increase-percent', '90'])).code, EXIT.ok);
  const missing = await cli(['history', runUrl(999)]);
  assert.equal(missing.code, EXIT.unavailable);
  assert.match(missing.stderr, /^rundiff: Run or attempt not found/);
  assert.equal(missing.stdout, '');
  let said = '';
  const offline = await main(['history', runUrl(106)], { fetchImpl: async () => { throw new TypeError('fetch failed'); }, stdout: () => {}, stderr: text => { said += text; } });
  assert.equal(offline, EXIT.unavailable);
  assert.match(said, /^rundiff: Could not reach GitHub, or it did not answer in time\. Check your connection, then retry\.\n$/);
});

test('--output writes a new file; an existing one only with --force, checked before any request', async () => {
  const written = await cli(['history', runUrl(106), '--format', 'json', '--output', 'r.json']);
  assert.equal(written.code, EXIT.ok);
  assert.equal(written.stdout, '');
  assert.match(written.stderr, /wrote r\.json/);
  assert.equal(JSON.parse(written.written.get('r.json')).kind, 'history');
  const refused = await cli(['history', runUrl(106), '--output', 'r.json'], { files: { 'r.json': 'old' } });
  assert.equal(refused.code, EXIT.usage);
  assert.equal(refused.calls.length, 0);
  assert.match(refused.stderr, /exists; add --force/);
  const forced = await cli(['history', runUrl(106), '--output', 'r.json', '--force'], { files: { 'r.json': 'old' } });
  assert.equal(forced.code, EXIT.ok);
});

test('a token goes to api.github.com only, and never into any output', async () => {
  const withToken = await cli(['history', runUrl(106), '--format', 'json'], { env: { GITHUB_TOKEN: TOKEN } });
  assert.ok(withToken.authorizations.filter(Boolean).length > 0);
  assert.ok(withToken.calls.length > 0);
  assert.ok(withToken.rawCalls.every(call => call.auth === null), 'workflow files are read without it');
  assert.ok(!withToken.stdout.includes(TOKEN) && !withToken.stderr.includes(TOKEN));
  assert.equal((await cli(['history', runUrl(106)])).authorizations.filter(Boolean).length, 0, 'anonymous without one');
  assert.equal((await cli(['history', runUrl(106)], { env: { RUNDIFF_TOKEN: 'bad token' } })).code, EXIT.usage);
  const seen = [];
  await tokenFetch(TOKEN, async (url, init) => { seen.push([url, new Headers(init?.headers).get('authorization')]); return new Response('{}'); })('https://example.com/x');
  assert.deepEqual(seen, [['https://example.com/x', null]]);
});

test('names from GitHub cannot move the cursor or change colours in text output', async () => {
  const jobs = ciJobs(1.6);
  jobs[1].name = 'test \u001b[2J\u001b[31mred\u0007';
  const earlier = earlierSuccesses().map(entry => ({ ...entry, attempts: entry.attempts.map(attempt => ({ ...attempt, jobs: attempt.jobs.map(item => item.name === 'test (ubuntu)' ? { ...item, name: jobs[1].name } : item) })) }));
  const result = await cli(['history', runUrl(106)], { runs: [...earlier, run(106, 46, 300, [{ status: 'completed', conclusion: 'success', jobs }])] });
  assert.equal(result.code, EXIT.ok);
  assert.doesNotMatch(result.stdout, /[\u0000-\u0009\u000b-\u001f\u007f]/);
  assert.match(result.stdout, /test \[2J \[31mred/);
});

test('the matrix warning, as in the web app, from workflow files read without credentials', async () => {
  const packages = os => [job('Package linux', 0, 80, [step('Build', 0, 80)])];
  const runs = [run(201, 61, 0, [{ status: 'completed', conclusion: 'success', jobs: packages() }], { workflowId: 21, workflowName: 'Package', path: '.github/workflows/package.yml' }),
    run(202, 62, 60, [{ status: 'completed', conclusion: 'success', jobs: packages() }], { workflowId: 21, workflowName: 'Package', path: '.github/workflows/package.yml' })];
  const file = os => `jobs:\n  package:\n    name: Package \${{ matrix.target }}\n    strategy:\n      matrix:\n        include:\n          - { target: linux, os: ${os} }\n`;
  const result = await cli(['analyze', runUrl(202)], { runs, raw: url => new Response(file(url.includes('202'.padStart(40, 'a').slice(-40)) ? 'ubuntu-24.04' : 'ubuntu-22.04')) });
  assert.match(result.stdout, /os: ubuntu-22\.04 → ubuntu-24\.04/);
});

test('the real entry point: help, version, usage errors on stderr with exit 2, and a file comparison', async () => {
  const help = spawnSync(process.execPath, [ENTRY, '--help'], { encoding: 'utf8' });
  assert.equal(help.status, 0);
  assert.equal(help.stdout, HELP);
  const version = spawnSync(process.execPath, [ENTRY, '--version'], { encoding: 'utf8' });
  assert.equal(version.stdout.trim(), JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8')).version);
  const wrong = spawnSync(process.execPath, [ENTRY, 'history'], { encoding: 'utf8' });
  assert.equal(wrong.status, 2);
  assert.equal(wrong.stdout, '');
  assert.match(wrong.stderr, /^rundiff: history takes one run URL\.\n$/);
  const dir = await mkdtemp(path.join(tmpdir(), 'rundiff-cli-'));
  try {
    const { baseline, candidate } = createDemo();
    await writeFile(path.join(dir, 'a.json'), JSON.stringify(baseline));
    await writeFile(path.join(dir, 'b.json'), JSON.stringify(candidate));
    const out = path.join(dir, 'out.json');
    const args = [ENTRY, 'compare', '--baseline-file', path.join(dir, 'a.json'), '--candidate-file', path.join(dir, 'b.json'), '--format', 'json', '--minimum-samples', '1', '--output', out, '--fail-on-regression'];
    const first = spawnSync(process.execPath, args, { encoding: 'utf8' });
    assert.equal(first.status, 1, first.stderr);
    assert.equal(JSON.parse(await readFile(out, 'utf8')).budget.result, 'budget_exceeded');
    const again = spawnSync(process.execPath, args, { encoding: 'utf8' });
    assert.equal(again.status, 2);
    assert.match(again.stderr, /exists; add --force/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
