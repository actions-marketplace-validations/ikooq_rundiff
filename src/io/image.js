/**
 * A picture of one result, as SVG text, for places where Markdown does not go.
 * Every string is escaped for XML; nothing is linked, scripted, or loaded from
 * elsewhere. With `hideNames`, no repository, workflow, branch, run number, or
 * job name is written: jobs become "Job 1", "Job 2", and so on.
 * @module io/image
 */
import { buildTimeline } from '../core/timeline.js';
import { stoppedEarly } from '../core/outcome.js';
import { formatDuration, formatPercent, formatRunDuration, formatSignedDuration, hasNoRunTime } from '../ui/format.js';
import { describeStatus } from '../ui/status.js';
import { isSyntheticDemoUrl } from '../samples/synthetic.js';
import { plainText } from './markdown.js';

export const IMAGE_WIDTH = 1200;
const MAX_ROWS = 12;
const PAD = 48;
const ROW = 40;
const LABEL_WIDTH = 300;
const CHART_LEFT = PAD + LABEL_WIDTH + 32;
const CHART_RIGHT = IMAGE_WIDTH - PAD;
// The dark theme of the page; one fixed look keeps images alike wherever they are posted.
const COLORS = {
  paper: '#0b111c', surface: '#121a28', ink: '#e6ecf5', muted: '#a3b1c6', rule: '#273348',
  baseline: '#a998f5', candidate: '#34d3a6', slower: '#fb9a52', faster: '#5fd69c', failure: '#f87171',
};
const SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

const escapeXml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);
const finite = (value) => typeof value === 'number' && Number.isFinite(value);
const coordinate = (value) => String(Math.round((finite(value) ? value : 0) * 10) / 10);

function attributes(map) {
  return Object.entries(map)
    .filter(([, value]) => value !== null && value !== undefined)
    .map(([name, value]) => ` ${name}="${escapeXml(typeof value === 'number' ? coordinate(value) : value)}"`)
    .join('');
}

// plainText drops control characters, which XML cannot hold, and direction overrides.
function text(x, y, content, { size = 16, fill = COLORS.ink, weight = null, anchor = null, font = SANS, limit = 80 } = {}) {
  return `<text${attributes({ x, y, 'font-family': font, 'font-size': size, 'font-weight': weight, 'text-anchor': anchor, fill })}>${escapeXml(plainText(content, limit))}</text>`;
}

function rect(x, y, width, height, fill, radius = 3) {
  return `<rect${attributes({ x, y, width: Math.max(0, width), height, rx: radius, fill })}/>`;
}

function line(x1, y1, x2, y2, stroke) {
  return `<line${attributes({ x1, y1, x2, y2, stroke, 'stroke-width': 1 })}/>`;
}

function svgDocument(height, title, description, parts) {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${IMAGE_WIDTH}" height="${coordinate(height)}" viewBox="0 0 ${IMAGE_WIDTH} ${coordinate(height)}" role="img">`,
    `<title>${escapeXml(plainText(title, 200))}</title>`,
    `<desc>${escapeXml(plainText(description, 600))}</desc>`,
    rect(0, 0, IMAGE_WIDTH, height, COLORS.paper, 0),
    ...parts,
    '</svg>',
  ].join('\n');
}

function header(run, subtitle, hideNames) {
  const title = hideNames ? 'GitHub Actions run' : `${plainText(run?.workflowName, 60)} · ${plainText(run?.repository, 60)}`;
  return [
    text(PAD, 60, 'RunDiff', { size: 18, weight: 700, fill: COLORS.candidate }),
    text(CHART_RIGHT, 60, 'Observed timing, not causes', { size: 15, fill: COLORS.muted, anchor: 'end' }),
    text(PAD, 104, title, { size: 28, weight: 700, limit: 72 }),
    text(PAD, 136, subtitle, { size: 16, fill: COLORS.muted, limit: 120 }),
  ];
}

const synthetic = (...runs) => runs.every((run) => isSyntheticDemoUrl(run?.url));

function runLabel(run) {
  return `run ${plainText(run?.runId, 20)}, attempt ${plainText(run?.attempt, 6)}`;
}

// An imported snapshot can hold any text as a status; with hidden names only known labels are shown.
function outcome(run, hideNames) {
  const status = describeStatus(run);
  const label = hideNames ? (status.tone === 'unknown' ? 'Unknown' : status.label)
    : `${status.label}${status.detail ? ` (${status.detail})` : ''}`;
  return { label, fill: status.tone === 'failure' ? COLORS.failure : COLORS.muted };
}

