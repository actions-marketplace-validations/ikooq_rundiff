import { parseTimestamp } from './time.js';

const MAX_NAMES = 3;
// Keeps the whole warning within the 220 characters of a Markdown summary.
const NAME_LENGTH = 36;

/** Cut the middle: matrix jobs often differ only at the end of the name. */
function shortName(name) {
  if (name.length <= NAME_LENGTH) return name;
  const half = Math.floor((NAME_LENGTH - 1) / 2);
  return `${name.slice(0, half)}…${name.slice(-half)}`;
}

function jobsThatRan(run) {
  return run.jobs.filter(job => job.conclusion !== 'skipped');
}

/**
 * Jobs of the longer run that the shorter run did not run, by exact name, and
 * that finished after the shorter run's whole elapsed time. Jobs that finished
 * earlier cannot account for the longer time by themselves and are left out.
 */
function unmatchedLateJobs(longer, shorter, shorterMs) {
  const started = parseTimestamp(longer.startedAt);
  if (started === null) return [];
  const names = new Set(jobsThatRan(shorter).map(job => job.name));
  const late = new Set();
  for (const job of jobsThatRan(longer)) {
    const finished = parseTimestamp(job.completedAt);
    if (!names.has(job.name) && finished !== null && finished - started > shorterMs) late.add(job.name);
  }
  return [...late];
}

/**
 * Detect a run-level difference measured over different work. `timedBaselines`
 * holds { run, durationMs } with known durations. Returns null unless this
 * applies to at least half of them. It is an observation about job names, not a
 * cause: renamed jobs count as different.
 */
export function findDifferentJobs(deltaMs, candidate, candidateMs, timedBaselines) {
  if (typeof deltaMs !== 'number' || !Number.isFinite(deltaMs) || deltaMs === 0 || !timedBaselines.length) return null;
  const onlyIn = deltaMs < 0 ? 'baseline' : 'candidate';
  const counts = new Map();
  let affected = 0;
  for (const { run, durationMs } of timedBaselines) {
    const names = onlyIn === 'baseline'
      ? unmatchedLateJobs(run, candidate, candidateMs)
      : unmatchedLateJobs(candidate, run, durationMs);
    if (names.length) affected++;
    for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  if (affected * 2 < timedBaselines.length) return null;
  const jobs = [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
  return { onlyIn, jobs, affected, compared: timedBaselines.length };
}

/** One bounded sentence for warnings and exports, or null. */
export function differentJobsWarning(different) {
  if (!different) return null;
  const { onlyIn, jobs } = different;
  const names = jobs.slice(0, MAX_NAMES).map(({ name }) => shortName(name)).join(', ');
  const more = jobs.length > MAX_NAMES ? ` and ${jobs.length - MAX_NAMES} more` : '';
  return onlyIn === 'baseline'
    ? `Different jobs ran, so this is not a speedup of the same work. Only in the baseline: ${names}${more}.`
    : `Different jobs ran, so this is not a slowdown of the same work. Only in the candidate: ${names}${more}.`;
}
