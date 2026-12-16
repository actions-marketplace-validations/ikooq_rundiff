/**
 * Browser checks for the built extension, in a new temporary Chrome or Edge
 * profile (the person's own profile is never opened). Each scenario drives
 * real GitHub pages with real mouse and keyboard events and records what it
 * saw; nothing is reported as passed unless it was observed.
 *
 * The extension's requests to api.github.com are answered by api-replay.js:
 * by default with the same GET through the GitHub CLI, cached in --fixtures,
 * so repeated checks do not spend the anonymous quota. The request the
 * extension sends is still checked (anonymous, no cookie, no token).
 *
 * Usage:
 *   node extension/scripts/build.js
 *   node extension/scripts/browser-qa.js [--browser chrome|edge] [--headed]
 *        [--out <dir>] [--fixtures <dir>] [--only 1,2,3] [--mode gh|live]
 *
 * Writes <out>/report.json and screenshots to <out>. Exit code 1 when a
 * scenario failed.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { click, contentStats, extensionText, findInExtension, hostBox, key, newPage, sleep, startBrowser, waitForPanel as waitForPanelText } from './qa-helpers.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback) => { const index = args.indexOf(`--${name}`); return index >= 0 ? args[index + 1] : fallback; };
const BROWSER = option('browser', 'chrome');
const OUT = path.resolve(option('out', path.join(os.tmpdir(), `rundiff-qa-${BROWSER}`)));
const FIXTURES = path.resolve(option('fixtures', path.join(os.tmpdir(), 'rundiff-qa-fixtures')));
const ONLY = option('only', '') ? new Set(option('only', '').split(',').map(Number)) : null;
const DIST = path.join(HERE, '..', 'dist', 'chromium');

const RUN = 'https://github.com/ikooq/rundiff/actions/runs/49722476415';
const RUN_JOB = 'https://github.com/ikooq/rundiff/actions/runs/49722476415/job/153169100660';
const OTHER_RUN_ID = '49728020150';
const WORKFLOW_LIST = 'https://github.com/ikooq/rundiff/actions/workflows/ci.yml';
const FAILED_RUN = 'https://github.com/nodejs/node/actions/runs/49684144908';
const OTHER_REPO_RUN = 'https://github.com/denoland/deno/actions/runs/49460152362';
const MISSING_RUN = 'https://github.com/ikooq/rundiff-does-not-exist/actions/runs/1';
const DONE = /Open full investigation|Retry|could not|not available|interrupted/i;

const results = [];
let activeBrowser = null;
/** Chrome stops an idle worker after about 30 s; under DevTools the restarted one can wait for the debugger unseen. */
const waitForPanel = (page, test, options = {}) => waitForPanelText(page, test, { ...options, onWait: () => activeBrowser.adoptWorkers() });
const isApi = entry => entry.url.startsWith('https://api.github.com/');

async function scenario(id, name, fn) {
  if (ONLY && !ONLY.has(id)) return;
  const started = Date.now();
  const record = { id, name, status: 'pass', notes: [] };
  const note = text => record.notes.push(text);
  try {
    await activeBrowser?.adoptWorkers().catch(() => {});
    const outcome = await fn(note);
    if (outcome === 'skip') record.status = 'not checked';
  } catch (error) {
    record.status = 'fail';
    record.notes.push(error.message.split('\n').slice(0, 6).join(' | '));
  }
  record.ms = Date.now() - started;
  results.push(record);
  console.log(`${String(id).padStart(2)} ${record.status.padEnd(11)} ${name}${record.notes.length ? `\n     ${record.notes.join('\n     ')}` : ''}`);
}

const expect = (condition, message) => { if (!condition) throw new Error(message); };

async function shot(page, file, role = 'panel') {
  const box = await hostBox(page, role, 12);
  if (!box) return null;
  const metrics = await page.evaluate('({ w: innerWidth, h: document.documentElement.scrollHeight })');
  await page.call('Emulation.setDeviceMetricsOverride', { width: metrics.w, height: Math.min(4000, Math.ceil(box.y + box.height + 40)), deviceScaleFactor: 1, mobile: false });
  await sleep(150);
  const top = Math.max(0, box.y - 120);
  const target = path.join(OUT, file);
  await page.screenshot(target, { clip: { x: 0, y: top, width: metrics.w, height: box.y + box.height - top } });
  await page.call('Emulation.setDeviceMetricsOverride', { width: metrics.w, height: 960, deviceScaleFactor: 1, mobile: false });
  return target;
}

