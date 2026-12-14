import { getGithubJson, parseRunUrl } from './client.js';

const PAGE_SIZE = 100;
const GITHUB_SEARCH_LIMIT = 1000;
const MAX_LIST_REQUESTS = 24;
const DAY_SECONDS = 86400;
const SEARCH_LIMIT_ERROR = 'GitHub history search reached its request limit before it could verify the closest earlier runs. Compare two run URLs manually.';

function positiveInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function attemptUrl(repository, id, attempt) {
  return `https://github.com/${repository}/actions/runs/${id}/attempts/${attempt}`;
}

function createdSecond(run) {
  const created = typeof run.created_at === 'string' ? Date.parse(run.created_at) : NaN;
  return Number.isFinite(created) && created > 0 ? Math.floor(created / 1000) : null;
}

/** True when every observed later creation second has only higher run numbers. */
function numbersFollowCreation(runs) {
  const bySecond = new Map();
  for (const run of runs) {
    const second = createdSecond(run);
    if (second === null) return false;
    const bounds = bySecond.get(second);
    if (bounds) {
      bounds.min = Math.min(bounds.min, run.run_number);
      bounds.max = Math.max(bounds.max, run.run_number);
    } else bySecond.set(second, { min: run.run_number, max: run.run_number });
  }
  let highest = 0;
  for (const [, { min, max }] of [...bySecond].sort((a, b) => a[0] - b[0])) {
    if (min <= highest) return false;
    highest = max;
  }
  return true;
}

function isoSecond(seconds) {
  return new Date(seconds * 1000).toISOString().replace('.000Z', 'Z');
}

