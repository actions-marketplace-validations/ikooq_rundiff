import test from 'node:test';
import assert from 'node:assert/strict';
import { YamlError, readYaml, resolvePlain } from '../../src/core/workflow-yaml.js';

const plain = value => JSON.parse(JSON.stringify(value));
const read = text => plain(readYaml(text));

test('a typical workflow reads as plain data, with steps and scripts as text', () => {
  const workflow = read([
    'name: CI',
    'on:',
    '  push:',
    '    branches: [ main ]',
    '  pull_request:',
    'jobs:',
    '  test:',
    '    name: Test ${{ matrix.os }} # a comment',
    '    runs-on: ${{ matrix.os }}',
    '    strategy:',
    '      fail-fast: false',
    '      matrix:',
    '        os: [ubuntu-latest, windows-latest]',
    "        python: ['3.12']",
    '        include:',
    '        - os: macos-14',
    '          python: "3.13"',
    '    steps:',
    '      - uses: actions/checkout@v4',
    '      - name: Run',
    '        run: |',
    '          echo "a: b" # not a comment',
    '          if [ x ]; then echo y; fi',
    '',
    '      - run: >-',
    '          folded',
    '          text',
    '  lint:',
    '    runs-on: ubuntu-latest',
    "    if: github.event_name == 'push' &&",
    "      github.ref == 'refs/heads/main'",
    '    steps: []',
  ].join('\n'));
  assert.deepEqual(workflow.on, { push: { branches: ['main'] }, pull_request: null });
  assert.equal(workflow.jobs.test.name, 'Test ${{ matrix.os }}');
  assert.deepEqual(workflow.jobs.test.strategy, { 'fail-fast': false,
    matrix: { os: ['ubuntu-latest', 'windows-latest'], python: ['3.12'], include: [{ os: 'macos-14', python: '3.13' }] } });
  assert.deepEqual(workflow.jobs.test.steps, [
    { uses: 'actions/checkout@v4' },
    { name: 'Run', run: 'echo "a: b" # not a comment\nif [ x ]; then echo y; fi\n' },
    { run: 'folded text' },
  ]);
  assert.equal(workflow.jobs.lint.if, "github.event_name == 'push' && github.ref == 'refs/heads/main'");
  assert.deepEqual(workflow.jobs.lint.steps, []);
});

test('unquoted scalars follow YAML 1.2, as GitHub reads them', () => {
  assert.deepEqual(read('a: [3.10, "3.10", 8, 0x1F, 0o17, true, False, null, ~, on, yes, 1e3, .5, -2, 1.2.3, 22.04]').a,
    [3.1, '3.10', 8, 31, 15, true, false, null, null, 'on', 'yes', 1000, 0.5, -2, '1.2.3', 22.04]);
  assert.equal(resolvePlain('.inf'), '.inf');
  // Keys stay text.
  assert.deepEqual(Object.keys(readYaml('3.10: x\ntrue: y\n')), ['3.10', 'true']);
});

test('quotes, escapes, and quoted keys', () => {
  assert.deepEqual(read(`"on": push\n'jobs':\n  a: 'it''s # here'\n  b: "tab\\there \\u00e9 \\"q\\""\n  c: "two\n    lines"\n`),
    { on: 'push', jobs: { a: "it's # here", b: 'tab\there é "q"', c: 'two lines' } });
  assert.throws(() => readYaml('a: "x\\q"\n'), YamlError);
  assert.throws(() => readYaml('a: "x" y\n'), /text after a quoted value/);
});

test('block scalars keep, clip, or strip their final line breaks', () => {
  const value = read('a: |\n  one\n   two\n\nb: |-\n  x\nc: |+\n  y\n\nd: >\n  p\n  q\n\n  r\ne: |2\n    indented\nf: |\n');
  assert.deepEqual(value, { a: 'one\n two\n', b: 'x', c: 'y\n\n', d: 'p q\nr\n', e: '  indented\n', f: '' });
});

test('flow collections may span lines and hold comments', () => {
  assert.deepEqual(read("m:\n  os: [\n    ubuntu, # first\n    'win, x'\n  ]\n  cfg: { a: 1, b: [x, y], url: http://x.y, 'k': }\n"),
    { m: { os: ['ubuntu', 'win, x'], cfg: { a: 1, b: ['x', 'y'], url: 'http://x.y', k: null } } });
  assert.throws(() => readYaml('a: [x, ${{ y }}]\n'), YamlError);
  assert.throws(() => readYaml('a: [x, y\nb: 1\n'), /not closed/);
});

test('lists at the same indentation as their key, nested lists, and empty items', () => {
  assert.deepEqual(read('a:\n- 1\n- b: 2\n  c: 3\n- - x\n  - y\n-\nd: x\n'), { a: [1, { b: 2, c: 3 }, ['x', 'y'], null], d: 'x' });
});

test('anchors and aliases, as GitHub Actions supports them', () => {
  assert.deepEqual(read('a: &defaults\n  os: [ubuntu]\nb: *defaults\nc:\n  - &one 1\n  - *one\n'),
    { a: { os: ['ubuntu'] }, b: { os: ['ubuntu'] }, c: [1, 1] });
  const shared = readYaml('a: &x [1]\nb: *x\n');
  assert.notEqual(shared.a, shared.b, 'an alias is a copy, so changing one value cannot change another');
  assert.throws(() => readYaml('a: *missing\n'), /alias without its anchor/);
  assert.throws(() => readYaml('a: &x\n  b: 1\nc:\n  <<: *x\n'), /merge keys/);
  // Aliases of aliases cannot grow without bound.
  const lines = ['l0: &l0', ...Array(10).fill('  - x')];
  for (let level = 1; level < 9; level++) lines.push(`l${level}: &l${level}`, ...Array(10).fill(`  - *l${level - 1}`));
  assert.throws(() => readYaml(lines.join('\n')), /too many values/);
});

test('what GitHub rejects or RunDiff does not read is refused, never guessed', () => {
  for (const [text, message] of [
    ['a:\n\tb: 1\n', /tab/],
    ['a: 1\na: 2\n', /duplicate key/],
    ['a: !!str 1\n', /tags/],
    ['a: 1\n---\nb: 2\n', /second document/],
    ['%YAML 1.2\n---\na: 1\n', /directives/],
    ['a:\n  b: 1\n c: 2\n', /indentation|key was expected/],
    ['? complex\n', /complex keys/],
  ]) assert.throws(() => readYaml(text), message, JSON.stringify(text));
  assert.throws(() => readYaml('a: x\n'.repeat(60000)), /too many lines/);
  assert.throws(() => readYaml('x'.repeat(1024 * 1024 + 1)), /larger than 1 MiB/);
  assert.throws(() => readYaml(42), /not text/);
});

test('a document marker, a byte order mark, CRLF line ends, and an empty file', () => {
  assert.deepEqual(read('\uFEFF---\r\na: 1\r\nb:\r\n  - x\r\n...\r\n'), { a: 1, b: ['x'] });
  assert.equal(readYaml(''), null);
  assert.equal(readYaml('# only a comment\n'), null);
});

test('a key named __proto__ is an ordinary key', () => {
  const value = readYaml('__proto__:\n  polluted: true\n');
  assert.equal(Object.getPrototypeOf(value), null);
  assert.deepEqual(plain(value.__proto__), { polluted: true });
  assert.equal({}.polluted, undefined);
});
