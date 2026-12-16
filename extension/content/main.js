/**
 * Content script for github.com. On a run or job page it adds one
 * "Analyze with RunDiff" button to the header and, when asked, the RunDiff
 * panel above the run summary. Everywhere else it only listens for GitHub's
 * page changes. It never reads cookies, tokens, or page data, never requests
 * anything itself, and leaves GitHub's own controls untouched.
 */
import { PANEL_CSS } from 'rundiff:styles';
import { PORT_NAME, validateTabCommand } from '../shared/messages.js';
import { createPanel } from '../shared/panel.js';
import { DEFAULT_PREFERENCES, PREFERENCES_KEY, normalizePreferences, readPreferences } from '../shared/preferences.js';
import { el, logo } from '../shared/render.js';
import { classifyPage } from '../shared/urls.js';
import { HOST_ATTRIBUTE, detectTheme, findButtonSlot, findObservedRoot, findPanelSlot } from './github.js';
import { watchNavigation, watchSubtree } from './navigation.js';

const api = globalThis.browser ?? globalThis.chrome;
const win = globalThis.window;
const doc = win.document;
/** Counters for performance checks; visible only in the extension's isolated world. */
const stats = { syncs: 0, mutationBatches: 0, buttonsInserted: 0, panelsOpened: 0, teardowns: 0 };
globalThis.__rundiffStats = stats;

let preferences = { ...DEFAULT_PREFERENCES };
let current = null; // { key, page, button, panelHost, panel, observer }
let sheet = null;

function styleShadow(shadow) {
  try {
    sheet ??= new win.CSSStyleSheet();
    if (!sheet.cssRules.length) sheet.replaceSync(PANEL_CSS);
    shadow.adoptedStyleSheets = [sheet];
  } catch {
    // Some browsers refuse constructed sheets from content scripts.
    shadow.append(el(doc, 'style', { text: PANEL_CSS }));
  }
}

function makeHost(tag, role) {
  const host = doc.createElement(tag);
  host.setAttribute(HOST_ATTRIBUTE, role);
  const shadow = host.attachShadow({ mode: 'closed' });
  styleShadow(shadow);
  const inner = el(doc, 'div', { className: 'rd-root' });
  shadow.append(inner);
  return { host, shadow, inner };
}

function applyTheme() {
  if (!current) return;
  const theme = detectTheme(doc, win);
  for (const part of [current.button, current.panelHost]) part?.inner.setAttribute('data-rd-theme', theme);
}

function copyText(text) {
  return win.navigator.clipboard.writeText(text).then(() => true, () => false);
}

const transport = {
  connect: () => api.runtime.connect({ name: PORT_NAME }),
  request: message => api.runtime.sendMessage(message),
};

function updateButton() {
  const button = current?.button?.control;
  if (!button) return;
  const open = Boolean(current.panel);
  button.setAttribute('aria-expanded', String(open));
  button.title = open ? 'Close the RunDiff panel' : 'Compare this run with earlier runs in RunDiff';
}

function closePanel({ restoreFocus = false } = {}) {
  if (!current?.panel) return;
  current.panel.destroy();
  current.panel = null;
  current.panelHost?.host.remove();
  current.panelHost = null;
  updateButton();
  if (restoreFocus) current.button?.control.focus();
}

function placePanel() {
  const part = current.panelHost;
  const slot = findPanelSlot(doc);
  if (slot) {
    part.host.classList.remove('rundiff-floating');
    part.inner.classList.remove('rd-floating');
    if (part.host.parentElement !== slot.parent) slot.parent.insertBefore(part.host, slot.before);
  } else if (!part.host.isConnected) {
    // No known place in the page: a panel fixed to the side, which can be closed.
    part.inner.classList.add('rd-floating');
    doc.body.append(part.host);
  }
}

function openPanel(mode = null) {
  if (!current) return null;
  if (!current.panel) {
    current.panelHost = makeHost('div', 'panel');
    current.panelHost.host.style.display = 'block';
    current.panelHost.host.style.margin = '0 0 16px';
    placePanel();
    current.panel = createPanel({ doc, container: current.panelHost.inner, page: current.page, transport, copyText, preferences,
      onClose: () => closePanel({ restoreFocus: true }) });
    current.panelHost.shadow.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (event.composedPath()[0]?.tagName === 'TEXTAREA') return;
      event.stopPropagation();
      closePanel({ restoreFocus: true });
    });
    stats.panelsOpened++;
    applyTheme();
    updateButton();
  }
  current.panel.analyze(mode ?? preferences.defaultMode);
  current.panel.focus();
  return current.panel;
}

