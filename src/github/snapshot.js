import { parseTimestamp } from '../core/time.js';
import { isLabelList } from '../core/runner.js';

// A narrow JSON boundary: arbitrary imported properties never enter app state.
/** Jobs and steps together; a larger run or file is refused. */
export const MAX_ITEMS = 20000;
const object = (value, path) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${path} must be an object.`);
  return value;
};
const string = (value, path) => {
  if (typeof value !== 'string' || value.length > 20000) throw new Error(`${path} must be a string of at most 20,000 characters.`);
  return value;
};
const integer = (value, path, min = 1) => {
  if (!Number.isSafeInteger(value) || value < min) throw new Error(`${path} must be a safe integer >= ${min}.`);
  return value;
};
function time(value, path) {
  if (value == null) return null;
  if (parseTimestamp(value) === null) {
    throw new Error(`${path} must be an ISO timestamp or null.`);
  }
  return value;
}
function timing(value, path) {
  return {
    status: string(value.status, `${path}.status`),
    conclusion: value.conclusion == null ? null : string(value.conclusion, `${path}.conclusion`),
    startedAt: time(value.startedAt, `${path}.startedAt`),
    completedAt: time(value.completedAt, `${path}.completedAt`)
  };
}

const BRANCH = /^[^\u0000-\u001f\u007f]{1,255}$/;
const EVENT = /^[a-z_]{1,64}$/;
const REPOSITORY = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const SHA = /^[0-9a-f]{40}$/;
// GitHub reads workflows only from files directly in .github/workflows.
export const WORKFLOW_PATH = /^\.github\/workflows\/[^/\u0000-\u001f\u007f]{1,200}\.ya?ml$/;

/**
 * Where a run came from: its workflow and the file that defines it, branch,
 * trigger, source repository, and commit. Optional, so older snapshots stay
 * valid; unknown fields are null. Comparisons derive their warnings from it
 * instead of trusting a link or a caller.
 */
function context(input) {
  if (input === undefined || input === null) return null;
  object(input, 'Snapshot.context');
  const pick = (value, test, path) => {
    if (value === undefined || value === null) return null;
    if (!test(value)) throw new Error(`${path} is not valid.`);
    return value;
  };
  return {
    workflowId: pick(input.workflowId, value => Number.isSafeInteger(value) && value > 0, 'Snapshot.context.workflowId'),
    branch: pick(input.branch, value => typeof value === 'string' && BRANCH.test(value), 'Snapshot.context.branch'),
    event: pick(input.event, value => typeof value === 'string' && EVENT.test(value), 'Snapshot.context.event'),
    headRepository: pick(input.headRepository, value => typeof value === 'string' && REPOSITORY.test(value), 'Snapshot.context.headRepository'),
    headSha: pick(input.headSha, value => typeof value === 'string' && SHA.test(value), 'Snapshot.context.headSha'),
    workflowPath: pick(input.workflowPath, value => typeof value === 'string' && WORKFLOW_PATH.test(value), 'Snapshot.context.workflowPath'),
  };
}

export function validateSnapshot(input) {
  object(input, 'Snapshot');
  if (input.schemaVersion !== 1) throw new Error('Unsupported snapshot schemaVersion. Expected 1.');
  if (!Array.isArray(input.jobs)) throw new Error('Snapshot.jobs must be an array.');
  let items = input.jobs.length;
  if (items > MAX_ITEMS) throw Object.assign(new Error('Snapshot contains too many jobs or steps (limit 20,000).'), { kind: 'too-large' });
  const repository = string(input.repository, 'Snapshot.repository');
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) throw new Error('Snapshot.repository must be owner/repo.');
  const runId = integer(input.runId, 'Snapshot.runId');
  const attempt = integer(input.attempt, 'Snapshot.attempt');
  // Reconstruct the URL; never trust an imported hyperlink or its credentials/query.
  const url = `https://github.com/${repository}/actions/runs/${runId}/attempts/${attempt}`;
  return {
    schemaVersion: 1, repository,
    workflowName: string(input.workflowName, 'Snapshot.workflowName'),
    runId, attempt, url, ...timing(input, 'Snapshot'),
    context: context(input.context),
    jobs: input.jobs.map((rawJob, index) => {
      const path = `jobs[${index}]`;
      const job = object(rawJob, path);
      if (!Array.isArray(job.steps)) throw new Error(`${path}.steps must be an array.`);
      items += job.steps.length;
      if (items > MAX_ITEMS) throw Object.assign(new Error('Snapshot contains too many jobs or steps (limit 20,000).'), { kind: 'too-large' });
      // Optional: older snapshots have no labels, and unknown labels are null.
      if (job.labels != null && !isLabelList(job.labels)) throw new Error(`${path}.labels must be a list of 1 to 20 runner labels.`);
      return {
        id: integer(job.id, `${path}.id`), name: string(job.name, `${path}.name`), ...timing(job, path),
        labels: job.labels == null ? null : [...job.labels],
        steps: job.steps.map((rawStep, stepIndex) => {
          const stepPath = `${path}.steps[${stepIndex}]`;
          const step = object(rawStep, stepPath);
          return { number: integer(step.number, `${stepPath}.number`), name: string(step.name, `${stepPath}.name`), ...timing(step, stepPath) };
        })
      };
    })
  };
}

