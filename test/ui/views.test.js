// Each view on its own, without mountApp: what it draws, and what its handlers change.
import test from 'node:test';
import assert from 'node:assert/strict';
import { focusedNode, withDocument } from './fake-dom.js';
import { matchesRun, validateCandidateUrl, validateUrls } from '../../src/ui/form-check.js';
import { renderDifferentJobs, renderRun, renderWarnings } from '../../src/ui/sections.js';
import { renderHistory } from '../../src/ui/history-view.js';
import { createJobsView } from '../../src/ui/jobs-view.js';
import { createReplayView } from '../../src/ui/replay-view.js';
import { createDemo, createHistoryDemo } from '../../src/samples/demo.js';
import { compareRuns } from '../../src/core/compare.js';
import { analyzeHistory } from '../../src/core/history.js';

const texts = (root, selector) => root.querySelectorAll(selector).map((node) => node.textContent);

test('form checks name the field to fix and match only the run on screen', () => {
  assert.deepEqual(validateUrls('', ' '), { ok: false, message: 'Enter a baseline URL and a candidate URL.', invalid: ['baseline', 'candidate'] });
  assert.equal(validateUrls('ftp://example.com/run', 'https://example.com/run').message, 'Enter a baseline URL that starts with http:// or https://.');
  assert.deepEqual(validateUrls(' https://a.example/1 ', 'https://b.example/2').ok, true);
  assert.match(validateCandidateUrl('https://github.com/owner/repo/pull/5').message, /pull request/);
  assert.equal(validateCandidateUrl('https://example.com/owner/repo/actions/runs/5').message, 'Enter a valid public GitHub Actions run URL on github.com.');
  assert.equal(validateCandidateUrl('https://github.com/owner/repo/actions/runs/5').ok, true);
  const shown = { url: 'https://github.com/owner/repo/actions/runs/5', repository: 'owner/repo', runId: 5, attempt: 2 };
  assert.equal(matchesRun('https://github.com/owner/repo/actions/runs/5', shown), true, 'no attempt in the URL matches any attempt');
  assert.equal(matchesRun('https://github.com/owner/repo/actions/runs/5/attempts/2', shown), true);
  assert.equal(matchesRun('https://github.com/owner/repo/actions/runs/5/attempts/1', shown), false);
  assert.equal(matchesRun('https://github.com/owner/other/actions/runs/5', shown), false);
  assert.equal(matchesRun('not a url', shown), false);
});

test('shared sections render imported text as text, drop empty warnings, and cap long lists', () => withDocument(() => {
  assert.equal(renderWarnings({ warnings: ['  ', 7, null] }, 'u'), null);
  const warnings = renderWarnings({ warnings: ['<img src=x onerror=alert(1)>'] }, 'u');
  assert.deepEqual(texts(warnings, 'h2'), ['1 warning']);
  assert.deepEqual(texts(warnings, '.warning-text'), ['<img src=x onerror=alert(1)>']);
  assert.equal(warnings.querySelectorAll('img').length, 0);

  const jobs = Array.from({ length: 7 }, (_, index) => ({ name: `job ${index + 1}`, count: 1 }));
  const different = renderDifferentJobs({ onlyIn: 'candidate', jobs, compared: 1 }, 'u');
  assert.equal(different.querySelectorAll('li').length, 5);
  assert.ok(texts(different, 'p').includes('2 more not shown here.'));
  assert.equal(renderDifferentJobs(null, 'u'), null);

  const card = renderRun('Baseline', { url: 'javascript:alert(1)', repository: 'owner/repo', runId: 5, attempt: 1, status: 'completed', conclusion: 'success' });
  assert.equal(card.querySelectorAll('a').length, 0, 'an unsafe URL is not a link');
  assert.ok(texts(card, 'span').includes('javascript:alert(1)'));
  const safe = renderRun('Candidate', { url: 'https://github.com/owner/repo/actions/runs/6' });
  const link = safe.querySelector('a');
  assert.equal(link.getAttribute('href'), 'https://github.com/owner/repo/actions/runs/6');
  assert.equal(link.getAttribute('rel'), 'noreferrer noopener');
}));