function makeButton() {
  const part = makeHost('span', 'button');
  part.host.style.display = 'inline-flex';
  part.host.style.marginRight = '8px';
  part.host.style.alignSelf = 'flex-start';
  part.host.style.flex = 'none';
  part.control = el(doc, 'button', {
    className: 'rd-launch', attrs: { type: 'button', 'aria-expanded': 'false', 'aria-label': 'Analyze with RunDiff' },
    on: { click: () => { if (orphaned()) return; if (current?.panel) closePanel(); else openPanel(); } },
  }, [logo(doc, 16), el(doc, 'span', { className: 'rd-launch-text', text: 'Analyze with RunDiff' })]);
  part.inner.append(part.control);
  return part;
}

function ensureButton() {
  if (!preferences.showButton) {
    current.button?.host.remove();
    current.button = null;
    return;
  }
  const slot = findButtonSlot(doc);
  if (!slot) return;
  current.button ??= makeButton();
  if (current.button.host.parentElement !== slot.parent || current.button.host.nextElementSibling !== slot.before) {
    slot.parent.insertBefore(current.button.host, slot.before);
    stats.buttonsInserted++;
  }
  updateButton();
}

function teardown() {
  if (!current) return;
  stats.teardowns++;
  closePanel();
  current.button?.host.remove();
  current.observer?.stop();
  current = null;
}

let navigation = null;

/**
 * After the extension is reloaded, updated, or removed, this copy of the
 * script loses its connection (`runtime.id` is gone). It then removes what it
 * added and stops listening, so it never competes with a newer copy.
 */
function orphaned() {
  try { if (api.runtime?.id) return false; } catch { /* Context invalidated. */ }
  teardown();
  navigation?.stop();
  navigation = null;
  return true;
}

/** Bring the page and the extension's elements into agreement. */
function sync() {
  if (orphaned()) return;
  stats.syncs++;
  const page = classifyPage(win.location.href);
  const key = page.kind === 'run' ? page.runUrl : null;
  if (current && current.key !== key) teardown();
  if (key) {
    current ??= { key, page, button: null, panelHost: null, panel: null, observer: null };
    ensureButton();
    if (current.panel && current.panelHost && !current.panelHost.host.isConnected) placePanel();
    const root = findObservedRoot(doc);
    if (current.observer?.target !== root) {
      current.observer?.stop();
      current.observer = watchSubtree({ win, target: root, onChange: sync, stats });
    }
  }
  // Stray copies on any page, for example from a snapshot GitHub's Turbo cache restored.
  for (const node of doc.querySelectorAll(`[${HOST_ATTRIBUTE}]`)) {
    if (node !== current?.button?.host && node !== current?.panelHost?.host) node.remove();
  }
  if (current) applyTheme();
}

api.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Only the extension's own worker or popup, never another extension or a page.
  if (sender?.id !== api.runtime.id || sender.tab) return false;
  const checked = validateTabCommand(message);
  if (!checked.ok) return false;
  const command = checked.value;
  const page = classifyPage(win.location.href);
  if (command.type === 'page:state') {
    sendResponse({ ok: true, page: page.kind === 'run' ? page : null, open: Boolean(current?.panel), button: Boolean(current?.button?.host.isConnected) });
  } else if (command.type === 'panel:close') {
    closePanel();
    sendResponse({ ok: true });
  } else if (command.type === 'panel:analyze') {
    sync();
    sendResponse({ ok: Boolean(current && openPanel(command.mode)) });
  }
  return false;
});

api.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes[PREFERENCES_KEY]) return;
  preferences = normalizePreferences(changes[PREFERENCES_KEY].newValue);
  if (current) ensureButton();
});

win.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => { if (!orphaned()) applyTheme(); });
navigation = watchNavigation({ win, doc, onChange: sync });
readPreferences(api.storage.local).then(value => { preferences = value; sync(); });
sync();
