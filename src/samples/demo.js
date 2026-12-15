const timestamp = seconds => new Date(Date.UTC(2026, 0, 15, 12, 0, seconds)).toISOString();
export const SYNTHETIC_REPOSITORY = 'example/rundiff-demo';
export function isSyntheticDemoUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.hostname === 'github.com' && url.pathname.startsWith(`/${SYNTHETIC_REPOSITORY}/actions/runs/`);
  } catch { return false; }
}
function step(number, name, start, end, conclusion = 'success') {
  return { number, name, status: 'completed', conclusion, startedAt: timestamp(start), completedAt: timestamp(end) };
}
function job(id, name, start, end, steps, conclusion = 'success') {
  return { id, name, status: 'completed', conclusion, startedAt: timestamp(start), completedAt: timestamp(end), steps };
}
function run(runId, duration, jobs) {
  return { schemaVersion: 1, repository: 'example/rundiff-demo', workflowName: 'CI', runId, attempt: 1,
    url: `https://github.com/example/rundiff-demo/actions/runs/${runId}`, status: 'completed', conclusion: 'success',
    startedAt: timestamp(0), completedAt: timestamp(duration), jobs };
}

// Entirely synthetic: these IDs do not identify a real repository or real runs.
export function createDemo() {
  return {
    baseline: run(101, 248, [
      job(1, 'test (ubuntu, Node 22)', 0, 248, [step(1, 'Checkout', 0, 8), step(2, 'Install dependencies', 8, 50), step(3, 'Run tests', 50, 180), step(4, 'Build', 180, 245)]),
      job(2, 'lint', 0, 34, [step(1, 'Checkout', 0, 8), step(2, 'Lint', 8, 34)]),
      job(3, 'legacy checks', 0, 45, [step(1, 'Check legacy output', 0, 45)])
    ]),
    candidate: run(102, 480, [
      job(11, 'test (ubuntu, Node 22)', 0, 480, [step(1, 'Checkout', 0, 8), step(2, 'Install dependencies', 8, 154), step(3, 'Run tests', 154, 415), step(4, 'Build', 415, 477)]),
      job(12, 'lint', 0, 29, [step(1, 'Checkout', 0, 8), step(2, 'Lint', 8, 29)]),
      job(13, 'typecheck', 0, 52, [step(1, 'Typecheck', 0, 52)])
    ])
  };
}

// Five complete first-attempt successes with small natural variation. The
// candidate is the same 8:00 run used by the two-run replay example.
export function createHistoryDemo() {
  const { baseline, candidate } = createDemo();
  const durations = [248, 256, 260, 268, 280];
  const baselines = durations.map((duration, index) => {
    const snapshot = structuredClone(baseline);
    snapshot.runId = 91 + index;
    snapshot.url = `https://github.com/example/rundiff-demo/actions/runs/${snapshot.runId}`;
    snapshot.completedAt = timestamp(duration);
    snapshot.jobs[0].completedAt = timestamp(duration);
    snapshot.jobs[0].steps.at(-1).completedAt = timestamp(duration - 3);
    return snapshot;
  });
  return { candidate, baselines, branch: 'main', excludedReruns: 0 };
}

// A run that failed in its tests and skipped the job after them, against the
// last success. Entirely synthetic, like the other examples.
export function createFailureDemo() {
  const baseline = run(121, 292, [
    job(21, 'test (ubuntu, Node 22)', 0, 248, [step(1, 'Checkout', 0, 8), step(2, 'Install dependencies', 8, 50), step(3, 'Run tests', 50, 180), step(4, 'Build', 180, 245)]),
    job(22, 'lint', 0, 34, [step(1, 'Checkout', 0, 8), step(2, 'Lint', 8, 34)]),
    job(23, 'package', 252, 292, [step(1, 'Checkout', 252, 258), step(2, 'Pack', 258, 290)]),
  ]);
  const candidate = run(122, 197, [
    job(31, 'test (ubuntu, Node 22)', 0, 196, [step(1, 'Checkout', 0, 8), step(2, 'Install dependencies', 8, 49),
      step(3, 'Run tests', 49, 195, 'failure'),
      { number: 4, name: 'Build', status: 'completed', conclusion: 'skipped', startedAt: null, completedAt: null }], 'failure'),
    job(32, 'lint', 0, 33, [step(1, 'Checkout', 0, 8), step(2, 'Lint', 8, 33)]),
    { id: 33, name: 'package', status: 'completed', conclusion: 'skipped', startedAt: timestamp(197), completedAt: timestamp(197), steps: [] },
  ]);
  candidate.conclusion = 'failure';
  return { baseline, candidate };
}
