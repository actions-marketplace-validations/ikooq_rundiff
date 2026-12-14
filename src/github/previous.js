import { getGithubJson, parseRunUrl } from './client.js';

const PAGE_SIZE = 100;
const MAX_PAGES = 3;

function positiveInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function attemptUrl(repository, id, attempt) {
  return `https://github.com/${repository}/actions/runs/${id}/attempts/${attempt}`;
}

/** Collect previous successes without trusting the order of GitHub's listing. */
export async function findHistoricalSuccessfulRuns(candidateUrl, {
  fetchImpl = globalThis.fetch, signal, limit = 5, firstAttemptsOnly = true,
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
  if (typeof candidate.head_branch !== 'string' || !candidate.head_branch.trim()) {
    throw new Error('This run has no branch to search. Compare two run URLs manually.');
  }
  const headRepositoryId = candidate.head_repository?.id;
  if (!positiveInteger(headRepositoryId)) {
    throw new Error('This run has no identifiable head repository. Compare two run URLs manually.');
  }

  const branch = candidate.head_branch;
  const eligible = [];
  let excludedReruns = 0;
  let expectedTotal = null;
  const seen = new Set();
  for (let page = 1; page <= MAX_PAGES; page++) {
    const path = `/repos/${repository}/actions/workflows/${candidate.workflow_id}/runs?branch=${encodeURIComponent(branch)}&status=success&per_page=${PAGE_SIZE}&page=${page}`;
    const listing = await get(path);
    if (!listing || !Number.isSafeInteger(listing.total_count) || listing.total_count < 0 ||
        !Array.isArray(listing.workflow_runs) || listing.workflow_runs.length > PAGE_SIZE ||
        (expectedTotal !== null && listing.total_count !== expectedTotal)) {
      throw new Error('GitHub returned an invalid workflow runs listing.');
    }
    expectedTotal = listing.total_count;
    if (listing.workflow_runs.length === 0 && seen.size < expectedTotal) {
      throw new Error('GitHub returned an incomplete workflow runs listing.');
    }
    for (const run of listing.workflow_runs) {
      if (!run || !positiveInteger(run.id) || !positiveInteger(run.workflow_id) ||
          !positiveInteger(run.run_number) || !positiveInteger(run.run_attempt) ||
          (run.head_branch !== null && typeof run.head_branch !== 'string')) {
        throw new Error('GitHub returned an invalid workflow run in the listing.');
      }
      if (seen.has(run.id)) throw new Error('GitHub returned duplicate workflow runs across pages.');
      seen.add(run.id);
      if (run.id !== runId && run.workflow_id === candidate.workflow_id &&
          run.head_branch === branch && run.head_repository?.id === headRepositoryId &&
          run.status === 'completed' && run.conclusion === 'success' &&
          run.run_number < candidate.run_number) {
        if (firstAttemptsOnly && run.run_attempt !== 1) excludedReruns++;
        else eligible.push(run);
      }
    }
    if (seen.size > expectedTotal) throw new Error('GitHub returned inconsistent workflow run counts.');
    if (listing.workflow_runs.length < PAGE_SIZE && seen.size < expectedTotal) {
      throw new Error('GitHub returned an incomplete workflow runs listing.');
    }
    if (seen.size >= expectedTotal) break;
    if (page === MAX_PAGES) {
      throw new Error(`Previous-run search is limited to ${MAX_PAGES * PAGE_SIZE} matching runs. Compare two run URLs manually.`);
    }
  }
  if (!eligible.length) {
    if (firstAttemptsOnly && excludedReruns) {
      throw new Error('Earlier successes found only as reruns, which may contain partial jobs. Compare two run URLs manually.');
    }
    throw new Error('No previous successful run found for this workflow and branch. Compare two run URLs manually.');
  }
  eligible.sort((a, b) => b.run_number - a.run_number || b.id - a.id);
  return {
    baselineUrls: eligible.slice(0, limit).map((run) => attemptUrl(repository, run.id, run.run_attempt)),
    candidateUrl: attemptUrl(repository, runId, candidate.run_attempt),
    excludedReruns,
    branch,
    workflowId: candidate.workflow_id,
    candidateRun: candidate,
  };
}

/** Find the nearest earlier successful run of the same workflow and branch. */
export async function findPreviousSuccessfulRun(candidateUrl, { fetchImpl = globalThis.fetch, signal } = {}) {
  const found = await findHistoricalSuccessfulRuns(candidateUrl, {
    fetchImpl, signal, limit: 1, firstAttemptsOnly: false,
  });
  return { baselineUrl: found.baselineUrls[0], candidateUrl: found.candidateUrl };
}
