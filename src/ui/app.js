/**
 * Comparison interface. The host owns network, parsing, and export;
 * this module only renders and forwards user actions through callbacks.
 */

import { describeDelta, formatDuration, formatSignedDuration, formatPercent, laneScale, summarizeChange } from "./format.js";
import { absentSide, describeChange, describeStatus, safeHttpUrl, statusText } from "./status.js";
import { defaultDirection, directionText, sortRows } from "./sort.js";
import { buildDemoShareUrl, buildHistoryShareUrl, buildShareUrl, normalizePublicRunUrl, parseShareParams } from "./share.js";
import { isSyntheticDemoUrl } from "../samples/demo.js";
import { activityAt, buildTimeline } from "../core/timeline.js";
import { describeFailures, stoppedEarly } from "../core/outcome.js";
import { investigateHistory, investigatePair } from "../core/investigation.js";
import { SUMMARY_NOTE, summaryFacts } from "./summary.js";
import { chip, h } from "./dom.js";
import { PLAY_SECONDS, SPEEDS, createPlayer } from "./player.js";
import { placeIn, positionIn, usableZoom, viewWindow, zoomLevels } from "./zoom.js";
import { parseRunUrl as parseGithubRunUrl } from '../github/client.js';

let nextMountId = 1;
const MAX_FAILURES = 5;
const MAX_DIFFERENT_JOBS = 5;

function eventElement(event) {
  const target = event.target;
  if (!target) return null;
  if (target.nodeType === 1) return target;
  return target.parentElement ?? target.parentNode ?? null;
}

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

