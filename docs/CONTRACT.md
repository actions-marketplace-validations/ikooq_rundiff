# Frozen v1 module contract

All source files are native JavaScript ES modules. Times are ISO-8601 UTC strings; durations and deltas use milliseconds. Browser globals must not be accessed at core module import time.

## Normalized input

```js
// RunSnapshot (JSON serializable)
{
  schemaVersion: 1,
  repository: "owner/repo",
  workflowName: "CI",
  runId: 123,
  attempt: 1,
  url: "https://github.com/owner/repo/actions/runs/123",
  status: "completed",
  conclusion: "success", // string or null
  startedAt: "2026-01-01T00:00:00Z", // ISO string or null
  completedAt: "2026-01-01T00:01:00Z", // ISO string or null
  jobs: [{
    id: 1001,
    name: "test (ubuntu, 22)",
    status: "completed",
    conclusion: "success", // string or null
    startedAt: "2026-01-01T00:00:00Z", // ISO string or null
    completedAt: "2026-01-01T00:01:00Z", // ISO string or null
    steps: [{
      number: 1,
      name: "Install dependencies",
      status: "completed",
      conclusion: "success", // string or null
      startedAt: "2026-01-01T00:00:00Z", // ISO string or null
      completedAt: "2026-01-01T00:00:20Z" // ISO string or null
    }]
  }]
}
```

## Core API: src/core/compare.js

Export `compareRuns(baseline, candidate)`. It returns:

```js
{
  baseline, candidate, // original snapshots, not mutated
  warnings: [], // human-readable strings
  summary: {
    baselineDurationMs: null, // finite non-negative number or null
    candidateDurationMs: null,
    deltaMs: null, // candidate - baseline, signed number or null
    deltaPercent: null // (candidate - baseline) / baseline * 100; null if baseline = 0
  },
  jobs: [{
    key: "job:test (ubuntu, 22):1", // stable unique string
    name: "test (ubuntu, 22)",
    change: "matched", // matched | added | removed | ambiguous
    baseline: null, // source job or null
    candidate: null, // source job or null
    baselineDurationMs: null,
    candidateDurationMs: null,
    deltaMs: null,
    deltaPercent: null,
    statusChanged: false, // compare both status and conclusion when matched
    steps: [] // same row shape, source step instead of job, no nested steps property
  }]
}
```

Rules:

- Match jobs by exact full name (including matrix suffix), never by GitHub numeric IDs.
- Match steps within matched jobs by exact name when unique, even when step numbers move.
- Duplicate names are ambiguous: emit separate one-sided rows with change=ambiguous, null delta, and a warning. Never pair by index or guess a rename. For duplicates on either side, do not match any item of that name across sides.
- Unique unmatched names are added/removed. Steps of an added/removed job have the same change.
- Deterministic order: baseline input order, then candidate-only input order.
- Durations require completed status, a non-skipped conclusion, valid timestamps, and end >= start; otherwise null. A valid zero duration stays zero.
- Summary is elapsed run wall time, not the sum of parallel jobs. Do not substitute job sums for missing run timestamps.
- Missing duration on either side means null delta and percentage; added/removed rows have null delta and false statusChanged.
- Warnings cover incomplete runs, incompatible repository/workflow, unknown durations, and ambiguous matches. Do not infer cache failures or other root causes.
- Validate structural input and schema version; throw a descriptive Error for malformed structures. Missing timestamps and unknown string statuses are valid and produce unknown duration. Never mutate inputs.

## UI API: src/ui/app.js

Export `mountApp(root, { onCompare, onDemo, onImport, onExport })` returning:

```js
{
  setLoading(isLoading),
  setError(message), // string or null
  setResult(comparison), // core output or null
  destroy()
}
```

Callbacks:

- `onCompare({ baselineUrl, candidateUrl })`
- `onDemo()`
- `onImport({ baselineFile, candidateFile })` with two File objects
- `onExport()`

The integration agent handles asynchronous actions, errors, data retrieval, JSON parsing, export, and calls setters. UI owns the forms, labels, loading state, warnings, summary, sortable comparison rows, job/step expansion, empty/error states, accessible theme, and responsive layout. Keep source row order unless the user explicitly chooses a UI sort. Render null durations as unknown. A standalone export renderer may be added by integration later; do not implement export inside the UI lane.

## v0.3 optional UI extension

The original comparison and RunSnapshot contracts above remain unchanged. The UI additionally accepts `onComparePrevious({ candidateUrl })` for a single public run URL. After discovery and loading, integration calls `setResolvedUrls({ baselineUrl, candidateUrl })` before `setResult(comparison)`. This fills the existing pair form so the resolved URLs are visible and shareable. Discovery is limited to the same workflow, source repository, and branch. It uses at most 24 workflow-run listing requests, splits saturated date ranges, and reports an incomplete search rather than silently claiming an unverified result is nearest.

