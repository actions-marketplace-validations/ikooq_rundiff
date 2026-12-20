/** The history result: the candidate against up to five earlier successes, or on its own. */

import { chip, h } from "./dom.js";
import { describeDelta, formatDuration, formatPercent, formatRunDuration, formatSideDuration, formatSignedDuration, hasNoRunTime, historyJobTimes } from "./format.js";
import { describeStatus, statusText } from "./status.js";
import { normalizePublicRunUrl } from "./share.js";
import { stoppedEarly } from "../core/outcome.js";
import { investigateHistory } from "../core/investigation.js";
import { runnerRowText } from "../core/runner.js";
import { figure, historyWarnings, renderBudget, renderDifferentJobs, renderFailures, renderStandsOut } from "./sections.js";

function renderRunAlone(history, uid) {
  const jobs = history.jobs.slice(0, 10);
  return h("section", { className: "section history-results", attrs: { "aria-labelledby": `${uid}-history` } }, [
    h("div", { className: "history-intro" }, [
      h("h2", { id: `${uid}-history`, attrs: { tabindex: "-1" }, text: "This run on its own" }),
      h("div", {}, [chip(describeStatus(history.candidate), `Candidate ${statusText(history.candidate)}`),
        h("p", { text: `No baseline to compare with. ${history.noBaselineReason}` })]),
    ]),
    h("div", { className: "figures" }, [
      figure("Elapsed time", formatRunDuration(history.candidate, history.candidateDurationMs), "neutral", "•"),
    ]),
    renderFailures(history.candidate, uid),
    renderStandsOut(investigateHistory(history), uid),
    renderBudget(history.budget, uid),
    historyWarnings(history.warnings ?? []),
    h("h3", { text: "Jobs in this run" }),
    h("p", { className: "note", text: "Unsuccessful jobs first, then the longest. Without a baseline, a long job is not necessarily unusual. Parallel job times are not summed." }),
    jobs.length ? h("ol", { className: "history-jobs" }, jobs.map((job) => h("li", { className: "history-job" }, [
      h("strong", { className: "history-job-name", text: job.name }),
      h("span", { className: "history-job-values", text: job.ambiguous
        ? "Ambiguous name — several jobs share it"
        : `${job.candidateConclusion ?? "Unknown"} · ${formatSideDuration({ conclusion: job.candidateConclusion }, job.candidateDurationMs)}` }),
    ]))) : h("p", { text: "GitHub lists no jobs for this run." }),
    history.jobs.length > jobs.length ? h("p", { className: "note", text: `${history.jobs.length - jobs.length} more jobs omitted from this overview.` }) : null,
  ]);
}

function historyJobText(job, sampleCount) {
  const times = historyJobTimes(job);
  return `Candidate ${job.candidateConclusion ?? 'Unknown'} · Median ${times.median} · Candidate ${times.candidate} · ${times.change} · ${job.coverage}/${sampleCount} baseline runs`;
}

/**
 * The history result as one section. `onReplay(runId)`, when given, adds a Replay button
 * to each earlier run.
 */
