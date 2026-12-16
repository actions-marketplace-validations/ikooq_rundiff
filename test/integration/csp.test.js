import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { HEADER_POLICY, META_POLICY } from '../../scripts/csp.js';
import { createServer } from '../../scripts/serve.js';
import { versionAssets } from '../../scripts/version-assets.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = async file => (await readFile(path.join(root, file), 'utf8')).replaceAll('\r\n', '\n');
const metaPolicies = html => [...html.matchAll(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]*)">/gi)].map(match => match[1]);

test('the policy allows only the page itself, api.github.com, and raw.githubusercontent.com, and nothing inline', () => {
  assert.equal(HEADER_POLICY, `${META_POLICY}; frame-ancestors 'none'`);
  assert.doesNotMatch(HEADER_POLICY, /unsafe-|\*|http:/);
  assert.match(META_POLICY, /(^|; )connect-src https:\/\/api\.github\.com https:\/\/raw\.githubusercontent\.com(;|$)/);
  assert.match(META_POLICY, /(^|; )script-src 'self'(;|$)/);
  assert.match(META_POLICY, /(^|; )object-src 'none'(;|$)/);
  // A <meta> policy cannot forbid framing; browsers ignore the directive there and warn.
  assert.doesNotMatch(META_POLICY, /frame-ancestors/);
});

test('index.html carries the policy before anything it governs', async () => {
  const html = await read('index.html');
  assert.deepEqual(metaPolicies(html), [META_POLICY]);
  const meta = html.indexOf('http-equiv="Content-Security-Policy"');
  assert.ok(html.indexOf('<meta charset="utf-8">') < meta, 'the charset comes first');
  for (const tag of ['<script', '<link', '<style']) {
    const first = html.indexOf(tag);
    assert.ok(first === -1 || meta < first, `the policy precedes the first ${tag}`);
  }
});

test('the page has nothing inline that the policy would block', async () => {
  const html = await read('index.html');
  for (const [, attributes, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    assert.match(attributes, /\ssrc="\.\/src\//, 'every script is a file of the page');
    assert.equal(body.trim(), '', 'no inline script');
  }
  assert.doesNotMatch(html, /<style\b|\sstyle=|\son[a-z]+=/i);
  // Scripts may set element.style properties, which a policy allows, but must not write
  // style attributes or markup, or evaluate strings.
  const sources = (await readdir(path.join(root, 'src'), { recursive: true })).filter(file => file.endsWith('.js'));
  assert.ok(sources.length > 20);
  for (const file of sources) {
    const source = await readFile(path.join(root, 'src', file), 'utf8');
    assert.doesNotMatch(source, /setAttribute\(\s*["']style["']|\.innerHTML\s*=|insertAdjacentHTML|new Function\(|\beval\(/, file);
  }
});

test('the built page keeps the same policy', async t => {
  const dist = await mkdtemp(path.join(tmpdir(), 'rundiff-csp-'));
  t.after(() => rm(dist, { recursive: true, force: true }));
  for (const name of ['src', 'styles', 'index.html']) await cp(path.join(root, name), path.join(dist, name), { recursive: true });
  await versionAssets(dist);
  const html = await readFile(path.join(dist, 'index.html'), 'utf8');
  assert.match(html, /main\.js\?v=[0-9a-f]{12}/);
  assert.deepEqual(metaPolicies(html), [META_POLICY]);
});

test('the local server sends the header and the page with the same policy', async t => {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  const response = await fetch(`http://127.0.0.1:${server.address().port}/`);
  assert.equal(response.headers.get('content-security-policy'), HEADER_POLICY);
  assert.deepEqual(metaPolicies(await response.text()), [META_POLICY]);
});
