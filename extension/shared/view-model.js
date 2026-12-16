/**
 * Turns RunDiff's own results into the plain data the panel shows. Every
 * figure comes from the web app's modules (history, comparison, investigation,
 * formatting, Markdown); nothing here calculates timing. The result is JSON:
 * strings, finite numbers, booleans, and null. It holds no HTML.
 */
import { describeFailures, stoppedEarly } from '../../src/core/outcome.js';
import { investigateHistory, investigatePair, rankChanges, rankHistoryChanges } from '../../src/core/investigation.js';
import { clockTime, formatDuration, formatPercent, formatRunDuration, formatSignedDuration, hasNoRunTime, summarizeChange } from '../../src/ui/format.js';
import { describeStatus } from '../../src/ui/status.js';
import { SUMMARY_NOTE, summaryFacts } from '../../src/ui/summary.js';
import { renderHistoryMarkdownSummary, renderMarkdownSummary } from '../../src/io/markdown.js';
import { appHistoryUrl, appPairUrl, canonicalRunUrl } from './urls.js';

export const VIEW_VERSION = 1;
const MAX_CHANGES = 5;
const MAX_FAILURES = 3;
const MAX_WARNINGS = 8;
const MAX_TEXT = 600;

const text = (value, limit = MAX_TEXT) => {
  const string = String(value ?? '');
  return string.length > limit ? `${string.slice(0, limit - 1)}…` : string;
};
const finite = value => typeof value === 'number' && Number.isFinite(value);
const duration = value => (finite(value) && value >= 0 ? value : null);
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** Panel tones: emerald/teal for faster, orange for slower, red for failures, violet for history. */
function toneOf(tone) {
  return { slower: 'slower', faster: 'faster', same: 'same', neutral: 'neutral', partial: 'history' }[tone] ?? 'unknown';
}

function runOf(snapshot) {
  const status = describeStatus(snapshot);
  return {
    repository: text(snapshot.repository, 200),
    workflowName: text(snapshot.workflowName, 200),
    runId: snapshot.runId,
    attempt: snapshot.attempt,
    url: canonicalRunUrl(snapshot.url),
    branch: snapshot.context?.branch ? text(snapshot.context.branch, 200) : null,
    event: snapshot.context?.event ? text(snapshot.context.event, 60) : null,
    status: { label: text(status.label, 60), tone: ['success', 'failure', 'cancelled', 'progress', 'warning'].includes(status.tone) ? status.tone : 'neutral' },
    conclusion: snapshot.conclusion ? text(snapshot.conclusion, 60) : null,
  };
}

function changeText(item) {
  const percent = finite(item.deltaPercent) ? ` (${formatPercent(item.deltaPercent)})` : '';
  return `${formatSignedDuration(item.deltaMs)}${percent}`;
}

/** The largest measured job changes, each with the step that changed most. */
function changesOf(ranked, { history }) {
  return ranked.items.slice(0, MAX_CHANGES).map(item => ({
    name: text(item.name, 200),
    change: changeText(item),
    tone: item.deltaMs > 0 ? 'slower' : 'faster',
    from: `${history ? 'median ' : ''}${formatDuration(item.baselineMs)} → ${formatDuration(item.candidateMs)}`,
    step: item.largestStep ? `Step "${text(item.largestStep.name, 200)}" ${changeText(item.largestStep)}` : null,
    coverage: history && Number.isSafeInteger(item.coverage) ? `${item.coverage} of ${item.sampleCount} earlier runs` : null,
    outcome: ['failure', 'startup_failure', 'timed_out', 'cancelled'].includes(item.outcome) ? item.outcome.replace('_', ' ') : null,
  }));
}

/**
 * What failed first, as observed: the earliest unsuccessful job and its first
 * unsuccessful step. The order of failures does not prove a cause.
 */
