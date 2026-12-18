/**
 * Performance budgets: given a RunDiff result (a history or a comparison of
 * two runs) and the limits a team chose, decide whether the run stayed within
 * them. A budget is a rule a team set, not a finding about a cause: a run can
 * exceed it for reasons RunDiff cannot see.
 *
 * Results:
 * - within_budget: comparable, enough measurements, no limit exceeded.
 * - budget_exceeded: comparable and a limit was exceeded.
 * - insufficient_data: a time is unknown, or fewer timed earlier runs than asked.
 * - not_comparable: the runs did not do the same work (a run that did not
 *   succeed, a rerun of selected jobs, another workflow).
 * - unavailable: there was no result to judge, such as when GitHub could not
 *   be read. The caller passes the reason.
 *
 * Nothing here blocks anything: `shouldFail` is true only for
 * budget_exceeded and only when `failOnRegression` was chosen.
 */
import { isUnsuccessful } from './outcome.js';

export const BUDGET_RESULTS = Object.freeze(['within_budget', 'budget_exceeded', 'insufficient_data', 'not_comparable', 'unavailable']);

/** Informational by default: a 25 % and 30 s increase against at least 3 timed earlier runs. */
export const DEFAULT_BUDGET = Object.freeze({
  maxIncreasePercent: 25,
  minIncreaseSeconds: 30,
  minimumSamples: 3,
  maxDurationSeconds: null,
  failOnRegression: false,
});

const LIMITS = {
  maxIncreasePercent: [0, 10_000],
  minIncreaseSeconds: [0, 7 * 24 * 3600],
  minimumSamples: [1, 5],
  maxDurationSeconds: [1, 35 * 24 * 3600],
};

export const RESULT_LABELS = Object.freeze({
  within_budget: 'Within budget',
  budget_exceeded: 'Budget exceeded',
  insufficient_data: 'Not enough data',
  not_comparable: 'Not comparable',
  unavailable: 'Unavailable',
});

/** Said under every budget result: the limit is a team's rule, not a diagnosis. */
export const BUDGET_NOTE = 'A budget is a limit the team set. Exceeding it does not establish why the run took longer.';

/** The limits that apply, in words. */
export function describeLimits(limits) {
  const parts = [];
  if (limits.minIncreaseSeconds !== null && limits.maxIncreasePercent !== null) {
    parts.push(`an increase of more than ${limits.minIncreaseSeconds} s and more than ${limits.maxIncreasePercent} %`);
  } else if (limits.minIncreaseSeconds !== null) parts.push(`an increase of more than ${limits.minIncreaseSeconds} s`);
  else if (limits.maxIncreasePercent !== null) parts.push(`an increase of more than ${limits.maxIncreasePercent} %`);
  if (limits.maxDurationSeconds !== null) parts.push(`a run longer than ${limits.maxDurationSeconds} s`);
  const exceeds = parts.length ? `Exceeded by ${parts.join(', or ')}` : 'No limit set';
  const samples = `at least ${limits.minimumSamples} timed earlier run${limits.minimumSamples === 1 ? '' : 's'}`;
  return `${exceeds}; ${samples}; ${limits.failOnRegression ? 'fails the step when exceeded' : 'informational, never fails'}.`;
}

/** A budget input that cannot be used, said so a person can fix it. */
export class BudgetError extends Error {}

function limit(name, value) {
  if (value === null || value === undefined || value === '') return null;
  const number = typeof value === 'string' ? Number(value.trim()) : value;
  const [low, high] = LIMITS[name];
  if (typeof number !== 'number' || !Number.isFinite(number) || number < low || number > high ||
      (name === 'minimumSamples' && !Number.isInteger(number))) {
    throw new BudgetError(`${name} must be ${name === 'minimumSamples' ? 'a whole number' : 'a number'} from ${low} to ${high}, or empty to leave it out.`);
  }
  return number;
}

function flag(name, value) {
  if (value === undefined || value === null || value === '') return false;
  if (value === true || value === false) return value;
  const text = String(value).trim().toLowerCase();
  if (text === 'true') return true;
  if (text === 'false') return false;
  throw new BudgetError(`${name} must be true or false.`);
}

/**
 * A checked budget from user input (numbers, or strings from an Action input
 * or a command line). Missing keys take the defaults; an empty value turns a
 * limit off. Unknown keys are refused, so a typo does not silently do nothing.
 */