## v0.4 optional Markdown extension

The UI additionally accepts a synchronous `onCopyMarkdown()` callback. Integration returns the current comparison's bounded Markdown summary. UI invokes it only while a result is present, then copies the returned string or exposes the same string in a readonly text field when clipboard access fails. UI never interprets the returned Markdown as HTML. The RunSnapshot and comparison contracts above remain unchanged.

## v0.6 history extension

The UI additionally accepts `onCompareHistory({ candidateUrl })` and `onHistoryDemo()`. Integration discovers up to five earlier completed, successful first attempts of the candidate's workflow and branch, loads their RunSnapshots, and passes `analyzeHistory(candidate, baselines, { branch, excludedReruns })` to `setHistoryResult(history)`. History and two-run results are mutually exclusive in the UI. The existing RunSnapshot and `compareRuns` contracts remain unchanged.

The history result contains `sampleRuns` with pinned URLs, `discoveredCount`, `sampleCount` with known elapsed timing, baseline median/min/max elapsed milliseconds, candidate duration and signed delta, at most one job summary per unique candidate job name, and warnings. A job summary records its timed-baseline `coverage`; duplicate candidate names remain ambiguous. Missing durations are `null`, and a zero baseline produces no percentage. Only first-attempt successful baselines enter the sample; a candidate rerun is warned as potentially partial. History compares observed durations and makes no causal or statistical-significance claim.

## v0.9 history replay extension

The UI additionally accepts `onReplayBaseline({ runId })` and `onReturnToHistory()`. Each baseline row in a history result offers **Replay**; integration compares that in-memory baseline with the candidate and calls `setResult(comparison, { fromHistory: true })`, which adds a **Back to history** control. Neither callback makes a network request. Any new comparison discards the retained snapshots. `setResult(comparison)` without options behaves as before.

`loadHistory` and `loadPrevious` in `src/github/load.js` combine discovery and loading. They reuse run metadata from discovery, so each snapshot costs only its job pages. `excludedReruns` counts successful reruns newer than the oldest selected baseline, or all observed ones when the sample is not full. History discovery rejects an unfinished candidate before listing runs.

## v0.10 default-branch fallback

When the candidate's own branch has no usable earlier success, discovery searches the base repository's default branch within the same 24-listing limit. `loadHistory` and `loadPrevious` then return a `branchNote` string; otherwise it is `null`. `analyzeHistory` accepts `branchNote`, returns it, and places it first in `warnings`. Integration adds the same note first to the warnings of a pair found or opened this way. `branch` in a history result is the baseline branch. Baselines from two branches are never combined.

When the shorter run of a comparison has an unsuccessful conclusion, `compareRuns` and `analyzeHistory` add a warning that the difference is not a speedup or slowdown. Signed deltas and percentages are unchanged; presentation must not label such a difference faster or slower.

## v0.12 runs without a baseline

When the candidate was read but has no usable baseline, `loadHistory` returns it with empty `baselines` and a `noBaselineReason` string; otherwise the reason is `null`. `analyzeHistory` accepts an empty sample only with that reason and returns it. Baseline values and deltas are then `null`, and jobs are ordered by outcome and duration. The UI and exports present such a result as a single run, without comparison figures. Network, quota, and malformed-response errors, and unfinished candidates, still reject. `loadPrevious` still rejects without a baseline.

## v0.13 different jobs

`compareRuns` and `analyzeHistory` return `differentJobs`: `null`, or `{ onlyIn, jobs: [{ name, count }], affected, compared }`. It is set when jobs that ran only in the longer run finished after the shorter run's whole elapsed time, in at least half of the timed baselines. `onlyIn` is `"baseline"` or `"candidate"`. A skipped job did not run. The result also adds a warning, and presentation must not label such a run-level difference faster or slower. Signed deltas and percentages are unchanged. It is `null` when the shorter run did not succeed, which has its own warning.

## v0.14 run links

`parseRunUrl` accepts the summary, attempt, job, workflow-file, and usage pages of one run, and returns `jobId` (`null` unless the link names a job). `fetchRunMetadata` reads the attempt a link refers to: an explicit attempt, else the attempt of the linked job, else the latest. If a run has several attempts and the job cannot be found, it rejects instead of choosing one. Share links keep `/job/ID` until a result pins the attempt. Run links built by RunDiff always pin an attempt.

## v0.14.1 transient failures

A network failure, a timeout, HTTP 502, 503, or 504, and an unreadable JSON body are transient. `getGithubJson` repeats such a request once. `fetchRun` instead repeats a jobs page at the next smaller size (100, 50, 25) and keeps the jobs already read. `createJobPaging` returns the size shared by the runs of one analysis; it only goes down. Quota, access, not-found, other HTTP errors, and cancellation are never repeated. Only the last jobs page may be shorter than the requested size.

