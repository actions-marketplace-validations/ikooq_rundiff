/**
 * Result sections shared by the pair and history views. Each function returns a node
 * built with textContent only; ids come from the mount's `uid`.
 */

import { h } from "./dom.js";
import { clockTime } from "./format.js";
import { describeStatus, safeHttpUrl, statusText } from "./status.js";
import { describeFailures } from "../core/outcome.js";
import { SUMMARY_NOTE, summaryFacts } from "./summary.js";
import { BUDGET_NOTE, RESULT_LABELS, describeLimits } from "../core/budgets.js";
import { budgetRows } from "./format.js";

const MAX_FAILURES = 5;
const MAX_DIFFERENT_JOBS = 5;

function displayText(value) {
  if (value == null || value === "") return "Unknown";
  return String(value);
}

function renderUrl(value) {
  const raw = typeof value === "string" ? value : "";
  if (!raw.trim()) return h("span", { text: "Unknown" });
  const safe = safeHttpUrl(raw);
  if (!safe) return h("span", { className: "url-text", text: raw });
  return h("a", { className: "url-text" }, [
    h("span", { text: raw }),
    h("span", { className: "sr-only", text: " (opens in a new tab)" }),
  ]);
}

function linkUrl(node, value) {
  const safe = safeHttpUrl(value);
  if (!safe || node.tagName !== "A") return node;
  node.setAttribute("href", safe);
  node.setAttribute("rel", "noreferrer noopener");
  node.setAttribute("target", "_blank");
  return node;
}

function definition(term, valueNode) {
  return h("div", {}, [h("dt", { text: term }), h("dd", {}, [valueNode])]);
}

export function renderRun(title, run) {
  const urlNode = renderUrl(run?.url);
  linkUrl(urlNode, run?.url);
  const conclusion = run ? statusText(run) : "Unknown";
  return h("article", { className: "run-card" }, [
    h("h3", { text: title }),
    h("dl", {}, [
      definition("Repository", h("span", { text: displayText(run?.repository) })),
      definition("Workflow", h("span", { text: displayText(run?.workflowName) })),
      definition("Run", h("span", { text: displayText(run?.runId) })),
      definition("Attempt", h("span", { text: displayText(run?.attempt) })),
      definition("Conclusion", h("span", { text: conclusion })),
      definition("URL", urlNode),
    ]),
  ]);
}

export function figure(label, value, tone, mark, qualifier) {
  const node = h("div", { className: `figure tone-${tone}` }, [
    h("span", { className: "figure-label" }, [
      h("span", { className: "mark", attrs: { "aria-hidden": "true" }, text: mark }),
      h("span", { text: ` ${label}` }),
    ]),
    h("strong", { text: value }),
    qualifier ? h("span", { className: "figure-note", text: qualifier }) : null,
  ]);
  return node;
}

export function option(value, text) {
  const node = h("option", { value, text });
  node.value = value;
  return node;
}

export function renderDifferentJobs(different, uid) {
  if (!different) return null;
  const { onlyIn, jobs, compared } = different;
  const headingId = `${uid}-different`;
  const shown = jobs.slice(0, MAX_DIFFERENT_JOBS);
  const where = compared === 1 ? "the baseline" : "earlier runs";
  return h("section", { className: "section different-jobs", attrs: { "aria-labelledby": headingId } }, [
    h("h2", { id: headingId, text: "Different jobs ran" }),
    h("p", { text: onlyIn === "baseline"
      ? `These jobs ran in ${where} but not in the candidate, and finished after the candidate's whole elapsed time. This is not a speedup of the same work.`
      : `These jobs ran in the candidate but not in ${where}, and finished after the whole elapsed time there. This is not a slowdown of the same work.` }),
    h("ul", {}, shown.map(({ name, count }) => h("li", {}, [
      h("strong", { text: name }),
      compared > 1 ? h("span", { text: ` · ${onlyIn === "baseline" ? "in" : "missing from"} ${count} of ${compared} earlier runs` }) : null,
    ]))),
    jobs.length > shown.length ? h("p", { className: "note", text: `${jobs.length - shown.length} more not shown here.` }) : null,
    h("p", { className: "note", text: "Other jobs that differ but finished earlier are not listed: they cannot account for the difference by themselves. Jobs are matched by exact name, so a renamed job also appears here. Jobs can be skipped by path filters, conditions, or a changed workflow." }),
  ]);
}

