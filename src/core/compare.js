import { parseTimestamp } from './time.js';
import { noTimeReason, stoppedEarlyWarning } from './outcome.js';
import { differentJobsWarning, findDifferentJobs } from './coverage.js';
import { pairRunnerWarning, runnerChange } from './runner.js';

/**
 * Pure deterministic comparison engine for two normalized GitHub Actions RunSnapshots.
 * @module core/compare
 */

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateFields(item, label, strings, integers) {
  for (const field of strings) {
    if (typeof item[field] !== 'string') throw new Error(`Invalid ${label}: ${field} must be a string.`);
  }
  for (const field of integers) {
    if (!Number.isSafeInteger(item[field]) || item[field] < 1) throw new Error(`Invalid ${label}: ${field} must be a positive safe integer.`);
  }
  if (item.conclusion != null && typeof item.conclusion !== 'string') throw new Error(`Invalid ${label}: conclusion must be a string or null.`);
  for (const field of ['startedAt', 'completedAt']) {
    if (item[field] != null && typeof item[field] !== 'string') throw new Error(`Invalid ${label}: ${field} must be a string or null.`);
  }
}

/**
 * Validate a RunSnapshot structure and schemaVersion.
 * Throws a descriptive Error if malformed.
 * @param {unknown} snapshot
 * @param {string} label
 */
function validateSnapshot(snapshot, label) {
  if (!isPlainObject(snapshot)) {
    throw new Error(`Invalid ${label} snapshot: expected a non-null object.`);
  }
  if (snapshot.schemaVersion !== 1) {
    throw new Error(
      `Invalid ${label} snapshot: expected schemaVersion 1, got ${String(snapshot.schemaVersion)}.`
    );
  }
  if (!Array.isArray(snapshot.jobs)) {
    throw new Error(`Invalid ${label} snapshot: expected "jobs" to be an array.`);
  }
  validateFields(snapshot, `${label} snapshot`, ['repository', 'workflowName', 'url', 'status'], ['runId', 'attempt']);

  for (let i = 0; i < snapshot.jobs.length; i += 1) {
    const job = snapshot.jobs[i];
    if (!isPlainObject(job)) {
      throw new Error(`Invalid ${label} snapshot: jobs[${i}] must be a non-null object.`);
    }
    if (typeof job.name !== 'string') {
      throw new Error(`Invalid ${label} snapshot: jobs[${i}].name must be a string.`);
    }
    if (!Array.isArray(job.steps)) {
      throw new Error(`Invalid ${label} snapshot: jobs[${i}].steps must be an array.`);
    }
    validateFields(job, `${label} jobs[${i}]`, ['status'], ['id']);
    for (let j = 0; j < job.steps.length; j += 1) {
      const step = job.steps[j];
      if (!isPlainObject(step)) {
        throw new Error(
          `Invalid ${label} snapshot: jobs[${i}].steps[${j}] must be a non-null object.`
        );
      }
      if (typeof step.name !== 'string') {
        throw new Error(
          `Invalid ${label} snapshot: jobs[${i}].steps[${j}].name must be a string.`
        );
      }
      validateFields(step, `${label} jobs[${i}].steps[${j}]`, ['status'], ['number']);
    }
  }
}

/**
 * Compute duration in milliseconds for a run, job, or step.
 * Requires status === "completed", conclusion !== "skipped",
 * valid ISO-8601 timestamps, and end >= start.
 * A valid zero duration stays 0. Otherwise returns null.
 * @param {Record<string, unknown>} item
 * @returns {number | null}
 */
function computeDurationMs(item) {
  if (item.status !== 'completed') {
    return null;
  }
  if (item.conclusion === 'skipped') {
    return null;
  }
  if (typeof item.startedAt !== 'string' || typeof item.completedAt !== 'string') {
    return null;
  }
  const startMs = parseTimestamp(item.startedAt);
  const endMs = parseTimestamp(item.completedAt);
  if (startMs === null || endMs === null) {
    return null;
  }
  const diff = endMs - startMs;
  if (diff < 0 || !Number.isFinite(diff)) {
    return null;
  }
  return diff;
}

/**
 * Compute deltaMs and deltaPercent from two durations.
 * @param {number | null} baselineDurationMs
 * @param {number | null} candidateDurationMs
 * @returns {{ deltaMs: number | null, deltaPercent: number | null }}
 */
