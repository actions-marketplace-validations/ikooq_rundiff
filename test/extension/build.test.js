import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { ALLOWED_HOSTS, ALLOWED_PERMISSIONS, GECKO_ID, buildFiles, checkManifest, digest, manifestFor } from '../../extension/scripts/build.js';
import { zip } from '../../extension/scripts/package.js';

const base = JSON.parse(await readFile(new URL('../../extension/manifest.json', import.meta.url), 'utf8'));
const chromium = await buildFiles('chromium');
const firefox = await buildFiles('firefox');

test('both manifests pass their checks and ask only for the allowed permissions', () => {
  assert.deepEqual(checkManifest(chromium.manifest, 'chromium'), []);
  assert.deepEqual(checkManifest(firefox.manifest, 'firefox'), []);
  assert.deepEqual(chromium.manifest.permissions, ['storage', 'contextMenus']);
  assert.deepEqual(chromium.manifest.host_permissions, ['https://github.com/*', 'https://api.github.com/*']);
  for (const manifest of [chromium.manifest, firefox.manifest]) {
    assert.ok(manifest.permissions.every(item => ALLOWED_PERMISSIONS.includes(item)));
    assert.ok(manifest.host_permissions.every(item => ALLOWED_HOSTS.includes(item)));
    assert.equal(manifest.web_accessible_resources, undefined);
    assert.equal(manifest.content_scripts.length, 1);
    assert.deepEqual(manifest.content_scripts[0].matches, ['https://github.com/*']);
  }
});

test('the Firefox manifest has its own background and settings, from the same source', () => {
  assert.deepEqual(firefox.manifest.background, { scripts: ['background/service-worker.js'], type: 'module' });
  assert.equal(firefox.manifest.browser_specific_settings.gecko.id, GECKO_ID);
  assert.deepEqual(firefox.manifest.browser_specific_settings.gecko.data_collection_permissions, { required: ['none'] });
  assert.equal(firefox.manifest.minimum_chrome_version, undefined);
  assert.equal(chromium.manifest.background.service_worker, 'background/service-worker.js');
  assert.deepEqual([...firefox.files.keys()], [...chromium.files.keys()]);
});

test('manifest checks catch broad or risky settings', () => {
  const bad = structuredClone(base);
  bad.permissions.push('tabs', 'cookies');
  bad.host_permissions.push('<all_urls>');
  bad.web_accessible_resources = [{ resources: ['*'], matches: ['<all_urls>'] }];
  bad.content_security_policy.extension_pages = "script-src 'self' 'unsafe-eval'";
  const problems = checkManifest(manifestFor('chromium', bad), 'chromium').join(' ');
  for (const word of ['tabs', 'cookies', '<all_urls>', 'web-accessible', 'unsafe']) assert.match(problems, new RegExp(word));
});

test('the package holds only what the manifest and pages load', () => {
  const names = [...chromium.files.keys()];
  assert.ok(names.includes('manifest.json'));
  assert.ok(names.includes('content/content.js'));
  assert.ok(names.includes('lib/github/client.js'));
  assert.ok(!names.some(name => /test|docs\/|scripts\/|\.md$|README|PRIVACY|node_modules|content\/main\.js/.test(name)), names.join(', '));
  assert.ok(!names.some(name => name.startsWith('lib/ui/app') || name.startsWith('lib/ui/replay')), 'the web page views are not packaged');
});

test('every module import resolves inside the package, and nothing loads remote code', () => {
  for (const [name, data] of chromium.files) {
    if (!name.endsWith('.js')) continue;
    const source = data.toString('utf8');
    assert.doesNotMatch(source, /\beval\s*\(|new Function\s*\(|\bimport\s*\(/, name);
    for (const match of source.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)) {
      const target = new URL(match[1], `file:///pkg/${name}`).pathname.slice('/pkg/'.length);
      assert.ok(chromium.files.has(target), `${name} imports missing ${match[1]}`);
    }
  }
});

test('the content script is one classic script that compiles, with the styles inlined', () => {
  const source = chromium.files.get('content/content.js').toString('utf8');
  assert.doesNotThrow(() => new vm.Script(source));
  assert.doesNotMatch(source, /^\s*(import|export)\s/m);
  assert.match(source, /\.rd-panel/);
});

test('the build is reproducible', async () => {
  const again = await buildFiles('chromium');
  assert.equal(digest(again.files), digest(chromium.files));
  assert.ok(zip(again.files).equals(zip(chromium.files)));
});

test('archives keep manifest.json at the root', () => {
  const archive = zip(chromium.files);
  const names = [];
  for (let offset = archive.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])), at = archive.readUInt32LE(offset + 16), end = offset; at < end;) {
    const length = archive.readUInt16LE(at + 28);
    names.push(archive.subarray(at + 46, at + 46 + length).toString('utf8'));
    at += 46 + length + archive.readUInt16LE(at + 30) + archive.readUInt16LE(at + 32);
  }
  assert.ok(names.includes('manifest.json'));
  assert.deepEqual(names, [...chromium.files.keys()]);
});