function validateUrls(baselineValue, candidateValue) {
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

function validateCandidateUrl(candidateValue) {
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

function matchesRun(input, snapshot) {
  if (!normalizePublicRunUrl(input) || !normalizePublicRunUrl(snapshot?.url)) return false;
  try {
    const parsed = parseGithubRunUrl(input);
    return parsed.repository === snapshot.repository && parsed.runId === snapshot.runId &&
      (parsed.attempt === null || parsed.attempt === snapshot.attempt);
  } catch { return false; }
}

function selectedFile(input) {
  const list = input?.files;
  if (!list || list.length < 1) return null;
  return list[0] ?? null;
}

function fileCaption(file) {
  return file && typeof file.name === "string" && file.name ? file.name : "No file selected";
}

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

function renderRun(title, run) {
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

export function mountApp(root, callbacks = {}) {
  if (!root || typeof root.append !== "function") {
    throw new Error("mountApp requires a DOM element.");
  }
  const uid = `rd${nextMountId++}`;
  const onCompare = typeof callbacks.onCompare === "function" ? callbacks.onCompare : null;
  const onComparePrevious = typeof callbacks.onComparePrevious === "function" ? callbacks.onComparePrevious : null;
  const onCompareHistory = typeof callbacks.onCompareHistory === "function" ? callbacks.onCompareHistory : null;
  const onReplayBaseline = typeof callbacks.onReplayBaseline === "function" ? callbacks.onReplayBaseline : null;
  const onReturnToHistory = typeof callbacks.onReturnToHistory === "function" ? callbacks.onReturnToHistory : null;
  const onDemo = typeof callbacks.onDemo === "function" ? callbacks.onDemo : null;
  const onHistoryDemo = typeof callbacks.onHistoryDemo === "function" ? callbacks.onHistoryDemo : null;
  const onFailureDemo = typeof callbacks.onFailureDemo === "function" ? callbacks.onFailureDemo : null;
  const onImport = typeof callbacks.onImport === "function" ? callbacks.onImport : null;
  const onExport = typeof callbacks.onExport === "function" ? callbacks.onExport : null;
  const onCopyMarkdown = typeof callbacks.onCopyMarkdown === "function" ? callbacks.onCopyMarkdown : null;
  const onExportImage = typeof callbacks.onExportImage === "function" ? callbacks.onExportImage : null;
  const onCancel = typeof callbacks.onCancel === "function" ? callbacks.onCancel : null;
  const controller = new AbortController();
  const listen = (node, type, fn) => node.addEventListener(type, fn, { signal: controller.signal });

  const state = {
    destroyed: false,
    loading: false,
    // What loading is doing now, and a note to keep once it stops (such as a cancellation).
    progress: "",
    notice: "",
    // The last live request, so an error can offer to run it again.
    lastRequest: null,
    error: null,
    comparison: null,
    history: null,
    fromHistory: false,
    sortMode: "source",
    sortDir: "asc",
    expanded: new Set(),
    mode: "history",
    replayTimeline: null,
    replayElapsedMs: 0,
    playSpeed: 1,
    // Replay zoom: the level, where the visible window starts, and the window the bars were last placed for.
    replayZoom: 1,
    replayWindowStartMs: 0,
    replayPlaced: null,
    // The offline example on screen, and the one just asked for, so it can be shared as a `?demo=` link.
    demo: null,
    pendingDemo: null,
  };
  const panels = new Map();
  let seq = 0;
  const nid = (prefix) => `${uid}-${prefix}-${++seq}`;

  root.classList.add("shell");
  root.replaceChildren();

  const urlDescription = `${uid}-mode-hint ${uid}-url-help ${uid}-form-status`;
  const baselineUrl = h("input", {
    id: `${uid}-baseline-url`,
    type: "url",
    attrs: {
      name: "baselineUrl",
      inputmode: "url",
      autocomplete: "off",
      spellcheck: "false",
      placeholder: "https://github.com/owner/repo/actions/runs/123",
      required: true,
      "aria-describedby": urlDescription,
    },
  });
  const candidateUrl = h("input", {
    id: `${uid}-candidate-url`,
    type: "url",
    attrs: {
      name: "candidateUrl",
      inputmode: "url",
      autocomplete: "off",
      spellcheck: "false",
      placeholder: "https://github.com/owner/repo/actions/runs/456",
      required: true,
      "aria-describedby": urlDescription,
    },
  });
  const baselineFile = h("input", {
    id: `${uid}-baseline-file`,
    type: "file",
    attrs: { accept: ".json,application/json", "aria-describedby": `${uid}-form-status` },
  });
  const candidateFile = h("input", {
    id: `${uid}-candidate-file`,
    type: "file",
    attrs: { accept: ".json,application/json", "aria-describedby": `${uid}-form-status` },
  });
  const baselineFileName = h("p", { className: "file-name", text: "No file selected" });
  const candidateFileName = h("p", { className: "file-name", text: "No file selected" });
  const compareButton = h("button", { className: "primary", type: "submit", text: "Compare runs" });
  const demoButton = h("button", { className: "secondary", type: "button", text: "Try example" });
  const heroDemoButton = h("button", { className: "mast-demo primary", type: "button", text: "Slower run" });
  const heroFailureButton = h("button", { className: "mast-demo secondary", type: "button", text: "Failed run" });
  const heroHistoryButton = h("button", { className: "mast-demo secondary", type: "button", text: "Five-run history" });
  const previewBaseline = h("span", { className: "mast-preview-bar replay-baseline" });
  const previewCandidate = h("span", { className: "mast-preview-bar replay-candidate" });
  const importButton = h("button", { className: "secondary", type: "button", text: "Import JSON" });
  const exportButton = h("button", {
    className: "secondary export-action",
    type: "button",
    text: "Export report",
    disabled: true,
    attrs: { "aria-describedby": `${uid}-export-hint` },
  });
  const markdownButton = h("button", {
    className: "secondary",
    type: "button",
    text: "Copy Markdown summary",
    disabled: true,
  });
  const imageButton = (format) => h("button", {
    className: "secondary",
    type: "button",
    text: `Download ${format.toUpperCase()}`,
    disabled: true,
    attrs: { "aria-describedby": `${uid}-export-hint` },
  });
  const pngButton = imageButton("png");
  const svgButton = imageButton("svg");
  const hideNames = h("input", { id: `${uid}-hide-names`, type: "checkbox" });
  const imageActions = h("div", { className: "image-actions", attrs: { role: "group", "aria-label": "Image of the result" } }, [
    h("label", { className: "hide-names", attrs: { for: hideNames.id } }, [
      hideNames,
      h("span", { text: "Hide names and run numbers in the image" }),
    ]),
    pngButton,
    svgButton,
  ]);
  const markdownFallbackText = h("textarea", {
    id: `${uid}-markdown-fallback`,
    className: "markdown-fallback-text",
    attrs: { readonly: true, rows: "6", "aria-label": "Markdown summary for manual copy" },
  });
  const markdownFallback = h("div", { className: "markdown-fallback" }, [
    h("label", { attrs: { for: markdownFallbackText.id }, text: "Markdown summary (copy manually)" }),
    markdownFallbackText,
  ]);
  markdownFallback.hidden = true;
  const shareButton = h("button", {
    className: "secondary",
    type: "button",
    text: "Copy share link",
    disabled: true,
  });
  const formStatus = h("p", { id: `${uid}-form-status`, className: "form-status", attrs: { role: "alert" } });
  const exportHint = h("p", {
    id: `${uid}-export-hint`,
    className: "hint",
    text: "Export is available after a comparison is shown.",
  });
  const pairModeButton = h("button", {
    className: "secondary mode-btn",
    type: "button",
    text: "Compare two runs",
    attrs: { "aria-pressed": "false" },
  });
  const previousModeButton = h("button", {
    className: "secondary mode-btn",
    type: "button",
    text: "Previous successful run",
    attrs: { "aria-pressed": "false" },
  });
  const historyModeButton = h("button", {
    className: "secondary mode-btn",
    type: "button",
    text: "Compare with history",
    attrs: { "aria-pressed": "true" },
  });
  const urlHelp = "In a public GitHub repository, open Actions, select a workflow run, and copy its URL. The link of one job, such as a failed pull request check, works too.";
  const modeHint = h("p", { id: `${uid}-mode-hint`, className: "hint" });
  // Folded away so the field stays near the top on a phone; still read as the fields' description.
  const urlHelpBox = h("details", { className: "url-help" }, [
    h("summary", { text: "Where do I find a run URL?" }),
    h("p", { id: `${uid}-url-help`, className: "hint", text: urlHelp }),
  ]);
  const baselineGroup = h("div", { className: "run-input" }, [
    h("label", { attrs: { for: baselineUrl.id }, text: "Baseline URL" }),
    baselineUrl,
  ]);
  const form = h("form", { className: "compare-form", attrs: { novalidate: true } }, [
    h("fieldset", {}, [
      h("legend", { text: "Runs to compare" }),
      h("div", { className: "mode-toggle", attrs: { role: "group", "aria-label": "Comparison mode" } }, [
        pairModeButton,
        previousModeButton,
        historyModeButton,
      ]),
      modeHint,
      h("div", { className: "pair" }, [
        baselineGroup,
        h("div", { className: "run-input" }, [
          h("label", { attrs: { for: candidateUrl.id }, text: "Candidate URL" }),
          candidateUrl,
        ]),
      ]),
      urlHelpBox,
      h("div", { className: "actions" }, [compareButton, demoButton, shareButton, markdownButton, exportButton]),
      imageActions,
      exportHint,
      markdownFallback,
      h("details", { className: "import-panel" }, [
        h("summary", { text: "Compare local JSON files" }),
        h("div", { className: "pair" }, [
          h("div", {}, [h("label", { attrs: { for: baselineFile.id }, text: "Baseline JSON" }), baselineFile, baselineFileName]),
          h("div", {}, [h("label", { attrs: { for: candidateFile.id }, text: "Candidate JSON" }), candidateFile, candidateFileName]),
        ]),
        importButton,
        h("p", { className: "hint", text: "RunDiff snapshots, up to 10 MiB each. Files stay in your browser." }),
      ]),
      formStatus,
    ]),
  ]);

  const loadStatus = h("p", { className: "loading", attrs: { role: "status" } });
  const cancelButton = h("button", { className: "secondary cancel-action", type: "button", text: "Cancel", hidden: true });
  const loadRow = h("div", { className: "loading-row" }, [loadStatus, cancelButton]);
  const retryButton = h("button", { className: "secondary", type: "button", text: "Retry", hidden: true });
  const offlineButton = h("button", { className: "secondary", type: "button", text: "Try the offline example" });
  const errorBody = h("p", { className: "banner-body" });
  const errorBanner = h("div", { className: "banner-error", hidden: true }, [
    h("p", { className: "banner-title" }, [
      h("span", { className: "mark", attrs: { "aria-hidden": "true" }, text: "✕" }),
      h("span", { text: " Could not compare" }),
    ]),
    errorBody,
    h("div", { className: "banner-actions" }, [retryButton, offlineButton]),
  ]);
  const outcome = h("p", { className: "outcome", attrs: { role: "status" } });
  const results = h("div", { className: "results" });
  const player = createPlayer({
    onTick: (elapsedMs) => {
      state.replayElapsedMs = elapsedMs;
      updateReplay();
    },
    onStop: () => syncPlayback(),
    reducedMotion: () => typeof globalThis.matchMedia === "function" && globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches,
  });

  root.append(
    h("header", { className: "mast" }, [
      h("div", { className: "mast-copy" }, [
        h("h1", { text: "Why did your GitHub Actions run change?" }),
        h("p", { text: "Paste a public run URL below. RunDiff compares it with up to five earlier successful runs, lists what stands out, and replays two runs on one clock. No sign-in and no backend." }),
        h("div", { className: "mast-examples", attrs: { role: "group", "aria-labelledby": `${uid}-examples` } }, [
          h("p", { id: `${uid}-examples`, className: "mast-examples-label", text: "Or open an offline example:" }),
          h("div", { className: "mast-actions" }, [heroDemoButton, heroFailureButton, heroHistoryButton]),
        ]),
      ]),
      h("div", { className: "mast-preview", attrs: { "aria-label": "Example: baseline finishes at 4 minutes 8 seconds; candidate finishes at 8 minutes" } }, [
        h("p", { className: "mast-preview-heading", text: "The same workflow. A different finish." }),
        h("div", { className: "mast-preview-row replay-baseline" }, [h("span", { text: "Baseline · 4:08" }), h("span", { className: "mast-preview-track" }, previewBaseline)]),
        h("div", { className: "mast-preview-row replay-candidate" }, [h("span", { text: "Candidate · 8:00" }), h("span", { className: "mast-preview-track" }, previewCandidate)]),
        h("p", { className: "mast-preview-note", text: "Synthetic example · No API request" }),
      ]),
    ]),
    form,
    loadRow,
    errorBanner,
    outcome,
    results,
  );

  /** An example or an import is not a request to repeat, and replaces any earlier notice. */
  function forgetRequest() {
    state.lastRequest = null;
    state.pendingDemo = null;
    state.notice = "";
    syncActions();
  }

    function setFormStatus(message, invalid = []) {
    formStatus.textContent = message ?? "";
    for (const input of [baselineUrl, candidateUrl]) input.removeAttribute("aria-invalid");
    if (invalid.includes("baseline")) baselineUrl.setAttribute("aria-invalid", "true");
    if (invalid.includes("candidate")) candidateUrl.setAttribute("aria-invalid", "true");
  }

  function refreshFileNames() {
    baselineFileName.textContent = fileCaption(selectedFile(baselineFile));
    candidateFileName.textContent = fileCaption(selectedFile(candidateFile));
  }

  function clearMarkdownFallback() {
    markdownFallbackText.value = "";
    markdownFallback.hidden = true;
  }

  // A shown example is shared as its `?demo=` link while no run URL is typed.
  function demoShareLink() {
    const typed = candidateUrl.value.trim() || (state.mode === "pair" && baselineUrl.value.trim());
    if (!state.demo || typed || typeof window === "undefined") return null;
    return buildDemoShareUrl(window.location.href, state.demo);
  }

  function syncActions() {
    const busy = state.loading;
    const isPrevious = state.mode === "previous";
    const isHistory = state.mode === "history";
    pairModeButton.disabled = busy;
    previousModeButton.disabled = busy;
    historyModeButton.disabled = busy;
    pairModeButton.setAttribute("aria-pressed", state.mode === "pair" ? "true" : "false");
    previousModeButton.setAttribute("aria-pressed", isPrevious ? "true" : "false");
    historyModeButton.setAttribute("aria-pressed", isHistory ? "true" : "false");
    baselineGroup.hidden = isPrevious || isHistory;
    const modeInstructions = isHistory
      ? "Paste one completed run URL to compare with up to five earlier first-attempt successes in the same workflow, source repository, and branch. A new branch is compared with the default branch. Large runs can use more GitHub API requests."
      : isPrevious
        ? "Paste one run URL to compare with the previous successful run of the same workflow, source repository, and branch. A new branch is compared with the default branch."
        : "Paste two run URLs. Use the baseline as your reference and the candidate as the run you want to check.";
    modeHint.textContent = modeInstructions;
    compareButton.textContent = isHistory ? "Analyze history" : isPrevious ? "Find & compare" : "Compare runs";
    demoButton.textContent = isHistory ? "Try history example" : "Try example";
    compareButton.disabled = busy;
    demoButton.disabled = busy;
    heroDemoButton.disabled = busy;
    heroFailureButton.disabled = busy;
    heroHistoryButton.disabled = busy;
    importButton.disabled = busy;
    baselineUrl.disabled = busy;
    candidateUrl.disabled = busy;
    baselineFile.disabled = busy;
    candidateFile.disabled = busy;
    const matchesShown = isHistory
      ? !state.history || matchesRun(candidateUrl.value, state.history.candidate)
      : !state.comparison || (matchesRun(baselineUrl.value, state.comparison.baseline) &&
          matchesRun(candidateUrl.value, state.comparison.candidate));
    const canShare = matchesShown && typeof window !== "undefined" && (isHistory
      ? buildHistoryShareUrl(window.location.href, candidateUrl.value)
      : buildShareUrl(window.location.href, baselineUrl.value, candidateUrl.value)) !== null;
    shareButton.disabled = busy || (!demoShareLink() && (isPrevious || !canShare));
    markdownButton.disabled = busy || !(state.comparison || state.history);
    exportButton.disabled = busy || !(state.comparison || state.history);
    pngButton.disabled = exportButton.disabled;
    svgButton.disabled = exportButton.disabled;
    hideNames.disabled = busy;
    exportHint.textContent = state.comparison || state.history
      ? "Export uses the result currently on screen."
      : "Export is available after a comparison is shown.";
    root.setAttribute("aria-busy", busy ? "true" : "false");
    results.classList.toggle("is-loading", busy);
    loadStatus.textContent = busy
      ? `${state.progress || "Comparing runs."} Runs with many jobs can take a minute or more.`
      : state.notice;
    cancelButton.hidden = !busy || !onCancel || !state.lastRequest;
    retryButton.hidden = busy || !state.lastRequest;
  }

  function showError(message) {
    const body = errorBody;
    if (typeof message === "string" && message.trim()) {
      state.error = message;
      body.textContent = message;
      errorBanner.hidden = false;
      errorBanner.setAttribute("role", "alert");
      return;
    }
    state.error = null;
    body.textContent = "";
    errorBanner.hidden = true;
    errorBanner.removeAttribute("role");
  }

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
      className: `track${absent ? " is-absent" : ""}${!absent && width == null ? " is-unknown" : ""}`,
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
      text: absent ? "—" : formatDuration(duration),
    });
    if (absent) time.setAttribute("aria-hidden", "true");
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
    const delta = describeDelta(row.deltaMs, row.deltaPercent, stoppedEarly(row.deltaMs, row.baseline, row.candidate));
    const steps = kind === "job" ? rowsOf(row.steps) : [];
    const open = kind === "job" && state.expanded.has(key);
    const nameId = nid(kind === "job" ? "job-name" : "step-name");
    const heading = h("h3", { id: nameId, className: kind === "job" ? "job-name" : "step-name", text: name });
    const badges = [chip(change, change.label)];
    if (row.statusChanged === true) badges.push(chip({ mark: "≠", tone: "changed" }, "Status changed"));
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
    const list = results.querySelector(".jobs");
    if (!list || !state.comparison) return;
    const jobs = sortRows(rowsOf(state.comparison.jobs), state.sortMode, state.sortDir);
    const items = jobs.map((job, index) => {
      const rendered = renderRow(job, index, "job");
      return rendered;
    });
    list.replaceChildren(...items);
    const heading = results.querySelector(".jobs-heading");
    if (heading) {
      heading.textContent = jobs.length === 1 ? "1 job" : `${jobs.length} jobs`;
    }
    const emptyJobs = results.querySelector(".no-jobs");
    if (emptyJobs) emptyJobs.hidden = jobs.length !== 0;
    syncSortControls();
  }

  function syncSortControls() {
    const select = results.querySelector(".sort-mode");
    const button = results.querySelector(".sort-direction");
    if (select) select.value = state.sortMode;
    if (!button) return;
    const source = state.sortMode === "source";
    button.hidden = source;
    button.disabled = source;
    button.textContent = source ? "Source order" : directionText(state.sortMode, state.sortDir);
  }

  function replayTime(milliseconds) {
    const total = Math.floor(milliseconds / 1000);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = String(total % 60).padStart(2, "0");
    return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
  }

  /** The Play button names what it will do; the readout stays quiet while the moment moves. */
  function syncPlayback() {
    const button = results.querySelector(".replay-play");
    if (button) {
      button.textContent = player.playing ? "Pause" : "Play";
      button.setAttribute("aria-label", player.playing ? "Pause replay" : "Play replay");
    }
    const readout = results.querySelector(".replay-readout");
    if (!readout) return;
    if (player.playing) readout.setAttribute("aria-live", "off");
    else {
      readout.removeAttribute("aria-live");
      updateReplay();
    }
  }

  function updateReplay() {
    const timeline = state.replayTimeline;
    if (!timeline?.available) return;
    const elapsed = Math.max(0, Math.min(timeline.maxMs, state.replayElapsedMs));
    const view = replayWindow();
    placeReplay(view);
    const percent = positionIn(view, elapsed);
    const slider = results.querySelector(".replay-slider");
    if (slider) {
      slider.value = String(Math.round(elapsed / 100));
      slider.setAttribute("aria-valuetext", `${replayTime(elapsed)} elapsed`);
    }
    for (const playhead of results.querySelectorAll?.(".replay-playhead") ?? []) {
      playhead.hidden = percent === null;
      if (percent !== null) playhead.style.left = `${percent}%`;
    }
    for (const segment of results.querySelectorAll?.(".replay-segment") ?? []) {
      const start = Number(segment.getAttribute("data-start"));
      const end = Number(segment.getAttribute("data-end"));
      segment.classList.toggle("is-active", elapsed >= start && elapsed < end);
    }
    const current = activityAt(timeline, elapsed);
    const describe = (items, finish) => {
      if (items.length) {
        const first = items[0];
        const rest = items.length > 1 ? ` + ${items.length - 1} more` : "";
        return `${first.name}${first.step ? ` / ${first.step}` : ""}${rest}`;
      }
      return finish != null && elapsed >= finish ? "finished" : "no timed job active";
    };
    const readout = results.querySelector(".replay-readout");
    if (readout) readout.textContent = `At ${replayTime(elapsed)} · Baseline: ${describe(current.baseline, timeline.baselineFinishMs)} · Candidate: ${describe(current.candidate, timeline.candidateFinishMs)}`;
    const activity = results.querySelector(".replay-activity");
    if (activity) {
      const group = (side, label) => {
        const items = current[side];
        return h("div", { className: `replay-activity-group replay-${side}` }, [
          h("h3", { text: `${label} at ${replayTime(elapsed)}` }),
          h("ul", {}, items.length
            ? [
                ...items.slice(0, 5).map((item) => h("li", {}, [
                  h("strong", { text: item.name }),
                  item.step ? h("span", { text: ` / ${item.step}` }) : null,
                ])),
                items.length > 5 ? h("li", { text: `+ ${items.length - 5} more active jobs` }) : null,
              ]
            : h("li", { text: timeline[`${side}FinishMs`] != null && elapsed >= timeline[`${side}FinishMs`]
              ? "Run finished" : "No timed job active" })),
        ]);
      };
      activity.replaceChildren(group("baseline", "Baseline"), group("candidate", "Candidate"));
    }
  }

  /** The visible part of the ruler; it moves only when the moment leaves it. */
  function replayWindow() {
    const timeline = state.replayTimeline;
    const view = viewWindow(timeline.maxMs, state.replayZoom, state.replayElapsedMs, state.replayWindowStartMs);
    state.replayWindowStartMs = view.startMs;
    return view;
  }

  /** Places bars and ruler labels for `view`, only when it differs from the last placement. */
  function placeReplay(view) {
    const key = `${view.startMs}:${view.spanMs}`;
    if (state.replayPlaced === key) return;
    state.replayPlaced = key;
    for (const segment of results.querySelectorAll?.(".replay-segment") ?? []) {
      const start = Number(segment.getAttribute("data-start"));
      const end = Number(segment.getAttribute("data-end"));
      const place = placeIn(view, start, end);
      segment.hidden = place === null;
      // Out of view, the row says when the job ran instead of staying blank.
      const outside = segment.parentNode?.querySelector?.(".replay-outside");
      if (outside) {
        outside.hidden = place !== null;
        outside.textContent = place ? "" : end <= view.startMs ? `Ended at ${replayTime(end)}` : `Starts at ${replayTime(start)}`;
      }
      if (!place) continue;
      segment.style.left = `${place.left}%`;
      segment.style.width = place.width === 0 ? "3px" : `${place.width}%`;
      segment.classList.toggle("continues-before", place.continuesBefore);
      segment.classList.toggle("continues-after", place.continuesAfter);
    }
    const marks = [view.startMs, view.startMs + view.spanMs / 2, view.endMs];
    (results.querySelectorAll?.(".replay-axis-mark") ?? []).forEach((mark, index) => {
      if (index < marks.length) mark.textContent = replayTime(marks[index]);
    });
    const caption = results.querySelector(".replay-window");
    if (caption) {
      const whole = view.spanMs >= state.replayTimeline.maxMs;
      caption.textContent = whole
        ? "Showing the whole run."
        : `Showing ${replayTime(view.startMs)}–${replayTime(view.endMs)} of ${replayTime(state.replayTimeline.maxMs)}. A bar that fades at an edge continues past it.`;
    }
  }

  /** A new zoom level, centred on the selected moment. */
  function setReplayZoom(level) {
    const timeline = state.replayTimeline;
    if (!timeline?.available) return;
    state.replayZoom = usableZoom(timeline.maxMs, level);
    const spanMs = timeline.maxMs / state.replayZoom;
    state.replayWindowStartMs = state.replayElapsedMs - spanMs / 2;
    player.setSpan(spanMs);
    updateReplay();
  }

  function replaySegment(span, side, present, change, beforeStart, skipped) {
    if (!span) return h("span", { className: "replay-unknown", text: beforeStart
      ? "Finished before this attempt started"
      : skipped ? "Skipped"
      : present ? "Time unknown" : change === "ambiguous" ? "Not paired" : "Not in this run" });
    // updateReplay places the bar in the visible part of the ruler.
    return h("span", {
      className: `replay-segment replay-${side}`,
      attrs: {
        "data-start": span.startMs,
        "data-end": span.endMs,
        title: `${replayTime(span.startMs)}–${replayTime(span.endMs)}`,
      },
    });
  }

  function renderReplay() {
    const timeline = state.replayTimeline;
    if (!timeline?.available) {
      return h("section", { className: "section replay", attrs: { "aria-labelledby": `${uid}-replay` } }, [
        h("h2", { id: `${uid}-replay`, className: "replay-heading", text: "Run replay" }),
        h("p", { className: "replay-unknown", text: timeline?.reason ?? "Timing information is unavailable." }),
      ]);
    }
    const track = (row, side) => h("div", { className: `replay-row replay-${side}` }, [
      h("span", { className: "replay-label", text: `${side === "baseline" ? "Baseline" : "Candidate"} · ${row.name}` }),
      h("div", { className: "replay-track" }, [
        replaySegment(row[side], side, row[`${side}Present`], row.change, row[`${side}BeforeStart`], row[`${side}Skipped`]),
        row[side] ? h("span", { className: "replay-unknown replay-outside", hidden: true }) : null,
        h("span", { className: "replay-playhead", attrs: { "aria-hidden": "true" } }),
      ]),
    ]);
    const jump = h("button", { className: "replay-jump", type: "button", text: "Jump to baseline finish", disabled: timeline.baselineFinishMs == null || timeline.staticFrame });
    const slider = h("input", { className: "replay-slider", type: "range", attrs: {
      min: "0", max: String(Math.ceil(timeline.maxMs / 100)), step: "1", "aria-label": "Replay time", "aria-describedby": `${uid}-replay-readout`,
    }, disabled: timeline.staticFrame });
    const play = h("button", { className: "replay-play", type: "button", text: "Play", attrs: { "aria-label": "Play replay" }, disabled: timeline.staticFrame });
    const speed = h("select", { id: `${uid}-speed`, className: "replay-speed", disabled: timeline.staticFrame },
      SPEEDS.map((value) => option(String(value), `${value}×`)));
    speed.value = String(state.playSpeed);
    const levels = zoomLevels(timeline.maxMs);
    state.replayZoom = usableZoom(timeline.maxMs, state.replayZoom);
    state.replayPlaced = null;
    const zoom = h("select", { id: `${uid}-zoom`, className: "replay-zoom", disabled: timeline.staticFrame || levels.length < 2,
      attrs: { "aria-describedby": `${uid}-replay-window` } },
    levels.map((value) => option(String(value), value === 1 ? "Whole run" : `${value}×`)));
    zoom.value = String(state.replayZoom);
    const rows = timeline.rows.flatMap((row) => [track(row, "baseline"), track(row, "candidate")]);
    return h("section", { className: "section replay", attrs: { "aria-labelledby": `${uid}-replay` } }, [
      h("div", { className: "replay-intro" }, [
        h("h2", { id: `${uid}-replay`, className: "replay-heading", attrs: { tabindex: "-1" }, text: "Run replay" }),
        h("p", { text: timeline.staticFrame ? "All known timings are zero-length; there is no interval to replay." : "Both runs start at zero. The shared ruler reveals overlap; it does not explain why a job changed." }),
      ]),
      h("p", { className: "replay-key", text: "Striped violet: baseline · Solid mint: candidate · Vertical line: selected moment" }),
      h("div", { className: "replay-axis" }, [
        h("span", { className: "replay-axis-mark", text: "0:00" }),
        h("span", { className: "replay-axis-mark", text: replayTime(timeline.maxMs / 2) }),
        h("span", { className: "replay-axis-mark", text: replayTime(timeline.maxMs) }),
      ]),
      h("div", { className: "replay-ruler" }, rows.length ? rows : h("p", { text: "No jobs in this comparison." })),
      h("p", { id: `${uid}-replay-window`, className: "replay-key replay-window" }),
      timeline.hiddenCount ? h("p", { className: "replay-key", text: `Showing the first ${timeline.rows.length} jobs on the ruler; ${timeline.hiddenCount} more remain in the full list below.` }) : null,
      h("div", { className: "replay-controls" }, [
        play,
        h("span", { className: "replay-speed-control" }, [h("label", { attrs: { for: speed.id }, text: "Speed" }), speed]),
        h("span", { className: "replay-speed-control replay-zoom-control" }, [h("label", { attrs: { for: zoom.id }, text: "Zoom" }), zoom]),
        jump,
        slider,
      ]),
      h("p", { className: "replay-key", text: `Play moves the line across the visible ruler in ${PLAY_SECONDS} seconds at 1×. It is not the real length of the runs.` }),
      h("p", { id: `${uid}-replay-readout`, className: "replay-readout", attrs: { role: "status" } }),
      h("div", { className: "replay-activity" }),
    ]);
  }

  function renderDifferentJobs(different) {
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

  function renderFailures(run) {
    const failures = describeFailures(run);
    if (!failures.unsuccessful) return null;
    const { items } = failures;
    const headingId = `${uid}-failures`;
    const runUrl = safeHttpUrl(run.url);
    const external = (url, text, label) => h("a", {
      attrs: { href: url, target: "_blank", rel: "noopener noreferrer", "aria-label": `${label} (opens in a new tab)` }, text });
    return h("section", { className: "section failures", attrs: { "aria-labelledby": headingId } }, [
      h("h2", { id: headingId, attrs: { tabindex: "-1" }, text: items.length && items[0].conclusion === "cancelled" ? "What was cancelled" : "What failed first" }),
      items.length ? h("ol", {}, items.slice(0, MAX_FAILURES).map((item) => {
        const url = safeHttpUrl(item.url);
        return h("li", {}, [
          h("strong", { text: item.name }),
          h("span", { text: item.step ? ` / ${item.step}` : " / no failed step reported" }),
          h("span", { className: "failure-meta" }, [
            h("span", { text: `${describeStatus({ status: "completed", conclusion: item.conclusion }).label}${item.elapsedMs === null ? "" : ` at ${replayTime(item.elapsedMs)}`}` }),
            url ? external(url, "Open log on GitHub", `Open log of ${item.name} on GitHub`) : null,
          ]),
        ]);
      })) : h("p", {}, [
        h("span", { text: failures.noJobs
          ? "GitHub lists no jobs for this run, so it ended before any job started. "
          : "No single job reports a failure. " }),
        runUrl ? external(runUrl, "Open the run on GitHub", "Open the run on GitHub") : null,
      ]),
      items.length > MAX_FAILURES ? h("p", { className: "note", text: `${items.length - MAX_FAILURES} more not shown here.` }) : null,
      failures.otherCancelled ? h("p", { className: "note", text: `${failures.otherCancelled} other job${failures.otherCancelled === 1 ? " was" : "s were"} cancelled.` }) : null,
      items.length > 1 ? h("p", { className: "note", text: "Ordered by finish time. An earlier failure can lead to later ones, but the order does not prove it." }) : null,
    ]);
  }

  /** Plain observations about the result on screen; the same list is in both exports. */
  function renderStandsOut(investigation) {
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

  function historyWarnings(warnings) {
    return warnings.length ? h("div", { className: "history-warnings" }, [
      h("h3", { text: "Read before sharing" }),
      h("ul", {}, warnings.slice(0, 5).map((warning) => h("li", { text: warning }))),
    ]) : null;
  }

  function renderRunAlone() {
    const history = state.history;
    const jobs = history.jobs.slice(0, 10);
    results.replaceChildren(h("section", { className: "section history-results", attrs: { "aria-labelledby": `${uid}-history` } }, [
      h("div", { className: "history-intro" }, [
        h("h2", { id: `${uid}-history`, attrs: { tabindex: "-1" }, text: "This run on its own" }),
        h("div", {}, [chip(describeStatus(history.candidate), `Candidate ${statusText(history.candidate)}`),
          h("p", { text: `No baseline to compare with. ${history.noBaselineReason}` })]),
      ]),
      h("div", { className: "figures" }, [
        figure("Elapsed time", formatDuration(history.candidateDurationMs), "neutral", "•"),
      ]),
      renderFailures(history.candidate),
      renderStandsOut(investigateHistory(history)),
      historyWarnings(history.warnings ?? []),
      h("h3", { text: "Jobs in this run" }),
      h("p", { className: "note", text: "Unsuccessful jobs first, then the longest. Without a baseline, a long job is not necessarily unusual. Parallel job times are not summed." }),
      jobs.length ? h("ol", { className: "history-jobs" }, jobs.map((job) => h("li", { className: "history-job" }, [
        h("strong", { className: "history-job-name", text: job.name }),
        h("span", { className: "history-job-values", text: job.ambiguous
          ? "Ambiguous name — several jobs share it"
          : `${job.candidateConclusion ?? "Unknown"} · ${formatDuration(job.candidateDurationMs)}` }),
      ]))) : h("p", { text: "GitHub lists no jobs for this run." }),
      history.jobs.length > jobs.length ? h("p", { className: "note", text: `${history.jobs.length - jobs.length} more jobs omitted from this overview.` }) : null,
    ]));
  }

  function renderHistory() {
    const history = state.history;
    if (history.noBaselineReason) {
      renderRunAlone();
      return;
    }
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
        : `Candidate ${job.candidateConclusion ?? 'Unknown'} · Median ${formatDuration(job.baselineMedianMs)} · Candidate ${formatDuration(job.candidateDurationMs)} · ${formatSignedDuration(job.deltaMs)} · ${job.coverage}/${history.sampleCount} baseline runs` }),
    ]));
    const known = [...history.sampleRuns.map((run) => run.durationMs), history.candidateDurationMs]
      .filter((value) => typeof value === 'number' && Number.isFinite(value) && value >= 0);
    const max = Math.max(...known, 1);
    const point = (label, value, run = null, candidate = false) => h("li", { className: `history-point${candidate ? ' is-candidate' : ''}` }, [
      h("span", { className: "history-point-label", text: label }),
      h("span", { className: "history-point-track", attrs: { "aria-hidden": "true" } },
        value === null ? null : h("span", { className: "history-point-dot" })),
      h("strong", { text: formatDuration(value) }),
      run && onReplayBaseline ? h("button", {
        className: "secondary history-replay", type: "button", text: "Replay",
        attrs: { "aria-label": `Replay candidate against earlier run #${run.runId}` },
        on: { click: () => {
          if (state.destroyed || state.loading) return;
          onReplayBaseline({ runId: run.runId });
          results.querySelector(".replay-heading")?.focus();
        } },
      }) : null,
    ]);
    const points = history.sampleRuns.map((run, index) => point(`Earlier ${index + 1}`, run.durationMs, run));
    points.push(point('Candidate', history.candidateDurationMs, null, true));
    points.forEach((node, index) => {
      const value = index < history.sampleRuns.length ? history.sampleRuns[index].durationMs : history.candidateDurationMs;
      const dot = node.querySelector?.('.history-point-dot');
      if (dot) dot.style.left = `${(value / max) * 100}%`;
    });
    results.replaceChildren(
      h("section", { className: "section history-results", attrs: { "aria-labelledby": `${uid}-history` } }, [
        h("div", { className: "history-intro" }, [
          h("h2", { id: `${uid}-history`, attrs: { tabindex: "-1" }, text: "History baseline" }),
          h("div", {}, [chip(describeStatus(history.candidate), `Candidate ${statusText(history.candidate)}`),
            h("p", { text: `Candidate versus ${history.sampleCount} timed earlier success${history.sampleCount === 1 ? "" : "es"} on ${history.branch ?? "the same branch"}${history.branchNote ? ", not the candidate's own branch" : ""}. First attempts only.` })]),
        ]),
        h("div", { className: "figures" }, [
          figure("Earlier median", formatDuration(history.baselineMedianMs), partial || history.sampleCount < 3 ? "partial" : "neutral", partial ? "!" : "•", coverage),
          figure("Candidate", formatDuration(history.candidateDurationMs), "neutral", "•"),
          figure("Observed change", formatSignedDuration(history.deltaMs), delta.tone, delta.mark, stopped ? "Not a speedup" : history.differentJobs ? "Different jobs ran" : formatPercent(history.deltaPercent)),
        ]),
        renderDifferentJobs(history.differentJobs),
        renderFailures(history.candidate),
        renderStandsOut(investigateHistory(history)),
        h("p", { className: "history-spread", text: `Earlier elapsed range: ${formatDuration(history.baselineMinMs)}–${formatDuration(history.baselineMaxMs)}. ${history.sampleCount}/${history.discoveredCount} loaded runs have known elapsed time.${history.unavailableCount ? ` ${history.unavailableCount} more could not be loaded.` : ""}` }),
        h("section", { className: "history-chart", attrs: { "aria-label": "Individual elapsed run times" } }, [
          h("h3", { text: "Every measured run" }),
          h("p", { className: "note", text: "Each row is one run; dots share the same elapsed-time scale. Unknown times have no dot." }),
          onReplayBaseline ? h("p", { className: "note", text: "Choose Replay to see jobs and steps of that run beside the candidate. The runs are already loaded, so it makes no API request." }) : null,
          h("ol", { className: "history-points" }, points),
        ]),
        h("p", { className: "note", text: "The median helps show normal variation. An observed difference is not a diagnosis or proof of a regression. Parallel job times are not summed." }),
        historyWarnings(warnings),
        h("h3", { text: "Jobs with the largest measured changes" }),
        h("p", { className: "note", text: "Each job median uses only matching, uniquely named jobs with known durations. Coverage is shown per row." }),
        h("ol", { className: "history-jobs" }, jobCards),
        history.jobs.length > jobCards.length ? h("p", { className: "note", text: `${history.jobs.length - jobCards.length} more jobs omitted from this overview.` }) : null,
        h("h3", { text: "Earlier runs in this sample" }),
        h("ul", { className: "history-samples" }, sampleLinks),
      ]),
    );
  }

  function renderResults() {
    player.pause({ quiet: true });
    panels.clear();
    outcome.replaceChildren();
    results.classList.toggle("is-loading", state.loading);
    if (state.history) {
      renderHistory();
      return;
    }
    if (!state.comparison) {
      results.replaceChildren(
        h("div", { className: "empty" }, [
          h("h2", { text: "No comparison yet" }),
          h("p", {
            text: state.mode === "history"
              ? "Paste one public run URL to compare it with recent successes, try the offline example, or import two JSON snapshots."
              : "Paste two run URLs and compare them, try the built-in example, or import two JSON snapshots.",
          }),
        ]),
      );
      return;
    }

    state.replayTimeline = buildTimeline(state.comparison);
    const summary = summarizeChange(state.comparison.summary,
      stoppedEarly(state.comparison.summary?.deltaMs, state.comparison.baseline, state.comparison.candidate),
      Boolean(state.comparison.differentJobs));
    outcome.append(
      h("span", { className: "mark", attrs: { "aria-hidden": "true" }, text: summary.mark }),
      h("span", { text: ` ${summary.sentence}` }),
    );
    outcome.setAttribute("data-tone", summary.tone);
    // A failed candidate reads as an error, whatever its time did.
    if (describeStatus(state.comparison.candidate ?? {}).tone === "failure") outcome.setAttribute("data-run", "failure");
    else outcome.removeAttribute("data-run");

    const warnings = Array.isArray(state.comparison.warnings)
      ? state.comparison.warnings.filter((warning) => typeof warning === "string" && warning.trim())
      : [];
    const jobs = rowsOf(state.comparison.jobs);
    const warningBlock = warnings.length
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

    results.replaceChildren(...[
      state.fromHistory && onReturnToHistory ? h("button", {
        className: "secondary history-return", type: "button", text: "← Back to history",
        on: { click: () => {
          if (state.destroyed || state.loading) return;
          onReturnToHistory();
          results.querySelector(".history-intro h2")?.focus();
        } },
      }) : null,
      h("section", { className: "section summary", attrs: { "aria-labelledby": `${uid}-summary` } }, [
        h("h2", { id: `${uid}-summary`, text: "Wall-clock change" }),
        h("div", { className: "figures" }, [
          figure("Baseline", summary.baseline, "neutral", "•"),
          figure("Candidate", summary.candidate, "neutral", "•"),
          figure("Change", summary.change, summary.tone, summary.mark, summary.qualifier),
        ]),
        h("p", {
          className: "note",
          text: "These times are elapsed durations. Parallel jobs are not added together.",
        }),
      ]),
      renderDifferentJobs(state.comparison.differentJobs),
      renderFailures(state.comparison.candidate),
      renderStandsOut(investigatePair(state.comparison)),
      renderReplay(),
      warningBlock,
      h("section", { className: "section job-section", attrs: { "aria-labelledby": `${uid}-jobs` } }, [
        h("div", { className: "job-toolbar" }, [
          h("h2", { id: `${uid}-jobs`, className: "jobs-heading", text: "Jobs" }),
          h("div", { className: "sort-control" }, [
            h("label", { attrs: { for: `${uid}-sort` }, text: "Sort" }),
            h("select", { id: `${uid}-sort`, className: "sort-mode" }, [
              option("source", "Source order"),
              option("name", "Name"),
              option("delta", "Time change"),
              option("candidate", "Candidate duration"),
              option("baseline", "Baseline duration"),
              option("status", "Status changes"),
            ]),
            h("button", { className: "secondary sort-direction", type: "button", text: "Source order" }),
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
        h("p", { className: "no-jobs", text: "No jobs in this comparison.", hidden: jobs.length !== 0 }),
        h("ol", { className: "jobs" }),
      ]),
      h("section", { className: "section runs", attrs: { "aria-labelledby": `${uid}-runs` } }, [
        h("h2", { id: `${uid}-runs`, text: "Runs" }),
        h("div", { className: "run-pair" }, [
          renderRun("Baseline", state.comparison.baseline),
          renderRun("Candidate", state.comparison.candidate),
        ]),
      ]),
    ].filter(Boolean));
    renderJobs();
    updateReplay();
  }

  function figure(label, value, tone, mark, qualifier) {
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

  function option(value, text) {
    const node = h("option", { value, text });
    node.value = value;
    return node;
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

  listen(form, "submit", (event) => {
    event.preventDefault();
    if (state.destroyed || state.loading) return;
    if (event.submitter && event.submitter !== compareButton) return;
    if (state.mode === "previous" || state.mode === "history") {
      const check = validateCandidateUrl(candidateUrl.value);
      if (!check.ok) {
        setFormStatus(check.message, check.invalid);
        state.comparison = null;
        state.history = null;
        clearMarkdownFallback();
        state.expanded.clear();
        renderResults();
        syncActions();
        return;
      }
      setFormStatus("");
      const request = state.mode === "history"
        ? () => onCompareHistory?.({ candidateUrl: check.candidateUrl })
        : () => onComparePrevious?.({ candidateUrl: check.candidateUrl });
      state.lastRequest = request;
      request();
      return;
    }
    const check = validateUrls(baselineUrl.value, candidateUrl.value);
    if (!check.ok) {
      setFormStatus(check.message, check.invalid);
      state.comparison = null;
      state.history = null;
      clearMarkdownFallback();
      state.expanded.clear();
      renderResults();
      syncActions();
      return;
    }
    setFormStatus("");
    state.lastRequest = () => onCompare?.({ baselineUrl: check.baselineUrl, candidateUrl: check.candidateUrl });
    state.lastRequest();
  });

  listen(cancelButton, "click", () => {
    if (state.destroyed || !state.loading) return;
    onCancel?.();
  });

  listen(retryButton, "click", () => {
    if (state.destroyed || state.loading || !state.lastRequest) return;
    state.lastRequest();
  });

  listen(offlineButton, "click", () => {
    if (state.destroyed || state.loading) return;
    forgetRequest();
    if (state.mode === "history") onHistoryDemo?.();
    else onDemo?.();
  });

  listen(pairModeButton, "click", () => {
    if (state.destroyed || state.loading || state.mode === "pair") return;
    state.mode = "pair";
    state.comparison = null;
    state.history = null;
    clearMarkdownFallback();
    state.expanded.clear();
    setFormStatus("");
    renderResults();
    syncActions();
  });

  listen(previousModeButton, "click", () => {
    if (state.destroyed || state.loading || state.mode === "previous") return;
    state.mode = "previous";
    state.comparison = null;
    state.history = null;
    clearMarkdownFallback();
    state.expanded.clear();
    setFormStatus("");
    renderResults();
    syncActions();
  });

  listen(historyModeButton, "click", () => {
    if (state.destroyed || state.loading || state.mode === "history") return;
    state.mode = "history";
    state.comparison = null;
    state.history = null;
    clearMarkdownFallback();
    state.expanded.clear();
    setFormStatus("");
    renderResults();
    syncActions();
  });

  listen(demoButton, "click", () => {
    if (state.destroyed || state.loading) return;
    forgetRequest();
    setFormStatus("");
    state.pendingDemo = state.mode === "history" ? "history" : "slowdown";
    if (state.mode === "history") onHistoryDemo?.();
    else onDemo?.();
  });

  // Each offline example, from its button or a `?demo=` link. None makes an API request.
  const demos = {
    slowdown: { mode: "pair", run: () => onDemo?.(), focus: ".replay-heading" },
    failure: { mode: "pair", run: () => onFailureDemo?.(), focus: ".failures h2" },
    history: { mode: "history", run: () => onHistoryDemo?.(), focus: ".history-intro h2" },
  };
  function openDemo(name) {
    const demo = Object.hasOwn(demos, name) ? demos[name] : null;
    if (!demo || state.destroyed || state.loading) return;
    forgetRequest();
    state.mode = demo.mode;
    state.pendingDemo = name;
    syncActions();
    demo.run();
    if (typeof window !== "undefined") {
      window.setTimeout(() => results.querySelector(demo.focus)?.focus(), 0);
    }
  }
  listen(heroDemoButton, "click", () => openDemo("slowdown"));
  listen(heroFailureButton, "click", () => openDemo("failure"));
  listen(heroHistoryButton, "click", () => openDemo("history"));

  listen(importButton, "click", () => {
    if (state.destroyed || state.loading) return;
    forgetRequest();
    refreshFileNames();
    const baseline = selectedFile(baselineFile);
    const candidate = selectedFile(candidateFile);
    if (!baseline && !candidate) {
      setFormStatus("Choose a JSON file for the baseline and a JSON file for the candidate.");
      return;
    }
    if (!baseline) {
      setFormStatus("Choose a JSON file for the baseline.");
      return;
    }
    if (!candidate) {
      setFormStatus("Choose a JSON file for the candidate.");
      return;
    }
    setFormStatus("");
    onImport?.({ baselineFile: baseline, candidateFile: candidate });
  });

  listen(exportButton, "click", () => {
    if (state.destroyed || state.loading || !(state.comparison || state.history)) return;
    onExport?.();
  });

  for (const [button, format] of [[pngButton, "png"], [svgButton, "svg"]]) {
    listen(button, "click", () => {
      if (state.destroyed || state.loading || !(state.comparison || state.history)) return;
      onExportImage?.({ format, hideNames: hideNames.checked === true });
    });
  }

  listen(markdownButton, "click", async () => {
    if (state.destroyed || state.loading || !(state.comparison || state.history)) return;
    let markdown = "";
    try {
      markdown = onCopyMarkdown ? String(onCopyMarkdown() ?? "") : "";
    } catch (error) {
      clearMarkdownFallback();
      setFormStatus(error instanceof Error ? error.message : "Could not generate Markdown summary.");
      return;
    }
    if (!markdown) {
      clearMarkdownFallback();
      setFormStatus("Markdown summary is unavailable.");
      return;
    }
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(markdown);
        clearMarkdownFallback();
        setFormStatus("Markdown summary copied to clipboard.");
        return;
      }
    } catch {
      // Fall back to manual copy textarea below.
    }
    markdownFallbackText.value = markdown;
    markdownFallback.hidden = false;
    setFormStatus("Clipboard unavailable. Copy the Markdown summary below manually.");
  });

  listen(shareButton, "click", async () => {
    if (state.destroyed || state.loading || typeof window === "undefined") return;
    const shownHistory = state.history && matchesRun(candidateUrl.value, state.history.candidate);
    const shownPair = state.comparison &&
      matchesRun(baselineUrl.value, state.comparison.baseline) &&
      matchesRun(candidateUrl.value, state.comparison.candidate);
    const shareUrl = demoShareLink() ?? (state.mode === 'history'
      ? buildHistoryShareUrl(window.location.href, shownHistory ? state.history.candidate.url : candidateUrl.value)
      : buildShareUrl(window.location.href,
        shownPair ? state.comparison.baseline.url : baselineUrl.value,
        shownPair ? state.comparison.candidate.url : candidateUrl.value));
    if (!shareUrl) {
      setFormStatus(state.mode === 'history'
        ? "Enter a valid public GitHub Actions run URL to share."
        : "Enter two valid public GitHub Actions run URLs to share.");
      return;
    }
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(shareUrl);
        setFormStatus("Share link copied to clipboard.");
      } else {
        setFormStatus(`Share link ready: ${shareUrl}`);
      }
    } catch {
      setFormStatus(`Could not access clipboard. Share link: ${shareUrl}`);
    }
  });

  listen(baselineUrl, "input", syncActions);
  listen(candidateUrl, "input", syncActions);

  if (typeof window !== "undefined" && window.location?.search) {
    const shared = parseShareParams(window.location.search);
    if (shared.baselineUrl) baselineUrl.value = shared.baselineUrl;
    if (shared.candidateUrl) candidateUrl.value = shared.candidateUrl;
    if (shared.mode === 'pair' && shared.baselineUrl && shared.candidateUrl) state.mode = 'pair';
    if (shared.hadInvalid) {
      setFormStatus("Ignored invalid or unsupported share link parameters.");
    }
    // After mounting, so the host can receive the result.
    if (shared.demo) queueMicrotask(() => openDemo(shared.demo));
  }

  listen(baselineFile, "change", refreshFileNames);
  listen(candidateFile, "change", refreshFileNames);

  listen(results, "change", (event) => {
    const select = eventElement(event);
    if (select?.classList.contains("replay-speed")) {
      const value = Number(select.value);
      state.playSpeed = SPEEDS.includes(value) ? value : 1;
      player.setSpeed(state.playSpeed);
      return;
    }
    if (select?.classList.contains("replay-zoom")) {
      setReplayZoom(Number(select.value));
      return;
    }
    if (!select || !select.classList.contains("sort-mode")) return;
    const next = select.value || "source";
    if (next !== state.sortMode) {
      state.sortMode = next;
      state.sortDir = defaultDirection(next);
    }
    syncSortControls();
    renderJobs();
  });

  listen(results, "input", (event) => {
    const input = eventElement(event);
    if (!input?.classList.contains("replay-slider") || !state.replayTimeline?.available) return;
    player.pause();
    state.replayElapsedMs = Math.min(state.replayTimeline.maxMs, Number(input.value) * 100);
    updateReplay();
  });

  listen(results, "click", (event) => {
    const origin = eventElement(event);
    if (!origin) return;
    if (origin.closest("button.replay-play") && state.replayTimeline?.available && !state.replayTimeline.staticFrame) {
      if (player.playing) player.pause();
      else {
        player.play(state.replayElapsedMs, state.replayTimeline.maxMs, state.playSpeed, replayWindow().spanMs);
        syncPlayback();
      }
      return;
    }
    if (origin.closest("button.replay-jump") && state.replayTimeline?.baselineFinishMs != null) {
      player.pause();
      state.replayElapsedMs = state.replayTimeline.baselineFinishMs;
      updateReplay();
      return;
    }
    const toggle = origin.closest("button.job-toggle");
    if (toggle && !toggle.disabled) {
      toggleJob(toggle);
      return;
    }
    const direction = origin.closest("button.sort-direction");
    if (direction && !direction.disabled && state.sortMode !== "source") {
      state.sortDir = state.sortDir === "desc" ? "asc" : "desc";
      syncSortControls();
      renderJobs();
    }
  });

  listen(results, "keydown", (event) => {
    const list = results.querySelector(".jobs");
    const origin = eventElement(event);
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
  });

  renderResults();
  syncActions();

  return {
    setLoading(isLoading) {
      if (state.destroyed) return;
      state.loading = isLoading === true;
      state.progress = "";
      if (state.loading) {
        state.notice = "";
        clearMarkdownFallback();
      }
      syncActions();
    },
    /** A plain description of the current loading stage; never a made-up percentage. */
    setProgress(message) {
      if (state.destroyed || !state.loading) return;
      state.progress = typeof message === "string" ? message : "";
      syncActions();
    },
    /** A short note shown after loading stops, such as a cancellation. */
    setNotice(message) {
      if (state.destroyed) return;
      state.notice = typeof message === "string" ? message : "";
      syncActions();
    },
    setError(message) {
      if (state.destroyed) return;
      clearMarkdownFallback();
      showError(message);
    },
    setResult(comparison, { fromHistory = false } = {}) {
      if (state.destroyed) return;
      state.comparison = comparison && typeof comparison === "object" ? comparison : null;
      state.history = null;
      state.fromHistory = state.comparison !== null && fromHistory === true;
      state.demo = state.comparison && isSyntheticDemoUrl(state.comparison.candidate?.url) ? state.pendingDemo : null;
      if (state.comparison) state.mode = 'pair';
      state.replayTimeline = state.comparison ? buildTimeline(state.comparison) : null;
      state.replayElapsedMs = state.replayTimeline?.available
        ? state.replayTimeline.baselineFinishMs ?? state.replayTimeline.maxMs / 2
        : 0;
      // A new comparison has its own scale: show all of it first.
      state.replayZoom = 1;
      state.replayWindowStartMs = 0;
      clearMarkdownFallback();
      state.expanded.clear();
      renderResults();
      syncActions();
    },
    setHistoryResult(history) {
      if (state.destroyed) return;
      state.history = history && typeof history === "object" ? history : null;
      state.demo = state.history && isSyntheticDemoUrl(state.history.candidate?.url) ? state.pendingDemo : null;
      state.comparison = null;
      state.fromHistory = false;
      state.replayTimeline = null;
      if (state.history) state.mode = "history";
      clearMarkdownFallback();
      state.expanded.clear();
      renderResults();
      syncActions();
    },
    setResolvedUrls({ baselineUrl: nextBaseline, candidateUrl: nextCandidate } = {}) {
      if (state.destroyed) return;
      if (typeof nextBaseline === "string") baselineUrl.value = nextBaseline;
      if (typeof nextCandidate === "string") candidateUrl.value = nextCandidate;
      state.mode = "pair";
      syncActions();
    },
    destroy() {
      if (state.destroyed) return;
      state.destroyed = true;
      player.pause({ quiet: true });
      controller.abort();
      panels.clear();
      root.replaceChildren();
      root.classList.remove("shell");
      root.removeAttribute("aria-busy");
    },
  };
}