## v0.15 run cache

`createRunCache({ maxRuns = 30 })` returns an in-memory cache for one page. `fetchRun`, `fetchRunMetadata`, `loadHistory`, `loadPrevious`, and the history search accept it as `cache`; without it nothing is cached. It holds only what GitHub cannot change any more: the metadata of a numbered attempt and a job once they are completed, and the snapshot of a completed attempt whose jobs all completed. A run's latest attempt, listings, repository metadata, and failures are never cached. Snapshots are stored and returned as copies, and the oldest entries are dropped first.

Since v0.22.4, `createRunCache({ maxRuns = 30, maxItems = MAX_CACHED_ITEMS })`, and `set(key, value, size = 0)` takes the jobs and steps a snapshot holds; metadata counts none. The least recently used entries are dropped while there are more than `maxRuns * 3` entries or more than `maxItems` jobs and steps; a value larger than `maxItems` is not kept. `MAX_CACHED_ITEMS` is `7 * MAX_ITEMS` (140,000), exported from `src/github/client.js`.

## v0.15.1 export durations

Markdown summaries and HTML reports format durations with `formatDuration` and `formatSignedDuration` from `src/ui/format.js`, like the page. A missing, non-finite, or negative duration is `Unknown`; zero is `0 ms`. An unknown change in the HTML report is `—`.

## v0.16 reliable history and run context

- A snapshot may carry `context: { workflowId, branch, event, headRepository }`, each `null` when unknown. `normalizeRun` fills it from GitHub's `workflow_id`, `head_branch`, `event`, and `head_repository.full_name`, dropping values that do not fit. `validateSnapshot` accepts snapshots without it (`context: null`) and rejects a malformed one. `schemaVersion` stays 1.
- `contextWarnings(baseline, candidate)` in `src/core/compare.js` returns warnings for a different workflow file, source repository, branch, or trigger, and nothing when either side lacks context. `compareRuns` adds them. `withSearchNote(comparison, note)` puts a search note first and drops the generic branch warning it explains.
- `loadHistory` and `loadPrevious` accept `onProgress({ stage, done?, total? })`; stages are `discovery`, `candidate`, `history` (with counts), and `pair`. `loadHistory` resolves with `unavailable: [{ runId, reason }]` and `rateLimit` (a message or `null`) instead of rejecting when an earlier run fails. After a rate-limit answer it requests no further earlier run. Cancellation, discovery errors, and candidate errors still reject. With no earlier run loaded, it resolves with `baselines: []` and a `noBaselineReason`.
- `analyzeHistory` accepts `unavailable` and `rateLimit` options. Its first warning names the runs that were not loaded, and its result has `unavailableCount`.
- Client errors carry `kind: 'rate-limit'` for a quota answer, and `status` for other HTTP errors.
- `mountApp` accepts `onCancel`. Its handle adds `setProgress(message)` (ignored when not loading) and `setNotice(message)` (shown after loading stops).

## v0.17 investigation summary

- `src/core/investigation.js` is pure and deterministic. `rankChanges(comparison)` and `rankHistoryChanges(history)` return `{ items, changed, unknown }`; items carry `name`, `baselineMs`, `candidateMs`, `deltaMs`, `deltaPercent` (or `null`), `outcome`, and, for a pair, `largestStep`; for a history, `coverage` and `sampleCount`. Only matched, uniquely named items with both durations known and a non-zero change are ranked: absolute change, then relative change, then name.
- `describeSpread(values, candidateMs)` returns count, median, min, max, range, median absolute deviation, `position` (`above`, `below`, `within`, or `null`), and `smallSample` (fewer than 3). `countOutcomes(run)` counts jobs as success, failure (including `startup_failure`), cancelled, timed_out, skipped, in_progress (any job not completed), and other. `describeParallelism(run)` returns the most jobs at once, the start of the first job, and gaps of at least one second with no job running; jobs that finished before the attempt started are left out, and job times are never summed. `describePresence(comparison)` lists jobs in one run only.
- `investigatePair(comparison)` and `investigateHistory(history)` combine them. `src/ui/summary.js` turns either into `{ label, text }` facts for the page, the Markdown summary, and the HTML report.
- `loadHistory` loads the candidate's jobs before it searches for earlier runs; with no jobs it resolves at once with `baselines: []` and a `noBaselineReason`. `findHistoricalSuccessfulRuns` accepts `candidateRun`, metadata already read, and `checkCandidateRun` is exported. Progress stages run `candidate`, `discovery`, `history`.

## v0.18 redesign

