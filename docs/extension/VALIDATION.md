# Extension validation

What was checked, how, and what was not. The newest round is first; the sections after it are the 0.4.0 round.

## 0.7.1 as released, `main` at `72d6d50` (2026-12-18)

The release build. Chrome 159, temporary profile, recorded API answers; Firefox 162, live API.

- `browser-qa.js`: 32 pass, 1 fail, 2 not checked (30, 31 as always). 113 requests, 0 with credentials, 0 to other hosts.
  - The failure was scenario 3, a page-load timeout. Opened without waiting for the load event, the repository page was complete in 5 s with no RunDiff element.
  - A rerun of scenarios 1, 2, 3, and 35 passed all four.
- `run-list-qa.js`: 18 of 18.
- `firefox-qa.js`: 19 of 19, about 41 live anonymous requests.
- Unit tests: `npm test` 426 pass.
- Edge: not checked (still waiting for its own update on this machine).

## 0.7.1 on `main` at `586a79d` (2026-12-18, earlier build)

The extension code is the same as 0.7.0; the shared `src/` modules changed (see RELEASE.md). Chrome 159, temporary profile, recorded API answers.

- `browser-qa.js`: 31 pass, 2 fail, 2 not checked (30, 31 as before); 117 requests, 0 with credentials, 0 to other hosts. The two failures (3: repository code page, 4: workflow list) were page-load timeouts. github.com took 8 s to show a run page and about 11 s to serve the Actions list to `curl` that day; the test waits at most 45 s for the load event. A rerun of 3 and 4: 4 passed; 3 timed out again.
- `run-list-qa.js`: 12 of 18, then 7 of 18 on a rerun. Every failure starts with "Timed out waiting for a browser event" (the same 45 s load wait), and later steps fail because that page never loaded.
- So a separate probe ran without waiting for the load event:
  - ikooq/rundiff/actions loaded in 76 s, with 25 toggles for 25 rows. prettier/prettier#20779/checks loaded in 71 s, with 6 toggles on the 6 Actions suites.
  - Two runs selected by mouse, then **Compare**: the pair result came back ("The candidate run took 3 s less than the baseline, but different jobs ran"), with 0 extension errors.
- Unit tests: `npm test` 389 pass. Extension checks pass.

**Not established:** a clean full pass of `run-list-qa.js` on 0.7.1. Rerun it when github.com loads normally, before tagging 0.7.1.

## Release candidate 0.7.0 (2026-12-16)

Build: `extension/dist` from branch `feat/extension-next`, version 0.7.0. Each kind of evidence below is labelled with what it actually proves.

### What kind of check each result is

| Kind | What it proves | What it does not |
| --- | --- | --- |
| **Real browser, live API** | The add-on in a real browser, on real github.com pages, sending its own anonymous requests to the real GitHub API | Nothing about other browsers or versions |
| **Real browser, recorded API answers** | The add-on in a real browser on real github.com pages. Its API requests are intercepted and answered with the same GET made through `gh api` and cached (real GitHub data, not invented). Headers it sent are checked | That the live API accepts those requests from the browser (covered by the live runs) |
| **Controlled fault** | The add-on's handling of a rate limit (GitHub's 403 with `x-ratelimit-remaining: 0`) or a network failure, produced by the same interception | GitHub's exact live error bodies at that moment |
| **Unit test** | Logic in Node with fakes (URL rules, messages, worker, panel, view model, build) | Anything about a browser |
| **Not checked** | — | — |

### Results

