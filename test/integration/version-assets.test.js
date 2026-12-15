import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { versionAssets } from '../../scripts/version-assets.js';

const root = fileURLToPath(new URL('../../', import.meta.url));

async function copySite(t) {
  const dist = await mkdtemp(path.join(tmpdir(), 'rundiff-'));
  t.after(() => rm(dist, { recursive: true, force: true }));
  for (const name of ['src', 'styles', 'index.html']) await cp(path.join(root, name), path.join(dist, name), { recursive: true });
  return dist;
}

/** Follow every relative .js reference the way a browser would, from the page. */
async function moduleGraph(dist) {
  const html = await readFile(path.join(dist, 'index.html'), 'utf8');
  const entry = html.match(/src="(\.\/src\/main\.js[^"]*)"/)[1];
  const base = 'https://example.test/rundiff/';
  const seen = new Set();
  const queue = [new URL(entry, base).href];
  while (queue.length) {
    const href = queue.pop();
    if (seen.has(href)) continue;
    seen.add(href);
    const source = await readFile(path.join(dist, new URL(href).pathname.replace('/rundiff/', '')), 'utf8');
    for (const [, target] of source.matchAll(/\bfrom\s*['"](\.[^'"]+)['"]/g)) queue.push(new URL(target, href).href);
  }
  return { html, seen };
}

test('every module and stylesheet in the built site shares one version', async t => {
  const dist = await copySite(t);
  const version = await versionAssets(dist);
  assert.match(version, /^[a-f0-9]{12}$/);
  const { html, seen } = await moduleGraph(dist);
  assert.ok(html.includes(`./styles/app.css?v=${version}"`));
  assert.ok([...seen].every(href => new URL(href).search === `?v=${version}`));
  // The theme script runs before the page is drawn, as a plain script outside the module graph.
  const plain = [...html.matchAll(/<script src="(\.\/src\/[^"]+)"><\/script>/g)].map(match => match[1]);
  assert.deepEqual(plain, [`./src/theme-init.js?v=${version}`]);
  // One URL per module: two queries for one file would run it twice.
  const modules = (await readdir(path.join(dist, 'src'), { recursive: true })).filter(name => name.endsWith('.js'));
  assert.equal(seen.size + plain.length, modules.length);
});

test('the version is stable for the same files and changes with any module', async t => {
  const [first, second, changed] = await Promise.all([copySite(t), copySite(t), copySite(t)]);
  const file = path.join(changed, 'src/github/previous.js');
  await writeFile(file, `${await readFile(file, 'utf8')}\n// changed\n`);
  const versions = await Promise.all([first, second, changed].map(versionAssets));
  assert.equal(versions[0], versions[1]);
  assert.notEqual(versions[0], versions[2]);
});

test('text that only looks like a path is left alone', async t => {
  const dist = await copySite(t);
  const file = path.join(dist, 'src/note.js');
  await writeFile(file, "export const note = 'from ./src/main.js';\nimport './main.js';\n");
  const version = await versionAssets(dist);
  assert.equal(await readFile(file, 'utf8'), `export const note = 'from ./src/main.js';\nimport './main.js?v=${version}';\n`);
});
