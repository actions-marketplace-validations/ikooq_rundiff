// The GitHub Action: load a finished run of this repository with the job's own
// token, compare it with the same code the web app uses, and write the result to
// the job summary. It never checks out or runs code from the analyzed run, never
// comments on a pull request, and never prints imported text to the log.
import { analyzeLoadedHistory, analyzePair } from '../src/core/analysis.js';
import { BudgetError, RESULT_LABELS, evaluateBudget, normalizeBudget } from '../src/core/budgets.js';
import { loadHistory, loadPrevious } from '../src/github/load.js';
import { attemptUrl } from '../src/github/previous.js';
import { renderBudgetMarkdown, renderHistoryMarkdownSummary, renderMarkdownSummary } from '../src/io/markdown.js';
import { buildHistoryShareUrl, buildShareUrl } from '../src/ui/share.js';

export const API_ORIGIN = 'https://api.github.com';
export const APP_URL = 'https://ikooq.github.io/rundiff/';
const REPOSITORY = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;
const MODES = ['history', 'previous'];
const UNAVAILABLE_POLICIES = ['warn', 'fail'];
/** The budget inputs, with their action.yml defaults for a run without the runner. */
const BUDGET_INPUTS = Object.freeze({
  'max-increase-percent': ['maxIncreasePercent', '25'],
  'min-increase-seconds': ['minIncreaseSeconds', '30'],
  'minimum-samples': ['minimumSamples', '3'],
  'max-duration-seconds': ['maxDurationSeconds', ''],
  'fail-on-regression': ['failOnRegression', 'false'],
});

/** A problem with how the action was set up, as opposed to what GitHub answered. */
export class InputError extends Error {}

function wholeNumber(text, name) {
  if (!/^[1-9]\d{0,15}$/.test(text) || !Number.isSafeInteger(Number(text))) {
    throw new InputError(`${name} must be a positive whole number.`);
  }
  return Number(text);
}

/**
 * Read and check the inputs and the runner's environment. Without a run-id, the
 * run and attempt come from the workflow_run event; an explicit run-id never takes
 * the triggering run's attempt.
 */
export function readInputs(env, event = null) {
  // The runner passes the input "run-id" as INPUT_RUN-ID.
  const input = name => String(env[`INPUT_${name.toUpperCase()}`] ?? '').trim();
  if ((env.GITHUB_SERVER_URL || 'https://github.com') !== 'https://github.com' || (env.GITHUB_API_URL || API_ORIGIN) !== API_ORIGIN) {
    throw new InputError('RunDiff supports repositories on github.com only.');
  }
  const repository = String(env.GITHUB_REPOSITORY ?? '');
  if (!REPOSITORY.test(repository) || repository.split('/')[1].replace(/\./g, '') === '') {
    throw new InputError('GITHUB_REPOSITORY is missing or invalid. Run this action in a GitHub Actions job.');
  }
  const triggering = event?.workflow_run ?? null;
  const explicit = input('run-id');
  const runText = explicit || String(triggering?.id ?? '');
  if (!runText) throw new InputError('No run to analyze. Trigger the workflow with workflow_run, or set the run-id input.');
  const runId = wholeNumber(runText, 'run-id');
  if (String(runId) === String(env.GITHUB_RUN_ID ?? '')) {
    throw new InputError('run-id is the run this action is part of, which has not finished. Analyze another run, for example from a workflow_run trigger.');
  }
  const attemptText = input('run-attempt') || (explicit ? '' : String(triggering?.run_attempt ?? ''));
  const attempt = attemptText ? wholeNumber(attemptText, 'run-attempt') : null;
  const mode = input('compare-with') || 'history';
  if (!MODES.includes(mode)) throw new InputError('compare-with must be history or previous.');
  // The runner always passes an input's default; a missing variable (a test, a local run) gets the same.
  const budgetInput = {};
  for (const [name, [key, fallback]] of Object.entries(BUDGET_INPUTS)) {
    const raw = env[`INPUT_${name.toUpperCase()}`];
    budgetInput[key] = raw === undefined ? fallback : String(raw).trim();
  }
  let budget;
  try { budget = normalizeBudget(budgetInput); } catch (error) {
    if (!(error instanceof BudgetError)) throw error;
    const [name] = Object.entries(BUDGET_INPUTS).find(([, [key]]) => error.message.startsWith(key)) ?? [];
    throw new InputError(name ? error.message.replace(/^\w+/, name) : error.message);
  }
  const onUnavailable = input('on-unavailable') || 'warn';
  if (!UNAVAILABLE_POLICIES.includes(onUnavailable)) throw new InputError('on-unavailable must be warn or fail.');
  const token = input('token');
  if (!token) throw new InputError('No token. Leave the token input at its default and give the job permissions: actions: read.');
  // A header cannot hold spaces, line breaks, or other characters, and saying so must not show the value.
  if (!/^[\x21-\x7e]{1,1000}$/.test(token)) throw new InputError('The token input is not a valid token. Leave it at its default.');
  return { repository, runId, attempt, mode, token, budget, onUnavailable };
}

