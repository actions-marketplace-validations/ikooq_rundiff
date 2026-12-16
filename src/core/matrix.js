import { readYaml } from './workflow-yaml.js';

/**
 * Matrix values that a job name does not show.
 *
 * A job such as `name: Package ${{ matrix.target }}` with `include` entries
 * that also set `os` gets one name per target, and the name hides the `os`.
 * Within one workflow file a name still means one combination. When the file
 * changed between two runs, the same name can stand for different values, and
 * RunDiff would match the jobs as if they did the same work. These functions
 * find that case from the two files. They read the files as data: no
 * expression is evaluated beyond a plain `${{ matrix.key }}` in a job name.
 */

/** GitHub runs at most 256 jobs from one matrix. */
export const MAX_COMBINATIONS = 256;
const MAX_VALUE_LENGTH = 120;

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function same(a, b) {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((item, index) => same(item, b[index]));
  if (isObject(a)) {
    if (!isObject(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every(key => Object.hasOwn(b, key) && same(a[key], b[key]));
  }
  return false;
}

/** Whether a value holds an expression that GitHub fills in when the run starts. */
function hasExpression(value) {
  if (typeof value === 'string') return value.includes('${{');
  if (value !== null && typeof value === 'object') return Object.values(value).some(hasExpression);
  return false;
}

/** An exclude entry only has to match the keys it names. */
function matches(value, pattern) {
  if (isObject(pattern)) return isObject(value) && Object.keys(pattern).every(key => Object.hasOwn(value, key) && matches(value[key], pattern[key]));
  return same(value, pattern);
}

/**
 * The combinations a static matrix runs, as GitHub documents it: the product
 * of its keys, minus `exclude`, then each `include` entry added to every
 * combination whose original values it does not change, or run on its own.
 * Returns null for a matrix that is computed when the run starts, or that
 * holds an expression anywhere in its values.
 */
export function expandMatrix(matrix) {
  if (!isObject(matrix) || hasExpression(matrix)) return null;
  const keys = Object.keys(matrix).filter(key => key !== 'include' && key !== 'exclude');
  const include = matrix.include ?? [];
  const exclude = matrix.exclude ?? [];
  if (!Array.isArray(include) || !include.every(isObject)) return null;
  if (!Array.isArray(exclude) || !exclude.every(isObject)) return null;
  // A key named __proto__ could not be copied safely, and no workflow needs one.
  if ([keys, ...include.map(Object.keys)].flat().includes('__proto__')) return null;
  let combinations = keys.length ? [Object.create(null)] : [];
  for (const key of keys) {
    const values = matrix[key];
    if (!Array.isArray(values) || !values.length) return null;
    if (combinations.length * values.length > MAX_COMBINATIONS) return null;
    combinations = combinations.flatMap(combination => values.map(value => ({ ...combination, [key]: value })));
  }
  combinations = combinations.filter(combination => !exclude.some(entry => matches(combination, entry)));
  const original = new Set(keys);
  const extra = [];
  for (const entry of include) {
    let added = false;
    for (const combination of combinations) {
      if (Object.keys(entry).every(key => !original.has(key) || same(combination[key], entry[key]))) {
        for (const key of Object.keys(entry)) if (!original.has(key)) combination[key] = entry[key];
        added = true;
      }
    }
    if (!added) extra.push({ ...entry });
  }
  const all = [...combinations, ...extra];
  return all.length && all.length <= MAX_COMBINATIONS ? all : null;
}

/** How a value appears in a job name, or null if it cannot be shown as text. */
function nameText(value) {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : null;
  if (typeof value === 'boolean') return String(value);
  if (value === null) return '';
  return null;
}

/** Find a key the way expressions do, ignoring case. */
function lookup(object, key) {
  if (!isObject(object)) return undefined;
  if (Object.hasOwn(object, key)) return object[key];
  const found = Object.keys(object).find(name => name.toLowerCase() === key.toLowerCase());
  return found === undefined ? undefined : object[found];
}

/**
 * The parts of a job name: text, and the matrix paths its expressions read.
 * Null if the name has no matrix expression or any expression is more than a
 * plain `matrix.key` or `matrix.key.field`.
 */
export function nameTemplate(name) {
  if (typeof name !== 'string' || !name.includes('${{')) return null;
  const parts = [];
  let last = 0;
  for (const match of name.matchAll(/\$\{\{([\s\S]*?)\}\}/g)) {
    const path = /^\s*matrix((?:\.[A-Za-z_][A-Za-z0-9_-]*)+)\s*$/i.exec(match[1]);
    if (!path) return null;
    parts.push(name.slice(last, match.index), path[1].slice(1).split('.'));
    last = match.index + match[0].length;
  }
  if (name.slice(last).includes('${{')) return null;
  parts.push(name.slice(last));
  return parts;
}

function renderName(parts, combination) {
  let text = '';
  for (const part of parts) {
    if (typeof part === 'string') { text += part; continue; }
    let value = combination;
    for (const key of part) value = lookup(value, key);
    const shown = value === undefined ? '' : nameText(value);
    if (shown === null) return null;
    text += shown;
  }
  // GitHub trims job names; the API returns them that way.
  return text.trim();
}

/**
 * The combination behind each job name a workflow file can produce, for jobs
 * whose names show matrix values through plain expressions. A name that more
 * than one combination or job could produce is left out: RunDiff already
 * refuses to match duplicate names. Returns null if the file cannot be read.
 */
export function matrixJobNames(text) {
  let workflow;
  try { workflow = readYaml(text); } catch { return null; }
  if (!isObject(workflow) || !isObject(workflow.jobs)) return null;
  const names = new Map();
  const ambiguous = new Set();
  for (const [jobId, job] of Object.entries(workflow.jobs)) {
    // A job that calls a reusable workflow is named "name / inner job"; its names are not predicted here.
    if (!isObject(job) || job.uses !== undefined || !isObject(job.strategy) || job.strategy.matrix === undefined) continue;
    const parts = nameTemplate(job.name);
    const combinations = parts && expandMatrix(job.strategy.matrix);
    if (!combinations) continue;
    for (const combination of combinations) {
      const name = renderName(parts, combination);
      if (name === null || !name) continue;
      if (names.has(name)) ambiguous.add(name);
      else names.set(name, { jobId, values: combination });
    }
  }
  for (const name of ambiguous) names.delete(name);
  return names;
}

function shortValue(value) {
  if (value === undefined) return 'not set';
  const text = (typeof value === 'string' ? value : JSON.stringify(value)).replace(/\s+/g, ' ').trim();
  return text.length > MAX_VALUE_LENGTH ? `${text.slice(0, MAX_VALUE_LENGTH - 1)}…` : text;
}

/** Leaf values by dotted path, so a changed field of an object value is named. */
function flatten(value, prefix, out) {
  if (isObject(value) && Object.keys(value).length) {
    for (const key of Object.keys(value)) flatten(value[key], prefix ? `${prefix}.${key}` : key, out);
  } else out.set(prefix, value);
  return out;
}

/**
 * For job names present in both runs, the matrix values that differ between
 * the baseline's and the candidate's workflow files. The names are equal, so
 * every difference is a value the name does not show. Every job both files
 * name is listed, with no differences if none; sorted by job name.
 */
export function matrixChanges(baselineNames, candidateNames, jobNames) {
  if (!baselineNames || !candidateNames) return [];
  const changes = [];
  for (const job of [...new Set(jobNames)].sort()) {
    const before = baselineNames.get(job);
    const after = candidateNames.get(job);
    if (!before || !after || before.jobId !== after.jobId) continue;
    const a = flatten(before.values, '', new Map());
    const b = flatten(after.values, '', new Map());
    const keys = [...new Set([...a.keys(), ...b.keys()])].sort();
    const differences = keys
      .filter(key => !same(a.get(key), b.get(key)))
      .map(key => ({ key, before: shortValue(a.get(key)), after: shortValue(b.get(key)) }));
    changes.push({ job, differences });
  }
  return changes;
}

/** Job names that occur exactly once in each run, the ones RunDiff matches. */
export function sharedJobNames(baseline, candidate) {
  const once = run => {
    const counts = new Map();
    for (const job of run?.jobs ?? []) counts.set(job.name, (counts.get(job.name) ?? 0) + 1);
    return new Set([...counts].filter(([, count]) => count === 1).map(([name]) => name));
  };
  const before = once(baseline);
  return [...once(candidate)].filter(name => before.has(name));
}

/** Job names can be long; keep both ends so similar names stay distinct. */
function shortJob(name, limit = 64) {
  const text = String(name);
  return text.length <= limit ? text : `${text.slice(0, limit - 21)}…${text.slice(-20)}`;
}

function describe(differences) {
  const shown = differences.slice(0, 2).map(({ key, before, after }) => `${key}: ${before} → ${after}`);
  const more = differences.length - shown.length;
  return `${shown.join('; ')}${more ? ` and ${more} more` : ''}`;
}

function listJobs(items, detail) {
  const shown = items.slice(0, 2).map(item => `"${shortJob(item.job)}" (${detail(item)})`);
  const more = items.length - shown.length;
  return more ? `${shown.join(', ')} and ${more} more` : shown.join(' and ');
}

/** The warning for two runs, or null when no matched job changed its hidden values. */
export function pairMatrixWarning(changes) {
  const changed = (changes ?? []).filter(change => change.differences.length);
  if (!changed.length) return null;
  if (changed.length === 1) {
    const [{ job, differences }] = changed;
    return `The workflow file at each run's commit gives job "${shortJob(job)}" different matrix values, which its name does not show: ${describe(differences)}. Matched by name, the two jobs may not have done the same work.`;
  }
  return `The workflow file at each run's commit gives ${changed.length} jobs different matrix values, which their names do not show: ${listJobs(changed, item => describe(item.differences))}. Matched by name, these jobs may not have done the same work.`;
}

/**
 * The warning for a history: `perRun` holds the matrixChanges of each earlier
 * run whose workflow file was read, newest first. A job counts only in the runs
 * where both files name it.
 */
export function historyMatrixWarning(perRun) {
  const jobs = new Map();
  for (const changes of perRun ?? []) {
    for (const { job, differences } of changes ?? []) {
      const entry = jobs.get(job) ?? { job, compared: 0, changed: 0, example: null };
      entry.compared++;
      if (differences.length) {
        entry.changed++;
        entry.example ??= differences;
      }
      jobs.set(job, entry);
    }
  }
  const changed = [...jobs.values()].filter(entry => entry.changed).sort((a, b) => a.job.localeCompare(b.job, 'en'));
  if (!changed.length) return null;
  const runs = entry => `${entry.changed} of ${entry.compared} earlier run${entry.compared === 1 ? '' : 's'}`;
  if (changed.length === 1) {
    const [entry] = changed;
    return `The workflow file gives job "${shortJob(entry.job)}" different matrix values in ${runs(entry)} than in this run, which its name does not show: ${describe(entry.example)} in the newest of them. Its median may mix runs that did not do the same work.`;
  }
  return `The workflow file gives ${changed.length} jobs different matrix values in some earlier runs than in this run, which their names do not show: ${listJobs(changed, entry => `${runs(entry)}; ${describe(entry.example)}`)}. Their medians may mix runs that did not do the same work.`;
}