export function renderHistory(history, { uid, onReplay = null }) {
  if (history.noBaselineReason) return renderRunAlone(history, uid);
  const stopped = stoppedEarly(history.deltaMs, null, history.candidate);
  // Coverage sits beside the median it qualifies, not only in the warnings (AUDIT A5).
  const found = history.discoveredCount + (history.unavailableCount ?? 0);
  const partial = history.sampleCount < found;
  const coverage = `From ${history.sampleCount} of ${found} earlier success${found === 1 ? "" : "es"}${history.sampleCount < 3 ? " · few runs" : ""}`;
  const delta = describeDelta(history.deltaMs, history.deltaPercent, stopped || Boolean(history.differentJobs));
  const warnings = history.warnings ?? [];
  const sampleLinks = history.sampleRuns.map((run) => {
    const url = normalizePublicRunUrl(run.url);
    const label = `Run #${run.runId}, attempt ${run.attempt} · ${formatDuration(run.durationMs)}`;
    return h("li", {}, url
      ? h("a", { attrs: { href: url, target: "_blank", rel: "noopener noreferrer" }, text: label })
      : h("span", { text: label }));
  });
  const jobCards = history.jobs.slice(0, 10).map((job) => h("li", { className: "history-job" }, [
    h("strong", { className: "history-job-name", text: job.name }),
    h("span", { className: "history-job-values", text: job.ambiguous
      ? "Ambiguous name — no job median"
      : historyJobText(job, history.sampleCount) }),
    job.runnerChange ? chip({ mark: "!", tone: "warning" }, runnerRowText(job.runnerChange)) : null,
  ]));
  const known = [...history.sampleRuns.map((run) => run.durationMs), history.candidateDurationMs]
    .filter((value) => typeof value === 'number' && Number.isFinite(value) && value >= 0);
  const max = Math.max(...known, 1);
  const point = (label, value, run = null, candidate = false) => h("li", { className: `history-point${candidate ? ' is-candidate' : ''}` }, [
    h("span", { className: "history-point-label", text: label }),
    h("span", { className: "history-point-track", attrs: { "aria-hidden": "true" } },
      value === null ? null : h("span", { className: "history-point-dot" })),
    h("strong", { text: candidate ? formatRunDuration(history.candidate, value) : formatDuration(value) }),
    run && onReplay ? h("button", {
      className: "secondary history-replay", type: "button", text: "Replay",
      attrs: { "aria-label": `Replay candidate against earlier run #${run.runId}` },
      on: { click: () => onReplay(run.runId) },
    }) : null,
  ]);
  const points = history.sampleRuns.map((run, index) => point(`Earlier ${index + 1}`, run.durationMs, run));
  points.push(point('Candidate', history.candidateDurationMs, null, true));
  points.forEach((node, index) => {
    const value = index < history.sampleRuns.length ? history.sampleRuns[index].durationMs : history.candidateDurationMs;
    const dot = node.querySelector?.('.history-point-dot');
    if (dot) dot.style.left = `${(value / max) * 100}%`;
  });
  return h("section", { className: "section history-results", attrs: { "aria-labelledby": `${uid}-history` } }, [
    h("div", { className: "history-intro" }, [
      h("h2", { id: `${uid}-history`, attrs: { tabindex: "-1" }, text: "History baseline" }),
      h("div", {}, [chip(describeStatus(history.candidate), `Candidate ${statusText(history.candidate)}`),
        h("p", { text: `Candidate versus ${history.sampleCount} timed earlier success${history.sampleCount === 1 ? "" : "es"} on ${history.branch ?? "the same branch"}${history.branchNote ? ", not the candidate's own branch" : ""}. First attempts only.` })]),
    ]),
    h("div", { className: "figures" }, [
      figure("Earlier median", formatDuration(history.baselineMedianMs), partial || history.sampleCount < 3 ? "partial" : "neutral", partial ? "!" : "•", coverage),
      figure("Candidate", formatRunDuration(history.candidate, history.candidateDurationMs), "neutral", "•"),
      hasNoRunTime(history.candidate, history.candidateDurationMs)
        ? figure("Observed change", "—", "unknown", "–", "No time to compare")
        : figure("Observed change", formatSignedDuration(history.deltaMs), delta.tone, delta.mark, stopped ? "Not a speedup" : history.differentJobs ? "Different jobs ran" : formatPercent(history.deltaPercent)),
    ]),
    renderDifferentJobs(history.differentJobs, uid),
    renderFailures(history.candidate, uid),
    renderStandsOut(investigateHistory(history), uid),
    h("p", { className: "history-spread", text: `Earlier elapsed range: ${formatDuration(history.baselineMinMs)}–${formatDuration(history.baselineMaxMs)}. ${history.sampleCount}/${history.discoveredCount} loaded runs have known elapsed time.${history.unavailableCount ? ` ${history.unavailableCount} more could not be loaded.` : ""}` }),
    h("section", { className: "history-chart", attrs: { "aria-label": "Individual elapsed run times" } }, [
      h("h3", { text: "Every measured run" }),
      h("p", { className: "note", text: "Each row is one run; dots share the same elapsed-time scale. Unknown times have no dot." }),
      onReplay ? h("p", { className: "note", text: "Choose Replay to see jobs and steps of that run beside the candidate. The runs are already loaded, so it makes no API request." }) : null,
      h("ol", { className: "history-points" }, points),
    ]),
    h("p", { className: "note", text: "The median helps show normal variation. An observed difference is not a diagnosis or proof of a regression. Parallel job times are not summed." }),
    renderBudget(history.budget, uid),
    historyWarnings(warnings),
    h("h3", { text: "Jobs with the largest measured changes" }),
    h("p", { className: "note", text: "Each job median uses only matching, uniquely named jobs with known durations. Coverage is shown per row." }),
    h("ol", { className: "history-jobs" }, jobCards),
    history.jobs.length > jobCards.length ? h("p", { className: "note", text: `${history.jobs.length - jobCards.length} more jobs omitted from this overview.` }) : null,
    h("h3", { text: "Earlier runs in this sample" }),
    h("ul", { className: "history-samples" }, sampleLinks),
  ]);
}
