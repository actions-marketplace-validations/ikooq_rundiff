import { describeFailures } from '../core/outcome.js';
import { isSyntheticDemoUrl } from '../samples/synthetic.js';
import { formatDuration, formatRunDuration, formatSideDuration, formatSignedDuration, historyJobTimes } from '../ui/format.js';
import { investigateHistory, investigatePair } from '../core/investigation.js';
import { SUMMARY_NOTE, summaryFacts } from '../ui/summary.js';
import { BUDGET_NOTE, RESULT_LABELS, describeLimits } from '../core/budgets.js';
import { budgetRows } from '../ui/format.js';
import { runnerRowText } from '../core/runner.js';

export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

// A job whose runner labels changed says so under its name; an observation, not a cause.
const runnerNote = row => (row.runnerChange ? `<br><small>${escapeHtml(runnerRowText(row.runnerChange))}</small>` : '');

// The same units as the page, so a shared report reads like what was seen.
const duration = formatDuration;
const delta = value => typeof value === 'number' && Number.isFinite(value) ? formatSignedDuration(value) : '—';
/** The same facts as the page's "What stands out" section. */
function summarySection(investigation) {
  const facts = summaryFacts(investigation);
  return facts.length ? `<h2>What stands out</h2><ul>${facts.map(fact => `<li><strong>${escapeHtml(fact.label)}:</strong> ${escapeHtml(fact.text)}</li>`).join('')}</ul><p><small>${escapeHtml(SUMMARY_NOTE)}</small></p>` : '';
}

