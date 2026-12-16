/**
 * Builds the panel from a view (see view-model.js) with DOM methods only.
 * Every name that came from GitHub is set with `textContent`; no HTML string
 * is ever parsed. Links are kept only when they point to github.com or to the
 * RunDiff web app. Shared by the in-page panel and the popup.
 */
import { APP_URL, LINKS } from './urls.js';

const SVG = 'http://www.w3.org/2000/svg';

/** Create an element. `on` adds listeners, `attrs` sets attributes, children may be null. */
export function el(doc, tag, { className, text, attrs, on } = {}, children = []) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  for (const [name, value] of Object.entries(attrs ?? {})) {
    if (value !== null && value !== undefined && value !== false) node.setAttribute(name, value === true ? '' : String(value));
  }
  for (const [type, listener] of Object.entries(on ?? {})) node.addEventListener(type, listener);
  for (const child of children) if (child) node.append(child);
  return node;
}

/** https://github.com/… or the web app; anything else is dropped. */
export function safeLink(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  let url;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
  if (url.hostname === 'github.com' || url.href.startsWith(APP_URL)) return url.href;
  return null;
}

export function externalLink(doc, href, text, { className = 'rd-link', label = null } = {}) {
  const url = safeLink(href);
  if (!url) return el(doc, 'span', { className, text });
  return el(doc, 'a', { className, text, attrs: { href: url, target: '_blank', rel: 'noopener noreferrer',
    'aria-label': `${label ?? text} (opens in a new tab)` } });
}

function svg(doc, tag, attrs = {}, children = []) {
  const node = doc.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  for (const child of children) node.append(child);
  return node;
}

/** The RunDiff mark: two timing bars of different length on a rounded tile. */
export function logo(doc, size = 16) {
  return svg(doc, 'svg', { width: size, height: size, viewBox: '0 0 16 16', 'aria-hidden': 'true', focusable: 'false', class: 'rd-logo' }, [
    svg(doc, 'rect', { x: 0.75, y: 0.75, width: 14.5, height: 14.5, rx: 3.5, class: 'rd-logo-tile' }),
    svg(doc, 'rect', { x: 3.5, y: 4.5, width: 6, height: 2.5, rx: 1.25, class: 'rd-logo-a' }),
    svg(doc, 'rect', { x: 3.5, y: 9, width: 9, height: 2.5, rx: 1.25, class: 'rd-logo-b' }),
  ]);
}

export function closeIcon(doc) {
  return svg(doc, 'svg', { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': 'true', focusable: 'false' }, [
    svg(doc, 'path', { d: 'M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.75.75 0 1 1 1.06 1.06L9.06 8l3.22 3.22a.75.75 0 1 1-1.06 1.06L8 9.06l-3.22 3.22a.75.75 0 0 1-1.06-1.06L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z', fill: 'currentColor' }),
  ]);
}

const TONES = new Set(['slower', 'faster', 'same', 'neutral', 'unknown', 'history', 'failure']);
const tone = value => (TONES.has(value) ? value : 'neutral');
const finite = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;

function figures(doc, view) {
  return el(doc, 'dl', { className: 'rd-figures' }, (view.figures ?? []).map(item => el(doc, 'div', { className: `rd-figure rd-tone-${tone(item.tone)}` }, [
    el(doc, 'dt', { text: item.label }),
    el(doc, 'dd', { className: 'rd-figure-value', text: item.value }),
    item.note ? el(doc, 'dd', { className: 'rd-figure-note', text: item.note }) : null,
  ])));
}