/** Collect previous successes without trusting the order of GitHub's listing. */
export async function findHistoricalSuccessfulRuns(candidateUrl, {
  fetchImpl = globalThis.fetch, signal, limit = 5, firstAttemptsOnly = true, requireCompleted = true,
} = {}) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 5) {
    throw new Error('History sample size must be between one and five runs.');
  }
  const { repository, runId, attempt } = parseRunUrl(candidateUrl);
  const get = path => getGithubJson(path, { fetchImpl, signal });
  const runPath = `/repos/${repository}/actions/runs/${runId}`;
  const candidate = await get(attempt === null ? runPath : `${runPath}/attempts/${attempt}`);
  if (!candidate || candidate.id !== runId || !positiveInteger(candidate.run_attempt) ||
      (attempt !== null && candidate.run_attempt !== attempt) ||
      !positiveInteger(candidate.workflow_id) || !positiveInteger(candidate.run_number)) {
    throw new Error('GitHub returned inconsistent workflow run metadata.');
  }
  // Stop before spending listing and job requests on a run that cannot be analyzed.
  if (requireCompleted && candidate.status !== 'completed') {
    throw new Error('This run has not finished yet. Choose a completed run, or retry when it is done.');
  }
  if (typeof candidate.head_branch !== 'string' || !candidate.head_branch.trim()) {
    throw new Error('This run has no branch to search. Compare two run URLs manually.');
  }
  const headRepositoryId = candidate.head_repository?.id;
  if (!positiveInteger(headRepositoryId)) {
    throw new Error('This run has no identifiable head repository. Compare two run URLs manually.');
  }
  const createdAt = typeof candidate.created_at === 'string' ? Date.parse(candidate.created_at) : NaN;
  if (!Number.isFinite(createdAt) || createdAt <= 0) {
    throw new Error('This run has no valid creation time to search. Compare two run URLs manually.');
  }

  const branch = candidate.head_branch;
  const eligible = new Map();
  const excludedReruns = new Map();
  const observed = new Map();
  const sampleSize = Math.min(limit, candidate.run_number - 1);
  // GitHub increments run_number per workflow. A contiguous eligible suffix
  // proves the result regardless of the order or completeness of the pages.
  const closestNumbers = Array.from({ length: sampleSize }, (_, index) => candidate.run_number - 1 - index);
  const workflowPath = `/repos/${repository}/actions/workflows/${candidate.workflow_id}/runs`;
  const ranges = [[0, Math.floor(createdAt / 1000)]];
  let requests = 0;
  let narrowedFrom = null;
  while (ranges.length > 0) {
    const [firstSecond, lastSecond] = ranges.pop();
    const created = `${isoSecond(firstSecond)}..${isoSecond(lastSecond)}`;
    const seen = new Set();
    let expectedTotal = null;
    for (let page = 1; ; page++) {
      if (requests === MAX_LIST_REQUESTS) throw new Error(SEARCH_LIMIT_ERROR);
      requests++;
      const query = new URLSearchParams({ branch, status: 'success', created, per_page: PAGE_SIZE, page });
      const listing = await get(`${workflowPath}?${query}`);
      if (!listing || !Number.isSafeInteger(listing.total_count) || listing.total_count < 0 ||
          !Array.isArray(listing.workflow_runs) || listing.workflow_runs.length > PAGE_SIZE ||
          (expectedTotal !== null && listing.total_count !== expectedTotal)) {
        throw new Error('GitHub returned an invalid workflow runs listing.');
      }
      expectedTotal = listing.total_count;
      for (const run of listing.workflow_runs) {
        if (!run || !positiveInteger(run.id) || !positiveInteger(run.workflow_id) ||
            !positiveInteger(run.run_number) || !positiveInteger(run.run_attempt) ||
            (run.head_branch !== null && typeof run.head_branch !== 'string')) {
          throw new Error('GitHub returned an invalid workflow run in the listing.');
        }
        if (seen.has(run.id)) throw new Error('GitHub returned duplicate workflow runs across pages.');
        seen.add(run.id);
        if (run.workflow_id === candidate.workflow_id) observed.set(run.id, run);
        if (run.id !== runId && run.workflow_id === candidate.workflow_id &&
            run.head_branch === branch && run.head_repository?.id === headRepositoryId &&
            run.status === 'completed' && run.conclusion === 'success' &&
            run.run_number < candidate.run_number) {
          if (firstAttemptsOnly && run.run_attempt !== 1) {
            excludedReruns.set(run.id, run.run_number);
          } else {
            const previous = eligible.get(run.run_number);
            if (previous && (previous.id !== run.id || previous.run_attempt !== run.run_attempt)) {
              throw new Error('GitHub returned conflicting workflow runs. Retry this comparison.');
            }
            eligible.set(run.run_number, run);
          }
        }
      }
      if (seen.size > expectedTotal) throw new Error('GitHub returned inconsistent workflow run counts.');
      if (listing.workflow_runs.length < PAGE_SIZE && seen.size < expectedTotal) {
        throw new Error('GitHub returned an incomplete workflow runs listing.');
      }
      if (closestNumbers.every(number => eligible.has(number))) {
        ranges.length = 0;
        break;
      }
      // Reading every page of a long history can cost ten requests. Once page
      // one holds a full sample, query only runs created since its oldest
      // member. That closes the gap if run numbers follow creation time, which
      // is checked against every observed run before the rest is skipped.
      if (narrowedFrom === null && page === 1 && expectedTotal > 2 * PAGE_SIZE && eligible.size >= sampleSize) {
        const oldest = [...eligible.values()].sort((a, b) => b.run_number - a.run_number)[sampleSize - 1];
        const from = createdSecond(oldest);
        if (from !== null && from > firstSecond && from <= lastSecond && numbersFollowCreation(observed.values())) {
          narrowedFrom = from;
          ranges.push([firstSecond, from - 1], [from, lastSecond]);
          break;
        }
      }
      // A saturated search can hide results. Split into disjoint inclusive
      // ranges and inspect the newer one first. Keep comparing by run number.
      if (expectedTotal >= GITHUB_SEARCH_LIMIT) {
        if (firstSecond === lastSecond) throw new Error(SEARCH_LIMIT_ERROR);
        const split = lastSecond - firstSecond > 30 * DAY_SECONDS
          ? lastSecond - 30 * DAY_SECONDS
          : Math.floor((firstSecond + lastSecond) / 2);
        ranges.push([firstSecond, split], [split + 1, lastSecond]);
        break;
      }
      if (seen.size === expectedTotal) {
        // Newer ranges are read first, so reaching this start covers them all.
        if (firstSecond === narrowedFrom && eligible.size >= sampleSize &&
            numbersFollowCreation(observed.values())) ranges.length = 0;
        break;
      }
    }
  }
  if (!eligible.size) {
    if (excludedReruns.size) {
      throw new Error('Earlier successes found only as reruns, which may contain partial jobs. Compare two run URLs manually.');
    }
    throw new Error('No previous successful run found for this workflow and branch. Compare two run URLs manually.');
  }
  const sorted = [...eligible.values()].sort((a, b) => b.run_number - a.run_number);
  const selected = sorted.slice(0, limit);
  // Only reruns newer than the oldest selected baseline displaced anything.
  const oldestSelected = selected.length === limit ? selected.at(-1).run_number : 0;
  return {
    baselineUrls: selected.map((run) => attemptUrl(repository, run.id, run.run_attempt)),
    baselineRuns: selected,
    candidateUrl: attemptUrl(repository, runId, candidate.run_attempt),
    excludedReruns: [...excludedReruns.values()].filter(number => number > oldestSelected).length,
    branch,
    workflowId: candidate.workflow_id,
    candidateRun: candidate,
  };
}

/** Find the nearest earlier successful run of the same workflow and branch. */
export async function findPreviousSuccessfulRun(candidateUrl, { fetchImpl = globalThis.fetch, signal } = {}) {
  const found = await findHistoricalSuccessfulRuns(candidateUrl, {
    fetchImpl, signal, limit: 1, firstAttemptsOnly: false, requireCompleted: false,
  });
  return {
    baselineUrl: found.baselineUrls[0], candidateUrl: found.candidateUrl,
    baselineRun: found.baselineRuns[0], candidateRun: found.candidateRun,
  };
}