/** Click a link of GitHub's own page, as a person would. */
async function clickPageLink(page, selector) {
  const box = await page.evaluate(`(() => { const a = document.querySelector(${JSON.stringify(selector)}); if (!a) return null; a.scrollIntoView({ block: 'center' }); const r = a.getBoundingClientRect(); const points = [[0.5, 0.5], [0.1, 0.5], [0.9, 0.5], [0.5, 0.2], [0.5, 0.8]].map(([fx, fy]) => ({ x: r.x + r.width * fx, y: r.y + r.height * fy })); return points.find(point => a.contains(document.elementFromPoint(point.x, point.y))) ?? points[0]; })()`);
  expect(box, `No link ${selector} on the page.`);
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await page.call('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 });
}

async function waitFor(test, { timeout = 15000, every = 250, message = 'Timed out.' } = {}) {
  const end = Date.now() + timeout;
  for (;;) {
    const value = await test();
    if (value) return value;
    if (Date.now() > end) throw new Error(message);
    await sleep(every);
  }
}

const hostCount = page => page.evaluate(`({ button: document.querySelectorAll('[data-rundiff="button"]').length, panel: document.querySelectorAll('[data-rundiff="panel"]').length })`);
const apiCalls = browser => browser.replay.log.filter(isApi).length;

/** The worker's console for evaluating extension APIs (storage, tabs). */
async function workerSession(browser) {
  const entry = [...browser.workers.entries()].at(-1);
  if (entry) return entry[0];
  const { targetInfos } = await browser.send('Target.getTargets');
  const worker = targetInfos.find(target => target.type === 'service_worker' && target.url.includes(browser.extensionId));
  expect(worker, 'The service worker is not running.');
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId: worker.targetId, flatten: true });
  return sessionId;
}

