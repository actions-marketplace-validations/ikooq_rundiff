import { formatDuration, formatPercent, formatSignedDuration } from "./format.js";

/**
 * Sentences for an investigation summary, shared by the page and the exports
 * so they always say the same thing. Names are returned as plain text; each
 * caller escapes them for its own format.
 */

const SHOWN_CHANGES = 3;
const SHOWN_CACHE_STEPS = 2;
const OUTCOME_WORDS = [
  ["success", "succeeded"], ["failure", "failed"], ["cancelled", "cancelled"], ["timed_out", "timed out"],
  ["skipped", "skipped"], ["in_progress", "not finished"], ["other", "other or unknown"],
];

/** Waits shorter than this are left out of the summary: a few seconds between jobs are common. */
export const SHOWN_WAIT_MS = 30000;
const OUTCOME_LABELS = { failure: "failed", startup_failure: "failed", cancelled: "cancelled", timed_out: "timed out", skipped: "skipped" };

export const SUMMARY_NOTE = "Observations, not causes. Parallel job times are never added together, and RunDiff cannot tell why no job was running.";

function plural(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

export function describeOutcomes(outcomes) {
  if (!outcomes?.total) return "no jobs";
  return OUTCOME_WORDS.filter(([key]) => outcomes[key] > 0).map(([key, word]) => `${outcomes[key]} ${word}`).join(", ");
}

function describeChange(item) {
  const percent = item.deltaPercent === null ? "" : ` (${formatPercent(item.deltaPercent)})`;
  return `${formatSignedDuration(item.deltaMs)}${percent}`;
}

function gaps(parallelism) {
  if (!parallelism.gapCount) return "none";
  const longest = parallelism.longestGap;
  return parallelism.gapCount === 1
    ? `${formatDuration(parallelism.gapMs)}, from ${formatDuration(longest.startMs)}`
    : `${formatDuration(parallelism.gapMs)} in ${parallelism.gapCount} gaps, longest ${formatDuration(longest.endMs - longest.startMs)} from ${formatDuration(longest.startMs)}`;
}

/** "Candidate: x. Baseline: y." for a pair, or just "x." for one run. */
function sides(candidateText, baselineText) {
  return baselineText === null
    ? `${candidateText.charAt(0).toUpperCase()}${candidateText.slice(1)}.`
    : `Candidate: ${candidateText}. Baseline: ${baselineText}.`;
}

function names(list) {
  const shown = list.slice(0, SHOWN_CHANGES).join(", ");
  return list.length > SHOWN_CHANGES ? `${shown}, and ${list.length - SHOWN_CHANGES} more` : shown;
}

function shapeFacts(candidate, baseline) {
  const after = candidate.parallelism;
  const before = baseline ? baseline.parallelism : null;
  // "No jobs" in the outcomes already says it; there is no shape to describe.
  if (!after.jobs) return [];
  if (!after.available) return [{ label: "Run shape", text: `${after.reason} Concurrency and gaps are not shown.` }];
  const other = (describe) => (before === null ? null : before.available ? describe(before) : "unknown");
  const facts = [];
  const untimed = after.jobs - after.timedJobs;
  facts.push({ label: "Jobs at once", text: sides(`up to ${after.maxConcurrent}`, other((p) => `up to ${p.maxConcurrent}`)) +
    (untimed > 0 ? ` ${untimed} of ${after.jobs} jobs have no known timing and are left out.` : "") });
  const long = (key) => after[key] >= SHOWN_WAIT_MS || (before?.available && before[key] >= SHOWN_WAIT_MS);
  if (long("gapMs")) facts.push({ label: "No job running", text: sides(gaps(after), other(gaps)) });
  if (long("firstStartMs")) {
    facts.push({ label: "Before the first job", text: sides(formatDuration(after.firstStartMs), other((p) => formatDuration(p.firstStartMs))) });
  }
  return facts;
}

/** Step times are whole seconds, so a shorter one is said in words. */
function stepTime(ms) {
  return ms < 1000 ? "under a second" : formatDuration(ms);
}

/**
 * A cache step that took almost no time on one side. It may have restored
 * nothing; only its log can say, so the text points there and claims no cause.
 */
function cacheFacts(items, kind) {
  const shown = items.slice(0, SHOWN_CACHE_STEPS);
  return shown.map((item, index) => {
    const against = kind === "history"
      ? `against its median of ${stepTime(item.baselineMs)} from ${item.coverage} of ${item.sampleCount} earlier runs`
      : `against ${stepTime(item.baselineMs)} in the baseline`;
    const reading = item.empty === "candidate" ? "It may have found nothing to restore; its log says whether it did."
      : kind === "history" ? "In at least half of those runs it may have found nothing to restore."
        : "In the baseline it may have found nothing to restore; that log says whether it did.";
    const more = index === shown.length - 1 && items.length > shown.length
      ? ` ${plural(items.length - shown.length, "more cache step")} like this.` : "";
    return { label: "Cache step", text: `${item.job}: "${item.name}" took ${stepTime(item.candidateMs)}, ${against}. ${reading}${more}` };
  });
}

/**
 * How much the earlier runs varied. GitHub times have one-second resolution, so
 * a spread under a second is described in words, never as milliseconds.
 */
function describeVariation(spread) {
  if (spread.count < 2 || spread.madMs == null) return "";
  if (spread.rangeMs < 1000) return " They all took the same time, to within a second.";
  if (spread.madMs < 1000) return " At least half of them took within a second of their median.";
  return ` They typically differed from their median by ${formatDuration(spread.madMs)}.`;
}

/** A short list of `{ label, text }` facts for one investigation. */
export function summaryFacts(investigation) {
  if (!investigation) return [];
  const facts = [];
  if (investigation.kind === "history" && investigation.spread) {
    const { spread } = investigation;
    const runs = plural(spread.count, "timed earlier run");
    const all = spread.count === 1 ? "the one timed earlier run" : `all ${runs}`;
    const position = spread.position === "above" ? `Longer than ${all}.`
      : spread.position === "below" ? `Shorter than ${all}.`
        : spread.position === "within" ? `Within the range of ${runs}.`
          : spread.noTimeReason ? `The candidate run ${spread.noTimeReason}, so it has no time to place among ${runs}.`
            : `Candidate time unknown; ${runs}.`;
    facts.push({ label: "Compared with earlier runs", text: `${position}${describeVariation(spread)}${spread.smallSample ? " With so few runs, the range says little about normal variation." : ""}` });
  }
  if (investigation.kind !== "alone") {
    const { items, changed, unknown } = investigation.changes;
    if (!items.length) {
      facts.push({ label: "Largest changes", text: "No matched job has a measured duration change." });
    }
    for (const item of items.slice(0, SHOWN_CHANGES)) {
      const step = item.largestStep;
      // A step that ran in fewer earlier runs than its job says from how many.
      const stepRuns = step && investigation.kind === "history" && step.coverage !== item.coverage
        ? ` against its median from ${step.coverage} of ${item.sampleCount} earlier runs` : "";
      const where = (investigation.kind === "history" ? ` against its median, from ${item.coverage} of ${item.sampleCount} earlier runs` : "") +
        (step ? `; most in step "${step.name}" ${describeChange(step)}${stepRuns}` : "");
      const outcome = OUTCOME_LABELS[item.outcome] ? ` (${OUTCOME_LABELS[item.outcome]})` : "";
      facts.push({ label: "Changed", text: `${item.name}${outcome}: ${describeChange(item)}${where}` });
    }
    const more = changed - Math.min(changed, SHOWN_CHANGES);
    if (more || unknown) {
      facts.push({ label: "Not shown", text: [more ? `${plural(more, "more changed job")} in the job list` : "",
        unknown ? `${plural(unknown, "job")} unchanged, skipped, or without timing` : ""].filter(Boolean).join("; ") + "." });
    }
    facts.push(...cacheFacts(investigation.cache ?? [], investigation.kind));
  }
  const presence = investigation.presence;
  if (presence && (presence.candidateOnly.length || presence.baselineOnly.length)) {
    facts.push({ label: "Ran in one run only", text: [presence.candidateOnly.length ? `Candidate only: ${names(presence.candidateOnly)}.` : "",
      presence.baselineOnly.length ? `Baseline only: ${names(presence.baselineOnly)}.` : ""].filter(Boolean).join(" ") });
  }
  const { candidate, baseline } = investigation;
  facts.push({ label: "Job outcomes", text: sides(describeOutcomes(candidate.outcomes), baseline ? describeOutcomes(baseline.outcomes) : null) });
  facts.push(...shapeFacts(candidate, baseline));
  return facts;
}
