import { historyMatrixWarning, matrixChanges, matrixJobNames, pairMatrixWarning, sharedJobNames } from '../core/matrix.js';
import { WORKFLOW_PATH } from './snapshot.js';

/**
 * The workflow file a run used, read at the run's commit from
 * raw.githubusercontent.com. That host serves public repository files without
 * spending the 60 anonymous GitHub API requests an hour. The text is only
 * parsed as data, never run, and a file that cannot be read is skipped: the
 * check it allows is extra, so its absence never stops an analysis.
 */
export const RAW_HOST = 'https://raw.githubusercontent.com';
export const MAX_WORKFLOW_BYTES = 1024 * 1024;
const TIMEOUT_MS = 10000;
const REPOSITORY = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const SHA = /^[0-9a-f]{40}$/;

/**
 * Events whose run used the file at its head commit. A pull_request run uses a
 * merge commit, and pull_request_target or workflow_run the default branch, so
 * the file at their head commit may not be the one that ran.
 */
const SAME_COMMIT_EVENTS = new Set(['push', 'schedule', 'workflow_dispatch', 'merge_group']);

/** Where to read the workflow file a run used, or null if RunDiff cannot tell. */
export function workflowFileUrl(snapshot) {
  const repository = snapshot?.repository;
  const { headSha, workflowPath, event } = snapshot?.context ?? {};
  if (typeof repository !== 'string' || !REPOSITORY.test(repository)) return null;
  if (typeof headSha !== 'string' || !SHA.test(headSha)) return null;
  if (typeof workflowPath !== 'string' || !WORKFLOW_PATH.test(workflowPath) || !SAME_COMMIT_EVENTS.has(event)) return null;
  return `${RAW_HOST}/${repository}/${headSha}/${workflowPath.split('/').map(encodeURIComponent).join('/')}`;
}

/** The text of a workflow file, or null if it cannot be read. Only cancelling rejects. */
export async function readWorkflowFile(url, { fetchImpl = globalThis.fetch, signal } = {}) {
  try {
    const response = await fetchImpl(url, {
      credentials: 'omit', referrerPolicy: 'no-referrer',
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]) : AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return null;
    if (Number(response.headers.get('content-length')) > MAX_WORKFLOW_BYTES) return null;
    const text = await response.text();
    return text.length > MAX_WORKFLOW_BYTES ? null : text;
  } catch (error) {
    if (signal?.aborted) throw error;
    return null;
  }
}

/**
 * Matrix job names of workflow files, read once per file. A file at a commit
 * never changes, so the answers are kept, up to `maxFiles`.
 */
export function createWorkflowFiles({ fetchImpl = globalThis.fetch, maxFiles = 30 } = {}) {
  const files = new Map();
  const read = (url, signal) => {
    const pending = readWorkflowFile(url, { fetchImpl, signal }).then(text => (text === null ? null : matrixJobNames(text)));
    files.set(url, pending);
    while (files.size > maxFiles) files.delete(files.keys().next().value);
    return pending;
  };
  return {
    /** The matrix job names of a run's workflow file, or null if unknown. */
    async names(snapshot, { signal } = {}) {
      const url = workflowFileUrl(snapshot);
      if (!url) return null;
      const known = files.get(url);
      if (known) {
        // A read that an earlier, cancelled analysis started is repeated for this one.
        try { return await known; } catch (error) { if (signal?.aborted) throw error; }
      }
      return read(url, signal);
    },
  };
}

/**
 * The check is extra: if it fails for any reason but cancelling, the analysis
 * goes on without its warning.
 */
async function quietly(signal, fallback, check) {
  try {
    return await check();
  } catch (error) {
    if (signal?.aborted) throw error;
    return fallback;
  }
}

/** Whether the candidate's file names any of these jobs by its matrix values. */
const relevant = (names, jobNames) => Boolean(names) && jobNames.some(name => names.has(name));

/**
 * The matrix warning for two runs, or null. The baseline's file is read only
 * when a job of the candidate is named by matrix values that could hide others.
 */
export async function pairMatrixCheck(baseline, candidate, { files, signal } = {}) {
  return quietly(signal, null, async () => {
    const jobNames = sharedJobNames(baseline, candidate);
    const candidateNames = await files.names(candidate, { signal });
    if (!relevant(candidateNames, jobNames)) return null;
    const baselineNames = await files.names(baseline, { signal });
    return pairMatrixWarning(matrixChanges(baselineNames, candidateNames, jobNames));
  });
}

/**
 * The matrix warning for a run and its earlier runs (newest first), and the
 * warning for each earlier run beside the candidate, for its replay.
 */
export async function historyMatrixCheck(candidate, baselines, { files, signal } = {}) {
  const none = { warning: null, pairWarnings: baselines.map(() => null) };
  return quietly(signal, none, async () => {
    const candidateNames = await files.names(candidate, { signal });
    if (!relevant(candidateNames, (candidate?.jobs ?? []).map(job => job.name))) return none;
    const perRun = await Promise.all(baselines.map(async baseline => {
      const names = await files.names(baseline, { signal });
      return names ? matrixChanges(names, candidateNames, sharedJobNames(baseline, candidate)) : null;
    }));
    return { warning: historyMatrixWarning(perRun.filter(Boolean)), pairWarnings: perRun.map(changes => pairMatrixWarning(changes)) };
  });
}