test('the history view offers Replay only with a handler, and runs alone without a baseline', () => withDocument(() => {
  const demo = createHistoryDemo();
  const history = analyzeHistory(demo.candidate, demo.baselines, { branch: demo.branch });
  const plain = renderHistory(history, { uid: 'u' });
  assert.equal(texts(plain, 'h2')[0], 'History baseline');
  assert.equal(plain.querySelectorAll('button.history-replay').length, 0);

  const asked = [];
  const withReplay = renderHistory(history, { uid: 'u', onReplay: (runId) => asked.push(runId) });
  const buttons = withReplay.querySelectorAll('button.history-replay');
  assert.equal(buttons.length, history.sampleRuns.length);
  buttons[1].click();
  assert.deepEqual(asked, [history.sampleRuns[1].runId]);

  const alone = renderHistory({ ...history, noBaselineReason: 'No earlier success was found.' }, { uid: 'u', onReplay: () => {} });
  assert.equal(texts(alone, 'h2')[0], 'This run on its own');
  assert.ok(texts(alone, 'p').some((text) => text.endsWith('No earlier success was found.')));
  assert.equal(alone.querySelectorAll('button').length, 0);
}));

test('the jobs view sorts, opens steps, keeps the sort for the next result, and moves focus with arrows', () => withDocument(() => {
  const demo = createDemo();
  const comparison = compareRuns(demo.baseline, demo.candidate);
  const view = createJobsView('u');
  let section = view.section(comparison);
  const names = () => texts(section, 'h3.job-name');
  assert.deepEqual(names(), ['test (ubuntu, Node 22)', 'lint', 'legacy checks', 'typecheck']);
  assert.deepEqual(texts(section, 'h2'), ['4 jobs']);

  const sort = section.querySelector('.sort-mode');
  sort.value = 'name';
  assert.equal(view.onChange(sort), true);
  assert.deepEqual(names(), ['legacy checks', 'lint', 'test (ubuntu, Node 22)', 'typecheck']);
  assert.equal(view.onClick(section.querySelector('.sort-direction')), true);
  assert.deepEqual(names(), ['typecheck', 'test (ubuntu, Node 22)', 'lint', 'legacy checks']);
  assert.equal(view.onChange({ classList: { contains: () => false } }), false, 'another select is left to other views');

  const toggle = () => section.querySelectorAll('button.job-toggle').find((button) => button.getAttribute('aria-describedby') === section.querySelectorAll('h3.job-name').find((h3) => h3.textContent === 'lint').id);
  assert.equal(view.onClick(toggle()), true);
  assert.equal(toggle().getAttribute('aria-expanded'), 'true');
  assert.equal(toggle().textContent, 'Hide 2 steps');

  // A new result keeps the sort and open jobs until reset.
  section = view.section(comparison);
  assert.deepEqual(names(), ['typecheck', 'test (ubuntu, Node 22)', 'lint', 'legacy checks']);
  assert.equal(section.querySelector('.sort-mode').value, 'name');
  assert.equal(toggle().getAttribute('aria-expanded'), 'true');
  view.reset();
  section = view.section(comparison);
  assert.equal(toggle().getAttribute('aria-expanded'), 'false');

  const toggles = section.querySelectorAll('button.job-toggle');
  const key = (name) => ({ key: name, prevented: false, preventDefault() { this.prevented = true; } });
  const down = key('ArrowDown');
  view.onKeydown(down, toggles[0]);
  assert.equal(focusedNode(), toggles[1]);
  assert.equal(down.prevented, true);
  view.onKeydown(key('End'), toggles[0]);
  assert.equal(focusedNode(), toggles.at(-1));
  view.onKeydown(key('ArrowRight'), toggles[0]);
  assert.equal(toggles[0].getAttribute('aria-expanded'), 'true');
  view.onKeydown(key('Escape'), toggles[0]);
  assert.equal(toggles[0].getAttribute('aria-expanded'), 'false');
  view.clear();
  const ignored = key('ArrowDown');
  view.onKeydown(ignored, toggles[0]);
  assert.equal(ignored.prevented, false, 'a cleared view ignores keys from an old section');
}));

