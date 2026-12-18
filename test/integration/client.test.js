import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchRun, messageWithAdvice, parseRunUrl } from '../../src/github/client.js';
import { parseRunUrl as parseLink } from '../../src/github/run-url.js';
import { isSyntheticDemoUrl } from '../../src/samples/synthetic.js';
import { isSyntheticDemoUrl as isDemo, SYNTHETIC_REPOSITORY } from '../../src/samples/demo.js';
import { normalizeRun } from '../../src/github/snapshot.js';

const url = 'https://github.com/owner/repo/actions/runs/123';
const run = { id: 123, run_attempt: 2, name: 'CI', status: 'completed', conclusion: 'success', run_started_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-09T00:00:00Z' };
const job = id => ({ id, name: `test ${id}`, status: 'completed', conclusion: 'success', started_at: '2026-01-01T00:00:00Z', completed_at: '2026-01-01T00:01:00Z', steps: [] });
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });

test('URL parser accepts attempts, harmless UI query and fragment', () => {
  assert.deepEqual(parseRunUrl(`${url}/attempts/2?check_suite_focus=true#jobs`), { repository: 'owner/repo', runId: 123, attempt: 2, jobId: null });
  assert.equal(parseRunUrl(url).attempt, null);
  for (const page of ['/workflow', '/usage']) assert.deepEqual(parseRunUrl(url + page), parseRunUrl(url));
});
test('URL parser refuses other origins, credentials, wrong paths, invalid IDs', () => {
  for (const value of [url.replace('https:', 'http:'), url.replace('github.com', 'github.com.evil.org'), url.replace('github.com', 'user:pass@github.com'), `${url}/jobs/4`, `${url}/attempts/0`, url.replace('123', '9007199254740993'), 'javascript:alert(1)', url.replace('/123', '/0'), 'https://github.com/o/r/actions/runs/%31']) {
    assert.throws(() => parseRunUrl(value));
  }
});
test('pins the latest attempt and fetches every jobs page', async () => {
  const calls = [];
  const result = await fetchRun(url, { fetchImpl: async (target, options) => {
    calls.push(target);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.headers.Authorization, undefined);
    if (calls.length === 1) return json(run);
    return calls.length === 2 ? json({ total_count: 101, jobs: Array.from({ length: 100 }, (_, i) => job(i + 1)) }) : json({ total_count: 101, jobs: [job(101)] });
  } });
  assert.equal(result.jobs.length, 101);
  assert.equal(result.attempt, 2);
  assert.match(calls[1], /\/attempts\/2\/jobs\?per_page=100&page=1$/);
  assert.match(calls[2], /page=2$/);
  assert.equal(result.completedAt, '2026-01-01T00:01:00.000Z');
});
test('explicit attempt uses attempt metadata, not latest metadata', async () => {
  const calls = [];
  const result = await fetchRun(`${url}/attempts/1`, { fetchImpl: async target => {
    calls.push(target);
    return calls.length === 1 ? json({ ...run, run_attempt: 1 }) : json({ total_count: 1, jobs: [job(1)] });
  } });
  assert.match(calls[0], /runs\/123\/attempts\/1$/);
  assert.equal(result.attempt, 1);
});
test('history can reuse the already fetched candidate metadata without another API call', async () => {
  const calls = [];
  const snapshot = await fetchRun(`${url}/attempts/2`, {
    runMetadata: run,
    fetchImpl: async (target) => {
      calls.push(target);
      return json({ total_count: 1, jobs: [job(1)] });
    },
  });
  assert.equal(snapshot.runId, 123);
  assert.equal(calls.length, 1);
  assert.match(calls[0], /\/attempts\/2\/jobs/);
  await assert.rejects(fetchRun(`${url}/attempts/1`, { runMetadata: run, fetchImpl: async () => json({ total_count: 0, jobs: [] }) }), /inconsistent/);
});
test('does not silently accept inconsistent or truncated pagination', async () => {
  for (const pages of [
    [{ total_count: 2, jobs: [job(1)] }, { total_count: 2, jobs: [] }],
    [{ total_count: 2, jobs: [job(1)] }, { total_count: 2, jobs: [job(1)] }],
    [{ total_count: 2, jobs: [job(1)] }, { total_count: 3, jobs: [job(2)] }]
  ]) {
    let call = 0;
    await assert.rejects(fetchRun(url, { fetchImpl: async () => json(call++ === 0 ? run : pages.shift()) }), /incomplete|duplicate|changed/);
  }
});
test('handles empty attempts and rejects mismatched metadata', async () => {
  let call = 0;
  const empty = await fetchRun(url, { fetchImpl: async () => json(call++ === 0 ? run : { total_count: 0, jobs: [] }) });
  assert.equal(empty.completedAt, null);
  await assert.rejects(fetchRun(url, { fetchImpl: async () => json({ ...run, id: 456 }) }), /inconsistent/);
});

