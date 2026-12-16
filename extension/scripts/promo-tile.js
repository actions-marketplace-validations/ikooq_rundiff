/**
 * Chrome Web Store promo images, drawn from HTML and CSS in a temporary
 * headless Chrome profile, so they can be regenerated after a design change.
 *
 * --size tile     small promo tile, 440×280. The chart is a decoration (no
 *                 numbers, no data claims).
 * --size marquee  marquee, 1400×560. Shows a crop of the real store
 *                 screenshot store/1-earlier-runs.png (run it after
 *                 store-screenshots.js); nothing in the crop is edited.
 *
 * No GitHub logo or GitHub colors are used.
 *
 * Usage: node extension/scripts/promo-tile.js [--size tile|marquee] [--out <file.png>]
 */
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, openPage, sleep } from './cdp.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback) => { const index = args.indexOf(`--${name}`); return index >= 0 ? args[index + 1] : fallback; };
const STORE = path.join(HERE, '..', '..', 'docs', 'extension', 'store');
const SIZES = { tile: [440, 280], marquee: [1400, 560] };
const SIZE = option('size', 'tile');
if (!SIZES[SIZE]) throw new Error(`Unknown --size ${SIZE}; use tile or marquee.`);
const [WIDTH, HEIGHT] = SIZES[SIZE];
const OUT = path.resolve(option('out', path.join(STORE, `promo-${WIDTH}x${HEIGHT}.png`)));

/** The RunDiff panel inside store/1-earlier-runs.png (1280×800), in its pixels. */
const PANEL_CROP = { x: 288, y: 126, width: 961, height: 528 };

/** Bar lengths in percent of the track: five earlier runs, then this run. Decorative. */
const BARS = [78, 84, 72, 88, 80, 58];

const BASE_CSS = `
  * { box-sizing: border-box; margin: 0; }
  html, body { width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; }
  body { font-family: "Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif; color: #f0fdfa;
    background: radial-gradient(120% 140% at 0% 0%, #134e4a 0%, #0b2f2c 45%, #0a1416 100%); position: relative; }`;

async function marqueeHtml() {
  const icon = (await readFile(path.join(HERE, '..', 'icons', 'icon-128.png'))).toString('base64');
  const shot = (await readFile(path.join(STORE, '1-earlier-runs.png'))).toString('base64');
  const frameWidth = 800;
  const scale = frameWidth / PANEL_CROP.width;
  const frameHeight = Math.round(PANEL_CROP.height * scale);
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${BASE_CSS}
  .text { position: absolute; left: 64px; top: 0; bottom: 0; width: 470px; display: flex; flex-direction: column; justify-content: center; }
  .brand { display: flex; align-items: center; gap: 22px; }
  .brand img { width: 92px; height: 92px; border-radius: 20px; box-shadow: 0 0 0 1px rgba(94,234,212,0.35), 0 10px 30px rgba(0,0,0,0.4); }
  .name { font-size: 64px; font-weight: 700; letter-spacing: -1px; line-height: 1; }
  .kind { font-size: 26px; font-weight: 600; color: #5eead4; margin-top: 10px; }
  .line { margin-top: 40px; font-size: 32px; line-height: 42px; font-weight: 500; color: #ccfbf1; }
  .foot { margin-top: 34px; font-size: 19px; color: #99f6e4; opacity: 0.85; }
  .frame { position: absolute; right: 56px; top: ${Math.round((HEIGHT - frameHeight) / 2)}px; width: ${frameWidth}px; height: ${frameHeight}px; overflow: hidden;
    border-radius: 14px; box-shadow: 0 0 0 1px rgba(94,234,212,0.35), 0 24px 60px rgba(0,0,0,0.55); background: #fff; }
  .frame img { position: absolute; left: ${-PANEL_CROP.x * scale}px; top: ${-PANEL_CROP.y * scale}px; width: ${1280 * scale}px; height: ${800 * scale}px; }
  .fade { position: absolute; left: 0; right: 0; bottom: 0; height: 70px; background: linear-gradient(rgba(255,255,255,0), #fff); }
  </style></head><body>
  <div class="text">
    <div class="brand"><img alt="" src="data:image/png;base64,${icon}"><div><div class="name">RunDiff</div><div class="kind">GitHub Actions Inspector</div></div></div>
    <p class="line">See what changed in a CI run, right on the run page.</p>
    <p class="foot">Open source · No sign-in · Public repositories</p>
  </div>
  <div class="frame"><img alt="" src="data:image/png;base64,${shot}"><div class="fade"></div></div>
  </body></html>`;
}

async function tileHtml() {
  const icon = (await readFile(path.join(HERE, '..', 'icons', 'icon-128.png'))).toString('base64');
  const bars = BARS.map((width, i) => `<div class="row${i === BARS.length - 1 ? ' current' : ''}"><div class="bar" style="width:${width}%"></div></div>`).join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${BASE_CSS}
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
    await page.call('Page.setDocumentContent', { frameId: frameTree.frame.id, html: await (SIZE === 'marquee' ? marqueeHtml() : tileHtml()) });
    await sleep(500);
    const { data } = await page.call('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: 1 } });
    const bytes = Buffer.from(data, 'base64');
    const size = { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
    if (size.width !== WIDTH || size.height !== HEIGHT) throw new Error(`Image is ${size.width}×${size.height}, expected ${WIDTH}×${HEIGHT}.`);
    await mkdir(path.dirname(OUT), { recursive: true });
    await writeFile(OUT, bytes);
    console.log(`${OUT}  ${size.width}×${size.height}  ${(bytes.length / 1024).toFixed(0)} KiB`);
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exit(1); });