function failureOf(run) {
  const failures = describeFailures(run);
  if (!failures.unsuccessful) return null;
  const { items } = failures;
  const heading = items.length && items[0].conclusion === 'cancelled' ? 'What was cancelled' : failures.noJobs ? 'Why no job ran' : 'What failed first';
  const notes = [];
  if (failures.noJobs && failures.noJobsReason) notes.push(text(failures.noJobsReason));
  else if (!items.length) notes.push('No single job reports a failure.');
  if (items.length > MAX_FAILURES) notes.push(`${items.length - MAX_FAILURES} more unsuccessful jobs are not shown here.`);
  if (failures.otherCancelled) notes.push(`${plural(failures.otherCancelled, 'other job')} ${failures.otherCancelled === 1 ? 'was' : 'were'} cancelled.`);
  if (items.length) notes.push('The first observed failure is where to look first, not a proven cause. Later failures can follow from it.');
  return {
    heading,
    items: items.slice(0, MAX_FAILURES).map(item => ({
      name: text(item.name, 200),
      step: item.step ? text(item.step, 200) : null,
      outcome: describeStatus({ status: 'completed', conclusion: item.conclusion }).label,
      at: item.elapsedMs === null ? null : `${clockTime(item.elapsedMs)} after the run started`,
      // Only a URL that parses as a job of this run on github.com is kept.
      url: canonicalRunUrl(item.url ?? '') ? canonicalRunUrl(item.url) : null,
    })),
    notes,
  };
}

function warningsOf(list) {
  const warnings = (Array.isArray(list) ? list : []).map(item => text(item, 400));
  return warnings.length > MAX_WARNINGS ? [...warnings.slice(0, MAX_WARNINGS), `${warnings.length - MAX_WARNINGS} more warnings in the full investigation.`] : warnings;
}

function factsOf(investigation) {
  return summaryFacts(investigation).slice(0, 10).map(fact => ({ label: text(fact.label, 80), text: text(fact.text) }));
}

function markdownOf(render, value) {
  try { return render(value); } catch { return null; }
}

/** One bar of the mini chart. Unknown times stay unknown: `ms` is null. */
function point(label, ms, role, url = null, display = null) {
  const known = duration(ms);
  return { label, ms: known, role, url, text: display ?? formatDuration(known) };
}

function chartSummary(points, medianMs) {
  const parts = points.map(item => `${item.label}: ${item.text}`);
  if (medianMs !== null) parts.push(`Median of earlier runs: ${formatDuration(medianMs)}`);
  return `${parts.join('; ')}.`;
}

/** The candidate against up to five earlier successes, or on its own. */
export function buildHistoryView(history) {
  const candidate = history.candidate;
  const alone = Boolean(history.noBaselineReason);
  const run = runOf(candidate);
  const investigation = investigateHistory(history);
  const noTime = hasNoRunTime(candidate, history.candidateDurationMs);
  const thisRun = formatRunDuration(candidate, history.candidateDurationMs);
  const view = {
    version: VIEW_VERSION, kind: alone ? 'alone' : 'history', run,
    headline: null, figures: [], coverage: null, chart: null,
    changes: [], changesNote: null, failure: failureOf(candidate),
    facts: factsOf(investigation), note: SUMMARY_NOTE,
    warnings: warningsOf(history.warnings),
    links: { run: run.url, app: run.url ? appHistoryUrl(run.url) : null, baseline: null },
    baseline: null,
    markdown: markdownOf(renderHistoryMarkdownSummary, history),
  };
  if (alone) {
    view.headline = { text: text(`No earlier run to compare with. ${history.noBaselineReason}`), tone: 'unknown' };
    view.figures = [{ label: 'This run', value: thisRun, tone: 'neutral', note: run.status.label }];
    return view;
  }
  const stopped = stoppedEarly(history.deltaMs, null, candidate);
  const different = Boolean(history.differentJobs);
  const change = summarizeChange({ baselineDurationMs: history.baselineMedianMs, candidateDurationMs: history.candidateDurationMs,
    deltaMs: history.deltaMs, deltaPercent: history.deltaPercent }, stopped, different, { candidate });
  const found = history.discoveredCount + (history.unavailableCount ?? 0);
  const branch = history.branch ? ` on ${text(history.branch, 120)}` : '';
  const sample = `${history.sampleCount} timed earlier success${history.sampleCount === 1 ? '' : 'es'}${branch}`;
  view.coverage = `Median of ${history.sampleCount} of ${plural(found, 'earlier successful run')}${branch}, first attempts only.${history.sampleCount < 3 ? ' A small sample.' : ''}`;
  const amount = finite(history.deltaMs) ? formatDuration(Math.abs(history.deltaMs)) : null;
  let headline;
  if (noTime || amount === null) headline = noTime ? change.sentence : 'The change in elapsed time is unknown.';
  else if (history.deltaMs === 0) headline = `Same elapsed time as the median of ${sample}.`;
  else if (stopped) headline = `This run did not succeed (${candidate.conclusion}). It ended ${amount} sooner than the median of ${sample}, which is not a speedup.`;
  else if (different) headline = `${amount} ${history.deltaMs > 0 ? 'longer' : 'shorter'} than the median of ${sample}, but different jobs ran, so it is not called slower or faster.`;
  else headline = `${amount} ${history.deltaMs > 0 ? 'slower' : 'faster'} than the median of ${sample}${change.percent ? ` (${change.percent})` : ''}.`;
  view.headline = { text: text(headline), tone: toneOf(change.tone) };
  view.figures = [
    { label: 'This run', value: thisRun, tone: 'neutral', note: run.status.label },
    { label: 'Earlier median', value: formatDuration(history.baselineMedianMs), tone: 'history',
      note: `${history.sampleCount} of ${found} runs · ${formatDuration(history.baselineMinMs)}–${formatDuration(history.baselineMaxMs)}` },
    { label: 'Difference', value: noTime ? '—' : formatSignedDuration(history.deltaMs), tone: toneOf(change.tone),
      note: change.percent && !stopped && !different ? `${change.percent} · ${change.qualifier}` : change.qualifier },
  ];
  // Oldest earlier run first; GitHub run IDs grow over time.
  const earlier = [...history.sampleRuns].sort((a, b) => a.runId - b.runId)
    .map(item => point(`Run ${item.runId}`, item.durationMs, 'earlier', canonicalRunUrl(item.url)));
  const points = [...earlier, point('This run', history.candidateDurationMs, 'current', run.url, thisRun)];
  const median = duration(history.baselineMedianMs);
  view.chart = { points, medianMs: median, maxMs: Math.max(1, ...points.map(item => item.ms ?? 0), median ?? 0),
    summary: chartSummary(points, median), currentTone: toneOf(change.tone) };
  const ranked = rankHistoryChanges(history);
  view.changes = changesOf(ranked, { history: true });
  view.changesNote = ranked.items.length ? null : 'No job has a measured change from its median.';
  return view;
}

