import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_COMBINATIONS, expandMatrix, historyMatrixWarning, matrixChanges, matrixJobNames, nameTemplate, pairMatrixWarning, sharedJobNames,
} from '../../src/core/matrix.js';

const plain = value => JSON.parse(JSON.stringify(value));
const workflow = (job, id = 'build') => `jobs:\n  ${id}:\n${job.split('\n').map(line => `    ${line}`).join('\n')}\n`;
const names = text => Object.fromEntries([...matrixJobNames(text)].map(([name, { jobId, values }]) => [name, { jobId, values: plain(values) }]));

test('a matrix expands as GitHub documents it, include and exclude included', () => {
  // The example from GitHub's documentation of jobs.<job_id>.strategy.matrix.include.
  assert.deepEqual(plain(expandMatrix({
    fruit: ['apple', 'pear'], animal: ['cat', 'dog'],
    include: [{ color: 'green' }, { color: 'pink', animal: 'cat' }, { fruit: 'apple', shape: 'circle' }, { fruit: 'banana' }, { fruit: 'banana', animal: 'cat' }],
  })), [
    { fruit: 'apple', animal: 'cat', color: 'pink', shape: 'circle' },
    { fruit: 'apple', animal: 'dog', color: 'green', shape: 'circle' },
    { fruit: 'pear', animal: 'cat', color: 'pink' },
    { fruit: 'pear', animal: 'dog', color: 'green' },
    { fruit: 'banana' },
    { fruit: 'banana', animal: 'cat' },
  ]);
  // An exclude entry only has to match the keys it names, also inside object values.
  assert.deepEqual(plain(expandMatrix({ os: ['a', 'b'], v: [1, 2], exclude: [{ os: 'b', v: 2 }] })),
    [{ os: 'a', v: 1 }, { os: 'a', v: 2 }, { os: 'b', v: 1 }]);
  assert.deepEqual(plain(expandMatrix({ cfg: [{ os: 'a', cc: 'x' }, { os: 'b', cc: 'y' }], exclude: [{ cfg: { os: 'b' } }] })),
    [{ cfg: { os: 'a', cc: 'x' } }]);
  // Only include entries: each is a combination of its own.
  assert.deepEqual(plain(expandMatrix({ include: [{ target: 'x', os: 'a' }, { target: 'y', os: 'b' }] })),
    [{ target: 'x', os: 'a' }, { target: 'y', os: 'b' }]);
});

test('a matrix RunDiff cannot know before the run starts is not expanded', () => {
  for (const matrix of [
    '${{ fromJSON(needs.setup.outputs.matrix) }}',
    { os: '${{ fromJSON(inputs.os) }}' },
    { os: ['ubuntu', '${{ inputs.extra }}'] },
    { include: '${{ fromJSON(needs.a.outputs.b) }}' },
    { include: [{ os: { name: '${{ vars.RUNNER }}' } }] },
    { os: [] },
    { os: ['a'], include: ['not an object'] },
    { __proto__: null, ['__proto__']: ['a'] },
    { include: [] },
    null,
  ]) assert.equal(expandMatrix(matrix), null, JSON.stringify(matrix));
  const big = { a: Array.from({ length: 16 }, (_, i) => i), b: Array.from({ length: 17 }, (_, i) => i) };
  assert.equal(expandMatrix(big), null, `more than ${MAX_COMBINATIONS} jobs`);
  assert.equal(expandMatrix({ a: big.a, b: big.a }).length, MAX_COMBINATIONS);
  // Past the limit no further axis is multiplied out, however many it has.
  let multiplied = 0;
  class Axis extends Array { map(...args) { multiplied++; return super.map(...args); } }
  assert.equal(expandMatrix({ ...big, c: Axis.from(Array.from({ length: 1000 }, (_, i) => i)) }), null);
  assert.equal(multiplied, 0);
});

test('only names made of text and plain matrix values are read', () => {
  assert.deepEqual(nameTemplate('Build ${{ matrix.target }} on ${{ Matrix.Runner.name }}'), ['Build ', ['target'], ' on ', ['Runner', 'name'], '']);
  for (const name of ['Build', 'Build ${{ matrix.name || matrix.python }}', 'Test ${{ toJSON(matrix) }}', '${{ matrix }}',
    "${{ matrix['os'] }}", 'x ${{ inputs.os }}', 'x ${{ matrix.os }} ${{', null, undefined, 7]) {
    assert.equal(nameTemplate(name), null, String(name));
  }
});