test('malformed null API payloads produce useful errors', async () => {
  await assert.rejects(fetchRun(url, { fetchImpl: async () => json(null) }), /invalid run metadata/);
  let call = 0;
  await assert.rejects(fetchRun(url, { fetchImpl: async () => json(call++ === 0 ? run : null) }), /invalid jobs page/);
});
test('actionable HTTP and network errors', async () => {
  for (const [status, headers, message] of [[404, {}, /public/], [429, {}, /rate limit/], [403, { 'x-ratelimit-remaining': '0' }, /rate limit/], [403, {}, /denied/], [503, {}, /503/], [504, {}, /504/]]) {
    await assert.rejects(fetchRun(url, { fetchImpl: async () => json({}, status, headers) }), message);
  }
  await assert.rejects(fetchRun(url, { fetchImpl: async () => { throw new TypeError('network'); } }), /connection/);
  await assert.rejects(fetchRun(url, { fetchImpl: async () => new Response('{') }), /invalid JSON/);
  await assert.rejects(fetchRun(url, { fetchImpl: async () => json({ message: 'You have exceeded a secondary rate limit.' }, 403, { 'x-ratelimit-remaining': '42' }) }), /rate limit reached/);
  // The anonymous quota belongs to the address, so a visitor on a shared network may find it spent.
  await assert.rejects(fetchRun(url, { fetchImpl: async () => json({}, 429) }),
    error => error.kind === 'rate-limit' && /per IP address, shared by everyone on the same network or VPN\./.test(error.message));
});
test('what to do next is kept apart from what happened, and the web app shows both', async () => {
  const url = 'https://github.com/owner/repo/actions/runs/123';
  const limited = await fetchRun(url, { fetchImpl: async () => json({ message: 'API rate limit exceeded' }, 403, { 'x-ratelimit-remaining': '0' }) }).catch(error => error);
  assert.equal(limited.kind, 'rate-limit');
  assert.doesNotMatch(limited.message, /demo|snapshot/);
  assert.equal(limited.advice, 'Try again later, or use the built-in demo or local JSON snapshots.');
  assert.equal(messageWithAdvice(limited), `${limited.message} ${limited.advice}`);
  const offline = await fetchRun(url, { fetchImpl: async () => { throw new TypeError('Failed to fetch'); } }).catch(error => error);
  assert.equal(offline.kind, 'network');
  assert.doesNotMatch(offline.message, /demo/);
  assert.match(messageWithAdvice(offline), /Check your connection, then retry\. The built-in demo works without GitHub\.$/);
  // Errors without advice, and things that are not errors, read as they are.
  assert.equal(messageWithAdvice(new Error('Plain.')), 'Plain.');
  assert.equal(messageWithAdvice(null, 'Fallback.'), 'Fallback.');
  assert.equal(messageWithAdvice('text', 'Fallback.'), 'Fallback.');
});

test('rate limit errors include valid GitHub backoff guidance without trusting malformed headers', async () => {
  const reset = Math.floor(Date.now() / 1000) + 3600;
  await assert.rejects(fetchRun(url, { fetchImpl: async () => json({}, 403, {
    'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(reset),
  }) }), /primary limit resets at .* UTC/);
  await assert.rejects(fetchRun(url, { fetchImpl: async () => json({}, 429, {
    'retry-after': '90',
  }) }), /wait at least 90 seconds/);
  await assert.rejects(fetchRun(url, { fetchImpl: async () => json({}, 429, {
    'retry-after': '90<script>alert(1)<\/script>', 'x-ratelimit-reset': 'not-a-date',
  }) }), error => !error.message.includes('<script>') && !error.message.includes('not-a-date'));
});
test('wall time uses last completed job and remains unknown for missing timestamps', () => {
  assert.equal(normalizeRun(run, [job(1), job(2)], 'owner/repo').completedAt, '2026-01-01T00:01:00.000Z');
  assert.equal(normalizeRun(run, [{ ...job(1), completed_at: null }], 'owner/repo').completedAt, null);
  assert.equal(normalizeRun({ ...run, status: 'in_progress' }, [job(1)], 'owner/repo').completedAt, null);
  assert.equal(normalizeRun(run, [{ ...job(1), conclusion: 'skipped' }], 'owner/repo').completedAt, null);
});

test('the light link and example modules answer like the ones they were split from', () => {
  for (const link of ['https://github.com/o/r/actions/runs/5', 'https://github.com/o/r/actions/runs/5/attempts/2/job/9', 'https://github.com/o/r/pull/1', 'http://github.com/o/r/actions/runs/5', 'nonsense']) {
    let a; let b;
    try { a = parseRunUrl(link); } catch (error) { a = [error.message, error.kind]; }
    try { b = parseLink(link); } catch (error) { b = [error.message, error.kind]; }
    assert.deepEqual(a, b, link);
  }
  const example = `https://github.com/${SYNTHETIC_REPOSITORY}/actions/runs/1`;
  assert.equal(isSyntheticDemoUrl(example), true);
  assert.equal(isDemo(example), true);
  assert.equal(isSyntheticDemoUrl('https://github.com/o/r/actions/runs/1'), false);
});
