import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = async file => (await readFile(path.join(root, file), 'utf8')).replaceAll('\r\n', '\n');
const SITE = 'https://ikooq.github.io/rundiff/';
const content = (html, attribute, name) => html.match(new RegExp(`<meta ${attribute}="${name}" content="([^"]*)">`))?.[1] ?? null;

test('a shared link to the page shows its title, description, and card', async () => {
  const html = await read('index.html');
  assert.match(html, new RegExp(`<link rel="canonical" href="${SITE}">`));
  assert.equal(content(html, 'property', 'og:url'), SITE);
  assert.equal(content(html, 'property', 'og:type'), 'website');
  assert.equal(content(html, 'name', 'twitter:card'), 'summary_large_image');
  const description = content(html, 'name', 'description');
  assert.ok(description && description.length <= 160, 'search results show about 160 characters');
  for (const name of ['og:title', 'og:description', 'og:image:alt']) assert.ok(content(html, 'property', name), name);
  assert.ok(content(html, 'name', 'twitter:image:alt'));

  // The card is fetched by the sharing site, by absolute URL, from a file the build publishes.
  const image = content(html, 'property', 'og:image');
  assert.equal(content(html, 'name', 'twitter:image'), image);
  assert.ok(image.startsWith(`${SITE}assets/`), image);
  const png = await readFile(path.join(root, image.slice(SITE.length)));
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], 'a PNG file');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
  assert.equal(content(html, 'property', 'og:image:width'), '1200');
  assert.equal(content(html, 'property', 'og:image:height'), '630');
  assert.match(await read('scripts/build.js'), /\['src', 'styles', 'assets'\]/, 'the build copies assets/');
});

test('without JavaScript the page still says what it is, inside main, which the app replaces', async () => {
  const html = await read('index.html');
  const main = html.match(/<main id="app" tabindex="-1">([\s\S]*?)<\/main>/)?.[1];
  assert.ok(main, 'main has content');
  // Everything visible sits in noscript, so a running app never shows it next to its own heading.
  const outside = main.replace(/<noscript>[\s\S]*?<\/noscript>/, '').replace(/<!--[\s\S]*?-->/g, '').trim();
  assert.equal(outside, '');
  const noscript = main.match(/<noscript>([\s\S]*?)<\/noscript>/)[1];
  assert.equal((noscript.match(/<h1>/g) ?? []).length, 1);
  assert.match(noscript, /needs JavaScript/);
  assert.equal((html.match(/<noscript>/g) ?? []).length, 1);
});
