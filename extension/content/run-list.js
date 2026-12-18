/**
 * Run lists: /OWNER/REPO/actions, its workflow pages, and the Checks tab of a
 * pull request (one entry per GitHub Actions run; checks from other CI
 * services have no Actions run link and are left alone). Each run gets one
 * small toggle, "Select for RunDiff". Nothing else appears until a run is
 * selected; then one compact bar, floating at the bottom of the window so the
 * list never moves under the pointer, offers the actions for the
 * selection: one run (Analyze, Previous success, Set as baseline, Compare with
 * the saved baseline) or two runs (Compare). Nothing is requested from GitHub
 * until an action is chosen, and no run is analyzed in the background.
 *
 * Only the `find…` functions know GitHub's markup. A row that does not match
 * is skipped; when the list itself is not found, nothing is added. Run IDs come
 * only from the href of GitHub's own run link in that row, never from text.
 */
import { el, logo } from '../shared/render.js';
import { classifyPage } from '../shared/urls.js';

export const MAX_SELECTED = 2;
/** GitHub shows 25 runs a page; more rows than this are not decorated. */
export const MAX_ROWS = 100;
const LIST = 'ul[data-listview-component="items-list"]';
const RUN_NUMBER = /^#(\d{1,9}):?$/;

/**
 * The run rows of the list: `{ row, page, number, workflow, title, slot }`, where `slot`
 * is the row's trailing action area (GitHub's "More actions" button), so the
 * toggle sits beside GitHub's own control without moving it.
 */
export function findRunRows(doc, { isOwn = () => false } = {}) {
  const rows = [];
  for (const row of doc.querySelectorAll(`${LIST} > li`)) {
    if (rows.length >= MAX_ROWS) break;
    const title = row.querySelector('[data-listview-item-title-container]');
    const link = title?.querySelector('a[href]');
    const page = link ? classifyPage(link.href) : null;
    if (page?.kind !== 'run' || page.page !== 'summary') continue;
    const actions = row.lastElementChild;
    if (!actions || actions === title || actions.contains(link)) continue;
    const before = [...actions.children].find(child => !isOwn(child)) ?? null;
    if (!before?.matches('button, [role="button"]') && !before?.querySelector('button')) continue;
    let number = null;
    for (const span of row.querySelectorAll('span:not([class*="sr-only"])')) {
      const match = RUN_NUMBER.exec(span.textContent.trim());
      if (match) { number = `#${match[1]}`; break; }
    }
    // The workflow's name, shown in bold in the row's details; run numbers are per workflow.
    const workflow = row.querySelector('strong')?.textContent.trim().replace(/\s+/g, ' ').slice(0, 60) || null;
    rows.push({ row, page, number, workflow, title: link.textContent.trim().replace(/\s+/g, ' ').slice(0, 120), slot: { parent: actions, before } });
  }
  return rows;
}

/** Above the list: before the list's own container. The panel goes here. */
export function findListSlot(doc) {
  const container = doc.querySelector(LIST)?.parentElement;
  return container?.parentElement ? { parent: container.parentElement, before: container } : null;
}


const CHECK_SUITES = 'aside[aria-label="Check suites"]';
const clean = (value, max) => String(value ?? '').trim().replace(/\s+/g, ' ').slice(0, max) || null;

/**
 * The Actions runs on a pull request's Checks tab: one per check suite whose
 * title links to a run of this repository. The toggle goes at the end of the
 * suite's title row; its clicks never open or close the suite.
 */
export function findCheckSuites(doc, { isOwn = () => false, repository = '' } = {}) {
  const rows = [];
  for (const summary of doc.querySelectorAll(`${CHECK_SUITES} details > summary`)) {
    if (rows.length >= MAX_ROWS) break;
    const titleRow = summary.firstElementChild;
    const link = [...(titleRow?.querySelectorAll('a[href]') ?? [])].find(a => !isOwn(a));
    const page = link ? classifyPage(link.href) : null;
    if (page?.kind !== 'run' || page.page !== 'summary' || page.repository.toLowerCase() !== repository.toLowerCase()) continue;
    const parts = [...link.children].map(child => clean(child.textContent, 60));
    rows.push({ row: summary, page, number: null, workflow: parts[0] ?? clean(link.textContent, 60), detail: parts[1] ?? null,
      title: clean(link.textContent, 120), slot: { parent: titleRow, before: null } });
  }
  return rows;
}

