import test from 'node:test';
import assert from 'node:assert/strict';
import { collect, ghArgs, metricsRow, parseGhError, parseRepository, renderMarkdown } from '../../scripts/metrics.js';

const NOW = new Date('2026-12-15T12:00:00Z');
const ok = data => ({ status: 200, data });
const day = (date, count, uniques) => ({ timestamp: `${date}T00:00:00Z`, count, uniques });
const user = (login, type = 'User') => ({ login, type });

/** Answers like `gh api`, records every call, and lets a test replace any answer. */
function fakeGitHub(overrides = {}) {
  const calls = [];
  const answers = {
    'repos/owner/tool': ok({ stargazers_count: 3, forks_count: 1, subscribers_count: 2 }),
    'repos/owner/tool/traffic/views': ok({ count: 19, uniques: 5, views: [day('2026-11-30', 0, 0), day('2026-12-08', 7, 1), day('2026-12-13', 12, 4)] }),
    'repos/owner/tool/traffic/clones': ok({ count: 40, uniques: 9, clones: [day('2026-12-01', 30, 6), day('2026-12-14', 10, 3)] }),
    'repos/owner/tool/traffic/popular/referrers': ok([{ referrer: 'news.example', count: 4, uniques: 2 }]),
    'repos/owner/tool/traffic/popular/paths': ok([{ path: '/owner/tool', title: 'tool', count: 13, uniques: 2 }]),
    'repos/owner/tool/issues': ok([
      { state: 'open', user: user('someone') },
      { state: 'closed', user: user('owner') },
      { state: 'open', user: user('someone'), pull_request: {} },
    ]),
    'repos/owner/tool/pulls': ok([
      { user: user('owner'), merged_at: '2026-12-01T00:00:00Z' },
      { user: user('someone'), merged_at: '2026-12-02T00:00:00Z' },
      { user: user('someone'), merged_at: null },
      { user: user('dependabot[bot]', 'Bot'), merged_at: null },
    ]),
    'repos/owner/tool/releases': ok([{ tag_name: 'v2.0.0' }, { tag_name: 'v1.0.0' }]),
    'search/issues': ok({ total_count: 2, items: [] }),
    'search/code': ok({ total_count: 4, incomplete_results: false, items: [
      { repository: { full_name: 'owner/tool' } },
      { repository: { full_name: 'owner/demo' } },
      { repository: { full_name: 'other/app' } },
      { repository: { full_name: 'other/app' } },
    ] }),
    ...overrides,
  };
  const api = async (path, fields = {}) => {
    calls.push({ path, fields });
    const answer = answers[path];
    if (typeof answer === 'function') return answer(fields);
    return answer ?? { status: 404, message: 'Not Found' };
  };
  return { api, calls };
}

test('counts what GitHub records, and leaves out the owner and bots where it says "others"', async () => {
  const { api } = fakeGitHub();
  const m = await collect('owner/tool', api, { now: NOW });
  assert.equal(m.observed, '2026-12-15');
  assert.deepEqual([m.stars, m.forks, m.watchers], [3, 1, 2]);
  assert.deepEqual(m.views, { count: 19, uniques: 5, from: '2026-11-30', to: '2026-12-13', note: null });
  assert.deepEqual([m.clones.count, m.clones.uniques, m.clones.from, m.clones.to], [40, 9, '2026-12-01', '2026-12-14']);
  // The issues list also holds pull requests; they are not issues.
  assert.deepEqual(m.issues, { open: 1, total: 2, byOthers: 1, truncated: false });
  assert.deepEqual(m.pullRequests, { total: 4, external: 2, externalMerged: 1, bots: 1, truncated: false });
  assert.deepEqual(m.releases, { count: 2, latest: 'v2.0.0' });
  assert.equal(m.mentions.count, 2);
  // Neither the repository nor any other of its owner's repositories counts as adoption.
  assert.deepEqual(m.workflowsElsewhere.repositories, ['other/app']);
  assert.match(renderMarkdown(m), /\| Workflows of other owners that name it \| 1: other\/app \|/);
  assert.match(metricsRow(m), /^\| 2026-12-15 \| 2026-11-30 – 2026-12-13 \| 19 \| 5 \| 40 \| 9 \| 3 \| 1 \| 1 \| 2 \| \|$/);
});

test('sends only GET requests for this repository and searches that exclude it', async () => {
  const { api, calls } = fakeGitHub();
  await collect('owner/tool', api, { now: NOW });
  for (const { path } of calls) assert.match(path, /^(repos\/owner\/tool(\/[a-z/]+)?|search\/(issues|code))$/);
  const searches = calls.filter(call => call.path.startsWith('search/')).map(call => call.fields.q);
  assert.deepEqual(searches, [
    '"owner/tool" -repo:owner/tool',
    '"owner/tool" path:.github/workflows -user:owner',
    '"owner.github.io/tool" -repo:owner/tool',
  ]);
  assert.deepEqual(ghArgs('search/code', { q: 'a b', per_page: '100' }), ['api', '-X', 'GET', 'search/code', '-f', 'q=a b', '-f', 'per_page=100']);
});

