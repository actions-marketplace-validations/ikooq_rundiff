/**
 * Builds the extension into extension/dist/chromium and extension/dist/firefox.
 *
 * 1. Reads the entry modules and follows their static imports, including the
 *    web app's modules under src/.
 * 2. Checks each module: no dynamic import, eval, Function, import.meta,
 *    remote URL imports, or HTML strings written to the DOM.
 * 3. Copies only the modules that are imported: extension files keep their
 *    paths, src/<path> becomes lib/<path>.
 * 4. Rewrites relative imports to the new layout and checks each resolves.
 * 5. Bundles the content script into one classic script (content scripts
 *    cannot be modules), with the panel CSS inlined.
 * 6. Writes a manifest per browser and checks every file it names.
 * 7. Leaves out tests, documentation, scripts, and anything else not named.
 * 8. Scans the output for tokens, private keys, and local paths.
 *
 * The output depends only on the source files: same input, same bytes.
 * Usage: node extension/scripts/build.js [--quiet]
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const EXTENSION_DIR = fileURLToPath(new URL('../', import.meta.url));
export const REPO_DIR = path.resolve(EXTENSION_DIR, '..');
export const DIST_DIR = path.join(EXTENSION_DIR, 'dist');
export const TARGETS = ['chromium', 'firefox'];

/** ES modules loaded by extension pages and the worker. */
const MODULE_ENTRIES = ['background/service-worker.js', 'popup/popup.js', 'options/options.js'];
const CONTENT_ENTRY = 'content/main.js';
const CONTENT_OUTPUT = 'content/content.js';
const STATIC_FILES = ['popup/popup.html', 'popup/popup.css', 'options/options.html', 'options/options.css', 'styles/panel.css',
  'icons/icon-16.png', 'icons/icon-32.png', 'icons/icon-48.png', 'icons/icon-128.png'];
const VIRTUAL_STYLES = 'rundiff:styles';

export const ALLOWED_PERMISSIONS = Object.freeze(['storage', 'contextMenus']);
export const ALLOWED_HOSTS = Object.freeze(['https://github.com/*', 'https://api.github.com/*']);
export const GECKO_ID = 'rundiff-extension@ikooq.github.io';

