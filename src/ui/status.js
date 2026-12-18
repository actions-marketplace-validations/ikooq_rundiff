const CONCLUSIONS = {
  success: { label: "Passed", mark: "✓", tone: "success" },
  failure: { label: "Failed", mark: "✕", tone: "failure" },
  cancelled: { label: "Cancelled", mark: "■", tone: "cancelled" },
  skipped: { label: "Skipped", mark: "–", tone: "skipped" },
  timed_out: { label: "Timed out", mark: "!", tone: "failure" },
  action_required: { label: "Action required", mark: "!", tone: "warning" },
  neutral: { label: "Neutral", mark: "•", tone: "neutral" },
  startup_failure: { label: "Startup failure", mark: "✕", tone: "failure" },
  stale: { label: "Stale", mark: "!", tone: "warning" },
};

const STATUSES = {
  completed: { label: "Completed", mark: "•", tone: "neutral" },
  in_progress: { label: "In progress", mark: "…", tone: "progress" },
  queued: { label: "Queued", mark: "…", tone: "progress" },
  waiting: { label: "Waiting", mark: "…", tone: "progress" },
  pending: { label: "Pending", mark: "…", tone: "progress" },
  requested: { label: "Requested", mark: "…", tone: "progress" },
};

export function describeStatus(item) {
  if (!item || typeof item !== "object") {
    return { label: "Not in this run", mark: "–", tone: "absent", detail: "" };
  }
  const conclusion = typeof item.conclusion === "string" ? item.conclusion : "";
  const status = typeof item.status === "string" ? item.status : "";
  if (conclusion && Object.hasOwn(CONCLUSIONS, conclusion)) {
    const known = CONCLUSIONS[conclusion];
    const detail = status && status !== "completed" ? `${conclusion}, ${status}` : conclusion;
    return { ...known, detail };
  }
  if (conclusion) return { label: conclusion, mark: "•", tone: "unknown", detail: conclusion };
  if (status && Object.hasOwn(STATUSES, status)) return { ...STATUSES[status], detail: status };
  if (status) return { label: status, mark: "•", tone: "unknown", detail: status };
  return { label: "Unknown", mark: "?", tone: "unknown", detail: "" };
}

export function statusText(item) {
  const described = describeStatus(item);
  if (!described.detail || described.detail === described.label) return described.label;
  return `${described.label} (${described.detail})`;
}

export function describeChange(change) {
  const changes = {
    matched: { label: "Matched", mark: "=", tone: "matched" },
    added: { label: "Added", mark: "+", tone: "added" },
    removed: { label: "Removed", mark: "−", tone: "removed" },
    ambiguous: { label: "Ambiguous", mark: "?", tone: "ambiguous" },
  };
  if (typeof change === "string" && Object.hasOwn(changes, change)) return changes[change];
  if (typeof change === "string" && change) return { label: change, mark: "•", tone: "unknown" };
  return { label: "Unknown change", mark: "?", tone: "unknown" };
}

export function safeHttpUrl(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  if (isSyntheticDemoUrl(value)) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.href;
  } catch {
    return null;
  }
}

export function absentSide(change) {
  if (change === "ambiguous") return { label: "Not paired", mark: "?", tone: "ambiguous" };
  return { label: "Not in this run", mark: "–", tone: "absent" };
}
import { isSyntheticDemoUrl } from '../samples/synthetic.js';
