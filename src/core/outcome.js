import { parseTimestamp } from './time.js';

// Imported snapshots can hold any text here, and the result is put into links.
const REPOSITORY = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const FAILED = new Set(['failure', 'timed_out', 'startup_failure']);
const UNSUCCESSFUL = new Set([...FAILED, 'cancelled', 'action_required', 'stale']);

export function isUnsuccessful(item) {
  return UNSUCCESSFUL.has(item?.conclusion);
}

/**
 * True when the shorter side did not succeed. Work that stops early takes less
 * time, so such a difference says nothing about speed.
 */
export function stoppedEarly(deltaMs, baseline, candidate) {
  if (typeof deltaMs !== 'number' || !Number.isFinite(deltaMs) || deltaMs === 0) return false;
  return isUnsuccessful(deltaMs < 0 ? candidate : baseline);
}

/** A sentence for exports and warnings, or null when the times are comparable. */
export function stoppedEarlyWarning(deltaMs, baseline, candidate) {
  if (!stoppedEarly(deltaMs, baseline, candidate)) return null;
  return deltaMs < 0
    ? `The candidate run did not succeed (${candidate.conclusion}), so its shorter time is not a speedup.`
    : `The baseline run did not succeed (${baseline.conclusion}), so the candidate's longer time is not a slowdown.`;
}

/**
 * Unsuccessful jobs of one run, earliest finish first: later failures are often
 * jobs that only report an earlier one. Cancelled jobs are listed only when
 * nothing failed. The order is an observation, not a proven cause.
 */
/**
 * Why a run has no elapsed time although nothing about it is missing: it has
 * no jobs, or every job was skipped. Null otherwise, including when a time is
 * really unknown.
 */
export function noTimeReason(run) {
  if (!Array.isArray(run?.jobs)) return null;
  if (run.jobs.length === 0) return 'has no jobs';
  return run.jobs.every(job => job.conclusion === 'skipped') ? 'skipped every job' : null;
}

// Public runs without jobs were seen waiting for approval or failing to start.
// GitHub's conclusion says which; RunDiff does not guess beyond it.
function noJobsReason(conclusion) {
  if (conclusion === 'action_required') {
    return 'GitHub lists no jobs because the run is waiting for approval (Action required), as GitHub asks for some pull requests from contributors. No job has started.';
  }
  if (conclusion === 'startup_failure') {
    return 'GitHub lists no jobs because the workflow failed to start (Startup failure). The run page on GitHub shows the reason.';
  }
  return 'GitHub lists no jobs for this run, so it ended before any job started.';
}

export function describeFailures(run) {
  const jobs = run.jobs.filter(isUnsuccessful);
  const failed = jobs.filter(job => FAILED.has(job.conclusion));
  // A successful run can contain cancelled jobs that were never required.
  const unsuccessful = isUnsuccessful(run) || failed.length > 0;
  const shown = failed.length ? failed : unsuccessful ? jobs : [];
  const started = parseTimestamp(run.startedAt);
  const items = shown.map(job => {
    const step = job.steps.find(item => FAILED.has(item.conclusion)) ?? job.steps.find(isUnsuccessful) ?? null;
    const finished = parseTimestamp(job.completedAt);
    return {
      name: job.name,
      conclusion: job.conclusion,
      step: step?.name ?? null,
      elapsedMs: started === null || finished === null || finished < started ? null : finished - started,
      url: REPOSITORY.test(run.repository)
        ? `https://github.com/${run.repository}/actions/runs/${run.runId}/job/${job.id}` : null,
    };
  }).sort((a, b) => (a.elapsedMs ?? Infinity) - (b.elapsedMs ?? Infinity) || 0);
  return {
    unsuccessful,
    items,
    otherCancelled: failed.length ? jobs.filter(job => job.conclusion === 'cancelled').length : 0,
    noJobs: run.jobs.length === 0,
    noJobsReason: run.jobs.length === 0 ? noJobsReason(run.conclusion) : null,
  };
}
