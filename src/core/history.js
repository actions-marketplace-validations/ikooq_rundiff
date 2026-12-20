import { compareRuns } from './compare.js';
import { noTimeReason, stoppedEarlyWarning } from './outcome.js';
import { differentJobsWarning, findDifferentJobs } from './coverage.js';
import { historyRunnerChange, historyRunnerWarning, runnerLabels } from './runner.js';

export const HISTORY_SAMPLE_LIMIT = 5;

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** One sentence naming the earlier runs that could not be loaded. */
function unavailableWarning(loaded, unavailable) {
  const total = loaded + unavailable.length;
  const named = unavailable.slice(0, 3).map(item => `${item.runId ? `#${item.runId}` : 'one run'} (${String(item.reason ?? 'unavailable').slice(0, 60)})`);
  const more = unavailable.length > 3 ? ` and ${unavailable.length - 3} more` : '';
  return `Compared with ${loaded} of ${total} earlier successful runs. Not loaded: ${named.join(', ')}${more}.`;
}

/**
 * Summarize observed candidate timing against up to five completed successes.
 * An empty sample needs noBaselineReason and describes the candidate alone.
 */
/**
 * The candidate job's steps that matched a step of an earlier run, in the
 * candidate's order, each against the median of its own earlier times.
 */
function historySteps(candidateJob, candidateTimes, baselineTimes) {
  if (!baselineTimes) return [];
  return candidateJob.steps.filter(step => baselineTimes.has(step.name)).map(step => {
    const times = baselineTimes.get(step.name);
    const stepMedian = median(times);
    const candidateMs = candidateTimes.get(step.name) ?? null;
    return { name: step.name, coverage: times.length, candidateDurationMs: candidateMs,
      candidateConclusion: step.conclusion ?? step.status ?? null, baselineMedianMs: stepMedian,
      deltaMs: candidateMs === null ? null : candidateMs - stepMedian };
  });
}

export function analyzeHistory(candidate, baselines, { branch = null, branchNote = null, excludedReruns = 0, noBaselineReason = null, unavailable = [], rateLimit = null, matrixWarning = null } = {}) {
  if (!Array.isArray(baselines) || (baselines.length < 1) !== Boolean(noBaselineReason) || baselines.length > HISTORY_SAMPLE_LIMIT) {
    throw new Error('History needs between one and five baseline runs.');
  }
  if (!candidate || candidate.status !== 'completed') {
    throw new Error('Choose a completed candidate run for history comparison.');
  }
  const baselineIds = new Set();
  const values = [];
  const candidateTimesByJob = new Map();
  const baselineTimesByJob = new Map();
  // Per job name, per step name: the candidate's time and the earlier times of matched steps.
  const candidateStepTimes = new Map();
  const baselineStepTimes = new Map();
  // Per job name: the runner labels of the matched job in each earlier run, when known.
  const earlierLabelsByJob = new Map();
  let candidateDurationMs = null;
  const sampleRuns = baselines.map((baseline, index) => {
    if (baseline?.status !== 'completed' || baseline.conclusion !== 'success' || baseline.attempt !== 1 ||
        baseline.repository !== candidate.repository || baseline.runId === candidate.runId) {
      throw new Error('A history baseline changed or is not a first-attempt success in the same repository. Retry later.');
    }
    if (baselineIds.has(baseline.runId)) throw new Error('History includes a duplicate baseline run. Retry later.');
    baselineIds.add(baseline.runId);
    const { summary, jobs } = compareRuns(baseline, candidate);
    const durationMs = summary.baselineDurationMs;
    if (index === 0) candidateDurationMs = summary.candidateDurationMs;
    if (durationMs !== null) values.push(durationMs);

    for (const row of jobs) {
      const earlierLabels = row.change === 'matched' ? runnerLabels(row.baseline) : null;
      if (earlierLabels) {
        if (earlierLabelsByJob.has(row.name)) earlierLabelsByJob.get(row.name).push(earlierLabels);
        else earlierLabelsByJob.set(row.name, [earlierLabels]);
      }
      if (index === 0 && row.candidate) {
        candidateTimesByJob.set(row.name, row.candidateDurationMs);
      }
      if (durationMs !== null && row.change === 'matched' && row.baselineDurationMs !== null) {
        const times = baselineTimesByJob.get(row.name);
        if (times) times.push(row.baselineDurationMs);
        else baselineTimesByJob.set(row.name, [row.baselineDurationMs]);
        for (const step of row.steps) {
          if (step.change !== 'matched' || step.baselineDurationMs === null) continue;
          if (!candidateStepTimes.has(row.name)) { candidateStepTimes.set(row.name, new Map()); baselineStepTimes.set(row.name, new Map()); }
          candidateStepTimes.get(row.name).set(step.name, step.candidateDurationMs);
          const stepTimes = baselineStepTimes.get(row.name);
          if (stepTimes.has(step.name)) stepTimes.get(step.name).push(step.baselineDurationMs);
          else stepTimes.set(step.name, [step.baselineDurationMs]);
        }
      }
    }
    return { runId: baseline.runId, attempt: baseline.attempt, url: baseline.url, durationMs };
  });
  if (!baselines.length) {
    const { summary, jobs } = compareRuns(candidate, candidate);
    candidateDurationMs = summary.candidateDurationMs;
    for (const row of jobs) if (row.candidate) candidateTimesByJob.set(row.name, row.candidateDurationMs);
  }
  const baselineMedianMs = median(values);
  const deltaMs = baselineMedianMs === null || candidateDurationMs === null
    ? null : candidateDurationMs - baselineMedianMs;
  const deltaPercent = deltaMs === null || baselineMedianMs === 0
    ? null : deltaMs / baselineMedianMs * 100;
  const candidateJobsByName = new Map();
  for (const job of candidate.jobs) {
    candidateJobsByName.set(job.name, candidateJobsByName.has(job.name) ? null : job);
  }
  const jobs = [...candidateJobsByName].map(([name, candidateJob]) => {
    if (!candidateJob) return { name, ambiguous: true, coverage: 0, candidateDurationMs: null, candidateConclusion: null,
      baselineMedianMs: null, deltaMs: null, runnerChange: null, steps: [] };
    const jobValues = baselineTimesByJob.get(name) ?? [];
    const jobMedian = median(jobValues);
    const candidateJobMs = candidateTimesByJob.get(name) ?? null;
    return { name, ambiguous: false, coverage: jobValues.length, candidateDurationMs: candidateJobMs,
      candidateConclusion: candidateJob.conclusion ?? candidateJob.status ?? null,
      baselineMedianMs: jobMedian,
      deltaMs: jobMedian === null || candidateJobMs === null ? null : candidateJobMs - jobMedian,
      runnerChange: historyRunnerChange(runnerLabels(candidateJob), earlierLabelsByJob.get(name)),
      steps: historySteps(candidateJob, candidateStepTimes.get(name), baselineStepTimes.get(name)) };
  }).sort((a, b) => {
    const notable = (job) => ['failure', 'cancelled', 'timed_out', 'startup_failure'].includes(job.candidateConclusion) ? 1 : 0;
    if (notable(a) !== notable(b)) return notable(b) - notable(a);
    const aMagnitude = a.deltaMs === null ? -1 : Math.abs(a.deltaMs);
    const bMagnitude = b.deltaMs === null ? -1 : Math.abs(b.deltaMs);
    const byDuration = baselines.length ? 0 : (b.candidateDurationMs ?? -1) - (a.candidateDurationMs ?? -1);
    return bMagnitude - aMagnitude || byDuration || a.name.localeCompare(b.name, 'en');
  });
  const warnings = [];
  // First, so bounded exports always keep them: a partial sample must never read as a full one.
  const missing = Array.isArray(unavailable) ? unavailable : [];
  // Without any baseline, noBaselineReason already says why.
  if (missing.length && baselines.length) warnings.push(unavailableWarning(baselines.length, missing));
  if (rateLimit) warnings.push(String(rateLimit));
  if (branchNote) warnings.push(branchNote);
  const stopped = stoppedEarlyWarning(deltaMs, null, candidate);
  if (stopped) warnings.push(stopped);
  const differentJobs = stopped ? null : findDifferentJobs(deltaMs, candidate, candidateDurationMs,
    baselines.map((run, index) => ({ run, durationMs: sampleRuns[index].durationMs })).filter(item => item.durationMs !== null));
  if (differentJobs) warnings.push(differentJobsWarning(differentJobs));
  // Only from live runs: it needs the workflow files, which snapshots do not hold.
  if (matrixWarning && baselines.length) warnings.push(String(matrixWarning));
  const runnerWarning = historyRunnerWarning(jobs.filter(job => job.runnerChange).map(job => ({ name: job.name, ...job.runnerChange })));
  if (runnerWarning) warnings.push(runnerWarning);
  if (candidate.attempt > 1) warnings.push('The candidate is a rerun and may contain only selected jobs.');
  if (excludedReruns) warnings.push(`${excludedReruns} successful rerun(s) were excluded from the baseline sample because they may be partial.`);
  if (values.length < baselines.length) warnings.push(`${baselines.length - values.length} earlier run(s) had unknown elapsed time and were excluded from the median.`);
  if (baselines.length && values.length < 3) warnings.push('Fewer than three timed baseline runs are available; treat the median as a small sample.');
  if (candidateDurationMs === null) {
    const reason = noTimeReason(candidate);
    warnings.push(reason ? `The candidate run ${reason}, so it has no elapsed time and no run-level change is calculated.`
      : 'Candidate elapsed time is unknown; no run-level change is calculated.');
  }
  return {
    candidate,
    branch,
    branchNote,
    noBaselineReason,
    sampleRuns,
    sampleCount: values.length,
    discoveredCount: baselines.length,
    // Earlier successes that were found but could not be loaded.
    unavailableCount: missing.length,
    baselineMedianMs,
    baselineMinMs: values.length ? Math.min(...values) : null,
    baselineMaxMs: values.length ? Math.max(...values) : null,
    candidateDurationMs,
    deltaMs,
    deltaPercent,
    differentJobs,
    jobs,
    warnings,
  };
}
