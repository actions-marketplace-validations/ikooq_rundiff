import test from 'node:test';
import assert from 'node:assert/strict';
import { compareRuns } from '../../src/core/compare.js';

function makeSnapshot(overrides = {}) {
  return {
    schemaVersion: 1,
    repository: 'owner/repo',
    workflowName: 'CI',
    runId: 100,
    attempt: 1,
    url: 'https://github.com/owner/repo/actions/runs/100',
    status: 'completed',
    conclusion: 'success',
    startedAt: '2026-01-01T00:00:00Z',
    completedAt: '2026-01-01T00:01:00Z',
    jobs: [],
    ...overrides
  };
}

function makeJob(overrides = {}) {
  return {
    id: 1,
    name: 'test (ubuntu, 22)',
    status: 'completed',
    conclusion: 'success',
    startedAt: '2026-01-01T00:00:00Z',
    completedAt: '2026-01-01T00:00:30Z',
    steps: [],
    ...overrides
  };
}

function makeStep(overrides = {}) {
  return {
    number: 1,
    name: 'Checkout',
    status: 'completed',
    conclusion: 'success',
    startedAt: '2026-01-01T00:00:00Z',
    completedAt: '2026-01-01T00:00:05Z',
    ...overrides
  };
}

function deepFreeze(obj) {
  if (obj && typeof obj === 'object') {
    Object.freeze(obj);
    for (const value of Object.values(obj)) {
      deepFreeze(value);
    }
  }
  return obj;
}

test('parallel jobs: summary uses elapsed run wall time, not sum of jobs', () => {
  const baseline = makeSnapshot({
    startedAt: '2026-01-01T00:00:00Z',
    completedAt: '2026-01-01T00:01:00Z', // 60s wall time
    jobs: [
      makeJob({
        id: 1,
        name: 'lint',
        startedAt: '2026-01-01T00:00:00Z',
        completedAt: '2026-01-01T00:00:50Z' // 50s
      }),
      makeJob({
        id: 2,
        name: 'test',
        startedAt: '2026-01-01T00:00:00Z',
        completedAt: '2026-01-01T00:00:55Z' // 55s
      })
    ]
  });

  const candidate = makeSnapshot({
    runId: 101,
    startedAt: '2026-01-01T00:00:00Z',
    completedAt: '2026-01-01T00:01:30Z', // 90s wall time
    jobs: [
      makeJob({
        id: 3,
        name: 'lint',
        startedAt: '2026-01-01T00:00:00Z',
        completedAt: '2026-01-01T00:00:40Z' // 40s
      }),
      makeJob({
        id: 4,
        name: 'test',
        startedAt: '2026-01-01T00:00:00Z',
        completedAt: '2026-01-01T00:01:20Z' // 80s
      })
    ]
  });

  const result = compareRuns(baseline, candidate);
  assert.equal(result.summary.baselineDurationMs, 60_000);
  assert.equal(result.summary.candidateDurationMs, 90_000);
  assert.equal(result.summary.deltaMs, 30_000);
  assert.equal(result.summary.deltaPercent, 50);
  assert.equal(result.jobs.length, 2);
  assert.equal(result.jobs[0].deltaMs, -10_000);
  assert.equal(result.jobs[1].deltaMs, 25_000);
});

test('missing run timestamps do not fall back to job sums', () => {
  const baseline = makeSnapshot({
    startedAt: null,
    completedAt: null,
    jobs: [makeJob({ name: 'build' })]
  });
  const candidate = makeSnapshot({
    jobs: [makeJob({ name: 'build' })]
  });

  const result = compareRuns(baseline, candidate);
  assert.equal(result.summary.baselineDurationMs, null);
  assert.equal(result.summary.candidateDurationMs, 60_000);
  assert.equal(result.summary.deltaMs, null);
  assert.equal(result.summary.deltaPercent, null);
  assert.ok(result.warnings.some((w) => w.includes('Baseline run duration is unknown')));
});

test('reordered steps match by exact name even when step numbers move', () => {
  const baseline = makeSnapshot({
    jobs: [
      makeJob({
        name: 'build',
        steps: [
          makeStep({ number: 1, name: 'Checkout', completedAt: '2026-01-01T00:00:05Z' }),
          makeStep({ number: 2, name: 'Install', completedAt: '2026-01-01T00:00:10Z' })
        ]
      })
    ]
  });
  const candidate = makeSnapshot({
    jobs: [
      makeJob({
        name: 'build',
        steps: [
          makeStep({ number: 1, name: 'Setup Node', completedAt: '2026-01-01T00:00:03Z' }),
          makeStep({ number: 2, name: 'Install', completedAt: '2026-01-01T00:00:15Z' }),
          makeStep({ number: 3, name: 'Checkout', completedAt: '2026-01-01T00:00:05Z' })
        ]
      })
    ]
  });

  const result = compareRuns(baseline, candidate);
  const steps = result.jobs[0].steps;
  assert.deepEqual(
    steps.map((s) => [s.name, s.change]),
    [
      ['Checkout', 'matched'],
      ['Install', 'matched'],
      ['Setup Node', 'added']
    ]
  );
  assert.equal(steps[1].deltaMs, 5_000);
  assert.equal('steps' in steps[0], false);
});

