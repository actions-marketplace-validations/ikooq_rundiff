/**
 * Runner labels: the `runs-on` labels GitHub reports for each job, such as
 * `ubuntu-latest`, `macos-15`, or `self-hosted, linux, x64`.
 *
 * When a matched job asked for different labels than before, it may have run
 * on a different machine, and its time may not be comparable. RunDiff says so
 * as an observation; it never drops or adjusts a time because of it. Labels
 * do not name the runner image: `ubuntu-latest` can move to a new image with
 * the same label, and only the job's log says which image ran.
 */

/** GitHub allows a handful of labels; a snapshot holding more is refused. */
export const MAX_LABELS = 20;
export const MAX_LABEL_LENGTH = 200;
const LABEL = /^[^\u0000-\u001f\u007f]+$/;

/** Whether a value is a list of labels a snapshot may hold. */
export function isLabelList(value) {
  return Array.isArray(value) && value.length > 0 && value.length <= MAX_LABELS &&
    value.every(label => typeof label === 'string' && label.length <= MAX_LABEL_LENGTH && LABEL.test(label));
}

/** A job's labels, or null when they are unknown (older snapshots, imported files). */
export function runnerLabels(job) {
  return isLabelList(job?.labels) ? job.labels : null;
}

/** The same labels in any order are the same request. */
export const labelKey = labels => [...labels].sort().join('\n');

/** Labels as written, for a sentence or a table cell. */
export function labelsText(labels) {
  return labels.join(', ');
}

/**
 * The labels of two matched jobs when both are known and differ, otherwise null.
 * Unknown labels never produce a change.
 */
export function runnerChange(baselineJob, candidateJob) {
  const before = runnerLabels(baselineJob);
  const after = runnerLabels(candidateJob);
  if (!before || !after || labelKey(before) === labelKey(after)) return null;
  return { baseline: before, candidate: after };
}

const short = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);
const tail = count => (count === 1 ? 'Its time may not be comparable; RunDiff shows it as measured.'
  : 'Their times may not be comparable; RunDiff shows them as measured.');
/** Summaries cut warnings at 260 characters: name fewer jobs rather than lose the end. */
export const MAX_WARNING_LENGTH = 250;

function sentence(changes, describe) {
  for (const named of [2, 1]) {
    const rest = changes.length - Math.min(named, changes.length);
    const text = `Runner labels changed: ${changes.slice(0, named).map(describe).join('; ')}${rest ? `, and ${rest} more job${rest === 1 ? '' : 's'}` : ''}. ${tail(changes.length)}`;
    if (text.length <= MAX_WARNING_LENGTH || named === 1) return text;
  }
}

/** "macos-14 → macos-15" for one row: what a job asked for before and now. */
export function runnerChangeText(change) {
  return `${short(labelsText(change.baseline ?? change.earlier), 30)} → ${short(labelsText(change.candidate), 30)}`;
}

/**
 * One warning for every matched job of two runs whose labels differ, or null.
 * `changes` holds `{ name, baseline, candidate }` in job order.
 */
export function pairRunnerWarning(changes) {
  if (!changes.length) return null;
  return sentence(changes, change => `"${short(change.name, 30)}" ${runnerChangeText(change)}`);
}

/**
 * One warning for every candidate job whose labels differ from those of the
 * same job in at least one earlier run, or null. `changes` holds the
 * `historyRunnerChange` of each job with its `name`.
 */
export function historyRunnerWarning(changes) {
  if (!changes.length) return null;
  return sentence(changes, change =>
    `"${short(change.name, 30)}" ${runnerChangeText(change)} in ${change.differing} of ${change.known} earlier runs`);
}

/**
 * For history: per candidate job name, the labels each earlier run used, and
 * the change when any differ from the candidate's. `earlierByJob` maps a job
 * name to the list of labels of matched earlier jobs (unknown ones left out).
 */
export function historyRunnerChange(candidateLabels, earlierLabels) {
  if (!candidateLabels || !earlierLabels?.length) return null;
  const own = labelKey(candidateLabels);
  const counts = new Map();
  for (const labels of earlierLabels) {
    const key = labelKey(labels);
    if (key === own) continue;
    const entry = counts.get(key);
    if (entry) entry.count += 1;
    else counts.set(key, { labels, count: 1 });
  }
  if (!counts.size) return null;
  const entries = [...counts.values()].sort((a, b) => b.count - a.count || labelKey(a.labels).localeCompare(labelKey(b.labels), 'en'));
  return {
    candidate: candidateLabels,
    earlier: entries[0].labels,
    differing: entries.reduce((sum, entry) => sum + entry.count, 0),
    known: earlierLabels.length,
  };
}

/** The note beside one job row: "Runner macos-14 → macos-15", with how many earlier runs differ in a history. */
export function runnerRowText(change) {
  const runs = change.known ? ` in ${change.differing} of ${change.known} earlier runs` : '';
  return `Runner ${runnerChangeText(change)}${runs}`;
}
