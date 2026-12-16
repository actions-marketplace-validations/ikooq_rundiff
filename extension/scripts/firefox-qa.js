/**
 * Browser checks for the Firefox build, over WebDriver BiDi (no
 * dependencies). Firefox starts headless with a new temporary profile; the
 * build in extension/dist/firefox is installed as a temporary add-on with
 * webExtension.install, so nothing is signed or kept.
 *
 * The extension's API requests go to the live GitHub API anonymously (BiDi
 * cannot intercept an add-on's background requests), so the run is kept
 * short: three analyses, about 25 requests of the 60 an hour.
 *
 * BiDi cannot open moz-extension:// pages, so the popup and settings pages
 * are checked in a second Firefox over Marionette, which opens them in a tab
 * from the browser's own (chrome) context.
 *
 * Usage:
 *   node extension/scripts/build.js
 *   node extension/scripts/firefox-qa.js [--firefox <path to firefox.exe>] [--out <dir>] [--headed] [--pages-only]
 *
 * --skip 4,6 leaves out scenarios (each analysis spends about 10 API requests).
 * --pages-only runs only the add-on page checks (10–12); only 11 reads the API.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback) => { const index = args.indexOf(`--${name}`); return index >= 0 ? args[index + 1] : fallback; };
const OUT = path.resolve(option('out', path.join(os.tmpdir(), 'rundiff-qa-firefox')));
const DIST = path.resolve(HERE, '..', 'dist', 'firefox');
const ADDON_ID = 'rundiff-extension@ikooq.github.io';
const ADDON_UUID = '6f1c2a3e-0b7d-4c55-9a51-5d1f0e7a8b21';
const BASE = `moz-extension://${ADDON_UUID}`;

const RUN = 'https://github.com/ikooq/rundiff/actions/runs/49722476415';
const FAILED_RUN = 'https://github.com/nodejs/node/actions/runs/49684144908';
const DONE = /Open full investigation|Retry|could not/i;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function findFirefox() {
  const candidates = [option('firefox', null), process.env.FIREFOX,
    'C:/Program Files/Mozilla Firefox/firefox.exe', 'C:/Program Files (x86)/Mozilla Firefox/firefox.exe',
    '/Applications/Firefox.app/Contents/MacOS/firefox', '/usr/bin/firefox'].filter(Boolean);
  const found = candidates.find(candidate => existsSync(candidate));
  if (!found) throw new Error('Firefox not found. Install it, or pass --firefox <path to firefox.exe>.');
  return found;
}

async function newProfile(extra = {}) {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'rundiff-qa-firefox-profile-'));
  const prefs = { ...extra,
    'browser.shell.checkDefaultBrowser': false, 'browser.aboutwelcome.enabled': false, 'browser.startup.homepage_override.mstone': 'ignore',
    'datareporting.policy.dataSubmissionEnabled': false, 'toolkit.telemetry.reportingpolicy.firstRun': false, 'app.update.disabledForTesting': true,
    'extensions.webextensions.uuids': JSON.stringify({ [ADDON_ID]: ADDON_UUID }), 'remote.prefs.recommended': true,
    'dom.events.asyncClipboard.clipboardItem': true, 'dom.events.testing.asyncClipboard': true,
  };
  await writeFile(path.join(profile, 'user.js'), Object.entries(prefs).map(([key, value]) => `user_pref(${JSON.stringify(key)}, ${JSON.stringify(value)});`).join('\n'));
  return profile;
}

async function launch() {
  const profile = await newProfile();
  const child = spawn(findFirefox(), ['--no-remote', '--profile', profile, '--remote-debugging-port', '0', ...(args.includes('--headed') ? [] : ['--headless']), '--width', '1360', '--height', '960', 'about:blank'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const url = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Firefox did not start WebDriver BiDi.')), 60000);
    const read = chunk => { const match = /WebDriver BiDi listening on (ws:\/\/[^\s]+)/.exec(chunk.toString()); if (match) { clearTimeout(timer); resolve(match[1]); } };
    child.stderr.on('data', read);
    child.stdout.on('data', read);
    child.once('exit', code => reject(new Error(`Firefox exited (${code}).`)));
  });
  const socket = new WebSocket(`${url.replace(/\/$/, '')}/session`);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = () => reject(new Error('BiDi connection failed.')); });
  let nextId = 0;
  const pending = new Map();
  const listeners = new Set();
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.id !== undefined && pending.has(message.id)) {
      const { resolve, reject, method } = pending.get(message.id);
      pending.delete(message.id);
      if (message.type === 'error') reject(new Error(`${method}: ${message.error} ${message.message ?? ''}`));
      else resolve(message.result);
    } else for (const listener of listeners) listener(message);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject, method });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const close = async () => {
    try { await send('browser.close'); } catch { /* Gone. */ }
    socket.close();
    await new Promise(resolve => { if (child.exitCode !== null) resolve(); else child.once('exit', resolve); setTimeout(resolve, 5000); });
    if (child.exitCode === null) child.kill();
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {});
  };
  return { send, on: listener => { listeners.add(listener); return () => listeners.delete(listener); }, close };
}

