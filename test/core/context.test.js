import test from 'node:test';
import assert from 'node:assert/strict';
import { compareRuns, contextWarnings, withMatrixNote, withSearchNote } from '../../src/core/compare.js';
import { matrixChanges, matrixJobNames, pairMatrixWarning } from '../../src/core/matrix.js';
import { normalizeRun, validateSnapshot } from '../../src/github/snapshot.js';
import { renderMarkdownSummary } from '../../src/io/markdown.js';
import { renderReport } from '../../src/io/report.js';
import { buildShareUrl, parseShareParams } from '../../src/ui/share.js';

const time = '2026-12-01T00:00:00Z';
const job = { id: 1, name: 'build', status: 'completed', conclusion: 'success', started_at: time, completed_at: '2026-12-01T00:01:00Z', steps: [] };
/** A run as GitHub returns it, with overrides. */
const apiRun = (id, extra = {}) => ({ id, run_attempt: 1, workflow_id: 12, name: 'CI', status: 'completed', conclusion: 'success',
  run_started_at: time, head_branch: 'main', event: 'push', head_repository: { full_name: 'owner/repo' },
  head_sha: 'a'.repeat(40), path: '.github/workflows/ci.yml', ...extra });
const snapshot = (id, extra) => normalizeRun(apiRun(id, extra), [job], 'owner/repo');

test('a loaded run keeps its workflow and its file, branch, trigger, source repository, and commit', () => {
  assert.deepEqual(snapshot(1).context, { workflowId: 12, branch: 'main', event: 'push', headRepository: 'owner/repo',
    headSha: 'a'.repeat(40), workflowPath: '.github/workflows/ci.yml' });
  // Values that do not fit are dropped rather than rejected.
  assert.deepEqual(snapshot(2, { workflow_id: -1, head_branch: 'a\nb', event: 'Push!', head_repository: { full_name: 'x' },
    head_sha: 'A'.repeat(40), path: 'dynamic/pages/pages-build-deployment' }).context,
    { workflowId: null, branch: null, event: null, headRepository: null, headSha: null, workflowPath: null });
  // Only files directly in .github/workflows define workflows.
  for (const path of ['.github/workflows/a/b.yml', '.github/workflows/ci.json', '../.github/workflows/ci.yml', '.github/workflows/.yml']) {
    assert.equal(snapshot(3, { path }).context.workflowPath, null, path);
  }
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
    { headRepository: 'a/b/c' }, { headSha: 'abc' }, { workflowPath: '.github/workflows/x/../../y.yml' }, [], 'main']) {
    assert.throws(() => validateSnapshot({ ...base, context }), /context/);
  }
  assert.deepEqual(validateSnapshot({ ...base, context: { branch: 'release/1.x' } }).context,
    { workflowId: null, branch: 'release/1.x', event: null, headRepository: null, headSha: null, workflowPath: null });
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

test('a matrix warning comes first, after a search note, and its values from the workflow file are escaped in every export', () => {
  const file = os => `jobs:\n  build:\n    name: Package \${{ matrix.target }}\n    strategy:\n      matrix:\n        include:\n          - { target: x, os: "${os}" }\n`;
  const hostile = '<img src=x onerror=alert(1)>|**bold**|[link](https://example.com) @someone';
  const warning = pairMatrixWarning(matrixChanges(matrixJobNames(file('ubuntu')), matrixJobNames(file(hostile)), ['Package x']));
  assert.match(warning, /os: ubuntu → <img src=x/);
  const comparison = compareRuns(snapshot(1), snapshot(2, { head_branch: 'feature/x' }));
  const noted = withSearchNote(withMatrixNote(comparison, warning), 'Different branches: the baseline comes from main.');
  assert.deepEqual(noted.warnings.slice(0, 2), ['Different branches: the baseline comes from main.', warning]);
  assert.equal(noted.warnings.filter(item => item === warning).length, 1);
  assert.equal(withMatrixNote(comparison, null), comparison);
  assert.deepEqual(withMatrixNote({ warnings: ['a', 'w', 'b'] }, 'w').warnings, ['w', 'a', 'b']);
  assert.ok(!renderReport(noted).includes('<img'));
  const markdown = renderMarkdownSummary(noted);
  assert.ok(markdown.includes('Package x'));
  assert.ok(!markdown.includes('<img') && !/[^\\]\|\*\*bold/.test(markdown) && !/[^\\]\[link\]\(/.test(markdown));
});
