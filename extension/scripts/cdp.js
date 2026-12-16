/**
 * A small Chrome DevTools Protocol client over --remote-debugging-pipe, for
 * the browser checks in browser-qa.js. No dependencies. It starts Chrome or
 * Edge with a new, temporary profile, so the person's own profile, settings,
 * and extensions are never touched.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export const BROWSERS = {
  chrome: ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'],
  edge: ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/microsoft-edge'],
};

export function findBrowser(name) {
  const found = (BROWSERS[name] ?? [name]).find(candidate => existsSync(candidate));
  if (!found) throw new Error(`No ${name} executable found.`);
  return found;
}

export async function launch({ browser = 'chrome', headless = true, width = 1360, height = 960, extraArgs = [] } = {}) {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'rundiff-qa-profile-'));
  const args = [
    `--user-data-dir=${profile}`, '--remote-debugging-pipe', '--enable-unsafe-extension-debugging',
    '--no-first-run', '--no-default-browser-check', '--disable-sync', '--disable-background-networking',
    '--disable-component-update', '--disable-features=Translate,OptimizationHints,MediaRouter',
    `--window-size=${width},${height}`, ...(headless ? ['--headless=new'] : []), ...extraArgs, 'about:blank',
  ];
  const child = spawn(findBrowser(browser), args, { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
  const writer = child.stdio[3];
  const reader = child.stdio[4];
  let nextId = 0;
  const pending = new Map();
  const listeners = new Set();
  let buffer = '';
  reader.on('data', chunk => {
    buffer += chunk.toString('utf8');
    let end;
    while ((end = buffer.indexOf('\0')) >= 0) {
      const message = JSON.parse(buffer.slice(0, end));
      buffer = buffer.slice(end + 1);
      if (message.id !== undefined && pending.has(message.id)) {
        const { resolve, reject, method } = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) reject(new Error(`${method}: ${message.error.message}`));
        else resolve(message.result);
      } else {
        for (const listener of listeners) listener(message);
      }
    }
  });
  const send = (method, params = {}, sessionId = undefined) => new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject, method });
    writer.write(`${JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })}\0`);
  });
  const on = listener => { listeners.add(listener); return () => listeners.delete(listener); };
  const waitFor = (predicate, timeout = 15000) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => { off(); reject(new Error('Timed out waiting for a browser event.')); }, timeout);
    const off = on(message => { if (predicate(message)) { clearTimeout(timer); off(); resolve(message); } });
  });
  const close = async () => {
    try { await send('Browser.close'); } catch { /* Already closed. */ }
    await new Promise(resolve => { if (child.exitCode !== null) resolve(); else child.once('exit', resolve); setTimeout(resolve, 5000); });
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {});
  };
  return { send, on, waitFor, close, profile, child };
}

/** A page target attached with its own session. */
export async function openPage(browser, url = 'about:blank') {
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const call = (method, params) => browser.send(method, params, sessionId);
  await call('Page.enable');
  await call('Runtime.enable');
  const page = {
    targetId, sessionId, call,
    async goto(target, { waitMs = 0 } = {}) {
      const loaded = browser.waitFor(message => message.sessionId === sessionId && message.method === 'Page.loadEventFired', 45000);
      await call('Page.navigate', { url: target });
      await loaded;
      if (waitMs) await sleep(waitMs);
    },
    async evaluate(expression, { contextId } = {}) {
      const result = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, ...(contextId ? { contextId } : {}) });
      if (result.exceptionDetails) throw new Error(`Page script failed: ${result.exceptionDetails.exception?.description ?? result.exceptionDetails.text}`);
      return result.result.value;
    },
    async screenshot(file, { clip } = {}) {
      const { data } = await call('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}) });
      const { writeFile } = await import('node:fs/promises');
      await writeFile(file, Buffer.from(data, 'base64'));
      return file;
    },
    async close() { await browser.send('Target.closeTarget', { targetId }).catch(() => {}); },
  };
  if (url !== 'about:blank') await page.goto(url);
  return page;
}

export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
