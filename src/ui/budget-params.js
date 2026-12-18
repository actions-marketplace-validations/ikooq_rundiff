/**
 * A performance budget asked for in the page's link, with the same names as
 * the Action's inputs and the command line's flags:
 * ?max-increase-percent=25&min-increase-seconds=30&minimum-samples=3&max-duration-seconds=900
 * Without any of them the page shows no budget. A page never fails anything,
 * so there is no fail-on-regression here.
 */
import { BudgetError, normalizeBudget } from '../core/budgets.js';

export const BUDGET_PARAMS = Object.freeze({
  'max-increase-percent': 'maxIncreasePercent',
  'min-increase-seconds': 'minIncreaseSeconds',
  'minimum-samples': 'minimumSamples',
  'max-duration-seconds': 'maxDurationSeconds',
});

/** `{ budget, error }`: a checked budget, or null with the reason it was refused. */
export function parseBudgetParams(search) {
  let params;
  try { params = new URLSearchParams(typeof search === 'string' ? search : ''); } catch { return { budget: null, error: null }; }
  const input = {};
  for (const [name, key] of Object.entries(BUDGET_PARAMS)) {
    const values = params.getAll(name);
    if (values.length > 1) return { budget: null, error: `The link sets ${name} more than once, so no budget is shown.` };
    if (values.length === 1) input[key] = values[0];
  }
  if (!Object.keys(input).length) return { budget: null, error: null };
  try {
    return { budget: normalizeBudget(input), error: null };
  } catch (error) {
    if (!(error instanceof BudgetError)) throw error;
    return { budget: null, error: `The budget in this link cannot be used: ${error.message.replace(/^(\w+)/, word => Object.keys(BUDGET_PARAMS).find(name => BUDGET_PARAMS[name] === word) ?? word)}` };
  }
}