function computeDelta(baselineDurationMs, candidateDurationMs) {
  if (baselineDurationMs === null || candidateDurationMs === null) {
    return { deltaMs: null, deltaPercent: null };
  }
  const deltaMs = candidateDurationMs - baselineDurationMs;
  const deltaPercent =
    baselineDurationMs === 0 ? null : (deltaMs / baselineDurationMs) * 100;
  return { deltaMs, deltaPercent };
}

/**
 * Count occurrences of item.name in an array.
 * @param {Array<{ name: string }>} items
 * @returns {Map<string, number>}
 */
function countByName(items) {
  const counts = new Map();
  for (const item of items) {
    counts.set(item.name, (counts.get(item.name) ?? 0) + 1);
  }
  return counts;
}

/**
 * Compare two lists of named items (jobs or steps) deterministically:
 * baseline input order, then candidate-only input order.
 * @template {{ name: string }} T
 * @param {T[]} baselineItems
 * @param {T[]} candidateItems
 * @param {string} keyPrefix
 * @param {(name: string) => void} onAmbiguous
 * @returns {Array<{
 *   key: string,
 *   name: string,
 *   change: 'matched' | 'added' | 'removed' | 'ambiguous',
 *   baseline: T | null,
 *   candidate: T | null,
 *   baselineDurationMs: number | null,
 *   candidateDurationMs: number | null,
 *   deltaMs: number | null,
 *   deltaPercent: number | null,
 *   statusChanged: boolean
 * }>}
 */
function alignItems(baselineItems, candidateItems, keyPrefix, onAmbiguous) {
  const bCounts = countByName(baselineItems);
  const cCounts = countByName(candidateItems);

  /** @type {Map<string, T>} */
  const uniqueCandidateByName = new Map();
  for (const item of candidateItems) {
    if ((bCounts.get(item.name) ?? 0) === 1 && (cCounts.get(item.name) ?? 0) === 1) {
      uniqueCandidateByName.set(item.name, item);
    }
  }

  /** @type {Map<string, number>} */
  const keyOccurrences = new Map();
  const nextKey = (name) => {
    const count = (keyOccurrences.get(name) ?? 0) + 1;
    keyOccurrences.set(name, count);
    return `${keyPrefix}:${name}:${count}`;
  };

  const rows = [];
  const reportedAmbiguous = new Set();
  const markAmbiguous = (name) => {
    if (!reportedAmbiguous.has(name)) {
      reportedAmbiguous.add(name);
      onAmbiguous(name);
    }
  };

  for (const bItem of baselineItems) {
    const name = bItem.name;
    const bCount = bCounts.get(name) ?? 0;
    const cCount = cCounts.get(name) ?? 0;

    if (bCount > 1 || cCount > 1) {
      markAmbiguous(name);
      rows.push({
        key: nextKey(name),
        name,
        change: 'ambiguous',
        baseline: bItem,
        candidate: null,
        baselineDurationMs: computeDurationMs(bItem),
        candidateDurationMs: null,
        deltaMs: null,
        deltaPercent: null,
        statusChanged: false
      });
    } else if (cCount === 1) {
      const cItem = uniqueCandidateByName.get(name);
      const baselineDurationMs = computeDurationMs(bItem);
      const candidateDurationMs = computeDurationMs(cItem);
      const { deltaMs, deltaPercent } = computeDelta(
        baselineDurationMs,
        candidateDurationMs
      );
      const statusChanged =
        bItem.status !== cItem.status ||
        (bItem.conclusion ?? null) !== (cItem.conclusion ?? null);

      rows.push({
        key: nextKey(name),
        name,
        change: 'matched',
        baseline: bItem,
        candidate: cItem,
        baselineDurationMs,
        candidateDurationMs,
        deltaMs,
        deltaPercent,
        statusChanged
      });
    } else {
      rows.push({
        key: nextKey(name),
        name,
        change: 'removed',
        baseline: bItem,
        candidate: null,
        baselineDurationMs: computeDurationMs(bItem),
        candidateDurationMs: null,
        deltaMs: null,
        deltaPercent: null,
        statusChanged: false
      });
    }
  }

  for (const cItem of candidateItems) {
    const name = cItem.name;
    const bCount = bCounts.get(name) ?? 0;
    const cCount = cCounts.get(name) ?? 0;

    if (bCount > 1 || cCount > 1) {
      markAmbiguous(name);
      rows.push({
        key: nextKey(name),
        name,
        change: 'ambiguous',
        baseline: null,
        candidate: cItem,
        baselineDurationMs: null,
        candidateDurationMs: computeDurationMs(cItem),
        deltaMs: null,
        deltaPercent: null,
        statusChanged: false
      });
    } else if (bCount === 0) {
      rows.push({
        key: nextKey(name),
        name,
        change: 'added',
        baseline: null,
        candidate: cItem,
        baselineDurationMs: null,
        candidateDurationMs: computeDurationMs(cItem),
        deltaMs: null,
        deltaPercent: null,
        statusChanged: false
      });
    }
  }

  return rows;
}

