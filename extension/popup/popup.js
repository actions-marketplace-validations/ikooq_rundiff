/**
 * The toolbar popup. On a GitHub run page it offers the run's actions; on any
 * other page it explains the extension and accepts a public run URL. It reads
 * the tab's address only where the extension has host access (github.com);
 * elsewhere the browser does not give it one, and nothing else is asked for.
 */
import { createPanel } from '../shared/panel.js';
import { PORT_NAME } from '../shared/messages.js';
import { readPreferences } from '../shared/preferences.js';
import { el, externalLink, logo } from '../shared/render.js';
import { APP_URL, LINKS, classifyPage, runLabel } from '../shared/urls.js';

const api = globalThis.browser ?? globalThis.chrome;
const doc = document;
const root = doc.getElementById('popup');
const content = doc.getElementById('popup-content');
let panel = null;

const media = matchMedia('(prefers-color-scheme: dark)');
const applyTheme = () => root.setAttribute('data-rd-theme', media.matches ? 'dark' : 'light');
applyTheme();
media.addEventListener('change', applyTheme);
doc.getElementById('popup-logo').append(logo(doc, 24));
doc.getElementById('open-settings').addEventListener('click', () => { api.runtime.openOptionsPage(); window.close(); });

const transport = {
  connect: () => api.runtime.connect({ name: PORT_NAME }),
  request: message => api.runtime.sendMessage(message),
};
const copyText = text => navigator.clipboard.writeText(text).then(() => true, () => false);

function links() {
  return el(doc, 'nav', { className: 'popup-links', attrs: { 'aria-label': 'RunDiff links' } }, [
    externalLink(doc, APP_URL, 'Open RunDiff'),
    externalLink(doc, LINKS.documentation, 'Documentation'),
    externalLink(doc, LINKS.source, 'View source'),
    externalLink(doc, LINKS.issues, 'Report an issue'),
    externalLink(doc, LINKS.privacy, 'Privacy'),
  ]);
}

/** Ask the content script of the tab what it shows; null when it is not there. */
async function pageState(tabId) {
  try {
    const answer = await api.tabs.sendMessage(tabId, { type: 'page:state' });
    return answer?.ok ? answer : null;
  } catch {
    return null;
  }
}

async function openApp(url, hint) {
  hint.textContent = 'Checking that the repository is public…';
  hint.removeAttribute('data-tone');
  const answer = await transport.request({ type: 'app:open', url }).catch(() => null);
  if (answer?.ok) { window.close(); return; }
  hint.textContent = answer?.error?.message ?? 'Could not open RunDiff.';
  hint.setAttribute('data-tone', 'error');
}

/** Show the panel inside the popup, for a tab without the content script or a pasted URL. */
async function showPanel(page, mode) {
  const preferences = await readPreferences(api.storage.local);
  panel?.destroy();
  content.replaceChildren();
  const holder = el(doc, 'div', { className: 'popup-panel' });
  content.append(el(doc, 'div', { className: 'popup-run' }, [
    el(doc, 'span', { className: 'popup-run-repo', text: page.repository }),
    el(doc, 'span', { className: 'popup-run-meta', text: runLabel(page).split(' · ').slice(1).join(' · ') }),
  ]), holder);
  panel = createPanel({ doc, container: holder, page, transport, copyText, preferences, compact: true });
  panel.analyze(mode ?? preferences.defaultMode);
}