export function normalizeRun(run, jobs, repository) {
  // updated_at is not a completion timestamp (later edits can change it).
  // For completed attempts use the last job finish, preserving unknown when any
  // non-skipped job lacks a completion time. Never sum parallel jobs.
  const timedJobs = jobs.filter(job => job.conclusion !== 'skipped');
  const ends = timedJobs.map(job => Date.parse(job.completed_at));
  const completedAt = run.status === 'completed' && timedJobs.length > 0 &&
    timedJobs.every(job => job.status === 'completed') && ends.every(Number.isFinite)
    ? new Date(Math.max(...ends)).toISOString() : null;
  const common = item => ({ status: item.status, conclusion: item.conclusion ?? null,
    startedAt: item.started_at ?? null, completedAt: item.completed_at ?? null });
  return validateSnapshot({
    schemaVersion: 1, repository, workflowName: run.name ?? String(run.workflow_id),
    runId: run.id, attempt: run.run_attempt,
    status: run.status, conclusion: run.conclusion ?? null,
    startedAt: run.run_started_at ?? null, completedAt,
    // Ignore what does not fit, rather than reject a run over its context.
    context: {
      workflowId: Number.isSafeInteger(run.workflow_id) && run.workflow_id > 0 ? run.workflow_id : null,
      branch: typeof run.head_branch === 'string' && BRANCH.test(run.head_branch) ? run.head_branch : null,
      event: typeof run.event === 'string' && EVENT.test(run.event) ? run.event : null,
      headRepository: typeof run.head_repository?.full_name === 'string' && REPOSITORY.test(run.head_repository.full_name)
        ? run.head_repository.full_name : null,
      headSha: typeof run.head_sha === 'string' && SHA.test(run.head_sha) ? run.head_sha : null,
      workflowPath: typeof run.path === 'string' && WORKFLOW_PATH.test(run.path) ? run.path : null,
    },
    // Labels GitHub reports oddly are left unknown rather than refusing the run.
    jobs: jobs.map(job => ({ id: job.id, name: job.name, ...common(job), labels: isLabelList(job.labels) ? job.labels : null,
      steps: (job.steps ?? []).map(step => ({ number: step.number, name: step.name, ...common(step) })) }))
  });
}

export const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
export async function importSnapshot(file) {
  if (!file || typeof file.text !== 'function') throw new Error('Choose a JSON snapshot file for each run.');
  if (!Number.isFinite(file.size) || file.size > MAX_IMPORT_BYTES) throw new Error('Each snapshot must be at most 10 MiB.');
  let input;
  try { input = JSON.parse(await file.text()); }
  catch { throw new Error('The selected file is not valid JSON. Expected a RunDiff schemaVersion 1 snapshot.'); }
  return validateSnapshot(input);
}