test('added and removed jobs propagate change to their steps', () => {
  const baseline = makeSnapshot({
    jobs: [
      makeJob({
        name: 'old-job',
        steps: [makeStep({ name: 'Cleanup' })]
      })
    ]
  });
  const candidate = makeSnapshot({
    jobs: [
      makeJob({
        name: 'new-job',
        steps: [makeStep({ name: 'Deploy' })]
      })
    ]
  });

  const result = compareRuns(baseline, candidate);
  assert.deepEqual(
    result.jobs.map((j) => [j.name, j.change]),
    [
      ['old-job', 'removed'],
      ['new-job', 'added']
    ]
  );
  assert.equal(result.jobs[0].steps[0].change, 'removed');
  assert.equal(result.jobs[0].deltaMs, null);
  assert.equal(result.jobs[0].statusChanged, false);
  assert.equal(result.jobs[1].steps[0].change, 'added');
  assert.equal(result.jobs[1].deltaMs, null);
  assert.equal(result.jobs[1].statusChanged, false);
});

test('skipped and cancelled states and unknown timestamps', () => {
  const baseline = makeSnapshot({
    jobs: [
      makeJob({
        name: 'deploy',
        status: 'completed',
        conclusion: 'skipped',
        startedAt: '2026-01-01T00:00:00Z',
        completedAt: '2026-01-01T00:00:01Z'
      }),
      makeJob({
        name: 'e2e',
        status: 'completed',
        conclusion: 'cancelled',
        startedAt: '2026-01-01T00:00:00Z',
        completedAt: '2026-01-01T00:00:10Z'
      })
    ]
  });
  const candidate = makeSnapshot({
    jobs: [
      makeJob({
        name: 'deploy',
        status: 'completed',
        conclusion: 'success',
        startedAt: '2026-01-01T00:00:00Z',
        completedAt: '2026-01-01T00:00:20Z'
      }),
      makeJob({
        name: 'e2e',
        status: 'completed',
        conclusion: 'success',
        startedAt: '2026-01-01T00:00:00Z',
        completedAt: '2026-01-01T00:00:20Z'
      })
    ]
  });

  const result = compareRuns(baseline, candidate);
  const [deploy, e2e] = result.jobs;
  assert.equal(deploy.baselineDurationMs, null);
  assert.equal(deploy.candidateDurationMs, 20_000);
  assert.equal(deploy.deltaMs, null);
  assert.equal(deploy.statusChanged, true);

  assert.equal(e2e.baselineDurationMs, 10_000);
  assert.equal(e2e.candidateDurationMs, 20_000);
  assert.equal(e2e.deltaMs, 10_000);
  assert.equal(e2e.statusChanged, true);
});

test('only a time that should exist and does not is a warning; skipped jobs and steps are not', () => {
  const steps = (testConclusion) => [
    makeStep({ name: 'Checkout' }),
    makeStep({ name: 'Upload on release', conclusion: 'skipped', startedAt: null, completedAt: null }),
    makeStep({ name: 'Test', conclusion: testConclusion, completedAt: testConclusion === 'success' ? '2026-01-01T00:00:20Z' : null })
  ];
  const baseline = makeSnapshot({ jobs: [makeJob({ name: 'build', steps: steps('success') }),
    makeJob({ name: 'deploy', conclusion: 'skipped', startedAt: null, completedAt: null })] });
  const candidate = makeSnapshot({ jobs: [makeJob({ name: 'build', steps: steps('failure') }),
    makeJob({ name: 'deploy', conclusion: 'skipped', startedAt: '2026-01-01T00:00:31Z', completedAt: '2026-01-01T00:00:31Z' })] });

  const result = compareRuns(baseline, candidate);
  assert.deepEqual(result.warnings.filter((w) => w.includes('unknown duration')), ['Step "Test" in job "build" has an unknown duration.']);
  const [build, deploy] = result.jobs;
  assert.equal(deploy.baselineDurationMs, null);
  assert.equal(deploy.candidateDurationMs, null);
  assert.deepEqual(build.steps.map((step) => step.candidateDurationMs), [5_000, null, null]);
});

