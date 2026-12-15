// Entry point the runner starts with its own Node.js; see action.yml.
import { appendFile, readFile } from 'node:fs/promises';
import { runAction } from './run.js';

process.exitCode = await runAction({
  env: process.env,
  fetchImpl: globalThis.fetch,
  readText: path => readFile(path, 'utf8'),
  appendText: (path, text) => appendFile(path, text, 'utf8'),
  log: line => process.stdout.write(`${line}\n`),
});
