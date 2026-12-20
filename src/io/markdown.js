import { parseRunUrl } from '../github/run-url.js';
import { isSyntheticDemoUrl } from '../samples/synthetic.js';
import { describeFailures } from '../core/outcome.js';
import { didNotRun, formatDuration, formatRunDuration, formatSideDuration, formatSignedDuration, hasNoRunTime, historyJobTimes } from '../ui/format.js';
import { investigateHistory, investigatePair } from '../core/investigation.js';
import { SUMMARY_NOTE, summaryFacts } from '../ui/summary.js';
import { BUDGET_NOTE, RESULT_LABELS, describeLimits } from '../core/budgets.js';
import { budgetRows } from '../ui/format.js';
import { runnerRowText } from '../core/runner.js';

const MAX_JOBS = 10;
const MAX_WARNINGS = 5;
const MAX_FAILURES = 5;
const MAX_OUTPUT = 16000;

/** A job's name, and its runner labels when they changed: an observation beside the row. */
const jobName = job => `${safeText(job.name, 120)}${job.runnerChange ? ` (${safeText(runnerRowText(job.runnerChange), 120)})` : ''}`;

/**
 * One line of plain text, at most `limit` characters: no control or direction-override
 * characters, and nothing XML cannot hold (U+FFFE, U+FFFF, half of a surrogate pair).
 */
export function plainText(value, limit = 160) {
  const plain = String(value ?? 'Unknown')
    .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ')
    .replace(/[\u202a-\u202e\u2066-\u2069\ufffe\uffff]/g, '')
    .replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '\ufffd')
    .replace(/\s+/g, ' ')
    .trim();
  const characters = [...plain];
  return characters.length > limit ? `${characters.slice(0, limit).join('')}…` : plain;
}

const WORD = /[\p{L}\p{N}]/u;