export function renderFailures(run, uid) {
  const failures = describeFailures(run);
  if (!failures.unsuccessful) return null;
  const { items } = failures;
  const headingId = `${uid}-failures`;
  const runUrl = safeHttpUrl(run.url);
  const external = (url, text, label) => h("a", {
    attrs: { href: url, target: "_blank", rel: "noopener noreferrer", "aria-label": `${label} (opens in a new tab)` }, text });
  return h("section", { className: "section failures", attrs: { "aria-labelledby": headingId } }, [
    h("h2", { id: headingId, attrs: { tabindex: "-1" }, text: items.length && items[0].conclusion === "cancelled" ? "What was cancelled" : failures.noJobs ? "Why no job ran" : "What failed first" }),
    items.length ? h("ol", {}, items.slice(0, MAX_FAILURES).map((item) => {
      const url = safeHttpUrl(item.url);
      return h("li", {}, [
        h("strong", { text: item.name }),
        h("span", { text: item.step ? ` / ${item.step}` : " / no failed step reported" }),
        h("span", { className: "failure-meta" }, [
          h("span", { text: `${describeStatus({ status: "completed", conclusion: item.conclusion }).label}${item.elapsedMs === null ? "" : ` at ${clockTime(item.elapsedMs)}`}` }),
          url ? external(url, "Open log on GitHub", `Open log of ${item.name} on GitHub`) : null,
        ]),
      ]);
    })) : h("p", {}, [
      h("span", { text: failures.noJobs ? `${failures.noJobsReason} ` : "No single job reports a failure. " }),
      runUrl ? external(runUrl, "Open the run on GitHub", "Open the run on GitHub") : null,
    ]),
    items.length > MAX_FAILURES ? h("p", { className: "note", text: `${items.length - MAX_FAILURES} more not shown here.` }) : null,
    failures.otherCancelled ? h("p", { className: "note", text: `${failures.otherCancelled} other job${failures.otherCancelled === 1 ? " was" : "s were"} cancelled.` }) : null,
    items.length > 1 ? h("p", { className: "note", text: "Ordered by finish time. An earlier failure can lead to later ones, but the order does not prove it." }) : null,
  ]);
}

/** Plain observations about the result on screen; the same list is in both exports. */
export function renderStandsOut(investigation, uid) {
  const facts = summaryFacts(investigation);
  if (!facts.length) return null;
  const headingId = `${uid}-stands-out`;
  return h("section", { className: "section stands-out", attrs: { "aria-labelledby": headingId } }, [
    h("h2", { id: headingId, text: "What stands out" }),
    h("ul", { className: "stands-out-list" }, facts.map((fact) => h("li", {}, [
      h("span", { className: "stands-out-label", text: fact.label }),
      h("span", { className: "stands-out-text", text: fact.text }),
    ]))),
    h("p", { className: "note", text: SUMMARY_NOTE }),
  ]);
}

export function historyWarnings(warnings) {
  return warnings.length ? h("div", { className: "history-warnings" }, [
    h("h3", { text: "Read before sharing" }),
    h("ul", {}, warnings.slice(0, 5).map((warning) => h("li", { text: warning }))),
  ]) : null;
}

/** The comparison's warnings, or null when it has none. */
/** The performance budget the link asked for, or nothing when it asked for none. */
export function renderBudget(evaluation, uid) {
  if (!evaluation) return null;
  const tone = { within_budget: "faster", budget_exceeded: "slower" }[evaluation.result] ?? "neutral";
  return h("section", { className: `section budget budget-${tone}`, attrs: { "aria-labelledby": `${uid}-budget` } }, [
    h("h2", { id: `${uid}-budget`, text: `Performance budget: ${RESULT_LABELS[evaluation.result] ?? "Unknown"}` }),
    h("p", { text: evaluation.reason }),
    h("dl", { className: "budget-figures" }, budgetRows(evaluation, describeLimits).map(([label, value]) =>
      h("div", {}, [h("dt", { text: label }), h("dd", { text: value })]))),
    evaluation.warnings.length ? h("ul", {}, evaluation.warnings.map((warning) => h("li", { text: warning }))) : null,
    h("p", { className: "note", text: BUDGET_NOTE }),
  ].filter(Boolean));
}

export function renderWarnings(comparison, uid) {
  const warnings = Array.isArray(comparison.warnings)
    ? comparison.warnings.filter((warning) => typeof warning === "string" && warning.trim())
    : [];
  return warnings.length
    ? h("section", { className: "section warnings", attrs: { "aria-labelledby": `${uid}-warnings` } }, [
        h("h2", { id: `${uid}-warnings`, text: warnings.length === 1 ? "1 warning" : `${warnings.length} warnings` }),
        h("ul", {}, warnings.map((warning) =>
          h("li", {}, [
            h("span", { className: "mark", attrs: { "aria-hidden": "true" }, text: "!" }),
            h("span", { className: "warning-text", text: warning }),
          ]),
        )),
      ])
    : null;
}