test('each name maps to the combination behind it, rendered as GitHub renders job names', () => {
  const text = workflow(['name: "dist (${{ matrix.target }}) py${{ matrix.py }} ${{ matrix.opt.level }}${{ matrix.missing }} "',
    'strategy:', '  matrix:', '    include:',
    '      - { target: x86_64, os: ubuntu-24.04, py: 3.10, opt: { level: true } }',
    '      - { target: aarch64, os: macos-15, py: "3.10", opt: { level: 2 } }'].join('\n'));
  assert.deepEqual(names(text), {
    'dist (x86_64) py3.1 true': { jobId: 'build', values: { target: 'x86_64', os: 'ubuntu-24.04', py: 3.1, opt: { level: true } } },
    'dist (aarch64) py3.10 2': { jobId: 'build', values: { target: 'aarch64', os: 'macos-15', py: '3.10', opt: { level: 2 } } },
  });
});

test('names that two combinations or two jobs share are left out, like the jobs that cannot be read', () => {
  const text = ['jobs:',
    '  test:', '    name: Test ${{ matrix.os }}', '    strategy:', '      matrix:', '        os: [a, b]', '        node: [20, 22]',
    '  other:', '    name: Lint ${{ matrix.os }}', '    strategy:', '      matrix:', '        os: [a]',
    '  again:', '    name: Lint ${{ matrix.os }}', '    strategy:', '      matrix:', '        os: [a, c]',
    '  called:', '    name: Call ${{ matrix.os }}', '    uses: ./.github/workflows/x.yml', '    strategy:', '      matrix:', '        os: [a]',
    '  object:', '    name: Obj ${{ matrix.cfg }}', '    strategy:', '      matrix:', '        cfg: [{ a: 1 }]',
    '  plain:', '    name: Plain', '    strategy:', '      matrix:', '        os: [a]',
    '  single:', '    runs-on: x',
  ].join('\n');
  assert.deepEqual(Object.keys(names(text)), ['Lint c']);
  assert.equal(matrixJobNames('jobs: [\n'), null);
  assert.equal(matrixJobNames('name: x\n'), null);
  assert.equal(matrixJobNames('jobs:\n  a: 1\n').size, 0);
});

const before = matrixJobNames(workflow(['name: Package ${{ matrix.target }}', 'strategy:', '  matrix:', '    include:',
  '      - { target: linux-x64, os: ubuntu-22.04, flags: { lto: thin } }',
  '      - { target: darwin-arm64, os: macos-14 }',
  '      - { target: win32-x64, os: windows-2022 }'].join('\n')));
const after = matrixJobNames(workflow(['name: Package ${{ matrix.target }}', 'strategy:', '  matrix:', '    include:',
  '      - { target: linux-x64, os: ubuntu-24.04, flags: { lto: fat }, cc: "clang\n          -O2" }',
  '      - { target: darwin-arm64, os: macos-14 }',
  '      - { target: win32-x64, os: windows-2025 }'].join('\n')));

test('a matched job whose hidden matrix values changed between the files is reported, field by field', () => {
  const jobs = ['Package linux-x64', 'Package darwin-arm64', 'Package win32-x64', 'Docs'];
  assert.deepEqual(matrixChanges(before, after, jobs), [
    { job: 'Package darwin-arm64', differences: [] },
    { job: 'Package linux-x64', differences: [
      { key: 'cc', before: 'not set', after: 'clang -O2' },
      { key: 'flags.lto', before: 'thin', after: 'fat' },
      { key: 'os', before: 'ubuntu-22.04', after: 'ubuntu-24.04' },
    ] },
    { job: 'Package win32-x64', differences: [{ key: 'os', before: 'windows-2022', after: 'windows-2025' }] },
  ]);
  assert.deepEqual(matrixChanges(null, after, jobs), []);
  assert.deepEqual(matrixChanges(before, before, jobs).flatMap(change => change.differences), []);
  // The same name from a different job is a different job.
  const renamed = matrixJobNames(workflow(['name: Package ${{ matrix.target }}', 'strategy:', '  matrix:', '    include:',
    '      - { target: linux-x64, os: ubuntu-24.04 }'].join('\n'), 'package'));
  assert.deepEqual(matrixChanges(before, renamed, jobs), []);
});

