/**
 * The extension's only network client. It answers a fixed list of operations
 * from its own pages and from its content script on github.com, reads public
 * data from api.github.com anonymously, and keeps nothing but a session
 * baseline and settings. It sets no timers and makes no request on its own.
 */
import { PORT_NAME, validatePortMessage, validateRequest } from '../shared/messages.js';
import { appHistoryUrl, appPairUrl, classifyPage } from '../shared/urls.js';
import { createAnalysisCache, createMatrixFiles, describeError, describeProgress, isPublicRepository, runAnalysis } from './analysis.js';
import { readPreferences } from '../shared/preferences.js';
import { clearBaseline, readBaseline, saveBaseline } from './baseline.js';
import { installMenus, handleMenuClick } from './menus.js';
import { senderKind as kindOf } from './senders.js';

const api = globalThis.browser ?? globalThis.chrome;
const cache = createAnalysisCache();
/** Workflow files for the optional matrix check; read only while that setting is on. */
const matrixFiles = createMatrixFiles();
/** Repositories this worker saw answer anonymously; lost when the worker stops. */
const publicRepositories = new Set();
const MAX_KNOWN = 50;
/** Workflow, branch, and pinned attempt of runs analyzed recently, to label a saved baseline. */
const recentRuns = new Map();
const jobs = new Map();
const senderKind = sender => kindOf(sender, api.runtime);

function remember(set, value) {
  set.delete(value);
  set.add(value);
  if (set.size > MAX_KNOWN) set.delete(set.values().next().value);
}

function rememberRun(requestUrl, view) {
  const run = view?.run;
  if (!run?.url) return;
  remember(publicRepositories, run.repository.toLowerCase());
  const info = { url: run.url, repository: run.repository, runId: run.runId, attempt: run.attempt, workflowName: run.workflowName, branch: run.branch };
  for (const key of [requestUrl, run.url]) {
    recentRuns.delete(key);
    recentRuns.set(key, info);
  }
  while (recentRuns.size > MAX_KNOWN) recentRuns.delete(recentRuns.keys().next().value);
}

/** One analysis shared by every port that asks for the same thing; aborted when nobody waits. */
function startJob(key, task) {
  let job = jobs.get(key);
  if (job) return job;
  const controller = new AbortController();
  job = { controller, listeners: new Set(), progress: null };
  job.promise = task({
    signal: controller.signal,
    onProgress: progress => {
      job.progress = describeProgress(progress);
      for (const listener of job.listeners) listener(job.progress);
    },
  }).finally(() => { if (jobs.get(key) === job) jobs.delete(key); });
  // Every waiting port handles the outcome; an aborted job may have none left.
  job.promise.catch(() => {});
  jobs.set(key, job);
  return job;
}

function leaveJob(key, job, listener) {
  job.listeners.delete(listener);
  if (!job.listeners.size && jobs.get(key) === job) {
    jobs.delete(key);
    job.controller.abort();
  }
}

