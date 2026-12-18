/** Duration display. Null, non-finite, and negative values stay unknown; zero stays zero. */

import { noTimeReason } from "../core/outcome.js";

function isDuration(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

/** Elapsed time on a clock: m:ss, or h:mm:ss from an hour. */
export function clockTime(milliseconds) {
  const total = Math.floor(milliseconds / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, "0");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
}

export function formatDuration(ms) {
  if (!isDuration(ms)) return "Unknown";
  if (ms === 0) return "0 ms";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 10000) {
    const rounded = Math.round((ms / 1000) * 10) / 10;
    const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
    return `${text} s`;
  }

  const total = Math.round(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const parts = [];
  if (hours) parts.push(`${hours} h`);
  if (minutes) parts.push(`${minutes} m`);
  if (seconds) parts.push(`${seconds} s`);
  return parts.join(" ") || "0 s";
}

/** True when a job or step is not in a run, or was skipped there: it has no time, not an unknown one. */
export function didNotRun(item) {
  return !item || item.conclusion === "skipped";
}

/** One side of a job or step row: a dash when it did not run, otherwise its duration. */
export function formatSideDuration(item, ms) {
  return didNotRun(item) ? "—" : formatDuration(ms);
}

/** A row's change when one side did not run: there is nothing to compare, nothing is missing. */
const NO_TIME = { "has no jobs": "No jobs", "skipped every job": "Every job skipped" };

/** A run's elapsed time. A run with no jobs, or that skipped every job, says so instead of Unknown. */
export function formatRunDuration(run, ms) {
  return isDuration(ms) ? formatDuration(ms) : NO_TIME[noTimeReason(run)] ?? "Unknown";
}

/** True when a run has no elapsed time because no job ran, not because GitHub left a time out. */
export function hasNoRunTime(run, ms) {
  return !isDuration(ms) && noTimeReason(run) !== null;
}

/**
 * The cells of one history job: earlier median, candidate time, and change. A dash where
 * there is nothing to measure: no earlier run timed the job, or the candidate did not run it.
 */
export function historyJobTimes(job) {
  const side = { conclusion: job.candidateConclusion };
  const timedBefore = job.coverage > 0;
  return {
    median: timedBefore ? formatDuration(job.baselineMedianMs) : "—",
    candidate: formatSideDuration(side, job.candidateDurationMs),
    change: timedBefore && !didNotRun(side) ? formatSignedDuration(job.deltaMs) : "—",
  };
}

export function describeRowDelta(row, stopped = false) {
  if (row.deltaMs == null && (didNotRun(row.baseline) || didNotRun(row.candidate))) {
    return { text: "No time to compare", tone: "unknown", mark: "–" };
  }
  return describeDelta(row.deltaMs, row.deltaPercent, stopped);
}

/** Label and value pairs of a budget evaluation; unknown is "Unknown", never 0. */
export function budgetRows(evaluation, describeLimits) {
  const m = evaluation.measurements;
  const known = value => typeof value === 'number' && Number.isFinite(value);
  const percent = known(m.changePercent) ? ` (${formatPercent(m.changePercent)})` : '';
  return [
    ['This run', known(m.candidateMs) ? formatDuration(m.candidateMs) : 'Unknown'],
    [m.mode === 'pair' ? 'Baseline run' : 'Earlier median', known(m.baselineMs) ? formatDuration(m.baselineMs) : 'Unknown'],
    ['Change', known(m.changeMs) ? `${formatSignedDuration(m.changeMs)}${percent}` : 'Unknown'],
    ['Timed earlier runs', String(m.sampleCount)],
    ['Limits', describeLimits(evaluation.limits)],
  ];
}

export function formatSignedDuration(ms) {
  if (typeof ms !== "number" || !Number.isFinite(ms)) return "Unknown";
  if (ms === 0) return "0 ms";
  const sign = ms > 0 ? "+" : "−";
  return `${sign}${formatDuration(Math.abs(ms))}`;
}

export function formatPercent(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "Unknown";
  if (value === 0) return "0%";
  const sign = value > 0 ? "+" : "−";
  const abs = Math.abs(value);
  const rounded = abs >= 100 ? Math.round(abs) : Math.round(abs * 10) / 10;
  if (rounded === 0) return `${sign}<0.1%`;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return `${sign}${text}%`;
}

/** `stopped` marks a difference whose shorter side did not succeed. */
export function describeDelta(deltaMs, deltaPercent, stopped = false) {
  if (typeof deltaMs !== "number" || !Number.isFinite(deltaMs)) {
    return { text: "Time change unknown", tone: "unknown", mark: "?" };
  }
  if (deltaMs === 0) return { text: "Same duration", tone: "same", mark: "=" };
  const slower = deltaMs > 0;
  if (stopped) {
    return {
      text: `${formatSignedDuration(deltaMs)}, ${slower ? "baseline" : "candidate"} did not succeed`,
      tone: "neutral",
      mark: "•",
    };
  }
  const percent = formatPercent(deltaPercent);
  const percentText = percent === "Unknown" ? "" : `, ${percent}`;
  return {
    text: `${formatSignedDuration(deltaMs)} ${slower ? "slower" : "faster"}${percentText}`,
    tone: slower ? "slower" : "faster",
    mark: slower ? "▲" : "▼",
  };
}

/** `stopped` as above; `differentJobs` marks a difference over different work. */
export function summarizeChange(summary, stopped = false, differentJobs = false, runs = {}) {
  const baseline = formatRunDuration(runs.baseline, summary?.baselineDurationMs);
  const candidate = formatRunDuration(runs.candidate, summary?.candidateDurationMs);
  const deltaMs = summary?.deltaMs;
  if (typeof deltaMs !== "number" || !Number.isFinite(deltaMs)) {
    const side = hasNoRunTime(runs.candidate, summary?.candidateDurationMs) ? "candidate"
      : hasNoRunTime(runs.baseline, summary?.baselineDurationMs) ? "baseline" : null;
    if (side) {
      return {
        baseline,
        candidate,
        change: "—",
        qualifier: "No time to compare",
        percent: null,
        sentence: `Wall-clock change is not calculated: the ${side} run ${noTimeReason(runs[side])}.`,
        tone: "unknown",
        mark: "–",
      };
    }
    return {
      baseline,
      candidate,
      change: "Unknown",
      qualifier: "Unknown",
      percent: null,
      sentence: "Wall-clock change is unknown.",
      tone: "unknown",
      mark: "?",
    };
  }
  if (deltaMs === 0) {
    return {
      baseline,
      candidate,
      change: "0 ms",
      qualifier: "Same duration",
      percent: "0%",
      sentence: "Wall-clock duration is the same.",
      tone: "same",
      mark: "=",
    };
  }
  const slower = deltaMs > 0;
  if (stopped) {
    const amount = formatDuration(Math.abs(deltaMs));
    return {
      baseline,
      candidate,
      change: formatSignedDuration(deltaMs),
      qualifier: slower ? "Not a slowdown" : "Not a speedup",
      percent: null,
      sentence: slower
        ? `The candidate run took ${amount} longer than a baseline that did not succeed.`
        : `The candidate run did not succeed. It ended ${amount} sooner than the baseline.`,
      tone: "neutral",
      mark: "•",
    };
  }
  if (differentJobs) {
    return {
      baseline,
      candidate,
      change: formatSignedDuration(deltaMs),
      qualifier: "Different jobs ran",
      percent: null,
      sentence: `The candidate run took ${formatDuration(Math.abs(deltaMs))} ${slower ? "longer" : "less"} than the baseline, but different jobs ran.`,
      tone: "neutral",
      mark: "•",
    };
  }
  const percent = formatPercent(summary?.deltaPercent);
  const percentText = percent === "Unknown" ? "" : ` (${percent})`;
  return {
    baseline,
    candidate,
    change: formatSignedDuration(deltaMs),
    qualifier: slower ? "Slower" : "Faster",
    percent: percent === "Unknown" ? null : percent,
    sentence: `The candidate run is ${formatDuration(Math.abs(deltaMs))} ${slower ? "slower" : "faster"}${percentText}.`,
    tone: slower ? "slower" : "faster",
    mark: slower ? "▲" : "▼",
  };
}

/** Widths are percentages of the longer known duration in the same row. */
export function laneScale(baselineMs, candidateMs) {
  const known = [baselineMs, candidateMs].filter(isDuration);
  if (known.length === 0) return { baseline: null, candidate: null };
  const max = Math.max(...known);
  const width = (value) => {
    if (!isDuration(value)) return null;
    if (max === 0) return 0;
    return (value / max) * 100;
  };
  return { baseline: width(baselineMs), candidate: width(candidateMs) };
}
