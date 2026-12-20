/**
 * The Jobs section: one row per job with both durations, steps that open and close,
 * sorting, and arrow-key movement between jobs. It keeps the sort and the open jobs
 * between results of one mount.
 */

import { chip, h } from "./dom.js";
import { describeRowDelta, didNotRun, formatSideDuration, laneScale } from "./format.js";
import { absentSide, describeChange, describeStatus, statusText } from "./status.js";
import { defaultDirection, directionText, sortRows } from "./sort.js";
import { stoppedEarly } from "../core/outcome.js";
import { option } from "./sections.js";
import { runnerRowText } from "../core/runner.js";

function rowsOf(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((row) => row && typeof row === "object");
}

function rowKey(row, index) {
  return typeof row.key === "string" && row.key ? row.key : `missing-key-${index}`;
}

function finiteNumber(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function stepNumberText(row) {
  const baseline = finiteNumber(row.baseline?.number);
  const candidate = finiteNumber(row.candidate?.number);
  if (baseline == null && candidate == null) return "";
  if (baseline != null && candidate != null && baseline === candidate) return `Step ${baseline}`;
  if (baseline != null && candidate != null) {
    return `Baseline step ${baseline}, candidate step ${candidate}`;
  }
  if (baseline != null) return `Baseline step ${baseline}`;
  return `Candidate step ${candidate}`;
}

function stepControlText(count, open) {
  const noun = count === 1 ? "step" : "steps";
  return `${open ? "Hide" : "Show"} ${count} ${noun}`;
}

export function createJobsView(uid) {
  const state = { sortMode: "source", sortDir: "asc", expanded: new Set() };
  const panels = new Map();
  let seq = 0;
  const nid = (prefix) => `${uid}-${prefix}-${++seq}`;
  // The nodes of the section on screen, and the comparison it shows.
  let nodes = null;
  let comparison = null;

  function renderLane(side, row) {
    const item = row[side];
    const durationKey = side === "baseline" ? "baselineDurationMs" : "candidateDurationMs";
    const duration = row[durationKey];
    const scale = laneScale(row.baselineDurationMs, row.candidateDurationMs);
    const width = scale[side];
    const absent = item == null;
    const described = absent ? absentSide(row.change) : describeStatus(item);
    const copy = absent ? described.label : statusText(item);
    const track = h("span", {
      className: `track${absent ? " is-absent" : ""}${!didNotRun(item) && width == null ? " is-unknown" : ""}`,
      attrs: { "aria-hidden": "true" },
    });
    if (!absent && width != null) {
      const bar = h("span", {
        className: `bar bar-${side}${width === 0 ? " is-zero" : ""}`,
        attrs: { "data-side": side },
      });
      bar.style.width = width === 0 ? "3px" : `${width}%`;
      track.append(bar);
    }
    const time = h("span", {
      className: "lane-time",
      text: formatSideDuration(item, duration),
    });
    // The chip already says the item is missing or skipped.
    if (didNotRun(item)) time.setAttribute("aria-hidden", "true");
    return h("div", { className: `lane lane-${side}` }, [
      h("span", { className: "lane-label", text: side === "baseline" ? "Baseline" : "Candidate" }),
      chip(described, copy),
      track,
      time,
    ]);
  }

  function renderRow(row, index, kind) {
    const name = typeof row.name === "string" && row.name ? row.name : "Unnamed";
    const key = rowKey(row, index);
    const change = describeChange(row.change);
    const delta = describeRowDelta(row, stoppedEarly(row.deltaMs, row.baseline, row.candidate));
    const steps = kind === "job" ? rowsOf(row.steps) : [];
    const open = kind === "job" && state.expanded.has(key);
    const nameId = nid(kind === "job" ? "job-name" : "step-name");
    const heading = h("h3", { id: nameId, className: kind === "job" ? "job-name" : "step-name", text: name });
    const badges = [chip(change, change.label)];
    if (row.statusChanged === true) badges.push(chip({ mark: "≠", tone: "changed" }, "Status changed"));
    // Different labels may mean a different machine; the times stay as measured.
    if (kind === "job" && row.runnerChange) badges.push(chip({ mark: "!", tone: "warning" }, runnerRowText(row.runnerChange)));
    const numberLine = kind === "step" ? stepNumberText(row) : "";
    const head = h("div", { className: "item-head" }, [
      heading,
      h("div", { className: "badges" }, badges),
      chip(delta, delta.text),
    ]);
    const lanes = h("div", { className: "lanes" }, [renderLane("baseline", row), renderLane("candidate", row)]);
    const main = [head];
    if (numberLine) main.push(h("p", { className: "step-number", text: numberLine }));
    main.push(lanes);

    if (kind === "step") return h("li", { className: "step" }, main);

    let control = null;
    let panel = null;
    if (steps.length > 0) {
      const panelId = nid("steps");
      control = h("button", {
        className: "job-toggle",
        type: "button",
        text: stepControlText(steps.length, open),
        attrs: {
          "aria-expanded": open ? "true" : "false",
          "aria-controls": panelId,
          "aria-describedby": nameId,
          "data-row-key": key,
          "data-step-count": String(steps.length),
        },
      });
      const sortedSteps = sortRows(steps, state.sortMode, state.sortDir);
      panel = h("div", { id: panelId, className: "steps", hidden: !open }, [
        h("ol", { attrs: { "aria-labelledby": nameId } }, sortedSteps.map((step, stepIndex) => renderRow(step, stepIndex, "step"))),
      ]);
      panels.set(panelId, panel);
    } else {
      main.push(h("p", { className: "no-steps", text: "No steps" }));
    }

    return h("li", { className: "job" }, [
      h("div", { className: "job-main" }, control ? [control, ...main] : main),
      panel,
    ]);
  }

  function renderJobs() {
    panels.clear();
    const list = nodes?.list;
    if (!list || !comparison) return;
    const jobs = sortRows(rowsOf(comparison.jobs), state.sortMode, state.sortDir);
    const items = jobs.map((job, index) => {
      const rendered = renderRow(job, index, "job");
      return rendered;
    });
    list.replaceChildren(...items);
    const heading = nodes.heading;
    if (heading) {
      heading.textContent = jobs.length === 1 ? "1 job" : `${jobs.length} jobs`;
    }
    const emptyJobs = nodes.empty;
    if (emptyJobs) emptyJobs.hidden = jobs.length !== 0;
    syncSortControls();
  }

  function syncSortControls() {
    const select = nodes?.select;
    const button = nodes?.direction;
    if (select) select.value = state.sortMode;
    if (!button) return;
    const source = state.sortMode === "source";
    button.hidden = source;
    button.disabled = source;
    button.textContent = source ? "Source order" : directionText(state.sortMode, state.sortDir);
  }

  function toggleJob(button) {
    const panelId = button.getAttribute("aria-controls");
    const panel = panels.get(panelId) ?? null;
    const key = button.getAttribute("data-row-key");
    if (!panel || !key) return;
    const count = Number(button.getAttribute("data-step-count")) || 0;
    const open = button.getAttribute("aria-expanded") !== "true";
    if (open) state.expanded.add(key);
    else state.expanded.delete(key);
    button.setAttribute("aria-expanded", open ? "true" : "false");
    button.textContent = stepControlText(count, open);
    panel.hidden = !open;
  }

  return {
    /** The Jobs section for `next`, filled in the current sort. */
    section(next) {
      comparison = next;
      const jobs = rowsOf(next.jobs);
      nodes = {
        heading: h("h2", { id: `${uid}-jobs`, className: "jobs-heading", text: "Jobs" }),
        select: h("select", { id: `${uid}-sort`, className: "sort-mode" }, [
          option("source", "Source order"),
          option("name", "Name"),
          option("delta", "Time change"),
          option("candidate", "Candidate duration"),
          option("baseline", "Baseline duration"),
          option("status", "Status changes"),
        ]),
        direction: h("button", { className: "secondary sort-direction", type: "button", text: "Source order" }),
        empty: h("p", { className: "no-jobs", text: "No jobs in this comparison.", hidden: jobs.length !== 0 }),
        list: h("ol", { className: "jobs" }),
      };
      const section = h("section", { className: "section job-section", attrs: { "aria-labelledby": `${uid}-jobs` } }, [
        h("div", { className: "job-toolbar" }, [
          nodes.heading,
          h("div", { className: "sort-control" }, [
            h("label", { attrs: { for: `${uid}-sort` }, text: "Sort" }),
            nodes.select,
            nodes.direction,
          ]),
        ]),
        h("ul", { className: "legend" }, [
          h("li", {}, [
            h("span", { className: "swatch swatch-baseline", attrs: { "aria-hidden": "true" } }),
            h("span", { text: "Striped bar: baseline duration" }),
          ]),
          h("li", {}, [
            h("span", { className: "swatch swatch-candidate", attrs: { "aria-hidden": "true" } }),
            h("span", { text: "Solid bar: candidate duration" }),
          ]),
          h("li", { text: "Bar length compares the two durations in that row." }),
        ]),
        h("p", {
          className: "key-hint",
          text: "When a job with steps is focused, Down and Up move between those jobs. Right shows the steps. Left or Escape hides them.",
        }),
        nodes.empty,
        nodes.list,
      ]);
      renderJobs();
      return section;
    },
    /** Closes every job, for a new result. */
    reset() {
      state.expanded.clear();
    },
    /** Forgets the section on screen. */
    clear() {
      panels.clear();
      nodes = null;
      comparison = null;
    },
    /** A change in the results area; true when it was the sort. */
    onChange(select) {
      if (!select || !select.classList.contains("sort-mode")) return false;
      const next = select.value || "source";
      if (next !== state.sortMode) {
        state.sortMode = next;
        state.sortDir = defaultDirection(next);
      }
      syncSortControls();
      renderJobs();
      return true;
    },
    /** A click in the results area; true when it opened steps or turned the sort. */
    onClick(origin) {
      const toggle = origin.closest("button.job-toggle");
      if (toggle && !toggle.disabled) {
        toggleJob(toggle);
        return true;
      }
      const direction = origin.closest("button.sort-direction");
      if (direction && !direction.disabled && state.sortMode !== "source") {
        state.sortDir = state.sortDir === "desc" ? "asc" : "desc";
        syncSortControls();
        renderJobs();
        return true;
      }
      return false;
    },
    /** Arrow keys, Home, End, and Escape on a job's step button. */
    onKeydown(event, origin) {
      const list = nodes?.list;
      if (!list || !origin || !list.contains(origin)) return;
      const current = origin.closest("button.job-toggle");
      if (!current || current.disabled) return;
      const toggles = [...list.querySelectorAll("button.job-toggle")].filter((button) => !button.disabled);
      const index = toggles.indexOf(current);
      if (index < 0) return;
      if (event.key === "ArrowDown") {
        event.preventDefault();
        toggles[Math.min(toggles.length - 1, index + 1)].focus();
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        toggles[Math.max(0, index - 1)].focus();
      } else if (event.key === "Home") {
        event.preventDefault();
        toggles[0].focus();
      } else if (event.key === "End") {
        event.preventDefault();
        toggles[toggles.length - 1].focus();
      } else if (event.key === "ArrowRight" && current.getAttribute("aria-expanded") === "false") {
        event.preventDefault();
        toggleJob(current);
      } else if ((event.key === "ArrowLeft" || event.key === "Escape") && current.getAttribute("aria-expanded") === "true") {
        event.preventDefault();
        toggleJob(current);
      }
    },
  };
}
