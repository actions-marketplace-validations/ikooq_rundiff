# Browser checklist

Thirty-five scenarios to run in a real browser before a release, and after one on the public demo. Unit tests cover calculations, loading, and escaping; this list covers what only a browser shows: focus, layout, clipboard, downloads, and the order of what appears.

Each scenario lists its **kind**:

- **Real:** the public GitHub API with no token. It counts against the anonymous limit of 60 requests an hour for your IP address.
- **Offline:** an example or a local file. No API request.
- **Mocked:** the browser's `fetch` or clipboard is replaced from the developer console for that step, because the failure cannot be produced safely or reliably on GitHub. A mocked result says how the page handles that answer, not that GitHub sends it.

An HTTP check of the page, such as `curl`, does not count as a pass for any scenario.

## How to run it

- **Where:** the public demo, https://ikooq.github.io/rundiff/, after Pages publishes. Also `npm start`, which serves the source on http://127.0.0.1:4173 with the same Content-Security-Policy header as a production server would send.
- **Widths:** a desktop window, and 390 × 844 for scenario 31.
- **Quota:** the whole list uses about 40 anonymous requests. Check what is left first with `curl -s https://api.github.com/rate_limit`. Runs read once are cached for the rest of the page's life, so later scenarios that reuse them cost less.
- **After a release:** the browser may serve the previous version from its cache for a few minutes. Reload until every script and style carries the new `?v=` value, then start.
- **Runs used below:** ikooq/rundiff runs 49527622798 (a history with different jobs), 49522160226 and 49522401802 (earlier successes on `main`), 49528865797 (the first run of a branch), 49527693985 (the first run of a workflow), and 49529300163 (a recent run with five earlier successes). Any public runs with the same properties will do.
- **The page's policy applies to test scripts too.** Since v0.20.2 a script in the page cannot `fetch` anything but `api.github.com` (and, since v0.25.0, `raw.githubusercontent.com`): not the example files, not other sites, and not the `blob:` URL of a download. Give files to the import fields with a `DataTransfer`, and read a download by wrapping `URL.createObjectURL` to keep its `Blob`. The console then shows the refused requests; they come from the test, not the app.
- **Clipboard and downloads in automation:** a script can replace `navigator.clipboard` and intercept the download link to read what would be copied or saved. When it does, say so in the result: the real permission prompt and the saved file are then not tested.

## Scenarios