export function normalizeBudget(input = {}) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) throw new BudgetError('A budget must be an object.');
  for (const key of Object.keys(input)) {
    if (!Object.hasOwn(DEFAULT_BUDGET, key)) throw new BudgetError(`Unknown budget setting: ${String(key).slice(0, 40)}.`);
  }
  const pick = key => (Object.hasOwn(input, key) ? input[key] : DEFAULT_BUDGET[key]);
  return Object.freeze({
    maxIncreasePercent: limit('maxIncreasePercent', pick('maxIncreasePercent')),
    minIncreaseSeconds: limit('minIncreaseSeconds', pick('minIncreaseSeconds')),
    minimumSamples: limit('minimumSamples', pick('minimumSamples')) ?? 1,
    maxDurationSeconds: limit('maxDurationSeconds', pick('maxDurationSeconds')),
    failOnRegression: flag('failOnRegression', pick('failOnRegression')),
  });
}

const known = value => typeof value === 'number' && Number.isFinite(value);

/** The measurements of a history or a two-run comparison, in one shape. */
function measure(result) {
  if (result && Array.isArray(result.sampleRuns)) {
    return {
      mode: 'history', candidate: result.candidate, baseline: null,
      candidateMs: known(result.candidateDurationMs) ? result.candidateDurationMs : null,
      baselineMs: known(result.baselineMedianMs) ? result.baselineMedianMs : null,
      sampleCount: Number.isInteger(result.sampleCount) ? result.sampleCount : 0,
      baselineMinMs: known(result.baselineMinMs) ? result.baselineMinMs : null,
      baselineMaxMs: known(result.baselineMaxMs) ? result.baselineMaxMs : null,
      differentJobs: result.differentJobs ?? null,
      noBaselineReason: result.noBaselineReason ?? null,
    };
  }
  if (result && result.summary && result.baseline && result.candidate) {
    const baselineMs = known(result.summary.baselineDurationMs) ? result.summary.baselineDurationMs : null;
    return {
      mode: 'pair', candidate: result.candidate, baseline: result.baseline,
      candidateMs: known(result.summary.candidateDurationMs) ? result.summary.candidateDurationMs : null,
      baselineMs, sampleCount: baselineMs === null ? 0 : 1, baselineMinMs: baselineMs, baselineMaxMs: baselineMs,
      differentJobs: result.differentJobs ?? null, noBaselineReason: null,
    };
  }
  return null;
}

const seconds = ms => Math.round(ms / 100) / 10;

function measurements(m) {
  const changeMs = m.candidateMs !== null && m.baselineMs !== null ? m.candidateMs - m.baselineMs : null;
  // No percentage from a zero baseline: it would be a division by zero.
  const changePercent = changeMs !== null && m.baselineMs > 0 ? (changeMs / m.baselineMs) * 100 : null;
  return { mode: m.mode, candidateMs: m.candidateMs, baselineMs: m.baselineMs, changeMs, changePercent, sampleCount: m.sampleCount };
}

/** Why these runs cannot be judged against each other, or null. */
function incomparable(m) {
  const candidate = m.candidate;
  if (candidate?.status && candidate.status !== 'completed') return 'The run has not finished.';
  if (isUnsuccessful(candidate) || (candidate?.conclusion && candidate.conclusion !== 'success')) {
    return `The run did not succeed (${candidate.conclusion}). A run that stops early or fails is not faster or slower work, so its time is not judged.`;
  }
  if (Number.isInteger(candidate?.attempt) && candidate.attempt > 1) {
    return 'The run is a rerun (attempt ' + candidate.attempt + '), which may contain only the jobs that ran again, so its time is not judged.';
  }
  if (m.baseline) {
    if (m.baseline.conclusion && m.baseline.conclusion !== 'success') {
      return `The baseline run did not succeed (${m.baseline.conclusion}), so it is not a measure of the usual time.`;
    }
    const before = m.baseline.context?.workflowId;
    const after = candidate?.context?.workflowId;
    if (known(before) && known(after) && before !== after) return 'The two runs belong to different workflows.';
  }
  return null;
}

function decision(result, reason, base) {
  return { ...base, result, exceeded: result === 'budget_exceeded', shouldFail: result === 'budget_exceeded' && base.limits.failOnRegression, reason };
}