/**
 * GitHub could not be read for a reason another run may not repeat: no answer,
 * a 5xx, or the rate limit. Anything else (a wrong run ID, missing permissions)
 * is a setup problem and always fails.
 */
export function isUnavailable(error) {
  return !(error instanceof InputError) && (error?.kind === 'rate-limit' || error?.kind === 'network' || error?.transient === true);
}

/**
 * fetch that adds the token, and only for the GitHub REST API. Node drops the
 * Authorization header if a response redirects to another origin.
 */
export function authorizedFetch(token, fetchImpl = globalThis.fetch) {
  return (url, init = {}) => {
    const target = new URL(String(url));
    if (target.origin !== API_ORIGIN) return Promise.reject(new Error('RunDiff sends its token to api.github.com only.'));
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${token}`);
    headers.set('User-Agent', 'rundiff-action');
    return fetchImpl(target.href, { ...init, headers });
  };
}

/** Advice written for the web app, said the way a workflow can act on it. */
export function forAction(text) {
  if (text === null || text === undefined) return text;
  return String(text)
    .replace(' To see this run on its own, choose Compare with history.', ' To see this run on its own, use compare-with: history.')
    .replace(/ Compare two run URLs manually\./g, '');
}

/** One line for the log and the error annotation. */
export function errorMessage(error) {
  if (error instanceof InputError) return error.message;
  if (error?.kind === 'rate-limit') return 'GitHub API rate limit reached for this repository\'s token. Run the workflow again later.';
  if (error?.status === 401) return 'GitHub did not accept the token. Leave the token input at its default.';
  if (error?.status === 403) return 'GitHub denied access. Give the job permissions: actions: read.';
  if (error?.status === 404) return 'Run or attempt not found in this repository, or the token cannot read Actions. Give the job permissions: actions: read.';
  if (error?.transient) return 'GitHub did not answer in time or sent an incomplete response. Run the workflow again later.';
  return forAction(error instanceof Error ? error.message : String(error));
}

/**
 * The workflow-command encoding of @actions/core, so text stays on its line,
 * and the older "##[" command form broken up.
 */
export function escapeData(text) {
  return String(text).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A').replace(/##\[/g, '# #[');
}

function number(value) {
  return typeof value === 'number' && Number.isFinite(value) ? String(Math.round(value)) : '';
}

function decimal(value) {
  return typeof value === 'number' && Number.isFinite(value) ? String(Math.round(value * 10) / 10) : '';
}

/** The budget outputs; empty when unknown, never zero. */
function budgetOutputs(evaluation) {
  return { 'change-percent': decimal(evaluation.measurements.changePercent), 'sample-count': String(evaluation.measurements.sampleCount),
    'budget-result': evaluation.result };
}

/**
 * Analyze one run. Returns the Markdown summary and step outputs; unknown
 * times are empty outputs, never zero.
 */
export async function analyze({ repository, runId, attempt, mode, token, budget = normalizeBudget() }, { fetchImpl = globalThis.fetch, isPublic = false } = {}) {
  const runUrl = attempt ? attemptUrl(repository, runId, attempt) : `https://github.com/${repository}/actions/runs/${runId}`;
  const options = { fetchImpl: authorizedFetch(token, fetchImpl) };
  if (mode === 'previous') {
    let loaded;
    try { loaded = await loadPrevious(runUrl, options); } catch (error) {
      // Like history, a run without an earlier success is summarized on its own.
      if (!error?.noBaseline) throw error;
      return summarizeHistory(runUrl, options, isPublic, budget);
    }
    // The pair search also accepts a run in progress; a summary needs a finished one.
    if (loaded.candidate.status !== 'completed') {
      throw new InputError('This run has not finished yet. Analyze a completed run, for example from workflow_run with types: [completed].');
    }
    const comparison = analyzePair(loaded.baseline, loaded.candidate, { branchNote: forAction(loaded.branchNote) });
    comparison.budget = evaluateBudget(comparison, budget);
    const link = isPublic ? buildShareUrl(APP_URL, loaded.baselineUrl, loaded.candidateUrl) : null;
    return {
      markdown: renderMarkdownSummary(comparison), link,
      budget: comparison.budget,
      outputs: { result: 'compared', 'candidate-ms': number(comparison.summary.candidateDurationMs),
        'baseline-ms': number(comparison.summary.baselineDurationMs), 'change-ms': number(comparison.summary.deltaMs), ...budgetOutputs(comparison.budget) },
    };
  }
  return summarizeHistory(runUrl, options, isPublic, budget);
}

async function summarizeHistory(runUrl, options, isPublic, budget = normalizeBudget()) {
  const loaded = await loadHistory(runUrl, options);
  const history = analyzeLoadedHistory(loaded, {
    branchNote: forAction(loaded.branchNote), noBaselineReason: forAction(loaded.noBaselineReason),
    rateLimit: loaded.rateLimit ? 'GitHub API rate limit reached for this repository\'s token; earlier runs after it were not requested.' : null,
  });
  history.budget = evaluateBudget(history, budget);
  const link = isPublic ? buildHistoryShareUrl(APP_URL, loaded.candidate.url) : null;
  return {
    markdown: renderHistoryMarkdownSummary(history), link, budget: history.budget,
    outputs: { result: history.noBaselineReason ? 'alone' : 'compared', 'candidate-ms': number(history.candidateDurationMs),
      'baseline-ms': number(history.baselineMedianMs), 'change-ms': number(history.deltaMs), ...budgetOutputs(history.budget) },
  };
}

/** Is the repository public, by the event the runner wrote? Unknown means no. */
export function repositoryIsPublic(event) {
  return event?.repository?.private === false && (event.repository.visibility ?? 'public') === 'public';
}

/**
 * Run the action. Every effect goes through the given functions, so tests can
 * run it without a runner. Returns the exit code.
 */
export async function runAction({ env, fetchImpl, readText, appendText, log }) {
  let inputs = null;
  const write = async (summary, outputs) => {
    if (env.GITHUB_STEP_SUMMARY) await appendText(env.GITHUB_STEP_SUMMARY, summary);
    else log('GITHUB_STEP_SUMMARY is not set, so no job summary was written.');
    if (env.GITHUB_OUTPUT) await appendText(env.GITHUB_OUTPUT, Object.entries(outputs).map(([key, value]) => `${key}=${value}\n`).join(''));
  };
  try {
    let event = null;
    try { event = env.GITHUB_EVENT_PATH ? JSON.parse(await readText(env.GITHUB_EVENT_PATH)) : null; } catch { event = null; }
    inputs = readInputs(env, event);
    // A token passed in from a secret is masked already; github.token is too.
    // Masking again covers a value typed into the workflow by mistake.
    log(`::add-mask::${escapeData(inputs.token)}`);
    let analyzed;
    try {
      analyzed = await analyze(inputs, { fetchImpl, isPublic: repositoryIsPublic(event) });
    } catch (error) {
      if (!isUnavailable(error)) throw error;
      // Reading GitHub failed, which says nothing about the analyzed run.
      const evaluation = evaluateBudget(null, inputs.budget, { unavailableReason: errorMessage(error) });
      await write(`${renderBudgetMarkdown(evaluation)}\n`, { result: 'unavailable', 'candidate-ms': '', 'baseline-ms': '', 'change-ms': '', ...budgetOutputs(evaluation) });
      const level = inputs.onUnavailable === 'fail' ? 'error' : 'warning';
      log(`::${level} title=RunDiff::${escapeData(`${errorMessage(error)} No timing was judged${level === 'warning' ? '; set on-unavailable: fail to fail the step instead' : ''}.`)}`);
      return level === 'error' ? 1 : 0;
    }
    const { markdown, link, outputs, budget } = analyzed;
    const summary = link ? `${markdown}\n\n[Open this run in RunDiff](${link}) to replay the jobs. The link holds only the public run URL.\n` : `${markdown}\n`;
    await write(summary, outputs);
    // Numbers and fixed words only: imported names never reach the log.
    log(`RunDiff ${outputs.result === 'alone' ? 'found no earlier run to compare with' : 'compared the run'}: candidate ${outputs['candidate-ms'] || 'unknown'} ms, baseline ${outputs['baseline-ms'] || 'unknown'} ms, change ${outputs['change-ms'] || 'unknown'} ms. Performance budget: ${RESULT_LABELS[budget.result]}. See the job summary.`);
    if (budget.result === 'budget_exceeded') {
      // A budget is the team's limit: a failure here says the limit was exceeded, not why.
      const level = budget.shouldFail ? 'error' : 'warning';
      const exceeded = budget.checks.filter(check => check.status === 'exceeded').map(check => `${check.name === 'max-duration' ? 'Elapsed time' : 'Increase'}: ${check.detail}`).join(' ');
      log(`::${level} title=RunDiff performance budget::${escapeData(`The run exceeded its performance budget. ${exceeded}${budget.shouldFail ? '' : ' fail-on-regression is off, so the step passes.'}`)}`);
      if (budget.shouldFail) return 1;
    }
    return 0;
  } catch (error) {
    log(`::error title=RunDiff::${escapeData(errorMessage(error))}`);
    return 1;
  }
}
