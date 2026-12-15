/** Checks of the URLs typed into the form, before anything is requested. */

import { normalizePublicRunUrl } from "./share.js";
import { parseRunUrl as parseGithubRunUrl } from "../github/client.js";

function parseRunUrl(value) {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return { ok: false, reason: "empty" };
  let url;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, reason: "invalid" };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return { ok: false, reason: "protocol" };
  return { ok: true, raw };
}

export function validateUrls(baselineValue, candidateValue) {
  const baseline = parseRunUrl(baselineValue);
  const candidate = parseRunUrl(candidateValue);
  if (!baseline.ok && baseline.reason === "empty" && !candidate.ok && candidate.reason === "empty") {
    return { ok: false, message: "Enter a baseline URL and a candidate URL.", invalid: ["baseline", "candidate"] };
  }
  if (!baseline.ok && baseline.reason === "empty") {
    return { ok: false, message: "Enter a baseline URL.", invalid: ["baseline"] };
  }
  if (!candidate.ok && candidate.reason === "empty") {
    return { ok: false, message: "Enter a candidate URL.", invalid: ["candidate"] };
  }
  if (!baseline.ok) {
    return {
      ok: false,
      message: "Enter a baseline URL that starts with http:// or https://.",
      invalid: ["baseline"],
    };
  }
  if (!candidate.ok) {
    return {
      ok: false,
      message: "Enter a candidate URL that starts with http:// or https://.",
      invalid: ["candidate"],
    };
  }
  return { ok: true, baselineUrl: baseline.raw, candidateUrl: candidate.raw, invalid: [] };
}

export function validateCandidateUrl(candidateValue) {
  if (!candidateValue.trim()) {
    return { ok: false, message: "Enter a candidate URL.", invalid: ["candidate"] };
  }
  const candidateUrl = normalizePublicRunUrl(candidateValue);
  if (!candidateUrl) {
    let message = "Enter a valid public GitHub Actions run URL on github.com.";
    // A pull request link is a likely paste, and its message says what to do.
    try { parseGithubRunUrl(candidateValue); } catch (error) { if (/pull request/.test(error.message)) message = error.message; }
    return {
      ok: false,
      message,
      invalid: ["candidate"],
    };
  }
  return { ok: true, candidateUrl, invalid: [] };
}

/** Whether a typed URL names the run already on screen. */
export function matchesRun(input, snapshot) {
  if (!normalizePublicRunUrl(input) || !normalizePublicRunUrl(snapshot?.url)) return false;
  try {
    const parsed = parseGithubRunUrl(input);
    return parsed.repository === snapshot.repository && parsed.runId === snapshot.runId &&
      (parsed.attempt === null || parsed.attempt === snapshot.attempt);
  } catch { return false; }
}
