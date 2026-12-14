import { parseRunUrl } from "../github/client.js";
import { isSyntheticDemoUrl } from '../samples/demo.js';

/**
 * Pure helpers for building and parsing shareable RunDiff comparison URLs.
 * Only public GitHub Actions run URLs are included; no tokens, snapshots, or results.
 * @module ui/share
 */

const MAX_PARAM_LENGTH = 512;

/**
 * Validate that a string is a public github.com Actions run URL.
 * @param {unknown} raw
 * @returns {string | null}
 */
export function normalizePublicRunUrl(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_PARAM_LENGTH) return null;
  if (isSyntheticDemoUrl(trimmed)) return null;
  let run;
  try {
    run = parseRunUrl(trimmed);
  } catch {
    return null;
  }
  // A job stays in the link because it selects the attempt it ran in.
  const suffix = run.attempt !== null ? `/attempts/${run.attempt}` : run.jobId !== null ? `/job/${run.jobId}` : '';
  return `https://github.com/${run.repository}/actions/runs/${run.runId}${suffix}`;
}

/**
 * Build a shareable URL preserving the current origin and pathname (e.g. `/` or `/rundiff/`).
 * Returns null if either run URL is not a valid public GitHub Actions run URL.
 * @param {string} baseHref
 * @param {string} baselineUrl
 * @param {string} candidateUrl
 * @returns {string | null}
 */
export function buildShareUrl(baseHref, baselineUrl, candidateUrl) {
  const baseline = normalizePublicRunUrl(baselineUrl);
  const candidate = normalizePublicRunUrl(candidateUrl);
  if (!baseline || !candidate) return null;

  let url;
  try {
    url = new URL(baseHref);
  } catch {
    return null;
  }
  url.search = '';
  url.hash = '';
  url.searchParams.set('baseline', baseline);
  url.searchParams.set('candidate', candidate);
  return url.toString();
}

/** A history link contains one public run URL and an explicit mode, never snapshots. */
export function buildHistoryShareUrl(baseHref, candidateUrl) {
  const candidate = normalizePublicRunUrl(candidateUrl);
  if (!candidate) return null;
  let url;
  try { url = new URL(baseHref); } catch { return null; }
  url.search = '';
  url.hash = '';
  url.searchParams.set('mode', 'history');
  url.searchParams.set('candidate', candidate);
  return url.toString();
}

/**
 * Parse `baseline` and `candidate` query parameters safely.
 * Invalid, missing, or overly long values are returned as null without throwing.
 * @param {string} search
 * @returns {{ baselineUrl: string | null, candidateUrl: string | null, hadInvalid: boolean }}
 */
export function parseShareParams(search) {
  if (typeof search !== 'string' || !search) {
    return { baselineUrl: null, candidateUrl: null, mode: 'pair', hadInvalid: false };
  }
  let params;
  try {
    params = new URLSearchParams(search);
  } catch {
    return { baselineUrl: null, candidateUrl: null, mode: 'pair', hadInvalid: true };
  }

  const baselines = params.getAll('baseline');
  const candidates = params.getAll('candidate');
  const modes = params.getAll('mode');
  const rawBaseline = baselines.length === 1 ? baselines[0] : null;
  const rawCandidate = candidates.length === 1 ? candidates[0] : null;
  const rawMode = modes.length === 1 ? modes[0] : null;
  const mode = rawMode === 'history' ? 'history' : 'pair';

  const baselineUrl = rawBaseline !== null ? normalizePublicRunUrl(rawBaseline) : null;
  const candidateUrl = rawCandidate !== null ? normalizePublicRunUrl(rawCandidate) : null;

  const hadInvalid =
    baselines.length > 1 || candidates.length > 1 || modes.length > 1 ||
    (rawBaseline !== null && baselineUrl === null) ||
    (rawCandidate !== null && candidateUrl === null) ||
    (rawMode !== null && rawMode !== 'history') ||
    (mode === 'history' && (rawBaseline !== null || !candidateUrl));

  return { baselineUrl: mode === 'history' ? null : baselineUrl, candidateUrl, mode, hadInvalid };
}
