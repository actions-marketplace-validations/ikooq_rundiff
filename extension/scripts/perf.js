#!/usr/bin/env node
/**
 * Measures what the content script costs a GitHub page, in a temporary
 * Chrome profile: the CPU time spent in the extension's own code (from the
 * V8 sampling profiler, self time of functions whose script URL is the
 * extension's), the number of sync passes, and the hosts it added. Opening a
 * page makes no API request, so nothing here spends the anonymous quota.
 *
 *   node extension/scripts/perf.js [--dist extension/dist/chromium] [--rounds 5] [--out file.json]
 *
 * Scenarios: a run page, a run list, a pull request's Checks tab, and a run
 * list whose rows GitHub replaces (as its 30-second refresh does), ten times.
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { contentStats, newPage, sleep, startBrowser } from './qa-helpers.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback) => { const index = args.indexOf(`--${name}`); return index >= 0 ? args[index + 1] : fallback; };
const DIST = path.resolve(option('dist', path.join(HERE, '..', 'dist', 'chromium')));
const ROUNDS = Number(option('rounds', 5));
const OUT = option('out', null);

const PAGES = [
  ['run page', 'https://github.com/ikooq/rundiff/actions/runs/49722476415'],
  ['run list', 'https://github.com/ikooq/rundiff/actions'],
  ['PR Checks tab', 'https://github.com/prettier/prettier/pull/20779/checks'],
];

const median = values => { const sorted = [...values].sort((a, b) => a - b); const mid = sorted.length >> 1; return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2; };
const round = value => Math.round(value * 100) / 100;

/** Self time, in ms, of profile nodes whose script belongs to the extension. */
function extensionTime(profile, extensionId) {
  const own = new Set(profile.nodes.filter(node => node.callFrame.url.includes(extensionId)).map(node => node.id));
  const intervals = profile.timeDeltas;
  let total = 0;
  profile.samples.forEach((id, index) => { if (own.has(id)) total += intervals[index + 1] ?? 0; });
  return total / 1000;
}

async function measure(browser, page, url, during = async () => {}) {
  await page.call('Profiler.enable');
  await page.call('Profiler.setSamplingInterval', { interval: 100 });
  await page.call('Profiler.start');
  await page.goto(url, { waitMs: 2500 });
  await during();
  const { profile } = await page.call('Profiler.stop');
  const hosts = await page.evaluate(`[...document.querySelectorAll('[data-rundiff]')].reduce((all, el) => (all[el.dataset.rundiff] = (all[el.dataset.rundiff] ?? 0) + 1, all), {})`);
  const stats = await contentStats(browser, page);
  return { ms: extensionTime(profile, browser.extensionId), hosts, syncs: stats?.syncs ?? null };
}

/** GitHub refreshes the run list by replacing its rows; do the same with the current rows, ten times. */
const refreshRows = page => async () => {
  for (let i = 0; i < 10; i++) {
    await page.evaluate(`(() => { const list = document.querySelector('ul[data-listview-component="items-list"]'); if (list) list.replaceChildren(...[...list.children].map(row => { const copy = row.cloneNode(true); copy.querySelectorAll('[data-rundiff]').forEach(el => el.remove()); return copy; })); })()`);
    await sleep(120);
  }
  await sleep(500);
};

async function main() {
  const browser = await startBrowser({ dist: DIST, fixtures: path.join(os.tmpdir(), 'rundiff-qa-fixtures'), mode: 'gh' });
  const version = await browser.send('Browser.getVersion');
  const manifest = JSON.parse(await (await import('node:fs/promises')).readFile(path.join(DIST, 'manifest.json'), 'utf8'));
  console.log(`${version.product} · RunDiff ${manifest.version} · ${ROUNDS} rounds · ${DIST}`);
  const results = {};
  try {
    const page = await newPage(browser);
    await page.goto('https://github.com/ikooq/rundiff', { waitMs: 1500 }); // warm the HTTP cache
    const scenarios = [...PAGES.map(([name, url]) => [name, url, null]), ['run list, rows replaced 10 times', PAGES[1][1], refreshRows]];
    for (const [name, url, during] of scenarios) {
      const rounds = [];
      for (let i = 0; i < ROUNDS; i++) rounds.push(await measure(browser, page, url, during ? during(page) : undefined));
      results[name] = { medianMs: round(median(rounds.map(r => r.ms))), maxMs: round(Math.max(...rounds.map(r => r.ms))), syncs: rounds.at(-1).syncs, hosts: rounds.at(-1).hosts };
      console.log(`${name.padEnd(34)} median ${String(results[name].medianMs).padStart(6)} ms · max ${String(results[name].maxMs).padStart(6)} ms · syncs ${results[name].syncs} · hosts ${JSON.stringify(results[name].hosts)}`);
    }
    const memory = await page.call('Runtime.getHeapUsage').catch(() => null);
    if (memory) console.log(`page heap after the runs: ${(memory.usedSize / 1048576).toFixed(1)} MiB (GitHub's page included)`);
  } finally {
    await browser.close();
  }
  if (OUT) await writeFile(OUT, JSON.stringify({ version: manifest.version, rounds: ROUNDS, results }, null, 2));
}

main().catch(error => { console.error(error); process.exit(1); });
