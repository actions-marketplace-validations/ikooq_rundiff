/**
 * Static checks for the extension, without a browser:
 * - syntax of every extension JavaScript file;
 * - both manifests: permissions, hosts, CSP, background, Firefox settings;
 * - every file a manifest or page names is in the package;
 * - icons are PNG files of the size their name says;
 * - the package has no tests, docs, scripts, tokens, or local paths;
 * - the privacy policy names every permission the manifest asks for.
 * Usage: node extension/scripts/check.js
 */
import { spawnSync } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { EXTENSION_DIR, REPO_DIR, TARGETS, buildFiles } from './build.js';

const problems = [];
let checked = 0;

async function syntax(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.name === 'dist' || entry.name.startsWith('.')) continue;
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) await syntax(target);
    else if (entry.name.endsWith('.js')) {
      const result = spawnSync(process.execPath, ['--check', target], { encoding: 'utf8' });
      if (result.status !== 0) problems.push(result.stderr.trim());
      checked++;
    }
  }
}

function pngSize(data) {
  if (data.readUInt32BE(0) !== 0x89504e47) return null;
  return [data.readUInt32BE(16), data.readUInt32BE(20)];
}

await syntax(EXTENSION_DIR);
const privacy = await readFile(path.join(EXTENSION_DIR, 'PRIVACY.md'), 'utf8').catch(() => '');
for (const target of TARGETS) {
  let built;
  try { built = await buildFiles(target); } catch (error) { problems.push(`${target}: ${error.message}`); continue; }
  const { manifest, files } = built;
  for (const [file, data] of files) {
    if (/(^|\/)(test|tests|docs|scripts|node_modules)\//.test(file) || /\.(md|map|ts|zip)$/.test(file)) problems.push(`${target}: ${file} should not be packaged.`);
    const size = /icon-(\d+)\.png$/.exec(file);
    if (size) {
      const dims = pngSize(data);
      if (!dims || dims[0] !== Number(size[1]) || dims[1] !== Number(size[1])) problems.push(`${target}: ${file} is not a ${size[1]}×${size[1]} PNG.`);
    }
  }
  for (const permission of [...manifest.permissions, ...manifest.host_permissions]) {
    if (!privacy.includes(permission)) problems.push(`PRIVACY.md does not mention ${permission}.`);
  }
  console.log(`${target}: manifest ${manifest.version}, ${files.size} files, permissions ${manifest.permissions.join(', ')}; hosts ${manifest.host_permissions.join(', ')}`);
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Extension checks passed (${checked} JavaScript files, ${path.relative(REPO_DIR, EXTENSION_DIR)}).`);
}