/** Helpers bound to one browsing context. */
function tab(bidi, context) {
  const evaluate = async (expression, extra = {}) => {
    const result = await bidi.send('script.evaluate', { expression, target: { context }, awaitPromise: true, resultOwnership: 'root', ...extra });
    if (result.type === 'exception') throw new Error(`Page script failed: ${result.exceptionDetails.text}`);
    return result.result;
  };
  const value = async expression => {
    const result = await bidi.send('script.evaluate', { expression: `JSON.stringify(${expression})`, target: { context }, awaitPromise: true });
    if (result.type === 'exception') throw new Error(`Page script failed: ${result.exceptionDetails.text}`);
    return JSON.parse(result.result.value ?? 'null');
  };
  /** The closed shadow root of the extension's host for `role`, as a BiDi reference. */
  const shadowOf = async role => {
    const host = await evaluate(`document.querySelector('[data-rundiff="${role}"]')`, { serializationOptions: { maxDomDepth: 0, includeShadowTree: 'all' } });
    return host.type === 'node' ? host.value?.shadowRoot ?? null : null;
  };
  const inShadow = async (role, fn, ...more) => {
    const root = await shadowOf(role);
    if (!root) return null;
    const result = await bidi.send('script.callFunction', { functionDeclaration: fn, target: { context }, awaitPromise: true, resultOwnership: 'root',
      arguments: [{ sharedId: root.sharedId }, ...more.map(item => ({ type: 'string', value: item }))] });
    if (result.type === 'exception') throw new Error(`Shadow script failed: ${result.exceptionDetails.text}`);
    return result.result;
  };
  const text = async role => (await inShadow(role, 'root => root.textContent'))?.value ?? null;
  /** A real mouse click at the element's centre, in viewport coordinates; returns what was under the pointer. */
  const clickNode = async node => {
    // GitHub sets scroll-behavior: smooth; scroll instantly, then measure.
    await bidi.send('script.callFunction', { target: { context }, awaitPromise: false, arguments: [{ sharedId: node.sharedId }], functionDeclaration: 'el => el.scrollIntoView({ block: "center", behavior: "instant" })' });
    await sleep(150);
    const placed = await bidi.send('script.callFunction', { target: { context }, awaitPromise: false, arguments: [{ sharedId: node.sharedId }], functionDeclaration: `el => {
      const r = el.getBoundingClientRect();
      const x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height / 2);
      const hit = el.getRootNode().elementFromPoint?.(x, y);
      return JSON.stringify({ x, y, hit: hit === el || el.contains(hit) ? 'target' : (hit ? hit.tagName + '.' + hit.className : 'nothing') });
    }` });
    const at = JSON.parse(placed.result.value);
    await sleep(200);
    await bidi.send('input.performActions', { context, actions: [{ type: 'pointer', id: 'mouse', parameters: { pointerType: 'mouse' }, actions: [
      { type: 'pointerMove', x: at.x, y: at.y, origin: 'viewport' },
      { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }] }] });
    return at;
  };
  const click = async (role, { text: label, aria } = {}) => {
    const node = await inShadow(role, `(root, label, aria) => [...root.querySelectorAll('button, a')].find(el => (label && el.textContent.trim() === label) || (aria && el.getAttribute('aria-label') === aria)) ?? null`, label ?? '', aria ?? '');
    if (!node || node.type !== 'node') throw new Error(`Not found in the extension: ${label ?? aria}`);
    return clickNode(node);
  };
  const key = async value => bidi.send('input.performActions', { context, actions: [{ type: 'key', id: 'keyboard', actions: [{ type: 'keyDown', value }, { type: 'keyUp', value }] }] });
  const goto = url => bidi.send('browsingContext.navigate', { context, url, wait: 'complete' });
  const waitFor = async (test, { timeout = 30000, message = 'Timed out.' } = {}) => {
    const end = Date.now() + timeout;
    for (;;) { const result = await test(); if (result) return result; if (Date.now() > end) throw new Error(message); await sleep(300); }
  };
  const hosts = () => value(`({ button: document.querySelectorAll('[data-rundiff="button"]').length, panel: document.querySelectorAll('[data-rundiff="panel"]').length })`);
  const screenshot = async file => {
    const { data } = await bidi.send('browsingContext.captureScreenshot', { context, origin: 'viewport' });
    await writeFile(path.join(OUT, file), Buffer.from(data, 'base64'));
  };
  return { context, evaluate, value, shadowOf, inShadow, text, click, key, goto, waitFor, hosts, screenshot };
}

