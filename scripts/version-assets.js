import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const STATIC_IMPORT = /^(\s*(?:import|export)\b[^'"]*?\bfrom\s*|\s*import\s*)(['"])(\.{1,2}\/[^'"?#]+\.js)\2/gm;
const ASSET_LINK = /((?:src|href)=["'])(\.\/(?:src|styles)\/[^"'?#]+)(["'])/g;

async function listFiles(directory) {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  return entries.filter(entry => entry.isFile()).map(entry => path.join(entry.parentPath, entry.name)).sort();
}

/**
 * Give every module, stylesheet, and import in a built site one shared version.
 * GitHub Pages lets browsers keep files for ten minutes, so without this a new
 * page can load old modules. Servers ignore the query, so no old link breaks.
 */
export async function versionAssets(dist) {
  const files = [...await listFiles(path.join(dist, 'src')), ...await listFiles(path.join(dist, 'styles'))];
  const hash = createHash('sha256');
  const contents = new Map();
  for (const file of files) {
    const content = await readFile(file);
    contents.set(file, content);
    hash.update(path.relative(dist, file).split(path.sep).join('/')).update('\0').update(content).update('\0');
  }
  const version = hash.digest('hex').slice(0, 12);
  for (const [file, content] of contents) {
    if (!file.endsWith('.js')) continue;
    await writeFile(file, content.toString('utf8').replace(STATIC_IMPORT, (_, lead, quote, target) =>
      `${lead}${quote}${target}?v=${version}${quote}`));
  }
  const page = path.join(dist, 'index.html');
  const html = await readFile(page, 'utf8');
  await writeFile(page, html.replace(ASSET_LINK, (_, lead, target, quote) => `${lead}${target}?v=${version}${quote}`));
  return version;
}
