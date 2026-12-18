/**
 * Comparison interface. The host owns network, parsing, and export;
 * this module renders the form and the pair result, forwards user actions through
 * callbacks, and hands the history, jobs, and replay views to their own modules.
 */

import { summarizeChange } from "./format.js";
import { describeStatus } from "./status.js";
import { buildDemoShareUrl, buildHistoryShareUrl, buildShareUrl, parseShareParams } from "./share.js";
import { isSyntheticDemoUrl } from "../samples/synthetic.js";
import { stoppedEarly } from "../core/outcome.js";
import { investigatePair } from "../core/investigation.js";
import { h } from "./dom.js";
import { matchesRun, validateCandidateUrl, validateUrls } from "./form-check.js";
import { figure, renderBudget, renderDifferentJobs, renderFailures, renderRun, renderStandsOut, renderWarnings } from "./sections.js";
import { renderHistory } from "./history-view.js";
import { createJobsView } from "./jobs-view.js";
import { createReplayView } from "./replay-view.js";

let nextMountId = 1;

function eventElement(event) {
  const target = event.target;
  if (!target) return null;
  if (target.nodeType === 1) return target;
  return target.parentElement ?? target.parentNode ?? null;
}

function selectedFile(input) {
  const list = input?.files;
  if (!list || list.length < 1) return null;
  return list[0] ?? null;
}

