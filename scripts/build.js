import { cp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { versionAssets } from './version-assets.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = path.resolve(root, 'dist');
if (dist !== path.join(root, 'dist') || path.relative(root, dist) !== 'dist') throw new Error('Unsafe build target');
// Only the verified, fixed build output is replaced; source and worktrees are untouched.
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
let html = await readFile(path.join(root, 'index.html'), 'utf8');
// GitHub Pages project sites live under /rundiff/, so root-relative assets must be rebased.
html = html.replace(/((?:src|href)=["'])\/(src|styles|assets)\//g, '$1./$2/');
await writeFile(path.join(dist, 'index.html'), html);
// assets/ holds files linked by absolute URL, such as the link preview card.
for (const directory of ['src', 'styles', 'assets']) await cp(path.join(root, directory), path.join(dist, directory), { recursive: true });
await cp(path.join(root, 'docs/examples'), path.join(dist, 'docs/examples'), { recursive: true });
await writeFile(path.join(dist, '.nojekyll'), '');
const version = await versionAssets(dist);
console.log(`Static site built in dist/ (no dependencies, no bundler). Asset version ${version}.`);