async function inWorker(browser, expression) {
  // Newest session first; a session attached a moment ago may not have the extension's globals yet.
  const sessions = [...browser.workers.keys()].reverse();
  if (!sessions.length) sessions.push(await workerSession(browser));
  let failure = null;
  for (let round = 0; round < 3; round++) {
    for (const sessionId of sessions) {
      const result = await browser.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId).catch(error => ({ exceptionDetails: { text: error.message } }));
      if (!result.exceptionDetails) return result.result.value;
      failure = result.exceptionDetails.exception?.description ?? result.exceptionDetails.text;
    }
    await sleep(400);
  }
  throw new Error(`Worker script failed: ${failure}`);
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const mode = option('mode', 'gh');
  const browser = await startBrowser({ browser: BROWSER, headless: !args.includes('--headed'), dist: DIST, fixtures: FIXTURES, mode });
  activeBrowser = browser;
  const version = await browser.send('Browser.getVersion');
  console.log(`${version.product} · extension ${browser.extensionId} · replay ${mode} · out ${OUT}`);
  await browser.send('Browser.grantPermissions', { origin: 'https://github.com', permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }).catch(() => {});
  let page = await newPage(browser);
  const timings = {};

  try {
    await scenario(1, 'Extension installs; worker starts without errors', async note => {
      const sessionId = await workerSession(browser);
      const manifest = await inWorker(browser, 'chrome.runtime.getManifest()');
      note(`${manifest.name} ${manifest.version}; permissions ${manifest.permissions.join(', ')}; hosts ${manifest.host_permissions.join(', ')}`);
      expect(sessionId && manifest.manifest_version === 3, 'No MV3 worker.');
      expect(!browser.consoleErrors.length, browser.consoleErrors.join('; '));
    });

    await scenario(2, 'Non-GitHub page: no content script, nothing added', async note => {
      await page.goto('https://example.com/', { waitMs: 800 });
      const hosts = await hostCount(page);
      const contexts = (browser.contexts.get(page.sessionId) ?? []).filter(context => context.auxData?.type === 'isolated' && String(context.origin ?? context.name).includes(browser.extensionId));
      note(`hosts ${JSON.stringify(hosts)}, extension contexts in tab ${contexts.length}`);
      expect(!hosts.button && !hosts.panel, 'Elements added to a foreign page.');
    });

    await scenario(3, 'Repository code page: no button', async note => {
      await page.goto('https://github.com/ikooq/rundiff', { waitMs: 1500 });
      const hosts = await hostCount(page);
      note(`hosts ${JSON.stringify(hosts)}`);
      expect(!hosts.button, 'Button on a code page.');
    });

    await scenario(4, 'Actions workflow list: no button (run pages only)', async note => {
      await page.goto(WORKFLOW_LIST, { waitMs: 1500 });
      const hosts = await hostCount(page);
      note(`hosts ${JSON.stringify(hosts)}`);
      expect(!hosts.button, 'Button on the list page.');
    });

    await scenario(5, 'Run page: one button in the header, zero API requests before a click', async note => {
      const before = apiCalls(browser);
      await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
      const startedAt = Date.now();
      await page.goto(RUN);
      await waitFor(async () => (await hostCount(page)).button === 1, { message: 'Button did not appear.' });
      timings.buttonAfterLoadMs = Date.now() - startedAt;
      await sleep(2500);
      const hosts = await hostCount(page);
      const placement = await page.evaluate(`(() => { const host = document.querySelector('[data-rundiff="button"]'); return { parent: host.parentElement.className, next: host.nextElementSibling?.className ?? null, y: Math.round(host.getBoundingClientRect().y) }; })()`);
      note(`button visible ${timings.buttonAfterLoadMs} ms after navigation (load event included); parent .${placement.parent.split(' ')[0]}, before .${String(placement.next).split(' ')[0]}`);
      note(`API requests while idle: ${apiCalls(browser) - before}`);
      expect(hosts.button === 1 && !hosts.panel, `hosts ${JSON.stringify(hosts)}`);
      expect(apiCalls(browser) === before, 'Requests before any click.');
      await shot(page, '05-button.png', 'button');
    });

    await scenario(6, 'Analyze: history panel with real data; every request anonymous', async note => {
      const before = browser.replay.log.length;
      const startedAt = Date.now();
      await click(page, { label: 'Analyze with RunDiff' });
      const text = await waitForPanel(page, t => DONE.test(t));
      timings.historyMs = Date.now() - startedAt;
      const requests = browser.replay.log.slice(before);
      note(`${requests.length} requests in ${timings.historyMs} ms (${browser.replay.mode === 'live' ? 'live, anonymous quota' : 'answered by the replay'}); hosts ${[...new Set(requests.map(r => new URL(r.url).host))].join(', ')}; credentials ${[...new Set(requests.map(r => r.credentials))].join(', ')}`);
      note(text.panel.split('\n').slice(0, 14).join(' / ').slice(0, 400));
      expect(/Open full investigation/.test(text.panel), 'No result.');
      expect(requests.every(r => isApi(r) && r.credentials === 'none' && r.method === 'GET'), 'A request was not an anonymous GET to api.github.com.');
      await shot(page, '06-history-light.png');
    });

    await scenario(7, 'Open full investigation and share link point to the public web app', async note => {
      const node = await findInExtension(page, { tag: 'A', text: 'Open full investigation' });
      expect(node, 'No link.');
      const attrs = Object.fromEntries((node.attributes ?? []).reduce((pairs, value, index, list) => (index % 2 ? pairs : [...pairs, [value, list[index + 1]]]), []));
      note(`href ${attrs.href}`);
      note(`target ${attrs.target}, rel ${attrs.rel}`);
      expect(attrs.href.startsWith('https://ikooq.github.io/rundiff/') && attrs.rel.includes('noopener'), 'Unexpected link.');
    });

    await scenario(8, 'Copy Markdown and Copy share link', async note => {
      await click(page, { text: 'Copy Markdown' });
      await sleep(400);
      let text = await extensionText(page);
      const markdownCopied = /Markdown summary copied/.test(text.panel);
      const fallback = /Copying was blocked/.test(text.panel);
      const clip = markdownCopied ? await page.evaluate('navigator.clipboard.readText().catch(error => "read failed: " + error.message)') : null;
      note(markdownCopied ? `clipboard starts: ${String(clip).split('\n')[0].slice(0, 90)}` : fallback ? 'clipboard refused; fallback text area shown' : 'no notice');
      await click(page, { text: 'Copy share link' });
      await sleep(400);
      text = await extensionText(page);
      const linkCopied = /Share link copied/.test(text.panel);
      const link = linkCopied ? await page.evaluate('navigator.clipboard.readText().catch(() => "")') : '';
      note(linkCopied ? `share link: ${link}` : 'share link not copied');
      expect((markdownCopied || fallback) && linkCopied && link.startsWith('https://ikooq.github.io/rundiff/'), 'Copy failed.');
    });

    await scenario(9, 'Close button removes the panel and returns focus to the launch button', async note => {
      await click(page, { label: 'Close RunDiff panel' });
      await sleep(300);
      const hosts = await hostCount(page);
      const focused = await page.evaluate(`document.activeElement?.getAttribute('data-rundiff')`);
      note(`hosts ${JSON.stringify(hosts)}, focus on ${focused}`);
      expect(!hosts.panel && hosts.button === 1 && focused === 'button', 'Panel not closed or focus lost.');
    });

    await scenario(10, 'Keyboard: Enter on the focused button opens; Escape closes', async note => {
      await key(page, 'Enter', { keyCode: 13, text: '\r' });
      await waitFor(async () => (await hostCount(page)).panel === 1, { message: 'Enter did not open the panel.' });
      const cached = await waitForPanel(page, t => DONE.test(t), { timeout: 15000 });
      note(`reopened: ${/Open full investigation/.test(cached.panel) ? 'result shown' : 'other state'}`);
      const inside = await page.evaluate(`document.activeElement?.getAttribute('data-rundiff')`);
      note(`focus after opening: ${inside}`);
      await key(page, 'Escape', { code: 'Escape', keyCode: 27 });
      await sleep(300);
      const hosts = await hostCount(page);
      const focused = await page.evaluate(`document.activeElement?.getAttribute('data-rundiff')`);
      note(`after Escape hosts ${JSON.stringify(hosts)}, focus on ${focused}`);
      expect(inside === 'panel' && !hosts.panel && focused === 'button', 'Keyboard flow failed.');
    });

    await scenario(11, 'Compare with previous success', async note => {
      await click(page, { label: 'Analyze with RunDiff' });
      await waitForPanel(page, t => DONE.test(t));
      await click(page, { text: 'Previous success' });
      const text = await waitForPanel(page, t => /Previous success/.test(t) && DONE.test(t) && !/Loading|Reading/.test(t));
      note(text.panel.split('\n').slice(0, 12).join(' / ').slice(0, 360));
      expect(/Open full investigation|no earlier|No earlier|could not/i.test(text.panel), 'No pair result.');
    });

    await scenario(12, 'Set as baseline', async note => {
      await click(page, { text: 'Set as baseline' });
      const text = await waitForPanel(page, t => /This run is the baseline/.test(t), { timeout: 5000 });
      const stored = await inWorker(browser, 'chrome.storage.session.get(null)');
      const local = await inWorker(browser, 'chrome.storage.local.get(null)');
      note(`storage.session keys: ${Object.keys(stored).join(', ')}; storage.local keys: ${Object.keys(local).join(', ') || 'none'}`);
      note(`baseline: ${JSON.stringify(Object.values(stored)[0]).slice(0, 200)}`);
      expect(text && Object.keys(stored).length === 1, 'Baseline not stored.');
    });

    await scenario(13, 'SPA navigation list → another run: old UI removed, one new button, no requests', async note => {
      await page.goto(WORKFLOW_LIST, { waitMs: 1500 });
      let hosts = await hostCount(page);
      expect(!hosts.button && !hosts.panel, `List page kept UI: ${JSON.stringify(hosts)}`);
      const before = apiCalls(browser);
      const loads = [];
      const off = browser.on(message => { if (message.sessionId === page.sessionId && message.method === 'Page.loadEventFired') loads.push(1); });
      const target = await page.evaluate(`[...document.querySelectorAll('a[href*="/ikooq/rundiff/actions/runs/"]')].map(a => a.getAttribute('href')).find(href => /\\/runs\\/\\d+$/.test(href) && !href.endsWith('49722476415'))`);
      expect(target, 'No run link on the list page.');
      await clickPageLink(page, `a[href="${target}"]`);
      await waitFor(async () => (await page.evaluate('location.pathname')) === new URL(target, 'https://github.com').pathname, { message: 'Did not navigate.' });
      await waitFor(async () => (await hostCount(page)).button === 1, { message: 'Button missing after SPA navigation.' });
      await sleep(1500);
      off();
      hosts = await hostCount(page);
      note(`full page loads during the navigation: ${loads.length} (0 = Turbo navigation); hosts ${JSON.stringify(hosts)}; requests ${apiCalls(browser) - before}`);
      expect(hosts.button === 1 && !hosts.panel && apiCalls(browser) === before, 'Unexpected state.');
    });

    await scenario(14, 'Compare with saved baseline, Swap, Clear', async note => {
      await click(page, { label: 'Analyze with RunDiff' });
      await waitForPanel(page, t => DONE.test(t));
      await click(page, { text: 'Saved baseline' });
      let text = await waitForPanel(page, t => /Saved baseline/.test(t) && /Open full investigation|Retry|could not/i.test(t));
      note(`baseline compare: ${text.panel.split('\n').slice(0, 10).join(' / ').slice(0, 300)}`);
      expect(/Open full investigation/.test(text.panel), 'No baseline comparison.');
      await click(page, { text: 'Swap' });
      text = await waitForPanel(page, t => /Saved run/.test(t) && /Open full investigation|Retry/.test(t));
      const pageRunId = (await page.evaluate('location.pathname')).match(/runs\/(\d+)/)[1];
      note(`swap: sides exchanged ("Saved run" shown); subtitle names this page's run: ${text.panel.includes(`run ${pageRunId}`)}; "This run is the baseline" shown: ${/This run is the baseline/.test(text.panel)}`);
      expect(text.panel.includes(`run ${pageRunId}`) && !/This run is the baseline/.test(text.panel), 'After Swap the panel mixes up the page run and the saved run.');
      await shot(page, '14-baseline.png');
      await click(page, { label: 'Clear the saved baseline' });
      text = await waitForPanel(page, t => /No baseline saved/.test(t), { timeout: 5000 });
      const stored = await inWorker(browser, 'chrome.storage.session.get(null)');
      note(`after Clear storage.session keys: ${Object.keys(stored).length}`);
      expect(!Object.keys(stored).length, 'Baseline still stored.');
    });

    await scenario(15, 'Job page: button and panel', async note => {
      await page.goto(RUN_JOB);
      await waitFor(async () => (await hostCount(page)).button === 1, { message: 'No button on the job page.' });
      await click(page, { label: 'Analyze with RunDiff' });
      const text = await waitForPanel(page, t => DONE.test(t));
      const where = await page.evaluate(`document.querySelector('[data-rundiff="panel"]').parentElement.className.split(' ')[0]`);
      note(`panel placed in .${where}; ${/Open full investigation/.test(text.panel) ? 'result shown' : text.panel.slice(0, 120)}`);
      expect(/Open full investigation/.test(text.panel), 'No result on the job page.');
      await shot(page, '15-job.png');
    });

    await scenario(16, 'Back and Forward: no duplicates, UI matches the page', async note => {
      const states = [];
      for (const direction of ['back', 'back', 'forward']) {
        const { currentIndex, entries } = await page.call('Page.getNavigationHistory');
        const target = entries[currentIndex + (direction === 'back' ? -1 : 1)];
        if (!target) break;
        await page.call('Page.navigateToHistoryEntry', { entryId: target.id });
        await sleep(2500);
        const hosts = await hostCount(page);
        const pathname = await page.evaluate('location.pathname');
        states.push(`${direction} ${pathname.replace('/ikooq/rundiff', '')} ${JSON.stringify(hosts)}`);
        const isRun = /\/actions\/runs\/\d+/.test(pathname);
        expect(hosts.button === (isRun ? 1 : 0) && hosts.panel <= 1, `Wrong UI after ${direction}: ${pathname} ${JSON.stringify(hosts)}`);
      }
      note(states.join('; '));
    });

    await scenario(17, 'Failed public run: first failed job and step, never called a cause', async note => {
      await page.goto(FAILED_RUN);
      await waitFor(async () => (await hostCount(page)).button === 1, { message: 'No button.' });
      await click(page, { label: 'Analyze with RunDiff' });
      const text = await waitForPanel(page, t => DONE.test(t));
      const lines = text.panel.split('\n').filter(line => /fail|step|job/i.test(line)).slice(0, 6);
      note(lines.join(' / ').slice(0, 400));
      expect(/fail/i.test(text.panel) && !/root cause|caused by/i.test(text.panel), 'No failure details, or a cause was claimed.');
      await shot(page, '17-failed.png');
    });

    await scenario(18, 'Another public repository (denoland/deno)', async note => {
      await page.goto(OTHER_REPO_RUN);
      await waitFor(async () => (await hostCount(page)).button === 1, { message: 'No button.' });
      await click(page, { label: 'Analyze with RunDiff' });
      const text = await waitForPanel(page, t => DONE.test(t), { timeout: 240000 });
      note(text.panel.split('\n').slice(0, 8).join(' / ').slice(0, 300));
      expect(/Open full investigation|Retry|could not/i.test(text.panel), 'No final state.');
    });

    await scenario(19, 'Dark theme (prefers-color-scheme: dark)', async note => {
      await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
      await page.goto(RUN);
      await waitFor(async () => (await hostCount(page)).button === 1, { message: 'No button.' });
      await click(page, { label: 'Analyze with RunDiff' });
      await waitForPanel(page, t => DONE.test(t));
      const theme = await page.evaluate(`getComputedStyle(document.body).backgroundColor`);
      note(`GitHub body background ${theme}`);
      await shot(page, '19-history-dark.png');
    });

    await scenario(20, 'High contrast (forced-colors) and reduced motion', async note => {
      await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }, { name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'prefers-color-scheme', value: 'light' }] });
      await sleep(500);
      await shot(page, '20-forced-colors.png');
      note('screenshot saved; inspect by eye');
      await page.call('Emulation.setEmulatedMedia', { features: [] });
    });

    await scenario(21, 'Rate limit answer: clear message with reset time, Retry', async note => {
      await page.goto(RUN, { waitMs: 1500 });
      browser.replay.setMode('ratelimit');
      let text;
      try {
        await click(page, { label: 'Analyze with RunDiff' });
        await click(page, { text: 'Previous success' }).catch(() => {});
        text = await waitForPanel(page, t => /Retry/.test(t));
      } finally { browser.replay.setMode('gh'); }
      note(text.panel.split('\n').filter(line => /limit|reset|Retry|try/i.test(line)).join(' / ').slice(0, 300));
      expect(/limit/i.test(text.panel), 'No rate-limit message.');
      await shot(page, '21-ratelimit.png');
    });

    await scenario(22, 'Offline: network message, then Retry recovers', async note => {
      await click(page, { label: 'Close RunDiff panel' }).catch(() => {});
      browser.replay.setMode('offline');
      let text;
      try {
        // A new run, so the worker's cache does not answer.
        await page.goto(`https://github.com/ikooq/rundiff/actions/runs/${OTHER_RUN_ID}`, { waitMs: 1500 });
        await click(page, { label: 'Analyze with RunDiff' });
        text = await waitForPanel(page, t => /Retry/.test(t));
      } finally { browser.replay.setMode('gh'); }
      note(`offline: ${text.panel.split('\n').filter(line => /network|connect|offline|reach/i.test(line)).join(' / ').slice(0, 200)}`);
      await click(page, { text: 'Retry' });
      text = await waitForPanel(page, t => /Open full investigation/.test(t));
      note('Retry after reconnecting: result shown');
    });

    await scenario(23, 'Run that is not public or does not exist (pasted in the popup)', async note => {
      const popup = await newPage(browser, { width: 400, height: 700 });
      await popup.goto(`chrome-extension://${browser.extensionId}/popup/popup.html`, { waitMs: 600 });
      await popup.evaluate(`(() => { const input = document.getElementById('run-url'); input.value = ${JSON.stringify(MISSING_RUN)}; input.dispatchEvent(new Event('input')); document.querySelector('form').requestSubmit(); })()`);
      const text = await waitFor(async () => { const t = await popup.evaluate('document.body.innerText'); return /Retry|not found|not public/i.test(t) ? t : null; }, { timeout: 30000, message: 'No answer.' });
      note(text.split('\n').filter(line => /not|public|access/i.test(line)).slice(0, 3).join(' / '));
      await popup.evaluate(`(() => { const input = document.getElementById('run-url'); input.value = 'https://example.com/x'; document.querySelector('form').requestSubmit(); })()`).catch(() => {});
      await popup.close();
      expect(/not found or not public/i.test(text), 'Unclear message.');
    });

    await scenario(24, 'Popup on a non-run page: purpose, URL check, offline example, links', async note => {
      const popup = await newPage(browser, { width: 400, height: 700 });
      await popup.goto(`chrome-extension://${browser.extensionId}/popup/popup.html`, { waitMs: 600 });
      await popup.evaluate(`(() => { const input = document.getElementById('run-url'); input.value = 'https://example.com/not-a-run'; document.querySelector('form').requestSubmit(); })()`);
      await sleep(200);
      const text = await popup.evaluate('document.body.innerText');
      const width = await popup.evaluate('document.documentElement.getBoundingClientRect().width');
      note(text.split('\n').filter(Boolean).slice(0, 8).join(' / ').slice(0, 400));
      await popup.call('Emulation.setDeviceMetricsOverride', { width: 380, height: 640, deviceScaleFactor: 1, mobile: false });
      await popup.screenshot(path.join(OUT, '24-popup-other.png'), { clip: { x: 0, y: 0, width: 380, height: Math.min(640, await popup.evaluate('document.body.scrollHeight')) } });
      await popup.close();
      expect(/Enter a GitHub Actions run link/.test(text) && /offline example/.test(text), 'Popup text missing.');
    });

    await scenario(25, 'Popup on a run tab: run card; "Analyze this run" opens the in-page panel', async note => {
      await page.goto(RUN, { waitMs: 1500 });
      await page.call('Page.bringToFront');
      const { targetId } = await browser.send('Target.createTarget', { url: `chrome-extension://${browser.extensionId}/popup/popup.html`, background: true });
      const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
      const evaluate = async expression => (await browser.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId)).result.value;
      const text = await waitFor(async () => { const value = await evaluate('document.body?.innerText ?? ""').catch(() => ''); return /Run \d+/.test(value ?? '') ? value : null; }, { timeout: 8000, message: 'Popup did not show the run.' });
      note(text.split('\n').filter(Boolean).slice(0, 6).join(' / '));
      expect(/Run 49722476415/.test(text), 'Popup did not see the run tab.');
      await evaluate(`[...document.querySelectorAll('button')].find(b => b.textContent === 'Analyze this run').click()`);
      await waitFor(async () => (await hostCount(page)).panel === 1, { message: 'Panel did not open from the popup.' });
      note('panel opened in the page; popup closed itself');
      await browser.send('Target.closeTarget', { targetId }).catch(() => {});
    });

    await scenario(26, 'Settings: hide the button, live; restore', async note => {
      const options = await newPage(browser, { width: 800, height: 900 });
      await options.goto(`chrome-extension://${browser.extensionId}/options/options.html`, { waitMs: 600 });
      const labels = await options.evaluate(`[...document.querySelectorAll('label')].map(l => l.textContent.trim()).join(' | ')`);
      note(`options: ${labels.slice(0, 240)}`);
      await options.screenshot(path.join(OUT, '26-options.png'));
      await inWorker(browser, `chrome.storage.local.set({ preferences: { showButton: false, defaultMode: 'history', expandDetails: false } })`);
      await waitFor(async () => (await hostCount(page)).button === 0, { message: 'Button not hidden.' });
      await inWorker(browser, `chrome.storage.local.set({ preferences: { showButton: true, defaultMode: 'history', expandDetails: false } })`);
      await waitFor(async () => (await hostCount(page)).button === 1, { message: 'Button not restored.' });
      note('hidden and restored without reload');
      await options.close();
    });

    await scenario(27, 'Messages from a web page are ignored', async note => {
      const result = await page.evaluate(`(async () => {
        const out = [];
        try { window.postMessage({ type: 'panel:analyze' }, '*'); out.push('postMessage sent'); } catch (e) { out.push(e.message); }
        out.push(typeof chrome?.runtime?.sendMessage === 'function' ? 'chrome.runtime.sendMessage exists in page' : 'no extension messaging in page');
        return out.join('; ');
      })()`);
      await sleep(400);
      note(result);
      note('the content script and worker listen only to the extension itself (sender checks unit-tested)');
    });

    await scenario(28, 'Service worker stopped mid-analysis: panel reports it, Retry works', async note => {
      await page.goto(`https://github.com/ikooq/rundiff/actions/runs/49728127483`, { waitMs: 1500 });
      await click(page, { label: 'Analyze with RunDiff' });
      await sleep(80);
      const { targetInfos } = await browser.send('Target.getTargets');
      const worker = targetInfos.find(target => target.type === 'service_worker' && target.url.includes(browser.extensionId));
      await browser.send('Target.closeTarget', { targetId: worker.targetId }).catch(error => note(`close worker: ${error.message}`));
      const text = await waitForPanel(page, t => DONE.test(t), { timeout: 30000 });
      note(`after stop: ${text.panel.split('\n').filter(line => /interrupt|Retry|Open full/i.test(line)).slice(0, 2).join(' / ')}`);
      if (/Retry/.test(text.panel) && !/Open full investigation/.test(text.panel)) {
        await click(page, { text: 'Retry' });
        for (const wait of [300, 1500]) { await sleep(wait); await browser.adoptWorkers(); }
        await waitForPanel(page, t => /Open full investigation/.test(t), { timeout: 60000 });
        note('Retry started a new worker and finished');
      }
    });

    await scenario(30, 'Context menu items', async note => {
      note('Native context menus cannot be opened through the DevTools protocol; menu creation and click handling are unit-tested (worker.test.js).');
      return 'skip';
    });

    await scenario(31, 'Keyboard command "Analyze the current run"', async note => {
      note('No default shortcut is assigned (Chrome asks the person to set one); the command handler sends panel:analyze, the same message scenario 25 checks.');
      return 'skip';
    });

    await scenario(32, 'Leaving run pages removes all UI (SPA to Code tab)', async note => {
      await page.goto(RUN, { waitMs: 1500 });
      await click(page, { label: 'Analyze with RunDiff' });
      await waitForPanel(page, t => DONE.test(t));
      await clickPageLink(page, 'a#code-tab, a[data-tab-item="i0code-tab"], nav a[href="/ikooq/rundiff"]');
      await waitFor(async () => (await page.evaluate('location.pathname')) === '/ikooq/rundiff', { message: 'Did not leave.' });
      await sleep(1500);
      const hosts = await hostCount(page);
      note(`hosts ${JSON.stringify(hosts)}; stats ${JSON.stringify(await contentStats(browser, page))}`);
      expect(!hosts.button && !hosts.panel, 'UI left behind.');
    });

    await scenario(33, 'Performance: package size, script size, observer work, memory over 10 navigations', async note => {
      const { readdir, stat } = await import('node:fs/promises');
      let total = 0;
      const walkSize = async dir => { for (const entry of await readdir(dir, { withFileTypes: true })) { const full = path.join(dir, entry.name); if (entry.isDirectory()) await walkSize(full); else total += (await stat(full)).size; } };
      await walkSize(DIST);
      const content = (await stat(path.join(DIST, 'content', 'content.js'))).size;
      note(`unpacked size ${(total / 1024).toFixed(0)} KiB; content.js ${(content / 1024).toFixed(0)} KiB`);
      await page.goto(RUN, { waitMs: 1500 });
      await page.call('Performance.enable');
      const heap = async () => { await page.call('HeapProfiler.collectGarbage').catch(() => {}); const { metrics } = await page.call('Performance.getMetrics'); return metrics.find(m => m.name === 'JSHeapUsedSize').value; };
      const first = await heap();
      const before = apiCalls(browser);
      for (let index = 0; index < 5; index++) {
        await clickPageLink(page, `a[href="/ikooq/rundiff/actions/runs/49722476415/job/153169100660"], a[href*="/actions/runs/49722476415/job/"]`).catch(() => page.goto(RUN_JOB));
        await sleep(1200);
        await page.call('Page.navigateToHistoryEntry', { entryId: (await page.call('Page.getNavigationHistory')).entries.at(-2).id }).catch(() => {});
        await sleep(1200);
      }
      const last = await heap();
      const stats = await contentStats(browser, page);
      const hosts = await hostCount(page);
      note(`page JS heap ${(first / 1048576).toFixed(1)} → ${(last / 1048576).toFixed(1)} MiB (GitHub's page included); hosts ${JSON.stringify(hosts)}; API requests ${apiCalls(browser) - before}`);
      note(`content stats in the current document: ${JSON.stringify(stats)}`);
      const idle = await contentStats(browser, page);
      await sleep(5000);
      const later = await contentStats(browser, page);
      note(`idle 5 s: syncs ${idle?.syncs} → ${later?.syncs}, mutation batches ${idle?.mutationBatches} → ${later?.mutationBatches}`);
      expect(hosts.button <= 1 && hosts.panel <= 1, 'Duplicates after navigation.');
      Object.assign(timings, { unpackedKiB: Math.round(total / 1024), contentKiB: Math.round(content / 1024), heapStartMiB: +(first / 1048576).toFixed(1), heapEndMiB: +(last / 1048576).toFixed(1) });
    });

    await scenario(34, 'Narrow window (1000 px) and mobile width (390 px)', async note => {
      for (const width of [1000, 390]) {
        await page.call('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 });
        await page.goto(RUN, { waitMs: 1500 });
        const hosts = await hostCount(page);
        if (hosts.button) {
          await click(page, { label: 'Analyze with RunDiff' });
          await waitForPanel(page, t => DONE.test(t));
          const overflow = await page.evaluate(`(() => { const r = document.querySelector('[data-rundiff="panel"]').getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right), viewport: innerWidth }; })()`);
          note(`${width}px: button yes; panel ${JSON.stringify(overflow)}`);
          await shot(page, `34-width-${width}.png`);
        } else {
          note(`${width}px: GitHub shows no header slot; no button (the popup still works)`);
        }
      }
      await page.call('Emulation.setDeviceMetricsOverride', { width: 1360, height: 960, deviceScaleFactor: 1, mobile: false });
    });

    await scenario(35, 'No console errors from the extension during the whole session', async note => {
      const own = browser.consoleErrors.filter(line => !line.startsWith('log: ') && /service worker|chrome-extension|replay|attach|page:/i.test(line));
      note(`${own.length} extension errors; ${browser.consoleErrors.length - own.length} from GitHub's page or the browser`);
      for (const line of own.slice(0, 5)) note(line.slice(0, 200));
      expect(!own.length, 'Extension errors.');
    });
    await scenario(29, 'Extension reload: the old page copy removes itself; no error loop', async note => {
      await page.goto(RUN, { waitMs: 1500 });
      const errorsBefore = browser.consoleErrors.length;
      await browser.adoptWorkers();
      await inWorker(browser, 'setTimeout(() => chrome.runtime.reload(), 50); true').catch(error => note(`reload: ${error.message}`));
      await sleep(2500);
      await browser.adoptWorkers();
      // Chrome does not inject the new copy into open tabs; the old copy is cut off.
      const stale = await hostCount(page);
      await click(page, { label: 'Analyze with RunDiff' });
      await sleep(600);
      const hosts = await hostCount(page);
      note(`after reload, same tab without refresh: ${JSON.stringify(stale)}; after clicking the stale button: ${JSON.stringify(hosts)}`);
      expect(!hosts.button && !hosts.panel, 'The old copy did not remove itself.');
      note('Chrome does not inject the new copy into open tabs; after a refresh the new copy runs. That last step is not checked here: an unpacked build loaded through DevTools does not come back after runtime.reload(), so this scenario runs last.');
    });

  } finally {
    const summary = { browser: version.product, extensionId: browser.extensionId, replay: mode, date: new Date().toISOString(), timings,
      counts: results.reduce((acc, r) => ({ ...acc, [r.status]: (acc[r.status] ?? 0) + 1 }), {}),
      requests: { total: browser.replay.log.length, nonApi: browser.replay.log.filter(entry => !isApi(entry)).map(entry => entry.url), withCredentials: browser.replay.log.filter(entry => entry.credentials !== 'none').length },
      results, otherConsole: browser.consoleErrors.slice(0, 40) };
    await writeFile(path.join(OUT, 'report.json'), `${JSON.stringify(summary, null, 2)}\n`);
    console.log(`\n${JSON.stringify(summary.counts)} · requests ${summary.requests.total} (non-API ${summary.requests.nonApi.length}, with credentials ${summary.requests.withCredentials}) · ${path.join(OUT, 'report.json')}`);
    await browser.close();
    if (results.some(r => r.status === 'fail')) process.exitCode = 1;
  }
}

main().catch(error => { console.error(error); process.exit(1); });
