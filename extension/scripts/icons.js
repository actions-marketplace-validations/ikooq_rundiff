/**
 * Draws the toolbar and store icons (16, 32, 48, 128 px) into extension/icons
 * without any image library: a teal tile with a violet and a white timing bar,
 * the same mark as the panel's logo. Usage: node extension/scripts/icons.js
 */
import { writeFile } from 'node:fs/promises';
import { deflateSync, crc32 } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../icons/', import.meta.url));
const TILE = [15, 118, 110];
const BAR_A = [196, 181, 253];
const BAR_B = [255, 255, 255];

/** Signed distance to a rounded rectangle; negative inside. */
function roundedRect(x, y, left, top, width, height, radius) {
  const cx = left + width / 2, cy = top + height / 2;
  const qx = Math.abs(x - cx) - (width / 2 - radius), qy = Math.abs(y - cy) - (height / 2 - radius);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius;
}

function pixel(x, y, size) {
  // Shapes on a 16-unit grid; the 128 px store icon keeps 16 px of padding.
  const padding = size >= 128 ? 16 / 128 * 16 : 0;
  const scale = (16 - 2 * padding) / 16;
  const u = (x / size * 16 - padding) / scale, v = (y / size * 16 - padding) / scale;
  if (roundedRect(u, v, 0.5, 0.5, 15, 15, 3.5) > 0) return null;
  if (roundedRect(u, v, 3.25, 4.25, 6.5, 2.75, 1.375) <= 0) return BAR_A;
  if (roundedRect(u, v, 3.25, 9, 9.5, 2.75, 1.375) <= 0) return BAR_B;
  return TILE;
}

function render(size) {
  const samples = 4;
  const rows = [];
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 4);
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < samples; sy++) for (let sx = 0; sx < samples; sx++) {
        const color = pixel(x + (sx + 0.5) / samples, y + (sy + 0.5) / samples, size);
        if (color) { r += color[0]; g += color[1]; b += color[2]; a++; }
      }
      const offset = 1 + x * 4;
      if (a) { row[offset] = Math.round(r / a); row[offset + 1] = Math.round(g / a); row[offset + 2] = Math.round(b / a); }
      row[offset + 3] = Math.round(a / (samples * samples) * 255);
    }
    rows.push(row);
  }
  return png(size, Buffer.concat(rows));
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function png(size, raw) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4);
  header[8] = 8; header[9] = 6; header[10] = 0; header[11] = 0; header[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

for (const size of [16, 32, 48, 128]) {
  await writeFile(path.join(OUT, `icon-${size}.png`), render(size));
  console.log(`icons/icon-${size}.png`);
}