/** Up to three figures in a row: `{ label, swatch, value, valueFill, note, noteFill }`. */
function figures(top, items) {
  const gap = 16;
  const width = (IMAGE_WIDTH - 2 * PAD - gap * (items.length - 1)) / items.length;
  return items.flatMap((item, index) => {
    const x = PAD + index * (width + gap);
    return [
      rect(x, top, width, 104, COLORS.surface, 8),
      ...(item.swatch ? [rect(x + 20, top + 20, 12, 12, item.swatch, 2)] : []),
      text(x + (item.swatch ? 40 : 20), top + 31, item.label, { size: 15, fill: COLORS.muted }),
      text(x + 20, top + 70, item.value, { size: 30, weight: 700, font: MONO, fill: item.valueFill ?? COLORS.ink, limit: 24 }),
      text(x + 20, top + 92, item.note ?? '', { size: 14, fill: item.noteFill ?? COLORS.muted, limit: 46 }),
    ];
  });
}

function legend(top, title, entries) {
  let x = CHART_RIGHT;
  const parts = [];
  for (const [label, color] of [...entries].reverse()) {
    parts.push(text(x, top, label, { size: 14, fill: COLORS.muted, anchor: 'end' }));
    x -= label.length * 8 + 8;
    parts.push(rect(x - 12, top - 11, 12, 12, color, 2));
    x -= 28;
  }
  return [text(PAD, top, title, { size: 18, weight: 700 }), ...parts];
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const STEPS = [100, 200, 500].concat([1, 2, 5, 10, 15, 30].map((s) => s * SECOND))
  .concat([1, 2, 5, 10, 15, 30].map((m) => m * MINUTE), [1, 2, 3, 6, 12, 24].map((h) => h * 60 * MINUTE));

/** Round ticks, at most six, such as 0, 1 m, 2 m, 3 m, 4 m. */
export function axisTicks(maxMs) {
  const step = STEPS.find((candidate) => maxMs / candidate <= 5) ?? Math.ceil(maxMs / 5);
  const ticks = [];
  for (let value = 0; value <= maxMs; value += step) ticks.push(value);
  return ticks;
}

function axis(top, bottom, maxMs) {
  const parts = [];
  for (const value of axisTicks(maxMs)) {
    const x = CHART_LEFT + (value / maxMs) * (CHART_RIGHT - CHART_LEFT);
    parts.push(line(x, top + 8, x, bottom, COLORS.rule));
    parts.push(text(x, top, value === 0 ? '0' : formatDuration(value), { size: 13, fill: COLORS.muted, font: MONO, anchor: value === 0 ? 'start' : x > CHART_RIGHT - 30 ? 'end' : 'middle' }));
  }
  return parts;
}

function bar(span, top, maxMs, color, missing) {
  if (!span) return text(CHART_LEFT, top + 9, missing, { size: 12, fill: COLORS.muted });
  const scale = (CHART_RIGHT - CHART_LEFT) / maxMs;
  const start = CHART_LEFT + Math.max(0, span.startMs) * scale;
  return rect(start, top, Math.max(2, (span.endMs - span.startMs) * scale), 10, color, 2);
}

function footer(top, note) {
  return [
    line(PAD, top, CHART_RIGHT, top, COLORS.rule),
    text(PAD, top + 28, note, { size: 13, fill: COLORS.muted, limit: 120 }),
    text(CHART_RIGHT, top + 28, 'ikooq.github.io/rundiff', { size: 13, fill: COLORS.muted, anchor: 'end' }),
  ];
}

function changeFigure(label, deltaMs, deltaPercent, stopped, noTime = false) {
  if (!finite(deltaMs)) return noTime ? { label, value: '—', note: 'No time to compare.' } : { label, value: 'Unknown', note: 'A time is unknown.' };
  const fill = stopped || deltaMs === 0 ? COLORS.ink : deltaMs > 0 ? COLORS.slower : COLORS.faster;
  return {
    label, value: formatSignedDuration(deltaMs), valueFill: fill,
    note: stopped ? `${formatPercent(deltaPercent)} · stopped early, not a speedup` : formatPercent(deltaPercent),
  };
}

function rowName(name, index, hideNames) {
  return hideNames ? `Job ${index + 1}` : name;
}

function missingText(present, skipped, beforeStart) {
  if (!present) return 'Not in this run';
  if (skipped) return 'Skipped';
  if (beforeStart) return 'Ended before the run started';
  return 'Time unknown';
}

/** An SVG picture of a two-run comparison: totals and each job on one clock. */
export function renderComparisonImage(comparison, { hideNames = false } = {}) {
  if (!comparison?.summary || !Array.isArray(comparison.jobs) || !comparison.baseline || !comparison.candidate) {
    throw new Error('Compare two runs before downloading an image.');
  }
  const { baseline, candidate, summary } = comparison;
  const stopped = stoppedEarly(summary.deltaMs, baseline, candidate);
  const noTime = hasNoRunTime(baseline, summary.baselineDurationMs) || hasNoRunTime(candidate, summary.candidateDurationMs);
  const subtitle = hideNames ? 'Names and run numbers hidden'
    : synthetic(baseline, candidate) ? 'Synthetic example'
      : `Baseline ${runLabel(baseline)} · Candidate ${runLabel(candidate)}`;
  const baselineOutcome = outcome(baseline, hideNames);
  const candidateOutcome = outcome(candidate, hideNames);
  const parts = [
    ...header(candidate, subtitle, hideNames),
    ...figures(168, [
      { label: 'Baseline', swatch: COLORS.baseline, value: formatRunDuration(baseline, summary.baselineDurationMs), note: baselineOutcome.label, noteFill: baselineOutcome.fill },
      { label: 'Candidate', swatch: COLORS.candidate, value: formatRunDuration(candidate, summary.candidateDurationMs), note: candidateOutcome.label, noteFill: candidateOutcome.fill },
      changeFigure('Change', summary.deltaMs, summary.deltaPercent, stopped, noTime),
    ]),
    ...legend(330, 'Jobs on one clock', [['Baseline', COLORS.baseline], ['Candidate', COLORS.candidate]]),
  ];
  const timeline = buildTimeline(comparison);
  let top = 370;
  if (!timeline.available) {
    parts.push(text(PAD, top + 20, timeline.reason, { size: 15, fill: COLORS.muted }));
    top += 40;
  } else {
    const rows = timeline.rows.slice(0, MAX_ROWS);
    const bottom = top + 18 + rows.length * ROW;
    parts.push(...axis(top, bottom, timeline.maxMs));
    rows.forEach((row, index) => {
      const y = top + 18 + index * ROW;
      parts.push(text(PAD, y + 22, rowName(row.name, index, hideNames), { size: 15, limit: 36 }));
      parts.push(bar(row.baseline, y + 6, timeline.maxMs, COLORS.baseline, missingText(row.baselinePresent, row.baselineSkipped, row.baselineBeforeStart)));
      parts.push(bar(row.candidate, y + 21, timeline.maxMs, COLORS.candidate, missingText(row.candidatePresent, row.candidateSkipped, row.candidateBeforeStart)));
    });
    top = bottom;
    const hidden = timeline.activityRows.length - rows.length;
    if (hidden > 0) {
      parts.push(text(PAD, top + 24, `${hidden} more ${hidden === 1 ? 'job' : 'jobs'} not shown.`, { size: 14, fill: COLORS.muted }));
      top += 32;
    }
  }
  parts.push(...footer(top + 24, 'Each run starts at zero. Parallel jobs overlap and are not added together.'));
  const description = `Baseline ${formatRunDuration(baseline, summary.baselineDurationMs)}, candidate ${formatRunDuration(candidate, summary.candidateDurationMs)}, change ${noTime ? 'not calculated' : formatSignedDuration(summary.deltaMs)}.`;
  return svgDocument(top + 76, hideNames ? 'RunDiff comparison' : `RunDiff comparison: ${plainText(candidate.workflowName, 80)}`, description, parts);
}

/** An SVG picture of a history result: the earlier median, the candidate, and each job's time. */
export function renderHistoryImage(history, { hideNames = false } = {}) {
  if (!history?.candidate || !Array.isArray(history.jobs)) {
    throw new Error('Analyze a run history before downloading an image.');
  }
  const { candidate } = history;
  const alone = Boolean(history.noBaselineReason);
  const candidateOutcome = outcome(candidate, hideNames);
  const subtitle = hideNames ? 'Names and run numbers hidden'
    : synthetic(candidate) ? `Synthetic example${alone ? '' : ` · earlier successes on ${plainText(history.branch, 40)}`}`
      : alone ? `Candidate ${runLabel(candidate)}, on its own`
        : `Candidate ${runLabel(candidate)} against earlier successes on ${plainText(history.branch, 40)}`;
  const candidateFigure = { label: 'Candidate', swatch: COLORS.candidate, value: formatRunDuration(candidate, history.candidateDurationMs), note: candidateOutcome.label, noteFill: candidateOutcome.fill };
  const offered = (history.discoveredCount ?? 0) + (history.unavailableCount ?? 0);
  const parts = [
    ...header(candidate, subtitle, hideNames),
    ...figures(168, alone
      ? [candidateFigure, { label: 'No baseline', value: '—', note: hideNames ? 'No earlier run to compare with.' : history.noBaselineReason }]
      : [
        { label: 'Earlier median', swatch: COLORS.baseline, value: formatDuration(history.baselineMedianMs), note: `From ${history.sampleCount} of ${offered} earlier successes` },
        candidateFigure,
        changeFigure('Observed change', history.deltaMs, history.deltaPercent, stoppedEarly(history.deltaMs, { conclusion: 'success' }, candidate), hasNoRunTime(candidate, history.candidateDurationMs)),
      ]),
    ...legend(330, alone ? 'Job times' : 'Job times against their earlier median',
      alone ? [['Candidate', COLORS.candidate]] : [['Earlier median', COLORS.baseline], ['Candidate', COLORS.candidate]]),
  ];
  const rows = history.jobs.slice(0, MAX_ROWS);
  const maxMs = Math.max(1, ...rows.flatMap((job) => [job.baselineMedianMs, job.candidateDurationMs].filter(finite)));
  let top = 370;
  const bottom = top + 18 + rows.length * ROW;
  parts.push(...axis(top, bottom, maxMs));
  rows.forEach((job, index) => {
    const y = top + 18 + index * ROW;
    const span = (value) => finite(value) ? { startMs: 0, endMs: value } : null;
    parts.push(text(PAD, y + 22, rowName(job.name, index, hideNames), { size: 15, limit: 36 }));
    if (!alone) parts.push(bar(span(job.baselineMedianMs), y + 6, maxMs, COLORS.baseline, 'No earlier time'));
    parts.push(bar(span(job.candidateDurationMs), alone ? y + 14 : y + 21, maxMs, COLORS.candidate, job.candidateConclusion === 'skipped' ? 'Skipped' : 'Time unknown'));
  });
  top = bottom;
  if (history.jobs.length > rows.length) {
    const hidden = history.jobs.length - rows.length;
    parts.push(text(PAD, top + 24, `${hidden} more ${hidden === 1 ? 'job' : 'jobs'} not shown.`, { size: 14, fill: COLORS.muted }));
    top += 32;
  }
  parts.push(...footer(top + 24, 'Each run is one observation. Bars are durations from zero, not when a job ran.'));
  const description = alone
    ? `Candidate ${formatRunDuration(candidate, history.candidateDurationMs)}; no earlier run to compare with.`
    : `Earlier median ${formatDuration(history.baselineMedianMs)}, candidate ${formatRunDuration(candidate, history.candidateDurationMs)}, change ${hasNoRunTime(candidate, history.candidateDurationMs) ? 'not calculated' : formatSignedDuration(history.deltaMs)}.`;
  return svgDocument(top + 76, hideNames ? 'RunDiff history' : `RunDiff history: ${plainText(candidate.workflowName, 80)}`, description, parts);
}

/** The width and height written on the root element of an SVG from this module. */
export function imageSize(svg) {
  const match = /^<svg [^>]*\bwidth="(\d+(?:\.\d+)?)" height="(\d+(?:\.\d+)?)"/.exec(String(svg));
  if (!match) throw new Error('The image has no size.');
  return { width: Number(match[1]), height: Number(match[2]) };
}

/** Draws the SVG on a canvas, in the browser, at `scale` pixels per unit. */
export function svgToPngBlob(svg, { scale = 2 } = {}) {
  const { width, height } = imageSize(svg);
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const canvas = globalThis.document.createElement('canvas');
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const context = canvas.getContext('2d');
      if (!context) { reject(new Error('This browser cannot draw the image.')); return; }
      context.scale(scale, scale);
      context.drawImage(image, 0, 0, width, height);
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Could not create the PNG image.')), 'image/png');
    };
    image.onerror = () => reject(new Error('Could not draw the image.'));
    // A data URL: the page's image policy allows it, and nothing leaves the browser.
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}
