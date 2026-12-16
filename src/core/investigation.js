import { noTimeReason } from './outcome.js';
import { parseTimestamp } from './time.js';

/**
 * What stands out in one comparison or history, as plain observations.
 *
 * Rules, so the same input always gives the same answer:
 * - Changes are ranked by absolute change, then relative change, then name.
 *   Only jobs and steps matched by unique name, with both durations known,
 *   are ranked; a zero change is not a change.
 * - Spread uses the median, range, and median absolute deviation. It says
 *   where the candidate lies, never how likely it is.
 * - A cache step is noted when it took almost no time on one side and a
 *   while on the other. That often means it restored nothing, which only its
 *   log can confirm, so it is said as a possibility.
 * - Parallelism comes from job start and finish times. Parallel job times are
 *   never added together. A gap with no job running is reported, not
 *   explained: it may be waiting for a runner, an approval, or a dependency.
 * Nothing here names a cause.
 */

export const CHANGE_LIMIT = 5;
/** GitHub reports whole seconds, so a shorter gap is rounding, not idle time. */
export const MIN_GAP_MS = 1000;
/** Below this many timed earlier runs, a range says little about normal variation. */
export const SMALL_SAMPLE = 3;

/** GitHub times steps to the second, so a cache step this short restored little or nothing. */
export const CACHE_EMPTY_MS = 2000;
/** The same step on the other side must have taken at least this long to be worth noting. */
export const CACHE_FULL_MS = 10000;
const CACHE_NAME = /cache/i;
// Steps that build, save, clean, or report on a cache, or run after the job, are short or long for other reasons.
const NOT_RESTORE = /^(post|build|generate|warm|populate|update|create|pre)\b|\b(save|saving|upload|clean|cleanup|prune|clear|purge|delete|remove|stats?|status|key)\b/i;

const finite = value => typeof value === 'number' && Number.isFinite(value);

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Larger absolute change first, then larger relative change, then name. */
function byMagnitude(a, b) {
  const relative = item => item.deltaPercent === null ? -1 : Math.abs(item.deltaPercent);
  return Math.abs(b.deltaMs) - Math.abs(a.deltaMs)
    || relative(b) - relative(a)
    || a.name.localeCompare(b.name, 'en')
    || String(a.key ?? '').localeCompare(String(b.key ?? ''), 'en');
}

function measured(row) {
  return row?.change === 'matched' && finite(row.baselineDurationMs) && finite(row.candidateDurationMs) &&
    finite(row.deltaMs) && row.deltaMs !== 0;
}

function change(row) {
  return {
    name: String(row.name),
    key: row.key ?? null,
    // A job that failed or was cancelled stopped at a different point, so its time means less.
    outcome: row.candidate?.conclusion ?? null,
    baselineMs: row.baselineDurationMs,
    candidateMs: row.candidateDurationMs,
    deltaMs: row.deltaMs,
    deltaPercent: finite(row.deltaPercent) ? row.deltaPercent : null,
  };
}

/**
 * Jobs whose measured duration changed most between two runs, each with the
 * step that changed most inside it.
 */
export function rankChanges(comparison, { limit = CHANGE_LIMIT } = {}) {
  const rows = Array.isArray(comparison?.jobs) ? comparison.jobs : [];
  const matched = rows.filter(row => row?.change === 'matched');
  const ranked = matched.filter(measured).map(row => {
    const steps = (Array.isArray(row.steps) ? row.steps : []).filter(measured).map(change).sort(byMagnitude);
    return { ...change(row), largestStep: steps[0] ?? null };
  }).sort(byMagnitude);
  return {
    items: ranked.slice(0, limit),
    changed: ranked.length,
    // Matched jobs without both durations: they cannot be ranked.
    unknown: matched.filter(row => !finite(row.baselineDurationMs) || !finite(row.candidateDurationMs)).length,
  };
}

/** A job or step of a history, against its median in earlier runs. */
function historyChange(item) {
  return {
    name: String(item.name),
    key: item.name,
    outcome: item.candidateConclusion ?? null,
    baselineMs: item.baselineMedianMs,
    candidateMs: item.candidateDurationMs,
    deltaMs: item.deltaMs,
    deltaPercent: item.baselineMedianMs > 0 ? item.deltaMs / item.baselineMedianMs * 100 : null,
    coverage: item.coverage,
  };
}
const historyMeasured = item => finite(item?.deltaMs) && item.deltaMs !== 0 && finite(item.baselineMedianMs) && finite(item.candidateDurationMs);

/**
 * Jobs whose duration differs most from their median in earlier runs, each
 * with the step that differs most from its own median.
 */