const results = [];
const SKIP = new Set(String(option('skip', '')).split(',').filter(Boolean).map(Number));
async function scenario(id, name, fn) {
  if (SKIP.has(id)) { results.push({ id, name, status: 'not checked', notes: ['skipped (--skip)'] }); console.log(`${String(id).padStart(2)} skipped     ${name}`); return; }
  const record = { id, name, status: 'pass', notes: [] };
  try { if (await fn(text => record.notes.push(text)) === 'skip') record.status = 'not checked'; }
  catch (error) { record.status = 'fail'; record.notes.push(error.message.split('\n')[0]); }
  results.push(record);
  console.log(`${String(id).padStart(2)} ${record.status.padEnd(11)} ${name}${record.notes.length ? `\n     ${record.notes.join('\n     ')}` : ''}`);
}
const expect = (condition, message) => { if (!condition) throw new Error(message); };

/** A minimal Marionette client: length-prefixed JSON over TCP. */
async function marionette(port) {
  const socket = net.connect(port, '127.0.0.1');
  await new Promise((resolve, reject) => { socket.once('connect', resolve); socket.once('error', reject); });
  let buffer = Buffer.alloc(0);
  let greeted = false;
  let greet;
  const greeting = new Promise(resolve => { greet = resolve; });
  const pending = new Map();
  socket.on('data', chunk => {
    buffer = Buffer.concat([buffer, chunk]);
    for (;;) {
      const colon = buffer.indexOf(58);
      if (colon < 0) break;
      const length = Number(buffer.subarray(0, colon).toString());
      if (buffer.length < colon + 1 + length) break;
      const message = JSON.parse(buffer.subarray(colon + 1, colon + 1 + length).toString());
      buffer = buffer.subarray(colon + 1 + length);
      if (!greeted) { greeted = true; greet(message); continue; }
      const [, id, error, result] = message;
      const entry = pending.get(id);
      if (!entry) continue;
      pending.delete(id);
      if (error) entry.reject(new Error(`${entry.name}: ${error.error} ${error.message ?? ''}`)); else entry.resolve(result);
    }
  });
  await greeting;
  let nextId = 0;
  const send = (name, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject, name });
    const body = JSON.stringify([0, id, name, params]);
    socket.write(`${Buffer.byteLength(body)}:${body}`);
  });
  return { send, close: () => socket.destroy() };
}