- `src/theme-init.js` is a plain script loaded in `<head>`. It reads `localStorage['rundiff-theme']`, accepts only `dark` or `light`, and sets `<html data-theme>` before the page is drawn, following `prefers-color-scheme` otherwise. `src/ui/theme.js` exports `normalizeTheme`, `resolveTheme`, and `mountThemeSwitch(container, { storage, media, root, meta })`; `main.js` mounts it in `.nav-tools`. Nothing else is stored.
- `src/ui/dom.js` exports `h` and `chip`, used by the views. `src/ui/player.js` exports `PLAY_SECONDS` (20), `SPEEDS` ([1, 2, 4]), `REDUCED_STEP_MS`, `advance(elapsedMs, maxMs, wallMs, speed)`, and `createPlayer({ onTick, onStop, reducedMotion, clock, frame, cancelFrame, timer, cancelTimer })`.
- `mountApp` accepts `onFailureDemo`; `src/samples/demo.js` exports `createFailureDemo()`. Timeline rows carry `baselineSkipped` and `candidateSkipped`.
- Colors are CSS custom properties defined for `:root` and `:root[data-theme=dark]`; `test/ui/contrast.test.js` reads both blocks.

## v0.19 sharing

- `src/ui/share.js` exports `DEMO_NAMES` (`slowdown`, `failure`, `history`) and `buildDemoShareUrl(baseHref, demo)`. `parseShareParams` also returns `demo`: a known name given once and alone, otherwise `null`; a `demo` next to run parameters, repeated, or unknown sets `hadInvalid`. `mountApp` opens that example after mounting, through the same path as its button, and copies `?demo=<name>` as the share link while that example is shown and no run URL is typed.
- `src/io/markdown.js` exports `plainText(value, limit)` and a narrower `safeText`: it escapes HTML, code, emphasis, strikethrough, link brackets, table pipes, underscores at word edges, `://` and `www.`, and a heading, list, or quote marker at the start; it puts a zero-width space after `@` and every `[`, before digits after `#`, `GH-`, and `/issues/`, `/pull/`, `/pulls/`, or `/discussions/`. `plainText` also replaces half of a surrogate pair and drops U+FFFE and U+FFFF. Summaries open with a table of runs, outcomes, and elapsed time.
- `src/io/image.js` exports `renderComparisonImage(comparison, { hideNames })`, `renderHistoryImage(history, { hideNames })`, `axisTicks(maxMs)`, `imageSize(svg)`, and the browser-only `svgToPngBlob(svg, { scale })`. Output is SVG 1200 units wide using only `svg`, `title`, `desc`, `rect`, `text`, and `line`. `mountApp` accepts `onExportImage({ format: 'png' | 'svg', hideNames })`.

## v0.20 GitHub Action (preview)

- `action.yml` at the repository root runs `action/main.js` with the runner's `node24`. No build step and no dependencies: `action/run.js` imports `src/github/load.js`, `src/core`, `src/io/markdown.js`, and `src/ui/share.js` directly.
- `readInputs(env, event)` reads `run-id`, `run-attempt`, `compare-with` (`history` or `previous`), and `token` from `INPUT_*`. An empty `run-id` takes the run and attempt from `event.workflow_run`; an explicit one never takes the event's attempt. It refuses another host than github.com, an invalid `GITHUB_REPOSITORY`, the action's own run, and an empty token or one that a header cannot hold. Runs are always in `GITHUB_REPOSITORY`.
- Both modes need a completed run. `previous` without an earlier success falls back to the history summary of the run alone.
- `safeText` shortens a field until its escaped form fits in twice its limit, and breaks `:name:` emoji codes with a zero-width space.
- `authorizedFetch(token)` adds the token only to requests for `https://api.github.com` and refuses every other origin.
- `runAction` appends the Markdown summary to `GITHUB_STEP_SUMMARY` and `result`, `candidate-ms`, `baseline-ms`, `change-ms` to `GITHUB_OUTPUT`. Unknown numbers are empty. The log gets only the token mask, one line of numbers, or one `::error` line escaped like `@actions/core`; imported text never reaches it.
- A link to the web app is added only when the event says the repository is public (`private: false` and visibility `public`).
- Exit code 1 only for setup or API errors. A slower or failed analyzed run is not an error.

## v0.20.1 different-jobs wording

- `differentJobsWarning` names only jobs still running when the other side had ended, and says so: `Only in the candidate and still running after the baseline|the earlier runs ended: …` or `Only in the baseline|earlier runs and still running after the candidate ended: …`. At most 260 characters; Markdown summaries keep warnings up to 260 characters.

## v0.21 replay zoom

- `src/ui/zoom.js` exports `ZOOMS` ([1, 2, 4, 8, 16]), `MIN_WINDOW_MS` (10000), `zoomLevels(maxMs)`, `usableZoom(maxMs, zoom)`, `viewWindow(maxMs, zoom, momentMs, startMs)` returning `{ startMs, endMs, spanMs }`, `positionIn(window, ms)` (percent or `null`), and `placeIn(window, startMs, endMs)` returning `{ left, width, continuesBefore, continuesAfter }` or `null`. All are pure.
- Additive change to `src/ui/player.js`: `advance(elapsedMs, maxMs, wallMs, speed, spanMs = maxMs)`, `play(fromMs, maxMs, speed, spanMs = maxMs)`, and `setSpan(spanMs)`. At 1× the moment crosses `spanMs` in `PLAY_SECONDS`; a missing or out-of-range span means the whole run, as before.
- Zoom is page state only. It is not in share links, the Markdown summary, the HTML report, or exported images.

