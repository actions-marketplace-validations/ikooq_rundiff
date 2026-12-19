/**
 * What GitHub records about a repository, read through the GitHub CLI and printed as
 * Markdown, or as JSON with --json.
 *
 *   node scripts/metrics.js [owner/repo] [--json]
 *
 * Read-only: every request is a GET, sent by `gh` with its own sign-in; this script never
 * sees a token. Traffic needs push access to the repository. RunDiff has no analytics,
 * so nothing here counts visits to the web app or runs of the Action. A count that
 * GitHub did not give is null, never zero.
 */
import { execFile } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { safeText } from '../src/io/markdown.js';

export const DEFAULT_REPOSITORY = 'ikooq/rundiff';
const REPOSITORY = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9._-]{1,100}$/;
const PAGE_SIZE = 100;
const MAX_PAGES = 10;

export const NOT_MEASURED = [
  'Visits to the GitHub Pages demo: RunDiff has no analytics, and GitHub does not report Pages traffic. Repository views are not demo visits.',
  'Runs of the Action in other repositories: code search finds only workflow files on the default branch of indexed public repositories, so it is a lower bound of adoption, not of use.',
  'Discussions, posts, and messages outside GitHub issues and pull requests.',
];

export function parseRepository(value = DEFAULT_REPOSITORY) {
  if (typeof value !== 'string' || !REPOSITORY.test(value) || value.split('/')[1].startsWith('.')) {
    throw new Error(`Expected a repository as owner/name, got ${JSON.stringify(String(value).slice(0, 80))}.`);
  }
  const [owner, name] = value.split('/');
  return { owner, name, fullName: value };
}

/** Arguments for one GET through `gh api`; fields become query parameters. No shell is involved. */
export function ghArgs(apiPath, fields = {}) {
  const args = ['api', '-X', 'GET', apiPath];
  for (const [key, value] of Object.entries(fields)) args.push('-f', `${key}=${value}`);
  return args;
}

/** `gh api` prints "gh: <message> (HTTP <status>)" on stderr when GitHub refuses. */
export function parseGhError(stderr = '', stdout = '') {
  const status = Number(/\(HTTP (\d{3})\)/.exec(stderr)?.[1]) || null;
  let message = null;
  try { message = JSON.parse(stdout).message ?? null; } catch { /* not JSON */ }
  message ??= stderr.replace(/^gh:\s*/, '').replace(/\s*\(HTTP \d{3}\)\s*$/, '').trim() || 'gh failed';
  return { status, message };
}

/** One read-only request through the GitHub CLI: { status: 200, data } or { status, message }. */
export function ghApi(apiPath, fields = {}) {
  return new Promise((resolve, reject) => {
    execFile('gh', ghArgs(apiPath, fields), { maxBuffer: 16 * 1024 * 1024, windowsHide: true }, (error, stdout, stderr) => {
      if (error?.code === 'ENOENT') { reject(new Error('The GitHub CLI (gh) is not installed or not on PATH.')); return; }
      if (error) { resolve(parseGhError(stderr, stdout)); return; }
      try { resolve({ status: 200, data: JSON.parse(stdout) }); }
      catch { resolve({ status: null, message: 'gh returned something other than JSON' }); }
    });
  });
}

async function allPages(api, apiPath, fields = {}) {
  const items = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const answer = await api(apiPath, { ...fields, per_page: String(PAGE_SIZE), page: String(page) });
    if (answer.status !== 200) return answer;
    if (!Array.isArray(answer.data)) return { status: null, message: 'expected a list' };
    items.push(...answer.data);
    if (answer.data.length < PAGE_SIZE) return { status: 200, data: items, truncated: false };
  }
  return { status: 200, data: items, truncated: true };
}

/** Requests everything the summary needs. `api(path, fields)` answers like ghApi. */
export async function collect(repository, api, { now = new Date() } = {}) {
  const { owner, name, fullName } = parseRepository(repository);
  const base = `repos/${fullName}`;
  const repo = await api(base);
  if (repo.status !== 200) throw new Error(`Cannot read ${fullName}: ${repo.message ?? `HTTP ${repo.status}`}.`);
  const raw = {
    repo,
    views: await api(`${base}/traffic/views`),
    clones: await api(`${base}/traffic/clones`),
    referrers: await api(`${base}/traffic/popular/referrers`),
    paths: await api(`${base}/traffic/popular/paths`),
    issues: await allPages(api, `${base}/issues`, { state: 'all' }),
    pulls: await allPages(api, `${base}/pulls`, { state: 'all' }),
    releases: await allPages(api, `${base}/releases`),
    mentions: await api('search/issues', { q: `"${fullName}" -repo:${fullName}` }),
    // The owner's other repositories are not adoption, so this search leaves out all of them.
    workflows: await api('search/code', { q: `"${fullName}" path:.github/workflows -user:${owner}`, per_page: String(PAGE_SIZE) }),
    pagesLinks: await api('search/code', { q: `"${owner}.github.io/${name}" -repo:${fullName}`, per_page: String(PAGE_SIZE) }),
  };
  return summarize(fullName, raw, now);
}