// GitHub links "#12", "GH-12", "@name" and paths such as "/issues/12" from the
// rendered text, so backslashes do not stop them, and it notifies the issue or person.
// It also draws ":name:" as an emoji image. A zero-width space keeps the text and
// drops the link or image.
function noReferences(text) {
  return text.replace(/@/g, '@\u200b').replace(/#(?=\d)/g, '#\u200b').replace(/\b(GH)-(?=\d)/gi, '$1-\u200b')
    .replace(/(\/(?:issues|pull|pulls|discussions)\/)(?=\d)/gi, '$1\u200b')
    .replace(/:(?=[\\A-Za-z0-9_+-]+:)/g, ':\u200b');
}

/**
 * Untrusted text for one line of GitHub-flavored Markdown. Only what would start
 * Markdown or HTML is escaped, so "test (ubuntu-latest, 3.11)" stays as written.
 * Escaping can make text four times longer ("<" becomes "&lt;"), so the plain text
 * is shortened until the result fits in twice the limit: a summary of hostile names
 * stays within its size limit.
 */
export function safeText(value, limit = 160) {
  const budget = limit * 2;
  for (let size = limit; ;) {
    const escaped = escapeMarkdown(plainText(value, size));
    if (escaped.length <= budget || size === 1) return escaped;
    size = Math.max(1, Math.min(size - 1, Math.floor(size * budget / escaped.length)));
  }
}

function escapeMarkdown(plain) {
  return noReferences(plain
    // An entity such as "&copy;" would turn into another character; "build & test" stays.
    .replace(/&(?=#?[A-Za-z0-9]+;)/g, '&amp;')
    .replace(/</g, '&lt;').replace(/>/g, '&gt;')
    // Code, emphasis, strikethrough, links and table cells. GitHub draws "[ ]" after a
    // list marker as a checkbox even when escaped, so "[" also gets a zero-width space.
    .replace(/[\\`*~[\]|]/g, (char) => char === '[' ? '\\[\u200b' : `\\${char}`)
    // Underscores emphasize only at word edges; snake_case stays as written.
    .replace(/_/g, (match, offset, text) => WORD.test(text[offset - 1] ?? '') && WORD.test(text[offset + 1] ?? '') ? '_' : '\\_')
    // A bare address would become a link.
    .replace(/:\/\//g, ':\\/\\/')
    .replace(/(?<![A-Za-z0-9])www\./gi, (match) => `${match.slice(0, 3)}\\.`)
    // At the start of a list item these would begin a heading, a list or a rule.
    .replace(/^[#=+-]/, '\\$&')
    .replace(/^(\d{1,9})([.)])(?=\s|$)/, '$1\\$2'));
}

function runUrl(snapshot) {
  if (!snapshot || !Number.isSafeInteger(snapshot.attempt) || snapshot.attempt < 1) {
    throw new Error('Comparison contains an invalid run attempt.');
  }
  const parsed = parseRunUrl(snapshot.url);
  if (parsed.repository !== snapshot.repository || parsed.runId !== snapshot.runId ||
      (parsed.attempt !== null && parsed.attempt !== snapshot.attempt)) {
    throw new Error('Comparison contains inconsistent run metadata.');
  }
  return `https://github.com/${parsed.repository}/actions/runs/${parsed.runId}/attempts/${snapshot.attempt}`;
}

function runReference(snapshot) {
  const label = `Run #${snapshot.runId}, attempt ${snapshot.attempt}`;
  return isSyntheticDemoUrl(snapshot.url) ? `${noReferences(label)} (synthetic example)` : `[${label}](${runUrl(snapshot)})`;
}

// The same units as the page: "1 h 47 m 10 s" reads better than "6430.00 s".
const duration = formatDuration;
const signedDuration = formatSignedDuration;

function percentage(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'percentage unavailable';
  const rounded = Math.round(Math.abs(value) * 10) / 10;
  return `${value > 0 ? '+' : value < 0 ? '−' : ''}${rounded.toFixed(1)}%`;
}

/** "+3 m 52 s (+93.5%)", or "Unknown" when either time is unknown. */
function change(deltaMs, deltaPercent) {
  return typeof deltaMs === 'number' && Number.isFinite(deltaMs) ? `${signedDuration(deltaMs)} (${percentage(deltaPercent)})` : 'Unknown';
}

function outcome(item) {
  if (!item) return '—';
  return safeText(item.conclusion ?? item.status ?? 'Unknown', 60);
}

function failureLines(run) {
  const { items, unsuccessful, noJobsReason } = describeFailures(run);
  if (!items.length) return unsuccessful && noJobsReason ? ['', '### Why no job ran', '', noJobsReason] : [];
  return ['', `### ${items[0].conclusion === 'cancelled' ? 'What was cancelled' : 'What failed first'}`, '',
    ...items.slice(0, MAX_FAILURES).map(item => {
      const label = `${safeText(item.name, 80)} / ${safeText(item.step ?? 'no failed step reported', 80)}`;
      const when = item.elapsedMs === null ? '' : ` after ${duration(item.elapsedMs)}`;
      return `- ${label} — ${safeText(item.conclusion, 40)}${when}${!item.url || isSyntheticDemoUrl(item.url) ? '' : ` ([log](${item.url}))`}`;
    }),
    ...(items.length > MAX_FAILURES ? [`- ${items.length - MAX_FAILURES} more not shown.`] : [])];
}

function priority(row) {
  if (row.statusChanged) return 0;
  if (row.change !== 'matched') return 1;
  if (typeof row.deltaMs === 'number' && Number.isFinite(row.deltaMs)) return 2;
  return 3;
}

/** A bounded, deterministic GitHub-flavored Markdown summary for manual sharing. */
export function renderMarkdownSummary(comparison) {
  if (!comparison || !comparison.summary || !Array.isArray(comparison.jobs) ||
      !Array.isArray(comparison.warnings)) {
    throw new Error('Compare two runs before copying a Markdown summary.');
  }
  const summary = comparison.summary;
  const jobs = comparison.jobs.map((row, index) => ({ row, index })).sort((left, right) => {
    const difference = priority(left.row) - priority(right.row);
    if (difference) return difference;
    const leftMagnitude = Number.isFinite(left.row.deltaMs) ? Math.abs(left.row.deltaMs) : -1;
    const rightMagnitude = Number.isFinite(right.row.deltaMs) ? Math.abs(right.row.deltaMs) : -1;
    return rightMagnitude - leftMagnitude || left.index - right.index;
  }).slice(0, MAX_JOBS);

  const lines = [
    '## RunDiff comparison',
    '',
    `**Workflow:** ${safeText(comparison.candidate.workflowName, 120)} (${safeText(comparison.candidate.repository, 120)})`,
    '',
    '| | Baseline | Candidate | Change |',
    '| --- | --- | --- | --- |',
    `| Run | ${runReference(comparison.baseline)} | ${runReference(comparison.candidate)} | |`,
    `| Outcome | ${outcome(comparison.baseline)} | ${outcome(comparison.candidate)} | |`,
    `| Elapsed wall time | ${formatRunDuration(comparison.baseline, summary.baselineDurationMs)} | ${formatRunDuration(comparison.candidate, summary.candidateDurationMs)} | ${hasNoRunTime(comparison.baseline, summary.baselineDurationMs) || hasNoRunTime(comparison.candidate, summary.candidateDurationMs) ? '—' : change(summary.deltaMs, summary.deltaPercent)} |`,
    ...(comparison.differentJobs ? ['', 'Different jobs ran; see Warnings.'] : []),
    ...failureLines(comparison.candidate),
    '',
    'Job durations can overlap. Elapsed time is not the sum of parallel jobs. Timing changes do not establish a cause.',
    '',
    ...summaryLines(investigatePair(comparison)),
    `### Jobs (up to ${MAX_JOBS}; outcome and presence changes first, then largest duration changes)`,
    '',
    '| Job | Presence | Baseline | Candidate | Duration change | Outcome |',
    '| --- | --- | ---: | ---: | ---: | --- |',
  ];
  for (const { row } of jobs) {
    lines.push(`| ${jobName(row)} | ${safeText(row.change, 24)} | ${formatSideDuration(row.baseline, row.baselineDurationMs)} | ${formatSideDuration(row.candidate, row.candidateDurationMs)} | ${didNotRun(row.baseline) || didNotRun(row.candidate) ? '—' : signedDuration(row.deltaMs)} | ${outcome(row.baseline)} → ${outcome(row.candidate)} |`);
  }
  if (comparison.jobs.length > jobs.length) lines.push(`\n${comparison.jobs.length - jobs.length} more jobs omitted.`);
  if (comparison.warnings.length) {
    lines.push('', '### Warnings', '');
    for (const warning of comparison.warnings.slice(0, MAX_WARNINGS)) lines.push(`- ${safeText(warning, 260)}`);
    if (comparison.warnings.length > MAX_WARNINGS) lines.push(`- ${comparison.warnings.length - MAX_WARNINGS} more warnings omitted.`);
  }
  if (comparison.budget) lines.push('', renderBudgetMarkdown(comparison.budget));
  lines.push('', 'Generated by RunDiff. Review run names and metadata before sharing.');
  const output = lines.join('\n');
  if (output.length > MAX_OUTPUT) throw new Error('Markdown summary exceeds the size limit.');
  return output;
}

/** A budget evaluation (src/core/budgets.js) as a Markdown section. */
export function renderBudgetMarkdown(evaluation) {
  const lines = [
    `### Performance budget: ${RESULT_LABELS[evaluation.result] ?? 'Unknown'}`, '',
    safeText(evaluation.reason, 400), '',
    '| | |', '| --- | --- |',
    ...budgetRows(evaluation, describeLimits).map(([label, value]) => `| ${label} | ${safeText(value, 300)} |`),
  ];
  if (evaluation.warnings.length) lines.push('', ...evaluation.warnings.map(warning => `- ${safeText(warning, 300)}`));
  lines.push('', BUDGET_NOTE);
  return lines.join('\n');
}

/** The same facts as the page's "What stands out" section. */
function summaryLines(investigation) {
  return ['### What stands out', '', ...summaryFacts(investigation).map(fact => `- **${fact.label}:** ${safeText(fact.text, 320)}`), '', SUMMARY_NOTE, ''];
}

function runAloneLines(history) {
  const jobs = history.jobs.slice(0, 10);
  return [
    '## RunDiff run summary', '',
    `- **Run:** ${runReference(history.candidate)} — ${outcome(history.candidate)}`,
    `- **Workflow:** ${safeText(history.candidate.workflowName, 120)} (${safeText(history.candidate.repository, 120)})`,
    `- **Elapsed time:** ${formatRunDuration(history.candidate, history.candidateDurationMs)}.`,
    `- **No baseline:** ${safeText(history.noBaselineReason, 260)}`,
    ...failureLines(history.candidate),
    '', ...summaryLines(investigateHistory(history)).slice(0, -1),
    ...(jobs.length ? ['', '### Jobs (up to 10)', '', '| Job | Outcome | Elapsed |', '| --- | --- | ---: |',
      ...jobs.map((job) => `| ${safeText(job.name, 120)} | ${safeText(job.ambiguous ? 'Ambiguous name' : job.candidateConclusion ?? 'Unknown', 40)} | ${historyJobTimes(job).candidate} |`)] : []),
  ];
}

/** Bounded, plain Markdown summary of a five-run history investigation. */
export function renderHistoryMarkdownSummary(history) {
  if (!history?.candidate || !Array.isArray(history.sampleRuns) || !Array.isArray(history.jobs) ||
      !Array.isArray(history.warnings)) throw new Error('Analyze a run history before copying a Markdown summary.');
  const lines = history.noBaselineReason ? runAloneLines(history) : [
    '## RunDiff history', '',
    `**Workflow:** ${safeText(history.candidate.workflowName, 120)} (${safeText(history.candidate.repository, 120)}) · **Baseline branch:** ${safeText(history.branch, 120)}`,
    '',
    '| | Earlier median | Candidate | Observed change |',
    '| --- | --- | --- | --- |',
    `| Run | ${history.sampleCount} first-attempt ${history.sampleCount === 1 ? 'success' : 'successes'} | ${runReference(history.candidate)} | |`,
    `| Outcome | success | ${outcome(history.candidate)} | |`,
    `| Elapsed time | ${duration(history.baselineMedianMs)} | ${formatRunDuration(history.candidate, history.candidateDurationMs)} | ${hasNoRunTime(history.candidate, history.candidateDurationMs) ? '—' : change(history.deltaMs, history.deltaPercent)} |`,
    '',
    `Earlier runs: ${history.sampleCount} timed of ${history.discoveredCount} loaded${history.unavailableCount ? ` (${history.unavailableCount} more found but not loaded)` : ''}; range ${duration(history.baselineMinMs)}–${duration(history.baselineMaxMs)}.${history.differentJobs ? ' Different jobs ran; see Warnings.' : ''}`,
    ...failureLines(history.candidate),
    '',
    'Each run is one observation. Parallel jobs can overlap. Timing differences do not establish a cause.',
    '', ...summaryLines(investigateHistory(history)),
    '### Earlier runs', '',
    ...history.sampleRuns.slice(0, 5).map((run) => `- ${isSyntheticDemoUrl(run.url) ? `${noReferences(`Run #${run.runId}`)} (synthetic example)` : `[Run #${run.runId}, attempt ${run.attempt}](${runUrl({ ...history.candidate, ...run })})`} — ${duration(run.durationMs)}`),
    '', '### Candidate jobs (up to 10)', '',
    '| Job | Candidate outcome | Earlier median | Candidate | Observed change | Coverage |',
    '| --- | --- | ---: | ---: | ---: | ---: |',
    ...history.jobs.slice(0, 10).map((job) => { const times = historyJobTimes(job); return `| ${jobName(job)} | ${safeText(job.candidateConclusion ?? 'Unknown', 40)} | ${times.median} | ${times.candidate} | ${times.change} | ${job.coverage}/${history.sampleCount} |`; }),
  ];
  if (history.jobs.length > 10) lines.push('', `${history.jobs.length - 10} more jobs omitted.`);
  if (history.warnings.length) lines.push('', '### Warnings', '', ...history.warnings.slice(0, 5).map((warning) => `- ${safeText(warning, 260)}`));
  if (history.budget) lines.push('', renderBudgetMarkdown(history.budget));
  lines.push('', 'Generated by RunDiff. Review run metadata before sharing.');
  const output = lines.join('\n');
  if (output.length > MAX_OUTPUT) throw new Error('Markdown summary exceeds the size limit.');
  return output;
}
