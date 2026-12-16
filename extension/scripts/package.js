/**
 * Builds both packages and writes deterministic ZIP archives:
 *   extension/dist/rundiff-extension-chrome-<version>.zip   (Chrome and Edge)
 *   extension/dist/rundiff-extension-firefox-<version>.zip
 * manifest.json is at the root of each archive. Entries are sorted and carry a
 * fixed date, so the same source gives the same bytes and the same SHA-256.
 * The sums are written to extension/dist/SHA256SUMS.txt.
 * Usage: node extension/scripts/package.js
 */
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';
import { DIST_DIR, REPO_DIR, build, buildFiles } from './build.js';

const ARCHIVES = { chromium: 'chrome', firefox: 'firefox' };
// 1980-01-01 00:00, the earliest DOS date.
const DOS_TIME = 0;
const DOS_DATE = (0 << 9) | (1 << 5) | 1;

/** A ZIP archive of `files` (a sorted Map of path to Buffer). */
export function zip(files) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, data] of files) {
    const nameBytes = Buffer.from(name, 'utf8');
    const compressed = deflateRawSync(data, { level: 9 });
    const useDeflate = compressed.length < data.length;
    const body = useDeflate ? compressed : data;
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(useDeflate ? 8 : 0, 8); local.writeUInt16LE(DOS_TIME, 10); local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(body.length, 18); local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26); local.writeUInt16LE(0, 28);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(useDeflate ? 8 : 0, 10); central.writeUInt16LE(DOS_TIME, 12); central.writeUInt16LE(DOS_DATE, 14);
    central.writeUInt32LE(crc, 16); central.writeUInt32LE(body.length, 20); central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28); central.writeUInt32LE(0o100644 << 16 >>> 0, 38); central.writeUInt32LE(offset, 42);
    locals.push(local, nameBytes, body);
    centrals.push(central, nameBytes);
    offset += local.length + nameBytes.length + body.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.size, 8); end.writeUInt16LE(files.size, 10);
  end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

export async function packageAll() {
  await build({ quiet: true });
  await mkdir(DIST_DIR, { recursive: true });
  const lines = [];
  const results = [];
  for (const [target, label] of Object.entries(ARCHIVES)) {
    const { manifest, files } = await buildFiles(target);
    const archive = zip(files);
    const name = `rundiff-extension-${label}-${manifest.version}.zip`;
    await writeFile(path.join(DIST_DIR, name), archive);
    const sha256 = createHash('sha256').update(archive).digest('hex');
    lines.push(`${sha256}  ${name}`);
    results.push({ name, sha256, bytes: archive.length, files: files.size });
    console.log(`${name}: ${files.size} files, ${(archive.length / 1024).toFixed(1)} KiB, sha256 ${sha256}`);
  }
  await writeFile(path.join(DIST_DIR, 'SHA256SUMS.txt'), `${lines.join('\n')}\n`);
  console.log(`Written to ${path.relative(REPO_DIR, DIST_DIR).split(path.sep).join('/')}/ with SHA256SUMS.txt`);
  return results;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  packageAll().catch(error => { console.error(error.message); process.exitCode = 1; });
}
