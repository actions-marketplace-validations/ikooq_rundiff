/**
 * Helpers for browser checks: load the built extension into a temporary
 * profile, route its API requests through api-replay.js, read the closed
 * shadow roots through the DevTools protocol, and click like a person
 * (real mouse and keyboard events at element coordinates).
 */
import path from 'node:path';
import { launch, openPage, sleep } from './cdp.js';
import { createReplay } from './api-replay.js';

export async function startBrowser({ browser = 'chrome', headless = true, dist, fixtures, mode = 'gh', width, height } = {}) {
  const instance = await launch({ browser, headless, width, height });
  const replay = createReplay({ dir: fixtures, mode });
  const workers = new Map();
  const prepareWorker = async (sessionId, waiting) => {
    await instance.send('Fetch.enable', { patterns: [{ urlPattern: '*' }] }, sessionId);
    await instance.send('Runtime.enable', {}, sessionId).catch(() => {});
    if (waiting) await instance.send('Runtime.runIfWaitingForDebugger', {}, sessionId);
  };
  const contexts = new Map();
  const consoleErrors = [];
  instance.on(message => {
    if (message.method === 'Runtime.executionContextCreated') { const list = contexts.get(message.sessionId) ?? []; list.push(message.params.context); contexts.set(message.sessionId, list.slice(-20)); }
    if (message.method === 'Fetch.requestPaused') replay.handle(instance.send, message.sessionId, message.params).catch(error => { if (!/Invalid InterceptionId|No target|Session/.test(error.message)) consoleErrors.push(`replay: ${error.message}`); });
    if (message.method === 'Runtime.exceptionThrown') consoleErrors.push(`${message.sessionId ? workers.get(message.sessionId) ?? 'page' : 'browser'}: ${message.params.exceptionDetails?.exception?.description ?? message.params.exceptionDetails?.text}`);
    if (message.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(message.params.type)) {
      consoleErrors.push(`${workers.get(message.sessionId) ?? 'page'} console.${message.params.type}: ${message.params.args.map(arg => arg.value ?? arg.description).join(' ')}`);
    }
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') consoleErrors.push(`log: ${message.params.entry.text} ${message.params.entry.url ?? ''}`);
    if (message.method === 'Target.attachedToTarget') {
      const { sessionId, targetInfo, waitingForDebugger } = message.params;
      if (targetInfo.type === 'service_worker' && targetInfo.url.includes('/background/service-worker.js')) {
        workers.set(sessionId, 'service worker');
        prepareWorker(sessionId, waitingForDebugger).catch(error => consoleErrors.push(`attach: ${error.message}`));
      } else if (waitingForDebugger) {
        instance.send('Runtime.runIfWaitingForDebugger', {}, sessionId).catch(() => {});
      }
    }
  });
  await instance.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });
  const { id } = await instance.send('Extensions.loadUnpacked', { path: path.resolve(dist) });
  await sleep(500);
  /**
   * A worker the browser restarted can come back without an attach event, so
   * its requests are not routed to the replay. Attach to it again. (Only a
   * DevTools-driven browser has this problem; a normal one does not.)
   */
  const adoptWorkers = async () => {
    const { targetInfos } = await instance.send('Target.getTargets');
    for (const target of targetInfos) {
      if (target.type !== 'service_worker' || !target.url.includes(id)) continue;
      // Chrome may reuse the target ID for a restarted worker, with no event; attach afresh.
      const { sessionId } = await instance.send('Target.attachToTarget', { targetId: target.targetId, flatten: true });
      workers.set(sessionId, 'service worker');
      await prepareWorker(sessionId, true).catch(() => {});
    }
  };
  return { ...instance, extensionId: id, replay, consoleErrors, workers, contexts, adoptWorkers };
}

export async function newPage(browser, { width = 1360, height = 960, colorScheme = null } = {}) {
  const page = await openPage(browser);
  await page.call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
  if (colorScheme) await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: colorScheme }] });
  await page.call('Log.enable').catch(() => {});
  return page;
}

/** The DOM with shadow roots (closed ones included), flattened. */
async function tree(page) {
  const { root } = await page.call('DOM.getDocument', { depth: -1, pierce: true });
  return root;
}

function walk(node, visit, inShadow = false) {
  visit(node, inShadow);
  for (const child of node.children ?? []) walk(child, visit, inShadow);
  for (const shadow of node.shadowRoots ?? []) walk(shadow, visit, true);
  if (node.contentDocument) walk(node.contentDocument, visit, inShadow);
}

