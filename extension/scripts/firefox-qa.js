/**
 * Browser checks for the Firefox build (no dependencies). Firefox starts
 * headless with a new temporary profile; the build in extension/dist/firefox
 * is installed as a temporary add-on, so nothing is signed or kept.
 *
 * Part 1 drives github.com pages over WebDriver BiDi with real mouse and
 * keyboard events. Part 2 starts a second temporary Firefox driven over
 * Marionette, which reaches the browser's own (chrome) context, which BiDi
 * cannot: it opens moz-extension:// pages, reads the native context menu, and
 * presses an add-on shortcut. (Firefox allows one session at a time, so the
 * two protocols cannot share one browser.)
 *
 * The add-on's API requests go to the live GitHub API anonymously (they
 * cannot be intercepted here), so a full run spends about 35 of the 60
 * anonymous requests an hour.
 *
 * Usage:
 *   node extension/scripts/build.js
 *   node extension/scripts/firefox-qa.js [--firefox <path to firefox.exe>] [--out <dir>] [--headed] [--skip 4,6] [--part 2]
 *
 * --skip leaves out scenarios (each analysis spends about 10 API requests).
 * --part 1 or --part 2 runs one part only.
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
const PART = option('part', null);
const ADDON_ID = 'rundiff-extension@ikooq.github.io';
const ADDON_UUID = '6f1c2a3e-0b7d-4c55-9a51-5d1f0e7a8b21';

const RUN = 'https://github.com/ikooq/rundiff/actions/runs/49722476415';
const FAILED_RUN = 'https://github.com/nodejs/node/actions/runs/49684144908';
const RUN_LIST = 'https://github.com/ikooq/rundiff/actions';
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
    // Lets the test read the clipboard back without a paste prompt; only in this temporary profile.
    'dom.events.asyncClipboard.clipboardItem': true, 'dom.events.testing.asyncClipboard': true,
  };
  await writeFile(path.join(profile, 'user.js'), Object.entries(prefs).map(([key, value]) => `user_pref(${JSON.stringify(key)}, ${JSON.stringify(value)});`).join('\n'));
  return profile;
}

function startFirefox(profile, extra = [], env = {}) {
  return spawn(findFirefox(), ['--no-remote', '--profile', profile, '--remote-debugging-port', '0', ...extra,
    ...(args.includes('--headed') ? [] : ['--headless']), '--width', '1360', '--height', '960', 'about:blank'],
  { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...env } });
}

async function stopFirefox(child, profile) {
  await new Promise(resolve => { if (child.exitCode !== null) resolve(); else child.once('exit', resolve); setTimeout(resolve, 5000); });
  if (child.exitCode === null) child.kill();
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {});
}

async function connectBidi(url) {
  const socket = new WebSocket(url);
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
  return { send, on: listener => { listeners.add(listener); return () => listeners.delete(listener); }, close: () => socket.close() };
}

/** Part 1 browser: BiDi only, its own session. */
function bidiUrl(child) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Firefox did not start WebDriver BiDi.')), 60000);
    const read = chunk => { const match = /WebDriver BiDi listening on (ws:\/\/[^\s]+)/.exec(chunk.toString()); if (match) { clearTimeout(timer); resolve(match[1]); } };
    child.stderr.on('data', read);
    child.stdout.on('data', read);
    child.once('exit', code => reject(new Error(`Firefox exited (${code}).`)));
  });
}

async function launch() {
  const profile = await newProfile();
  const child = startFirefox(profile);
  const url = await bidiUrl(child);
  const bidi = await connectBidi(`${url.replace(/\/$/, '')}/session`);
  return { ...bidi, close: async () => { try { await bidi.send('browser.close'); } catch { /* Gone. */ } bidi.close(); await stopFirefox(child, profile); } };
}

