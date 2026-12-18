/**
 * Records a real demo of the RunDiff browser extension: a temporary Chrome
 * profile with the built extension (extension/dist/chromium), real public runs,
 * GitHub API answers fetched through `gh` (the same replay as browser-qa.js).
 * Frames are screenshots taken about ten times a second with their own
 * timestamps, so the video plays at real speed; nothing on screen is edited.
 * (The DevTools screencast stalled the extension's replayed requests.)
 *
 *   node extension/scripts/build.js
 *   node docs/growth/demo/record-extension.mjs --out <dir> [--run <url>] [--probe]
 *
 * --probe prints the panel text and records nothing.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { click, extensionText, findInExtension, newPage, scrollToNode, sleep, startBrowser, waitForPanel } from '../../../extension/scripts/qa-helpers.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const OUT = path.resolve(option('out', path.join(os.tmpdir(), 'rundiff-demo')));
const RUN = option('run', 'https://github.com/rust-lang/rust-analyzer/actions/runs/41367183126');
const PROBE = args.includes('--probe');
const W = 1280, H = 800;
const DONE = /Open full investigation|Retry|could not/i;

const browser = await startBrowser({ dist: path.join(HERE, '../../../extension/dist/chromium'), fixtures: path.join(os.tmpdir(), 'rundiff-qa-fixtures'), mode: 'gh', width: W, height: H });
const page = await newPage(browser, { width: W, height: H });
const frames = [];
const marks = [];
const mark = label => { marks.push({ label, t: Date.now() / 1000 }); console.log('mark', label); };
browser.on(m => {
  if (m.sessionId !== page.sessionId || m.method !== 'Page.screencastFrame') return;
  frames.push({ data: m.params.data, t: m.params.metadata.timestamp });
  page.call('Page.screencastFrameAck', { sessionId: m.params.sessionId }).catch(() => {});
});
try {
  await page.goto(RUN, { waitMs: 2000 });
  let recording = !PROBE;
  const shooter = (async () => { while (recording) { const t0 = Date.now() / 1000; try { const { data } = await page.call('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); frames.push({ data, t: t0 }); } catch {} await sleep(90); } })();
  mark('run page');
  await sleep(2500);
  const button = await findInExtension(page, { label: 'Analyze with RunDiff' }) ?? await findInExtension(page, { text: 'Analyze with RunDiff' });
  if (button) await scrollToNode(page, button);
  await sleep(1200);
  mark('click');
  await click(page, { label: 'Analyze with RunDiff' }).catch(() => click(page, { text: 'Analyze with RunDiff' }));
  const text = await waitForPanel(page, t => DONE.test(t), { onWait: () => browser.adoptWorkers() });
  mark('panel');
  if (PROBE) { console.log(text.panel); }
  await page.evaluate(`(() => { const h = document.querySelector('[data-rundiff="panel"]'); h && window.scrollTo({ top: h.getBoundingClientRect().top + scrollY - 70, behavior: 'smooth' }); })()`);
  await sleep(5000);
  mark('scroll');
  await page.evaluate(`window.scrollBy({ top: 360, behavior: 'smooth' })`);
  await sleep(5000);
  mark('end');
  if (!PROBE) {
    recording = false; await shooter;
    await mkdir(OUT, { recursive: true });
    for (const [i, f] of frames.entries()) await writeFile(path.join(OUT, `f${String(i).padStart(5, '0')}.jpg`), Buffer.from(f.data, 'base64'));
    const list = frames.map((f, i) => `file 'f${String(i).padStart(5, '0')}.jpg'\nduration ${Math.max(0.02, ((frames[i + 1]?.t ?? f.t + 1) - f.t)).toFixed(3)}`).join('\n');
    await writeFile(path.join(OUT, 'frames.txt'), `${list}\nfile 'f${String(frames.length - 1).padStart(5, '0')}.jpg'\n`);
    await writeFile(path.join(OUT, 'marks.json'), JSON.stringify({ start: frames[0]?.t, marks }, null, 2));
    await page.screenshot(path.join(OUT, 'last.png'));
    console.log(`${frames.length} frames → ${OUT}`);
  }
} finally {
  if (browser.consoleErrors.length) console.log('console:', browser.consoleErrors.slice(0, 5));
  await browser.close();
}