const unavailable = answer => `not available (${answer.status ? `HTTP ${answer.status}: ` : ''}${answer.message ?? 'no answer'})`;
const isBot = user => user?.type === 'Bot' || /\[bot\]$/.test(user?.login ?? '');

function traffic(answer, countKey) {
  if (answer.status !== 200) return { count: null, uniques: null, from: null, to: null, note: unavailable(answer) };
  const days = Array.isArray(answer.data[countKey]) ? answer.data[countKey] : [];
  return {
    count: answer.data.count ?? null,
    uniques: answer.data.uniques ?? null,
    from: days[0]?.timestamp?.slice(0, 10) ?? null,
    to: days.at(-1)?.timestamp?.slice(0, 10) ?? null,
    note: null,
  };
}

function otherRepositories(answer, own, { otherOwners = false } = {}) {
  if (answer.status !== 200) return { repositories: null, note: unavailable(answer) };
  const items = answer.data.items ?? [];
  const ownOwner = own.split('/')[0].toLowerCase();
  const isOwn = full => full.toLowerCase() === own.toLowerCase() || (otherOwners && full.split('/')[0].toLowerCase() === ownOwner);
  const names = items.map(item => item.repository?.full_name).filter(full => full && !isOwn(full));
  return {
    repositories: [...new Set(names)].sort(),
    // One page of search results; more files matched than it holds.
    more: (answer.data.total_count ?? 0) > items.length,
    note: answer.data.incomplete_results ? 'GitHub reported incomplete search results' : null,
  };
}

/** Pure: turns the raw answers into counts. */
export function summarize(fullName, raw, now = new Date()) {
  const owner = fullName.split('/')[0].toLowerCase();
  const byOthers = item => item.user?.login?.toLowerCase() !== owner && !isBot(item.user);
  const repo = raw.repo.data;
  const issueList = raw.issues.status === 200 ? raw.issues.data.filter(item => !item.pull_request) : null;
  const pullList = raw.pulls.status === 200 ? raw.pulls.data : null;
  const external = pullList?.filter(byOthers) ?? null;
  return {
    repository: fullName,
    observed: now.toISOString().slice(0, 10),
    stars: repo.stargazers_count ?? null,
    forks: repo.forks_count ?? null,
    watchers: repo.subscribers_count ?? null,
    views: traffic(raw.views, 'views'),
    clones: traffic(raw.clones, 'clones'),
    referrers: raw.referrers.status === 200 ? raw.referrers.data.map(({ referrer, count, uniques }) => ({ referrer, count, uniques })) : null,
    paths: raw.paths.status === 200 ? raw.paths.data.slice(0, 5).map(({ path: page, count, uniques }) => ({ path: page, count, uniques })) : null,
    issues: issueList && {
      open: issueList.filter(item => item.state === 'open').length,
      total: issueList.length,
      byOthers: issueList.filter(byOthers).length,
      truncated: raw.issues.truncated,
    },
    issuesNote: issueList ? null : unavailable(raw.issues),
    pullRequests: pullList && {
      total: pullList.length,
      external: external.length,
      externalMerged: external.filter(item => item.merged_at).length,
      bots: pullList.filter(item => isBot(item.user)).length,
      truncated: raw.pulls.truncated,
    },
    pullRequestsNote: pullList ? null : unavailable(raw.pulls),
    releases: raw.releases.status === 200 ? { count: raw.releases.data.length, latest: raw.releases.data[0]?.tag_name ?? null } : null,
    mentions: raw.mentions.status === 200 ? { count: raw.mentions.data.total_count ?? null, note: null } : { count: null, note: unavailable(raw.mentions) },
    workflowsElsewhere: otherRepositories(raw.workflows, fullName, { otherOwners: true }),
    pagesLinksElsewhere: otherRepositories(raw.pagesLinks, fullName),
    notMeasured: NOT_MEASURED,
  };
}