/** Above the Checks tab's two columns, full width. */
export function findChecksSlot(doc) {
  const grid = doc.querySelector(CHECK_SUITES)?.parentElement;
  return grid?.parentElement ? { parent: grid.parentElement, before: grid } : null;
}

/** Where each kind of list is: its rows, the panel's place, and the element the bar follows in keyboard order. */
export const SOURCES = Object.freeze({
  actions: { findRows: findRunRows, panelSlot: findListSlot, barAfter: doc => doc.querySelector(LIST)?.parentElement ?? null },
  checks: { findRows: findCheckSuites, panelSlot: findChecksSlot, barAfter: doc => doc.querySelector(CHECK_SUITES)?.parentElement ?? null },
});

/** "CI #136": run numbers count per workflow, so the name keeps them apart. Without one, "CI (on: push)". */
const nameOf = item => (item.number ? `${item.workflow ? `${item.workflow} ` : ''}${item.number}`
  : item.workflow ? `${item.workflow}${item.detail ? ` (${item.detail})` : ''}` : `run ${item.page.runId}`);
const byRunId = (a, b) => (BigInt(a.page.runId) < BigInt(b.page.runId) ? -1 : 1);

/**
 * `hooks`: `makeHost(tag, role)`, `request(message)` to the worker,
 * `analyze({ page, mode, pairWith })`, `onSelection()` after any change,
 * `preferences()`, and `orphaned()`.
 */