function fileCaption(file) {
  return file && typeof file.name === "string" && file.name ? file.name : "No file selected";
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
    mode: "history",
    // The run URLs a share link filled in, until they are compared or changed.
    sharedFill: null,
    // The offline example on screen, and the one just asked for, so it can be shared as a `?demo=` link.
    demo: null,
    pendingDemo: null,
  };
  const jobs = createJobsView(uid);
  const replay = createReplayView(uid, {
    reducedMotion: () => typeof globalThis.matchMedia === "function" && globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches,
  });


  root.classList.add("shell");
  root.replaceChildren();

  const urlDescription = `${uid}-mode-hint ${uid}-shared-note ${uid}-url-help ${uid}-form-status`;
  // Shown while the fields hold what a share link filled in: nothing has been requested yet.
  const sharedNote = h("p", { id: `${uid}-shared-note`, className: "hint shared-note", hidden: true });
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
    attrs: { "aria-describedby": `${uid}-share-hint` },
  });
  // Why the button is unavailable, or what its link holds.
  const shareHint = h("p", { id: `${uid}-share-hint`, className: "hint share-hint" });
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
      sharedNote,
      urlHelpBox,
      h("div", { className: "actions" }, [compareButton, demoButton, shareButton, markdownButton, exportButton]),
      shareHint,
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
      // Read as its visible text: an aria-label on a plain div is ignored by screen readers.
      h("div", { className: "mast-preview" }, [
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

    /** A message about the form. `tone` "ok" is for things that worked, such as a copy; anything else reads as a problem. */
    function setFormStatus(message, invalid = [], tone = "error") {
    formStatus.textContent = message ?? "";
    formStatus.setAttribute("data-tone", tone === "ok" ? "ok" : "error");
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

  /** What the share button would copy, or why it cannot. */
  function shareHintText({ isHistory, isPrevious, matchesShown, canShare }) {
    if (demoShareLink()) return "The link opens this offline example, which makes no API request.";
    if (isPrevious) return "A share link is ready once the result shows. It names both runs.";
    if (!matchesShown) {
      return isHistory
        ? "The run URL in the form differs from the result on screen. Analyze it before sharing."
        : "The run URLs in the form differ from the result on screen. Compare them before sharing.";
    }
    if (!canShare) return isHistory ? "Enter a run URL to make a share link." : "Enter both run URLs to make a share link.";
    return `The link holds only the run ${isHistory ? "URL" : "URLs"}. Opening it fills in this form and requests nothing until ${isHistory ? "Analyze run" : "Compare runs"} is chosen.`;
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
    compareButton.textContent = isHistory ? "Analyze run" : isPrevious ? "Find & compare" : "Compare runs";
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
    if (!busy) shareHint.textContent = shareHintText({ isHistory, isPrevious, matchesShown, canShare });
    const filled = state.sharedFill;
    const showShared = Boolean(filled) && !busy && !state.comparison && !state.history && state.mode === filled.mode &&
      candidateUrl.value === filled.candidateUrl && (filled.mode === "history" || baselineUrl.value === filled.baselineUrl);
    sharedNote.hidden = !showShared;
    sharedNote.textContent = showShared
      ? `Filled in from a shared link. Nothing is requested from GitHub until you choose ${compareButton.textContent}.`
      : "";
    // Actions on a result appear with the result: before it they were five disabled controls to read past.
    const shown = Boolean(state.comparison || state.history);
    markdownButton.hidden = !shown;
    exportButton.hidden = !shown;
    imageActions.hidden = !shown;
    exportHint.hidden = !shown;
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

  /**
   * Keyboard and screen-reader users lose their place when the focused control is disabled,
   * hidden, or replaced, as Analyze is while loading. Only then is focus moved: to Cancel
   * while loading, else to Retry after an error, else to the heading of the new result,
   * else back to the form's main button. Focus the reader moved elsewhere is left alone.
   */
  function keepFocus() {
    if (typeof document === "undefined") return;
    const active = document.activeElement;
    const lost = !active || active === document.body || active === document.documentElement ||
      active.isConnected === false || active.disabled === true || active.hidden === true || Boolean(active.closest?.("[hidden]"));
    if (!lost) return;
    const visible = (node) => node && !node.hidden && !node.disabled && !node.closest?.("[hidden]");
    const target = state.loading ? cancelButton
      : state.error ? (state.errorKind === "rate-limit" ? offlineButton : retryButton)
        : state.history ? results.querySelector(".history-intro")?.querySelector("h2")
          : state.comparison ? results.querySelector(".summary")?.querySelector("h2")
            : compareButton;
    if (visible(target)) target.focus();
  }

  function showError(message, { kind = null } = {}) {
    const body = errorBody;
    // Retrying soon after a rate limit fails the same way, so the offline example is the way on.
    const limited = kind === "rate-limit" && typeof message === "string" && message.trim() !== "";
    state.errorKind = limited ? kind : null;
    offlineButton.className = limited ? "primary" : "secondary";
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

  /** Replay of an earlier run from the history, which then moves focus to the replay. */
  const replayEarlierRun = onReplayBaseline ? (runId) => {
    if (state.destroyed || state.loading) return;
    onReplayBaseline({ runId });
    results.querySelector(".replay-heading")?.focus();
  } : null;

  function renderResults() {
    replay.pause({ quiet: true });
    jobs.clear();
    outcome.replaceChildren();
    results.classList.toggle("is-loading", state.loading);
    if (state.history) {
      results.replaceChildren(renderHistory(state.history, { uid, onReplay: replayEarlierRun }));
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

    const summary = summarizeChange(state.comparison.summary,
      stoppedEarly(state.comparison.summary?.deltaMs, state.comparison.baseline, state.comparison.candidate),
      Boolean(state.comparison.differentJobs), state.comparison);
    outcome.append(
      h("span", { className: "mark", attrs: { "aria-hidden": "true" }, text: summary.mark }),
      h("span", { text: ` ${summary.sentence}` }),
    );
    outcome.setAttribute("data-tone", summary.tone);
    // A failed candidate reads as an error, whatever its time did.
    if (describeStatus(state.comparison.candidate ?? {}).tone === "failure") outcome.setAttribute("data-run", "failure");
    else outcome.removeAttribute("data-run");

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
        h("h2", { id: `${uid}-summary`, attrs: { tabindex: "-1" }, text: "Wall-clock change" }),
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
      renderDifferentJobs(state.comparison.differentJobs, uid),
      renderFailures(state.comparison.candidate, uid),
      renderStandsOut(investigatePair(state.comparison), uid),
      renderBudget(state.comparison.budget, uid),
      replay.section(),
      renderWarnings(state.comparison, uid),
      jobs.section(state.comparison),
      h("section", { className: "section runs", attrs: { "aria-labelledby": `${uid}-runs` } }, [
        h("h2", { id: `${uid}-runs`, text: "Runs" }),
        h("div", { className: "run-pair" }, [
          renderRun("Baseline", state.comparison.baseline),
          renderRun("Candidate", state.comparison.candidate),
        ]),
      ]),
    ].filter(Boolean));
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
        jobs.reset();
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
      jobs.reset();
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
    jobs.reset();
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
    jobs.reset();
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
    jobs.reset();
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
        setFormStatus("Markdown summary copied to clipboard.", [], "ok");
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
        setFormStatus("Share link copied to clipboard.", [], "ok");
      } else {
        setFormStatus(`Share link ready: ${shareUrl}`, [], "ok");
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
    if (shared.candidateUrl && (state.mode === 'history' || shared.baselineUrl)) {
      state.sharedFill = { mode: state.mode, baselineUrl: baselineUrl.value, candidateUrl: candidateUrl.value };
    }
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
    if (!replay.onChange(select)) jobs.onChange(select);
  });

  listen(results, "input", (event) => replay.onInput(eventElement(event)));

  listen(results, "click", (event) => {
    const origin = eventElement(event);
    if (!origin) return;
    if (!replay.onClick(origin)) jobs.onClick(origin);
  });

  listen(results, "keydown", (event) => jobs.onKeydown(event, eventElement(event)));

  renderResults();
  syncActions();

  return {
    setLoading(isLoading) {
      if (state.destroyed) return;
      state.loading = isLoading === true;
      state.progress = "";
      if (state.loading) {
        state.notice = "";
        state.sharedFill = null;
        clearMarkdownFallback();
      }
      syncActions();
      keepFocus();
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
    setError(message, options) {
      if (state.destroyed) return;
      clearMarkdownFallback();
      showError(message, options);
    },
    setResult(comparison, { fromHistory = false } = {}) {
      if (state.destroyed) return;
      state.comparison = comparison && typeof comparison === "object" ? comparison : null;
      state.history = null;
      state.fromHistory = state.comparison !== null && fromHistory === true;
      state.demo = state.comparison && isSyntheticDemoUrl(state.comparison.candidate?.url) ? state.pendingDemo : null;
      if (state.comparison) state.mode = 'pair';
      replay.load(state.comparison);
      clearMarkdownFallback();
      jobs.reset();
      renderResults();
      syncActions();
    },
    setHistoryResult(history) {
      if (state.destroyed) return;
      state.history = history && typeof history === "object" ? history : null;
      state.demo = state.history && isSyntheticDemoUrl(state.history.candidate?.url) ? state.pendingDemo : null;
      state.comparison = null;
      state.fromHistory = false;
      replay.load(null);
      if (state.history) state.mode = "history";
      clearMarkdownFallback();
      jobs.reset();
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
      replay.pause({ quiet: true });
      controller.abort();
      jobs.clear();
      root.replaceChildren();
      root.classList.remove("shell");
      root.removeAttribute("aria-busy");
    },
  };
}
