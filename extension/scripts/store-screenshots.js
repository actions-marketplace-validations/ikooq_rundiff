/**
 * Store screenshots (1280×800 PNG) from real public runs, made with the same
 * temporary-profile browser as browser-qa.js. Each scene is rendered at
 * 1600×1000 CSS pixels and captured at scale 0.8, so the image is exactly
 * 1280×800 and shows more of the panel. Nothing is edited after capture.
 *
 * Usage:
 *   node extension/scripts/build.js
 *   node extension/scripts/store-screenshots.js [--out docs/extension/store] [--fixtures <dir>] [--browser chrome|edge]
 */
import { mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { click, newPage, sleep, startBrowser, waitForPanel } from './qa-helpers.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback) => { const index = args.indexOf(`--${name}`); return index >= 0 ? args[index + 1] : fallback; };
const OUT = path.resolve(option('out', path.join(HERE, '..', '..', 'docs', 'extension', 'store')));
const FIXTURES = path.resolve(option('fixtures', path.join(os.tmpdir(), 'rundiff-qa-fixtures')));
const DIST = path.join(HERE, '..', 'dist', 'chromium');
const WIDTH = 1600;
const HEIGHT = 1000;
const SCALE = 0.8;

const RUN = 'https://github.com/ikooq/rundiff/actions/runs/49722476415';
const OTHER_RUN = 'https://github.com/ikooq/rundiff/actions/runs/49734257543';
const FAILED_RUN = 'https://github.com/nodejs/node/actions/runs/49684144908';
const DONE = /Open full investigation|Retry|could not/i;

async function prepare(browser, scheme) {
  const page = await newPage(browser, { width: WIDTH, height: HEIGHT, colorScheme: scheme });
  return page;
}

async function analyze(browser, page, url, mode = null) {
  await page.goto(url, { waitMs: 1500 });
  await click(page, { label: 'Analyze with RunDiff' });
  const wait = () => waitForPanel(page, t => DONE.test(t), { onWait: () => browser.adoptWorkers() });
  await wait();
  if (mode) {
    await click(page, { text: mode });
    await sleep(300);
    await wait();
  }
}

/** Scroll so the repository tabs sit at the top, drop focus rings, and capture 1280×800. */
async function capture(page, file, { offset = 4 } = {}) {
  await page.evaluate(`(() => {
    // The repository tabs (Code, Issues, Actions…) give context; GitHub's global header with its logo stays out.
    const header = document.querySelector('nav[aria-label="Repository"]') ?? document.querySelector('page-header') ?? document.querySelector('main');
    window.scrollTo(0, Math.max(0, header.getBoundingClientRect().top + scrollY - ${offset}));
    document.activeElement?.blur?.();
  })()`);
  await page.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: WIDTH - 2, y: HEIGHT - 2 });
  await sleep(400);
  const scrollY = await page.evaluate('scrollY');
  const { data } = await page.call('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: scrollY, width: WIDTH, height: HEIGHT, scale: SCALE } });
  const target = path.join(OUT, file);
  await writeFile(target, Buffer.from(data, 'base64'));
  const bytes = Buffer.from(data, 'base64');
  const size = { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  if (size.width !== WIDTH * SCALE || size.height !== HEIGHT * SCALE) throw new Error(`${file}: ${size.width}×${size.height}, expected 1280×800.`);
  console.log(`${file}  ${size.width}×${size.height}  ${(bytes.length / 1024).toFixed(0)} KiB`);
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await startBrowser({ browser: option('browser', 'chrome'), dist: DIST, fixtures: FIXTURES });
  try {
    // 1. Earlier runs, light theme.
    let page = await prepare(browser, 'light');
    await analyze(browser, page, RUN);
    await capture(page, '1-earlier-runs.png');

    // 2. A failed public run: what failed first.
    await analyze(browser, page, FAILED_RUN);
    await capture(page, '2-failed-run.png');

    // 3. Saved baseline: save one run, compare another with it.
    await analyze(browser, page, RUN);
    await click(page, { text: 'Set as baseline' });
    await waitForPanel(page, t => /This run is the baseline/.test(t));
    await analyze(browser, page, OTHER_RUN, 'Saved baseline');
    await capture(page, '3-saved-baseline.png');
    await click(page, { label: 'Clear the saved baseline' });
    await page.close();

    // 4. Previous success, dark theme.
    page = await prepare(browser, 'dark');
    await analyze(browser, page, RUN, 'Previous success');
    await capture(page, '4-previous-success-dark.png');

    // 5. Earlier runs on a failed run, dark theme.
    await analyze(browser, page, FAILED_RUN);
    await capture(page, '5-failed-run-dark.png');
    await page.close();
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exit(1); });
