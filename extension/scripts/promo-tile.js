/**
 * The Chrome Web Store small promo tile (440×280 PNG), drawn from HTML and
 * CSS in a temporary headless Chrome profile, so it can be regenerated after
 * a design change. The chart is a decoration (no numbers, no data claims);
 * no GitHub logo or GitHub colors are used.
 *
 * Usage: node extension/scripts/promo-tile.js [--out docs/extension/store/promo-440x280.png]
 */
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, openPage, sleep } from './cdp.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const index = args.indexOf('--out');
const OUT = path.resolve(index >= 0 ? args[index + 1] : path.join(HERE, '..', '..', 'docs', 'extension', 'store', 'promo-440x280.png'));
const WIDTH = 440;
const HEIGHT = 280;

/** Bar lengths in percent of the track: five earlier runs, then this run. Decorative. */
const BARS = [78, 84, 72, 88, 80, 58];

async function html() {
  const icon = (await readFile(path.join(HERE, '..', 'icons', 'icon-128.png'))).toString('base64');
  const bars = BARS.map((width, i) => `<div class="row${i === BARS.length - 1 ? ' current' : ''}"><div class="bar" style="width:${width}%"></div></div>`).join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; margin: 0; }
  html, body { width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; }
  body { font-family: "Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif; color: #f0fdfa;
    background: radial-gradient(120% 140% at 0% 0%, #134e4a 0%, #0b2f2c 45%, #0a1416 100%); position: relative; }
  .brand { position: absolute; left: 28px; top: 30px; display: flex; align-items: center; gap: 14px; }
  .brand img { width: 56px; height: 56px; border-radius: 12px; box-shadow: 0 0 0 1px rgba(94,234,212,0.35), 0 6px 18px rgba(0,0,0,0.35); }
  .name { font-size: 34px; font-weight: 700; letter-spacing: -0.5px; line-height: 1; }
  .kind { font-size: 15px; font-weight: 600; color: #5eead4; margin-top: 6px; letter-spacing: 0.1px; }
  .line { position: absolute; left: 28px; top: 112px; font-size: 17px; line-height: 23px; font-weight: 500; color: #ccfbf1; width: 230px; }
  .chart { position: absolute; left: 268px; top: 100px; width: 148px; display: grid; gap: 7px; padding: 14px 14px 14px 12px;
    background: rgba(255,255,255,0.06); border: 1px solid rgba(94,234,212,0.25); border-radius: 10px; }
  .row { height: 10px; border-radius: 3px; background: rgba(255,255,255,0.07); position: relative; }
  .bar { height: 100%; border-radius: 3px; background: rgba(167,139,250,0.55); border: 1px solid #a78bfa; }
  .row.current .bar { background: #2dd4bf; border-color: #2dd4bf; }
  .median { position: absolute; top: 9px; bottom: 9px; left: calc(12px + (148px - 26px) * 0.81); border-left: 2px dashed #c4b5fd; }
  .foot { position: absolute; left: 28px; bottom: 24px; font-size: 12px; color: #99f6e4; opacity: 0.85; }
  </style></head><body>
  <div class="brand"><img alt="" src="data:image/png;base64,${icon}"><div><div class="name">RunDiff</div><div class="kind">GitHub Actions Inspector</div></div></div>
  <p class="line">See what changed in a CI run, right on the run page.</p>
  <div class="chart">${bars}<div class="median"></div></div>
  <p class="foot">Open source · No sign-in · Public repositories</p>
  </body></html>`;
}

async function main() {
  const browser = await launch({ headless: true, width: WIDTH, height: HEIGHT });
  try {
    const page = await openPage(browser);
    await page.call('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
    const { frameTree } = await page.call('Page.getFrameTree');
    await page.call('Page.setDocumentContent', { frameId: frameTree.frame.id, html: await html() });
    await sleep(500);
    const { data } = await page.call('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: 1 } });
    const bytes = Buffer.from(data, 'base64');
    const size = { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
    if (size.width !== WIDTH || size.height !== HEIGHT) throw new Error(`Tile is ${size.width}×${size.height}, expected ${WIDTH}×${HEIGHT}.`);
    await mkdir(path.dirname(OUT), { recursive: true });
    await writeFile(OUT, bytes);
    console.log(`${OUT}  ${size.width}×${size.height}  ${(bytes.length / 1024).toFixed(0)} KiB`);
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exit(1); });