/** Popup and settings pages, in a second headless Firefox driven over Marionette. */
async function extensionPages() {
  const profile = await newProfile({ 'marionette.port': 0 });
  const child = spawn(findFirefox(), ['--no-remote', '--profile', profile, '--marionette', '--headless', 'about:blank'],
    // Chrome-context scripts open the add-on's pages; allowed only for this temporary profile.
    { stdio: 'ignore', env: { ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1' } });
  let client = null;
  try {
    const portFile = path.join(profile, 'MarionetteActivePort');
    let port = null;
    for (let i = 0; i < 120 && !port; i++) { await sleep(500); port = Number((await readFile(portFile, 'utf8').catch(() => '')).trim()) || null; }
    if (!port) throw new Error('Marionette did not start.');
    client = await marionette(port);
    await client.send('WebDriver:NewSession', { capabilities: {} });
    await client.send('Addon:Install', { path: DIST, temporary: true });
    /** Open an add-on page in a new tab from the browser's chrome context, then drive it as content. */
    const open = async file => {
      await client.send('Marionette:SetContext', { value: 'chrome' });
      const { value: url } = await client.send('WebDriver:ExecuteScript', { args: [ADDON_ID, file], script: `
        const url = WebExtensionPolicy.getByID(arguments[0]).getURL(arguments[1]);
        gBrowser.selectedTab = gBrowser.addTab(url, { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
        return url;` });
      await client.send('Marionette:SetContext', { value: 'content' });
      const handles = await client.send('WebDriver:GetWindowHandles');
      await client.send('WebDriver:SwitchToWindow', { handle: (handles.value ?? handles).at(-1) });
      return url;
    };
    const run = async script => (await client.send('WebDriver:ExecuteScript', { script, args: [] })).value;
    const waitText = async (pattern, timeout) => {
      const end = Date.now() + timeout;
      for (;;) {
        const text = await run('return document.body ? document.body.innerText : ""').catch(() => '');
        if (pattern.test(text)) return text;
        if (Date.now() > end) throw new Error(`Timed out; page text: ${text.replace(/\s+/g, ' ').slice(0, 160)}`);
        await sleep(300);
      }
    };

    await scenario(10, 'Popup page and settings page open and render', async note => {
      const url = await open('popup/popup.html');
      const popupText = await waitText(/Analyze a public run/, 10000);
      note(`${url.replace(/^moz-extension:\/\/[^/]+/, 'moz-extension://…')}: ${popupText.split('\n').filter(Boolean).slice(0, 3).join(' / ')}`);
      await open('options/options.html');
      const optionsText = await waitText(/RunDiff settings/, 10000);
      note(`settings: ${optionsText.split('\n').filter(Boolean).slice(0, 2).join(' / ')}`);
    });

    await scenario(11, 'Pasted run that does not exist: clear message', async note => {
      await open('popup/popup.html');
      await waitText(/Analyze a public run/, 10000);
      await run(`const input = document.getElementById('run-url'); input.value = 'https://github.com/ikooq/rundiff-does-not-exist/actions/runs/1'; input.dispatchEvent(new Event('input')); document.querySelector('form').requestSubmit(); return true;`);
      const text = await waitText(/not found or not public|Retry|rate limit/i, 30000);
      note(text.split('\n').find(line => /not found|limit|Retry/i.test(line)) ?? '');
      expect(/not found or not public/i.test(text), 'Unclear message.');
    });

    await scenario(12, 'Baseline kept in storage.session by the background script (no API requests)', async note => {
      await open('options/options.html');
      await waitText(/RunDiff settings/, 10000);
      const call = async message => {
        const answer = await client.send('WebDriver:ExecuteAsyncScript', { args: [JSON.stringify(message)], script: `
          const [message, done] = arguments;
          const page = window.wrappedJSObject ?? window;
          page.browser.runtime.sendMessage(page.JSON.parse(message))
            .then(answer => page.browser.storage.session.get(null).then(stored => done(page.JSON.stringify({ answer, stored }))))
            .catch(error => done('error: ' + error));` });
        const text = answer.value ?? answer;
        if (typeof text !== 'string' || text.startsWith('error')) throw new Error(String(text));
        return JSON.parse(text);
      };
      const saved = await call({ type: 'baseline:set', url: RUN });
      note(`set: ok ${saved.answer.ok}; storage.session baseline run ${saved.stored.baseline?.runId ?? 'none'}`);
      expect(saved.answer.ok && saved.stored.baseline?.runId === 49722476415, 'Baseline not stored.');
      const cleared = await call({ type: 'baseline:clear' });
      note(`clear: ok ${cleared.answer.ok}; keys left ${JSON.stringify(Object.keys(cleared.stored))}`);
      expect(cleared.answer.ok && !cleared.stored.baseline, 'Baseline not cleared.');
    });
  } catch (error) {
    for (const [id, name] of [[10, 'Popup page and settings page open and render'], [11, 'Pasted run that does not exist: clear message']]) {
      if (!results.some(r => r.id === id)) { results.push({ id, name, status: 'fail', notes: [error.message] }); console.log(`${id} fail        ${name}\n     ${error.message}`); }
    }
  } finally {
    if (client) { await client.send('Marionette:Quit', { flags: ['eForceQuit'] }).catch(() => {}); client.close(); }
    await new Promise(resolve => { if (child.exitCode !== null) resolve(); else child.once('exit', resolve); setTimeout(resolve, 5000); });
    if (child.exitCode === null) child.kill();
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {});
  }
}

async function main() {
  await mkdir(OUT, { recursive: true });
  if (args.includes('--pages-only')) {
    await extensionPages();
    console.log(`\n${JSON.stringify(results.map(r => [r.id, r.status]))}`);
    if (results.some(r => r.status === 'fail')) process.exitCode = 1;
    return;
  }
  const bidi = await launch();
  const errors = [];
  let version = 'Firefox';
  try {
    const session = await bidi.send('session.new', { capabilities: { alwaysMatch: { acceptInsecureCerts: false } } });
    version = `Firefox ${session.capabilities.browserVersion}`;
    console.log(`${version} · out ${OUT}`);
    await bidi.send('session.subscribe', { events: ['log.entryAdded'] });
    bidi.on(message => { if (message.method === 'log.entryAdded' && message.params.level === 'error') errors.push(`${message.params.source?.context ?? ''} ${message.params.text}`); });
    const { contexts } = await bidi.send('browsingContext.getTree', { maxDepth: 0 });
    const page = tab(bidi, contexts[0].context);
    await bidi.send('browsingContext.setViewport', { context: page.context, viewport: { width: 1360, height: 960 } }).catch(() => {});

    await scenario(1, 'Firefox build installs as a temporary add-on', async note => {
      const { extension } = await bidi.send('webExtension.install', { extensionData: { type: 'path', path: DIST } });
      note(`installed ${extension}`);
      expect(extension === ADDON_ID, 'Unexpected add-on ID.');
    });

    await scenario(2, 'Non-GitHub page: nothing added', async note => {
      await page.goto('https://example.com/');
      const hosts = await page.hosts();
      note(JSON.stringify(hosts));
      expect(!hosts.button && !hosts.panel, 'Elements on a foreign page.');
    });

    await scenario(3, 'Run page: one button in the header', async note => {
      await page.goto(RUN);
      await page.waitFor(async () => (await page.hosts()).button === 1, { message: 'No button.' });
      const placement = await page.value(`(() => { const host = document.querySelector('[data-rundiff="button"]'); return { parent: host.parentElement.className.split(' ')[0], next: host.nextElementSibling?.className.split(' ')[0] ?? null }; })()`);
      note(`parent .${placement.parent}, before .${placement.next}; button text: ${(await page.text('button'))?.trim()}`);
      expect(/Analyze with RunDiff/.test(await page.text('button') ?? ''), 'Button text missing (styles or shadow root failed?).');
    });

    await scenario(4, 'Analyze: history panel from the live anonymous API', async note => {
      const started = Date.now();
      await page.click('button', { aria: 'Analyze with RunDiff' });
      const text = await page.waitFor(async () => { const t = await page.text('panel'); return t && DONE.test(t) ? t : null; }, { timeout: 60000, message: 'No result.' });
      note(`${Date.now() - started} ms; ${text.replace(/\s+/g, ' ').slice(0, 260)}`);
      expect(/Open full investigation/.test(text), 'No result.');
      const styled = await page.inShadow('panel', `root => { const el = root.querySelector('.rd-panel, .rd-root'); return el ? getComputedStyle(el).borderTopStyle + ' ' + getComputedStyle(el).display : 'none'; }`);
      note(`panel styles applied: ${styled?.value}`);
      await page.screenshot('firefox-history.png');
    });

    await scenario(5, 'Escape closes the panel; focus returns to the button', async note => {
      await page.inShadow('panel', `root => root.querySelector('button')?.focus()`);
      await page.key('\uE00C');
      await sleep(400);
      const hosts = await page.hosts();
      const focused = await page.value(`document.activeElement?.getAttribute('data-rundiff')`);
      note(`hosts ${JSON.stringify(hosts)}, focus on ${focused}`);
      expect(!hosts.panel && focused === 'button', 'Escape did not close or focus was lost.');
    });

    await scenario(6, 'Failed run: first failed job and step', async note => {
      await page.goto(FAILED_RUN);
      await page.waitFor(async () => (await page.hosts()).button === 1, { message: 'No button.' });
      await page.click('button', { aria: 'Analyze with RunDiff' });
      const text = await page.waitFor(async () => { const t = await page.text('panel'); return t && DONE.test(t) ? t : null; }, { timeout: 60000, message: 'No result.' });
      note(text.replace(/\s+/g, ' ').match(/What failed first.{0,120}/)?.[0] ?? text.slice(0, 200));
      expect(/What failed first/.test(text), 'No failure details.');
      await page.screenshot('firefox-failed.png');
    });

    await scenario(7, 'Set as baseline; Clear', async note => {
      const at = await page.click('panel', { text: 'Set as baseline' });
      note(`clicked at ${at.x},${at.y}; under the pointer: ${at.hit}`);
      await page.waitFor(async () => /This run is the baseline/.test(await page.text('panel') ?? ''), { timeout: 5000, message: 'Not saved.' })
        .catch(async error => { note(`panel ends: …${(await page.text('panel') ?? '').replace(/\s+/g, ' ').slice(-220)}`); throw error; });
      await page.click('panel', { aria: 'Clear the saved baseline' });
      await page.waitFor(async () => /No baseline saved/.test(await page.text('panel') ?? ''), { timeout: 5000, message: 'Not cleared.' });
      note('saved and cleared (storage.session)');
    });

    await scenario(8, 'Leaving the run page removes the UI', async note => {
      await page.goto('https://github.com/ikooq/rundiff');
      await sleep(1000);
      const hosts = await page.hosts();
      note(JSON.stringify(hosts));
      expect(!hosts.button && !hosts.panel, 'UI left behind.');
    });

    await scenario(9, 'No errors from the add-on in the console', async note => {
      const own = errors.filter(line => /moz-extension|rundiff/i.test(line));
      note(`${own.length} add-on errors; ${errors.length - own.length} others`);
      for (const line of own.slice(0, 5)) note(line.slice(0, 200));
      expect(!own.length, 'Add-on errors.');
    });

  } finally {
    await bidi.close();
  }

  await extensionPages();

  const summary = { browser: version, date: new Date().toISOString(), counts: results.reduce((acc, r) => ({ ...acc, [r.status]: (acc[r.status] ?? 0) + 1 }), {}), results, errors: errors.slice(0, 40) };
  await writeFile(path.join(OUT, 'report.json'), `${JSON.stringify(summary, null, 2)}\n`);
  console.log(`\n${JSON.stringify(summary.counts)} · ${path.join(OUT, 'report.json')}`);
  if (results.some(r => r.status === 'fail')) process.exitCode = 1;
}

main().catch(error => { console.error(error); process.exit(1); });
