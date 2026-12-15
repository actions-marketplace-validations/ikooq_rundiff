import { parseTimestamp } from './time.js';

export const MAX_TIMELINE_JOBS = 12;

function interval(item, origin) {
  if (!item || item.status !== 'completed' || item.conclusion === 'skipped') return null;
  const start = parseTimestamp(item.startedAt);
  const end = parseTimestamp(item.completedAt);
  if (start === null || end === null || end < start) return null;
  return { startMs: start - origin, endMs: end - origin };
}

function finishedBeforeStart(span) {
  return span !== null && span.startMs < 0 && span.endMs <= 0;
}

function clipToStart(span) {
  return { startMs: Math.max(0, span.startMs), endMs: span.endMs };
}

function jobTiming(item, origin) {
  const span = interval(item, origin);
  const beforeStart = finishedBeforeStart(span);
  if (!span || beforeStart) return { span: null, beforeStart };
  return {
    beforeStart,
    span: {
      ...clipToStart(span),
      steps: Array.isArray(item.steps)
        ? item.steps.flatMap((step) => {
            const stepSpan = interval(step, origin);
            return stepSpan && !finishedBeforeStart(stepSpan)
              ? [{ name: step.name, ...clipToStart(stepSpan) }] : [];
          })
        : [],
    },
  };
}

// Each run is aligned to its own start. These spans show observed overlap, not a
// dependency graph or an explanation for a duration change.
export function buildTimeline(comparison) {
  const baseline = comparison?.baseline;
  const candidate = comparison?.candidate;
  const baselineStart = parseTimestamp(baseline?.startedAt);
  const candidateStart = parseTimestamp(candidate?.startedAt);
  if (baselineStart === null || candidateStart === null) {
    return { available: false, reason: 'A run start time is missing or invalid.' };
  }

  const allRows = Array.isArray(comparison.jobs) ? comparison.jobs : [];
  const activityRows = allRows.map((row) => {
    const baselineTiming = jobTiming(row.baseline, baselineStart);
    const candidateTiming = jobTiming(row.candidate, candidateStart);
    return {
      key: row.key,
      name: row.name,
      change: row.change,
      baselinePresent: row.baseline != null,
      candidatePresent: row.candidate != null,
      baselineBeforeStart: baselineTiming.beforeStart,
      candidateBeforeStart: candidateTiming.beforeStart,
      baselineSkipped: row.baseline?.conclusion === 'skipped',
      candidateSkipped: row.candidate?.conclusion === 'skipped',
      baseline: baselineTiming.span,
      candidate: candidateTiming.span,
    };
  });
  const rows = activityRows.slice(0, MAX_TIMELINE_JOBS);
  const finish = (side, origin) => {
    if (side?.status !== 'completed' || side.conclusion === 'skipped') return null;
    const raw = parseTimestamp(side?.completedAt);
    return raw === null || raw < origin ? null : raw - origin;
  };
  const baselineFinishMs = finish(baseline, baselineStart);
  const candidateFinishMs = finish(candidate, candidateStart);
  let maxMs = Math.max(0, baselineFinishMs ?? 0, candidateFinishMs ?? 0);
  let hasTiming = baselineFinishMs !== null || candidateFinishMs !== null;
  // The ruler still covers jobs beyond the display cap, including incomplete
  // runs whose top-level finish time is unknown.
  for (const row of activityRows) {
    hasTiming ||= row.baseline !== null || row.candidate !== null;
    maxMs = Math.max(maxMs, row.baseline?.endMs ?? 0, row.candidate?.endMs ?? 0);
  }
  if (!hasTiming) return { available: false, reason: 'No valid run or job timing is available.' };
  return {
    available: true,
    maxMs: Math.max(1, maxMs),
    staticFrame: maxMs === 0,
    baselineFinishMs,
    candidateFinishMs,
    rows,
    activityRows,
    hiddenCount: Math.max(0, allRows.length - rows.length),
  };
}

export function activityAt(timeline, elapsedMs) {
  if (!timeline?.available || !Number.isFinite(elapsedMs)) return { baseline: [], candidate: [] };
  const active = (side) => {
    const found = [];
    for (const row of timeline.activityRows) {
      const span = row[side];
      if (!span || elapsedMs < span.startMs || elapsedMs >= span.endMs) continue;
      const step = span.steps.find((item) => elapsedMs >= item.startMs && elapsedMs < item.endMs);
      found.push({ name: row.name, step: step?.name ?? null });
    }
    return found;
  };
  return { baseline: active('baseline'), candidate: active('candidate') };
}
