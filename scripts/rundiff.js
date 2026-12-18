#!/usr/bin/env node
// The RunDiff command line; see scripts/cli.js and docs/CLI.md.
import { access, readFile, writeFile } from 'node:fs/promises';
import { main } from './cli.js';

const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
process.exitCode = await main(process.argv.slice(2), {
  env: process.env,
  fetchImpl: globalThis.fetch,
  readFile: path => readFile(path, 'utf8'),
  writeFile: (path, text, options) => writeFile(path, text, { encoding: 'utf8', ...options }),
  exists: path => access(path).then(() => true, () => false),
  stdout: text => process.stdout.write(text),
  stderr: text => process.stderr.write(text),
  isTTY: Boolean(process.stdout.isTTY),
  version,
});