## Views after v0.21.0

`mountApp` and its returned methods are unchanged. Inside, it delegates to modules that can be built and tested without it:

- `src/ui/form-check.js`: `validateUrls(baseline, candidate)` and `validateCandidateUrl(candidate)` return `{ ok, message, invalid }` (with the URLs when `ok`); `matchesRun(input, snapshot)` says whether a typed URL names the run on screen.
- `src/ui/sections.js`: `renderRun`, `figure`, `option`, `renderDifferentJobs(different, uid)`, `renderFailures(run, uid)`, `renderStandsOut(investigation, uid)`, `renderWarnings(comparison, uid)`, and `historyWarnings(warnings)`. Each returns a node, or `null` when there is nothing to show.
- `src/ui/history-view.js`: `renderHistory(history, { uid, onReplay })` returns the history section; `onReplay(runId)`, when given, adds a **Replay** button per earlier run.
- `src/ui/jobs-view.js`: `createJobsView(uid)` keeps the sort and the open jobs of one mount, with `section(comparison)`, `reset()`, `clear()`, `onChange(select)`, `onClick(origin)`, and `onKeydown(event, origin)`; the first two handlers return `true` when the event was theirs.
- `src/ui/replay-view.js`: `createReplayView(uid, { reducedMotion })` owns the player, the moment, the speed, and the zoom, with `load(comparison)`, `section()`, `pause(options)`, `onChange(select)`, `onInput(input)`, and `onClick(origin)`.
- `src/ui/format.js` also exports `clockTime(ms)`, m:ss or h:mm:ss.

## After the v0.22 public-run check

Found on 110 public runs with `npm run validate:public` (see PUBLIC-RUNS.md). Additive, except for the wording of three warnings.

- `compareRuns` warns that a job or step "has an unknown duration" only when its conclusion is not `skipped`. A skipped item still has a `null` duration and delta.
- `src/core/outcome.js` exports `noTimeReason(run)`: `'has no jobs'`, `'skipped every job'`, or `null`. When a run's elapsed time is `null` for that reason, `compareRuns` warns `The baseline|candidate run has no jobs|skipped every job, so it has no elapsed time.` and `analyzeHistory` warns `The candidate run … so it has no elapsed time and no run-level change is calculated.` Otherwise the earlier wording stays.
- `describeFailures(run)` also returns `noJobsReason`: a sentence for a run without jobs, chosen by its conclusion (`action_required`, `startup_failure`, or any other), else `null`. The page, the Markdown summary, and the HTML report show it under **Why no job ran** when the run is unsuccessful.
- `src/ui/format.js` exports `didNotRun(item)` (absent or skipped), `formatSideDuration(item, ms)` (a dash when it did not run), and `describeRowDelta(row, stopped)` (`No time to compare` when a side did not run). The job list, the history cards, the Markdown job table, and the HTML report use them.
- `src/ui/format.js` also exports `formatRunDuration(run, ms)` (`No jobs` or `Every job skipped` instead of `Unknown` when `noTimeReason(run)` explains a `null` time), `hasNoRunTime(run, ms)`, and `historyJobTimes(job)`, which returns the `{ median, candidate, change }` cells of a history job, with a dash where no earlier run timed it or the candidate did not run it. `summarizeChange(summary, stopped, differentJobs, runs)` takes `{ baseline, candidate }` as an optional fourth argument; with it, a side without time gives `change: '—'`, `qualifier: 'No time to compare'`, and `Wall-clock change is not calculated: the candidate|baseline run has no jobs|skipped every job.` The figures, the chart, and all exports use these.
- `investigateHistory(history).spread` gains `noTimeReason`: the reason from `noTimeReason` when the candidate has no time to place, else `null`.
- `scripts/validate-public.js` is a maintainer tool, not part of the page. It reads only api.github.com through `gh`, with GET, and never stores or prints the token.

## Error kinds (v0.22.2)

Additive, except for the wording of the messages below.

