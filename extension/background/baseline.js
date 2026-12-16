/**
 * One saved baseline run, kept in `storage.session`: in memory, cleared when
 * the browser closes, and not readable by content scripts. It holds a public
 * run link and, when the run was analyzed, its workflow and branch names.
 */
import { classifyPage } from '../shared/urls.js';

export const BASELINE_KEY = 'baseline';
const MAX_NAME = 200;

const name = value => (typeof value === 'string' && value && value.length <= MAX_NAME ? value : null);

/** A stored baseline that still parses, or null. */
export function normalizeBaseline(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const page = classifyPage(value.url);
  if (page.kind !== 'run' || page.runUrl !== value.url) return null;
  const savedAt = Number.isSafeInteger(value.savedAt) && value.savedAt > 0 ? value.savedAt : null;
  return {
    url: page.runUrl,
    repository: page.repository,
    runId: page.runId,
    attempt: Number.isSafeInteger(value.attempt) && value.attempt > 0 ? value.attempt : page.attempt,
    workflowName: name(value.workflowName),
    branch: name(value.branch),
    savedAt,
  };
}

export async function readBaseline(storage) {
  try {
    const stored = await storage.get(BASELINE_KEY);
    return normalizeBaseline(stored?.[BASELINE_KEY]);
  } catch {
    return null;
  }
}

/** `known` is what an analysis of this run found: its pinned attempt URL, workflow, and branch. */
export async function saveBaseline(storage, url, known = null, now = Date.now()) {
  const pinned = known && classifyPage(known.url).kind === 'run' ? known.url : url;
  const baseline = normalizeBaseline({ url: pinned, attempt: known?.attempt, workflowName: known?.workflowName, branch: known?.branch, savedAt: now });
  if (!baseline) throw new Error('Not a GitHub Actions run URL.');
  await storage.set({ [BASELINE_KEY]: baseline });
  return baseline;
}

export async function clearBaseline(storage) {
  await storage.remove(BASELINE_KEY);
}