/**
 * Judge one result against a budget. `result` is what analyzeHistory or
 * compareRuns returned; pass null with `unavailableReason` when there is none.
 * Returns plain data: the result, the reason, the measurements, the limits,
 * each check, and warnings.
 */
export function evaluateBudget(result, budgetInput = DEFAULT_BUDGET, { unavailableReason = null } = {}) {
  const limits = normalizeBudget(budgetInput);
  const m = measure(result);
  const warnings = [];
  const checks = [];
  if (!m) {
    return decision('unavailable', unavailableReason ?? 'There is no result to judge.', {
      measurements: { mode: null, candidateMs: null, baselineMs: null, changeMs: null, changePercent: null, sampleCount: 0 },
      limits, checks, warnings,
    });
  }
  const values = measurements(m);
  const base = { measurements: values, limits, checks, warnings };
  const why = incomparable(m);
  if (why) return decision('not_comparable', why, base);
  if (m.differentJobs) {
    warnings.push('Jobs that ran in only one of the runs finished after the other run had ended, so the time difference may come from them.');
  }

  // An absolute limit needs only this run's time.
  if (limits.maxDurationSeconds !== null) {
    if (m.candidateMs === null) {
      checks.push({ name: 'max-duration', status: 'unknown', detail: 'The run\'s elapsed time is unknown.' });
    } else {
      const over = m.candidateMs > limits.maxDurationSeconds * 1000;
      checks.push({ name: 'max-duration', status: over ? 'exceeded' : 'passed',
        detail: `${seconds(m.candidateMs)} s against a limit of ${limits.maxDurationSeconds} s.` });
    }
  }

  const relative = limits.maxIncreasePercent !== null || limits.minIncreaseSeconds !== null;
  let relativeReason = null;
  if (relative) {
    if (m.candidateMs === null || m.baselineMs === null) {
      relativeReason = m.candidateMs === null ? 'The run\'s elapsed time is unknown.'
        : m.noBaselineReason ?? 'No earlier time is known to compare with.';
      checks.push({ name: 'increase', status: 'unknown', detail: relativeReason });
    } else if (m.sampleCount < limits.minimumSamples) {
      relativeReason = `${m.sampleCount} timed earlier run${m.sampleCount === 1 ? '' : 's'}, fewer than the ${limits.minimumSamples} this budget asks for.`;
      checks.push({ name: 'increase', status: 'unknown', detail: relativeReason });
    } else {
      const overSeconds = limits.minIncreaseSeconds === null || values.changeMs > limits.minIncreaseSeconds * 1000;
      // From a zero baseline any increase is larger than any percentage.
      const overPercent = limits.maxIncreasePercent === null || (values.changeMs > 0 &&
        (values.changePercent === null || values.changePercent > limits.maxIncreasePercent));
      const over = values.changeMs > 0 && overSeconds && overPercent;
      const parts = [];
      if (limits.minIncreaseSeconds !== null) parts.push(`more than ${limits.minIncreaseSeconds} s`);
      if (limits.maxIncreasePercent !== null) parts.push(`more than ${limits.maxIncreasePercent} %`);
      const change = values.changePercent === null ? `${seconds(values.changeMs)} s` : `${seconds(values.changeMs)} s (${Math.round(values.changePercent * 10) / 10} %)`;
      checks.push({ name: 'increase', status: over ? 'exceeded' : 'passed', detail: `Change ${change}; the budget allows an increase of ${parts.join(' and ')} only when both are reached.` });
      if (over && m.mode === 'history' && m.baselineMaxMs !== null && m.candidateMs <= m.baselineMaxMs) {
        warnings.push('This time is within the range of the earlier runs, so the increase over their median may be ordinary variation.');
      }
    }
  }

  const exceeded = checks.filter(check => check.status === 'exceeded');
  if (exceeded.length) {
    const names = exceeded.map(check => (check.name === 'max-duration' ? 'the maximum duration' : 'the allowed increase')).join(' and ');
    return decision('budget_exceeded', `The run exceeded ${names}. This is a limit the budget sets, not a proven cause.`, base);
  }
  if (checks.some(check => check.status === 'unknown')) {
    return decision('insufficient_data', relativeReason ?? 'The run\'s elapsed time is unknown.', base);
  }
  if (!checks.length) return decision('within_budget', 'No limit is set, so nothing was checked.', base);
  return decision('within_budget', 'The run stayed within every limit that was checked.', base);
}