function onConnect(port) {
  if (port.name !== PORT_NAME || !senderKind(port.sender)) {
    port.disconnect();
    return;
  }
  // One active request per port: a new one replaces the previous. `latest` numbers the start messages,
  // so a start that waited for storage (settings, the saved baseline) gives way to any message that arrived meanwhile.
  let active = null;
  let latest = 0;
  let waiting = null;
  let connected = true;
  const post = message => { if (connected) { try { port.postMessage(message); } catch { connected = false; } } };
  const stop = () => {
    if (!active) return;
    leaveJob(active.key, active.job, active.listener);
    active = null;
  };
  port.onDisconnect.addListener(() => { connected = false; stop(); });
  port.onMessage.addListener(async raw => {
    const checked = validatePortMessage(raw);
    if (!checked.ok) {
      post({ type: 'error', requestId: typeof raw?.requestId === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(raw.requestId) ? raw.requestId : '00000000',
        error: { kind: 'invalid-message', title: 'Request refused', message: checked.error, retry: false } });
      return;
    }
    const message = checked.value;
    if (message.type === 'cancel') {
      if (active?.requestId === message.requestId) stop();
      if (waiting === message.requestId) { waiting = null; latest++; }
      return;
    }
    const sequence = ++latest;
    stop();
    const { requestId, url, mode, swap, baselineUrl = null } = message;
    waiting = requestId;
    const [baseline, preferences] = await Promise.all([
      mode === 'baseline' ? readBaseline(api.storage.session) : null,
      readPreferences(api.storage.local),
    ]);
    if (waiting === requestId) waiting = null;
    if (sequence !== latest) return;
    const matrix = preferences.matrixCheck;
    const key = `${mode}|${url}|${baseline?.url ?? baselineUrl ?? ''}|${swap}|${matrix}`;
    const listener = text => post({ type: 'progress', requestId, text });
    const job = startJob(key, options => runAnalysis({ mode, url, baseline, swap, baselineUrl }, { ...options, cache, matrixFiles: matrix ? matrixFiles : null }));
    job.listeners.add(listener);
    active = { key, job, listener, requestId };
    if (job.progress) listener(job.progress);
    try {
      const view = await job.promise;
      if (active?.requestId !== requestId) return;
      rememberRun(url, view);
      post({ type: 'result', requestId, view });
    } catch (error) {
      if (active?.requestId !== requestId || error?.name === 'AbortError') return;
      post({ type: 'error', requestId, error: describeError(error) });
    } finally {
      if (active?.requestId === requestId) active = null;
    }
  });
}

async function openApp({ url, baselineUrl }, sender) {
  // Only a repository GitHub confirms public goes into a link to the public web app.
  for (const run of [url, baselineUrl].filter(Boolean)) {
    const repository = classifyPage(run).repository.toLowerCase();
    if (publicRepositories.has(repository)) continue;
    if (!(await isPublicRepository(run))) {
      return { ok: false, error: { kind: 'not-public', retry: false, title: 'Repository not confirmed public',
        message: 'GitHub did not confirm this repository as public to an anonymous request, so its run link is not sent to the RunDiff web app.' } };
    }
    remember(publicRepositories, repository);
  }
  const target = baselineUrl ? appPairUrl(baselineUrl, url) : appHistoryUrl(url);
  const properties = { url: target };
  if (sender.tab?.id !== undefined) {
    properties.openerTabId = sender.tab.id;
    if (Number.isInteger(sender.tab.index)) properties.index = sender.tab.index + 1;
  }
  await api.tabs.create(properties);
  return { ok: true };
}

async function handleRequest(raw, sender) {
  if (!senderKind(sender)) return { ok: false, error: { kind: 'sender', retry: false, title: 'Request refused', message: 'Unknown sender.' } };
  const checked = validateRequest(raw);
  if (!checked.ok) return { ok: false, error: { kind: 'invalid-message', retry: false, title: 'Request refused', message: checked.error } };
  const request = checked.value;
  try {
    switch (request.type) {
      case 'baseline:get': return { ok: true, baseline: await readBaseline(api.storage.session) };
      case 'baseline:clear': await clearBaseline(api.storage.session); return { ok: true, baseline: null };
      case 'baseline:set': return { ok: true, baseline: await saveBaseline(api.storage.session, request.url, recentRuns.get(request.url) ?? null) };
      case 'app:open': return await openApp(request, sender);
      default: return { ok: false, error: { kind: 'invalid-message', retry: false, title: 'Request refused', message: 'Unknown request.' } };
    }
  } catch (error) {
    return { ok: false, error: describeError(error) };
  }
}

api.runtime.onConnect.addListener(onConnect);
api.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleRequest(message, sender).then(sendResponse, () => sendResponse({ ok: false, error: { kind: 'other', retry: true, title: 'Request failed', message: 'The request failed.' } }));
  return true;
});

api.commands?.onCommand.addListener(async (command, tab) => {
  if (command !== 'analyze-run') return;
  const target = tab ?? (await api.tabs.query({ active: true, currentWindow: true }))[0];
  if (target?.id === undefined) return;
  try { await api.tabs.sendMessage(target.id, { type: 'panel:analyze' }); } catch { /* Not a GitHub run page, or the page has not loaded the extension yet. */ }
});

api.runtime.onInstalled.addListener(() => installMenus(api));
api.contextMenus?.onClicked.addListener((info, tab) => { handleMenuClick(api, info, tab, { openApp }).catch(() => {}); });