| Area | Chrome 159 | Edge 159 | Firefox 162 | Kind |
| --- | --- | --- | --- | --- |
| Install, worker start, no console errors | pass | not checked this round | pass | real browser |
| Run page button, panel, Escape, focus | pass | not checked this round | pass | real browser (Chrome: recorded answers; Firefox: live API) |
| Earlier runs, Previous success, Saved baseline, Swap, Clear | pass | not checked this round | pass (Swap not in the Firefox list) | as above |
| Failed run: first failed job and step | pass | not checked this round | pass | as above |
| Run list: toggles, one/two selected, Compare, Swap, Clear, keyboard selection | pass (18 of 18 in `run-list-qa.js`) | not checked this round | pass (scenario 18) | Chrome: recorded answers; Firefox: live API |
| PR Checks tab: toggles only on Actions runs (6 of 9 suites; Netlify, Codecov, pkg.pr.new none), failed Lint step | pass | not checked this round | pass (scenario 19) | as above |
| SPA navigation (Turbo), Back and Forward, list page 2 | pass | not checked this round | pass | real browser |
| Popup: first-use guide closed until asked, validation of a pasted link | pass (scenario 24) | not checked this round | pass (scenario 10) | real browser |
| Settings: hide and restore live (button and toggles) | pass | not checked this round | not in the Firefox list | real browser |
| Clipboard (Copy Markdown, share link) | pass | not checked this round | pass, read back | real browser |
| Context menu items | not checked (DevTools cannot open native menus); unit tests | not checked | pass (native menu read over Marionette) | Firefox: real browser |
| Keyboard command | not checked; unit tests | not checked | pass (Alt+Shift+Y assigned as a user would) | Firefox: real browser |
| Extension reload or update while tabs are open: old copy removes itself | pass | not checked this round | not checked | real browser |
| Worker restart during an analysis ("interrupted", Retry) | pass | not checked this round | not checked | real browser |
| Rate limit, network failure | pass | not checked this round | rate limit seen once live (earlier round) | controlled fault |
| Concurrency: a new request replaces the old (Swap, mode switch); Clear while an analysis runs | pass (run-list 5, 6; browser-qa 11, 14) | not checked this round | not checked | real browser + unit tests |
| Messages posted by a web page are ignored (scenario 27) | pass | not checked this round | not checked | real browser + unit tests |
| Unsupported URLs (other sites, non-run GitHub pages, pasted bad links) | pass | not checked this round | pass | real browser + unit tests |
| GitHub markup change (renamed list marker): skipped safely | pass | not checked this round | not checked | real browser, page altered by the test |
| Large pages (25-row list, 9-suite Checks tab); performance | pass (below) | not checked this round | not checked | real browser |
| 1000 px and 390 px wide; dark theme | pass | not checked this round | pass (widths) | real browser |

Totals: Chrome `browser-qa.js` 33 pass, 0 fail, 2 not checked (30, 31); `run-list-qa.js` 18 of 18; 113 API requests, 0 with credentials, 0 to other hosts. Firefox `firefox-qa.js` 19 of 19, live API, about 41 anonymous requests. Unit tests: 70 extension, 377 in the whole suite.

**Edge, not checked this round:** on this machine Edge 159 exits at once, with no output, when started with a temporary profile, even from its versioned folder. A browser update is staged (folders 158 and 159 side by side). The person's running Edge was not touched. The last Edge result is for 0.4.0: 33 pass, 0 fail, 2 not checked. Edge uses the same Chromium package as Chrome; rerun `node extension/scripts/browser-qa.js --browser edge` and `run-list-qa.js --browser edge` once Edge restarts after its update.

### Performance (Chrome 159, `node extension/scripts/perf.js`, 5 rounds, median)

CPU time spent in the extension's own code (V8 sampling profiler, 0.1 ms interval, self time of the extension's scripts), from navigation start to 2.5 s after load:

| Page | 0.4.0 | 0.7.0 |
| --- | --- | --- |
| Run page (button) | 2.16 ms | 2.30 ms |
| Run list, 25 rows (25 toggles) | 0.61 ms (adds nothing) | 3.37 ms |
| PR Checks tab, 9 suites (6 toggles) | 0.55 ms (adds nothing) | 1.77 ms |
| Run list, rows replaced 10 times (as GitHub's refresh does) | 0.56 ms | 13.34 ms in all, about 1.3 ms a refresh |

Sizes: content script 120 KiB (0.4.0: 95 KiB), store ZIP 128.8 KiB. No API request on page load; no timers; work only on navigation and on mutations of one subtree, at most once per animation frame. Toggles are reused across refreshes, so a refresh only re-reads rows. These figures did not call for an optimization; the measurement is kept as a script so a later change can be compared.

## 0.4.0 round (branch `feat/browser-extension`)

## How

- **Unit tests**: `node --test "test/extension/*.test.js"` — 64 tests (URL rules, message schemas, view model, panel, worker and its analysis port, navigation and GitHub markup helpers, build and package). Whole suite with the app: `npm test`, 337 pass.
- **Static checks**: `node extension/scripts/check.js` — both manifests, permissions, packaged files, forbidden patterns, icons, privacy policy coverage.
- **Firefox**: `node extension/scripts/firefox-qa.js --firefox <path>` (see [Firefox](#firefox) below).
- **Real browsers**: `node extension/scripts/browser-qa.js` (Chrome) and `--browser edge`. Each run starts the browser with a new temporary profile (the person's own profile is never opened), loads `extension/dist/chromium` unpacked, and drives real github.com pages, signed out, with real mouse and keyboard events.
  - The extension's API requests are intercepted in its service worker. By default they are answered with the same GET made through the GitHub CLI (`gh api`), cached on disk, so repeated runs do not spend the anonymous quota. The request headers the extension sent are logged: any cookie or Authorization header would be reported.
  - Error modes are produced by the same interception: `ratelimit` (GitHub's 403 with `x-ratelimit-remaining: 0`), `offline` (network failure).
  - One short **live** run (`--mode live`, scenarios 1, 5, 6) sent the extension's own requests to GitHub unchanged: the analysis finished, and GitHub's anonymous quota for this IP went from 60 to 50, matching the 10 requests the extension made. No credentials were sent.

## Results

| Browser | Version | Pass | Fail | Not checked |
| --- | --- | --- | --- | --- |
| Chrome | 159.0.8154.59, headless, Windows 11 | 33 | 0 | 2 |
| Microsoft Edge | 159.0.4402.55, headless, Windows 11 | 33 | 0 | 2 |
| Firefox | 162.0.1, headless, Windows 11 | 17 of 17 (own list, below) | 0 | part of the Chrome list (below) |

Requests in each full run: 106, all GET to `api.github.com`, 0 with credentials, 0 to any other host.

### Scenarios

| # | Scenario | Chrome | Edge |
| --- | --- | --- | --- |
| 1 | Extension installs; worker starts without errors | pass | pass |
| 2 | Non-GitHub page (example.com): no content script, nothing added | pass | pass |
| 3 | Repository code page: no button | pass | pass |
| 4 | Actions workflow list: no button | pass | pass |
| 5 | Run page: one button before GitHub's actions, **0 API requests** while idle | pass | pass |
| 6 | Analyze: history panel with real data (ikooq/rundiff run 49722476415: 15 s vs median 17 s, −11.8%, 5 of 5 runs); 10 requests, all anonymous | pass | pass |
| 7 | Open full investigation / share link point to `ikooq.github.io/rundiff`, `noopener noreferrer` | pass | pass |
| 8 | Copy Markdown and Copy share link (clipboard read back) | pass | pass |
| 9 | Close button removes the panel, focus returns to the button | pass | pass |
| 10 | Keyboard: Enter opens, Escape closes, focus restored | pass | pass |
| 11 | Compare with previous success | pass | pass |
| 12 | Set as baseline: one key in `storage.session`, nothing in `storage.local` | pass | pass |
| 13 | From the run list to another run: one button, no requests | pass | pass |
| 14 | Compare with saved baseline, Swap (page run stays the subject), Clear | pass | pass |
| 15 | Job page: button, panel at the top of the job page | pass | pass |
| 16 | Back and Forward: no duplicates; UI matches each page | pass | pass |
| 17 | Failed public run (nodejs/node 49684144908): "What failed first: test-internet · step Test Internet", labelled as not a proven cause | pass | pass |
| 18 | Another repository (denoland/deno 49460152362): result with a "different jobs ran" note | pass | pass |
| 19 | Dark theme follows GitHub | pass | pass |
| 20 | Forced colors and reduced motion (screenshot inspected) | pass | pass |
| 21 | Rate limit: message with reset time, Retry | pass | pass |
| 22 | Offline: network message; Retry recovers | pass | pass |
| 23 | Missing or non-public run (pasted in the popup): "Run not found or not public" | pass | pass |
| 24 | Popup on a non-run page: purpose, URL validation, offline example, links | pass | pass |
| 25 | Popup on a run tab: run card; "Analyze this run" opens the in-page panel | pass | pass |
| 26 | Settings: hiding and showing the button applies live | pass | pass |
| 27 | A web page cannot message the extension | pass | pass |
| 28 | Service worker stopped during an analysis: "The analysis was interrupted", Retry finishes | pass | pass |
| 29 | Extension reloaded: the old copy in an open tab removes itself when used | pass | pass |
| 30 | Context menu items | not checked | not checked |
| 31 | Keyboard command | not checked | not checked |
| 32 | Leaving run pages (Turbo navigation to the Code tab) removes all UI | pass | pass |
| 33 | Performance (below) | pass | pass |
| 34 | 1000 px and 390 px wide: button present, panel inside the viewport | pass | pass |
| 35 | No extension errors in the console for the whole session | pass | pass |

Not checked, and why:
- **30, 31**: the DevTools protocol cannot open native context menus or press extension shortcuts. Menu creation and click handling, and the command handler, are covered by `worker.test.js`; scenario 25 checks the `panel:analyze` message the command sends.
- **29**, second half: after `runtime.reload()`, an unpacked build loaded through DevTools does not come back in that browser session, so "the new copy runs after a tab refresh" was not observed. Removing the old copy was observed.
- Scenario 13 was a full page load in these runs (GitHub did not use Turbo for that click); Turbo navigation was observed in scenarios 16 and 32.

### Performance (Chrome / Edge)

| Measure | Chrome | Edge |
| --- | --- | --- |
| Unpacked size | 319 KiB | 319 KiB |
| Store ZIP | 105.6 KiB | same package |
| Content script | 95 KiB (one file) | same |
| Button visible after navigation start (load event included) | 686 ms | 439 ms |
| API requests before a click | 0 | 0 |
| "Earlier runs" analysis | 10 requests | 10 requests |
| Content script work while idle 5 s | 0 syncs, 0 mutation batches | same |
| Page JS heap before → after 10 navigations (GitHub's own page included) | 33.7 → 46.1 MiB | 28.7 → 45.9 MiB |

The heap figure is the whole GitHub tab, not the extension alone; GitHub's own scripts dominate it, so it is recorded only as a trend. No timers or polling run in the content script; work happens on navigation events and on mutations of one subtree, at most once per animation frame.

## Fixed because of these checks

- The button was inside GitHub's block-level actions container and stacked above "Sign in to view logs"; it now sits before that container.
- After Swap, the panel treated the saved run as this page's run ("This run is the baseline" for the wrong run; Replace would have re-saved the saved run).
- An old content script left after an extension reload kept its button; it now removes itself.
- Stray copies of the extension's elements were removed only on run pages; now on every GitHub page.
- Dark/light detection when Primer's variable is empty; a "successs" typo.

## Screenshots

From the final Chrome run (real public runs, signed out): [`images/`](images/)

- `chrome-05-button.png` — the button in the run header
- `chrome-06-history-light.png` — Earlier runs, light theme
- `chrome-19-history-dark.png` — dark theme
- `chrome-14-baseline.png` — saved baseline after Swap
- `chrome-17-failed.png` — failed run, "What failed first"
- `chrome-24-popup-other.png` — popup on a non-run page with a validation message
- `chrome-34-width-390.png` — narrow window
- `edge-06-history-light.png` — the same panel in Edge

## Firefox

`node extension/scripts/firefox-qa.js` checks `extension/dist/firefox` in Firefox 162.0.1. That is the official build from mozilla.org, its signature checked, unpacked into a scratch folder and not installed. Each part starts Firefox headless with a new temporary profile, deleted afterwards, and installs the build as a temporary add-on, so it was not signed. Neither browser is the person's own profile.

- **Part 1** drives github.com pages over WebDriver BiDi with real mouse and keyboard events.
- **Part 2** is a second temporary Firefox driven over Marionette. Marionette reaches the browser's own (chrome) context, which BiDi cannot: it opens `moz-extension://` pages, reads the native context menu, and presses the shortcut in the browser window. Firefox allows one automation session at a time, so the two parts use two browsers.
- The clipboard is read back with Firefox's test-only clipboard preference, set only in the temporary profile.

Unlike the Chrome run, the add-on's API requests could not be intercepted. They went to the live GitHub API, anonymously, about 40 requests per full run, so a full run fits once an hour.

| # | Scenario | Result |
| --- | --- | --- |
| 1 | Firefox build installs as a temporary add-on (ID `rundiff-extension@ikooq.github.io`) | pass |
| 2 | Non-GitHub page (example.com): nothing added | pass |
| 3 | Run page: one button in the run header, before GitHub's actions | pass |
| 4 | Analyze: history panel from the live API (ikooq/rundiff run 49722476415: 15 s vs median 17 s, −11.8%) | pass |
| 5 | Escape closes the panel; focus returns to the button | pass |
| 6 | Failed run (nodejs/node 49684144908): "What failed first" names job test-internet, step "Test Internet" | pass |
| 7 | Set as baseline, then Clear, from the panel | pass |
| 8 | A click on the Code tab (in-page Turbo navigation) removes the button and panel | pass |
| 9 | No errors from the add-on in the console | pass |
| 10 | Popup page and settings page open and render | pass |
| 11 | A pasted run that does not exist: "Run not found or not public" | pass |
| 12 | Background script keeps the baseline in `storage.session` and clears it (no API requests) | pass |
| 13 | Copy Markdown and Copy share link: clipboard read back ("## RunDiff history"; share link on `ikooq.github.io/rundiff`) | pass |
| 14 | Run list → run by a click (in-page), Back, Forward: one button on the run, none on the list, no duplicates | pass |
| 15 | 1000 px and 390 px wide: button present, panel inside the viewport, no horizontal scroll | pass |
| 16 | Right-click on a run link: the native menu shows a "RunDiff — GitHub Actions Inspector" submenu with both items; "Save run as RunDiff baseline" saved that run | pass |
| 17 | Shortcut assigned as a user would (`commands.update`, Alt+Shift+Y; the add-on ships none by default): registered in the browser window; pressing it opened the panel and analyzed the run | pass |

How the result was reached:
- **First full run of the 12 original scenarios:** 11 of 12 passed. Scenario 7 failed because the test clicked while GitHub's smooth scrolling was still moving the page. After the test was changed to scroll instantly, it passed.
- **Full run of all 17:** 15 passed. Scenarios 8 and 14 failed in the test's own link clicks: the Code tab selector did not match, and GitHub swapped the run list after the click target had been found. After those fixes, 8 and 14 were run again without the analysis scenarios (no API requests needed) and passed, with the pointer on the link.
- **Rate limit:** one run in between hit the anonymous limit, spent by repeated runs. The panel showed "GitHub API limit reached" with the reset time, which is the intended behavior.
- **Extension changes:** none were needed for Firefox.
- **Scenario 17:** the result is kept as a screenshot, because Marionette cannot read inside the panel's closed shadow root.

Not repeated in Firefox from the Chrome list: the simulated offline mode, Previous success and Swap, extension reload, and the performance measurements.

## Known limitations of the checks

- Headless browsers on one Windows machine; no macOS or Linux run. Firefox was run headless only, as a temporary add-on (not signed by Mozilla).
- Signed-out GitHub only. Signed-in pages may differ in markup; the extension does not use the sign-in either way.
- Most data came through the `gh` replay; only scenarios 1, 5, 6 were run against the live anonymous API.
- Screen readers were not run; the panel's roles, labels, `aria-live` messages, and the chart's text summary are checked in unit tests only.