export function createRunList({ doc, hooks, kind = 'actions', repository = '' }) {
  const source = SOURCES[kind];
  /** runUrl → { page, number, title }, oldest selection first. */
  const selected = new Map();
  /** runUrl → toggle part, for rows GitHub currently shows. */
  const toggles = new Map();
  let bar = null;
  /** Room at the end of the page while the bar floats, so nothing (pagination, the footer) stays hidden under it. */
  let spacer = null;
  let baseline = null;
  let notice = null;
  let swapped = false;
  let destroyed = false;

  const isOwn = node => node?.hasAttribute?.('data-rundiff');

  function makeToggle(item) {
    const part = hooks.makeHost('span', 'select');
    part.host.style.display = 'inline-flex';
    part.host.style.alignItems = 'center';
    part.host.style.marginRight = '4px';
    part.control = el(doc, 'button', {
      className: 'rd-select', attrs: { type: 'button', 'aria-pressed': 'false' },
      // Inside a check suite's <summary>, a click would also open or close the suite: only the toggle acts.
      on: { click: event => { event.preventDefault(); event.stopPropagation(); if (!hooks.orphaned()) toggle(part.item); } },
    }, [logo(doc, 16), el(doc, 'span', { className: 'rd-select-check', attrs: { 'aria-hidden': 'true' } })]);
    part.inner.append(part.control);
    part.item = item;
    return part;
  }

  function updateToggle(part) {
    const on = selected.has(part.item.page.runUrl);
    const label = `${on ? 'Selected' : 'Select'} ${nameOf(part.item)} for RunDiff`;
    part.control.setAttribute('aria-pressed', String(on));
    part.control.setAttribute('aria-label', `${label}${part.item.title ? `: ${part.item.title}` : ''}`);
    part.control.title = on ? `Selected for RunDiff. Click to unselect.` : `Select for RunDiff (pick one run, or two to compare)`;
  }

  function toggle(item) {
    const url = item.page.runUrl;
    notice = null;
    if (selected.has(url)) selected.delete(url);
    else {
      selected.set(url, { page: item.page, number: item.number, workflow: item.workflow, detail: item.detail ?? null, title: item.title });
      // A third selection replaces the oldest, so two runs are always the last two chosen.
      while (selected.size > MAX_SELECTED) selected.delete(selected.keys().next().value);
    }
    swapped = false;
    for (const part of toggles.values()) updateToggle(part);
    if (selected.size === 1 && !baseline) refreshBaseline();
    renderBar();
    hooks.onSelection();
  }

  async function refreshBaseline() {
    const answer = await hooks.request({ type: 'baseline:get' }).catch(() => null);
    if (destroyed) return;
    baseline = answer?.ok ? answer.baseline : null;
    renderBar();
  }

  async function setBaseline(item) {
    const answer = await hooks.request({ type: 'baseline:set', url: item.page.runUrl }).catch(() => null);
    if (destroyed) return;
    if (answer?.ok) { baseline = answer.baseline; notice = `Saved ${nameOf(item)} as the baseline for this browser session.`; }
    else notice = answer?.error?.message ?? 'Could not save the baseline.';
    renderBar();
    hooks.onBaseline?.();
  }

  /** [baseline, candidate] of two selected runs: the older run first, unless swapped. */
  function pair() {
    const [a, b] = [...selected.values()].sort(byRunId);
    return swapped ? [b, a] : [a, b];
  }

  function button(text, onClick, { primary = false, label = null } = {}) {
    return el(doc, 'button', { className: `rd-button rd-button-small${primary ? ' rd-button-primary' : ''}`, text,
      attrs: { type: 'button', 'aria-label': label }, on: { click: () => { if (!hooks.orphaned()) onClick(); } } });
  }

  function clear() {
    selected.clear();
    notice = null;
    for (const part of toggles.values()) updateToggle(part);
    renderBar();
    hooks.onSelection();
  }

  function barContent() {
    const items = [...selected.values()];
    if (items.length === 2) {
      const [base, candidate] = pair();
      return [
        el(doc, 'span', { className: 'rd-listbar-text' }, [
          el(doc, 'strong', { text: `${nameOf(candidate)} vs ${nameOf(base)}` }),
          el(doc, 'span', { className: 'rd-listbar-muted', text: ` · baseline ${nameOf(base)}` }),
        ]),
        el(doc, 'span', { className: 'rd-listbar-actions' }, [
          button('Compare', () => hooks.analyze({ page: candidate.page, mode: 'pair', pairWith: { ...base.page, label: nameOf(base) } }), { primary: true,
            label: `Compare ${nameOf(candidate)} with ${nameOf(base)}` }),
          button('Swap', () => { swapped = !swapped; renderBar(); }, { label: 'Swap baseline and candidate' }),
        ]),
      ];
    }
    const [item] = items;
    const name = nameOf(item);
    const isBaseline = Boolean(baseline) && String(baseline.runId) === String(item.page.runId) &&
      baseline.repository.toLowerCase() === item.page.repository.toLowerCase();
    return [
      el(doc, 'span', { className: 'rd-listbar-text' }, [
        el(doc, 'strong', { text: name }),
        el(doc, 'span', { className: 'rd-listbar-muted', text: isBaseline ? ' · the saved baseline' : ' · select one more run to compare two' }),
      ]),
      el(doc, 'span', { className: 'rd-listbar-actions' }, [
        button('Analyze', () => hooks.analyze({ page: item.page, mode: hooks.preferences().defaultMode }), { primary: true, label: `Analyze ${name} against earlier runs` }),
        button('Previous success', () => hooks.analyze({ page: item.page, mode: 'previous' }), { label: `Compare ${name} with the previous success` }),
        baseline && !isBaseline ? button('Saved baseline', () => hooks.analyze({ page: item.page, mode: 'baseline' }), { label: `Compare ${name} with the saved baseline` }) : null,
        isBaseline ? null : button('Set as baseline', () => setBaseline(item), { label: `Save ${name} as the baseline` }),
      ]),
    ];
  }

  function renderBar() {
    if (destroyed) return;
    if (!selected.size) {
      bar?.host.remove();
      bar = null;
      spacer?.remove();
      spacer = null;
      return;
    }
    if (!spacer) {
      spacer = doc.createElement('div');
      spacer.setAttribute('data-rundiff', 'spacer');
      spacer.setAttribute('aria-hidden', 'true');
      spacer.style.height = '88px';
    }
    if (spacer.parentElement !== doc.body || spacer.nextElementSibling) doc.body.append(spacer);
    if (!bar) {
      bar = hooks.makeHost('div', 'listbar');
      bar.host.style.display = 'block';
      bar.host.style.position = 'fixed';
      bar.host.style.left = '50%';
      bar.host.style.bottom = '16px';
      bar.host.style.transform = 'translateX(-50%)';
      bar.host.style.zIndex = '100';
      bar.host.style.width = 'max-content';
      bar.host.style.maxWidth = 'calc(100vw - 32px)';
      bar.content = el(doc, 'div', { className: 'rd-listbar-row' });
      bar.live = el(doc, 'p', { className: 'rd-sr-only', attrs: { role: 'status', 'aria-live': 'polite' } });
      bar.notice = el(doc, 'p', { className: 'rd-listbar-notice' });
      bar.inner.append(el(doc, 'section', { className: 'rd-listbar', attrs: { 'aria-label': 'RunDiff selection' } }, [
        logo(doc, 16), bar.content,
        el(doc, 'button', { className: 'rd-icon-button rd-listbar-clear', text: '×', attrs: { type: 'button', 'aria-label': 'Clear the RunDiff selection', title: 'Clear selection' }, on: { click: clear } }),
      ]), bar.notice, bar.live);
    }
    // Rebuild the buttons only when what they offer changed: replacing a button under a press would swallow the click.
    const signature = JSON.stringify([[...selected.keys()], swapped, baseline?.url ?? null]);
    if (bar.signature !== signature) {
      bar.signature = signature;
      bar.content.replaceChildren(...barContent());
    }
    bar.notice.textContent = notice ?? '';
    bar.notice.hidden = !notice;
    const names = [...selected.values()].map(nameOf);
    const said = notice ?? (names.length === 2 ? `${names.join(' and ')} selected. Compare is in the RunDiff bar after the list.` : `${names[0]} selected for RunDiff. Its actions are in the RunDiff bar after the list.`);
    if (bar.live.textContent !== said) bar.live.textContent = said;
    placeBar();
  }

  function placeBar() {
    if (!bar) return;
    const container = source.barAfter(doc);
    if (!container?.parentElement) { bar.host.remove(); return; }
    if (bar.host.previousElementSibling !== container) container.parentElement.insertBefore(bar.host, container.nextSibling);
  }

  /** Bring the toggles and the bar into agreement with the rows GitHub shows. */
  function sync() {
    if (destroyed) return;
    const seen = new Set();
    for (const item of source.findRows(doc, { isOwn, repository })) {
      const url = item.page.runUrl;
      if (seen.has(url)) continue;
      seen.add(url);
      let part = toggles.get(url);
      if (!part) { part = makeToggle(item); toggles.set(url, part); }
      part.item = item;
      if (part.host.parentElement !== item.slot.parent || part.host.nextElementSibling !== item.slot.before) {
        item.slot.parent.insertBefore(part.host, item.slot.before);
      }
      updateToggle(part);
    }
    // Rows that are gone (another page of the list, a filter, or GitHub re-rendered them).
    for (const [url, part] of toggles) {
      if (!seen.has(url) || !part.host.isConnected) { part.host.remove(); toggles.delete(url); }
    }
    placeBar();
    if (spacer && (spacer.parentElement !== doc.body || spacer.nextElementSibling)) doc.body.append(spacer);
  }

  return {
    sync,
    clear,
    panelSlot: () => source.panelSlot(doc),
    refreshBaseline,
    get size() { return selected.size; },
    hosts() { return [...[...toggles.values()].map(part => part.host), bar?.host, spacer].filter(Boolean); },
    parts() { return [...toggles.values(), bar].filter(Boolean); },
    destroy() {
      destroyed = true;
      for (const part of toggles.values()) part.host.remove();
      toggles.clear();
      bar?.host.remove();
      bar = null;
      spacer?.remove();
      spacer = null;
      selected.clear();
    },
  };
}