test('the replay view loads a comparison, moves the moment, and draws nothing to play without timing', () => withDocument(() => {
  const demo = createDemo();
  const view = createReplayView('u');
  view.load(compareRuns(demo.baseline, demo.candidate));
  const section = view.section();
  const readout = () => section.querySelector('.replay-readout').textContent;
  assert.equal(readout(), 'At 4:08 · Baseline: finished · Candidate: test (ubuntu, Node 22) / Run tests');

  const slider = section.querySelector('.replay-slider');
  slider.value = '0';
  view.onInput(slider);
  assert.match(readout(), /^At 0:00 · /);
  assert.equal(view.onClick(section.querySelector('.replay-jump')), true);
  assert.match(readout(), /^At 4:08 · /);
  assert.equal(view.onClick(section.querySelector('.replay-readout')), false);

  const zoom = section.querySelector('.replay-zoom');
  zoom.value = '2';
  assert.equal(view.onChange(zoom), true);
  assert.equal(section.querySelector('.replay-window').textContent, 'Showing 2:08–6:08 of 8:00. A bar that fades at an edge continues past it.');

  // A new comparison, not drawn yet: the old section on screen is no longer the replay's.
  view.load(compareRuns(demo.baseline, demo.candidate));
  slider.value = '10';
  view.onInput(slider);
  assert.match(readout(), /^At 4:08 · /, 'an old section is not updated after a new load');

  view.load(null);
  const empty = view.section();
  assert.deepEqual(texts(empty, 'p'), ['Timing information is unavailable.']);
}));

test('a job or step that did not run shows a dash, not an unknown time, on the page and in both exports', async () => {
  const { renderMarkdownSummary } = await import('../../src/io/markdown.js');
  const { renderReport } = await import('../../src/io/report.js');
  const demo = createDemo();
  const lint = demo.candidate.jobs.find((job) => job.name === 'lint');
  Object.assign(lint, { conclusion: 'skipped', startedAt: null, completedAt: null });
  lint.steps = lint.steps.map((step) => ({ ...step, conclusion: 'skipped', startedAt: null, completedAt: null }));
  const comparison = compareRuns(demo.baseline, demo.candidate);
  withDocument(() => {
    const section = createJobsView('u').section(comparison);
    // The job's own row, without its steps; the test DOM takes one simple selector at a time.
    const job = (name) => section.querySelectorAll('h3.job-name').find((h3) => h3.textContent === name).closest('li').querySelector('.job-main');
    assert.deepEqual(texts(job('lint'), '.lane-time'), ['34 s', '—']);
    assert.ok(texts(job('lint'), '.badge-text').includes('No time to compare'));
    assert.deepEqual(texts(job('legacy checks'), '.lane-time'), ['45 s', '—']);
    assert.ok(texts(job('typecheck'), '.badge-text').includes('No time to compare'));
    assert.ok(!texts(section, '.lane-time').includes('Unknown'));
    assert.equal(job('lint').querySelectorAll('.lane-time')[1].getAttribute('aria-hidden'), 'true');
  });
  const markdown = renderMarkdownSummary(comparison);
  assert.match(markdown, /\| lint \| matched \| 34 s \| — \| — \| success → skipped \|/);
  assert.match(markdown, /\| legacy checks \| removed \| 45 s \| — \| — \|/);
  assert.match(renderReport(comparison), /<th scope="row">lint<\/th><td>matched<\/td><td>success → skipped<\/td><td>34 s<\/td><td>—<\/td><td>—<\/td>/);
  // A time that should exist and does not is still unknown.
  const untimed = createDemo();
  untimed.candidate.jobs[0].completedAt = null;
  assert.match(renderMarkdownSummary(compareRuns(untimed.baseline, untimed.candidate)), /\| test \(ubuntu, Node 22\) \| matched \| 4 m 8 s \| Unknown \| Unknown \|/);

  const history = createHistoryDemo();
  history.candidate.jobs[1] = { ...history.candidate.jobs[1], conclusion: 'skipped', startedAt: null, completedAt: null };
  const result = analyzeHistory(history.candidate, history.baselines, { branch: 'main' });
  withDocument(() => {
    const cards = texts(renderHistory(result, { uid: 'h' }), '.history-job-values');
    assert.ok(cards.some((text) => text.startsWith('Candidate skipped · Median 34 s · Candidate — · — ·')), cards.join('\n'));
  });
});