| # | Scenario | Kind | Steps | Expected |
| ---: | --- | --- | --- | --- |
| 1 | Open the home page | Real | Open the demo. | The title and the question "Why did your GitHub Actions run change?" appear. Every script and style has the same `?v=` value. No API request. |
| 2 | Slowdown example | Offline | Choose **Slower run**. | A comparison with replay. Focus moves to **Run replay**. No API request. |
| 3 | Failure example | Offline | Choose **Failed run**. | **What failed first** appears and receives focus. |
| 4 | History example | Offline | Choose **Five-run history**. | **History baseline** appears and receives focus. |
| 5 | One public run URL | Real | On a fresh page, keep the default mode and paste one run URL. | The default mode is **Compare with history**. A history result for that run. |
| 6 | URL of one job | Real | Paste a `…/runs/<id>/job/<id>` link. | The result for the whole run. The field keeps what you pasted. |
| 7 | Two runs | Real | **Compare two runs**, a baseline and a candidate URL. | Wall-clock change, replay, and any warnings, such as different jobs. |
| 8 | Previous successful run | Real | **Previous successful run**, one URL. | The baseline URL is filled with the run that was found, and a comparison appears. |
| 9 | History | Real | **Compare with history**, one URL. | Median, range, the number of earlier runs loaded, and the earlier runs. |
| 10 | Baseline from the default branch | Real | History for the first run of a new branch. | A warning that the branch has no earlier success, so the baseline comes from the default branch. |
| 11 | No history available | Real | History for the first run of a workflow. | **This run on its own**, with the reason. No error. |
| 12 | Part of the history fails | Mocked | Answer HTTP 503 for the jobs of two earlier runs; let the rest through. | The result uses the runs that loaded and names each missing run with its reason. |
| 13 | Replay from history | Offline | In a history result, choose **Replay** beside an earlier run. | That pair on one clock, with **Back to history**. No API request. |
| 14 | Back to history | Offline | Choose **Back to history**. | The same history result. Focus returns to its heading. No API request. |
| 15 | Jobs and steps | Offline | Choose **Show N steps** on a job. | `aria-expanded` turns true and the steps are listed. |
| 16 | Copy share link | Offline / Real | Copy the link of an example and of a live result. Read the hint under the buttons with no URL, in **Compare two runs** with one URL, in **Previous successful run**, and after changing a field under a result. | `?demo=slowdown` for the example; `?mode=history&candidate=…` for history. The page confirms the copy in the text colour, not red. The hint says why the button is disabled, or what the link holds. |
| 17 | Open the link in a new tab | Real | Open a copied link in a new tab. | The mode and the URL fields are filled, with `Filled in from a shared link. Nothing is requested from GitHub until you choose …` under them. |
| 18 | No automatic request | Real | Wait a few seconds on that tab. | No API request until **Analyze history** or **Compare** is chosen. |
| 19 | Copy Markdown summary | Offline | Copy the summary. | It starts with `## RunDiff comparison` and a table. The page confirms the copy. |
| 20 | Clipboard refused | Mocked | Make `writeText` reject, then copy the summary and the link. | A read-only text area with the summary to copy by hand; the link is shown in the status line. |
| 21 | Export HTML | Offline | **Export report**. | `rundiff-report.html` with no script and no external resource. |
| 22 | Open the report without a network | Offline | Open the saved report with the network off. | It renders, styled, and requests nothing. |
| 23 | Export an image | Offline | Check **Hide names and run numbers in the image**, then download PNG and SVG. | A PNG and an SVG that say names are hidden and contain no job or repository names. |
| 24 | Import two JSON snapshots | Offline | Choose `docs/examples/baseline.json` and `candidate.json`, then **Import JSON**. | A comparison of runs 101 and 102. No API request. |
| 25 | Invalid URL | Offline | Submit `not a url`, a non-GitHub host, and a pull request link. | A specific message for each; the field is marked invalid; no API request. |
| 26 | Run that does not exist | Real | Submit `…/actions/runs/1` of a public repository. | "Run or attempt not found…". The previous result is cleared. |
| 27 | Cancel | Mocked | Make `fetch` wait until aborted, start an analysis, choose **Cancel**. | "Cancelled. Nothing more is requested from GitHub." The page is usable again. |
| 28 | Retry | Mocked, then Real | Make `fetch` fail, start an analysis, restore `fetch`, choose **Retry**. | A connection message with **Retry**; then the real result. |
| 29 | Theme | Offline | Choose Dark, Light, then System. | The page switches. Dark and Light are remembered; System forgets the choice. |
| 30 | Keyboard | Offline | Use Tab, Shift+Tab, and Enter; on a job, ArrowRight, Escape, and ArrowDown. | A skip link first, a visible focus ring, examples open from the keyboard, steps open and close, focus moves between jobs. |
| 31 | Phone width | Offline | At 390 × 844: the start page, the three examples, a pair from history, all steps open. | No horizontal scrolling. Nothing reaches past the right edge. |
| 32 | Console | All | Read the console after the run. | No error from the app. The browser logs a failed request for scenario 26; that is expected. |
| 33 | Several scenarios in a row | Mocked and Offline | Failed request, failure example, history example, a pair, back, import, slowdown example. | Each result replaces the previous one. The error goes away with the next result. No stale sections. |
| 34 | Replay zoom | Offline | In **Slower run**, choose **Zoom** 4×, move the slider to 0:00, play at 8×, then choose **Whole run**. At 390 × 844, choose 16×. | 4× shows 3:08–5:08 with the line in the middle; bars cut by an edge fade there; jobs outside say when they ended. The visible part moves only when the line leaves it. No horizontal scrolling. |
| 36 | Accessibility | Offline and Live | At 320 × 720 and at desktop width, in the light and the dark theme: the start page, the three examples with every step and every `<details>` open, zoom 16×, a pair from history, and an error. Measure text contrast, focus rings against their background, target sizes, names, references, and overflow. With the real keyboard: start a live history with **Enter**, cancel one, and ask for a run that does not exist. | No text below 4.5:1 (3:1 when large), no focus ring below 3:1, no control without a name or under 24 px, no reference to a missing id, no horizontal overflow. Focus goes to **Cancel** while loading, then to the result heading, to **Retry** after an error, and back to **Analyze history** after a cancel. |
| 35 | Runs that did not run everything | Live | **Previous successful run** for [bat 49268558801](https://github.com/sharkdp/bat/actions/runs/49268558801) (cancelled, many skipped steps) and [actions/runner 49538166714](https://github.com/actions/runner/actions/runs/49538166714) (waiting for approval, no jobs). **Compare with history** for [fzf 49299909909](https://github.com/junegunn/fzf/actions/runs/49299909909) (startup failure, no jobs) and [cli/cli 49390792792](https://github.com/cli/cli/actions/runs/49390792792) (every job skipped). | bat: four warnings, none about unknown durations; open steps show a dash for a skipped side and **No time to compare**, never **Unknown**. runner: **Candidate** reads **No jobs**, **Change** reads **—** with **No time to compare**, and **Why no job ran** names the approval. fzf: **Elapsed time** reads **No jobs**, and **Why no job ran** gives the startup-failure sentence, after two requests. cli/cli: **Candidate** reads **Every job skipped** in the figures and the chart, **What stands out** says it has no time to place, and the job cards read **Median — · Candidate — · —**. No time reads **Unknown** in any of them. |

## Result: v0.20.1 on 2026-12-15

Run in Chromium, in the Claude desktop app's built-in browser, by script and with real keys for scenario 30. Public demo at asset version `910247056814` (release v0.20.1, commit `602a9c1`), desktop width, and 390 × 844 for scenario 31. About 40 anonymous requests in total.

| # | Result |
| ---: | --- |
| 1 | Pass. 27 scripts and styles, all `910247056814`. No API request. |
| 2 | Pass. Focus on **Run replay**. |
| 3 | Pass. Focus on **What failed first**. |
| 4 | Pass. Focus on **History baseline**. |
| 5 | Pass. Default mode **Compare with history**. Runs 49527622798 (8 requests) and 49528865797 (10 requests). |
| 6 | Pass. Job link of run 49527622798: the same history, 2 requests with the run cached. |
| 7 | Pass. 49522160226 against 49527622798: wall-clock change, **Different jobs ran**, replay. |
| 8 | Pass. 49527622798 found 49522401802 as the previous success. |
| 9 | Pass. 49527622798: history, and the warning "Only in the candidate and still running after the earlier runs ended: test (24)." |
| 10 | Pass. 49528865797: "Different branches: fix/different-jobs has no usable earlier success, so the baseline comes from main." |
| 11 | Pass. 49527693985: **This run on its own**, "No previous successful run found for this workflow on this branch." 4 requests. |
| 12 | Pass, mocked. 49529300163 with 503 for two earlier runs: "Compared with 3 of 5 earlier successful runs. Not loaded: #49528192634 (HTTP 503), #49527622798 (HTTP 503)." |
| 13 | Pass. Five **Replay** buttons; the pair opened with **Back to history**. 0 requests. |
| 14 | Pass. Focus on **History baseline**. 0 requests. |
| 15 | Pass. "Show 4 steps" opened four steps. |
| 16 | Pass, clipboard replaced. `?demo=slowdown`, and `?mode=history&candidate=…49529300163%2Fattempts%2F1`. |
| 17 | Pass. New tab: history mode, candidate field filled. |
| 18 | Pass. 0 API requests after 2.5 s. |
| 19 | Pass, clipboard replaced. "## RunDiff comparison", then the workflow line and the table. |
| 20 | Pass, mocked. Read-only text area shown; "Could not access clipboard. Share link: https://ikooq.github.io/rundiff/?demo=slowdown". |
| 21 | Pass, download intercepted. 3,692 bytes, no `<script>`, no external resource. |
| 22 | Pass, simulated. The report loaded in a sandboxed frame without scripts made 0 requests and rendered with its styles and table. The network was not switched off. |
| 23 | Pass, downloads intercepted. PNG 2400 × 1248 with a valid signature; the SVG says names are hidden and contains no example names. |
| 24 | Pass. Runs 101 and 102 compared; 0 API requests. |
| 25 | Pass. Three specific messages, `aria-invalid="true"`, 0 requests. |
| 26 | Pass. One request; "Run or attempt not found. This version supports public repositories only."; the previous result cleared. |
| 27 | Pass, mocked. **Cancel** shown while loading; "Cancelled. Nothing more is requested from GitHub."; **Retry** offered. |
| 28 | Pass. Mocked failure: "Could not reach GitHub, or it did not answer in time…"; **Retry** with the real network: 8 requests and the result. |
| 29 | Pass. `data-theme` and `rundiff-theme` in local storage follow Dark and Light; System removes the stored value. |
| 30 | Pass. Tab order: skip link, home, Source, Theme, the three examples, the mode buttons; a 3 px focus ring. Enter on **Slower run** moved focus to **Run replay**. On a job toggle (focused by script), ArrowRight opened, Escape closed, ArrowDown moved to the next job. |
| 31 | Pass. `scrollWidth` 390 in all five states; screenshot checked. |
| 32 | Pass. The only console line came from scenario 26, and it came back when scenario 26 was repeated on a fresh page. |
| 33 | Pass. Every step replaced the result; the error cleared on the next example; 0 API requests. See the first note below. |

The local server (`npm start`, source files) passed scenarios 1–4 and the HTML and PNG exports with no API request. Its CSP refused the test script's own `fetch` of the example files, so scenario 24 was run only on Pages.

**Recheck after v0.20.2,** when the public demo gained the same policy: scenarios 1–4, 13–16, 19, 21, 23, 24 (files given with a `DataTransfer`), 29, 31, and 32 passed on Pages, with no policy violation from the app. Scenario 8 passed after the anonymous quota reset; before it, the page showed GitHub's limit message. See VALIDATION.md.

**Scenario 34** was added with v0.21.0 and passed on the local server and on the public demo; see [VALIDATION.md](VALIDATION.md).

**Scenario 35** was added with v0.22.0 from the public-run check ([PUBLIC-RUNS.md](PUBLIC-RUNS.md)) and passed on the local server; see [VALIDATION.md](VALIDATION.md).

**Scenario 36** was added with v0.22.1 and passed on the local server after the fixes in AUDIT A14–A17; see [VALIDATION.md](VALIDATION.md). It measures in the browser; it is not a screen reader.

### Notes from this run

- **The public demo sent no Content-Security-Policy** (AUDIT A9). `scripts/serve.js` sent one, but GitHub Pages cannot set headers and `index.html` had no CSP `<meta>` element. The app renders imported text with `textContent`, so this was defense in depth, not a known hole. Fixed in v0.20.2: `index.html` carries the same policy.
- **Copy share link stays disabled while a run URL is typed and an example is shown.** This is intended: the link would not match what is on the screen. Since v0.22.3 a hint under the buttons says why. Clearing the field enables it, which copied `?demo=slowdown`. The page does not say why the button is disabled.
- **Not covered:** Firefox and Safari, a screen reader, the browser's real clipboard permission prompt, saving files to disk, and opening the report with the network actually off.