export function rankHistoryChanges(history, { limit = CHANGE_LIMIT } = {}) {
  const jobs = Array.isArray(history?.jobs) ? history.jobs : [];
  const sampleCount = Number.isSafeInteger(history?.sampleCount) ? history.sampleCount : 0;
  const ranked = jobs.filter(job => !job.ambiguous && historyMeasured(job))
    .map(job => {
      const steps = (Array.isArray(job.steps) ? job.steps : []).filter(historyMeasured).map(historyChange).sort(byMagnitude);
      return { ...historyChange(job), sampleCount, largestStep: steps[0] ?? null };
    }).sort(byMagnitude);
  return { items: ranked.slice(0, limit), changed: ranked.length, unknown: jobs.length - ranked.length };
}

/** Whether a step's name says it restores a cache. Names are all RunDiff has; it never reads the workflow. */
export function isCacheStep(name) {
  return CACHE_NAME.test(name) && !NOT_RESTORE.test(name);
}

/** Which side's cache step took almost no time while the other took a while, if either. */
function emptyCacheSide(baselineMs, candidateMs) {
  if (!finite(baselineMs) || !finite(candidateMs)) return null;
  if (candidateMs <= CACHE_EMPTY_MS && baselineMs >= CACHE_FULL_MS) return 'candidate';
  if (baselineMs <= CACHE_EMPTY_MS && candidateMs >= CACHE_FULL_MS) return 'baseline';
  return null;
}

/** Larger difference first, then job and step name. */
function byCacheDifference(a, b) {
  return Math.abs(b.candidateMs - b.baselineMs) - Math.abs(a.candidateMs - a.baselineMs)
    || a.job.localeCompare(b.job, 'en') || a.name.localeCompare(b.name, 'en');
}

/**
 * Cache steps that succeeded in both runs and took almost no time in one of
 * them, against a while in the other.
 */
export function describeCacheSteps(comparison) {
  const items = [];
  for (const row of Array.isArray(comparison?.jobs) ? comparison.jobs : []) {
    if (row?.change !== 'matched') continue;
    for (const step of Array.isArray(row.steps) ? row.steps : []) {
      if (step?.change !== 'matched' || !isCacheStep(String(step.name))) continue;
      if (step.baseline?.conclusion !== 'success' || step.candidate?.conclusion !== 'success') continue;
      const empty = emptyCacheSide(step.baselineDurationMs, step.candidateDurationMs);
      if (empty) items.push({ job: String(row.name), name: String(step.name), baselineMs: step.baselineDurationMs, candidateMs: step.candidateDurationMs, empty });
    }
  }
  return items.sort(byCacheDifference);
}

/** The same for a history, against each step's median in earlier runs. */
export function describeHistoryCacheSteps(history) {
  const sampleCount = Number.isSafeInteger(history?.sampleCount) ? history.sampleCount : 0;
  const items = [];
  for (const job of Array.isArray(history?.jobs) ? history.jobs : []) {
    if (job?.ambiguous) continue;
    for (const step of Array.isArray(job.steps) ? job.steps : []) {
      if (step?.candidateConclusion !== 'success' || !isCacheStep(String(step.name))) continue;
      const empty = emptyCacheSide(step.baselineMedianMs, step.candidateDurationMs);
      if (empty) items.push({ job: String(job.name), name: String(step.name), baselineMs: step.baselineMedianMs, candidateMs: step.candidateDurationMs,
        empty, coverage: step.coverage, sampleCount });
    }
  }
  return items.sort(byCacheDifference);
}

/** Where the candidate lies among earlier elapsed times. */
export function describeSpread(values, candidateMs) {
  const sample = (Array.isArray(values) ? values : []).filter(value => finite(value) && value >= 0);
  if (!sample.length) return null;
  const middle = median(sample);
  const min = Math.min(...sample);
  const max = Math.max(...sample);
  const position = !finite(candidateMs) ? null : candidateMs > max ? 'above' : candidateMs < min ? 'below' : 'within';
  return {
    count: sample.length,
    medianMs: middle,
    minMs: min,
    maxMs: max,
    rangeMs: max - min,
    // Typical distance from the median; one unusual run barely moves it.
    madMs: median(sample.map(value => Math.abs(value - middle))),
    position,
    smallSample: sample.length < SMALL_SAMPLE,
  };
}

const OUTCOMES = { success: 'success', failure: 'failure', startup_failure: 'failure', cancelled: 'cancelled', timed_out: 'timed_out', skipped: 'skipped' };

