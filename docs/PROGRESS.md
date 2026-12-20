# RunDiff progress

Newest first. Each entry says what is verified, not what is planned.

## 2026-12-20 · RunDiff Action 1.1.0 on the Marketplace

- The owner published the `v1.1.0` release (tag on `21a1c0a`) to the GitHub Marketplace. The listing [RunDiff timing summary](https://github.com/marketplace/actions/rundiff-timing-summary) shows v1.1.0 as Latest. README, ACTION.md, INSTALL.md, the examples, and this repository's RunDiff workflow pin `21a1c0a` ([PR 59](https://github.com/ikooq/rundiff/pull/59)); the first RunDiff run on `main` with that pin, [50598916998](https://github.com/ikooq/rundiff/actions/runs/50598916998), succeeded.

## 2026-12-20 · v1.1.0: runner label warning ([PR 58](https://github.com/ikooq/rundiff/pull/58))

- From feedback in a GitHub community discussion: a job that moved from `macos-14` to `macos-15` looked like a plain slowdown. RunDiff now warns, beside the job and in the warnings, when a job's `runs-on` labels differ from the baseline or earlier runs. Times are unchanged. The extension is paused and unchanged; its next build gets the warning and Markdown, but not the badge in its own job list.
- [Checks](https://github.com/ikooq/rundiff/actions/runs/50596065976) and [Pages](https://github.com/ikooq/rundiff/actions/runs/50596065986) passed on merge commit `e37d2a5` ([PR 58](https://github.com/ikooq/rundiff/pull/58)); 436 tests. Checked on the public demo with real rust-analyzer runs, in pair and history modes, at desktop width and 375 px. The Action pin in the docs stays at `v1.0.0`.

## 2026-12-18 · RunDiff Action 1.0.0 on the Marketplace

- The owner published the `v1.0.0` release (tag on `0e4169d`) to the GitHub Marketplace. The release is no longer a draft and is marked Latest. The listing [RunDiff timing summary](https://github.com/marketplace/actions/rundiff-timing-summary) loads, and a Marketplace search for "rundiff" finds it.

## 2026-12-18 · docs follow the v1.0.0 tag

- The owner tagged `v1.0.0` on `0e4169d` and recorded the three-repository check (PR 53). The pins in README, ACTION.md, INSTALL.md, the examples, and this repository's RunDiff workflow moved from `ac7578d` (v0.26.1) to `0e4169d`, the commit the three repositories ran. "Preview" was dropped for the Action, and `package.json` reads 1.0.0. The tag itself was not moved, so the files inside it still say 0.28.0 and preview. The Marketplace listing is the owner's step.

## 2026-12-18 · private vulnerability reporting on

- At the owner's request, private vulnerability reporting was turned on for the repository; `GET /repos/ikooq/rundiff/private-vulnerability-reporting` returns `enabled: true`. SECURITY.md now points to it.

## 2026-12-18 · screen reader check by the owner

- The owner ran Windows Narrator on the public demo through the start screen, a history, the replay, and an error, and reported no problem. The v1.0 accessibility criterion is met for Narrator; other screen readers were not tried ([VALIDATION.md](VALIDATION.md), [V1-CHECKLIST.md](V1-CHECKLIST.md)).

## 2026-12-18 · public runs checked again on current code ([PR 51](https://github.com/ikooq/rundiff/pull/51))

- The public-run check now runs the shared analysis path and checks the default budget. On the 110 runs of 2026-12-15, at `72d6d50`, there was no unexplained result. Five network gaps gave results when analyzed again. The two exceeded budgets are real increases. See [PUBLIC-RUNS.md](PUBLIC-RUNS.md) and [V1-CHECKLIST.md](V1-CHECKLIST.md).
- Merged as `6d6ff16` after PR 42 (README for the extension 0.7.1) landed on `main`; [Checks](https://github.com/ikooq/rundiff/actions/runs/50301193653) and [Pages](https://github.com/ikooq/rundiff/actions/runs/50301193637) passed, 427 tests.

## 2026-12-18 · v1.0 release candidate materials, docs only ([PR 50](https://github.com/ikooq/rundiff/pull/50))

- [V1-CHECKLIST.md](V1-CHECKLIST.md): each v1.0 criterion and Marketplace item, with its status and who can close it. Not met: three real repositories (owner), a real screen reader, the public-run check repeated on current code. Owner decisions: 2FA, the version-tag policy, publishing.
- Example workflows in [docs/examples](examples/) are tested against `action.yml`. A real job summary from the current code, a root `SECURITY.md`, and an `action.yml` description that names the budget (111 characters). No release: no behaviour changed.
- Merged as `d844861`; [Checks](https://github.com/ikooq/rundiff/actions/runs/50293914288) and [Pages](https://github.com/ikooq/rundiff/actions/runs/50293914151) passed.

## 2026-12-18 · v0.28.0 a lighter first screen and a page for every product ([PR 49](https://github.com/ikooq/rundiff/pull/49))

- An audit of the first screen counted 11 controls under the heading before any result, 4 of them disabled actions on a result. Those actions now appear with a result. The main button reads **Analyze run**. A **Get RunDiff** link opens [INSTALL.md](INSTALL.md), which covers the web app, the extension, the Action, and the command line (AUDIT UX).
- Checked in the browser at desktop width and 390 px, with the keyboard. 423 tests pass.
- Merged as `0aff0d8`; [Checks](https://github.com/ikooq/rundiff/actions/runs/50292513903) and [Pages](https://github.com/ikooq/rundiff/actions/runs/50292513968) passed, and the public demo was checked at desktop width and 390 px.

## 2026-12-18 · v0.27.0 command line, preview ([PR 48](https://github.com/ikooq/rundiff/pull/48))

- `node scripts/rundiff.js history|analyze|compare` gives the web app's analysis, the matrix warning, and the performance budget as text, JSON, Markdown, or HTML. Results go to stdout and messages to stderr. Exit codes: 0, 1 (budget exceeded with `--fail-on-regression`), 2 (usage), 3 (unavailable). No token is needed for public runs; a token goes to api.github.com only. See [CLI.md](CLI.md).
- 11 tests, including the real entry point in a child process. Checked on real rust-analyzer and RunDiff runs. 422 tests pass.
- Merged as `27f0602`; [Checks](https://github.com/ikooq/rundiff/actions/runs/50286299570) and [Pages](https://github.com/ikooq/rundiff/actions/runs/50286299751) passed, and the CLI was run on `main` after the merge.

## 2026-12-18 · v0.26.1 performance budgets in the Action ([PR 46](https://github.com/ikooq/rundiff/pull/46))

- The Action judges a budget on every analysis, with new inputs, the outputs `change-percent`, `sample-count`, and `budget-result`, and a summary section. It fails only with `fail-on-regression: 'true'`. When GitHub cannot be read it now passes with a warning and `result=unavailable` unless `on-unavailable: fail`; setup errors still fail.
- Checked on a real runner in the Checks `action` job, including a step that must fail. Observed: a `workflow_run` check attaches to the latest commit of `main`, not to a pull request, so it cannot be a required check for pull requests. 411 tests pass. See [ACTION.md](ACTION.md#performance-budget).
- Merged as `ac7578d`. [Checks](https://github.com/ikooq/rundiff/actions/runs/50283134702) and [Pages](https://github.com/ikooq/rundiff/actions/runs/50283134644) passed; the action ran on a real runner on the merge commit. This repository's own workflow still pins v0.20.1.
- The pin moved to `ac7578d` in [PR 47](https://github.com/ikooq/rundiff/pull/47) (merge `97bd829`). The next Checks run on `main` ([50284027054](https://github.com/ikooq/rundiff/actions/runs/50284027054)) started RunDiff through `workflow_run` ([50284095883](https://github.com/ikooq/rundiff/actions/runs/50284095883)). That run downloaded `ikooq/rundiff@ac7578d…`, used the default budget (25 %, 30 s, 3 samples, fail-on-regression false, on-unavailable warn), succeeded, and logged `candidate 22000 ms, baseline 24000 ms, change -2000 ms. Performance budget: Within budget.`

## 2026-12-18 · v0.26.0 performance budgets, preview ([PR 44](https://github.com/ikooq/rundiff/pull/44))

- `src/core/budgets.js` judges a history or a two-run comparison against a budget, with five results: within budget, exceeded, not enough data, not comparable, unavailable. It never treats an unknown time as 0, never divides by zero, and never blocks anything unless `failOnRegression` is chosen. A failed, cancelled, or rerun candidate, or another workflow, is not comparable.
- Shown on the page when the link carries a budget, and in the Markdown and HTML exports. The Action and the command line come next. 408 tests pass; mutations of the engine caught 16 of 16. See [VALIDATION.md](VALIDATION.md).
- Merged as `85e1bea` after PR 43 (`586a79d`). [Checks](https://github.com/ikooq/rundiff/actions/runs/50275675898) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/50275675908) passed, and a budget on a real rust-analyzer history was checked on the public demo at desktop width and 390 px.

## 2026-12-18 · v0.25.1 one analysis path and a parity test ([PR 43](https://github.com/ikooq/rundiff/pull/43))

- The web app and the Action compose results through `src/core/analysis.js`. A parity test runs the web app's path, the Action, and the extension on 10 shared scenarios and requires the same Markdown and numbers; see [COMPATIBILITY.md](COMPATIBILITY.md).
- From the extension's proposals: errors carry `advice` apart from the message, and link parsing and the example check no longer pull in the REST client or example data.
- 389 tests pass with the extension 0.7.0 merged; the extension builds, checks, and packages. Mutations caught: 6 of 6.

## 2026-12-16 · browser extension 0.4.0 in the repository ([PR 36](https://github.com/ikooq/rundiff/pull/36)), not published

- `extension/` holds a Manifest V3 extension for Chrome, Edge, and Firefox that adds **Analyze with RunDiff** to GitHub Actions run pages and reuses the web app's analysis in `src/`; `docs/extension/` holds its docs, privacy policy, and store drafts. Nothing is submitted to a store, and the web app is unchanged.
- Reviewed before merge: a race on the worker port, where two quick requests could leave the panel loading, was fixed in the PR, with three tests that fail on the old worker. Merged with main, 371 tests pass, and the extension build is reproducible (80 files). This review did not run the extension in a browser; the checks its session ran are in [docs/extension/VALIDATION.md](extension/VALIDATION.md). It does not have the v0.25.0 matrix check.
- Merged as `fbc55f0`. [Checks](https://github.com/ikooq/rundiff/actions/runs/49772662440) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49772662380) passed; the public demo still serves asset version `68e8b12abf06`, without `extension/`.

## 2026-12-16 · v0.25.0 matrix values a job name hides ([PR 37](https://github.com/ikooq/rundiff/pull/37))

- A matched job named from only some of its matrix values is checked against the workflow file at each run's commit, and a warning names the values that differ (AUDIT A21). The page now also connects to raw.githubusercontent.com.
- Measured first on 692 workflow files in 52 public repositories, then on real rust-analyzer runs in the pair, history, and replay views. 307 tests pass; mutations caught 24 of 24. See [VALIDATION.md](VALIDATION.md).
- Merged as `cfe6c89`. [Checks](https://github.com/ikooq/rundiff/actions/runs/49742239547) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49742239579) passed, and the rust-analyzer pair was opened on the public demo at desktop width and 390 px.

## 2026-12-16 · growth research and launch drafts ([PR 34](https://github.com/ikooq/rundiff/pull/34)), docs only

- `docs/growth/` holds the audience research, positioning, six cases on public runs with screenshots, metrics, and the publication package the owner approves item by item; `docs/launch/` holds the drafts and platform rules. README links the six cases beside the four verified ones. No code changed, so no release.

## 2026-12-16 · v0.24.1 link preview and a clearer rate-limit error ([PR 35](https://github.com/ikooq/rundiff/pull/35))

- From the growth review: a shared link shows a card, the page says what it is without JavaScript, and an **Investigation feedback** issue template asks what people still opened GitHub for.
- A spent anonymous quota now says it is shared on the network, and makes the offline example the main action (AUDIT UX). 279 tests pass; see [VALIDATION.md](VALIDATION.md).
- Merged as `5f3bec0`. [Checks](https://github.com/ikooq/rundiff/actions/runs/49730792947) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49730792911) passed, and the public demo was checked at desktop width and 390 px.

## 2026-12-16 · v0.24.0 cache step ([PR 33](https://github.com/ikooq/rundiff/pull/33))

- **What stands out** notes a cache step that took almost no time on one side and a while on the other, as something to check in its log, not a cause.
- Checked on 153 public runs in 17 repositories and against job logs: 43 notes, and in 42 of 42 readable logs the step had found no cache. 277 tests pass. See [VALIDATION.md](VALIDATION.md).
- Merged as `9992e90`. [Checks](https://github.com/ikooq/rundiff/actions/runs/49727810884) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49727810807) passed, and the elastic-agent history was opened on the public demo at desktop width and 390 px.

## 2026-12-16 · v0.23.0 history names the step ([PR 32](https://github.com/ikooq/rundiff/pull/32))

- A history's **What stands out** now names the step that differs most from its own median, as a two-run comparison did (AUDIT A20). Found by checking RunDiff on real slowdowns from public issues.
- 273 tests pass. Checked on four real runs and in the browser; see [VALIDATION.md](VALIDATION.md).
- Merged as `a8c9699`. [Checks](https://github.com/ikooq/rundiff/actions/runs/49722101607) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49722101620) passed, and a history link was opened on the public demo at desktop width and 390 px.

## 2026-12-16 · v0.22.4 run cache bounded by size ([PR 31](https://github.com/ikooq/rundiff/pull/31), not released)

- Measured the run cache (AUDIT code risk): about 300 bytes per job or step, so the 90 entries it allowed could hold 483 MB of runs at the per-run limit. It now also keeps at most 140,000 jobs and steps (seven such runs, 36.7 MB), enough for a history and the next run's.
- 270 tests pass. Checked in the browser against a simulated GitHub; see [VALIDATION.md](VALIDATION.md) and [PERFORMANCE.md](PERFORMANCE.md).
- Merged as `0f73686`. [Checks](https://github.com/ikooq/rundiff/actions/runs/49635485978) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49635486442) passed, and the public demo was checked against a simulated GitHub and one real run. No tag or release, at the owner's choice.

## 2026-12-16 · v0.22.3 share links say what they do ([PR 30](https://github.com/ikooq/rundiff/pull/30))

- A run share link now says under the field that nothing is requested from GitHub until the reader chooses to analyze, and **Copy share link** has a hint that says why it is disabled or what its link holds (AUDIT UX). A copy that worked is no longer shown in red (AUDIT A19).
- 266 tests pass. Checked in the browser at desktop width and 320 px in both themes; see [VALIDATION.md](VALIDATION.md).
- Merged as `5d9078a`. [Checks](https://github.com/ikooq/rundiff/actions/runs/49631522181) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49631522148) passed, and a share link was opened on the public demo at desktop width and 390 px.

## 2026-12-16 · v0.22.2 failures named by kind ([PR 29](https://github.com/ikooq/rundiff/pull/29))

- The reason an earlier run did not load comes from the error's kind, not its wording (AUDIT code risk). Doing so found AUDIT A18: a run with more than 20,000 jobs and steps read every job page, then was refused in words about a snapshot, or listed as unreachable in a history. It now stops at the page that passes the limit and says so.
- 262 tests pass. Checked in the browser with a simulated GitHub and one live history; see [VALIDATION.md](VALIDATION.md).
- Merged as `e2a23e0`. [Checks](https://github.com/ikooq/rundiff/actions/runs/49626953133) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49626953111) passed, and the reasons were checked on the public demo with a simulated GitHub and one live run.

## 2026-12-16 · v0.22.1 keyboard focus and accessibility check ([PR 28](https://github.com/ikooq/rundiff/pull/28))

- Every view was measured at 320 px and at desktop width in both themes, and walked with the keyboard. Fixed what it found: focus no longer falls to the page while an analysis loads (AUDIT A14), the replay's lists have a visible focus ring in the light theme (A15), an ignored label is gone (A16), and the image checkbox is a larger target (A17).
- 259 tests pass. Not checked with a real screen reader; see [VALIDATION.md](VALIDATION.md).
- Merged as `1735f10`. [Checks](https://github.com/ikooq/rundiff/actions/runs/49624304447) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49624304395) passed, and the focus and the ring were checked on the public demo at desktop width and 390 px.

## 2026-12-15 · v0.22.0 checked on 110 public runs ([PR 26](https://github.com/ikooq/rundiff/pull/26), [PR 27](https://github.com/ikooq/rundiff/pull/27))

- `npm run validate:public` runs both analyses on recent public runs through `gh` and checks rows, durations, the replay, the exports, hidden names, and token-shaped text. On 110 runs from 22 repositories: 210 results, 10 refusals that say why, no unexplained error, which meets the v1.0 criterion of 100 runs across 15 repositories. See [PUBLIC-RUNS.md](PUBLIC-RUNS.md).
- Fixed from what it found: skipped jobs and steps are not warned about as unknown (up to 2,314 warnings on one page before), runs without jobs say why under **Why no job ran**, and what did not run shows a dash, **No jobs**, or **Every job skipped** instead of **Unknown** (AUDIT A10–A13).
- 254 tests pass. Checked in the browser on four of the runs, at desktop width and 390 px; see [VALIDATION.md](VALIDATION.md).
- Merged as `f7f00e9` ([PR 26](https://github.com/ikooq/rundiff/pull/26)); its [Checks](https://github.com/ikooq/rundiff/actions/runs/49618660509) passed, but **Publish demo** failed at `actions/configure-pages` with `Resource not accessible by integration` three times. The build job now also has `pages: read` ([PR 27](https://github.com/ikooq/rundiff/pull/27), merge commit `78877c3`), and [Checks](https://github.com/ikooq/rundiff/actions/runs/49619889869) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49619889927) passed. The public demo shows the change.

## 2026-12-15 · Views split out of app.js ([PR 25](https://github.com/ikooq/rundiff/pull/25))

- `src/ui/app.js` went from 1,628 to 796 lines. The history, jobs, and replay views, the shared result sections, and the URL checks are modules of their own (AUDIT code risks). Nothing on the page was meant to change.
- Five new tests build each view without `mountApp`; 241 tests pass. `npm test` now runs `test/**/*.test.js`. Every scenario that needs no network was rerun in the browser on the local server; see [VALIDATION.md](VALIDATION.md).
- Merged as `afcb7ac`. [Checks](https://github.com/ikooq/rundiff/actions/runs/49545806301) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49545806240) passed; the public demo serves the new modules at asset version `5f791319eed0`, and its offline examples and a live **Previous successful run** worked. No release: nothing on the page changed.

## 2026-12-15 · v0.21.0 replay zoom ([PR 24](https://github.com/ikooq/rundiff/pull/24))

- **Zoom** in the replay shows 2× to 16× of the shared ruler around the selected moment, never less than ten seconds. The visible part moves only when the line leaves it; cut bars fade at the edge, and jobs outside say when they ended or start. Playback crosses the visible part in 20 seconds at 1×.
- `src/ui/zoom.js` holds the window arithmetic; seven tests cover it, playback speed, and the page. 236 tests pass. Checked in the browser at desktop width and 390 px on the local server; see [VALIDATION.md](VALIDATION.md).
- Merged as `b290023`. [Checks](https://github.com/ikooq/rundiff/actions/runs/49541502142) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49541502066) passed, and the zoom worked on the public demo (asset version `b30f256d2f85`) at desktop width and 390 px. Released as v0.21.0.

## 2026-12-15 · Repository metrics script ([PR 23](https://github.com/ikooq/rundiff/pull/23))

- `npm run metrics` (`scripts/metrics.js`) reads stars, forks, 14-day traffic, issues and pull requests by others, releases, and mentions, workflows, and Pages links in other repositories, through `gh` with GET requests only. A count GitHub does not give is "not available", never 0. Seven tests cover counting, refusals, paging, escaping of outside names, and the repository argument.
- First run on ikooq/rundiff: 19 views by 5 unique visitors from 2026-11-30 to 2026-12-13, 408 clones by 152 cloners (mostly automated), 0 stars, 0 forks, nothing from others. Recorded in [METRICS.md](METRICS.md), with what the numbers cannot show and five questions worth measuring.
- Merged as `4c2eac3`; [Checks](https://github.com/ikooq/rundiff/actions/runs/49538470469) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49538470614) passed, and `npm run metrics` ran on `main`. The app did not change (the demo still serves `910247056814` with its policy), so there is no release.

## 2026-12-15 · v0.20.2 page policy on Pages ([PR 22](https://github.com/ikooq/rundiff/pull/22))

- `index.html` carries the local server's Content-Security-Policy in a `<meta>` element; `scripts/csp.js` holds it for both (AUDIT A9). Five tests keep the page, the build, and the header equal and refuse anything inline.
- Checked in a browser on the built site served without a header, as Pages serves it: the policy is in force, and every feature, including PNG export, import, and a live analysis, worked without a violation.
- Merged as `ff4da52`. CI, Pages publication, and the public check under the policy, with a live analysis, passed. Released as v0.20.2.

## 2026-12-15 · Handoff and browser checklist ([PR 21](https://github.com/ikooq/rundiff/pull/21))

- [BROWSER-CHECKLIST.md](BROWSER-CHECKLIST.md): 33 scenarios with steps, expected results, and whether each is real, offline, or mocked. All 33 passed on the public v0.20.1 demo; the local server passed the offline subset.
- Found: the public demo sends no Content-Security-Policy, while the local server does. Not a known hole (imported text is rendered with `textContent`); recorded for a decision.
- [HANDOFF.md](HANDOFF.md): current state, rules, layout, commands, the release routine, and what comes next.
- Merged as `28dbfc3`; [Checks](https://github.com/ikooq/rundiff/actions/runs/49531962498) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49531962274) passed. Documentation only: the demo still serves asset version `910247056814`, so there is no release.

## 2026-12-15 · v0.20.1 different-jobs wording ([PR 20](https://github.com/ikooq/rundiff/pull/20))

- The warning says it names only new jobs still running after the other side ended (AUDIT A8); the page section says that others are not listed. Checked with live run 49527622798 on the local server.
- The action pin in README, ACTION.md, and this repository's RunDiff workflow moved to `dd1ce9f`, whose `action` CI job passed.
- Merged as `5d22045`. CI, Pages publication, the `workflow_run` with the new pin, and the public check passed. Released as v0.20.1.

## 2026-12-15 · v0.20.0 GitHub Action preview ([PR 19](https://github.com/ikooq/rundiff/pull/19))

- Research with sources: [ACTION-RESEARCH.md](ACTION-RESEARCH.md). `node24`, `actions: read`, no build step, no checkout, escaped summary, nothing imported in the log.
- `action.yml` and `action/` reuse the web app's loaders and Markdown. Twelve tests cover inputs, the token boundary, workflow-command escaping, summaries, outputs, errors, and hostile names that grow when escaped.
- An independent review found no token leak and no way into the log; its eight smaller findings are fixed (see VALIDATION).
- A local run against ikooq/rundiff run 49522160226 (anonymous, 8 requests) wrote the expected summary and outputs.
- The `action` job passed on a real runner for `68f3974` and `167a7fb` (Node 22 and 24 tests too).
- `.github/workflows/rundiff.yml` runs the documented example on this repository's own Checks runs, pinned to `167a7fb`.
- Merged as `931c8fb`. CI, Pages publication, the first `workflow_run` summary on main, and the public check passed. Released as v0.20.0.
- Not done: Marketplace listing and a `v1` tag (wait for real repositories), GitHub Enterprise, runners behind a proxy. Found: the different-jobs warning names only jobs that ran past the earlier runs (AUDIT A8).

## 2026-12-15 · v0.19.0 sharing ([PR 18](https://github.com/ikooq/rundiff/pull/18))

- PNG and SVG images with hidden names, `?demo=` links, a Markdown summary that opens with a table and escapes only Markdown syntax (AUDIT A6). Checked on GitHub's renderer, in the browser, and under `/rundiff/`.
- Merged as `4898caa`; CI, Pages publication, and the public check passed. Released as v0.19.0.
- Not done: images in the light theme, hiding names in Markdown and HTML reports, replay zoom.

## 2026-12-15 · v0.18.1 spread wording ([PR 17](https://github.com/ikooq/rundiff/pull/17))

- AUDIT A7 fixed and checked on the real run that showed it.
- Merged as `10e8166`; CI, Pages publication, and the public check on the same run passed. Released as v0.18.1.

## 2026-12-15 · v0.18.0 redesign ([PR 16](https://github.com/ikooq/rundiff/pull/16))

- New first screen and three offline examples, dark and light themes, coverage beside the median (AUDIT A5), replay playback, skipped jobs labeled.
- Contrast test for both themes; checked from 320 to 1920 px; new screenshots.
- Merged as `fb0ec2d`; CI, Pages publication, and the public browser check passed. Released as v0.18.0.
- Not done: replay zoom and the rest of the `app.js` split. Found: AUDIT A7 (`0 ms` spread wording).

## 2026-12-15 · v0.17.0 investigation summary ([PR 15](https://github.com/ikooq/rundiff/pull/15))

- **What stands out** in the page, Markdown, and HTML, from the pure `src/core/investigation.js`.
- AUDIT A4 fixed: a run without jobs costs 2 requests.
- Checked on real public runs and in a browser at 390 px; performance recorded in [PERFORMANCE.md](PERFORMANCE.md).
- Merged as `c98d582`; CI, Pages publication, and the public browser check passed. Released as v0.17.0.

## 2026-12-15 · Market research

- [MARKET-RESEARCH.md](MARKET-RESEARCH.md): real questions, 15 alternatives, positioning, posting rules, list shortlist, topics, and growth tests without tracking. Desk research only; Reddit and Stack Overflow could not be opened.
- Nothing was posted, submitted, or changed in repository settings.

## 2026-12-15 · v0.16.0 reliable loading ([PR 13](https://github.com/ikooq/rundiff/pull/13))

- Audit written: [AUDIT.md](AUDIT.md); plan: [ROADMAP.md](ROADMAP.md).
- Partial history (AUDIT A1), run context (A2), loading stages with Cancel and Retry (A3): implemented with 20 new tests; 164 tests pass.
- Checked on real cli/cli runs with an authenticated read-only transport, and in a browser at 390 px on the local server.
- Merged as `d2a1803`; CI, Pages publication, and the public browser check passed. Released as v0.16.0.

## 2026-12-15 · v0.15.1 export durations

Merged and released; see [RELEASE.md](RELEASE.md) and [VALIDATION.md](VALIDATION.md).

## Earlier

Releases v0.1.0 to v0.15.0 are described in [RELEASE.md](RELEASE.md).