test('the pair warning names the job and the values, and says what it means for the match', () => {
  const changes = matrixChanges(before, after, ['Package linux-x64', 'Package win32-x64', 'Package darwin-arm64']);
  assert.equal(pairMatrixWarning([changes[2]]), 'The workflow file at each run\'s commit gives job "Package win32-x64" different matrix values, which its name does not show: os: windows-2022 → windows-2025. Matched by name, the two jobs may not have done the same work.');
  assert.equal(pairMatrixWarning(changes), 'The workflow file at each run\'s commit gives 2 jobs different matrix values, which their names do not show: "Package linux-x64" (cc: not set → clang -O2; flags.lto: thin → fat and 1 more) and "Package win32-x64" (os: windows-2022 → windows-2025). Matched by name, these jobs may not have done the same work.');
  assert.equal(pairMatrixWarning([changes[0]]), null);
  assert.equal(pairMatrixWarning([]), null);
  assert.equal(pairMatrixWarning(undefined), null);
  const many = ['a', 'b', 'c', 'd'].map(job => ({ job, differences: [{ key: 'os', before: '1', after: '2' }] }));
  assert.match(pairMatrixWarning(many), /^The workflow file at each run's commit gives 4 jobs .*"a" \(os: 1 → 2\), "b" \(os: 1 → 2\) and 2 more\. /);
  // A long job name keeps both ends.
  const long = pairMatrixWarning([{ job: `${'x'.repeat(100)} end`, differences: [{ key: 'k', before: 'a', after: 'b' }] }]);
  assert.match(long, /job "x{43}…x{16} end" different/);
});

test('long or multi-line values are shortened to one line', () => {
  const longBefore = matrixJobNames(workflow(['name: J ${{ matrix.t }}', 'strategy:', '  matrix:', '    include:', `      - { t: a, cmd: "${'x'.repeat(200)}" }`].join('\n')));
  const longAfter = matrixJobNames(workflow(['name: J ${{ matrix.t }}', 'strategy:', '  matrix:', '    include:', '      - t: a', '        cmd: |', '          one', '          two'].join('\n')));
  const [{ differences: [difference] }] = matrixChanges(longBefore, longAfter, ['J a']);
  assert.equal(difference.before.length, 120);
  assert.ok(difference.before.endsWith('…'));
  assert.equal(difference.after, 'one two');
});

test('the history warning counts, for each job, the earlier runs whose files differ', () => {
  const differs = [{ key: 'os', before: 'macos-14', after: 'macos-15' }];
  const perRun = [
    [{ job: 'dist (arm)', differences: [] }, { job: 'dist (x86)', differences: [] }],
    [{ job: 'dist (arm)', differences: differs }, { job: 'dist (x86)', differences: [] }],
    [{ job: 'dist (arm)', differences: [{ key: 'os', before: 'macos-13', after: 'macos-15' }] }],
  ];
  assert.equal(historyMatrixWarning(perRun), 'The workflow file gives job "dist (arm)" different matrix values in 2 of 3 earlier runs than in this run, which its name does not show: os: macos-14 → macos-15 in the newest of them. Its median may mix runs that did not do the same work.');
  perRun[1][1] = { job: 'dist (x86)', differences: differs };
  assert.equal(historyMatrixWarning(perRun), 'The workflow file gives 2 jobs different matrix values in some earlier runs than in this run, which their names do not show: "dist (arm)" (2 of 3 earlier runs; os: macos-14 → macos-15) and "dist (x86)" (1 of 2 earlier runs; os: macos-14 → macos-15). Their medians may mix runs that did not do the same work.');
  assert.equal(historyMatrixWarning([perRun[0]]), null);
  assert.equal(historyMatrixWarning([]), null);
});

test('jobs are compared only under names that occur once in each run, as RunDiff matches them', () => {
  const run = (...jobs) => ({ jobs: jobs.map(name => ({ name })) });
  assert.deepEqual(sharedJobNames(run('a', 'b', 'b', 'c'), run('a', 'b', 'c', 'c', 'd')), ['a']);
  assert.deepEqual(sharedJobNames(null, run('a')), []);
});