const FORBIDDEN = [
  [/\bimport\s*\(/, 'dynamic import()'],
  [/\bimport\.meta\b/, 'import.meta'],
  [/\beval\s*\(/, 'eval()'],
  [/\bnew\s+Function\s*\(/, 'new Function()'],
  [/\.(?:innerHTML|outerHTML)\s*=/, 'HTML string assignment'],
  [/\binsertAdjacentHTML\s*\(/, 'insertAdjacentHTML()'],
  [/\bdocument\.write\s*\(/, 'document.write()'],
  [/\bfrom\s+['"](?:https?:)?\/\//, 'remote import'],
  [/setAttribute\(\s*['"]on[a-z]+['"]/, 'inline event handler'],
];

const SECRETS = [
  [/\bgh[pousr]_[A-Za-z0-9]{20,}/, 'GitHub token'],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}/, 'GitHub token'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key'],
  [/[A-Za-z]:\\\\?Users\\\\?[A-Za-z]/, 'local Windows path'],
  [/\/(?:home|Users)\/[a-z][a-z0-9_-]+\//, 'local home path'],
];

const IMPORT = /(^|\n)(\s*)import\s+([\s\S]*?)\s+from\s+(['"])([^'"]+)\4\s*;?/g;
const EXPORT_DECLARATION = /^export\s+(async\s+function\*?|function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)/gm;

const toPosix = value => value.split(path.sep).join('/');

/** Where a source file goes in the package. */
export function outputPath(absolute) {
  const relativeToExtension = toPosix(path.relative(EXTENSION_DIR, absolute));
  if (!relativeToExtension.startsWith('..')) return relativeToExtension;
  const relativeToSrc = toPosix(path.relative(path.join(REPO_DIR, 'src'), absolute));
  if (!relativeToSrc.startsWith('..')) return `lib/${relativeToSrc}`;
  throw new Error(`Import outside extension/ and src/: ${absolute}`);
}

function checkSource(file, source) {
  for (const [pattern, name] of FORBIDDEN) {
    if (pattern.test(source)) throw new Error(`${toPosix(path.relative(REPO_DIR, file))} uses ${name}, which the extension does not allow.`);
  }
}

function specifiers(source) {
  return [...source.matchAll(IMPORT)].map(match => ({ clause: match[3], specifier: match[5], text: match[0] }));
}

/** Every module reachable from `entry`, dependencies first. */
async function graph(entry, seen = new Map(), order = []) {
  const absolute = path.resolve(EXTENSION_DIR, entry);
  if (seen.has(absolute)) return order;
  const source = (await readFile(absolute, 'utf8')).replace(/\r\n/g, '\n');
  checkSource(absolute, source);
  const imports = specifiers(source);
  if (/\bexport\s+(?:default|\*|\{)/.test(source)) throw new Error(`${entry}: use named export declarations only.`);
  seen.set(absolute, { absolute, source, imports });
  for (const { specifier } of imports) {
    if (specifier === VIRTUAL_STYLES) continue;
    if (!specifier.startsWith('.')) throw new Error(`${entry}: bare or absolute import "${specifier}" is not allowed.`);
    await graph(path.resolve(path.dirname(absolute), specifier), seen, order);
  }
  order.push(seen.get(absolute));
  return order;
}

/** A module with its imports pointing at the package layout. */
function rewriteModule(module) {
  const from = path.posix.dirname(outputPath(module.absolute));
  return module.source.replace(IMPORT, (text, lead, indent, clause, quote, specifier) => {
    if (specifier === VIRTUAL_STYLES) throw new Error(`${outputPath(module.absolute)} imports ${VIRTUAL_STYLES}; only the content script may.`);
    const target = outputPath(path.resolve(path.dirname(module.absolute), specifier));
    let relative = path.posix.relative(from, target);
    if (!relative.startsWith('.')) relative = `./${relative}`;
    return `${lead}${indent}import ${clause} from ${quote}${relative}${quote};`;
  });
}

/** `{ a, b as c }` to `{ a, b: c }`. */
function destructure(clause) {
  const match = /^\{([\s\S]*)\}$/.exec(clause.trim());
  if (!match) throw new Error(`Unsupported import clause "${clause}" in the content script; use named imports.`);
  return `{ ${match[1].split(',').map(part => part.trim()).filter(Boolean).map(part => part.replace(/\s+as\s+/, ': ')).join(', ')} }`;
}

/** One classic script: each module in its own function scope, in dependency order. */
export async function bundleContent(css) {
  const modules = await graph(CONTENT_ENTRY);
  const ids = new Map(modules.map((module, index) => [module.absolute, index]));
  const parts = modules.map((module, index) => {
    const exported = [];
    let body = module.source.replace(IMPORT, (text, lead, indent, clause, quote, specifier) => {
      if (specifier === VIRTUAL_STYLES) return `${lead}${indent}const ${destructure(clause)} = { PANEL_CSS: ${JSON.stringify(css)} };`;
      const target = ids.get(path.resolve(path.dirname(module.absolute), specifier));
      return `${lead}${indent}const ${destructure(clause)} = __rundiff[${target}];`;
    });
    body = body.replace(EXPORT_DECLARATION, (text, kind, name) => { exported.push(name); return `${kind} ${name}`; });
    if (/^\s*export\b/m.test(body)) throw new Error(`${outputPath(module.absolute)}: an export form the bundler does not handle.`);
    return `// ${outputPath(module.absolute)}\n__rundiff[${index}] = (() => {\n${body}\nreturn { ${exported.join(', ')} };\n})();`;
  });
  return `/* RunDiff content script. Built by extension/scripts/build.js from the files named below; do not edit. */\n(() => {\n'use strict';\nconst __rundiff = [];\n${parts.join('\n')}\n})();\n`;
}

/** The manifest for one browser, from extension/manifest.json. */
export function manifestFor(target, base) {
  const manifest = structuredClone(base);
  if (target === 'firefox') {
    delete manifest.minimum_chrome_version;
    manifest.background = { scripts: [base.background.service_worker], type: 'module' };
    manifest.browser_specific_settings = {
      gecko: { id: GECKO_ID, strict_min_version: '140.0', data_collection_permissions: { required: ['none'] } },
    };
  }
  return manifest;
}

/** Problems with a manifest, as sentences; empty when it is fine. */
export function checkManifest(manifest, target) {
  const problems = [];
  if (manifest.manifest_version !== 3) problems.push('manifest_version must be 3.');
  if (!/^\d+\.\d+\.\d+$/.test(manifest.version ?? '')) problems.push('version must be MAJOR.MINOR.PATCH.');
  if (!manifest.name || manifest.name.length > 45) problems.push('name must be 1–45 characters (AMO and Edge limit).');
  if (!manifest.description || manifest.description.length > 132) problems.push('description must be 1–132 characters.');
  for (const permission of manifest.permissions ?? []) if (!ALLOWED_PERMISSIONS.includes(permission)) problems.push(`permission "${permission}" is not allowed.`);
  for (const host of manifest.host_permissions ?? []) if (!ALLOWED_HOSTS.includes(host)) problems.push(`host permission "${host}" is not allowed.`);
  if (manifest.optional_permissions?.length || manifest.optional_host_permissions?.length) problems.push('optional permissions are not used.');
  for (const script of manifest.content_scripts ?? []) {
    if (JSON.stringify(script.matches) !== JSON.stringify(['https://github.com/*'])) problems.push('content scripts may match only https://github.com/*.');
    if (script.all_frames) problems.push('content scripts run in the top frame only.');
  }
  if (manifest.web_accessible_resources) problems.push('no web-accessible resources: pages must not be able to probe the extension.');
  if (manifest.externally_connectable) problems.push('no externally_connectable: web pages must not message the extension.');
  const csp = manifest.content_security_policy?.extension_pages ?? '';
  if (!/script-src 'self'(;|$)/.test(csp) || /unsafe-(eval|inline)/.test(csp)) problems.push('extension pages need script-src \'self\' and no unsafe sources.');
  if (target === 'chromium' && (manifest.background?.service_worker !== 'background/service-worker.js' || manifest.background?.type !== 'module')) problems.push('Chromium needs the module service worker.');
  if (target === 'firefox') {
    if (!Array.isArray(manifest.background?.scripts) || manifest.background.service_worker) problems.push('Firefox needs background.scripts.');
    if (manifest.browser_specific_settings?.gecko?.id !== GECKO_ID) problems.push('Firefox needs the gecko id.');
    if (JSON.stringify(manifest.browser_specific_settings?.gecko?.data_collection_permissions) !== JSON.stringify({ required: ['none'] })) problems.push('Firefox needs data_collection_permissions: none.');
  }
  return problems;
}

/** Files a manifest names, which must all exist in the package. */
export function manifestFiles(manifest) {
  const files = new Set();
  const add = value => { if (typeof value === 'string') files.add(value); };
  for (const icon of Object.values(manifest.icons ?? {})) add(icon);
  for (const icon of Object.values(manifest.action?.default_icon ?? {})) add(icon);
  add(manifest.action?.default_popup);
  add(manifest.options_ui?.page);
  add(manifest.background?.service_worker);
  for (const script of manifest.background?.scripts ?? []) add(script);
  for (const script of manifest.content_scripts ?? []) for (const file of [...(script.js ?? []), ...(script.css ?? [])]) add(file);
  return [...files];
}

/** Local files an HTML page loads; each must be in the package. */
function htmlReferences(file, html) {
  const references = [...html.matchAll(/\s(?:src|href)="([^"#?]+)"/g)].map(match => match[1]).filter(value => !/^[a-z]+:/i.test(value));
  if (/<script(?![^>]*\bsrc=)[^>]*>/i.test(html)) throw new Error(`${file} has an inline script.`);
  if (/\son[a-z]+\s*=/i.test(html)) throw new Error(`${file} has an inline event handler.`);
  return references.map(reference => path.posix.normalize(path.posix.join(path.posix.dirname(file), reference)));
}

export function scanForSecrets(name, content) {
  for (const [pattern, label] of SECRETS) if (pattern.test(content)) throw new Error(`${name} contains a ${label}.`);
}

/** All files of one package as a sorted map of path to Buffer. */
export async function buildFiles(target) {
  const base = JSON.parse(await readFile(path.join(EXTENSION_DIR, 'manifest.json'), 'utf8'));
  const manifest = manifestFor(target, base);
  const problems = checkManifest(manifest, target);
  if (problems.length) throw new Error(`manifest for ${target}: ${problems.join(' ')}`);
  const files = new Map();
  for (const entry of MODULE_ENTRIES) {
    for (const module of await graph(entry)) files.set(outputPath(module.absolute), Buffer.from(rewriteModule(module)));
  }
  const css = (await readFile(path.join(EXTENSION_DIR, 'styles/panel.css'), 'utf8')).replace(/\r\n/g, '\n');
  files.set(CONTENT_OUTPUT, Buffer.from(await bundleContent(css)));
  for (const file of STATIC_FILES) {
    const data = await readFile(path.join(EXTENSION_DIR, file));
    files.set(file, /\.(html|css)$/.test(file) ? Buffer.from(data.toString('utf8').replace(/\r\n/g, '\n')) : data);
  }
  files.set('manifest.json', Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`));
  const missing = manifestFiles(manifest).filter(file => !files.has(file));
  for (const [file, data] of files) {
    if (file.endsWith('.html')) missing.push(...htmlReferences(file, data.toString('utf8')).filter(reference => !files.has(reference)));
    if (/\.(js|html|css|json)$/.test(file)) scanForSecrets(`${target}/${file}`, data.toString('utf8'));
  }
  if (missing.length) throw new Error(`${target}: missing files ${[...new Set(missing)].join(', ')}`);
  return { manifest, files: new Map([...files].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) };
}

export function digest(files) {
  const hash = createHash('sha256');
  for (const [file, data] of files) hash.update(file).update('\0').update(data).update('\0');
  return hash.digest('hex');
}

export async function build({ quiet = false } = {}) {
  const results = {};
  for (const target of TARGETS) {
    const { manifest, files } = await buildFiles(target);
    const out = path.join(DIST_DIR, target);
    await rm(out, { recursive: true, force: true });
    for (const [file, data] of files) {
      await mkdir(path.dirname(path.join(out, file)), { recursive: true });
      await writeFile(path.join(out, file), data);
    }
    const bytes = [...files.values()].reduce((sum, data) => sum + data.length, 0);
    results[target] = { version: manifest.version, files: files.size, bytes, digest: digest(files), dir: out };
    if (!quiet) console.log(`${target}: ${files.size} files, ${(bytes / 1024).toFixed(1)} KiB, version ${manifest.version}, content digest ${results[target].digest.slice(0, 16)} → ${toPosix(path.relative(REPO_DIR, out))}`);
  }
  return results;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  build({ quiet: process.argv.includes('--quiet') }).catch(error => { console.error(error.message); process.exitCode = 1; });
}
