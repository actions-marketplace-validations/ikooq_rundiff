/**
 * The RunDiff panel for one run: compare with earlier runs, the previous
 * success, or a saved baseline; copy Markdown or a share link; save, swap, or
 * clear a baseline. Used in the GitHub page (inside a shadow root) and in the
 * popup. It requests nothing until `analyze` is called by a user action.
 */
import { MODES, newRequestId, validateWorkerMessage } from './messages.js';
import { closeIcon, el, externalLink, logo, renderError, renderFooter, renderLoading, renderResult, safeLink } from './render.js';
import { runLabel } from './urls.js';

const MODE_LABELS = { history: 'Earlier runs', previous: 'Previous success', baseline: 'Saved baseline' };
let panelCount = 0;

/**
 * `transport` is `{ connect(), request(message) }`; `copyText(text)` resolves
 * true when the text reached the clipboard.
 */
export function createPanel({ doc, container, page, transport, copyText, preferences = {}, onClose = null, compact = false, pairWith = null, onBaseline = null }) {
  const uid = `rd-${++panelCount}`;
  // `pairWith` is a second run the person selected (on a run list): it adds the mode "Selected pair", with it as the baseline.
  const modes = pairWith ? ['pair', ...MODES] : MODES;
  const state = { mode: pairWith ? 'pair' : preferences.defaultMode === 'previous' ? 'previous' : 'history', status: 'idle', view: null, error: null,
    progress: null, requestId: null, baseline: null, notice: null, fallbackText: null, swap: false };
  let port = null;
  let destroyed = false;

  const title = el(doc, 'h2', { className: 'rd-title', attrs: { id: `${uid}-title` } }, [el(doc, 'span', { text: 'RunDiff' })]);
  const subtitle = el(doc, 'p', { className: 'rd-sub', text: runLabel(page) });
  const live = el(doc, 'p', { className: 'rd-sr-only', attrs: { 'aria-live': 'polite', role: 'status' } });
  const body = el(doc, 'div', { className: 'rd-body' });
  const root = el(doc, 'section', { className: `rd-panel${compact ? ' rd-compact' : ''}`, attrs: { 'aria-labelledby': `${uid}-title`, tabindex: '-1' } }, [
    el(doc, 'header', { className: 'rd-head' }, [
      logo(doc, 20),
      el(doc, 'div', { className: 'rd-head-text' }, [title, subtitle]),
      onClose ? el(doc, 'button', { className: 'rd-icon-button', attrs: { type: 'button', 'aria-label': 'Close RunDiff panel', title: 'Close (Esc)' }, on: { click: () => onClose() } }, [closeIcon(doc)]) : null,
    ]),
    body,
    live,
    renderFooter(doc),
  ]);
  container.append(root);

  const announce = message => { live.textContent = ''; live.textContent = message; };

  function disconnect() {
    if (!port) return;
    const old = port;
    port = null;
    try { old.disconnect(); } catch { /* Already gone. */ }
  }

  function ensurePort() {
    if (port) return port;
    port = transport.connect();
    const current = port;
    current.onMessage.addListener(message => {
      if (destroyed || port !== current) return;
      const checked = validateWorkerMessage(message);
      if (!checked.ok || message.requestId !== state.requestId) return;
      if (message.type === 'progress') { state.progress = message.text; render(); return; }
      state.requestId = null;
      if (message.type === 'result') {
        state.status = 'result';
        state.view = message.view;
        announce(`RunDiff result ready. ${message.view.headline?.text ?? ''}`);
      } else {
        state.status = 'error';
        state.error = message.error;
        announce(`RunDiff could not finish. ${message.error.title}.`);
      }
      render();
    });
    current.onDisconnect.addListener(() => {
      if (port !== current) return;
      port = null;
      // The worker stopped or the extension was updated while this request was open.
      if (state.requestId && !destroyed) {
        state.requestId = null;
        state.status = 'error';
        state.error = { kind: 'disconnected', retry: true, title: 'The analysis was interrupted', message: 'The extension restarted or was updated while loading. Retry to run it again.' };
        render();
      }
    });
    return current;
  }

  function analyze(mode = state.mode, { swap = false } = {}) {
    if (destroyed || !modes.includes(mode)) return;
    state.mode = mode;
    state.swap = mode === 'baseline' && swap;
    state.status = 'loading';
    state.progress = null;
    state.view = null;
    state.error = null;
    state.notice = null;
    state.fallbackText = null;
    state.requestId = newRequestId();
    render();
    announce('RunDiff is reading the run from GitHub.');
    try {
      ensurePort().postMessage({ type: 'start', requestId: state.requestId, url: page.runUrl, mode,
        ...(state.swap ? { swap: true } : {}), ...(mode === 'pair' ? { baselineUrl: pairWith.runUrl } : {}) });
    } catch {
      port = null;
      state.requestId = null;
      state.status = 'error';
      state.error = { kind: 'disconnected', retry: true, title: 'The extension is not available', message: 'Reload this page after updating or re-enabling the extension.' };
      render();
    }
  }

  function cancel() {
    if (!state.requestId) return;
    try { port?.postMessage({ type: 'cancel', requestId: state.requestId }); } catch { /* The port is gone; nothing is running. */ }
    state.requestId = null;
    state.status = state.view ? 'result' : 'idle';
    state.notice = 'Cancelled. Nothing more is requested from GitHub.';
    render();
  }

  async function request(message) {
    try { return await transport.request(message); } catch { return { ok: false, error: { title: 'The extension is not available', message: 'Reload this page.' } }; }
  }

  async function refreshBaseline() {
    const answer = await request({ type: 'baseline:get' });
    if (destroyed) return;
    state.baseline = answer?.ok ? answer.baseline : null;
    render();
  }

  /** The result's main run, when it is this page's run (not after Swap, where it is the saved run). */
  function pageRun() {
    return state.mode === 'baseline' && state.swap ? null : state.view?.run ?? null;
  }

  const modeLabel = mode => (mode === 'pair' ? `Run ${pairWith.label ?? pairWith.runId}` : MODE_LABELS[mode]);

  async function saveBaseline() {
    const answer = await request({ type: 'baseline:set', url: pageRun()?.url ?? page.runUrl });
    if (destroyed) return;
    if (answer?.ok) { state.baseline = answer.baseline; state.notice = 'Saved as the baseline for this browser session. Open another run and choose Saved baseline.'; onBaseline?.(); }
    else state.notice = answer?.error?.message ?? 'Could not save the baseline.';
    render();
    announce(state.notice);
  }

  async function clearBaseline() {
    const answer = await request({ type: 'baseline:clear' });
    if (destroyed) return;
    if (answer?.ok) { state.baseline = null; state.notice = 'Baseline cleared.'; onBaseline?.(); }
    if (state.mode === 'baseline' && state.status !== 'loading') { state.mode = 'history'; }
    render();
    announce(state.notice ?? '');
  }

  async function copy(textValue, label) {
    if (!textValue) return;
    let copied = false;
    try { copied = await copyText(textValue); } catch { copied = false; }
    if (destroyed) return;
    state.notice = copied ? `${label} copied.` : `Copying was blocked. Select the text below and copy it.`;
    state.fallbackText = copied ? null : textValue;
    render();
    announce(state.notice);
  }

  function modeSwitch() {
    const busy = state.status === 'loading';
    return el(doc, 'div', { className: 'rd-modes', attrs: { role: 'group', 'aria-label': 'Compare this run with' } }, [
      el(doc, 'span', { className: 'rd-modes-label', text: 'Compare with', attrs: { 'aria-hidden': 'true' } }),
      ...modes.map(mode => {
        const unavailable = mode === 'baseline' && !state.baseline;
        return el(doc, 'button', {
          className: `rd-mode${state.mode === mode ? ' is-active' : ''}`, text: modeLabel(mode),
          attrs: { type: 'button', 'aria-pressed': String(state.mode === mode), disabled: busy || unavailable,
            title: unavailable ? 'Save a baseline on another run first' : null },
          on: { click: () => analyze(mode) },
        });
      }),
    ]);
  }

  function baselineBar() {
    const saved = state.baseline;
    const run = pageRun();
    const isThis = Boolean(saved) && String(saved.runId) === String(page.runId) && saved.repository.toLowerCase() === page.repository.toLowerCase();
    if (!saved) {
      return state.status === 'result' ? el(doc, 'div', { className: 'rd-baseline' }, [
        el(doc, 'span', { className: 'rd-baseline-text', text: 'No baseline saved. Save this run, then compare other runs with it.' }),
        el(doc, 'button', { className: 'rd-button rd-button-small', text: 'Set as baseline', attrs: { type: 'button' }, on: { click: saveBaseline } }),
      ]) : null;
    }
    const notes = [];
    if (run && !isThis) {
      if (saved.repository.toLowerCase() !== run.repository.toLowerCase()) notes.push('Different repository.');
      if (saved.workflowName && run.workflowName && saved.workflowName !== run.workflowName) notes.push('Different workflow.');
      if (saved.branch && run.branch && saved.branch !== run.branch) notes.push('Different branch.');
    }
    const label = `${runLabel(saved)}${saved.workflowName ? ` · ${saved.workflowName}` : ''}${saved.branch ? ` on ${saved.branch}` : ''}`;
    return el(doc, 'div', { className: 'rd-baseline is-saved' }, [
      el(doc, 'span', { className: 'rd-baseline-text' }, [
        el(doc, 'span', { className: 'rd-baseline-key', text: isThis ? 'This run is the baseline' : 'Baseline' }),
        externalLink(doc, saved.url, label, { label: `Baseline ${label} on GitHub` }),
        notes.length ? el(doc, 'span', { className: 'rd-baseline-warning', text: ` ${notes.join(' ')}` }) : null,
      ]),
      el(doc, 'span', { className: 'rd-baseline-actions' }, [
        !isThis && state.status !== 'loading' ? el(doc, 'button', { className: 'rd-button rd-button-small', text: state.mode === 'baseline' && state.swap ? 'Compare (baseline first)' : 'Swap', attrs: { type: 'button', title: 'Swap baseline and candidate' }, on: { click: () => analyze('baseline', { swap: !(state.mode === 'baseline' && state.swap) }) } }) : null,
        !isThis && state.status === 'result' && state.mode !== 'baseline' ? el(doc, 'button', { className: 'rd-button rd-button-small', text: 'Compare', attrs: { type: 'button' }, on: { click: () => analyze('baseline') } }) : null,
        el(doc, 'button', { className: 'rd-button rd-button-small', text: 'Clear', attrs: { type: 'button', 'aria-label': 'Clear the saved baseline' }, on: { click: clearBaseline } }),
        isThis ? null : el(doc, 'button', { className: 'rd-button rd-button-small', text: 'Replace', attrs: { type: 'button', 'aria-label': 'Save this run as the baseline instead', disabled: state.status !== 'result' }, on: { click: saveBaseline } }),
      ]),
    ]);
  }

  function actions(view) {
    const app = safeLink(view.links?.app);
    return el(doc, 'div', { className: 'rd-actions' }, [
      app ? el(doc, 'a', { className: 'rd-button rd-button-primary', text: 'Open full investigation',
        attrs: { href: app, target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Open full investigation in the RunDiff web app (opens in a new tab)' } }) : null,
      view.markdown ? el(doc, 'button', { className: 'rd-button', text: 'Copy Markdown', attrs: { type: 'button' }, on: { click: () => copy(view.markdown, 'Markdown summary') } }) : null,
      app ? el(doc, 'button', { className: 'rd-button', text: 'Copy share link', attrs: { type: 'button' }, on: { click: () => copy(app, 'Share link') } }) : null,
    ]);
  }

  function render() {
    if (destroyed) return;
    const children = [modeSwitch()];
    if (state.status === 'idle') {
      children.push(el(doc, 'div', { className: 'rd-idle' }, [
        el(doc, 'p', { text: 'Compare this run with earlier successful runs of the same workflow and branch. Public data is read from the GitHub API anonymously, only when you ask.' }),
        el(doc, 'button', { className: 'rd-button rd-button-primary', text: 'Analyze this run', attrs: { type: 'button' }, on: { click: () => analyze() } }),
      ]));
    } else if (state.status === 'loading') {
      children.push(renderLoading(doc, state.progress, cancel));
    } else if (state.status === 'error') {
      children.push(renderError(doc, state.error, { onRetry: () => analyze(state.mode, { swap: state.swap }) }));
    } else if (state.view) {
      children.push(renderResult(doc, state.view, { expandDetails: Boolean(preferences.expandDetails) }), actions(state.view));
    }
    if (state.notice) children.push(el(doc, 'p', { className: 'rd-notice', text: state.notice }));
    if (state.fallbackText) {
      const area = el(doc, 'textarea', { className: 'rd-copy-fallback', attrs: { readonly: true, rows: 6, 'aria-label': 'Text to copy' } });
      area.value = state.fallbackText;
      children.push(area);
    }
    const bar = baselineBar();
    if (bar) children.push(bar);
    const shown = pageRun();
    if (shown) subtitle.textContent = `${runLabel(shown)} · ${shown.workflowName}${shown.branch ? ` · ${shown.branch}` : ''}`;
    body.replaceChildren(...children);
  }

  render();
  refreshBaseline();

  return {
    root,
    analyze,
    cancel,
    focus() { root.focus({ preventScroll: false }); },
    get busy() { return Boolean(state.requestId); },
    refreshBaseline,
    destroy() {
      if (destroyed) return;
      if (state.requestId) { try { port?.postMessage({ type: 'cancel', requestId: state.requestId }); } catch { /* Gone. */ } }
      destroyed = true;
      state.requestId = null;
      disconnect();
      root.remove();
    },
  };
}
