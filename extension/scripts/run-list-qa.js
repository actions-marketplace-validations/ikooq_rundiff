/**
 * Browser checks for the run-list actions (v0.5.0) in a new temporary Chrome
 * or Edge profile, on real GitHub run lists, with real mouse and keyboard
 * events. API answers come from api-replay.js as in browser-qa.js; every
 * request the extension sends is still checked (anonymous GET to api.github.com).
 *
 * Usage:
 *   node extension/scripts/build.js
 *   node extension/scripts/run-list-qa.js [--browser chrome|edge] [--headed] [--out <dir>] [--fixtures <dir>] [--only 1,2]
 */
import { mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { click, clickNode, clickPageLink, contentStats, extensionText, findAllInExtension, hostBox, inWorker, key, newPage, scrollToNode, sleep, startBrowser, waitFor, waitForPanel } from './qa-helpers.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback) => { const index = args.indexOf(`--${name}`); return index >= 0 ? args[index + 1] : fallback; };
const BROWSER = option('browser', 'chrome');
const OUT = path.resolve(option('out', path.join(os.tmpdir(), `rundiff-list-qa-${BROWSER}`)));
const FIXTURES = path.resolve(option('fixtures', path.join(os.tmpdir(), 'rundiff-qa-fixtures')));
const ONLY = option('only', '') ? new Set(option('only', '').split(',').map(Number)) : null;
const DIST = path.join(HERE, '..', 'dist', 'chromium');

const ALL_RUNS = 'https://github.com/ikooq/rundiff/actions';
const WORKFLOW_LIST = 'https://github.com/ikooq/rundiff/actions/workflows/ci.yml';
const PR_CHECKS = 'https://github.com/prettier/prettier/pull/20779/checks';
const OWN_PR = 'https://github.com/ikooq/rundiff/pull/38';
const DONE = /Open full investigation|Retry|could not|not available|interrupted/i;

const results = [];
let browser = null;
const expect = (condition, message) => { if (!condition) throw new Error(message); };
const isApi = entry => entry.url.startsWith('https://api.github.com/');
const apiCalls = () => browser.replay.log.filter(isApi).length;
const panelWait = (page, test, options = {}) => waitForPanel(page, test, { ...options, onWait: () => browser.adoptWorkers() });

async function scenario(id, name, fn) {
  if (ONLY && !ONLY.has(id)) return;
  const record = { id, name, status: 'pass', notes: [] };
  const started = Date.now();
  try {
    await browser.adoptWorkers().catch(() => {});
    await fn(text => record.notes.push(text));
  } catch (error) {
    record.status = 'fail';
    record.notes.push(error.message.split('\n').slice(0, 6).join(' | '));
  }
  record.ms = Date.now() - started;
  results.push(record);
  console.log(`${String(id).padStart(2)} ${record.status.padEnd(5)} ${name}${record.notes.length ? `\n     ${record.notes.join('\n     ')}` : ''}`);
}

/** Counts of the extension's hosts by role, and of GitHub's run rows and their own "More actions" buttons. */
const state = page => page.evaluate(`(() => {
  const count = role => document.querySelectorAll('[data-rundiff="' + role + '"]').length;
  const rows = document.querySelectorAll('ul[data-listview-component="items-list"] > li');
  const githubButtons = [...rows].filter(row => row.lastElementChild?.querySelector(':scope > button, :scope > * > button')).length;
  return { rows: rows.length, select: count('select'), listbar: count('listbar'), panel: count('panel'), button: count('button'), githubButtons };
})()`);
const toggles = page => findAllInExtension(page, { labelPrefix: 'Select' });

async function shot(page, file, { role = 'listbar', above = 320, below = 16 } = {}) {
  const box = await hostBox(page, role, 0);
  if (!box) return null;
  const width = await page.evaluate('innerWidth');
  const top = Math.max(0, box.y - above);
  const target = path.join(OUT, file);
  await page.screenshot(target, { clip: { x: 0, y: top, width, height: box.height + above + below } });
  return target;
}

async function main() {
  await mkdir(OUT, { recursive: true });
  browser = await startBrowser({ browser: BROWSER, headless: !args.includes('--headed'), dist: DIST, fixtures: FIXTURES, mode: option('mode', 'gh') });
  const version = await browser.send('Browser.getVersion');
  console.log(`${version.product} · extension ${browser.extensionId} · out ${OUT}`);
  let page = await newPage(browser, { colorScheme: 'light' });

  try {
    await scenario(1, 'All-runs list: one toggle per run row, no bar, no panel, zero API requests', async note => {
      const before = apiCalls();
      await page.goto(ALL_RUNS);
      await waitFor(async () => (await state(page)).select > 0, { message: 'No toggles appeared.' });
      await sleep(3000);
      const s = await state(page);
      note(`rows ${s.rows}, toggles ${s.select}, GitHub "More actions" buttons still in rows ${s.githubButtons}, bar ${s.listbar}, panel ${s.panel}, run-page button ${s.button}; API requests ${apiCalls() - before}`);
      expect(s.select === s.rows && s.githubButtons === s.rows, 'Toggle count does not match the rows, or a GitHub control is gone.');
      expect(!s.listbar && !s.panel && !s.button, 'Something besides the toggles was added.');
      expect(apiCalls() === before, 'Requests before any action.');
      const placement = await page.evaluate(`(() => { const host = document.querySelector('[data-rundiff="select"]'); const next = host.nextElementSibling; const a = host.getBoundingClientRect(), b = next.getBoundingClientRect(); return { next: next.tagName, sameRow: Math.abs((a.y + a.height / 2) - (b.y + b.height / 2)) < 6, gap: Math.round(b.x - a.right) }; })()`);
      note(`toggle sits before GitHub's ${placement.next}, vertically aligned ${placement.sameRow}, gap ${placement.gap} px`);
      expect(placement.sameRow, 'Toggle not aligned with the row actions.');
      await shot(page, '01-list-toggles.png', { role: 'select', above: 260, below: 160 });
    });

    let first = null;
    await scenario(2, 'Select one run with the mouse: bar with Analyze, Previous success, Set as baseline; still no requests', async note => {
      const before = apiCalls();
      [first] = await toggles(page);
      await scrollToNode(page, first.node);
      await clickNode(page, first.node);
      const text = await waitFor(async () => { const t = await extensionText(page); return t.listbar && /Analyze/.test(t.listbar) ? t : null; }, { message: 'No bar.' });
      const pressed = (await toggles(page)).filter(t => t.pressed === 'true').length;
      const shift = await page.evaluate(`document.querySelector('ul[data-listview-component="items-list"]').getBoundingClientRect().y`);
      note(`list top after selecting: ${Math.round(shift)} px (the bar floats; the list does not move)`);
      note(`bar: ${text.listbar.replace(/\n/g, ' / ')}; pressed toggles ${pressed}; API requests ${apiCalls() - before}`);
      expect(pressed === 1 && /Previous success/.test(text.listbar) && /Set as baseline/.test(text.listbar), 'Bar actions missing.');
      expect(apiCalls() === before, 'Selecting a run made a request.');
      await page.evaluate('scrollTo(0, 0)');
      await shot(page, '02-list-one-selected.png');
    });

    await scenario(3, 'Select a second run with the keyboard (focus, Space): bar offers Compare', async note => {
      const list = await toggles(page);
      const second = list[3];
      await page.call('DOM.focus', { backendNodeId: second.node.backendNodeId });
      await key(page, ' ', { code: 'Space', keyCode: 32, text: ' ' });
      const text = await waitFor(async () => { const t = await extensionText(page); return /Compare/.test(t.listbar ?? '') ? t : null; }, { message: 'No Compare after keyboard selection.' });
      note(`bar: ${text.listbar.replace(/\n/g, ' / ')}`);
      expect((await toggles(page)).filter(t => t.pressed === 'true').length === 2, 'Two runs not pressed.');
    });

    await scenario(4, 'Compare: pair panel above the list; requests anonymous GETs; older run is the baseline', async note => {
      const before = browser.replay.log.length;
      await click(page, { text: 'Compare' });
      const text = await panelWait(page, t => DONE.test(t));
      const requests = browser.replay.log.slice(before);
      note(`${requests.length} requests; credentials ${[...new Set(requests.map(r => r.credentials))].join(', ')}; ${text.panel.split('\n').slice(0, 12).join(' / ').slice(0, 360)}`);
      expect(/Open full investigation/.test(text.panel) && /Baseline run/.test(text.panel), 'No pair result.');
      expect(requests.every(r => isApi(r) && r.method === 'GET' && r.credentials === 'none'), 'A request was not an anonymous GET.');
      const order = await page.evaluate(`(() => { const bar = document.querySelector('[data-rundiff="listbar"]'), panel = document.querySelector('[data-rundiff="panel"]'), list = document.querySelector('ul[data-listview-component="items-list"]'); return { panelBeforeList: !!(panel.compareDocumentPosition(list) & 4), barAfterList: !!(list.compareDocumentPosition(bar) & 4), barFixed: getComputedStyle(bar).position === 'fixed' }; })()`);
      note(`panel above the list ${order.panelBeforeList}; bar after the list in DOM order ${order.barAfterList}, fixed to the window ${order.barFixed}`);
      expect(order.panelBeforeList && order.barAfterList && order.barFixed, 'Unexpected placement.');
      await shot(page, '04-list-compare.png', { role: 'panel', above: 120, below: 40 });
    });

    await scenario(5, 'Swap, then Compare again: the panel is replaced, never duplicated', async note => {
      await click(page, { label: 'Swap baseline and candidate' });
      await click(page, { text: 'Compare' });
      const text = await panelWait(page, t => DONE.test(t));
      const s = await state(page);
      note(`panels ${s.panel}, bars ${s.listbar}; ${text.panel.split('\n').slice(0, 6).join(' / ').slice(0, 200)}`);
      expect(s.panel === 1 && s.listbar === 1, 'Duplicates.');
    });

    await scenario(6, 'Clear selection while an analysis runs: bar and panel removed, nothing posted later', async note => {
      await click(page, { label: 'Swap baseline and candidate' });
      await click(page, { text: 'Compare' });
      await click(page, { label: 'Clear the RunDiff selection' });
      await sleep(2500);
      const s = await state(page);
      note(`after Clear: bar ${s.listbar}, panel ${s.panel}, pressed ${(await toggles(page)).filter(t => t.pressed === 'true').length}`);
      expect(!s.listbar && !s.panel, 'UI left after Clear.');
    });

    await scenario(7, 'One run: Analyze (earlier runs), Set as baseline, then another run: Saved baseline', async note => {
      const list = await toggles(page);
      await clickNode(page, list[1].node);
      await click(page, { text: 'Analyze' });
      let text = await panelWait(page, t => DONE.test(t));
      note(`analyze: ${text.panel.split('\n').slice(0, 5).join(' / ').slice(0, 200)}`);
      expect(/Open full investigation|No earlier run/.test(text.panel), 'No history result.');
      // The bar's button (the panel has its own "Set as baseline" too).
      await clickNode(page, (await findAllInExtension(page, { labelPrefix: 'Save ' }))[0].node);
      text = await waitFor(async () => { const t = await extensionText(page); return /Saved .*#\d+ as the baseline/.test(t.listbar ?? '') ? t : null; }, { message: 'No baseline notice.' });
      note(`bar: ${text.listbar.replace(/\n/g, ' / ').slice(0, 200)}`);
      const baseline = await inWorker(browser, 'chrome.storage.session.get("baseline")');
      note(`stored baseline run ${baseline.baseline?.runId}`);
      await click(page, { label: 'Clear the RunDiff selection' });
      await clickNode(page, (await toggles(page))[4].node);
      await click(page, { text: 'Saved baseline' });
      text = await panelWait(page, t => DONE.test(t));
      note(`saved baseline: ${text.panel.split('\n').slice(0, 6).join(' / ').slice(0, 220)}`);
      expect(/Saved baseline/.test(text.panel) && /Open full investigation/.test(text.panel), 'No baseline comparison.');
      await click(page, { label: 'Clear the RunDiff selection' });
      await inWorker(browser, 'chrome.storage.session.clear().then(() => true)');
    });

    await scenario(8, 'Workflow page list, then SPA navigation to a run: list UI removed, run button added', async note => {
      await page.goto(WORKFLOW_LIST);
      await waitFor(async () => (await state(page)).select > 0, { message: 'No toggles on the workflow page.' });
      let s = await state(page);
      note(`workflow page: rows ${s.rows}, toggles ${s.select}`);
      expect(s.select === s.rows, 'Toggle count mismatch on the workflow page.');
      await clickNode(page, (await toggles(page))[0].node);
      const target = await page.evaluate(`document.querySelector('ul[data-listview-component="items-list"] > li [data-listview-item-title-container] a[href]').getAttribute('href')`);
      await clickPageLink(page, `a[href="${target}"]`);
      await waitFor(async () => (await page.evaluate('location.pathname')).includes('/runs/'), { message: 'Did not navigate.' });
      await waitFor(async () => (await state(page)).button === 1, { message: 'No run-page button.' });
      await sleep(1000);
      s = await state(page);
      note(`run page: select ${s.select}, bar ${s.listbar}, panel ${s.panel}, button ${s.button}`);
      expect(!s.select && !s.listbar && !s.panel && s.button === 1, 'List UI left on the run page.');
      await page.call('Page.navigateToHistoryEntry', { entryId: (await page.call('Page.getNavigationHistory')).entries.at(-2).id });
      await waitFor(async () => (await state(page)).select > 0, { message: 'No toggles after Back.' });
      s = await state(page);
      note(`after Back: rows ${s.rows}, toggles ${s.select}, button ${s.button}`);
      expect(s.select === s.rows && !s.button, 'Wrong UI after Back.');
    });

    await scenario(9, 'Next page of the list (Turbo): toggles for the new rows, selection kept', async note => {
      await clickNode(page, (await toggles(page))[2].node);
      await waitFor(async () => (await state(page)).listbar === 1, { message: 'No bar after selecting.' });
      const next = await page.evaluate(`document.querySelector('a[aria-label="Page 2"]') ? 'a[aria-label="Page 2"]' : null`);
      if (!next) { note('no second page on this list'); return; }
      await clickPageLink(page, next);
      await waitFor(async () => (await page.evaluate('location.search')).includes('page=2'), { message: 'Did not reach page 2.' });
      await sleep(2000);
      const s = await state(page);
      const text = await extensionText(page);
      note(`page 2: rows ${s.rows}, toggles ${s.select}, bar ${s.listbar}: ${(text.listbar ?? '').replace(/\n/g, ' / ').slice(0, 120)}`);
      expect(s.select === s.rows && s.listbar === 1, 'Page 2 not decorated or selection lost.');
      await click(page, { label: 'Clear the RunDiff selection' });
    });

    await scenario(10, 'Dark theme and 390 px width', async note => {
      await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
      await page.goto(ALL_RUNS);
      await waitFor(async () => (await state(page)).select > 0, { message: 'No toggles.' });
      await clickNode(page, (await toggles(page))[0].node);
      await clickNode(page, (await toggles(page))[1].node);
      await page.evaluate('scrollTo(0, 0)');
      const theme = await page.evaluate('getComputedStyle(document.body).backgroundColor');
      note(`GitHub body background ${theme}`);
      await shot(page, '10-dark.png');
      await page.call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await sleep(800);
      const overflow = await page.evaluate('document.documentElement.scrollWidth - innerWidth');
      const bar = await hostBox(page, 'listbar', 0);
      note(`390 px: page overflow ${overflow} px; bar width ${Math.round(bar?.width ?? 0)} px`);
      await shot(page, '10-mobile.png', { above: 500 });
      await page.call('Emulation.setDeviceMetricsOverride', { width: 1360, height: 960, deviceScaleFactor: 1, mobile: false });
      await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
      expect(bar && bar.width <= 390, 'Bar wider than the screen.');
      await click(page, { label: 'Clear the RunDiff selection' });
    });

    await scenario(11, 'Settings: hiding the button also hides the toggles, live; restoring brings them back', async note => {
      await inWorker(browser, 'chrome.storage.local.set({ preferences: { showButton: false, defaultMode: "history", expandDetails: false, matrixCheck: false } }).then(() => true)');
      await waitFor(async () => (await state(page)).select === 0, { message: 'Toggles stayed.' });
      await inWorker(browser, 'chrome.storage.local.remove("preferences").then(() => true)');
      await waitFor(async () => (await state(page)).select > 0, { message: 'Toggles did not come back.' });
      note('removed and restored without a reload');
    });

    await scenario(12, 'GitHub markup changes: an unknown list is skipped, nothing breaks', async note => {
      // As if GitHub rendered the list in markup RunDiff does not know: rename its marker, then announce a render.
      await page.evaluate(`document.querySelector('ul[data-listview-component="items-list"]').setAttribute('data-listview-component', 'renamed-by-test'); document.dispatchEvent(new Event('turbo:render'))`);
      await sleep(1200);
      let s = await state(page);
      note(`after renaming the list's marker: toggles ${s.select}, rows found by the old selector ${s.rows}`);
      expect(s.select === 0, 'Toggles left on an unknown list.');
      await page.goto(ALL_RUNS);
      await waitFor(async () => (await state(page)).select > 0, { message: 'No toggles after reload.' });
      s = await state(page);
      note(`after reload: toggles ${s.select}`);
    });

    await scenario(13, 'Performance on the list: content-script work while idle for 10 s', async note => {
      const before = await contentStats(browser, page);
      await sleep(10000);
      const after = await contentStats(browser, page);
      const heap = await page.call('Runtime.getHeapUsage').catch(() => null);
      note(`syncs ${after.syncs - before.syncs}, mutation batches ${after.mutationBatches - before.mutationBatches} in 10 s; page heap ${heap ? Math.round(heap.usedSize / 1048576) : '?'} MiB`);
    });

    const suites = page => page.evaluate(String.raw`[...document.querySelectorAll('aside[aria-label="Check suites"] details')].map(details => ({
      open: details.open, actions: /\/actions\/runs\/\d+$/.test(details.querySelector('summary a[href]')?.getAttribute('href') ?? ''),
      toggle: Boolean(details.querySelector('summary [data-rundiff="select"]')), name: details.querySelector('summary').textContent.trim().replace(/\s+/g, ' ').slice(0, 40) }))`);

    await scenario(15, 'PR Checks tab: a toggle on each GitHub Actions run, none on other CI (Netlify, Codecov, pkg.pr.new); no requests', async note => {
      const before = apiCalls();
      await page.goto(PR_CHECKS);
      await waitFor(async () => (await state(page)).select > 0, { message: 'No toggles on the Checks tab.' });
      await sleep(2000);
      const list = await suites(page);
      const actions = list.filter(s => s.actions), others = list.filter(s => !s.actions);
      note(`suites ${list.length}: Actions ${actions.length} with toggle ${actions.filter(s => s.toggle).length}; other CI ${others.length} (${others.map(s => s.name).join(', ')}) with toggle ${others.filter(s => s.toggle).length}; API requests ${apiCalls() - before}`);
      expect(actions.length && actions.every(s => s.toggle) && others.every(s => !s.toggle), 'Toggles on the wrong suites.');
      expect(apiCalls() === before, 'Requests before any action.');
    });

    await scenario(16, 'PR Checks: the toggle selects without opening or closing the suite; the failed Lint run shows its failed job', async note => {
      const openBefore = (await suites(page)).map(s => s.open);
      const lint = (await toggles(page)).find(t => /Lint/.test(t.label));
      expect(lint, 'No Lint toggle.');
      await scrollToNode(page, lint.node);
      await clickNode(page, lint.node);
      await waitFor(async () => (await state(page)).listbar === 1, { message: 'No bar.' });
      const openAfter = (await suites(page)).map(s => s.open);
      note(`suites open/closed unchanged: ${JSON.stringify(openBefore) === JSON.stringify(openAfter)}; bar: ${((await extensionText(page)).listbar ?? '').split('\n')[0]}`);
      expect(JSON.stringify(openBefore) === JSON.stringify(openAfter), 'The click opened or closed a suite.');
      await click(page, { text: 'Previous success' });
      const text = await panelWait(page, t => DONE.test(t));
      note(text.panel.split('\n').slice(0, 16).join(' / ').slice(0, 500));
      expect(/fail/i.test(text.panel), 'No failure shown for the failed run.');
      await shot(page, '16-pr-checks-failed.png', { role: 'panel', above: 120, below: 20 });
    });

    await scenario(17, 'PR Checks: two runs, then Compare', async note => {
      await click(page, { label: 'Clear the RunDiff selection' });
      const list = await toggles(page);
      await clickNode(page, list.find(t => /Dev/.test(t.label)).node);
      await clickNode(page, list.find(t => /Prod/.test(t.label)).node);
      await waitFor(async () => /Compare/.test((await extensionText(page)).listbar ?? ''), { message: 'No Compare.' });
      await click(page, { text: 'Compare' });
      const text = await panelWait(page, t => DONE.test(t));
      note(text.panel.split('\n').slice(0, 10).join(' / ').slice(0, 300));
      expect(/Baseline run/.test(text.panel), 'No pair result.');
      await click(page, { label: 'Clear the RunDiff selection' });
    });

    await scenario(18, 'Own PR: Conversation, then the Checks tab by SPA navigation adds toggles; leaving removes them', async note => {
      await page.goto(OWN_PR);
      await sleep(1500);
      let s = await state(page);
      note(`Conversation tab: toggles ${s.select}, bar ${s.listbar} (the Conversation tab is not decorated)`);
      await clickPageLink(page, 'a[href$="/pull/38/checks"]');
      await waitFor(async () => (await page.evaluate('location.pathname')).endsWith('/checks'), { message: 'Did not reach Checks.' });
      await waitFor(async () => (await state(page)).select > 0, { message: 'No toggles after SPA navigation.' });
      s = await state(page);
      note(`Checks tab: toggles ${s.select}`);
      await clickPageLink(page, 'a[href$="/pull/38/commits"]');
      await waitFor(async () => !(await page.evaluate('location.pathname')).endsWith('/checks'), { message: 'Did not leave Checks.' });
      await sleep(1500);
      s = await state(page);
      note(`Commits tab: toggles ${s.select}, bar ${s.listbar}, panel ${s.panel}`);
      expect(!s.select && !s.listbar && !s.panel, 'UI left behind.');
    });

    await scenario(14, 'No console errors from the extension', async note => {
      // GitHub's own page logs (the repository is also called rundiff) are not the extension's.
      const own = browser.consoleErrors.filter(line => line.includes(browser.extensionId) || /chrome-extension:|service worker|replay:|attach:/i.test(line));
      note(own.length ? own.join(' | ').slice(0, 400) : 'none');
      expect(!own.length, 'Extension errors.');
    });
  } finally {
    await writeFile(path.join(OUT, 'report.json'), JSON.stringify({ browser: version.product, extensionId: browser.extensionId, results }, null, 2));
    await browser.close();
  }
  const failed = results.filter(r => r.status === 'fail').length;
  console.log(`\n${results.length - failed} of ${results.length} passed. Report: ${path.join(OUT, 'report.json')}`);
  if (failed) process.exitCode = 1;
}

main().catch(error => { console.error(error); process.exitCode = 1; });
