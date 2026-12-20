/**
 * Shared compatibility fixtures: small GitHub repositories, described once and
 * served by one GitHub double, so the web app's loaders, the GitHub Action,
 * and the browser extension read exactly the same runs. Every name and number
 * here is made up; no request leaves the test.
 */
export const REPOSITORY = 'octo/compat';
const REPOSITORY_ID = 7;
const START = Date.parse('2026-11-02T08:00:00Z');
const iso = ms => new Date(ms).toISOString().replace('.000Z', 'Z');
const sha = id => String(id).padStart(40, 'a').slice(-40).replace(/[^0-9a-f]/g, 'a');

export const runUrl = (id, attempt = null) => `https://github.com/${REPOSITORY}/actions/runs/${id}${attempt ? `/attempts/${attempt}` : ''}`;

/** A step: name, conclusion, and seconds from the attempt's start; `null` times are unknown. */
export const step = (name, start, end, conclusion = 'success') => ({ name, start, end, conclusion });
/** A job with its steps; `status` defaults to completed. */
export const job = (name, start, end, steps = [], conclusion = 'success', status = 'completed') => ({ name, start, end, steps, conclusion, status });

/** The same jobs, with `labels` as the runner labels of the job named `name`; others keep ubuntu-latest. */
export const onRunner = (jobs, name, labels) => jobs.map(item => (item.name === name ? { ...item, labels } : item));

/** The usual jobs of the CI workflow, `scale` stretching the test job. */
export function ciJobs(scale = 1, { testConclusion = 'success' } = {}) {
  const testEnd = Math.round(20 + 100 * scale);
  return [
    job('lint', 0, 40, [step('Set up job', 0, 2), step('Install', 2, 22), step('Lint', 22, 40)]),
    job('test (ubuntu)', 0, testEnd, [step('Set up job', 0, 3), step('Install', 3, 20),
      step('Run tests', 20, testEnd, testConclusion)], testConclusion),
    job('build', 0, 90, [step('Set up job', 0, 2), step('Compile', 2, 88), step('Upload', 88, 90)]),
  ];
}

/**
 * A run: `attempts` is a list of { conclusion, jobs, status }, oldest first; the
 * last is what GitHub shows for the run. Minutes place it in time.
 */
export function run(id, number, minute, attempts, { workflowId = 11, workflowName = 'CI', branch = 'main', event = 'push', path = '.github/workflows/ci.yml' } = {}) {
  return { id, number, minute, attempts, workflowId, workflowName, branch, event, path };
}

/** One attempt that succeeded with these jobs. */
export const success = jobs => ({ status: 'completed', conclusion: 'success', jobs });

function attemptStart(entry, attempt) {
  return START + entry.minute * 60_000 + (attempt - 1) * 30 * 60_000;
}

function metadata(entry, attempt) {
  const data = entry.attempts[attempt - 1];
  const started = attemptStart(entry, attempt);
  return {
    id: entry.id, name: entry.workflowName, workflow_id: entry.workflowId, run_number: entry.number, run_attempt: attempt,
    status: data.status, conclusion: data.conclusion, event: entry.event, head_branch: entry.branch, head_sha: sha(entry.id),
    path: entry.path, created_at: iso(START + entry.minute * 60_000), run_started_at: iso(started), updated_at: iso(started + 3_600_000),
    head_repository: { id: REPOSITORY_ID, full_name: REPOSITORY }, repository: { id: REPOSITORY_ID, full_name: REPOSITORY },
    html_url: runUrl(entry.id),
  };
}

function jobsOf(entry, attempt) {
  const started = attemptStart(entry, attempt);
  const at = seconds => (seconds === null ? null : iso(started + seconds * 1000));
  return entry.attempts[attempt - 1].jobs.map((item, index) => ({
    id: entry.id * 100 + attempt * 10 + index, run_id: entry.id, run_attempt: attempt, name: item.name,
    status: item.status, conclusion: item.status === 'completed' ? item.conclusion : null,
    started_at: at(item.start), completed_at: item.status === 'completed' ? at(item.end) : null,
    // GitHub reports the runs-on labels of every job.
    labels: item.labels ?? ['ubuntu-latest'],
    steps: item.steps.map((part, number) => ({ number: number + 1, name: part.name, status: 'completed', conclusion: part.conclusion,
      started_at: at(part.start), completed_at: at(part.end) })),
  }));
}

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/**
 * A read-only GitHub REST double for one repository. It answers the requests
 * RunDiff makes and records them; anything else is a 404, as GitHub would say.
 */
export function githubDouble(runs, { defaultBranch = 'main' } = {}) {
  const calls = [];
  const byId = new Map(runs.map(entry => [entry.id, entry]));
  const fetchImpl = async (target, init = {}) => {
    const url = new URL(String(target));
    calls.push({ path: url.pathname + url.search, credentials: init.credentials ?? null });
    if (url.origin !== 'https://api.github.com') return json({ message: 'Not Found' }, 404);
    const path = url.pathname;
    if (path === `/repos/${REPOSITORY}`) return json({ id: REPOSITORY_ID, full_name: REPOSITORY, default_branch: defaultBranch, private: false });
    const listing = path.match(/^\/repos\/[^/]+\/[^/]+\/actions\/workflows\/(\d+)\/runs$/);
    if (listing) {
      const [from, to] = (url.searchParams.get('created') ?? '..').split('..').map(value => (value ? Date.parse(value) : null));
      const rows = runs
        .map(entry => metadata(entry, entry.attempts.length))
        .filter(item => item.workflow_id === Number(listing[1]) && item.head_branch === url.searchParams.get('branch'))
        .filter(item => url.searchParams.get('status') !== 'success' || (item.status === 'completed' && item.conclusion === 'success'))
        .filter(item => (from === null || Date.parse(item.created_at) >= from) && (to === null || Date.parse(item.created_at) <= to + 999))
        .sort((a, b) => b.run_number - a.run_number);
      const size = Number(url.searchParams.get('per_page') ?? 30);
      const page = Number(url.searchParams.get('page') ?? 1);
      return json({ total_count: rows.length, workflow_runs: rows.slice((page - 1) * size, page * size) });
    }
    const match = path.match(/^\/repos\/[^/]+\/[^/]+\/actions\/runs\/(\d+)(?:\/attempts\/(\d+))?(\/jobs)?$/);
    const entry = match && byId.get(Number(match[1]));
    if (!entry) return json({ message: 'Not Found' }, 404);
    const attempt = match[2] ? Number(match[2]) : entry.attempts.length;
    if (attempt < 1 || attempt > entry.attempts.length) return json({ message: 'Not Found' }, 404);
    if (!match[3]) return json(metadata(entry, attempt));
    const jobs = jobsOf(entry, attempt);
    const size = Number(url.searchParams.get('per_page') ?? 30);
    const page = Number(url.searchParams.get('page') ?? 1);
    return json({ total_count: jobs.length, jobs: jobs.slice((page - 1) * size, page * size) });
  };
  return { calls, fetchImpl };
}

/** Five earlier successes of CI on main, a little different each time. */
export function earlierSuccesses({ first = 101, number = 41, minute = 0 } = {}) {
  return [1, 0.9, 1.05, 0.95, 1.1].map((scale, index) =>
    run(first + index, number + index, minute + index * 60, [success(ciJobs(scale))]));
}