test('what GitHub refuses is reported as not available, never as zero', async () => {
  const refused = { status: 403, message: 'Must have push access to repository' };
  const { api } = fakeGitHub({
    'repos/owner/tool/traffic/views': refused,
    'repos/owner/tool/traffic/clones': refused,
    'repos/owner/tool/traffic/popular/referrers': refused,
    'repos/owner/tool/traffic/popular/paths': refused,
    'search/code': { status: 422, message: 'Validation Failed' },
  });
  const m = await collect('owner/tool', api, { now: NOW });
  assert.equal(m.views.count, null);
  assert.equal(m.clones.uniques, null);
  assert.equal(m.referrers, null);
  assert.equal(m.workflowsElsewhere.repositories, null);
  const markdown = renderMarkdown(m);
  assert.match(markdown, /\| Repository views, last 14 days \| not available \(HTTP 403: Must have push access to repository\) \|/);
  assert.match(markdown, /\| Workflows of other owners that name it \| not available \(HTTP 422: Validation Failed\) \|/);
  assert.match(markdown, /\*\*Referring sites, 14 days:\*\* not available\./);
  assert.match(metricsRow(m), /^\| 2026-12-15 \| n\/a \| n\/a \| n\/a \| n\/a \| n\/a \| 3 \| 1 \| 1 \| 2 \| \|$/);
});

test('follows pages and says when it stopped early', async () => {
  const many = count => Array.from({ length: count }, (_, i) => ({ user: user(`person${i}`), merged_at: null }));
  const { api, calls } = fakeGitHub({
    'repos/owner/tool/pulls': ({ page }) => ok(page === '1' ? many(100) : many(5)),
    'repos/owner/tool/issues': () => ok(many(100).map(item => ({ ...item, state: 'open' }))),
  });
  const m = await collect('owner/tool', api, { now: NOW });
  assert.equal(m.pullRequests.external, 105);
  assert.equal(m.pullRequests.truncated, false);
  assert.equal(calls.filter(call => call.path === 'repos/owner/tool/pulls').length, 2);
  assert.equal(m.issues.total, 1000);
  assert.equal(m.issues.truncated, true);
  assert.match(renderMarkdown(m), /\| Issues opened by others, all time \| 1000 or more \|/);
});

test('a long search result is shortened and said to be partial', async () => {
  const items = Array.from({ length: 12 }, (_, i) => ({ repository: { full_name: `user${String(i).padStart(2, '0')}/app` } }));
  const { api } = fakeGitHub({ 'search/code': ok({ total_count: 250, items }) });
  const markdown = renderMarkdown(await collect('owner/tool', api, { now: NOW }));
  assert.match(markdown, /\| Workflows of other owners that name it \| 12 or more: user00\/app, .*user09\/app, and 2 more \|/);
  assert.match(markdown, /news\.example: 4 views, 2 unique/);
});

test('names from GitHub cannot start Markdown, links, or mentions in the report', async () => {
  const { api } = fakeGitHub({
    'repos/owner/tool/traffic/popular/referrers': ok([{ referrer: '<img src=x onerror=alert(1)> @team [x](javascript:alert(1))', count: 1, uniques: 1 }]),
    'repos/owner/tool/traffic/popular/paths': ok([{ path: '/owner/tool`\n## injected', count: 1, uniques: 1 }]),
    'repos/owner/tool/releases': ok([{ tag_name: '<b>v1</b>|x' }]),
  });
  const markdown = renderMarkdown(await collect('owner/tool', api, { now: NOW }));
  assert.doesNotMatch(markdown, /<img|<b>|@team|\n## injected/);
  // An escaped bracket cannot close a link text.
  assert.doesNotMatch(markdown, /(?<!\\)\]\(javascript:/);
  assert.match(markdown, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(markdown, /`\/owner\/tool## injected`: 1 view, 1 unique/);
});

test('refuses anything but owner/name, and reads gh errors', async () => {
  for (const bad of ['owner', 'owner/tool/extra', '../tool', 'owner/.git', 'owner/tool;rm -rf ~', '-owner/tool', 'owner/to ol', '']) {
    assert.throws(() => parseRepository(bad), /Expected a repository as owner\/name/, bad);
  }
  assert.equal(parseRepository('ikooq/rundiff').name, 'rundiff');
  const { api } = fakeGitHub({ 'repos/owner/tool': { status: 404, message: 'Not Found' } });
  await assert.rejects(collect('owner/tool', api), /Cannot read owner\/tool: Not Found/);
  assert.deepEqual(parseGhError('gh: Must have push access to repository (HTTP 403)\n', '{"message":"Must have push access to repository","status":"403"}'), { status: 403, message: 'Must have push access to repository' });
  assert.deepEqual(parseGhError('gh: Not Found (HTTP 404)', ''), { status: 404, message: 'Not Found' });
  assert.deepEqual(parseGhError('error connecting to api.github.com', ''), { status: null, message: 'error connecting to api.github.com' });
});
