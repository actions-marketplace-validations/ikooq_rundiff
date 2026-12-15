import test from 'node:test';
import assert from 'node:assert/strict';
import { compareRuns, contextWarnings, withSearchNote } from '../../src/core/compare.js';
import { normalizeRun, validateSnapshot } from '../../src/github/snapshot.js';
import { renderMarkdownSummary } from '../../src/io/markdown.js';
import { renderReport } from '../../src/io/report.js';
import { buildShareUrl, parseShareParams } from '../../src/ui/share.js';

const time = '2026-12-01T00:00:00Z';
const job = { id: 1, name: 'build', status: 'completed', conclusion: 'success', started_at: time, completed_at: '2026-12-01T00:01:00Z', steps: [] };
/** A run as GitHub returns it, with overrides. */
const apiRun = (id, extra = {}) => ({ id, run_attempt: 1, workflow_id: 12, name: 'CI', status: 'completed', conclusion: 'success',
  run_started_at: time, head_branch: 'main', event: 'push', head_repository: { full_name: 'owner/repo' }, ...extra });
const snapshot = (id, extra) => normalizeRun(apiRun(id, extra), [job], 'owner/repo');

test('a loaded run keeps its workflow, branch, trigger, and source repository', () => {
  assert.deepEqual(snapshot(1).context, { workflowId: 12, branch: 'main', event: 'push', headRepository: 'owner/repo' });
  // Values that do not fit are dropped rather than rejected.
  assert.deepEqual(snapshot(2, { workflow_id: -1, head_branch: 'a\nb', event: 'Push!', head_repository: { full_name: 'x' } }).context,
    { workflowId: null, branch: null, event: null, headRepository: null });
});

test('older snapshots without context stay valid and produce no guessed warning', () => {
  const old = { ...snapshot(1) };
  delete old.context;
  assert.equal(validateSnapshot(old).context, null);
  const other = snapshot(2, { head_branch: 'feature' });
  assert.deepEqual(contextWarnings(validateSnapshot(old), other), []);
  assert.ok(!compareRuns(validateSnapshot(old), other).warnings.some(warning => /Different/.test(warning)));
});

test('an imported context is checked like any other field', () => {
  const base = snapshot(1);
  for (const context of [{ workflowId: 0 }, { branch: '' }, { branch: 'x'.repeat(256) }, { branch: 'a\u0007b' }, { event: 'PUSH' },
    { headRepository: 'a/b/c' }, [], 'main']) {
    assert.throws(() => validateSnapshot({ ...base, context }), /context/);
  }
  assert.deepEqual(validateSnapshot({ ...base, context: { branch: 'release/1.x' } }).context,
    { workflowId: null, branch: 'release/1.x', event: null, headRepository: null });
});

test('two runs from different places are labeled, whatever opened them', () => {
  const warnings = compareRuns(snapshot(1), snapshot(2, { workflow_id: 13, head_branch: 'feature/x', event: 'pull_request',
    head_repository: { full_name: 'someone/repo' } })).warnings;
  assert.deepEqual(warnings.filter(warning => /^Different/.test(warning)), [
    'Different workflow files: both runs are named "CI", but GitHub reports different workflows (12 and 13).',
    'Different source repositories: the baseline ran code from owner/repo, the candidate from someone/repo.',
    'Different branches: the baseline ran on "main", the candidate on "feature/x". Their code and triggers may run different jobs.',
    'Different triggers: the baseline was started by push, the candidate by pull_request. Triggers can select different jobs.',
  ]);
  assert.deepEqual(contextWarnings(snapshot(1), snapshot(2)), []);
});

test('a shared link of two runs from different branches still warns when opened', () => {
  // The link carries only the two public URLs; the warning comes from the loaded runs.
  const link = buildShareUrl('https://example.org/rundiff/', 'https://github.com/owner/repo/actions/runs/1/attempts/1',
    'https://github.com/owner/repo/actions/runs/2/attempts/1');
  const opened = parseShareParams(new URL(link).search);
  assert.equal(opened.mode, 'pair');
  assert.ok(!/branch/i.test(link));
  const warnings = compareRuns(snapshot(1), snapshot(2, { head_branch: 'feature/x' })).warnings;
  assert.ok(warnings.some(warning => warning.startsWith('Different branches:')));
});

test('a search note replaces the generic branch warning instead of repeating it', () => {
  const comparison = compareRuns(snapshot(1), snapshot(2, { head_branch: 'feature/x' }));
  const note = 'Different branches: feature/x has no usable earlier success, so the baseline comes from main. Its code and triggers may run different jobs.';
  const noted = withSearchNote(comparison, note);
  assert.equal(noted.warnings[0], note);
  assert.equal(noted.warnings.filter(warning => warning.startsWith('Different branches:')).length, 1);
  assert.equal(withSearchNote(comparison, null), comparison);
});

test('branch names are shortened and escaped in every export', () => {
  const hostile = '<img src=x onerror=alert(1)>|**bold**|' + 'x'.repeat(80);
  const comparison = compareRuns(snapshot(1), snapshot(2, { head_branch: hostile }));
  const warning = comparison.warnings.find(item => item.startsWith('Different branches:'));
  assert.ok(warning.length < 220, warning);
  assert.ok(!renderReport(comparison).includes('<img'));
  const markdown = renderMarkdownSummary(comparison);
  assert.ok(!markdown.includes('<img') && !/[^\\]\|\*\*bold/.test(markdown));
});
