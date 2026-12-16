/** Settings page: four preferences, the session baseline, and what the extension may access. */
import { normalizePreferences, readPreferences, writePreferences } from '../shared/preferences.js';
import { LINKS, runLabel } from '../shared/urls.js';
import { renderGuide } from '../shared/render.js';

const api = globalThis.browser ?? globalThis.chrome;
const form = document.getElementById('settings');
const saved = document.getElementById('saved');
const media = matchMedia('(prefers-color-scheme: dark)');
const applyTheme = () => document.getElementById('options').setAttribute('data-rd-theme', media.matches ? 'dark' : 'light');
applyTheme();
media.addEventListener('change', applyTheme);

document.getElementById('guide').append(renderGuide(document));
document.getElementById('privacy-link').href = LINKS.privacy;
document.getElementById('source-link').href = LINKS.source;
document.getElementById('issues-link').href = LINKS.issues;
document.getElementById('version').textContent = `Version ${api.runtime.getManifest().version}`;

function show(preferences) {
  form.elements.showButton.checked = preferences.showButton;
  form.elements.expandDetails.checked = preferences.expandDetails;
  form.elements.matrixCheck.checked = preferences.matrixCheck;
  for (const radio of form.querySelectorAll('input[name="defaultMode"]')) radio.checked = radio.value === preferences.defaultMode;
}

form.addEventListener('change', async () => {
  const value = normalizePreferences({
    showButton: form.elements.showButton.checked,
    expandDetails: form.elements.expandDetails.checked,
    matrixCheck: form.elements.matrixCheck.checked,
    defaultMode: form.querySelector('input[name="defaultMode"]:checked')?.value,
  });
  await writePreferences(api.storage.local, value);
  saved.textContent = 'Saved.';
});

const baselineText = document.getElementById('baseline-text');
const clearButton = document.getElementById('clear-baseline');
async function showBaseline() {
  const answer = await api.runtime.sendMessage({ type: 'baseline:get' }).catch(() => null);
  const baseline = answer?.ok ? answer.baseline : null;
  baselineText.textContent = baseline
    ? `${runLabel(baseline)}${baseline.workflowName ? ` · ${baseline.workflowName}` : ''}${baseline.branch ? ` on ${baseline.branch}` : ''}`
    : 'No baseline saved.';
  clearButton.disabled = !baseline;
}
clearButton.addEventListener('click', async () => {
  await api.runtime.sendMessage({ type: 'baseline:clear' }).catch(() => null);
  showBaseline();
});

show(await readPreferences(api.storage.local));
showBaseline();