/** Helpers bound to one browsing context. */
function tab(bidi, context) {
  const evaluate = async (expression, extra = {}) => {
    const result = await bidi.send('script.evaluate', { expression, target: { context }, awaitPromise: true, resultOwnership: 'root', ...extra });
    if (result.type === 'exception') throw new Error(`Page script failed: ${result.exceptionDetails.text}`);
    return result.result;
  };
  const value = async (expression, extra = {}) => {
    const result = await bidi.send('script.evaluate', { expression: `(async () => JSON.stringify(await (${expression})))()`, target: { context }, awaitPromise: true, ...extra });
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
  const clickNode = async (node, button = 0) => {
    // GitHub sets scroll-behavior: smooth; scroll instantly, then measure.
    await bidi.send('script.callFunction', { target: { context }, awaitPromise: false, arguments: [{ sharedId: node.sharedId }], functionDeclaration: 'el => el.scrollIntoView({ block: "center", behavior: "instant" })' });
    await sleep(150);
    const placed = await bidi.send('script.callFunction', { target: { context }, awaitPromise: false, arguments: [{ sharedId: node.sharedId }], functionDeclaration: `el => {
      const r = el.getBoundingClientRect();
      const x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height / 2);
      const hit = el.getRootNode().elementFromPoint?.(x, y);
      return JSON.stringify({ x, y, view: innerWidth + 'x' + innerHeight, scrollY: Math.round(scrollY), hit: hit === el || el.contains(hit) ? 'target' : (hit ? hit.tagName + '.' + hit.className : 'nothing') });
    }` });
    const at = JSON.parse(placed.result.value);
    await sleep(200);
    await bidi.send('input.performActions', { context, actions: [{ type: 'pointer', id: 'mouse', parameters: { pointerType: 'mouse' }, actions: [
      { type: 'pointerMove', x: at.x, y: at.y, origin: 'viewport' },
      { type: 'pointerDown', button }, { type: 'pointerUp', button }] }] });
    await bidi.send('input.releaseActions', { context });
    return at;
  };
  const click = async (role, { text: label, aria } = {}) => {
    const node = await inShadow(role, `(root, label, aria) => [...root.querySelectorAll('button, a')].find(el => (label && el.textContent.trim() === label) || (aria && el.getAttribute('aria-label') === aria)) ?? null`, label ?? '', aria ?? '');
    if (!node || node.type !== 'node') throw new Error(`Not found in the extension: ${label ?? aria}`);
    return clickNode(node);
  };
  /** A real click on a visible page element (not the extension's), by CSS selector and optional exact text. */
  const clickPage = async (selector, button = 0, label = null) => {
    const node = await evaluate(`[...document.querySelectorAll(${JSON.stringify(selector)})].find(el => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && (${JSON.stringify(label)} === null || el.textContent.trim() === ${JSON.stringify(label)});
    }) ?? null`);
    if (node.type !== 'node') throw new Error(`Not found on the page: ${selector}`);
    return { ...(await clickNode(node, button)), href: (await bidi.send('script.callFunction', { target: { context }, awaitPromise: false, arguments: [{ sharedId: node.sharedId }], functionDeclaration: 'el => el.href ?? null' })).result.value };
  };
  const keys = async (...values) => {
    await bidi.send('input.performActions', { context, actions: [{ type: 'key', id: 'keyboard', actions: [
      ...values.map(value => ({ type: 'keyDown', value })), ...values.slice().reverse().map(value => ({ type: 'keyUp', value }))] }] });
    await bidi.send('input.releaseActions', { context });
  };
  const goto = url => bidi.send('browsingContext.navigate', { context, url, wait: 'complete' });
  const waitFor = async (test, { timeout = 30000, message = 'Timed out.' } = {}) => {
    const end = Date.now() + timeout;
    for (;;) { const result = await test(); if (result) return result; if (Date.now() > end) throw new Error(message); await sleep(300); }
  };
  const hosts = () => value(`({ button: document.querySelectorAll('[data-rundiff="button"]').length, panel: document.querySelectorAll('[data-rundiff="panel"]').length })`);
  const result = (timeout = 60000) => waitFor(async () => { const t = await text('panel'); return t && DONE.test(t) ? t : null; }, { timeout, message: 'No result.' });
  /** Reads the clipboard back; needs the test-only clipboard pref and a user activation. */
  const clipboard = () => value('navigator.clipboard.readText().catch(error => "read failed: " + error.message)', { userActivation: true });
  const screenshot = async file => {
    const { data } = await bidi.send('browsingContext.captureScreenshot', { context, origin: 'viewport' });
    await writeFile(path.join(OUT, file), Buffer.from(data, 'base64'));
  };
  return { context, evaluate, value, shadowOf, inShadow, text, click, clickNode, clickPage, keys, goto, waitFor, hosts, result, clipboard, screenshot };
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

/** Part 1: github.com pages over WebDriver BiDi. */
async function pagesPart(info) {
  const bidi = await launch();
  const errors = info.errors;
  try {
    const session = await bidi.send('session.new', { capabilities: { alwaysMatch: { acceptInsecureCerts: false } } });
    info.version = `Firefox ${session.capabilities.browserVersion}`;
    console.log(`${info.version} · out ${OUT}`);
    await bidi.send('session.subscribe', { events: ['log.entryAdded'] });
    bidi.on(message => { if (message.method === 'log.entryAdded' && message.params.level === 'error') errors.push(`${message.params.source?.context ?? ''} ${message.params.text}`); });
    const { contexts } = await bidi.send('browsingContext.getTree', { maxDepth: 0 });
    const page = tab(bidi, contexts[0].context);
    const viewport = (width, height) => bidi.send('browsingContext.setViewport', { context: page.context, viewport: { width, height } }).catch(() => {});
    await viewport(1360, 960);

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
      const text = await page.result();
      note(`${Date.now() - started} ms; ${text.replace(/\s+/g, ' ').slice(0, 260)}`);
      expect(/Open full investigation/.test(text), 'No result.');
      await page.screenshot('firefox-history.png');
    });

    await scenario(13, 'Copy Markdown and Copy share link (clipboard read back)', async note => {
      if (!/Copy Markdown/.test(await page.text('panel') ?? '')) { note('no result panel (scenario 4 skipped or failed)'); return 'skip'; }
      await page.click('panel', { text: 'Copy Markdown' });
      await sleep(500);
      let text = await page.text('panel');
      const markdown = /Markdown summary copied/.test(text);
      const clip = markdown ? await page.clipboard() : null;
      note(markdown ? `clipboard starts: ${String(clip).split('\n')[0].slice(0, 100)}` : /Copying was blocked/.test(text) ? 'clipboard refused; fallback text shown' : 'no notice');
      await page.click('panel', { text: 'Copy share link' });
      await sleep(500);
      text = await page.text('panel');
      const linkCopied = /Share link copied/.test(text);
      const link = linkCopied ? await page.clipboard() : '';
      note(linkCopied ? `share link: ${link}` : 'share link not copied');
      expect(markdown && /RunDiff|run/i.test(String(clip)) && linkCopied && String(link).startsWith('https://ikooq.github.io/rundiff/'), 'Copy failed.');
    });

    await scenario(5, 'Escape closes the panel; focus returns to the button', async note => {
      await page.inShadow('panel', `root => root.querySelector('button')?.focus()`);
      await page.keys('\uE00C');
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
      const text = await page.result();
      note(text.replace(/\s+/g, ' ').match(/What failed first.{0,120}/)?.[0] ?? text.slice(0, 200));
      expect(/What failed first/.test(text), 'No failure details.');
      await page.screenshot('firefox-failed.png');
    });

    await scenario(7, 'Set as baseline; Clear', async note => {
      const at = await page.click('panel', { text: 'Set as baseline' });
      note(`clicked at ${at.x},${at.y}; under the pointer: ${at.hit}`);
      await page.waitFor(async () => /This run is the baseline/.test(await page.text('panel') ?? ''), { timeout: 5000, message: 'Not saved.' });
      await page.click('panel', { aria: 'Clear the saved baseline' });
      await page.waitFor(async () => /No baseline saved/.test(await page.text('panel') ?? ''), { timeout: 5000, message: 'Not cleared.' });
      note('saved and cleared (storage.session)');
    });

    await scenario(8, 'Leaving the run page by a click on the Code tab removes the UI', async note => {
      if (!(await page.hosts()).button) await page.goto(FAILED_RUN);
      await page.value('(window.__rundiffQa = 1)');
      const tabClick = await page.clickPage('nav a', 0, 'Code');
      note(`Code tab under the pointer: ${tabClick.hit}`);
      await page.waitFor(async () => !/\/actions\//.test(await page.value('location.pathname')), { message: 'Did not leave.' });
      await sleep(1500);
      const hosts = await page.hosts();
      const sameDocument = await page.value('window.__rundiffQa === 1');
      note(`${sameDocument ? 'in-page (Turbo) navigation' : 'full page load'}; hosts ${JSON.stringify(hosts)}`);
      expect(!hosts.button && !hosts.panel, 'UI left behind.');
    });

    await scenario(14, 'Run list → run by a click, then Back and Forward: one button, no duplicates', async note => {
      await page.goto(RUN_LIST);
      await page.value('(window.__rundiffQa = 1)');
      // GitHub replaces the run list after the page loads; click again if the first link was swapped out.
      let clicked = null;
      for (let attempt = 0; attempt < 4 && clicked?.hit !== 'target'; attempt++) {
        await sleep(1500);
        clicked = await page.clickPage('a[href*="/actions/runs/"]');
      }
      const href = clicked.href;
      await page.waitFor(async () => /\/actions\/runs\/\d+$/.test(await page.value('location.pathname')), { message: `Did not open ${href} (at ${JSON.stringify(clicked)}; now at ${await page.value('location.pathname')}).` });
      await page.waitFor(async () => (await page.hosts()).button === 1, { timeout: 10000, message: 'No button after the click.' });
      const states = [`click ${(await page.value('window.__rundiffQa === 1')) ? 'in-page' : 'full load'} ${JSON.stringify(await page.hosts())}`];
      for (const delta of [-1, 1]) {
        await bidi.send('browsingContext.traverseHistory', { context: page.context, delta });
        await sleep(2500);
        const pathname = await page.value('location.pathname');
        const hosts = await page.hosts();
        states.push(`${delta < 0 ? 'back' : 'forward'} ${pathname.replace('/ikooq/rundiff', '')} ${JSON.stringify(hosts)}`);
        const isRun = /\/actions\/runs\/\d+$/.test(pathname);
        expect(hosts.button === (isRun ? 1 : 0) && hosts.panel === 0, `Wrong UI: ${pathname} ${JSON.stringify(hosts)}`);
      }
      note(states.join('; '));
    });

    await scenario(15, 'Narrow window (1000 px) and phone width (390 px)', async note => {
      for (const width of [1000, 390]) {
        await viewport(width, 900);
        await page.goto(RUN);
        await sleep(1500);
        const hosts = await page.hosts();
        if (!hosts.button) { note(`${width}px: GitHub shows no header slot; no button (the popup still works)`); continue; }
        await page.click('button', { aria: 'Analyze with RunDiff' });
        await page.result();
        const box = await page.value(`(() => { const r = document.querySelector('[data-rundiff="panel"]').getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right), viewport: innerWidth, scrollX: document.documentElement.scrollWidth > innerWidth }; })()`);
        note(`${width}px: button yes; panel ${JSON.stringify(box)}`);
        expect(box.left >= 0 && box.right <= box.viewport, `Panel outside the viewport at ${width}px.`);
        await page.screenshot(`firefox-width-${width}.png`);
      }
      await viewport(1360, 960);
    });

    /** The toggle button inside the closed shadow root of the n-th select host, as a BiDi node. */
    const toggleAt = async index => {
      const host = await page.evaluate(`document.querySelectorAll('[data-rundiff="select"]')[${index}] ?? null`, { serializationOptions: { maxDomDepth: 0, includeShadowTree: 'all' } });
      const root = host.type === 'node' ? host.value?.shadowRoot : null;
      expect(root, `No toggle ${index}.`);
      const found = await bidi.send('script.callFunction', { functionDeclaration: 'root => root.querySelector("button")', target: { context: page.context }, awaitPromise: false, resultOwnership: 'root', arguments: [{ sharedId: root.sharedId }] });
      return found.result;
    };
    const listState = () => page.value(`({ rows: document.querySelectorAll('ul[data-listview-component="items-list"] > li').length, select: document.querySelectorAll('[data-rundiff="select"]').length,
      bar: document.querySelectorAll('[data-rundiff="listbar"]').length, panel: document.querySelectorAll('[data-rundiff="panel"]').length })`);

    await scenario(18, 'Run list: one toggle per run; two selected by real clicks; Compare in the floating bar', async note => {
      await page.goto(RUN_LIST);
      await page.waitFor(async () => (await listState()).select > 0, { message: 'No toggles.' });
      await sleep(1500);
      let s = await listState();
      note(`rows ${s.rows}, toggles ${s.select}, bar ${s.bar}, panel ${s.panel}`);
      expect(s.select === s.rows && !s.bar && !s.panel, 'Wrong list state.');
      for (const index of [0, 2]) {
        const at = await page.clickNode(await toggleAt(index));
        note(`toggle ${index} under the pointer: ${at.hit}`);
      }
      await page.waitFor(async () => /Compare/.test(await page.text('listbar') ?? ''), { timeout: 5000, message: 'No Compare in the bar.' });
      note(`bar: ${(await page.text('listbar')).replace(/\s+/g, ' ').slice(0, 120)}`);
      await page.click('listbar', { text: 'Compare' });
      const text = await page.result();
      note(text.replace(/\s+/g, ' ').slice(0, 220));
      expect(/Baseline run/.test(text), 'No pair result.');
      await page.screenshot('firefox-run-list.png');
      await page.click('listbar', { aria: 'Clear the RunDiff selection' });
      s = await listState();
      expect(!s.bar && !s.panel, 'Clear left UI.');
    });

    await scenario(19, 'Pull request Checks tab: toggles only on GitHub Actions runs; the failed Lint run shows its failed step', async note => {
      await page.goto('https://github.com/prettier/prettier/pull/20779/checks');
      await page.waitFor(async () => (await listState()).select > 0, { message: 'No toggles.' });
      await sleep(1500);
      const suites = await page.value(`[...document.querySelectorAll('aside[aria-label="Check suites"] details')].map(d => ({ open: d.open,
        actions: /\\/actions\\/runs\\/\\d+$/.test(d.querySelector('summary a[href]')?.getAttribute('href') ?? ''), toggle: !!d.querySelector('summary [data-rundiff="select"]') }))`);
      note(`suites ${suites.length}: Actions ${suites.filter(x => x.actions).length} with toggle ${suites.filter(x => x.actions && x.toggle).length}; other CI ${suites.filter(x => !x.actions).length} with toggle ${suites.filter(x => !x.actions && x.toggle).length}`);
      expect(suites.every(x => x.actions === x.toggle), 'Toggles on the wrong suites.');
      const index = await page.value(`[...document.querySelectorAll('[data-rundiff="select"]')].findIndex(host => /Lint/.test(host.closest('summary')?.textContent ?? ''))`);
      await page.clickNode(await toggleAt(index));
      await page.waitFor(async () => /Lint/.test(await page.text('listbar') ?? ''), { timeout: 5000, message: 'Lint not selected.' });
      const after = await page.value(`[...document.querySelectorAll('aside[aria-label="Check suites"] details')].map(d => d.open)`);
      note(`suites opened or closed by the click: ${after.filter((open, i) => open !== suites[i].open).length}`);
      await page.click('listbar', { text: 'Previous success' });
      const text = await page.result();
      note(text.replace(/\s+/g, ' ').slice(0, 260));
      expect(/What failed first/.test(text) && /Spellcheck/.test(text), 'No failed step.');
      await page.click('listbar', { aria: 'Clear the RunDiff selection' });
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
}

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

const PART2 = [[10, 'Popup page and settings page open and render'], [11, 'Pasted run that does not exist: clear message'],
  [12, 'Baseline kept in storage.session by the background script (no API requests)'],
  [16, 'Context menu on a run link: RunDiff items; "Save run as RunDiff baseline" saves that run'],
  [17, 'Keyboard shortcut (assigned as a user would) opens the panel and analyzes the run']];

/** Part 2: Marionette (chrome context) and BiDi in one session of a second temporary Firefox. */
async function browserPart() {
  // Chrome-context scripts are allowed only in this temporary profile.
  const profile = await newProfile({ 'marionette.port': 0 });
  const child = startFirefox(profile, ['--marionette'], { MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1' });
  let client = null;
  try {
    const portFile = path.join(profile, 'MarionetteActivePort');
    let port = null;
    for (let i = 0; i < 120 && !port; i++) { await sleep(500); port = Number((await readFile(portFile, 'utf8').catch(() => '')).trim()) || null; }
    if (!port) throw new Error('Marionette did not start.');
    client = await marionette(port);
    // Firefox allows one session; Marionette (not BiDi) is the one that reaches the chrome context.
    await client.send('WebDriver:NewSession', { capabilities: {} });
    const firstTab = (await client.send('WebDriver:GetWindowHandle')).value;
    await client.send('Addon:Install', { path: DIST, temporary: true });
    const chrome = async (script, scriptArgs = []) => {
      await client.send('Marionette:SetContext', { value: 'chrome' });
      try { return (await client.send('WebDriver:ExecuteScript', { script, args: scriptArgs })).value; }
      finally { await client.send('Marionette:SetContext', { value: 'content' }); }
    };
    /** Open an add-on page in a new tab from the chrome context, then drive it as content. */
    const open = async file => {
      const url = await chrome(`
        const url = WebExtensionPolicy.getByID(arguments[0]).getURL(arguments[1]);
        gBrowser.selectedTab = gBrowser.addTab(url, { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
        return url;`, [ADDON_ID, file]);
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
    /** Runs `code` (an async function body with `browser` in scope) in the open add-on page. */
    const inAddon = async code => {
      const answer = await client.send('WebDriver:ExecuteAsyncScript', { args: [], script: `
        const done = arguments[0];
        const page = window.wrappedJSObject ?? window;
        page.Promise.resolve().then(() => (async browser => { ${code} })(page.browser))
          .then(result => done(page.JSON.stringify(result ?? null)), error => done('error: ' + error));` });
      const text = answer.value ?? answer;
      if (typeof text !== 'string' || text.startsWith('error')) throw new Error(String(text));
      return JSON.parse(text);
    };
    /** The first tab, on github.com, brought to the front. */
    const githubTab = async url => {
      await client.send('WebDriver:SwitchToWindow', { handle: firstTab, focus: true });
      if (url) await client.send('WebDriver:Navigate', { url });
    };
    const hosts = () => run(`return { button: document.querySelectorAll('[data-rundiff="button"]').length, panel: document.querySelectorAll('[data-rundiff="panel"]').length };`);
    const until = async (test, timeout, message) => {
      const end = Date.now() + timeout;
      for (;;) { const value = await test(); if (value) return value; if (Date.now() > end) throw new Error(message); await sleep(300); }
    };
    const ELEMENT = 'element-6066-11e4-a52e-4f735466cecf';

    await scenario(10, PART2[0][1], async note => {
      const url = await open('popup/popup.html');
      const popupText = await waitText(/Analyze a public run/, 10000);
      note(`${url.replace(/^moz-extension:\/\/[^/]+/, 'moz-extension://…')}: ${popupText.split('\n').filter(Boolean).slice(0, 3).join(' / ')}`);
      await open('options/options.html');
      const optionsText = await waitText(/RunDiff settings/, 10000);
      note(`settings: ${optionsText.split('\n').filter(Boolean).slice(0, 2).join(' / ')}`);
    });

    await scenario(11, PART2[1][1], async note => {
      await open('popup/popup.html');
      await waitText(/Analyze a public run/, 10000);
      await run(`const input = document.getElementById('run-url'); input.value = 'https://github.com/ikooq/rundiff-does-not-exist/actions/runs/1'; input.dispatchEvent(new Event('input')); document.querySelector('form').requestSubmit(); return true;`);
      const text = await waitText(/not found or not public|Retry|rate limit/i, 30000);
      note(text.split('\n').find(line => /not found|limit|Retry/i.test(line)) ?? '');
      expect(/not found or not public/i.test(text), 'Unclear message.');
    });

    await scenario(12, PART2[2][1], async note => {
      await open('options/options.html');
      await waitText(/RunDiff settings/, 10000);
      const saved = await inAddon(`const answer = await browser.runtime.sendMessage({ type: 'baseline:set', url: ${JSON.stringify(RUN)} }); return { answer, stored: await browser.storage.session.get(null) };`);
      note(`set: ok ${saved.answer.ok}; storage.session baseline run ${saved.stored.baseline?.runId ?? 'none'}`);
      expect(saved.answer.ok && saved.stored.baseline?.runId === 49722476415, 'Baseline not stored.');
      const cleared = await inAddon(`const answer = await browser.runtime.sendMessage({ type: 'baseline:clear' }); return { answer, stored: await browser.storage.session.get(null) };`);
      note(`clear: ok ${cleared.answer.ok}; keys left ${JSON.stringify(Object.keys(cleared.stored))}`);
      expect(cleared.answer.ok && !cleared.stored.baseline, 'Baseline not cleared.');
    });

    await scenario(16, PART2[3][1], async note => {
      await githubTab(RUN_LIST);
      const found = await client.send('WebDriver:FindElements', { using: 'css selector', value: 'a[href*="/actions/runs/"]' });
      const link = (found.value ?? found)[0];
      expect(link, 'No run link on the run list.');
      const href = (await client.send('WebDriver:GetElementProperty', { id: link[ELEMENT], name: 'href' })).value;
      await client.send('WebDriver:ExecuteScript', { script: 'arguments[0].scrollIntoView({ block: "center", behavior: "instant" }); return true;', args: [link] });
      await client.send('WebDriver:PerformActions', { actions: [{ type: 'pointer', id: 'mouse', parameters: { pointerType: 'mouse' }, actions: [
        { type: 'pointerMove', x: 0, y: 0, origin: link }, { type: 'pointerDown', button: 2 }, { type: 'pointerUp', button: 2 }] }] });
      await client.send('WebDriver:ReleaseActions');
      const menu = await (async () => {
        for (let i = 0; i < 20; i++) {
          const state = await chrome(`
            const menu = document.getElementById('contentAreaContextMenu');
            const items = [...menu.querySelectorAll('menuitem, menu')].filter(item => !item.hidden && /RunDiff/.test(item.label ?? ''));
            return { state: menu.state, items: items.map(item => item.localName + ': ' + item.label) };`);
          if (state.state === 'open' && state.items.length) return state;
          await sleep(250);
        }
        return null;
      })();
      expect(menu, 'The native context menu did not open with RunDiff items.');
      note(`right-click on ${href.replace('https://github.com', '')}; menu: ${menu.items.join(' | ')}`);
      const clicked = await chrome(`
        const menu = document.getElementById('contentAreaContextMenu');
        const item = [...menu.querySelectorAll('menuitem')].find(entry => entry.label === 'Save run as RunDiff baseline');
        if (!item) return 'item missing';
        const popup = item.closest('menupopup');
        if (popup !== menu) popup.openPopup?.();
        if (typeof popup.activateItem === 'function') popup.activateItem(item); else item.doCommand();
        menu.hidePopup();
        return 'activated';`);
      note(`menu item: ${clicked}`);
      await open('options/options.html');
      await waitText(/RunDiff settings/, 10000);
      const stored = await inAddon(`await new Promise(resolve => setTimeout(resolve, 500)); return browser.storage.session.get(null);`);
      const runId = Number(/\/runs\/(\d+)/.exec(href)?.[1]);
      note(`storage.session baseline run ${stored.baseline?.runId ?? 'none'} (link run ${runId})`);
      expect(stored.baseline?.runId === runId, 'The menu item did not save that run.');
      await inAddon(`return browser.runtime.sendMessage({ type: 'baseline:clear' });`);
    });

    await scenario(17, PART2[4][1], async note => {
      await open('options/options.html');
      await waitText(/RunDiff settings/, 10000);
      const commands = await inAddon(`await browser.commands.update({ name: 'analyze-run', shortcut: 'Alt+Shift+Y' }); return browser.commands.getAll();`);
      note(`assigned: ${commands.map(command => `${command.name}=${command.shortcut || '(none)'}`).join(', ')}`);
      await githubTab(RUN);
      await until(async () => (await hosts()).button === 1, 30000, 'No button.');
      expect((await hosts()).panel === 0, 'Panel already open.');
      const registered = await chrome(`return [...document.querySelectorAll('key')].filter(key => /^ext-keyset-id-rundiff/.test(key.parentElement?.id ?? '')).map(key => (key.parentElement?.id ?? '') + '/' + key.id + ' key=' + key.getAttribute('key') + ' mods=' + key.getAttribute('modifiers'));`);
      note(`browser window keys: ${registered.join(', ') || 'none'}`);
      expect(registered.length, 'The shortcut is not registered in the browser window.');
      // Key events sent into the page do not reach the browser's own shortcuts here, so the keys are
      // pressed in the browser window (chrome context), as a person's keyboard would.
      await client.send('Marionette:SetContext', { value: 'chrome' });
      try {
        await client.send('WebDriver:PerformActions', { actions: [{ type: 'key', id: 'keyboard', actions: [
          { type: 'keyDown', value: '\uE00A' }, { type: 'keyDown', value: '\uE008' }, { type: 'keyDown', value: 'Y' },
          { type: 'keyUp', value: 'Y' }, { type: 'keyUp', value: '\uE008' }, { type: 'keyUp', value: '\uE00A' }] }] });
        await client.send('WebDriver:ReleaseActions');
      } finally { await client.send('Marionette:SetContext', { value: 'content' }); }
      await until(async () => (await hosts()).panel === 1, 8000, 'Alt+Shift+Y did not open the panel.');
      note('panel opened by Alt+Shift+Y');
      // The panel's closed shadow root is out of Marionette's reach: the result is kept as a screenshot.
      await sleep(12000);
      const shot = await client.send('WebDriver:TakeScreenshot', { full: false });
      await writeFile(path.join(OUT, 'firefox-shortcut.png'), Buffer.from(shot.value ?? shot, 'base64'));
      note(`after 12 s: hosts ${JSON.stringify(await hosts())}; screenshot firefox-shortcut.png`);
      expect((await hosts()).panel === 1, 'The panel closed again.');
    });
  } catch (error) {
    for (const [id, name] of PART2) {
      if (!results.some(r => r.id === id)) { results.push({ id, name, status: 'fail', notes: [error.message] }); console.log(`${id} fail        ${name}\n     ${error.message}`); }
    }
  } finally {
    if (client) { await client.send('Marionette:Quit', { flags: ['eForceQuit'] }).catch(() => {}); client.close(); }
    await stopFirefox(child, profile);
  }
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const info = { version: 'Firefox', errors: [] };
  if (PART !== '2') await pagesPart(info);
  if (PART !== '1') await browserPart();
  results.sort((a, b) => a.id - b.id);
  const summary = { browser: info.version, date: new Date().toISOString(), counts: results.reduce((acc, r) => ({ ...acc, [r.status]: (acc[r.status] ?? 0) + 1 }), {}), results, errors: info.errors.slice(0, 40) };
  await writeFile(path.join(OUT, 'report.json'), `${JSON.stringify(summary, null, 2)}\n`);
  console.log(`\n${JSON.stringify(summary.counts)} · ${path.join(OUT, 'report.json')}`);
  if (results.some(r => r.status === 'fail')) process.exitCode = 1;
}

main().catch(error => { console.error(error); process.exit(1); });