/** Bars on one scale, a dashed median line, and the same values as text. */
export function chart(doc, data) {
  if (!data || !Array.isArray(data.points) || !data.points.length) return null;
  const max = finite(data.maxMs) && data.maxMs > 0 ? data.maxMs : 1;
  const percent = ms => `${Math.min(100, Math.max(0, (ms / max) * 100)).toFixed(2)}%`;
  const median = finite(data.medianMs) ? data.medianMs : null;
  const rows = data.points.map(item => {
    const current = item.role === 'current';
    const known = finite(item.ms);
    const bar = el(doc, 'span', { className: `rd-bar${current ? ` rd-bar-current rd-tone-${tone(data.currentTone)}` : item.role === 'baseline' ? ' rd-bar-baseline' : ''}${known ? '' : ' rd-bar-unknown'}` });
    if (known) bar.style.width = item.ms === 0 ? '2px' : percent(item.ms);
    const track = el(doc, 'span', { className: 'rd-bar-track', attrs: { 'aria-hidden': 'true' } }, [bar]);
    if (median !== null) {
      const line = el(doc, 'span', { className: 'rd-median-line' });
      line.style.left = percent(median);
      track.append(line);
    }
    return el(doc, 'li', { className: `rd-chart-row${current ? ' is-current' : ''}` }, [
      item.url && !current ? externalLink(doc, item.url, item.label, { className: 'rd-chart-label rd-link', label: `${item.label} on GitHub` })
        : el(doc, 'span', { className: 'rd-chart-label', text: item.label }),
      track,
      el(doc, 'span', { className: 'rd-chart-value', text: item.text }),
    ]);
  });
  return el(doc, 'figure', { className: 'rd-chart' }, [
    el(doc, 'ol', { className: 'rd-chart-rows', attrs: { 'aria-label': 'Elapsed time of each run' } }, rows),
    median !== null ? el(doc, 'figcaption', { className: 'rd-chart-legend' }, [
      el(doc, 'span', { className: 'rd-median-key', attrs: { 'aria-hidden': 'true' } }),
      el(doc, 'span', { text: `Median of earlier runs · bars share one scale${data.points.some(item => !finite(item.ms)) ? ' · dashed bars have no known time' : ''}` }),
    ]) : null,
    el(doc, 'p', { className: 'rd-sr-only', text: data.summary }),
  ]);
}

function failure(doc, data) {
  if (!data) return null;
  return el(doc, 'section', { className: 'rd-section rd-failure', attrs: { 'aria-label': data.heading } }, [
    el(doc, 'h3', { text: data.heading }),
    data.items.length ? el(doc, 'ol', { className: 'rd-failure-list' }, data.items.map(item => el(doc, 'li', {}, [
      el(doc, 'span', { className: 'rd-failure-name' }, [
        el(doc, 'strong', { text: item.name }),
        el(doc, 'span', { text: item.step ? ` · step "${item.step}"` : ' · no failed step reported' }),
      ]),
      el(doc, 'span', { className: 'rd-meta' }, [
        el(doc, 'span', { text: `${item.outcome}${item.at ? ` at ${item.at}` : ''}` }),
        item.url ? externalLink(doc, item.url, 'Open job', { label: `Open job ${item.name} on GitHub` }) : null,
      ]),
    ]))) : null,
    ...data.notes.map(note => el(doc, 'p', { className: 'rd-note', text: note })),
  ]);
}

function changes(doc, view) {
  if (view.kind === 'alone') return null;
  return el(doc, 'section', { className: 'rd-section', attrs: { 'aria-label': 'Largest changes' } }, [
    el(doc, 'h3', { text: view.kind === 'history' ? 'Largest changes from the median' : 'Largest changes' }),
    view.changes.length ? el(doc, 'ol', { className: 'rd-changes' }, view.changes.map(item => el(doc, 'li', { className: 'rd-change' }, [
      el(doc, 'span', { className: 'rd-change-name', text: item.outcome ? `${item.name} (${item.outcome})` : item.name }),
      el(doc, 'span', { className: `rd-change-value rd-tone-${tone(item.tone)}`, text: item.change }),
      el(doc, 'span', { className: 'rd-change-detail', text: [item.from, item.coverage, item.step].filter(Boolean).join(' · ') }),
    ]))) : el(doc, 'p', { className: 'rd-note', text: view.changesNote ?? 'No measured change.' }),
  ]);
}

function warnings(doc, list) {
  if (!list?.length) return null;
  const shown = list.slice(0, 2);
  const rest = list.slice(2);
  return el(doc, 'section', { className: 'rd-section rd-warnings', attrs: { 'aria-label': 'Warnings' } }, [
    el(doc, 'h3', { text: list.length === 1 ? 'Warning' : 'Warnings' }),
    el(doc, 'ul', {}, shown.map(item => el(doc, 'li', { text: item }))),
    rest.length ? el(doc, 'details', {}, [
      el(doc, 'summary', { text: `${rest.length} more` }),
      el(doc, 'ul', {}, rest.map(item => el(doc, 'li', { text: item }))),
    ]) : null,
  ]);
}

function facts(doc, view, open) {
  if (!view.facts?.length) return null;
  return el(doc, 'details', { className: 'rd-details', attrs: { open } }, [
    el(doc, 'summary', { text: 'What stands out' }),
    el(doc, 'dl', { className: 'rd-facts' }, view.facts.flatMap(fact => [el(doc, 'dt', { text: fact.label }), el(doc, 'dd', { text: fact.text })])),
    el(doc, 'p', { className: 'rd-note', text: view.note }),
  ]);
}