/**
 * Compare two normalized GitHub Actions RunSnapshots.
 *
 * @param {Record<string, unknown>} baseline
 * @param {Record<string, unknown>} candidate
 * @returns {Record<string, unknown>}
 */
/** Branch names can be long; keep both ends so similar names stay distinct. */
function shortName(value, limit = 48) {
  const text = String(value);
  return text.length <= limit ? text : `${text.slice(0, limit - 17)}…${text.slice(-16)}`;
}

export const DIFFERENT_BRANCHES = 'Different branches:';

/**
 * Warnings about where two runs came from. They are computed from the runs
 * themselves, so a shared link or an older caller cannot drop them. Unknown
 * context (older snapshots) produces no warning rather than a guess.
 */
export function contextWarnings(baseline, candidate) {
  const before = baseline.context;
  const after = candidate.context;
  if (!before || !after) return [];
  const known = key => before[key] !== null && after[key] !== null;
  const warnings = [];
  if (known('workflowId') && before.workflowId !== after.workflowId && baseline.workflowName === candidate.workflowName) {
    warnings.push(`Different workflow files: both runs are named "${shortName(candidate.workflowName)}", but GitHub reports different workflows (${before.workflowId} and ${after.workflowId}).`);
  }
  if (known('headRepository') && before.headRepository !== after.headRepository) {
    warnings.push(`Different source repositories: the baseline ran code from ${before.headRepository}, the candidate from ${after.headRepository}.`);
  }
  if (known('branch') && before.branch !== after.branch) {
    warnings.push(`${DIFFERENT_BRANCHES} the baseline ran on "${shortName(before.branch)}", the candidate on "${shortName(after.branch)}". Their code and triggers may run different jobs.`);
  }
  if (known('event') && before.event !== after.event) {
    warnings.push(`Different triggers: the baseline was started by ${before.event}, the candidate by ${after.event}. Triggers can select different jobs.`);
  }
  return warnings;
}

/**
 * Put a warning about matrix values a job name hides first: it says that some
 * matched jobs may not have done the same work.
 */
export function withMatrixNote(comparison, warning) {
  if (!warning) return comparison;
  return { ...comparison, warnings: [warning, ...comparison.warnings.filter(item => item !== warning)] };
}

/**
 * Put a search note (why the baseline comes from another branch) first. It
 * explains the branch difference, so the generic branch warning is dropped.
 */
export function withSearchNote(comparison, note) {
  if (!note) return comparison;
  return { ...comparison, warnings: [note, ...comparison.warnings.filter(warning => !warning.startsWith(DIFFERENT_BRANCHES))] };
}