function runView(page, tabId, state) {
  const hint = el(doc, 'p', { className: 'popup-hint', attrs: { 'aria-live': 'polite' } });
  const inPage = mode => async () => {
    if (state) {
      const answer = await api.tabs.sendMessage(tabId, { type: 'panel:analyze', mode }).catch(() => null);
      if (answer?.ok) { window.close(); return; }
    }
    showPanel(page, mode);
  };
  const detail = page.page === 'job' ? `job ${page.jobId}` : page.attempt ? `attempt ${page.attempt}` : 'latest attempt';
  content.replaceChildren(
    el(doc, 'div', { className: 'popup-run' }, [
      el(doc, 'span', { className: 'popup-run-repo', text: page.repository }),
      el(doc, 'span', { className: 'popup-run-meta', text: `Run ${page.runId} · ${detail}` }),
    ]),
    el(doc, 'div', { className: 'popup-stack' }, [
      el(doc, 'button', { className: 'rd-button rd-button-primary', text: 'Analyze this run', attrs: { type: 'button' }, on: { click: inPage('history') } }),
      el(doc, 'div', { className: 'popup-row' }, [
        el(doc, 'button', { className: 'rd-button', text: 'Compare with previous', attrs: { type: 'button' }, on: { click: inPage('previous') } }),
        el(doc, 'button', { className: 'rd-button', text: 'Open in RunDiff', attrs: { type: 'button' }, on: { click: () => openApp(page.runUrl, hint) } }),
      ]),
    ]),
    hint,
    state ? null : el(doc, 'p', { className: 'popup-hint', text: 'The button on this page appears after the tab is reloaded. The analysis can run here meanwhile.' }),
    el(doc, 'p', { className: 'popup-hint', text: 'Public data is read from the GitHub API anonymously, only when you choose an action.' }),
    links(),
  );
}

function otherView(message) {
  const input = el(doc, 'input', { className: 'rd-input', attrs: { id: 'run-url', type: 'url', inputmode: 'url', autocomplete: 'off', spellcheck: 'false',
    placeholder: 'https://github.com/owner/repo/actions/runs/123', 'aria-describedby': 'run-url-hint' } });
  const hint = el(doc, 'p', { className: 'popup-hint', attrs: { id: 'run-url-hint', 'aria-live': 'polite' }, text: 'A run, attempt, or job link from a public repository.' });
  const parse = () => {
    const page = classifyPage(input.value.trim());
    if (page.kind === 'run') return page;
    hint.textContent = 'Enter a GitHub Actions run link, such as https://github.com/owner/repo/actions/runs/123.';
    hint.setAttribute('data-tone', 'error');
    input.setAttribute('aria-invalid', 'true');
    input.focus();
    return null;
  };
  const form = el(doc, 'form', { className: 'popup-form', attrs: { novalidate: true }, on: { submit: event => { event.preventDefault(); const page = parse(); if (page) showPanel(page); } } }, [
    el(doc, 'label', { text: 'Analyze a public run', attrs: { for: 'run-url' } }),
    input,
    hint,
    el(doc, 'div', { className: 'popup-row' }, [
      el(doc, 'button', { className: 'rd-button rd-button-primary', text: 'Analyze', attrs: { type: 'submit' } }),
      el(doc, 'button', { className: 'rd-button', text: 'Open in RunDiff', attrs: { type: 'button' }, on: { click: () => { const page = parse(); if (page) openApp(page.runUrl, hint); } } }),
    ]),
  ]);
  input.addEventListener('input', () => { input.removeAttribute('aria-invalid'); hint.removeAttribute('data-tone'); });
  content.replaceChildren(
    el(doc, 'p', { text: message }),
    form,
    el(doc, 'p', { className: 'popup-hint' }, [
      el(doc, 'span', { text: 'No run at hand? ' }),
      externalLink(doc, `${APP_URL}?demo=slowdown`, 'See an offline example', { label: 'See an offline example in the RunDiff web app' }),
      el(doc, 'span', { text: ' in the web app; it makes no API request.' }),
    ]),
    links(),
  );
}

async function start() {
  let tab = null;
  try { [tab] = await api.tabs.query({ active: true, currentWindow: true }); } catch { tab = null; }
  // Without host access the browser leaves `url` out; that is not an error.
  const page = classifyPage(tab?.url ?? '');
  if (page.kind === 'run') {
    runView(page, tab.id, await pageState(tab.id));
  } else if (page.kind === 'actions') {
    otherView(`Select a run in the list with the RunDiff toggle beside it to analyze it, or select two runs to compare them. You can also open a run of ${page.repository}, or paste a run link.`);
  } else if (page.kind === 'checks') {
    otherView(`On this pull request's Checks tab, select a GitHub Actions run with the RunDiff toggle beside its name to analyze it, or select two to compare them. Checks from other CI services are not GitHub Actions runs and get no toggle.`);
  } else if (page.kind === 'other') {
    otherView('RunDiff compares GitHub Actions runs on their run pages. Open a workflow run, or paste a link to one.');
  } else {
    otherView('RunDiff compares GitHub Actions runs, investigates failures, and shows timing changes on GitHub. It does not read this page.');
  }
}

start();