function failureSection(run) {
  const { items, unsuccessful, noJobsReason } = describeFailures(run);
  if (!items.length) return unsuccessful && noJobsReason ? `<h2>Why no job ran</h2><p>${escapeHtml(noJobsReason)}</p>` : '';
  return `<h2>${items[0].conclusion === 'cancelled' ? 'What was cancelled' : 'What failed first'}</h2><ol>${items.slice(0, 20).map(item =>
    `<li><strong>${escapeHtml(item.name)}</strong> / ${escapeHtml(item.step ?? 'no failed step reported')} — ${escapeHtml(item.conclusion)}${item.elapsedMs === null ? '' : ` after ${duration(item.elapsedMs)}`}${!item.url || isSyntheticDemoUrl(item.url) ? '' : `<br><small>${escapeHtml(item.url)}</small>`}</li>`).join('')}</ol>${items.length > 20 ? `<p>${items.length - 20} more not shown.</p>` : ''}`;
}
function cells(row, isStep = false) {
  return `<tr><th scope="row">${isStep ? '↳ ' : ''}${escapeHtml(row.name)}${runnerNote(row)}</th><td>${escapeHtml(row.change)}</td><td>${escapeHtml(row.baseline?.conclusion ?? row.baseline?.status ?? '—')} → ${escapeHtml(row.candidate?.conclusion ?? row.candidate?.status ?? '—')}</td><td>${formatSideDuration(row.baseline, row.baselineDurationMs)}</td><td>${formatSideDuration(row.candidate, row.candidateDurationMs)}</td><td>${delta(row.deltaMs)}</td></tr>`;
}
export function renderReport(result) {
  if (!result) throw new Error('Compare two runs before exporting.');
  const baseline = escapeHtml(`${result.baseline.repository} · ${result.baseline.workflowName} · #${result.baseline.runId} / attempt ${result.baseline.attempt}`);
  const candidate = escapeHtml(`${result.candidate.repository} · ${result.candidate.workflowName} · #${result.candidate.runId} / attempt ${result.candidate.attempt}`);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>RunDiff comparison report</title><style>body{font:16px/1.6 system-ui,sans-serif;margin:auto;padding:32px;max-width:1100px;color:#17212f;background:#f7f9fc}h1{letter-spacing:-.04em}table{border-collapse:collapse;width:100%;font-size:14px}th,td{text-align:left;padding:12px;border-bottom:1px solid #cad3df;overflow-wrap:anywhere}th{font-weight:600}p,li{overflow-wrap:anywhere}.table{overflow-x:auto}small{color:#465467}@media print{body{padding:0;background:white}}</style></head>
<body><h1>RunDiff comparison</h1><p><strong>Baseline:</strong> ${baseline}<br><strong>Candidate:</strong> ${candidate}</p>
<p>Run elapsed time: ${formatRunDuration(result.baseline, result.summary.baselineDurationMs)} → ${formatRunDuration(result.candidate, result.summary.candidateDurationMs)} (${delta(result.summary.deltaMs)}).${result.differentJobs ? ' Different jobs ran; see Warnings.' : ''}</p>
${failureSection(result.candidate)}
${summarySection(investigatePair(result))}
<p>Observed timing differences do not establish a root cause. GitHub run elapsed time ends at the latest known job completion; parallel job times are never summed.</p>
${result.warnings.length ? `<h2>Warnings</h2><ul>${result.warnings.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : ''}
<div class="table"><table><thead><tr><th>Job / step</th><th>Change</th><th>Outcome (before → after)</th><th>Baseline</th><th>Candidate</th><th>Delta</th></tr></thead><tbody>
${result.jobs.map(row => cells(row) + row.steps.map(step => cells(step, true)).join('')).join('')}
</tbody></table></div>${result.budget ? renderBudgetHtml(result.budget) : ''}<p><small>Generated by RunDiff. This report contains run names and timing metadata. Review it before sharing. No scripts or external resources are included.</small></p></body></html>`;
}

/** A budget evaluation as an HTML section, every value escaped. */
export function renderBudgetHtml(evaluation) {
  const label = RESULT_LABELS[evaluation.result] ?? 'Unknown';
  return [
    `<section class="budget"><h2>Performance budget: ${escapeHtml(label)}</h2>`,
    `<p>${escapeHtml(evaluation.reason)}</p><table><tbody>`,
    ...budgetRows(evaluation, describeLimits).map(([name, value]) => `<tr><th scope="row">${escapeHtml(name)}</th><td>${escapeHtml(value)}</td></tr>`),
    '</tbody></table>',
    evaluation.warnings.length ? `<ul>${evaluation.warnings.map(warning => `<li>${escapeHtml(warning)}</li>`).join('')}</ul>` : '',
    `<p>${escapeHtml(BUDGET_NOTE)}</p></section>`,
  ].join('');
}

/** Self-contained history report with no active content or external resources. */
export function renderHistoryReport(history) {
  if (!history?.candidate || !Array.isArray(history.sampleRuns) || !Array.isArray(history.jobs) ||
      !Array.isArray(history.warnings)) throw new Error('Analyze a run history before exporting.');
  const candidate = history.candidate;
  const alone = Boolean(history.noBaselineReason);
  const rows = history.sampleRuns.slice(0, 5).map((run) =>
    `<tr><th scope="row">Run #${escapeHtml(run.runId)}</th><td>${escapeHtml(run.attempt)}</td><td>${duration(run.durationMs)}</td></tr>`).join('');
  const jobs = history.jobs.slice(0, 100).map((job) => ({ job, times: historyJobTimes(job) })).map(({ job, times }) =>
    `<tr><th scope="row">${escapeHtml(job.name)}${runnerNote(job)}</th><td>${escapeHtml(job.candidateConclusion ?? 'Unknown')}</td>${alone ? `<td>${times.candidate}</td>` : `<td>${times.median}</td><td>${times.candidate}</td><td>${times.change}</td><td>${escapeHtml(job.coverage)}/${escapeHtml(history.sampleCount)}</td>`}</tr>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>RunDiff history report</title><style>body{font:16px/1.5 system-ui,sans-serif;margin:auto;padding:30px;max-width:1000px;color:#17212f}table{border-collapse:collapse;width:100%;margin:14px 0 30px}th,td{text-align:left;padding:9px;border-bottom:1px solid #ccd4dd;overflow-wrap:anywhere}p,li{overflow-wrap:anywhere}@media print{body{padding:0}}</style></head><body>
<h1>RunDiff history</h1><p><strong>Candidate:</strong> ${escapeHtml(candidate.repository)} · ${escapeHtml(candidate.workflowName)} · #${escapeHtml(candidate.runId)} / attempt ${escapeHtml(candidate.attempt)} · ${escapeHtml(candidate.conclusion ?? candidate.status ?? 'Unknown')}</p>
${alone ? `<p><strong>No baseline:</strong> ${escapeHtml(history.noBaselineReason)}</p>
<p>Elapsed time: ${formatRunDuration(candidate, history.candidateDurationMs)}.</p>` : `<p><strong>Baseline branch:</strong> ${escapeHtml(history.branch ?? 'Unknown')}. ${escapeHtml(history.sampleCount)} of ${escapeHtml(history.discoveredCount)} loaded earlier successes have known elapsed time.${history.unavailableCount ? ` ${escapeHtml(history.unavailableCount)} more were found but could not be loaded.` : ''}</p>
<p>Earlier median ${duration(history.baselineMedianMs)} (range ${duration(history.baselineMinMs)}–${duration(history.baselineMaxMs)}); candidate ${formatRunDuration(candidate, history.candidateDurationMs)}; observed change ${delta(history.deltaMs)}.${history.differentJobs ? ' Different jobs ran; see Warnings.' : ''}</p>`}
${failureSection(candidate)}
${summarySection(investigateHistory(history))}
<p>Each run is one observation. Timing differences do not establish a cause. Parallel job durations are not summed.</p>
${alone ? '' : `<h2>Earlier runs</h2><table><thead><tr><th>Run</th><th>Attempt</th><th>Elapsed time</th></tr></thead><tbody>${rows}</tbody></table>`}
<h2>Candidate jobs</h2><table><thead><tr><th>Job</th><th>Outcome</th>${alone ? '<th>Elapsed time</th>' : '<th>Earlier median</th><th>Candidate</th><th>Change</th><th>Coverage</th>'}</tr></thead><tbody>${jobs}</tbody></table>
${history.jobs.length > 100 ? `<p>${history.jobs.length - 100} more jobs omitted.</p>` : ''}
${history.warnings.length ? `<h2>Warnings</h2><ul>${history.warnings.slice(0, 20).map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : ''}
${history.budget ? renderBudgetHtml(history.budget) : ''}<p><small>Generated by RunDiff. Review run metadata before sharing. This file contains no scripts or external resources.</small></p></body></html>`;
}

export function downloadFile(content, filename, type = 'text/html;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  // Give the browser time to begin reading the object URL before revocation.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