- `src/github/client.js` exports `githubError(kind, message, extra)`. Errors about GitHub's answers carry `kind`: `'network'` (no answer, also `transient`), `'invalid'` (an answer RunDiff cannot use, including JSON that does not parse), `'changed'` (the jobs changed while loading), `'too-large'`, `'rate-limit'`, and `'pull-request'` for a pasted pull-request link. HTTP errors keep `status`. Nothing reads an error's message to decide what it means.
- `fetchRun` stops at the jobs page that brings jobs and steps together past 20,000 (`MAX_ITEMS`, exported by `src/github/snapshot.js`) with a `'too-large'` error, and wraps a snapshot check that fails on GitHub's data in an `'invalid'` error that starts `GitHub returned run data that RunDiff cannot read:`. The 10,000-job message no longer suggests importing a snapshot, which would pass the same limit.
- `src/github/load.js` exports `unavailableReason(error)`: `API rate limit reached`, `GitHub could not be reached`, `invalid response from GitHub`, `its jobs changed while loading`, `too many jobs and steps to read`, `not found`, `HTTP <status>`, or `could not be loaded` for any other error.

## Share hints (v0.22.3)

- The form has `p.shared-note` (`<uid>-shared-note`) under the URL fields, part of their `aria-describedby`. It is shown, with `Filled in from a shared link. Nothing is requested from GitHub until you choose <button>.`, while the fields and the mode are those a run share link filled in and nothing has been analyzed; once loading starts it stays hidden. A `?demo=` link does not show it.
- `p.share-hint` (`<uid>-share-hint`) follows the action buttons and describes **Copy share link**: why it is disabled, or what the link holds. It is not changed while loading.
- `p.form-status` carries `data-tone`: `ok` for a copy that worked, `error` for everything else. It stays `role="alert"`.

## History steps (v0.23.0)

- Each job summary of `analyzeHistory` has `steps`: the candidate job's steps, in its order, that matched a uniquely named step of the same job in at least one timed earlier run. Each is `{ name, coverage, candidateDurationMs, candidateConclusion, baselineMedianMs, deltaMs }`, against the median of that step's own earlier times. An ambiguous job has `steps: []`.
- `rankHistoryChanges` items carry `largestStep`, like a pair's: the step with the largest change from its median, ranked like jobs, with its own `coverage`; `null` when no step changed or a result has no `steps`.
- `summaryFacts` ends a history line with `; most in step "<name>" <change>`, and adds ` against its median from <k> of <n> earlier runs` when the step's coverage differs from its job's.

## Cache steps (v0.24.0)

- `isCacheStep(name)` is true for a step name that contains `cache` and neither starts with `Post`, `Build`, `Generate`, `Warm`, `Populate`, `Update`, `Create`, or `Pre`, nor contains the word `save`, `saving`, `upload`, `clean`, `cleanup`, `prune`, `clear`, `purge`, `delete`, `remove`, `stat`, `stats`, `status`, or `key`. Only names are read; the workflow and logs never are.
- `describeCacheSteps(comparison)` lists matched steps of matched jobs that are cache steps, succeeded in both runs, and took at most `CACHE_EMPTY_MS` (2,000 ms) on one side and at least `CACHE_FULL_MS` (10,000 ms) on the other: `{ job, name, baselineMs, candidateMs, empty }`, where `empty` is `'candidate'` or `'baseline'`. Larger difference first, then job and step name.
- `describeHistoryCacheSteps(history)` does the same against each step's median in earlier runs, for a candidate step that succeeded, and adds `coverage` and `sampleCount`.
- `investigatePair` and `investigateHistory` return them as `cache` (empty for a run on its own).
- `summaryFacts` shows up to two as **Cache step**, after the changes, with `may have found nothing to restore` and a pointer to the log, and counts the rest. It never says that a cache caused a change.

## Link preview and rate-limit error (v0.24.1)

- `index.html` has `<link rel="canonical">`, `og:*`, and `twitter:*` tags for `https://ikooq.github.io/rundiff/`. `og:image` and `twitter:image` are the absolute URL of `assets/og-card.png` (1200 × 630 PNG), which `npm run build` copies with `src/` and `styles/`. A sharing site fetches it, so the page's CSP is unchanged.
- `<main id="app">` holds only a `<noscript>` with one `h1` and a short description; `mountApp` replaces the contents of `main`.
- `ui.setError(message, { kind })`: with `kind: 'rate-limit'`, the offline example button is `primary` and takes focus after loading; otherwise it is `secondary` and focus goes to **Retry**. `main.js` passes the error's `kind`.

## Matrix values a job name hides (v0.25.0)