/** A pair: this run against the previous success, a saved baseline, or another run selected on a run list. */
export function buildPairView(comparison, { source = 'previous', branchNote = null } = {}) {
  const { baseline, candidate, summary } = comparison;
  const run = runOf(candidate);
  const base = runOf(baseline);
  const stopped = stoppedEarly(summary.deltaMs, baseline, candidate);
  const different = Boolean(comparison.differentJobs);
  const change = summarizeChange(summary, stopped, different, { baseline, candidate });
  const label = { baseline: 'Saved baseline', swapped: 'This page\'s run', selected: 'Baseline run' }[source] ?? 'Previous success';
  const current = { swapped: 'Saved run', selected: 'Candidate run' }[source] ?? 'This run';
  const ranked = rankChanges(comparison);
  const points = [
    point(`${label} (run ${baseline.runId})`, summary.baselineDurationMs, 'baseline', base.url, formatRunDuration(baseline, summary.baselineDurationMs)),
    point(current, summary.candidateDurationMs, 'current', run.url, formatRunDuration(candidate, summary.candidateDurationMs)),
  ];
  return {
    version: VIEW_VERSION, kind: 'pair', source, run,
    headline: { text: text(change.sentence), tone: toneOf(change.tone) },
    figures: [
      { label: current, value: formatRunDuration(candidate, summary.candidateDurationMs), tone: 'neutral', note: run.status.label },
      { label, value: formatRunDuration(baseline, summary.baselineDurationMs), tone: 'history', note: `Run ${baseline.runId} · ${base.status.label}` },
      { label: 'Difference', value: change.change, tone: toneOf(change.tone),
        note: change.percent && !stopped && !different ? `${change.percent} · ${change.qualifier}` : change.qualifier },
    ],
    coverage: branchNote ? text(branchNote) : null,
    chart: { points, medianMs: null, maxMs: Math.max(1, ...points.map(item => item.ms ?? 0)), summary: chartSummary(points, null), currentTone: toneOf(change.tone) },
    changes: changesOf(ranked, { history: false }),
    changesNote: ranked.items.length ? null : 'No matched job has a measured duration change.',
    failure: failureOf(candidate),
    facts: factsOf(investigatePair(comparison)),
    note: SUMMARY_NOTE,
    warnings: warningsOf(comparison.warnings),
    links: { run: run.url, app: run.url && base.url ? appPairUrl(base.url, run.url) : null, baseline: base.url },
    baseline: base,
    markdown: markdownOf(renderMarkdownSummary, comparison),
  };
}