/** Jobs by outcome. A job that has not completed is in progress, whatever it reports. */
export function countOutcomes(run) {
  const counts = { total: 0, success: 0, failure: 0, cancelled: 0, timed_out: 0, skipped: 0, in_progress: 0, other: 0 };
  for (const job of Array.isArray(run?.jobs) ? run.jobs : []) {
    counts.total++;
    if (job?.status !== 'completed') counts.in_progress++;
    else counts[OUTCOMES[job.conclusion] ?? 'other']++;
  }
  return counts;
}

/** Job spans relative to the run start, without jobs reused from an earlier attempt. */
function jobSpans(run, origin) {
  const spans = [];
  for (const job of Array.isArray(run?.jobs) ? run.jobs : []) {
    if (job?.status !== 'completed' || job.conclusion === 'skipped') continue;
    const start = parseTimestamp(job.startedAt);
    const end = parseTimestamp(job.completedAt);
    if (start === null || end === null || end < start || end - origin <= 0) continue;
    spans.push({ startMs: Math.max(0, start - origin), endMs: end - origin });
  }
  return spans;
}

/** How many jobs ran at once, and when no job was running. */
export function describeParallelism(run) {
  const jobs = (Array.isArray(run?.jobs) ? run.jobs : []).filter(job => job?.conclusion !== 'skipped').length;
  const origin = parseTimestamp(run?.startedAt);
  if (origin === null) return { available: false, reason: 'The run start time is unknown.', jobs, timedJobs: 0 };
  const spans = jobSpans(run, origin);
  if (!spans.length) return { available: false, reason: 'No job has a known start and finish.', jobs, timedJobs: 0 };

  // A job that ends when another starts did not overlap it.
  const events = spans.flatMap(span => [[span.startMs, 1], [span.endMs, -1]])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let running = 0;
  let maxConcurrent = 0;
  let maxConcurrentAtMs = 0;
  for (const [at, step] of events) {
    running += step;
    if (running > maxConcurrent) {
      maxConcurrent = running;
      maxConcurrentAtMs = at;
    }
  }

  const sorted = [...spans].sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
  const gaps = [];
  let coveredUntil = sorted[0].endMs;
  for (const span of sorted.slice(1)) {
    if (span.startMs - coveredUntil >= MIN_GAP_MS) gaps.push({ startMs: coveredUntil, endMs: span.startMs });
    coveredUntil = Math.max(coveredUntil, span.endMs);
  }
  const longestGap = gaps.reduce((longest, gap) =>
    !longest || gap.endMs - gap.startMs > longest.endMs - longest.startMs ? gap : longest, null);
  return {
    available: true,
    jobs,
    timedJobs: spans.length,
    maxConcurrent,
    maxConcurrentAtMs,
    // Before the first job started: runner pickup, approval, or a queue; RunDiff cannot tell.
    firstStartMs: sorted[0].startMs,
    gapCount: gaps.length,
    gapMs: gaps.reduce((sum, gap) => sum + gap.endMs - gap.startMs, 0),
    longestGap,
    lastEndMs: coveredUntil,
  };
}

/** Jobs that ran in only one of the two runs, in source order. Presence, not a workflow change. */
export function describePresence(comparison) {
  const rows = Array.isArray(comparison?.jobs) ? comparison.jobs : [];
  const names = change => rows.filter(row => row?.change === change).map(row => String(row.name));
  return { candidateOnly: names('added'), baselineOnly: names('removed') };
}

/** Everything that stands out in a two-run comparison. */
export function investigatePair(comparison) {
  return {
    kind: 'pair',
    changes: rankChanges(comparison),
    cache: describeCacheSteps(comparison),
    presence: describePresence(comparison),
    baseline: { outcomes: countOutcomes(comparison?.baseline), parallelism: describeParallelism(comparison?.baseline) },
    candidate: { outcomes: countOutcomes(comparison?.candidate), parallelism: describeParallelism(comparison?.candidate) },
  };
}

/** Everything that stands out in a history, or in a run shown on its own. */
export function investigateHistory(history) {
  const alone = Boolean(history?.noBaselineReason);
  const values = (Array.isArray(history?.sampleRuns) ? history.sampleRuns : []).map(run => run.durationMs);
  const spread = alone ? null : describeSpread(values, history?.candidateDurationMs);
  return {
    kind: alone ? 'alone' : 'history',
    changes: alone ? { items: [], changed: 0, unknown: 0 } : rankHistoryChanges(history),
    cache: alone ? [] : describeHistoryCacheSteps(history),
    // A candidate in which no job ran has no time to place, which is not the same as an unknown one.
    spread: spread && { ...spread, noTimeReason: spread.position === null ? noTimeReason(history?.candidate) : null },
    candidate: { outcomes: countOutcomes(history?.candidate), parallelism: describeParallelism(history?.candidate) },
  };
}