- `normalizeRun` adds `headSha` (40 hexadecimal characters) and `workflowPath` (`.github/workflows/<name>.yml` or `.yaml`) to `context`, each `null` when it does not fit. `validateSnapshot` rejects a malformed one and accepts snapshots without them.
- `src/core/workflow-yaml.js`: `readYaml(text)` reads the YAML of workflow files as data: mappings, lists, plain, quoted and block scalars, flow collections, anchors and aliases. It throws `YamlError` for tags, merge keys, complex keys, directives, a second document, tabs in indentation, duplicate keys, text over 1 MiB or 50,000 lines, nesting deeper than 64, and aliases that expand past 100,000 values. Unquoted values resolve by the YAML 1.2 core schema (`3.10` is the number 3.1); keys stay text; objects have no prototype.
- `src/core/matrix.js`: `expandMatrix(matrix)` follows GitHub's documented order (product of the keys, then `exclude`, then `include`) and returns `null` for an expression anywhere in the matrix, a malformed `include` or `exclude`, an empty axis, or more than 256 combinations. `matrixJobNames(text)` maps each name that a job's text and plain `${{ matrix.key }}` expressions produce to `{ jobId, values }`, or returns `null` for a file it cannot read. It leaves out jobs that call a reusable workflow, names with any other expression, and names that two combinations or two jobs share. `matrixChanges(before, after, jobNames)` lists each name found in both files for the same job ID, with the values that differ by dotted key. `pairMatrixWarning` and `historyMatrixWarning` phrase them, two jobs and two values each at most.
- `src/github/workflow-file.js`: `workflowFileUrl(snapshot)` is `https://raw.githubusercontent.com/<repository>/<headSha>/<workflowPath>` for a run triggered by `push`, `schedule`, `workflow_dispatch`, or `merge_group`, and `null` otherwise: a `pull_request` run uses a merge commit, and `pull_request_target` and `workflow_run` use the default branch, so the file at the head commit may not be the one that ran. `readWorkflowFile` sends no credentials or referrer, gives up after 10 s, and returns `null` for a file over 1 MiB or any failure; only cancelling rejects. `createWorkflowFiles()` keeps the names of up to 30 files for the page's life. `pairMatrixCheck` reads the candidate's file first, and the baseline's only when a job the two runs share is named from matrix values. `historyMatrixCheck` resolves with `{ warning, pairWarnings }`, one pair warning per earlier run for its replay. Both give no warning, instead of rejecting, when anything but cancelling fails.
- `withMatrixNote(comparison, warning)` puts the warning first, and `withSearchNote` puts a search note before it. `analyzeHistory` accepts `matrixWarning` and lists it after the different-jobs warning when there are earlier runs. Progress has a `workflow` stage.
- Only live analyses read workflow files; imported snapshots and offline examples never do.

## One analysis path (v0.25.1)

- `src/core/analysis.js`: `analyzePair(baseline, candidate, { branchNote, matrixWarning })` is `withSearchNote(withMatrixNote(compareRuns(…), matrixWarning), branchNote)`. `analyzeLoadedHistory(loaded, { branchNote, noBaselineReason, rateLimit, matrixWarning })` calls `analyzeHistory` with what `loadHistory` resolved with; each note defaults to the loaded one. The web app and the Action use both.
- Errors from `src/github/client.js` may carry `advice`, a sentence about what to do next in the web app, apart from `message`. The rate-limit error's advice is "Try again later, or use the built-in demo or local JSON snapshots." The network error's advice is "The built-in demo works without GitHub." `messageWithAdvice(error, fallback)` in `src/github/errors.js` joins them; the web app shows that.
- `src/github/run-url.js` holds `parseRunUrl`, and `src/github/errors.js` holds `githubError`. `src/samples/synthetic.js` holds `SYNTHETIC_REPOSITORY` and `isSyntheticDemoUrl`. `client.js` and `demo.js` still export these names, as declarations.
- Allowed differences between products: [COMPATIBILITY.md](COMPATIBILITY.md).

## Performance budgets (v0.26.0)

- `src/core/budgets.js`: `normalizeBudget(input)` checks `{ maxIncreasePercent (0–10000), minIncreaseSeconds (0–604800), minimumSamples (1–5, whole), maxDurationSeconds (1–3024000), failOnRegression }`. Numbers may be strings; an empty value turns a limit off; unknown keys throw `BudgetError`. Defaults: 25, 30, 3, off, false.
- `evaluateBudget(result, budget, { unavailableReason })` takes what `analyzeHistory` or `compareRuns` returned, or null. It returns plain data: `{ result, exceeded, shouldFail, reason, measurements: { mode, candidateMs, baselineMs, changeMs, changePercent, sampleCount }, limits, checks: [{ name, status, detail }], warnings }`.
- `result` is one of `within_budget`, `budget_exceeded`, `insufficient_data`, `not_comparable`, `unavailable`.
  - `not_comparable`: the run is not a completed success, is attempt 2 or later, the baseline run did not succeed, or the two runs have different workflow IDs.
  - `insufficient_data`: a needed time is unknown, or there are fewer timed earlier runs than `minimumSamples`. A pair counts as one.
  - An increase exceeds the budget only when it is larger than both limits that are set. A zero baseline gives no percentage, and any increase from it is larger than any percentage.
  - `maxDurationSeconds` needs only the run's own time.
  - `shouldFail` is true only for `budget_exceeded` with `failOnRegression`.