// Notes quote GitHub's error messages, so they are escaped like any other outside text.
const note = text => safeText(text ?? 'not available', 200);
const value = (count, why) => count === null || count === undefined ? note(why) : String(count);
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
const repositories = ({ repositories: list, more, note: why }) => {
  if (list === null) return note(why);
  if (list.length === 0) return more ? '0 in the first page of results' : '0';
  const shown = list.slice(0, 10).map(full => safeText(full, 100)).join(', ');
  return `${list.length}${more ? ' or more' : ''}: ${shown}${list.length > 10 ? `, and ${list.length - 10} more` : ''}`;
};
const span = traffic => traffic.from ? `${traffic.from} to ${traffic.to}` : 'last 14 days';

export function renderMarkdown(m) {
  const lines = [
    `## Repository metrics: ${safeText(m.repository, 140)}, ${m.observed}`,
    '',
    '| Metric | Value |',
    '| --- | --- |',
    `| Stars | ${value(m.stars)} |`,
    `| Forks | ${value(m.forks)} |`,
    `| Watchers | ${value(m.watchers)} |`,
    `| Repository views, ${span(m.views)} | ${m.views.count === null ? note(m.views.note) : `${m.views.count} (${m.views.uniques} unique visitors)`} |`,
    `| Clones, ${span(m.clones)} | ${m.clones.count === null ? note(m.clones.note) : `${m.clones.count} (${m.clones.uniques} unique cloners)`} |`,
    `| Open issues | ${m.issues ? m.issues.open : note(m.issuesNote)} |`,
    `| Issues opened by others, all time | ${m.issues ? `${m.issues.byOthers}${m.issues.truncated ? ' or more' : ''}` : note(m.issuesNote)} |`,
    `| Pull requests by others, all time | ${m.pullRequests ? `${m.pullRequests.external} (${m.pullRequests.externalMerged} merged)${m.pullRequests.truncated ? ', first 1,000 only' : ''}` : note(m.pullRequestsNote)} |`,
    `| Releases | ${m.releases ? `${m.releases.count}${m.releases.latest ? ` (latest ${safeText(m.releases.latest, 60)})` : ''}` : 'not available'} |`,
    `| Issues and pull requests elsewhere that name the repository | ${value(m.mentions.count, m.mentions.note)} |`,
    `| Workflows of other owners that name it | ${repositories(m.workflowsElsewhere)} |`,
    `| Other repositories that link its Pages site | ${repositories(m.pagesLinksElsewhere)} |`,
    '',
  ];
  const list = (title, items, describe) => {
    if (items === null) return [`**${title}:** not available.`, ''];
    if (items.length === 0) return [`**${title}:** none recorded.`, ''];
    return [`**${title}:**`, '', ...items.map(item => `- ${describe(item)}`), ''];
  };
  lines.push(...list('Referring sites, 14 days', m.referrers, r => `${safeText(r.referrer, 100)}: ${plural(r.count, 'view')}, ${r.uniques} unique`));
  lines.push(...list('Most viewed pages, 14 days', m.paths, p => `\`${String(p.path).replace(/[`\r\n]/g, '').slice(0, 120)}\`: ${plural(p.count, 'view')}, ${p.uniques} unique`));
  lines.push('Repository traffic includes the owner\'s own visits, and clones may include automated checkouts. GitHub reports traffic a day or more late.', '');
  lines.push('**Not measured here:**', '', ...m.notMeasured.map(text => `- ${text}`), '');
  lines.push('Row for docs/METRICS.md:', '', metricsRow(m), '');
  return lines.join('\n');
}

/** One row for the table in docs/METRICS.md. */
export function metricsRow(m) {
  const cell = count => count === null || count === undefined ? 'n/a' : String(count);
  return `| ${m.observed} | ${m.views.from ? `${m.views.from} – ${m.views.to}` : 'n/a'} | ${cell(m.views.count)} | ${cell(m.views.uniques)} | ${cell(m.clones.count)} | ${cell(m.clones.uniques)} | ${cell(m.stars)} | ${cell(m.forks)} | ${cell(m.issues?.byOthers)} | ${cell(m.pullRequests?.external)} | |`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const rest = args.filter(arg => arg !== '--json');
  try {
    if (rest.length > 1 || rest.some(arg => arg.startsWith('-'))) throw new Error('Usage: node scripts/metrics.js [owner/repo] [--json]');
    const metrics = await collect(rest[0] ?? DEFAULT_REPOSITORY, ghApi);
    process.stdout.write(json ? `${JSON.stringify(metrics, null, 2)}\n` : renderMarkdown(metrics));
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}