test('zero duration stays 0 and avoids division by zero in deltaPercent', () => {
  const baseline = makeSnapshot({
    startedAt: '2026-01-01T00:00:00Z',
    completedAt: '2026-01-01T00:00:00Z',
    jobs: [
      makeJob({
        name: 'fast',
        startedAt: '2026-01-01T00:00:00Z',
        completedAt: '2026-01-01T00:00:00Z'
      })
    ]
  });
  const candidate = makeSnapshot({
    startedAt: '2026-01-01T00:00:00Z',
    completedAt: '2026-01-01T00:00:10Z',
    jobs: [
      makeJob({
        name: 'fast',
        startedAt: '2026-01-01T00:00:00Z',
        completedAt: '2026-01-01T00:00:05Z'
      })
    ]
  });

  const result = compareRuns(baseline, candidate);
  assert.equal(result.summary.baselineDurationMs, 0);
  assert.equal(result.summary.deltaMs, 10_000);
  assert.equal(result.summary.deltaPercent, null);
  assert.equal(result.jobs[0].baselineDurationMs, 0);
  assert.equal(result.jobs[0].deltaMs, 5_000);
  assert.equal(result.jobs[0].deltaPercent, null);
});

test('ambiguous duplicate job and step names emit one-sided ambiguous rows and warnings', () => {
  const baseline = makeSnapshot({
    jobs: [
      makeJob({ id: 1, name: 'test' }),
      makeJob({ id: 2, name: 'test' }),
      makeJob({
        id: 3,
        name: 'build',
        steps: [
          makeStep({ number: 1, name: 'Run' }),
          makeStep({ number: 2, name: 'Run' })
        ]
      })
    ]
  });
  const candidate = makeSnapshot({
    jobs: [
      makeJob({ id: 4, name: 'test' }),
      makeJob({
        id: 5,
        name: 'build',
        steps: [makeStep({ number: 1, name: 'Run' })]
      })
    ]
  });

  const result = compareRuns(baseline, candidate);
  const testRows = result.jobs.filter((j) => j.name === 'test');
  assert.equal(testRows.length, 3);
  assert.ok(testRows.every((r) => r.change === 'ambiguous' && r.deltaMs === null));
  assert.equal(new Set(testRows.map((r) => r.key)).size, 3);

  const buildRow = result.jobs.find((j) => j.name === 'build');
  assert.equal(buildRow.change, 'matched');
  assert.equal(buildRow.steps.length, 3);
  assert.ok(buildRow.steps.every((s) => s.change === 'ambiguous' && s.deltaMs === null));
  assert.ok(result.warnings.some((w) => w.includes('Ambiguous job name "test"')));
  assert.ok(result.warnings.some((w) => w.includes('Ambiguous step name "Run"')));
});

test('warnings for incompatible repository, workflow, and incomplete runs', () => {
  const baseline = makeSnapshot({
    repository: 'owner/repo-a',
    workflowName: 'CI',
    status: 'in_progress',
    completedAt: null
  });
  const candidate = makeSnapshot({
    repository: 'owner/repo-b',
    workflowName: 'Release',
    status: 'completed'
  });

  const result = compareRuns(baseline, candidate);
  assert.ok(result.warnings.some((w) => w.includes('Repositories differ')));
  assert.ok(result.warnings.some((w) => w.includes('Workflow names differ')));
  assert.ok(result.warnings.some((w) => w.includes('Baseline run status is "in_progress"')));
});

test('validates structural input and schemaVersion', () => {
  assert.throws(() => compareRuns(null, makeSnapshot()), /Invalid baseline snapshot/);
  assert.throws(
    () => compareRuns(makeSnapshot({ schemaVersion: 2 }), makeSnapshot()),
    /schemaVersion 1/
  );
  assert.throws(
    () => compareRuns(makeSnapshot({ jobs: 'not-array' }), makeSnapshot()),
    /"jobs" to be an array/
  );
  assert.throws(
    () => compareRuns(makeSnapshot(), makeSnapshot({ jobs: [{ name: 123, steps: [] }] })),
    /name must be a string/
  );
});

test('does not mutate inputs and produces deterministic output', () => {
  const baseline = deepFreeze(
    makeSnapshot({
      jobs: [makeJob({ name: 'lint', steps: [makeStep({ name: 'ESLint' })] })]
    })
  );
  const candidate = deepFreeze(
    makeSnapshot({
      jobs: [makeJob({ name: 'lint', steps: [makeStep({ name: 'ESLint' })] })]
    })
  );

  const first = compareRuns(baseline, candidate);
  const second = compareRuns(baseline, candidate);
  assert.deepEqual(first, second);
  assert.equal(first.baseline, baseline);
  assert.equal(first.candidate, candidate);
});
