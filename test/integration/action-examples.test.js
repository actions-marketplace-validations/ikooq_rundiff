import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readYaml } from '../../src/core/workflow-yaml.js';

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const EXAMPLES = readdirSync(new URL('../../docs/examples/', import.meta.url)).filter(name => name.endsWith('.yml'));
const metadata = readYaml(read('action.yml'));
const PIN = /ikooq\/rundiff@([0-9a-f]{40}) # (v\d+\.\d+\.\d+)/g;

test('every example workflow reads as YAML, asks only for actions: read, and uses inputs the action has', () => {
  assert.ok(EXAMPLES.length >= 3);
  for (const name of EXAMPLES) {
    const text = read(`docs/examples/${name}`);
    const workflow = readYaml(text);
    assert.deepEqual({ ...workflow.permissions }, { actions: 'read' }, name);
    assert.doesNotMatch(text, /pull_request_target|secrets\.|\bcheckout\b|contents: write/, name);
    const steps = Object.values(workflow.jobs).flatMap(job => job.steps);
    const uses = steps.filter(step => step.uses);
    assert.ok(uses.length > 0, name);
    for (const step of uses) {
      assert.match(step.uses, /^ikooq\/rundiff@[0-9a-f]{40}$/, `${name}: pinned to a full commit SHA`);
      for (const input of Object.keys(step.with ?? {})) assert.ok(Object.hasOwn(metadata.inputs, input), `${name}: ${input} is an input of action.yml`);
    }
    for (const job of Object.values(workflow.jobs)) assert.ok(job['timeout-minutes'] <= 10, name);
  }
});

test('the docs and this repository pin the same action commit', () => {
  const pins = new Set();
  for (const path of ['README.md', 'docs/ACTION.md', 'docs/INSTALL.md', '.github/workflows/rundiff.yml', ...EXAMPLES.map(name => `docs/examples/${name}`)]) {
    const found = [...read(path).matchAll(PIN)].map(match => match[1]);
    assert.ok(found.length > 0, `${path} names a pinned commit`);
    for (const sha of found) pins.add(sha);
  }
  assert.equal(pins.size, 1, [...pins].join(', '));
});

test('the README opens with the minimal example workflow and says where to save it', () => {
  const readme = read('README.md');
  const first = readme.indexOf('```yaml\n');
  assert.ok(first > 0 && first < readme.indexOf('## Web app'), 'the first YAML block is in the GitHub Action section at the top');
  const block = readme.slice(first + 8, readme.indexOf('\n```', first + 8));
  assert.deepEqual(readYaml(block), readYaml(read('docs/examples/rundiff-minimal.yml')));
  const intro = readme.slice(0, first);
  assert.match(intro, /`\.github\/workflows\/rundiff\.yml` on your default branch/);
  assert.match(intro, /Replace `CI` with the `name:`/);
});

test('action.yml is ready for a Marketplace listing: name, description under 125 characters, branding', () => {
  assert.equal(metadata.name, 'RunDiff timing summary');
  assert.ok(metadata.description.length < 125, `${metadata.description.length} characters`);
  assert.deepEqual({ ...metadata.branding }, { icon: 'clock', color: 'blue' });
  assert.equal(metadata.runs.using, 'node24');
  for (const [name, input] of Object.entries(metadata.inputs)) assert.ok(input.description?.length > 10, name);
  for (const [name, output] of Object.entries(metadata.outputs)) assert.ok(output.description?.length > 10, name);
});