function attr(node, name) {
  const attrs = node.attributes ?? [];
  for (let index = 0; index < attrs.length; index += 2) if (attrs[index] === name) return attrs[index + 1];
  return null;
}

function textOf(node) {
  let text = '';
  walk(node, child => {
    if (child.nodeType === 3) text += child.nodeValue;
    else if (child.nodeType === 1 && ['P', 'LI', 'DIV', 'H2', 'H3', 'DT', 'DD', 'BUTTON', 'SUMMARY', 'SECTION', 'FOOTER', 'HEADER'].includes(child.nodeName)) text += '\n';
  });
  return text.replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}

/** Text of the extension's hosts: `{ button: string|null, panel: string|null, count }`. */
export async function extensionText(page) {
  const root = await tree(page);
  const result = { button: null, panel: null, hosts: [] };
  walk(root, node => {
    const role = node.nodeType === 1 ? attr(node, 'data-rundiff') : null;
    if (role) { result.hosts.push(role); result[role] = textOf(node); }
  });
  return result;
}

/** Find an element inside the extension's shadow roots by its accessible text. */
export async function findInExtension(page, { tag = 'BUTTON', text, label }) {
  const root = await tree(page);
  let found = null;
  walk(root, (node, inShadow) => {
    if (found || !inShadow || node.nodeName !== tag) return;
    const own = textOf(node);
    if ((text && own === text) || (label && attr(node, 'aria-label') === label)) found = node;
  });
  return found;
}

export async function clickNode(page, node) {
  const { model } = await page.call('DOM.getBoxModel', { backendNodeId: node.backendNodeId });
  const [x1, y1, , , x3, y3] = model.border;
  const x = (x1 + x3) / 2, y = (y1 + y3) / 2;
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await page.call('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
  }
}

export async function scrollToNode(page, node) {
  await page.call('DOM.scrollIntoViewIfNeeded', { backendNodeId: node.backendNodeId }).catch(() => {});
}

export async function click(page, query, { timeout = 5000 } = {}) {
  const end = Date.now() + timeout;
  for (;;) {
    const node = await findInExtension(page, query);
    if (node) { await scrollToNode(page, node); await clickNode(page, node); return true; }
    if (Date.now() > end) throw new Error(`Not found in the extension: ${JSON.stringify(query)}`);
    await sleep(200);
  }
}

export async function key(page, keyName, { code = keyName, keyCode = 0, modifiers = 0, text } = {}) {
  await page.call('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: keyCode, modifiers, ...(text ? { text } : {}) });
  await page.call('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: keyCode, modifiers });
}

/** Wait until the panel text satisfies `test`. */
export async function waitForPanel(page, test, { timeout = 60000, onWait = null } = {}) {
  const end = Date.now() + timeout;
  let last = null;
  let nextWait = Date.now() + 4000;
  while (Date.now() < end) {
    last = await extensionText(page);
    if (test(last.panel ?? '', last)) return last;
    if (onWait && Date.now() > nextWait) { nextWait = Date.now() + 8000; await onWait().catch(() => {}); }
    await sleep(300);
  }
  throw new Error(`Panel did not reach the expected state. Last text:\n${last?.panel}`);
}

/** The bounding box of the panel host, for a screenshot clip. */
export async function hostBox(page, role = 'panel', margin = 8) {
  return page.evaluate(`(() => { const host = document.querySelector('[data-rundiff="${role}"]'); if (!host) return null;
    const r = host.getBoundingClientRect(); return { x: Math.max(0, r.x - ${margin}), y: Math.max(0, r.y + scrollY - ${margin}), width: r.width + ${2 * margin}, height: r.height + ${2 * margin} }; })()`);
}

/** Counters kept by the content script, read in its isolated world. */
export async function contentStats(browser, page) {
  const contexts = (browser.contexts.get(page.sessionId) ?? []).filter(context => context.auxData?.type === 'isolated' && String(context.origin ?? context.name).includes(browser.extensionId));
  for (const context of contexts.reverse()) {
    try { const value = await page.evaluate('globalThis.__rundiffStats ? JSON.parse(JSON.stringify(globalThis.__rundiffStats)) : null', { contextId: context.id }); if (value) return value; } catch { /* Context gone after navigation. */ }
  }
  return null;
}

export { sleep };