/** The result body: headline, figures, chart, failure, changes, warnings, details. */
export function renderResult(doc, view, { expandDetails = false } = {}) {
  return el(doc, 'div', { className: 'rd-result' }, [
    el(doc, 'p', { className: `rd-headline rd-tone-${tone(view.headline?.tone)}`, text: view.headline?.text ?? '' }),
    figures(doc, view),
    view.coverage ? el(doc, 'p', { className: 'rd-coverage', text: view.coverage }) : null,
    chart(doc, view.chart),
    failure(doc, view.failure),
    changes(doc, view),
    warnings(doc, view.warnings),
    facts(doc, view, expandDetails),
  ]);
}

export function renderLoading(doc, text, onCancel) {
  return el(doc, 'div', { className: 'rd-loading', attrs: { role: 'status' } }, [
    el(doc, 'span', { className: 'rd-spinner', attrs: { 'aria-hidden': 'true' } }),
    el(doc, 'span', { className: 'rd-loading-text', text: text || 'Reading the run from GitHub.' }),
    onCancel ? el(doc, 'button', { className: 'rd-button rd-button-small', text: 'Cancel', attrs: { type: 'button' }, on: { click: onCancel } }) : null,
  ]);
}

export function renderError(doc, error, { onRetry = null, extra = null } = {}) {
  return el(doc, 'div', { className: 'rd-error', attrs: { role: 'alert' } }, [
    el(doc, 'p', { className: 'rd-error-title', text: error?.title ?? 'Something went wrong' }),
    el(doc, 'p', { className: 'rd-error-message', text: error?.message ?? '' }),
    el(doc, 'div', { className: 'rd-actions' }, [
      error?.retry && onRetry ? el(doc, 'button', { className: 'rd-button', text: 'Retry', attrs: { type: 'button' }, on: { click: onRetry } }) : null,
      extra,
    ]),
  ]);
}

/** Where RunDiff appears on GitHub, for the first-use guide. */
export const GUIDE = Object.freeze([
  ['Run and job pages', '“Analyze with RunDiff” in the run header opens the panel above the run.'],
  ['Actions run lists', 'A small RunDiff toggle beside each run: select one run for its actions, or two to compare them.'],
  ['Pull request Checks tab', 'The same toggle on each GitHub Actions run. Checks from other CI services get none.'],
  ['Anywhere', 'The toolbar button takes a pasted run link; right-click a run link to save it as a baseline or open it in RunDiff.'],
]);

/**
 * How to use the extension: where it appears, when it reads data, how to try
 * it, and where the baseline and source are. Shown on request, never opened
 * on its own. `collapsible` puts it in a closed <details> (the popup).
 */
export function renderGuide(doc, { collapsible = false } = {}) {
  const body = [
    el(doc, 'dl', { className: 'rd-guide-list' }, GUIDE.flatMap(([term, text]) => [el(doc, 'dt', { text: term }), el(doc, 'dd', { text })])),
    el(doc, 'p', { text: 'Nothing is read from GitHub until you choose an action. Then public run data comes from the GitHub API, anonymously: no token, no cookies. GitHub allows 60 such requests an hour per network address. “Earlier runs” needs more of them than “Previous success”; the panel says when the limit is reached and when it resets.' }),
    el(doc, 'p', {}, [
      el(doc, 'span', { text: 'Try it: ' }),
      externalLink(doc, LINKS.example, 'open an example run', { label: 'Open an example run on GitHub (opens a new tab)' }),
      el(doc, 'span', { text: ' and choose “Analyze with RunDiff”, or ' }),
      externalLink(doc, `${LINKS.app}?demo=slowdown`, 'see an offline example', { label: 'See an offline example in the RunDiff web app (opens a new tab)' }),
      el(doc, 'span', { text: ' that makes no request.' }),
    ]),
    el(doc, 'p', {}, [
      el(doc, 'span', { text: 'A saved baseline lasts until the browser closes; clear it in the panel or in Settings. ' }),
      externalLink(doc, LINKS.source, 'Source code'),
      el(doc, 'span', { text: ' · ' }),
      externalLink(doc, LINKS.documentation, 'Documentation'),
    ]),
  ];
  if (!collapsible) return el(doc, 'div', { className: 'rd-guide' }, body);
  return el(doc, 'details', { className: 'rd-guide rd-details' }, [el(doc, 'summary', { text: 'Where RunDiff works and how to try it' }), ...body]);
}

/** Documentation, source, issues, and privacy links; no request for stars. */
export function renderFooter(doc) {
  return el(doc, 'footer', { className: 'rd-foot' }, [
    el(doc, 'span', { text: 'Not affiliated with GitHub.' }),
    externalLink(doc, LINKS.documentation, 'Docs'),
    externalLink(doc, LINKS.source, 'Source'),
    externalLink(doc, LINKS.issues, 'Report an issue'),
    externalLink(doc, LINKS.privacy, 'Privacy'),
  ]);
}