- `RESULT_LABELS`, `describeLimits(limits)`, `BUDGET_NOTE`; `budgetRows(evaluation, describeLimits)` in `src/ui/format.js`. `renderBudgetMarkdown` (`src/io/markdown.js`) and `renderBudgetHtml` (`src/io/report.js`). The Markdown summaries and HTML reports add the section when the result carries `budget`.
- The page: `parseBudgetParams(search)` in `src/ui/budget-params.js` reads `max-increase-percent`, `min-increase-seconds`, `minimum-samples`, and `max-duration-seconds`. With any of them, `src/main.js` adds `budget` to every result, and the pair and history views show a **Performance budget** section. A refused budget is said in a notice.

## Action budgets (v0.26.1)

- `action.yml` adds the inputs `max-increase-percent` (25), `min-increase-seconds` (30), `minimum-samples` (3), `max-duration-seconds` (empty), `fail-on-regression` (false), and `on-unavailable` (warn). It adds the outputs `change-percent`, `sample-count`, and `budget-result`.
- `readInputs` returns `budget` (from `normalizeBudget`; a variable the runner did not set takes the action.yml default, an empty one turns the limit off) and `onUnavailable`. `analyze` adds `budget` to the result and the summary.
- `isUnavailable(error)` is true for `kind` rate-limit or network and for transient errors. `runAction` then writes the budget section and `result=unavailable`, and returns 0 with a warning, or 1 with `on-unavailable: fail`.
- `budget_exceeded` logs a warning annotation, or an error and exit code 1 with `fail-on-regression`, after writing the summary and outputs.

## Command line (v0.27.0)

- `scripts/rundiff.js` is the entry point and `scripts/cli.js` holds the logic. `main(argv, io)` takes every effect through `io`: `env`, `fetchImpl`, `readFile`, `writeFile`, `exists`, `stdout`, `stderr`, `isTTY`, and `version`. It returns the exit code: 0 written, 1 budget exceeded with `--fail-on-regression`, 2 usage, 3 unavailable.
- `parseCommandLine` uses `node:util` `parseArgs` in strict mode. `run` uses `loadHistory` or `loadPrevious` or `fetchRun`, then `analyzeLoadedHistory` or `analyzePair`, the matrix check (not for snapshot files), and `evaluateBudget`.
- `render` gives text (`renderText`, with control characters removed from imported names), JSON (`renderJson`, `schema: "rundiff-cli/1"`), and the web app's Markdown and HTML.
- `tokenFetch(token)` adds `Authorization` for `https://api.github.com` only.
- `package.json` has `bin.rundiff` and `npm run rundiff`. See [CLI.md](CLI.md).

## Runner labels (since 1.1.0)

- A snapshot job may carry `labels`: the `runs-on` labels GitHub's jobs API reports, 1 to 20 strings of at most 200 characters without control characters, or `null` when unknown. `normalizeRun` keeps a list GitHub reports in that shape and sets `null` otherwise; `validateSnapshot` refuses any other value in an imported file, and a job without the property reads as `null`, so older snapshots stay valid. No request is added: the jobs API already returns them.
- `src/core/runner.js` holds the rules. Labels compare as a set. Unknown labels never produce a change.
- Each job row of `compareRuns` has `runnerChange`: `{ baseline, candidate }` when the matched job's labels differ, otherwise `null` (also for added, removed, and ambiguous rows). One warning, `Runner labels changed: …`, names up to two such jobs, stays within 250 characters, and sits right after the warnings about where the runs came from.
- Each job of `analyzeHistory` has `runnerChange`: `{ candidate, earlier, differing, known }` when the candidate job's labels differ from those of the matched job in at least one earlier run (`earlier` the most common other labels, `known` the earlier runs whose labels are known), otherwise `null`. One warning follows the matrix warning.
- Neither changes a time, a median, a coverage count, or a budget. Markdown and the HTML report add `Runner … → …` beside the job's name; the page shows it as a badge. Labels are untrusted text: rendered with `textContent` and escaped in exports.

## HTML shell

index.html links `./styles/app.css`, loads `./src/theme-init.js` as a plain script, contains `<main id="app"></main>`, and loads `./src/main.js` as a module. Relative paths support the GitHub Pages `/rundiff/` project path.

Since v0.20.2, index.html carries a Content-Security-Policy `<meta>` element before any script or stylesheet, because GitHub Pages cannot send headers. Its value is `META_POLICY` from `scripts/csp.js`: the page's own files, connections only to `https://api.github.com` and, since v0.25.0, `https://raw.githubusercontent.com`, images from the page and `data:` URLs, no plugins, no `<base>`, and nothing inline. The local server sends the same policy as a header, plus `frame-ancestors 'none'`, which only a header can enforce. Code under `src/` must not write `style` attributes or markup, or evaluate strings; setting `element.style` properties is allowed.