export function compareRuns(baseline, candidate) {
  validateSnapshot(baseline, 'baseline');
  validateSnapshot(candidate, 'candidate');

  /** @type {string[]} */
  const warnings = [];
  const warningSet = new Set();
  const addWarning = (msg) => {
    if (!warningSet.has(msg)) {
      warningSet.add(msg);
      warnings.push(msg);
    }
  };

  if (baseline.attempt > 1 || candidate.attempt > 1) {
    addWarning('Rerun attempts may contain only selected jobs. Added/removed means presence in these attempts, not a change to the workflow definition; elapsed time may cover a partial rerun.');
  }

  if (baseline.repository !== candidate.repository) {
    addWarning(
      `Repositories differ: baseline "${String(baseline.repository ?? '')}" vs candidate "${String(candidate.repository ?? '')}".`
    );
  }
  if (baseline.workflowName !== candidate.workflowName) {
    addWarning(
      `Workflow names differ: baseline "${String(baseline.workflowName ?? '')}" vs candidate "${String(candidate.workflowName ?? '')}".`
    );
  }
  for (const warning of contextWarnings(baseline, candidate)) addWarning(warning);
  if (baseline.status !== 'completed') {
    addWarning(`Baseline run status is "${String(baseline.status ?? 'unknown')}" (not completed).`);
  }
  if (candidate.status !== 'completed') {
    addWarning(`Candidate run status is "${String(candidate.status ?? 'unknown')}" (not completed).`);
  }
  // Runner labels belong with where the runs came from, ahead of per-job notes that summaries may cut.
  const runnerWarningAt = warnings.length;

  const summaryBaselineDurationMs = computeDurationMs(baseline);
  const summaryCandidateDurationMs = computeDurationMs(candidate);
  const summaryDelta = computeDelta(summaryBaselineDurationMs, summaryCandidateDurationMs);

  const stopped = stoppedEarlyWarning(summaryDelta.deltaMs, baseline, candidate);
  if (stopped) addWarning(stopped);
  // A run that stopped early is already explained; its later jobs never started.
  const differentJobs = stopped ? null : findDifferentJobs(summaryDelta.deltaMs, candidate, summaryCandidateDurationMs,
    [{ run: baseline, durationMs: summaryBaselineDurationMs }]);
  if (differentJobs) addWarning(differentJobsWarning(differentJobs));
  if (summaryBaselineDurationMs === null) {
    const reason = noTimeReason(baseline);
    addWarning(reason ? `The baseline run ${reason}, so it has no elapsed time.` : 'Baseline run duration is unknown.');
  }
  if (summaryCandidateDurationMs === null) {
    const reason = noTimeReason(candidate);
    addWarning(reason ? `The candidate run ${reason}, so it has no elapsed time.` : 'Candidate run duration is unknown.');
  }

  const jobRows = alignItems(baseline.jobs, candidate.jobs, 'job', (jobName) => {
    addWarning(`Ambiguous job name "${jobName}": duplicate names cannot be matched.`);
  });

  // A skipped job or step did not run: its time is not unknown, and the job list
  // already shows it as skipped. Large matrix runs skip thousands of steps.
  const unknownTime = (row) =>
    (row.baseline !== null && row.baselineDurationMs === null && row.baseline.conclusion !== 'skipped') ||
    (row.candidate !== null && row.candidateDurationMs === null && row.candidate.conclusion !== 'skipped');

  const jobs = jobRows.map((jobRow) => {
    if (unknownTime(jobRow)) {
      addWarning(`Job "${jobRow.name}" has an unknown duration.`);
    }

    let steps = [];
    if (jobRow.change === 'matched') {
      steps = alignItems(
        jobRow.baseline.steps,
        jobRow.candidate.steps,
        `step:${jobRow.key}`,
        (stepName) => {
          addWarning(
            `Ambiguous step name "${stepName}" in job "${jobRow.name}": duplicate names cannot be matched.`
          );
        }
      );
    } else if (jobRow.change === 'removed') {
      steps = alignItems(jobRow.baseline.steps, [], `step:${jobRow.key}`, () => {})
        .map(step => ({ ...step, change: 'removed' }));
    } else if (jobRow.change === 'added') {
      steps = alignItems([], jobRow.candidate.steps, `step:${jobRow.key}`, () => {})
        .map(step => ({ ...step, change: 'added' }));
    } else if (jobRow.change === 'ambiguous') {
      const bSteps = jobRow.baseline ? jobRow.baseline.steps : [];
      const cSteps = jobRow.candidate ? jobRow.candidate.steps : [];
      steps = (jobRow.baseline ? bSteps : cSteps).map((step, idx) => ({
        key: `step:${jobRow.key}:${step.name}:${idx + 1}`,
        name: step.name,
        change: 'ambiguous',
        baseline: jobRow.baseline ? step : null,
        candidate: jobRow.candidate ? step : null,
        baselineDurationMs: jobRow.baseline ? computeDurationMs(step) : null,
        candidateDurationMs: jobRow.candidate ? computeDurationMs(step) : null,
        deltaMs: null,
        deltaPercent: null,
        statusChanged: false
      }));
    }

    for (const stepRow of steps) {
      if (unknownTime(stepRow)) {
        addWarning(`Step "${stepRow.name}" in job "${jobRow.name}" has an unknown duration.`);
      }
    }

    return {
      ...jobRow,
      // Labels both runs report for this job, when they differ; an observation, never a reason to drop a time.
      runnerChange: jobRow.change === 'matched' ? runnerChange(jobRow.baseline, jobRow.candidate) : null,
      steps
    };
  });
  const runnerWarning = pairRunnerWarning(jobs.filter(row => row.runnerChange)
    .map(row => ({ name: row.name, ...row.runnerChange })));
  if (runnerWarning) warnings.splice(runnerWarningAt, 0, runnerWarning);

  return {
    baseline,
    candidate,
    warnings,
    differentJobs,
    summary: {
      baselineDurationMs: summaryBaselineDurationMs,
      candidateDurationMs: summaryCandidateDurationMs,
      deltaMs: summaryDelta.deltaMs,
      deltaPercent: summaryDelta.deltaPercent
    },
    jobs
  };
}
