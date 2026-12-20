# RunDiff validation record

## Runner label warning on the public demo — 2026-12-20

- After [PR 58](https://github.com/ikooq/rundiff/pull/58) merged as `e37d2a5`, Pages served assets `3c8c98056429`; `runner.js`, `compare.js`, and `jobs-view.js` matched the merge commit apart from the `?v=` import suffixes.
- Two runs, [rust-analyzer 41257001362](https://github.com/rust-lang/rust-analyzer/actions/runs/41257001362) → [41367183126](https://github.com/rust-lang/rust-analyzer/actions/runs/41367183126): both `dist (…-apple-darwin)` jobs carry **Runner macos-14 → macos-15**, and the warnings list "Runner labels changed: … Their times may not be comparable; RunDiff shows them as measured." At desktop width and at 375 px, no element is wider than the page.
- History of 41367183126 at 375 px: the same two job cards carry **Runner macos-14 → macos-15 in 5 of 5 earlier runs**, and the warning repeats it.
- Run in the app's built-in browser by agent 1, against the real GitHub API without a token.

## Action candidate in three repositories — 2026-12-18

The owner approved manual workflows in three other public repositories under the same account. These runs test cross-repository use, not adoption by independent maintainers. Each workflow used only `actions: read`, no checkout, and the exact RunDiff commit `0e4169d718b3779e381fe2e2e1328872ffa3eeda`. Each verified that `result` was `compared` and `change-ms` was an integer. The jobs run only on manual dispatch.

| RunDiff job | CI run analyzed | Earlier success | Candidate | Change |
| --- | --- | ---: | ---: | ---: |
| [focal](https://github.com/ikooq/focal/actions/runs/50314479509) | [45846929194](https://github.com/ikooq/focal/actions/runs/45846929194) | 166 s | 183 s | +17 s |
| [oqulens](https://github.com/ikooq/oqulens/actions/runs/50314490875) | [45853700336](https://github.com/ikooq/oqulens/actions/runs/45853700336) | 44 s | 35 s | −9 s |
| [hadzar](https://github.com/ikooq/hadzar/actions/runs/50314502197) | [45743835518](https://github.com/ikooq/hadzar/actions/runs/45743835518) | 52 s | 52 s | 0 s |

All three comparisons used the previous successful run with a minimum sample count of one. All three reported "Within budget".

The same commit passed 430 tests and the web and extension builds. The public validation script repeated the [sample](PUBLIC-RUNS.md) of 110 runs in 22 repositories with four concurrent checks. History returned 110 results. Previous success returned 100 results and 10 explained refusals. Neither mode had any timeouts, rate-limit stops or unexplained errors.

## Screen reader — 2026-12-18

- The owner ran Windows Narrator on the public demo, https://ikooq.github.io/rundiff/ (v0.28.0, assets `d04223e3f9bb`), and reported that it read everything and found no problem. The steps followed were the ones agent 1 gave:
  1. Tab through the start screen: **Get RunDiff**, the examples, the **Candidate URL** field, and **Analyze run** should each have a clear name.
  2. **Five-run history**: the result is announced; then move through it by headings.
  3. **Slower run**: the replay's **Play**, **Speed**, and **Zoom**.
  4. An invalid link and **Analyze run**: the error is read.
- Reported by the owner; agent 1 could not hear Narrator or drive the browser, so this record is the owner's result, not agent 1's. Only Narrator was used: not NVDA, JAWS, or VoiceOver, and not on a phone.

## Public runs on current code — 2026-12-18

- `scripts/validate-public.js` uses `analyzePair` and `analyzeLoadedHistory` and the default budget. `checkBudget` is tested in `test/integration/validate-public.test.js`.
- `npm run validate:public -- --urls work/public-validation/sample.txt` on `72d6d50`:
  - previous: 97 results, 13 refused;
  - history: 108 results, 2 refused;
  - 0 unexplained, 0 timeouts.
- The 5 refusals for "Could not reach GitHub" were analyzed again with `--urls work/public-validation/network-retry.txt`: 5 of 5 results in both modes, 0 unexplained. Details: [PUBLIC-RUNS.md](PUBLIC-RUNS.md).

## v1.0 release candidate materials — 2026-12-18

- `test/integration/action-examples.test.js` (3 tests):
  - the three example workflows parse with RunDiff's YAML reader, ask only for `actions: read`, avoid checkout, secrets, and `pull_request_target`, pin a full SHA, use only inputs that `action.yml` declares, and time out within 10 minutes;
  - README, ACTION.md, INSTALL.md, the examples, and `rundiff.yml` pin one and the same commit;
  - `action.yml` has its name, a description of 111 characters (under 125), branding, `node24`, and a description for every input and output.
- `docs/examples/job-summary.md`: `runAction` from `main` `23b0b79` run locally with the owner's `gh` token, which was not printed, on Checks run 50292513903 in history mode with the default budget. Exit 0. Outputs `result=compared`, `candidate-ms=24000`, `baseline-ms=36000`, `change-ms=-12000`, `change-percent=-33.3`, `sample-count=5`, `budget-result=within_budget`. Not run on a runner; the same code runs on the runner in the Checks `action` job.
- 426 tests pass.

## First screen and install page — 2026-12-18

- Audit at desktop width, before any result, counting the controls below the heading and above the fold:
  - 3 examples, 3 modes, the URL field and its help, **Analyze history**, **Try history example**, and **Copy share link**;
  - plus **Copy Markdown summary** and **Export report**, both disabled;
  - and below the fold the disabled PNG and SVG downloads with their checkbox.
- After the change, in the local server:
  - none of the result actions is shown before a result. **Copy share link** stays: it shares a filled-in link and says why when it cannot;
  - after the offline **Five-run history**, all eight actions are shown and enabled;
  - at 390 px no element is wider than the page; the header wraps to two lines; the URL field stays on the first screen;
  - with the real keyboard, Tab reaches **Get RunDiff** third, then the URL field and **Analyze run**.
- `test/ui/history.test.js`: the actions are hidden before a result, shown with it, and hidden again when it is cleared; the main button reads **Analyze run**. 423 tests pass.
- Not checked: a real screen reader.
- Merged as `0aff0d8`; [Checks](https://github.com/ikooq/rundiff/actions/runs/50292513903) and [Pages](https://github.com/ikooq/rundiff/actions/runs/50292513968) passed. On the public demo all scripts and styles carry version `d04223e3f9bb`. **Analyze run** is the main button, **Export report** and **Copy Markdown summary** are hidden before a result and shown after the offline **Five-run history** (no request), **Get RunDiff** opens docs/INSTALL.md (200 on GitHub), and at 390 px no element is wider than the page.

## Command line — 2026-12-18

- `test/integration/cli.test.js`, 11 tests:
  - commands, formats, and budget flags, and 12 kinds of command-line mistake;
  - text with colour only on a terminal and without `NO_COLOR`;
  - JSON alone on stdout, with unknown values as `null`;
  - Markdown and HTML with the budget;
  - snapshot files: offline (no request), missing, invalid JSON, not a snapshot, over 10 MiB;
  - exit codes 0, 1, and 3;
  - `--output`: an existing file refused before any request, `--force`;
  - a token only to api.github.com, never to raw.githubusercontent.com or another host, never in output;
  - names with terminal escape codes printed without control characters;
  - the matrix warning;
  - the real entry point in a child process: `--help`, `--version`, usage error on stderr with exit 2, a file comparison with `--fail-on-regression` (exit 1), and a second write refused (exit 2).
- Real runs, anonymous:
  - `history` of [rust-analyzer 41552608051](https://github.com/rust-lang/rust-analyzer/actions/runs/41552608051) gave the web app's result: 24 m 54 s against a 25 m 40 s median, −46 s (−3%), within budget;
  - `analyze` of 41367183126 chose 41257001362 and wrote Markdown with the matrix warning (os: macos-14 → macos-15);
  - `compare` of the same two runs as JSON on stdout: 1,580,000 against 1,540,000 ms, within budget, with that warning, and nothing on stderr;
  - `history --format html` of RunDiff's Checks run 50284027054 wrote a report with **Performance budget: Within budget** and no script.
- Platforms: Windows locally, and Linux in CI through `npm test` on Node 22 and 24. Not run on macOS.
- Merged as `27f0602`; [Checks](https://github.com/ikooq/rundiff/actions/runs/50286299570) and [Pages](https://github.com/ikooq/rundiff/actions/runs/50286299751) passed. On `main` after the merge, `node scripts/rundiff.js --version` printed 0.27.0. `history` of that merge commit's own Checks run as JSON gave 36 s against a median of 32 s from 2 timed earlier runs, so **Not enough data** for the default 3, exit 0. The web app is unchanged (assets `de651b9c9f82`), and Pages does not serve `scripts/`.

## Performance budgets in the Action — 2026-12-18

- `test/action/action.test.js`, 15 tests:
  - the budget inputs, defaults, empty values, and refusal before any request;
  - outputs in each mode;
  - an exceeded budget: a warning by default, and exit 1 after the summary and outputs with fail-on-regression;
  - a failed run is not comparable, so it never fails the budget;
  - 503 and 429 are unavailable: exit 0 with a warning, or 1 with `on-unavailable: fail`;
  - a 404 is still a setup error.
- The parity test now judges the web app's result with the Action's default budget and requires the same summary and `budget-result` in all 10 scenarios.
- The Checks `action` job runs the action from each commit on a real runner against run 49522160226: history (5 samples), previous (`insufficient_data`), a one-second `max-duration-seconds` (`budget_exceeded`, step passes), and the same with `fail-on-regression: 'true'` (the step must fail; checked with `continue-on-error` and `steps.failing.outcome`).
- `workflow_run` and required checks, observed in this repository on 2026-12-18:
  - the check runs of PR 44's head commit `63fb1a2` list only test (22), test (24), and action;
  - the RunDiff `summary` runs are on `main` commits (`69485f6`, `756ad39`).
- GitHub's documentation (metadata syntax, workflow commands, events, protected branches, Marketplace publishing), read on 2026-12-18:
  - confirms `node24`, `INPUT_<NAME>` with hyphens kept, the `GITHUB_OUTPUT` format, `::warning`/`::error` with `title`, and that `workflow_run` workflows run from the default branch;
  - does not say whether a `workflow_run` check can be required.
- `npm test` 411/411.
- Merged as `ac7578d` ([PR 46](https://github.com/ikooq/rundiff/pull/46)); [Checks](https://github.com/ikooq/rundiff/actions/runs/50283134702) and [Pages](https://github.com/ikooq/rundiff/actions/runs/50283134644) passed. On the merge commit the Checks `action` job ran the action on a real runner: history Within budget (13 s against a 13 s median), previous Not enough data, a 1 s `max-duration-seconds` a warning ("Elapsed time: 13 s against a limit of 1 s."), and the same with `fail-on-regression` a failed step. The web app is unchanged (assets still `de651b9c9f82`, files match the commit). A `workflow_run` with this code needs the pin in `rundiff.yml` moved, which is not done yet.
- The pin moved to `ac7578d` in [PR 47](https://github.com/ikooq/rundiff/pull/47) (merge `97bd829`). The next Checks run on `main` ([50284027054](https://github.com/ikooq/rundiff/actions/runs/50284027054)) started RunDiff through `workflow_run` ([50284095883](https://github.com/ikooq/rundiff/actions/runs/50284095883)). That run downloaded `ikooq/rundiff@ac7578d…`, used the default budget (25 %, 30 s, 3 samples, fail-on-regression false, on-unavailable warn), succeeded, and logged `candidate 22000 ms, baseline 24000 ms, change -2000 ms. Performance budget: Within budget.`

## Performance budgets — 2026-12-18

- `test/core/budgets.test.js` covers the engine. Cases:
  - settings: defaults, strings, empty values, and invalid or unknown keys;
  - increases over one limit only, exactly at either limit, and faster runs;
  - failing only on request; too few timed earlier runs; unknown times;
  - failed, cancelled, rerun, and different-workflow runs;
  - a pair counted as one sample; a zero baseline; the maximum duration; warnings; unavailable; and a JSON round trip.
- Mutations of `src/core/budgets.js` caught: 16 of 16. Two survived at first; boundary cases for each limit alone were added.
- `test/integration/budget-render.test.js`:
  - Markdown and HTML show Unknown, never 0;
  - imported text is escaped in both;
  - exports carry the section only with a budget;
  - link parameters are read and checked.
- `test/ui/history.test.js`: the section in history and pair results, and none without a budget.
- Local server in the browser:
  - `?max-increase-percent=25&min-increase-seconds=30&minimum-samples=3` with the offline **Five-run history** showed **Performance budget: Budget exceeded**, 8 m against 4 m 20 s, +3 m 40 s (+84.6%), 5 timed earlier runs, and no request;
  - at 390 px no element was wider than the page;
  - `?minimum-samples=9` showed the notice `The budget in this link cannot be used: minimum-samples must be a whole number from 1 to 5…`.
- `npm test` 408/408; the extension builds and checks, and its 70 tests pass. It imports the Markdown module, which now imports the engine.

- Merged as `85e1bea` ([PR 44](https://github.com/ikooq/rundiff/pull/44)); [Checks](https://github.com/ikooq/rundiff/actions/runs/50275675898) and [Pages](https://github.com/ikooq/rundiff/actions/runs/50275675908) passed. Public check, anonymous: all 3 entry assets carry version `de651b9c9f82`, and the published `budgets.js`, `analysis.js`, `budget-params.js`, and `main.js` match the merge commit. The history of [rust-analyzer 41552608051](https://github.com/rust-lang/rust-analyzer/actions/runs/41552608051) with `max-increase-percent=10&min-increase-seconds=30&minimum-samples=3` requested nothing until **Analyze history**, then 14 requests (9 API, 5 workflow files), and showed **Performance budget: Within budget**: 24 m 54 s against a median of 25 m 40 s, −46 s (−3%), 5 timed earlier runs. At 390 px no element wider than the page.

## One analysis path and a parity test — 2026-12-18

- `test/integration/compatibility.test.js`, 10 scenarios on one GitHub double (`test/fixtures/compat/github.js`, made-up data):
  - slower, failed, partial rerun, cancelled, unknown timing, jobs in one run only, default-branch fallback, few or no earlier runs, two workflows with one name, matrix warning;
  - each in history and previous-success mode where it applies.
- The web app's path, the Action's `analyze()`, and the extension's `runAnalysis()` gave the same Markdown (the Action's after `forAction`) and the same numbers in all 10. Unknown times stayed empty, never 0.
- Mutations caught: 6 of 6. They dropped the Action's search note, swapped an Action output, dropped the excluded-rerun count or the search note from the shared path, dropped the advice in `messageWithAdvice`, and dropped the rate-limit advice.
- Pinned Action v0.20.1 against the current `action/run.js` on the same fixtures: the same numbers and outputs. Only the history line for a changed job differs: the current one adds `most in step "Run tests" +1 m (+60%)` (v0.23.0).
- Extension content script, 0.7.0:
  - 120,996 bytes after this change; the example data is no longer in it.
  - With `extension/shared/urls.js` importing `parseRunUrl` from `src/github/run-url.js` (measured locally, not committed), 99,204 bytes, and 70 of 70 extension tests passed.
- After merging `main` with the extension 0.7.0:
  - `npm test` 389 of 389, `npm run check` 140 files, `npm run build`;
  - `node extension/scripts/build.js`, `check.js` (31 files), and `package.js` (two 0.7.0 ZIPs) passed.

## Matrix values a job name hides — 2026-12-16

- Asked for after the public-run checks: jobs match by full name, and a name made from some matrix values hides the rest.
- How GitHub names matrix jobs, checked on public runs: a job with no name, or a name without a matrix expression, gets every matrix value appended in parentheses, keys from `include` too (`Test setup-python (ubuntu-24.04-arm)`), so a change shows in the name. A name with `${{ matrix.… }}` gets nothing appended. A skipped job keeps the unexpanded name.
- Survey, read-only `gh api`: 692 workflow files from 52 public repositories, all read by the new reader. Of 423 matrix jobs, 128 have no name and 76 a fixed one (every value appended), 130 are named from every value, 65 from only some (the case for this warning), 21 have a matrix computed when the run starts, and 3 are named from other expressions.
- Predicted names against real runs: in 82 job definitions with a push or scheduled run, every predicted name was among the run's jobs; in 12, none was. Their causes are now left out (an expression in the matrix values, a job that calls a reusable workflow) or leave nothing to compare (a skipped job). No definition had some names right and others wrong. A second pass that also used pull request runs found 94 complete and 40 with none; three of those 40 (nushell, deno, elastic-agent) were checked again on their latest push run, which has every predicted name.
- Hidden values that changed under the same name, from the files' history: rust-analyzer `dist (aarch64-apple-darwin)` os macos-14 → macos-15, and allocator system → jemalloc for its Linux targets; home-assistant wheels ubuntu-24.04-arm → ubuntu-26.04-arm; biome `Package darwin-arm64` depot-macos-14 → depot-macos-latest; prettier `Test with npm` node 20 → 22.
- RunDiff's loaders on real runs, in Node: **Previous successful run** for [rust-analyzer 41367183126](https://github.com/rust-lang/rust-analyzer/actions/runs/41367183126) chose 41257001362 and warned `os: macos-14 → macos-15` for `dist (aarch64-apple-darwin)` and `dist (x86_64-apple-darwin)`, with 4 API requests and 2 files. The history of [41552608051](https://github.com/rust-lang/rust-analyzer/actions/runs/41552608051) named 5 jobs, `dist (aarch64-apple-darwin)` in 4 of 5 earlier runs and `dist (aarch64-unknown-linux-gnu)` (allocator) in 5 of 5, with 9 API requests and 5 files, because two earlier runs share a commit. Reading the files took 1.0 s.
- Local server in the browser, anonymous: the same pair showed the warning first after 4 API and 2 file requests, the candidate's file first; the history showed it under **Read before sharing** after 9 and 5; **Replay** against 41367183126 showed its own warning (3 jobs) with no new request. Both offline examples made no request at all. At 390 px no element was wider than the page.
- Tests: 307 pass (28 new). Mutations caught: 24 of 24; of four that first survived, three led to new tests and one to removing a line that changed nothing. A check that fails for any reason but cancelling gives no warning and does not stop the analysis.
- Speed: reading all 692 files and predicting their names took 86 ms in total, 6.6 ms for the slowest; a 354 KiB file with 2,000 matrix jobs took 37 ms.
- Not checked on real runs: `workflow_dispatch` and `merge_group` triggers, which follow the same rule as `push`.
- Merged as `cfe6c89` ([PR 37](https://github.com/ikooq/rundiff/pull/37)); [Checks](https://github.com/ikooq/rundiff/actions/runs/49742239547) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49742239579) passed. Public check, anonymous: all 36 scripts and styles carry version `68e8b12abf06`, the page's policy lists `https://raw.githubusercontent.com` under `connect-src`, and the published `matrix.js`, `workflow-yaml.js`, `workflow-file.js`, and `main.js` match the merge commit. The rust-analyzer pair link (41257001362 → 41367183126) requested nothing until **Compare runs**, then 4 API requests and 2 workflow files, and showed `The workflow file at each run's commit gives 2 jobs different matrix values…` (os: macos-14 → macos-15) as its only warning. The offline history example requested nothing. At 390 px no element wider than the page.

## Link preview and rate-limit error — 2026-12-16

- Proposed by the growth session after its repository and SEO audit, which the owner approved; the card image is its `og-card-1200x630.png`, checked here: its numbers match the projectbluefin/server history checked for v0.23.0 (+4 h 24 m in one step).
- Tests: 279 pass (2 new, 3 extended): tags, an absolute card URL to a 1200 × 630 PNG in the repository that the build copies, `main` holding only `noscript`, the rate-limit wording, the primary offline button and its focus. Mutations caught: 8 of 8.
- `npm run build`: `dist/assets/og-card.png` (51,906 bytes) and the tags in `dist/index.html`; the local server serves the card as `image/png`.
- Local server in the browser, with GitHub's answer replaced in the page by a 403 with no remaining quota (simulated, no request left the page): one request, then the error says the quota is `shared by everyone on the same network or VPN`, **Try the offline example** is the primary button and has focus, **Retry** is secondary. Choosing the example opens the five-run history and the button turns secondary again. With JavaScript on, the page shows one `h1` and no `noscript` text.
- Merged as `5f3bec0` ([PR 35](https://github.com/ikooq/rundiff/pull/35)); [Checks](https://github.com/ikooq/rundiff/actions/runs/49730792947) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49730792911) passed. Public check: all 33 scripts and styles carry version `99383b6e750c`; the page served `RunDiff: compare GitHub Actions runs and find slow jobs and steps`, the canonical and card tags, and the card itself (`image/png`, 51,906 bytes); with JavaScript on it showed one `h1` and no `noscript` text; with GitHub's answer replaced in the page by a spent quota (simulated, no request left the page), the error said the quota is shared on the network and **Try the offline example** was the primary button and had focus. No horizontal overflow at 390 px. How a chat or social site renders the card was not checked.

## Cache step — 2026-12-16

- Asked for after the check of public slowdowns: in two of five, a cache that was not found was the real story, and people had counted cache hits by hand.
- Survey, read-only `gh api`: consecutive first-attempt runs of one workflow on the default branch, 153 runs in 17 public repositories with cache steps, 822 comparable cache steps. The rule (cache-named step, success in both runs, 2 s or less against 10 s or more) fired 43 times in 4 repositories (elastic/elastic-agent, nushell/nushell, tauri-apps/tauri, typst/typst) and never in the other 13.
- Each of those 43 was checked against both job logs, read as text and never run. Where the step took almost no time, the log said the cache was not found in 42 of 42 (one log had expired). Where it took longer, the cache was restored in 41 of 42; in one, a 30 s step also found nothing. The job took longer on the side without a cache in all 43, which RunDiff does not claim as a cause.
- The survey also showed names to leave out, now in tests: `Build dev cache`, `Generate Python cache key`, `Pre-cache Playwright MCP server…`, `Run ./golangci-lint cache status`, alongside `Save cache` and `Remove wheels from cache`.
- RunDiff's own loaders on real runs: the history of [elastic-agent 49360150720](https://github.com/elastic/elastic-agent/actions/runs/49360150720) says `"Cache Go build outputs on release branches" took 1 s, against its median of 2 m 47 s from 5 of 5 earlier runs. It may have found nothing to restore; its log says whether it did.`, and the same for two more macOS jobs. The history of [typst 48367949182](https://github.com/typst/typst/actions/runs/48367949182) names 7 Swatinem/rust-cache steps (2 shown); a later typst run that was faster again says the baseline may have found nothing to restore. Histories of cpython, rust-analyzer, tokio, and vite runs show no cache step.
- Local server in the browser, anonymous: the same elastic-agent history took 9 requests and showed both **Cache step** lines under the changes; at 390 px no element wider than the page.
- Tests: 277 pass (4 new). Mutations caught: 11 of 11.
- Merged as `9992e90` ([PR 33](https://github.com/ikooq/rundiff/pull/33)); [Checks](https://github.com/ikooq/rundiff/actions/runs/49727810884) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49727810807) passed. Public check, anonymous: all 33 scripts and styles carry version `514d51be4705`. The elastic-agent history link requested nothing until **Analyze history**, then 9 requests, and showed the same two **Cache step** lines and `1 more cache step like this.` At 390 px no element wider than the page.
- Speed: a history of five runs of 1,000 jobs × 19 steps took 457 to 506 ms, against 435 to 502 ms on v0.23.0.

## History names the step — 2026-12-16

- Found while checking RunDiff on five slowdowns discussed in public issues this autumn (the list is kept outside the repository): a two-run comparison named the step, a history only the job (AUDIT A20).
- Tests: 273 pass (3 new): step medians in `analyzeHistory`, the step chosen in `rankHistoryChanges`, and the text with and without a smaller step coverage. Mutations caught: 9 of 9.
- Real runs, read-only transport through `gh api`: four of those runs, from four repositories, now end their largest change with a step, for example `most in step "cargo test" +15 m 58 s (+840%)` for a cancelled Windows job and `most in step "Build and export the image set" +4 h 24 m 10 s (+748%)` for a cancelled image build. `npm run validate:public` on the same four runs, both modes: 8 results, nothing unexplained.
- Speed: a history of five runs of 1,000 jobs × 19 steps took 660 to 870 ms with and without the change, within run-to-run noise.
- Local server in the browser, anonymous: the history of the cancelled Windows run took 4 requests and listed `most in step "cargo test"` in **What stands out**; at 320 px no horizontal overflow.
- Merged as `a8c9699` ([PR 32](https://github.com/ikooq/rundiff/pull/32)); [Checks](https://github.com/ikooq/rundiff/actions/runs/49722101607) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49722101620) passed. Public check, anonymous: all 33 scripts and styles carry version `1e9f57307482`. The same history link requested nothing until **Analyze history**, then 4 requests, and showed the same three lines with their steps (`cargo test`, `Cache`, `npm test`). At 390 px no element wider than the page.

## Run cache bounded by size — 2026-12-16

- AUDIT code risk: the run cache counted entries, not size. Measured in Node 22 (PERFORMANCE.md): about 300 bytes per cached job or step; 90 runs of 1,000 jobs × 19 steps held 483 MB. With the new limit of 140,000 jobs and steps the same 90 runs leave 7 in the cache, 36.7 MB.
- A first limit of six runs was dropped before commit: a test showed that after the history of run 100, the history of run 101 pushed out runs it still needed and read several of them again. Seven runs leave the shared five in place.
- Tests: 270 pass (4 new in `test/integration/run-cache.test.js`): least-recently-used eviction by size, replacing an entry, a value larger than the cache, metadata bounded only by entries, the default of seven runs at the limit, a snapshot weighed by its jobs and steps through `fetchRun`, and consecutive histories through `loadHistory`. Mutations caught: 10 of 10.
- **Simulated** GitHub in the browser (local server, `window.fetch` replaced for api.github.com only): runs of 1,000 jobs × 19 steps. The history of run 100 read 60 job pages; again, none; the history of 101 read only run 101's 10 pages, and of 102 only 102's. Back to 100, only run 95 was read again, the one least recently used. Every history ended on its result with no error; the last read "Candidate versus 5 timed earlier successes on main".
- Merged as `0f73686` ([PR 31](https://github.com/ikooq/rundiff/pull/31)); [Checks](https://github.com/ikooq/rundiff/actions/runs/49635485978) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49635486442) passed. Public check: all 33 scripts and styles carry version `657627a1ef83`. On the public demo, against a **simulated** GitHub (runs of 1,000 jobs × 19 steps), the history of run 100 read 60 job pages, again none, the history of 101 only run 101's 10 pages, of 102 only 102's, and back to 100 only run 95's. A real history of fzf took 2 requests, as before. At 390 × 844 the three examples had no horizontal overflow, and the console showed no new errors. No release was made, at the owner's choice.
- Not checked: memory inside a browser, and real GitHub runs of this size; the largest public run seen so far had 234 jobs.

## Share links say what they do — 2026-12-16

- AUDIT UX: a share link filled the form and waited, without saying so, and **Copy share link** could be disabled with no reason. Found on the way: a copy that worked was shown in the error colour (AUDIT A19).
- Tests: 266 pass (4 new in `test/ui/sharing.test.js`): the note after a history link and a pair link, gone once an analysis starts or the field changes, absent for no link, an invalid one, and `?demo=`; every hint of the share button; and the tone of both copies with and without a clipboard. Mutations caught: 10 of 10; the plain tone of a copied link was missed until the test with a fake clipboard was added.
- Browser check on the local server (`npm start`, with its Content-Security-Policy): a history link and a pair link to fzf opened with the note under the field and **no API request**; the note is part of the field's description. **Analyze history** (2 requests) hid it for good. The hint read correctly with a URL, after a result, after changing the field, with one URL in **Compare two runs**, and in **Previous successful run**. Note and hint 6.95:1 (light) and 8.02:1 (dark); at 320 px no horizontal overflow. The clipboard of the browser pane refused the copy, so the page showed the link in the error tone, as intended; the plain tone was measured by setting it on the message: 15.53:1 and 14.68:1.
- Merged as `5d9078a` ([PR 30](https://github.com/ikooq/rundiff/pull/30)); [Checks](https://github.com/ikooq/rundiff/actions/runs/49631522181) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49631522148) passed. Public check: all 33 scripts and styles carry version `748ee0189d7f`. A history link to fzf opened with the note and no API request; **Analyze history** took 2 requests and hid the note. At 390 × 844 the three examples had no horizontal overflow, and with a run URL still in the field the hint said why **Copy share link** was disabled. No policy report from the app.
- Not checked: a copy that reached a real clipboard in a browser; it would have written to the owner's clipboard. Unit tests cover it with a fake clipboard.

## Why an earlier run did not load, by kind — 2026-12-16

- AUDIT code risk: the reason an earlier run did not load was chosen by words in its error message. Reproduced the gap it hid (AUDIT A18) with a simulated run of 1,000 jobs of 25 steps: before, all 10 job pages were read and the pasted run was refused with `Snapshot contains too many jobs or steps (limit 20,000).`; after, 8 pages and `This run has more than 20,000 jobs and steps together, the most RunDiff reads. Use a smaller run.`
- Tests: 262 pass (3 new). On the code before the change, the new tests in `large-runs.test.js` and `partial-history.test.js` fail. Mutations caught: 6, in the page limit, the invalid-data wrapper, the changed kind, the network kind, the fallback reason, and the pull-request link.
- Browser check on the local server, **simulated GitHub** (the page's `fetch` was replaced, so no request left the browser): a history of five earlier runs, one unreachable, one with a 20,001-character step name, one too large, read `Compared with 2 of 5 earlier successful runs. Not loaded: #94 (GitHub could not be reached), #92 (invalid response from GitHub), #91 (too many jobs and steps to read).` The unreachable run had made the pages smaller, so the large one took 31 pages of 25 jobs before it stopped. A pasted run of the same size stopped after 8 pages of 100, with the message above in the alert and focus on **Retry**.
- Live check, after reloading the page with the real `fetch`: the cli/cli history of 49390792792 loaded 5 of 5 earlier runs in 11 requests, as before.
- Merged as `e2a23e0` ([PR 29](https://github.com/ikooq/rundiff/pull/29)); [Checks](https://github.com/ikooq/rundiff/actions/runs/49626953133) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49626953111) passed. Public check: all 33 scripts and styles carry version `6bf742003c47`. A live fzf history (49299909909) took 2 requests and read **No jobs**, as before; the same simulated history on the public page read `Not loaded: #92 (invalid response from GitHub), #91 (too many jobs and steps to read)`, and the large run stopped after 8 pages. At 390 × 844 the three examples had no horizontal overflow.
- Not checked: a real run over 20,000 jobs and steps on GitHub; none was looked for, to keep the anonymous quota.

## Keyboard, focus, and the accessibility tree on every view — 2026-12-16

- ROADMAP v1.0 criterion: keyboard and screen-reader checks on all views, no horizontal overflow from 320 px. Checked on the local server (`npm start`, with its Content-Security-Policy), Chromium in the Claude desktop app, no policy violation.
- Measured by a script in the page, at 320 × 720 and at 1024 px, light and dark theme, transitions turned off so that colours were final: the start page, **Slower run** with every job's steps and every `<details>` open, zoom 16×, **Failed run**, **Five-run history**, a pair replayed from the history, and an error banner. Before the fixes, the only findings were AUDIT A15–A17; after them, 0 problems in every view: no text below its contrast threshold, no control without a name or under 24 px, no reference to a missing id, one `h1` and no skipped heading level, no horizontal overflow, nothing past the right edge.
- Focus rings measured against the panel behind them: amber 11.05:1 (light) and 11.27:1 (dark) on the replay's play button, slider, **Speed**, and **Zoom**; violet 15.53:1 and 14.68:1 on the form. Input borders 3.34:1 and 3.54:1.
- Real keyboard: 70 presses of **Tab** through **Slower run** reached every enabled control with a 3 px ring and no trap. On a live cli/cli history (49390792792) started with **Enter** in the URL field, focus went to **Cancel**, then to the heading **History baseline** (before A14: the page body). **Enter** on **Cancel** during an fzf history put focus on **Analyze history** with **Cancelled. Nothing more is requested from GitHub.**; a run that does not exist put it on **Retry** with the error in an alert. The loading message changed with each stage in a status region, and the page was `aria-busy` while loading.
- Accessibility tree read with the browser's tree: the outcome sentence is a status, each result section is a region named by its heading, the replay slider says **Replay time** with values such as **4:08 elapsed**, the readout under it is a status that is silent during playback, and each job's steps button says how many steps it shows and which job it belongs to.
- Tests: 259 pass (5 new). Mutations caught: 7 in focus handling, 2 in the structure check, 1 in the focus-ring rule.
- Merged as `1735f10` ([PR 28](https://github.com/ikooq/rundiff/pull/28)); [Checks](https://github.com/ikooq/rundiff/actions/runs/49624304447) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49624304395) passed. Public check: all 33 scripts and styles carry version `6fb20a6c2980`, and the served `app.js` and `app.css` hold the fixes. On the public demo, **Enter** on a live fzf history (49299909909, 2 requests) moved focus to **Cancel**, then to **This run on its own**; at 390 × 844 the three examples had no horizontal overflow and no text below its threshold in either theme, and the **Zoom** ring measured 11.05:1 (light) and 11.27:1 (dark). The only policy reports were the check's own `fetch` of a page file, refused as intended.
- Not checked: a real screen reader (NVDA, Narrator, VoiceOver, TalkBack), Firefox and Safari, Windows High Contrast. The tree above is what the browser exposes, not what a screen reader says.

## 110 public runs, and what did not run — 2026-12-15

- ROADMAP v1.0 criterion: at least 100 public runs across 15 repositories without an unexplained error. `npm run validate:public` analyzed 110 recent runs from 22 repositories with both **Previous successful run** and **Compare with history**, through `gh`, with the page's loaders, calculations, exports, and views (built in the test DOM). Details and the full list: [PUBLIC-RUNS.md](PUBLIC-RUNS.md).
- First pass, before the fixes: no unexplained error from RunDiff. Four reports came from the check itself (the workflow named **RunDiff** matched the image title) and three timeouts from the computer sleeping 4 h 32 min. Its warnings and runs without jobs led to AUDIT A10, A11, and A12; the browser check of those led to A13.
- Final pass on `d85b981`: Previous 100 results and 10 refusals; History 110 results; no timeout, no unexplained error. The 10 refusals were each checked with the API: no earlier success from the same source on the branch or the default branch. A 40-second network gap stopped 7 analyses with the page's `Could not reach GitHub` message; rerun, they matched the pass before.
- Tests: 254 pass (13 new across the check, the warnings, the reasons, and the display). Mutations caught: 7 in the check, 2 in the skipped-item warnings, 9 in the no-jobs reasons and times, 7 in the dashes, and 19 in the run figures and exports; one uncaught branch in the HTML report was redundant and removed.
- Browser check on the local server, anonymous API, Content-Security-Policy on, no violation: checklist scenario 35. bat 49268558801 showed 4 warnings instead of 265, 320 dashes and no **Unknown** in 844 lanes, and no horizontal scrolling at 390 px. actions/runner 49538166714 read **No jobs**, **—**, **No time to compare**, and **Why no job ran** with the approval sentence. fzf 49299909909 read **Elapsed time No jobs** and the startup-failure sentence after 2 requests. cli/cli 49390792792 read **Every job skipped** in the figures and the chart, `The candidate run skipped every job, so it has no time to place among 5 timed earlier runs.`, and **Median — · Candidate — · —** on the job cards, and fit 390 px.
- Not checked: Firefox, Safari, a screen reader; the views were not laid out in a browser for all 110 runs, only the four above.
- Merged as `f7f00e9` ([PR 26](https://github.com/ikooq/rundiff/pull/26)); its [Checks](https://github.com/ikooq/rundiff/actions/runs/49618660509) passed, but **Publish demo** failed at `actions/configure-pages` with `Resource not accessible by integration` three times. The build job now also has `pages: read` ([PR 27](https://github.com/ikooq/rundiff/pull/27), merge commit `78877c3`), and [Checks](https://github.com/ikooq/rundiff/actions/runs/49619889869) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49619889927) passed. Public check, asset version `b2f685b9f319` on all 33 scripts and styles, no policy violation: the three examples with no API request; actions/runner 49538166714 read **No jobs**, **—**, and **No time to compare** with **Why no job ran** (7 requests); fzf 49299909909 read **Elapsed time No jobs** (2 requests); no **Unknown** on either page; no horizontal scrolling at 390 px.

## Views split out of app.js — 2026-12-15

- AUDIT code risks: `src/ui/app.js` held every view in one closure. `history-view.js`, `jobs-view.js`, `replay-view.js`, `sections.js`, and `form-check.js` now hold them; `app.js` went from 1,628 to 796 lines. The functions were moved by script from their original lines, not retyped: of the 555 string literals in the old `app.js`, the only ones missing afterwards are 14 selectors that the views no longer need, because they keep their own nodes, and one import path written with other quotes.
- All 236 earlier tests passed unchanged. Five new tests build each view without `mountApp`: URL checks, sections that render hostile text as text and cap long lists, history with and without **Replay**, the jobs view's sort, steps, and keys, and the replay view's moment. Each failed when its behaviour was removed: a jobs view that does not close jobs on reset, a history that offers Replay without a handler, a replay that keeps updating an old section after a new load. 241 tests pass.
- `npm test` runs `test/**/*.test.js`, so the shared fake DOM in `test/ui/fake-dom.js` is not counted as a test.
- Browser check on the local server (`npm start`, with its Content-Security-Policy), offline, no API request and no policy violation: the three examples with focus on their headings, sorting by time change both ways, steps, the slider, the jump, Play and Pause, HTML report (no script), PNG, and SVG, **Replay** from the history and **Back to history** with focus, URL errors in both modes, a JSON import, the Markdown summary, the three themes, and the keyboard with real keys on the jobs (**ArrowDown**, **ArrowRight**, **Escape**, **End**). At 390 × 844, no horizontal overflow with every step open, at 16× zoom, in the failure and history examples, and in a pair from the history.
- After merge commit `afcb7ac`, [Checks](https://github.com/ikooq/rundiff/actions/runs/49545806301) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49545806240) passed. Public check: all 33 scripts and styles carry version `5f791319eed0`, the five new modules among them. The offline examples, sort, steps, zoom, playback, the HTML report, and **Replay** and **Back to history** behaved as on the local server with no request. A live **Previous successful run** for run 49545806301 found 49543093948 and compared them (4 requests, 3 jobs, 1 s faster; zoom offered **Whole run** and 2× for a 21-second run). No horizontal overflow at 390 × 844 in the live result with every step open, the history, and 16× zoom; no policy violation and no console error.
- Not checked: Firefox, Safari, and a screen reader.

## Replay zoom — 2026-12-15

- ROADMAP v0.18 left replay zoom undone. **Zoom** now shows 2×, 4×, 8×, or 16× of the shared ruler around the selected moment, offering only levels that keep at least ten seconds in view. Playback crosses the visible part in 20 seconds at 1×.
- Seven new tests: the offered levels; a window that stays put while the moment is inside it and re-centres when it leaves, never before 0:00 or past the end; bars cut at an edge, left out, or shown as an instant; playback speed for the visible part, including a zoom change while playing; the page at 4× (axis 3:08–4:08–5:08, bars, the line in the middle, the jobs outside labelled), after the slider moves to 0:00 and to the end, and a new comparison reopening at the whole run; runs that took no time, whose instants stay at 0:00; and a run too short to zoom. Making every bar visible, re-centring on every move, or keeping the zoom for a new comparison each made a test fail.
- Browser check on the local server (`npm start`, with its Content-Security-Policy), Chromium in the Claude desktop app: in **Slower run**, 4× showed 3:08–5:08 and cut bars faded at the edge; **ArrowDown** on the focused zoom chose 8× (3:38–4:38) and **Tab** moved on to the slider. Playing at 8× moved about three seconds of run time a second and turned to 4:08–5:08 when the line reached 4:38. At 390 × 844 and 16×, `scrollWidth` was 390 and nothing reached past the right edge. No policy violation.
- The first screenshot showed that a CSS mask on cut bars also hid the outline of the active bar; the fade is now an overlay, and the outline stays. The README images were retaken with headless Chrome at 4×, in the dark theme with reduced motion.
- After merge commit `b290023`, [Checks](https://github.com/ikooq/rundiff/actions/runs/49541502142) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49541502066) passed. Public check, offline example, no API request: all 28 scripts and styles carry version `b30f256d2f85`, `zoom.js` among them. 4× showed 3:08–5:08 with the line at 50%, the active bar kept its outline, and four jobs said when they ended; a real **ArrowDown** chose 8×; playing at 8× and 2× moved about six seconds of run a second and turned the visible part at 4:38 and 5:08. At 390 × 844 and 16×, `scrollWidth` was 390 with nothing past the edge. No policy violation from the app.
- Not checked: Firefox and Safari, and a screen reader.

## Page policy on GitHub Pages — 2026-12-15

- AUDIT A9, found in the browser checklist: the public demo had no Content-Security-Policy. `index.html` now carries the local server's policy in a `<meta>` element, without `frame-ancestors`, which browsers ignore there.
- Five new tests: the policy allows only the page and `api.github.com` and nothing inline; `index.html` has exactly that policy before every script and stylesheet; the page and `src/` contain nothing the policy would block; the built page keeps it; the local server sends the header and the page with the same policy. Changing a directive in `index.html` or adding a `style` attribute made them fail.
- Browser check of `dist/` served under `/rundiff/` with no CSP header, as Pages serves it: the `<meta>` policy was in force (a script's `fetch` of another site was refused with a `connect-src` violation). With it, the three examples, steps, replay playback, history and Back to history, the theme switch, Markdown, the HTML report, PNG and SVG images, a JSON import, and a live **Previous successful run** analysis (4 anonymous requests) all worked, with no violation from the app. PNG export took 0.6–6.7 s because the browser pane was hidden and throttled.
- After merge commit `ff4da52`, [Checks](https://github.com/ikooq/rundiff/actions/runs/49534288817) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49534288713) passed. The public page carries the policy; its 27 scripts and styles keep version `910247056814`, because none of them changed.
- Public check, anonymous: a script's `fetch` of another site was refused. The three examples, steps, playback, history and **Back to history**, the theme, the Markdown summary and `?demo=slowdown` link, the HTML report (3,692 bytes, no script), a PNG of 2400 × 1248, an SVG with names hidden, and a JSON import all worked with no violation from the app; no horizontal overflow at 390 px.
- The browser's anonymous quota ran out during the check, so the first live analysis ended with GitHub's limit message and its reset time; the page showed it under the policy. After the reset, **Previous successful run** for run 49534288817 found 49532645097 and compared them (4 requests), with no violation. The console held only the refused test request and GitHub's 403 answers for the spent quota.

## Different-jobs wording — 2026-12-15

- AUDIT A8, found on ikooq/rundiff run 49527622798 in the v0.20.0 check: three jobs were new, and only `test (24)` was still running when the earlier runs had ended. The warning now reads `Only in the candidate and still running after the earlier runs ended: test (24).`, checked on the local server with that live run (anonymous). The **Different jobs ran** section says that other jobs that differ but finished earlier are not listed; at 390 px there is no horizontal overflow.
- A new test rebuilds that case, and checks that the longest sentence on either side, with five long matrix names, stays within 260 characters and appears whole in the Markdown summary.
- After merge commit `5d22045`, [Checks](https://github.com/ikooq/rundiff/actions/runs/49529300163) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49529299996) passed. The [RunDiff workflow_run](https://github.com/ikooq/rundiff/actions/runs/49529344932) downloaded the action at the new pin `dd1ce9f` and summarized that Checks run: candidate 13000 ms, baseline 17000 ms.
- Public Pages check at 390 px, anonymous: the same live run (8 requests) showed the new warning in the page and in the copied Markdown, and the section note. All 27 scripts and styles carried version `910247056814`. No console errors and no horizontal overflow. The browser pane first showed the previous version from its cache, as a visitor's browser may for a few minutes after a release; reloading the page brought the new one.

## GitHub Action — 2026-12-15

- Research first, from GitHub's documentation, changelog, and runner source, with links: [ACTION-RESEARCH.md](ACTION-RESEARCH.md).
- Twelve tests in `test/action/action.test.js` run the action against a GitHub double. They cover the runner's input names; refusal of other hosts, bad run IDs, the action's own run, unknown modes, and an empty token; the token sent only to `api.github.com`; summaries for history, previous, and a run alone; empty outputs for unknown times; one escaped `::error` line for 401, 403, and 404; and a job named `@team #1 ::error::injected`, which stays out of the log and is escaped in the summary.
- Real runner: the `action` job of [Checks run 49524575676](https://github.com/ikooq/rundiff/actions/runs/49524575676) ran the action from commit `68f3974` with `actions: read` against ikooq/rundiff run 49522160226. `history` logged candidate 13000 ms, baseline 13000 ms, change 0 ms; `previous` logged 13000, 17000, and -4000 ms. The outputs passed the job's checks, and the log showed the token as `***`.
- The job summary is not visible without signing in to GitHub, so it was checked another way. A local run of the same code with the same run gave the same numbers (anonymous, 8 and 4 requests). GitHub's Markdown endpoint rendered that summary with one heading, two tables, run links, and the web app link, and no issue link or mention.
- First `workflow_run` on main, after merge commit `931c8fb`: [RunDiff run 49527693985](https://github.com/ikooq/rundiff/actions/runs/49527693985) downloaded `ikooq/rundiff@167a7fb`, its token had only `Actions: read` and `Metadata: read`, and it took the run from the event, with no `run-id`. It logged candidate 22000 ms, baseline 15000 ms, change 7000 ms for [Checks run 49527622798](https://github.com/ikooq/rundiff/actions/runs/49527622798). A local run of the same code gave the same numbers and showed what the summary says: the run was longer than all five earlier runs, and the warning `Different jobs ran, so this is not a slowdown of the same work`. That is right, because this release added the `action` job and a Node 24 test job. The summary's web app link opened the same result on Pages.
- Public Pages check at 390 px, anonymous: all 27 scripts and styles carried one version. `?demo=history` opened the example, and its Markdown began with the table. The published `safeText` broke `:shipit:` and kept 300 `<` within 237 characters. No console errors and no horizontal overflow. `action/` is not published to Pages.
- An independent review of commit `68f3974` could not leak the token or put imported text in the log, and found eight smaller problems, all handled: a fork could make the summary fail its 16,000-character limit with names made of `<` (escaping made each field up to four times longer; fields are now shortened until the escaped form fits twice the limit, and the reviewer's own hostile runs now give about 6,000 characters); `previous` failed when there was no earlier success (it now summarizes the run alone, like `history`); `previous` accepted a run in progress (refused now); the default attempt came from the triggering run even with another `run-id` (both are now read from the event in code); a token with a space or line break gave a misleading error (refused up front, without showing it); tests ran only on Node 22 (now 22 and 24); the CI job would fail in forks (it now runs only in ikooq/rundiff); and `:shipit:` drew an emoji image (broken with a zero-width space, checked on GitHub's renderer). Bare commit hashes still link to commits, as in the web app.

## Sharing — 2026-12-15

- Markdown (AUDIT A6): GitHub's Markdown endpoint (`POST /markdown`, mode `gfm`, context `ikooq/rundiff`; it renders and posts nothing) showed that the old backslash before `#12` still produced an issue link and that `GH-12` and `gh-12` link too, so those get a zero-width space like `@`. It also showed that `[ ]` at the start of an item becomes a checkbox even when escaped. An independent review then found four more ways through, each confirmed on the same endpoint: `a_www.example.com` still linked (`_` counts as a word character in a regular expression), `1. [ ] x` and `-[ ] x` became checkboxes, `owner/repo/issues/1` and even `/pull/16` linked from the rendered text, and U+FFFF or half of a surrogate pair made the SVG invalid and PNG export fail. After the fixes, 41 hostile names rendered as plain text in list items, failure lines, and table cells (123 places): no `<a`, emphasis, strikethrough, code, HTML, heading, nested or ordered list, quote, rule, or checkbox. A full summary of a pair with real run links rendered its table and three links and no issue reference. Left as is: `$x$` can render as math, and a bare commit hash can link to a commit; neither notifies anyone.
- Images with hidden names show only known outcome labels, because an imported snapshot can hold any text as a status; the review found `Passed (success, acme/secret-repo)` before.
- Images: the failure example drawn to PNG in the browser was 2400 × 1168 pixels; the history example with names hidden showed `GitHub Actions run`, `Names and run numbers hidden`, and `Job 1` to `Job 3`. A live comparison of pallets/flask run 41077327268 with the previous successful run (24 anonymous requests) became `docs/images/export.png`.
- `?demo=failure` on the local server opened the failed example with focus on **What failed first**; **Copy share link** offered `http://127.0.0.1:4173/?demo=failure` (the browser pane refused the clipboard, so the link was shown).
- `dist/` served under `/rundiff/` by a scratch server, at 390 px: `?demo=history` opened the history example, all 27 scripts and styles came from `/rundiff/` with one version, the share link kept `/rundiff/`, a PNG of a run without a baseline was drawn, and no console message appeared. At 320 px the three examples had no horizontal overflow. The new image row was checked at 1280 px in dark and at 390 px in light.
- Local verification: `npm run check` checked 68 JavaScript files, `npm test` passed 204 tests, and `npm run build` produced the static site.
- Public Pages check on merge commit `4898caa`, at 390 px, anonymous: all 27 scripts and styles carried one version. `?demo=failure` opened the failed example with focus on **What failed first**, **Copy share link** gave `https://ikooq.github.io/rundiff/?demo=failure`, and the Markdown summary began with the run table. The failed example with hidden names was drawn as a PNG and contained no example names. A live history of ikooq/rundiff run 48256689554 took 8 requests; its summary linked the run inside the table, and the share link switched to the typed run. No console errors and no horizontal overflow. [Checks](https://github.com/ikooq/rundiff/actions/runs/49522160226) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49522160246) passed.

## Spread under a second — 2026-12-15

- Problem (AUDIT A7): on ikooq/rundiff run 48256689554 the summary said `They typically differed from their median by 0 ms.` Earlier runs took 10 to 18 s, four of them 18 s, so the median absolute deviation was zero; GitHub times have one-second resolution.
- Change: a deviation under a second is described in words, and one earlier run gets no variation sentence. `Longer than all 1 timed earlier run` now reads `Longer than the one timed earlier run`.
- The same run on the local server, anonymous, 8 requests: `Within the range of 5 timed earlier runs. At least half of them took within a second of their median.` The Markdown summary and the HTML report carry the same sentence, and the report has no `0 ms`.
- Local verification: `npm run check` checked 65 JavaScript files, `npm test` passed 189 tests, and `npm run build` produced the static site.
- Public Pages check on merge commit `10e8166`, at 390 px, anonymous: all 26 scripts and styles carried one version. The same rundiff run took 8 requests and read `At least half of them took within a second of their median.`; the offline history still read `They typically differed from their median by 8 s.` No console errors and no horizontal overflow. [Checks](https://github.com/ikooq/rundiff/actions/runs/49510756118) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49510756138) passed.

## Redesign — 2026-12-15

- Problem 1: the first screen asked whether a run was unusual, while most visitors arrive with one run that changed; on a 390 × 844 phone the URL field was below the first screen. Now the heading asks why the run changed, three offline examples sit under it, the URL help is folded, and the field and **Analyze history** button are on the first screen at 390 × 844 (field bottom at 742 px of 800 at 1280 × 800). At 320 × 568 the field is still below the first screen.
- Problem 2 (AUDIT A5): coverage of the median was only below the chart. The median now says `From 5 of 5 earlier successes`, `From 4 of 5` in the warning color with a missing run, and adds `few runs` below three.
- Problem 3: no dark theme. Dark and light themes follow the system until chosen; the choice survived a reload, and **System** removed the stored value.
- `test/ui/contrast.test.js` checks 41 text pairs at 4.5:1 and 13 graphic pairs at 3:1 in both themes. It first failed on input borders (1.63:1 in light); the border token was darkened to pass.
- Local server in the browser: all three examples in both themes at 320 × 568, 390 × 844, 768 × 1024, 1280 × 800, and 1920 × 1080 had document width equal to the viewport. No console messages. Keyboard focus showed a 3 px ring on the theme select and buttons in the dark theme.
- Playback: at 4× the line went from 4:08 to the 8:00 end in about three seconds, stopped, and the button returned to **Play** with the status line restored. In the hidden browser pane the page received no animation frames and playback waited; with frames supplied it ran. Reduced motion uses one-second timer steps, covered by `test/ui/player.test.js`.
- Screenshots in `docs/images/` were taken with headless Chrome from the local server and inspected: `home`, `home-mobile`, `history`, `history-mobile`, `failure`, `replay`, `replay-mobile`, and two live anonymous results, `previous` (ikooq/rundiff run 48073941369) and `pull-request` (pallets/flask run 41077327268). `social-preview.png` was rebuilt with `scripts/social-preview.ps1` and inspected. `comparison.png`, `mobile.png`, and `previous-mobile.png` still show the older design and are not linked from the README.
- Not checked: forced-colors mode and a real phone.
- Public Pages check on merge commit `fb0ec2d`, at 390 px, anonymous: all 26 scripts and styles, including `theme-init.js`, carried one version. All three examples in both themes had no horizontal overflow; the URL field ended at 737 px of 844. **System** removed the stored theme. A live history of [ikooq/rundiff run 48256689554](https://github.com/ikooq/rundiff/actions/runs/48256689554) took 8 requests and showed `From 5 of 5 earlier successes` beside the 18 s median. No console errors. It also showed `They typically differed from their median by 0 ms.`, recorded as AUDIT A7. [Checks](https://github.com/ikooq/rundiff/actions/runs/49507978250) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49507978543) passed.
- Local verification: `npm run check` checked 65 JavaScript files, `npm test` passed 188 tests, and `npm run build` produced the static site.

## Investigation summary — 2026-12-15

- Problem 1 (AUDIT A4): history searched for and loaded earlier runs before it knew that no job of the pasted run had started. Measured with an authenticated read-only transport on 18 runs from 8 public repositories (`startup_failure` and `action_required`): 147 requests before, 40 after. The 17 runs without jobs now take 2 requests each, down from 3 to 14. The one run with jobs took 6 requests both times.
- Problem 2: the page showed every number but did not say which ones stand out. The new list ranks measured changes, places the run among earlier runs, counts outcomes, and describes jobs at once and long idle stretches.
- Real runs, read-only transport. [k6, cancelled](https://github.com/grafana/k6/actions/runs/45798996835): `test-tip (ubuntu-24.04, ubuntu-24.04) (cancelled): +5 h 44 m 57 s (+2255%) against its median, from 5 of 5 earlier runs`, `Longer than all 5 timed earlier runs`, `6 succeeded, 1 cancelled, 1 skipped`, `Up to 6`. [tokio Loom](https://github.com/tokio-rs/tokio/actions/runs/49415361566): `loom tokio::sync: +37 m 26 s (+34.9%)`. [next.js](https://github.com/vercel/next.js/actions/runs/49467183042): `Within the range of 5 timed earlier runs`. Gaps of 2 to 4 seconds before the first job were common, so waits under 30 seconds are left out of the summary.
- Local server in the browser at 390 px: both offline examples show **What stands out** with no horizontal overflow; the replay example lists `Candidate only: typecheck. Baseline only: legacy checks.` An anonymous [next.js startup_failure run](https://github.com/vercel/next.js/actions/runs/47900988875) was shown on its own after 2 requests.
- Performance: see [PERFORMANCE.md](PERFORMANCE.md).
- Tests cover ranking order and ties, input-order independence, unknown and ambiguous items, spread positions and small samples, outcome categories, overlap at a shared instant, reused jobs, sub-second gaps, presence, summary wording, escaping in both exports, and the request count for a run without jobs.
- Local verification: `npm run check` checked 58 JavaScript files, `npm test` passed 180 tests, and `npm run build` produced the static site.
- Public Pages check on merge commit `c98d582`, at 390 px, anonymous: all 22 scripts and styles carried one version. Both offline examples showed **What stands out**. The next.js `startup_failure` run was shown on its own after 2 requests. The cancelled k6 run, loaded in 11 requests, listed `test-tip (ubuntu-24.04, ubuntu-24.04) (cancelled): +5 h 44 m 57 s (+2255%)` and `Longer than all 5 timed earlier runs`. No console errors and no horizontal overflow. [Checks](https://github.com/ikooq/rundiff/actions/runs/49487751314) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49487751391) passed.

## Partial history and run context — 2026-12-15

- Problem 1: history loaded the five earlier runs with `Promise.all`, so one earlier run that failed (deleted, HTTP 404, 5xx, invalid JSON, network) ended the whole analysis, and the four that loaded were discarded. A quota answer mid-way did the same, while the other request of the pair was still spent.
- Problem 2: a snapshot kept no branch, trigger, or workflow ID. The branch warning existed only when RunDiff itself had chosen the baseline, so opening a shared link of two runs from different branches showed no warning.
- After the change, with an authenticated read-only transport, on a [cli/cli Code Scanning run](https://github.com/cli/cli/actions/runs/49358614114): the full history loaded 5 of 5 in 9 requests. With the job list of the third earlier run answering 404, the result kept the other four and its first warning read `Compared with 4 of 5 earlier successful runs. Not loaded: #49044799377 (not found).` The Markdown summary reads `4 timed of 4 loaded (1 more found but not loaded)`.
- That run compared with a [pull request run of the same workflow](https://github.com/cli/cli/actions/runs/49382661652) now warns `Different branches` and `Different triggers`, from the runs themselves.
- Local server in the browser at 390 px, anonymous, with one GitHub answer replaced in the page: the same 404 case showed the 4-of-5 notice under **Read before sharing** and `1 more could not be loaded` under the range. Cancel during loading left no result, made no further request, and offered Retry. A replaced quota answer showed `resets at 07:19 UTC, in about 45 minutes` with **Retry** and **Try the offline example**. The shared two-run link showed both context warnings. No console errors and no horizontal overflow.
- Tests cover 5 of 5, 4 of 5, 1 of 5, none loaded, a quota answer mid-way and at the start, a failed candidate, network and invalid answers, cancellation, a retry, progress counts, both previous-mode failures, context capture, older and malformed snapshots, context warnings, a shared link, and escaping of hostile branch names.
- Local verification: `npm run check` checked 54 JavaScript files, `npm test` passed 164 tests, and `npm run build` produced the static site.
- Public Pages check on merge commit `d2a1803`, at 390 px, anonymous with a fresh quota of 60: all 20 scripts and styles carried one version. The shared two-run cli/cli link used 4 requests and showed `Different branches` and `Different triggers`. History for the same run, with the job list of #49044799377 replaced by 404 in the page, showed the stages `Loading earlier runs: 0 of 5` to `4 of 5`, then `Compared with 4 of 5 earlier successful runs. Not loaded: #49044799377 (not found).` Cancel during loading made no further request, left no result, and offered Retry. The quota went from 60 to 50. No console errors and no horizontal overflow. [Checks](https://github.com/ikooq/rundiff/actions/runs/49481721169) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49481721028) passed.

## Export durations — 2026-12-15

- Problem: 52 runs from 10 public repositories were analyzed, choosing cancelled, timed-out, unstarted, approval-waiting, scheduled, manual, and successful pull request runs. Every Markdown summary wrote durations as seconds with two decimals, such as `8677.00 s` for a run the page showed as `2 h 24 m 37 s`, and the HTML report did the same. GitHub reports whole seconds, so the decimals were false precision.
- The HTML report checked only for `null`: an undefined duration became `NaN s`, and a negative one was printed as a time.
- After the change, with an authenticated read-only transport: the [tokio Loom run](https://github.com/tokio-rs/tokio/actions/runs/49415361566) reads `median 1 h 47 m 10 s` and `2 h 24 m 37 s; observed change +37 m 27 s (+34.9%)` in both exports. In a [cancelled k6 run](https://github.com/grafana/k6/actions/runs/45798996835), formerly `21617.00 s`, the summary now shows `6 h 17 s`, with one job cancelled after `6 h 15 s`.
- Built site in the browser at 390 px with both offline examples: the page, the copied Markdown, and the exported HTML each showed `4 m 8 s → 8 m` or `median 4 m 20 s`, with no request and no console error.
- Tests cover hours, sub-second, zero, and unknown values in all four exports. Restoring the old format in either file makes tests fail.
- Not changed: runs in which no job started, such as `startup_failure` or `action_required` (13 of the 52), still use 3 to 11 requests to load earlier runs that cannot be compared with them.
- Local verification: `npm run check` checked 51 JavaScript files, `npm test` passed 144 tests, and `npm run build` produced the static site.
- Public Pages check on merge commit `662f28f`, at 390 px, anonymous: all 20 scripts and styles carried one version. The replay example's Markdown and HTML exports read `4 m 8 s → 8 m` with no request. The tokio Loom run, loaded in 11 requests, showed `median 1 h 47 m 10 s` and `2 h 24 m 37 s` on the page, in the copied Markdown, and in the exported HTML. No new console errors appeared. [Checks](https://github.com/ikooq/rundiff/actions/runs/49476342584) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49476342631) passed.

## Repeated analyses — 2026-12-15

- Problem: each analysis downloaded every run again. The browser's own cache helps only for 60 seconds. On the public demo, the same k6 analysis repeated within a minute did not change the anonymous quota; repeated after more than a minute, it cost 11 requests again.
- Measured with an authenticated read-only transport, without and with a shared cache, on 22 sequences in 8 public repositories: two or three failed checks of one run, history followed by the previous success, and four failed runs of one workflow. In total, 505 requests without the cache and 383 with it, 24% fewer. Per sequence the saving ranged from none to 44%: [next.js](https://github.com/vercel/next.js) with three failed checks of one run went from 45 to 25. When consecutive runs share no earlier successes, nothing is saved.
- Run lists are always requested again, because a run that was still going can succeed later. They are most of what a repeated analysis still costs.
- Built site in the browser at 390 px, with GitHub responses replaced by fixtures: the first history analysis used 8 requests, repeating it used 2 and showed the same figures, and switching to the previous successful run used 2. There were no console errors and no horizontal overflow.
- Tests cover reuse across modes and links, a run still in progress, copies, failures, and eviction. Disabling the reuse, returning cached snapshots without copying them, or caching a run's latest attempt each makes a test fail.
- Local verification: `npm run check` checked 50 JavaScript files, `npm test` passed 141 tests, and `npm run build` produced the static site.
- Public Pages check on merge commit `673b4ee`, at 390 px, anonymous with a fresh quota of 60: all 20 scripts and styles carried one version. The k6 job link used 11 requests (60 → 49). The same analysis 70 seconds later, after the browser's own cache had expired, used 3 (49 → 46) and showed the same figures. No new console errors appeared. [Checks](https://github.com/ikooq/rundiff/actions/runs/49464505059) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49464505011) passed.

## Large runs — 2026-12-15

- Problem: one HTTP 502 for a job list ended the whole analysis. Of 48 job lists from 8 public workflows, 2 (both from deno, with about 110 jobs) returned 502 after about 10 seconds at 100 jobs per page. None failed at 50 or 25 per page. GitHub sends that 502 without CORS headers, so a browser reports only a failed fetch.
- Ten runs of deno, react, and next.js (36 to 234 jobs) were analyzed twice by each version, with an authenticated read-only transport:

| Version | First round | Second round |
| --- | --- | --- |
| v0.14.0 | 4 of 10 completed | 9 of 10 completed |
| This change | 10 of 10 completed | 10 of 10 completed |

- The failures are intermittent. Most first-round failures of v0.14.0 were connection errors without an HTTP status, and some may come from the local network, so the table is not a failure rate. Each round of this change received at least two error responses and recovered.
- Built site in the browser at 390 px, anonymous: for [this deno run](https://github.com/denoland/deno/actions/runs/23815860345) GitHub dropped the first job list after 10.8 seconds. RunDiff continued with 50 jobs per page and showed the result after 76 seconds and 24 requests. The browser console records the dropped response as a CORS error.
- With every job list failing, the page made three attempts and reported the error. Tests cover each page size, a failure on a later page, parallel runs, quota errors, and cancellation.
- Limit: such an analysis can use a large part of the anonymous hourly quota.
- Local verification: `npm run check` checked 49 JavaScript files, `npm test` passed 135 tests, and `npm run build` produced the static site.
- Public Pages check on merge commit `a15f981`, at 390 px, anonymous with a fresh quota of 60: all 20 scripts and styles carried one version. For the same deno run GitHub again dropped the first job list after 10.8 seconds; the analysis finished after 77 seconds and 24 requests. The only console errors were the CORS report of that dropped response. [Checks](https://github.com/ikooq/rundiff/actions/runs/49457400643) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49457400626) passed.

## Job links — 2026-12-15

- Problem: GitHub's checks API returns `/actions/runs/ID/job/ID` as the page of a check, and RunDiff rejected every such link, with or without `?pr=` and `#step:`.
- A job belongs to one attempt. Two real runs whose first attempt failed and second succeeded were loaded by both links, with an authenticated read-only transport:

| Run | Run link | Failed job link |
| --- | --- | --- |
| [k6 Build](https://github.com/grafana/k6/actions/runs/49337145700) | attempt 2, success, 9 requests | attempt 1, failure in `sign-binaries`, 11 requests |
| [svelte CI](https://github.com/sveltejs/svelte/actions/runs/49359668076) | attempt 2, success, 6 requests | attempt 1, failure in `Tests (20, macOS-latest)`, 8 requests |

- A tokio job link with a step fragment, whose run has one attempt, used 4 requests, the same as its run link.
- Built site in the browser at 390 px, anonymous: the k6 job link was entered in the form and showed the failed first attempt in 11 requests. A pull request link showed its explanation and made no request. There was no horizontal overflow or console error.
- Tests cover malformed links, a missing job, inconsistent job metadata, and share links. If the job cannot be tied to an attempt, RunDiff reports that instead of showing the latest attempt.
- Local verification: `npm run check` checked 48 JavaScript files, `npm test` passed 128 tests, and `npm run build` produced the static site.
- Public Pages check on merge commit `17e1c2a`, at 390 px: all 20 scripts and styles carried one version. The k6 job link entered in the form showed the failed first attempt in 11 anonymous requests; the pull request message and the offline example made none. The console had no errors. [Checks](https://github.com/ikooq/rundiff/actions/runs/49381685261) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49381685195) passed.

## Different jobs — 2026-12-15

- Problem: 81 recent successful runs with at least three jobs and a baseline were analyzed across 18 public repositories. In 18 the elapsed time differed by at least 25% and 30 s, and in 5 of those at least half of the baselines had run a different set of jobs. History did not mention the missing jobs. [biome Benchmarks](https://github.com/biomejs/biome/actions/runs/49243992398) ran one job in 20 s and was reported as −98.7%.
- The rule was checked on 14 of these runs and on the flask example, with an authenticated read-only transport:

| Run | Change | Result |
| --- | ---: | --- |
| [biome Benchmarks](https://github.com/biomejs/biome/actions/runs/49243992398) | −98.7% | Different jobs ran |
| [home-assistant Zizmor](https://github.com/home-assistant/core/actions/runs/49373098814) | −88.6% | Different jobs ran |
| [tokio Loom](https://github.com/tokio-rs/tokio/actions/runs/49360448475) | −79.5% | Different jobs ran |
| [next.js build-and-deploy](https://github.com/vercel/next.js/actions/runs/49371258912) | −60.7% | Different jobs ran |
| [react Build and Test](https://github.com/facebook/react/actions/runs/49298081974) | −49.4% | Measured change kept: its one extra job cannot explain a shorter run |

The other ten kept their measured change. A failed tokio run kept its "Not a speedup" explanation.

- Built site in the browser at 390 px, anonymous: the biome run used 9 requests and listed the missing jobs in history and replay, with no horizontal overflow or console error.
- Tests cover both directions, a shared final job, jobs too short to matter, the half-of-sample rule, unknown times, failed runs, and long hostile names.
- Limits: a mixed sample in which fewer than half of the earlier runs differ still produces one median. Renamed jobs count as different.
- Local verification: `npm run check` checked 47 JavaScript files, `npm test` passed 121 tests, and `npm run build` produced the static site.
- Public Pages check on merge commit `21c3f0b`, at 390 px: all 20 scripts and styles carried one version. The biome run used 9 anonymous requests and showed "Different jobs ran" in history and replay; replay, return, and the offline example made no more. The console had no errors. [Checks](https://github.com/ikooq/rundiff/actions/runs/49376888519) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49376888550) passed.

## Runs without a baseline — 2026-12-15

- Problem: of 125 recent runs across 16 public repositories (one per workflow, 62 failed and 63 successful), 15 ended with only an error: 7 failed and 8 successful. For 12, no earlier success was found. For 3, GitHub answered 404 for the workflow's run list because the organization requires the workflow, and RunDiff wrongly said the run was not found.
- All 15 now load with the app's code and an authenticated read-only transport, in 3–5 requests. Six of the seven failed runs name the first failed job and step; the seventh has no jobs, and its elapsed time stays unknown. The flask run that has a baseline still uses five and 10 requests.
- Built site in the browser at 390 px, anonymous: [a failed cargo run](https://github.com/rust-lang/cargo/actions/runs/49227196389) used 5 requests and showed 11 failures starting with `rustfmt`. Export was available, the offline example was unchanged, and there was no horizontal overflow or console error.
- Tests cover the reason in both exports, organization workflows, a deleted fork, and hostile text. They also check that outages, quota, malformed listings, and unfinished runs remain errors.
- A queue-time view was considered and left out: only 1 of 56 sampled runs spent over a minute and a fifth of its time with no job running.
- Local verification: `npm run check` checked 45 JavaScript files, `npm test` passed 113 tests, and `npm run build` produced the static site.
- Public Pages check on merge commit `65217da`, at 390 px: all 19 scripts and styles carried one version. The cargo run used 5 anonymous requests and was shown on its own with its failures; the offline example made no more. The console had no errors. [Checks](https://github.com/ikooq/rundiff/actions/runs/49367907093) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49367907076) passed.

## Failed and cancelled candidates — 2026-12-14

- Problem: in a survey of recent public runs, failed candidates were reported as large speedups. [tokio CI](https://github.com/tokio-rs/tokio/actions/runs/49199619419) failed in 1 m 26 s and was shown 22 m 53 s faster than its baseline; the failed job was not named near the result.
- Eleven public unsuccessful runs were loaded with the app's code and an authenticated read-only transport. Ten loaded and one (denoland/deno) returned HTTP 502. Seven shorter runs were labeled as not comparable. Two kept their measured result: withastro/astro was longer, as was sveltejs/svelte. cli/cli had no jobs and no elapsed difference. The first failed job and step matched the GitHub jobs API in the eight runs checked separately.
- Built site in the browser at 390 px, anonymous: the tokio run used 4 requests, listed three failures in finish order with log links, and never called the run faster. Jobs that did succeed keep their own timing labels. There was no horizontal overflow or console error, and the offline examples were unchanged.
- Tests cover both directions, cancelled runs, runs without jobs, unknown times, exports, hostile names, and an imported repository name that tries to inject a link. The Markdown size limit rose from 12,000 to 16,000 characters to hold the failure list.
- Local verification: `npm run check` checked 44 JavaScript files, `npm test` passed 105 tests, and `npm run build` produced the static site.
- Public Pages check on merge commit `7ee294b`, at 390 px: all 19 scripts and styles carried one version. The tokio run used 4 anonymous requests and showed "Not a speedup" with three failures and log links; replay, return, and the offline example made no more. The console had no errors. [Checks](https://github.com/ikooq/rundiff/actions/runs/49364898692) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49364898677) passed.

## Versioned assets and current images — 2026-12-14

- Cause: during the v0.10.0 public check, the browser kept the v0.9.0 `previous.js` beside newer files. The build now adds `?v=<content hash>` to the entry module, every static import, and the stylesheet.
- Tests build a copy of the site and follow its module graph from the page. Every module is reached under exactly one URL with the same version, the version is stable for identical files, and changing one module changes it everywhere.
- [home.png](images/home.png), [previous.png](images/previous.png), and [pull-request.png](images/pull-request.png) were captured from the built site and inspected. The last two show live anonymous results.
- Local verification: `npm run check` checked 42 JavaScript files, `npm test` passed 98 tests, and `npm run build` produced the static site.
- Public Pages check on merge commit `5109cbc`, at 390 px: a cached v0.10.0 page first loaded the complete previous release, as expected. After refreshing only the page, all 18 scripts and styles carried one version although older modules were still cached. The flask run made 10 anonymous requests; replay, return, and the offline example made none. The console had no errors. [Checks](https://github.com/ikooq/rundiff/actions/runs/49361573234) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49361572984) passed.

## Default-branch baseline for new branches — 2026-12-14

- Seven public pull request runs were checked with the app's loading code and an authenticated read-only transport. Two vitejs/vite runs had earlier successes on their own branch and did not use the fallback. The other five did:

| Run | Baseline branch | Requests | Candidate jobs with a baseline |
| --- | --- | ---: | ---: |
| [fastapi Test](https://github.com/fastapi/fastapi/actions/runs/49354366253) | master | 11 | 22/22 |
| [fastapi Build Docs](https://github.com/fastapi/fastapi/actions/runs/49354366304) | master | 11 | 16/16 |
| [flask Tests](https://github.com/pallets/flask/actions/runs/41077327268) | main | 10 | 12/12 |
| [cli Unit and Integration Tests](https://github.com/cli/cli/actions/runs/49310130167) | trunk | 11 | no candidate jobs |
| [cli Lint](https://github.com/cli/cli/actions/runs/49310130338) | trunk | 11 | no candidate jobs |

- The two cli runs failed without any jobs, so their baselines load but there is nothing to compare.
- Local built site at 390 px: an anonymous analysis of the flask run made 10 requests and showed a 38 s median against a 33 s candidate. The different-branch notice appeared in the history, the replay, and the copied Markdown. Replay and return made no requests, and scroll width was 390 px.
- Local verification: `npm run check` checked 40 JavaScript files, `npm test` passed 95 tests, and `npm run build` produced the static site. New tests cover forks, reruns, the shared request limit, long branch names, and staying on the candidate's branch when it has a success.
- Public Pages check on merge commit `3fc9af3`, at 390 px: the flask run made 10 anonymous requests and showed the different-branch notice in the history and replay; a run on `main` made 8 requests and showed no notice; the offline example made none. The console had no errors. [Checks](https://github.com/ikooq/rundiff/actions/runs/49359599086) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49359599317) passed.
- The first attempt at that check still ran the v0.9.0 discovery module from the browser cache and showed the old error. GitHub Pages serves files with `max-age=600`, so someone who used the app shortly before a release can see old or mixed modules for up to ten minutes. The check passed after those files were refetched.

## History replay and API cost — 2026-12-14

- Public workflows were measured before and after the change with the same discovery and loading code. An authenticated read-only transport was used to avoid exhausting the shared anonymous quota; the app itself still sends no credentials. Every workflow measured both times selected the same five baselines.

| Workflow (candidate run number) | Requests before | Requests after |
| --- | ---: | ---: |
| vitejs/vite Publish Package (#1116) | 13 | 8 |
| pallets/flask Tests (#2518) | 13 | 8 |
| facebook/react Compiler TypeScript (#9336) | 16 | 9 |
| prettier/prettier Prod (#39174) | 19 | 9 |

- denoland/deno ci #11294 (126 jobs, 710 successes on `main` including forks) completed in 15 requests. Its baselines matched a separate listing query after excluding forks and reruns. The earlier attempt at this run stopped on a network failure, so there is no before figure.
- Two runs on new branches, in vitejs/vite and fastapi/fastapi, ended with "No previous successful run found" because the search stays on the candidate's branch. This remains a limitation for the first run of a pull request.
- Local built site: an anonymous live analysis of run 49346416759 made 8 requests; **Replay** and **Back to history** made none, filled both attempt URLs, and kept sharing available. The offline example made no requests. At 390 px, document scroll width was 390 px in both views.
- Local verification: `npm run check` checked 39 JavaScript files, `npm test` passed 89 tests, and `npm run build` produced the static site. New tests cover request counts, unordered pages, contradictory run numbers, unfinished candidates, pinned rerun attempts, and the replay round trip.
- Public Pages check on merge commit `60e2633`, at 390 px: the offline example showed five **Replay** buttons and made no requests; an anonymous live analysis of run 49346416759 made 8 requests; **Replay** and **Back to history** made none. Document scroll width was 390 px and the console had no errors. [Checks](https://github.com/ikooq/rundiff/actions/runs/49357957452) and [Pages](https://github.com/ikooq/rundiff/actions/runs/49357958251) passed.

## History search, replay, and first-screen follow-up — 2026-12-14

- The default form now accepts one public run URL for history analysis. A pair share link still opens the two-run mode without fetching automatically. The local built site showed the offline five-run example with a 4:20 median and 8:00 candidate; at 390 px, document scroll width was 390 px.
- The search uses a candidate-bounded `created` filter, splits saturated result windows, and verifies closest run numbers before stopping early. It caps listing requests at 24 and reports the limit rather than returning an unverified baseline. The ordinary public RunDiff example returned five baselines in 13 anonymous API requests. An authenticated read-only transport verified a busy `nodejs/node` workflow with 2,500 matching successes: five nearest baselines were identified in two requests. Authentication was used for this check because the shared anonymous IP quota was exhausted; the app still sends no credentials.
- Replay treats jobs and steps completed before the selected attempt's start as earlier work, not activity at 0:00. The UI labels such jobs. Large-history aggregation indexes comparison rows once per baseline; a synthetic five-baseline, 10,000-job Node benchmark fell from about 9.0 s to 0.44 s median. This is a CPU-only measurement, not a network or browser latency guarantee.
- Local verification: `npm run check` checked 37 JavaScript files, `npm test` passed 82 tests, and `npm run build` produced the static site. Tests cover date-window pagination and bounds, same-source branch selection, reruns, pre-attempt timing, large job coverage, and both share-link modes.
- [Checks](https://github.com/ikooq/rundiff/actions/runs/49346071551) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49346071368) succeeded for implementation commit `a3eb36f965ed30ed1a0cf1ec7cb2e7e7fade9f43`. On the published Pages URL, Chrome showed history selected by default, no initial comparison, and the synthetic five-run result (4:20 median, 8:00 candidate, +3:40 observed change). At 390 px the document scroll width was 390 px. Live public API analysis was not repeated in that browser session because the shared anonymous quota had been exhausted; the real-data checks above cover lookup through anonymous and authenticated read-only transports.

## v0.7.0 public import and accessibility follow-up — 2026-12-10

- Playwright CLI opened the deployed [Pages demo](https://ikooq.github.io/rundiff/) and selected both committed examples, `docs/examples/baseline.json` and `docs/examples/candidate.json`, through the browser file inputs. **Import JSON** displayed the two-run replay, four jobs, and the observed 4:08 → 8:00 elapsed change (+3:52, +93.5%). This closes the public import verification gap below.
- With clipboard writing deliberately rejected, **Copy Markdown summary** displayed a readonly manual-copy field containing the 955-character summary and the message “Clipboard unavailable. Copy the Markdown summary below manually.”
- In Chrome forced-colors mode at 390 px, the form and comparison controls remained visible. `matchMedia('(forced-colors: active)').matches` was true and document scroll width equaled the 390 px viewport width; the forced-colors screenshot was visually inspected.
- Replacing the baseline file with `package.json` and selecting **Import JSON** produced “Unsupported snapshot schemaVersion. Expected 1.” The stale result cleared to “No comparison yet”; Markdown copy and report export were disabled.
- These checks used the already deployed `v0.7.0` application code; no application changes were needed. Playwright CLI generated temporary local artifacts, which are ignored by Git.

## v0.7.0 public Pages follow-up — 2026-12-09

- [Checks](https://github.com/ikooq/rundiff/actions/runs/48352482179) and [Pages deployment](https://github.com/ikooq/rundiff/actions/runs/48352284364) passed for tagged commit `1f5344066597ae08161ba3a475f625e2189daf08`. The following checks used the published [demo](https://ikooq.github.io/rundiff/) in Chrome, after deployment.
- **Try five-run history** displayed the offline synthetic example with five baseline observations (4:08, 4:16, 4:20, 4:28, 4:40), 4:20 median, 8:00 candidate, and +3:40 observed change. Synthetic run identifiers were plain text, not links.
- A history share URL with `mode=history` and one public candidate URL opened with the mode and field filled, while the result remained “No comparison yet.” Clicking **Analyze history** fetched the public run and displayed five timed baselines, 18 s median, 14 s candidate, −4 s (−22.2%), Passed outcome, and 5/5 job coverage. **Copy Markdown summary** reported success, and **Export report** downloaded a standalone HTML file.
- A pair share URL opened with both public run URLs filled and no automatic comparison. Clicking **Compare runs** displayed the real 9 s → 8 s result (−1 s, −11.1%). **Show 9 steps** expanded the job, and Escape collapsed it.
- Chrome's responsive mode at 390 px reported `innerWidth: 390`, `document.documentElement.scrollWidth: 390`, and `document.body.scrollWidth: 390`. No horizontal document overflow was measured. The Console panel reported zero messages during this check.
- Public JSON import was attempted, but the native file chooser could not be controlled reliably through the available browser automation. The same two committed examples passed the local v0.7.0 browser import check above and the import tests; this public import path remains a verification gap. Clipboard-denial fallback and forced-colors mode were not rechecked on the published URL.
- GitHub's repository social preview was uploaded in Settings and the public repository metadata was checked for its image. No community posts were sent.

## v0.7.0 history inspection and handoff — 2026-12-09

- Local Node 22 checks after implementation: `npm run check` checked 37 JavaScript files, `npm test` passed 68 tests, and `npm run build` produced `dist/`. Tests include the six individual history times, candidate success/failure/cancellation, synthetic-link suppression, one-URL history links with no automatic callback, malicious Markdown/HTML strings, and reuse of candidate metadata.
- `npm run measure:history -- https://github.com/ikooq/rundiff/actions/runs/48256689554` completed with 13 anonymous GitHub API requests, 4,836 ms elapsed, five timed baselines, candidate `success`, and −4,000 ms observed change. The previous loading path would have requested the same candidate metadata once more. The five baselines now load in pairs; this measurement does not establish a general latency improvement.
- The local browser at `http://127.0.0.1:4185/` displayed the offline five-run example, six labelled measurements, candidate outcome, job coverage, and no links to the synthetic runs. A prefilled one-URL history link selected the mode and left “No comparison yet” until **Analyze history** was clicked. Copying the link yielded only `mode=history` and `candidate`. The live public run then displayed 18 s median, 14 s candidate, −4 s, and five real sample links.
- The local desktop history at 1280 px and mobile history at 390 px were visually inspected and saved as [history.png](images/history.png) and [history-mobile.png](images/history-mobile.png). Document width stayed below viewport width at both 390 and 320 px. [home.png](images/home.png) was refreshed from the actual first screen, and the regenerated [social preview](images/social-preview.png) was inspected.
- The local browser downloaded the synthetic history HTML report; its file contained history rows and no `<script>` tag. Importing both committed JSON examples from history mode produced the expected two-run replay and switched the visible mode back to **Compare two runs**. This exposed a mode mismatch during QA, which was fixed and covered by a UI regression test.
- Browser observations above do not cover every failure path. 403/429/504 are checked at the HTTP client boundary with deterministic tests; forced colors, clipboard denial, import and download still require a final release smoke on the deployed SHA.
- [Checks](https://github.com/ikooq/rundiff/actions/runs/48310794562) and [Pages deployment](https://github.com/ikooq/rundiff/actions/runs/48310794544) passed on merge commit `cd2e237f6a8c451212c492e8970ab3ae56ab3e26`. HTTPS requests to the public page, `src/ui/share.js`, and `src/ui/app.js` all returned 200; the published modules contain the history link and candidate-outcome code. Interactive browser access became unavailable after deployment, so the release's interactive evidence is from the same code on the local server, not a post-deployment browser pass.


## v0.6.0 history baseline — 2026-12-09

- `npm run check` passed for 36 JavaScript files, `npm test` passed 63/63 tests, and `npm run build` produced the static `dist/` site locally. Tests cover unordered and paginated success listings, first-attempt exclusions, bounded search, malformed responses, median/range math, zero and unknown timing, ambiguous jobs, duplicate baselines, and the UI callback path.
- Chrome opened the local app at `http://127.0.0.1:4173/`. **Compare with history → Try history example** showed five timed baselines, a 4:20 median, an 8:00 candidate, a +3:40 observed change, job coverage and sample links. The new first-screen **Try five-run history** button opened the same view; **Open replay example** remained available. The updated first screen was visually inspected at desktop width and in Chrome's 396 px responsive mode, where the two actions stacked and the history cards remained readable.
- In Chrome, the real public [RunDiff CI candidate 48256689554](https://github.com/ikooq/rundiff/actions/runs/48256689554) found five earlier first-attempt successes on `main` through direct anonymous API requests. The UI showed 5/5 timed baselines, an 18 s median, a 14 s candidate, −4 s (−22.2%), and one `test` job with 5/5 coverage. Entering an unsupported host after that result produced a validation message and cleared the prior result.
- Anonymous CLI smoke checks on the same day confirmed the small pair (9 s → 8 s), the 306-job matrix pair (211 s → 268 s), and the rerun pair (186 s → 175 s with partial-rerun and unknown-step warnings). The first matrix request encountered HTTP 504; a second attempt succeeded. Exact run links are in [CASES.md](CASES.md).
- [Checks](https://github.com/ikooq/rundiff/actions/runs/48300891260) and [Pages deployment](https://github.com/ikooq/rundiff/actions/runs/48300891325) succeeded for main commit `9774581208dc5f89b9193209b542a7557cac3b9f`; the feature branch had also passed [Checks](https://github.com/ikooq/rundiff/actions/runs/48300690842).
- Chrome opened the published [Pages demo](https://ikooq.github.io/rundiff/) after deployment. The new first-screen button opened the offline five-run history. Direct anonymous API calls from that published page produced the real five-run history (18 s median → 14 s candidate, 5/5 coverage) and the ordinary public pair (9 s → 8 s) with Run replay visible. The local mobile check above covers the updated layout; the public mobile viewport was not separately rechecked during this pass.

## v0.5.0 Run replay

- `npm run check`, `npm test`, and `npm run build` pass locally: 32 JavaScript files syntax checked and 55 tests passed. Tests cover common-scale alignment, half-open step intervals, zero and unknown timing, hidden jobs, incomplete runs, and the bounded number of visible tracks.
- Chromium on the local CSP server confirmed the hero example, focus on Run replay, **Jump to baseline finish** at 4:08, and candidate activity `test (ubuntu, Node 22) / Run tests`. At 2:34 the 100 ms slider identifies the transition into `Run tests`; its `aria-valuetext` reports elapsed time. Parallel active jobs and steps appear in separate baseline/candidate lists.
- Visual checks at 320, 390, 760, 768, and 1440 px found no page-level horizontal overflow. Focus is visible, forced colors retain trace distinction, and the browser reported no application errors or warnings. Updated screenshots in `docs/images/` were inspected.
- A read-only independent review found and verified fixes for incomplete-run finish semantics, hidden active jobs, slider precision, accessibility value text, ambiguous duplicate labels, and entirely untimed snapshots. No remaining P0/P1 findings were reported.
- [Checks](https://github.com/ikooq/rundiff/actions/runs/48256348967) and [Pages deployment](https://github.com/ikooq/rundiff/actions/runs/48256349006) passed on implementation commit `982272df4732d401e2044dc9df4ec494d9caea4c`.
- Chromium opened the public [Pages demo](https://ikooq.github.io/rundiff/) after deployment. The example focused Run replay at 4:08, with one active candidate bar and `Run tests` in the activity readout; the page had no horizontal overflow or browser errors at 390 px. A direct anonymous comparison of public `ikooq/rundiff` attempts `48073243238/1` and `48073941369/1` loaded one job and displayed observed run elapsed times of 9 s and 8 s on the new ruler.

## v0.4.0 Markdown summary

- On Node 22, `npm run check` passed for 30 JavaScript files, `npm test` passed all 49 tests, and `npm run build` produced the static `dist/` site.
- [Checks](https://github.com/ikooq/rundiff/actions/runs/48184229829) and [Pages deployment](https://github.com/ikooq/rundiff/actions/runs/48184229885) passed for the implementation commit. The final documentation commit is checked separately before tagging.
- Chromium exercised the public [Pages demo](https://ikooq.github.io/rundiff/): copied the synthetic comparison summary and verified its elapsed time and run links; forced clipboard failure and verified identical text in the manual-copy field; confirmed the field clears when the comparison mode changes.
- On the public site, JSON import of both examples, standalone HTML export, keyboard expansion/collapse, and the 390 px mobile layout passed. The refreshed `docs/images/comparison.png` and `docs/images/mobile.png` were visually inspected.
- A direct anonymous public comparison of `ikooq/rundiff` runs `48073243238/attempts/1` and `48073941369/attempts/1` loaded one job, then produced a Markdown summary with both run links and observed elapsed times of 9.00 s and 8.00 s. No application page exceptions were observed.
- Unit tests cover malicious Markdown/HTML strings, long names, invalid links, unknown and zero durations, duplicate matches, bounded output, and deterministic order. This is bounded coverage, not a claim that all GitHub run formats were tested.

## v0.1.0 baseline

Local and remote v0.1.0 verification completed on 2026-12-08. These are observed results, not guarantees for every workflow.

## Deterministic checks

- `npm run check`: 22 JavaScript files passed syntax checking.
- `npm test`: 33 tests passed, 0 failed, 0 skipped.
- `npm run build`: static site built successfully. The built output was served with `node scripts/serve.js --dist` and tested in Chromium.
- Coverage includes wall time vs parallel jobs, renamed/reordered steps, duplicate names, unknown/zero timings, schema boundaries, pagination, explicit attempts, malformed API responses, HTTP errors, import size and JSON errors, HTML escaping, and static-server path restrictions.
- Additional UI helper checks cover stable non-mutating sorts, unknown timings, zero-width zero-duration bars, and prototype-shaped status strings.

## Browser checks

Chromium via Playwright CLI 0.1.25, desktop 1360×1100 and mobile 390×844:

- Demo displays four job rows and correct elapsed/step deltas.
- Arrow Right and Escape expand/collapse steps; Arrow Down focuses the next job.
- Sorting by name works; selecting source order restores the input order.
- Export downloads `rundiff-report.html`; downloaded source contains no scripts or external resources.
- Two committed JSON examples import successfully through file inputs.
- Malformed JSON shows an actionable error and disables stale-result export.
- An imported `<img src=x onerror=alert(1)>` job name remains text and creates no image element.
- Demo works with the browser context offline after page load.
- Mobile has no page-level horizontal overflow; step expansion remains usable.
- The null-warning placeholder bug was found and fixed during the first screenshot review.
- Real `actions/runner` run 47853886128 attempts 1 and 2 loaded in the browser: eight jobs, −11 seconds, partial-rerun warning visible.
- Browser smoke collected no application page exceptions. App console had zero messages in the checked session.
- Screenshots were visually inspected and committed in `docs/images/`.

## Remote CI

[GitHub Actions run 48034918277](https://github.com/ikooq/rundiff/actions/runs/48034918277) passed on Ubuntu for implementation commit `910da9e2b71e34508e2705f8a50253f982102585`. Syntax checks, all 33 tests, and the static build completed successfully using the pinned official actions and Node 22.

The local working tree has no application dependencies. Publishing workflow details and launch drafts are in RELEASE.md.

## Public GitHub Pages smoke

- The deployment workflow [run 48036646696](https://github.com/ikooq/rundiff/actions/runs/48036646696) completed both build and deploy successfully.
- Chromium opened https://ikooq.github.io/rundiff/ from the public host. The app mounted under `/rundiff/`, confirming JS/CSS paths.
- The deployed site passed browser checks for synthetic demo (four jobs), HTML download, import of both JSON examples, and two public `actions/runner` rerun attempts (eight jobs and partial-rerun warning).
- At 390 px the deployed site had no page-level horizontal overflow. Static `dist/` includes `src/main.js`, `styles/app.css`, and `docs/examples/baseline.json`.

## Live GitHub pair

Command:

```sh
npm run smoke:live -- https://github.com/actions/setup-python/actions/runs/47743795977/attempts/1 https://github.com/actions/setup-python/actions/runs/47980032370/attempts/1
```

Observed on 2026-12-08:

- Both attempts loaded anonymously using API version 2026-03-10.
- Each attempt contained 306 jobs, requiring four jobs pages per run.
- All 306 job pairs compared; no comparison warnings.
- Baseline elapsed time: 211 seconds. Candidate elapsed time: 268 seconds. Difference: +57 seconds (+27.01%).
- JSON snapshots and standalone report were generated under ignored `work/live/`, not committed as fixtures.

## Review and report smoke

- Independent code review identified and verified fixes for nonexistent calendar dates and secondary API limit classification.
- Repeat-attempt comparisons now warn that job presence and elapsed time can describe only a partial rerun.
- A second reviewer fetched real `actions/runner` run 47853886128 attempts 1 and 2: 8 jobs each, 186 vs 175 seconds. Missing step durations were reported as unknown.
- Chromium opened the generated real-data HTML report over a local preview server and displayed 3,065 job/step rows. The loaded report remained readable with the browser network disabled.
- Browser automation blocks direct file-protocol navigation, so the report browser smoke used local HTTP. The generated source has no scripts or external resources; deterministic tests check this boundary.
- The local antivirus injected a Kaspersky script into HTTP responses; the report CSP blocked it. Associated third-party console messages are environment noise, not application-origin exceptions. Do not weaken CSP to permit the injection.

This is one live smoke check, not evidence that every public workflow format has been exercised. Anonymous limits and later upstream changes can affect replay.

## v0.1.1 follow-up

The release QA branch fixed stale comparison results after invalid form submission; see [QA.md](QA.md) for the local browser checks and test evidence. On the integrated 0.1.1 commit `472a861c2094b50a225bc1c5dad0709c3cd51fe4`, [Checks](https://github.com/ikooq/rundiff/actions/runs/48037902787) and [Publish demo](https://github.com/ikooq/rundiff/actions/runs/48037902817) succeeded. Local verification passed `npm run check` (22 files), `npm test` (33/33), and `npm run build`. Chromium then rechecked the public Pages URL for demo, report download, both JSON imports, live `actions/runner` rerun pair, partial-rerun warning, and 390 px layout. After an invalid form submission, the old result disappeared, export was disabled, and the validation message appeared.

## v0.2.0 sharing check

- Integration commit `692c1adb61bad9f2adbb543c24f81cda145da6ea`: `npm run check` passed 24 JavaScript files, `npm test` passed 37/37, and `npm run build` completed. [Checks](https://github.com/ikooq/rundiff/actions/runs/48073243238) and [Pages deployment](https://github.com/ikooq/rundiff/actions/runs/48073243093) succeeded.
- Chromium opened the deployed `https://ikooq.github.io/rundiff/`. With two public `actions/runner` attempt URLs entered, keyboard activation of **Copy share link** produced a URL with only `baseline` and `candidate` parameters under `/rundiff/`. A new tab pre-filled both inputs and issued zero GitHub API requests until **Compare runs** was clicked. The comparison then loaded eight jobs.
- The public site also passed synthetic demo, JSON import, HTML report download, and 390 px mobile width checks. An encoded `<img src=x onerror=alert(1)>` query value was ignored with a visible warning; no image element was created and the share button remained disabled.
- On local preview, the browser screenshots in `docs/images/` were refreshed and visually inspected. The first live comparison attempt hit the anonymous GitHub API limit; the full public comparison passed after the quota reset. This confirms the documented quota limitation remains relevant.

## v0.3.0 previous-success check

- Integration commit `4872dcff4282481864afab84bd61f5a6c1793266`: `npm run check` passed 27 JavaScript files, `npm test` passed 43/43, and `npm run build` completed. [Checks](https://github.com/ikooq/rundiff/actions/runs/48077371289) and [Pages deployment](https://github.com/ikooq/rundiff/actions/runs/48077371115) succeeded.
- Unit and integration tests cover previous-success selection by maximum lower run number across unordered pages, attempt pinning, same workflow and branch, 300-run limit, malformed listings, missing branch, no earlier success, and HTTP/network failures. The UI tests cover mode switching, stale-result clearing, URL validation, and resolved pair display.
- The real public `ikooq/rundiff` Checks run `48073941369` (run number 13, `main`) was checked through GitHub's authenticated CLI against the current public API. The function selected the previous successful run `48073243238` (run number 12); both attempts loaded and compared as one job, with elapsed time 9 s versus 8 s (−1 s). No token was saved in the project.
- Chromium opened the public Pages site and used captured responses from those six public API requests to exercise the full browser flow. Keyboard activation of **Previous successful run** initiated the search; the resolved pair appeared in the two-URL form and could be shared. Ordinary two-URL comparison, synthetic demo, JSON import, HTML export, mode switching, invalid URL, simulated 429, and 390 px layout passed. The 429 request was expected to produce one browser console error. Screenshots in `docs/images/previous*.png` were visually inspected.
- The first direct anonymous browser attempt was blocked by the shared IP's exhausted GitHub API quota. After the quota refreshed, Chromium repeated the flow against the deployed Pages site without interception or credentials: the app found baseline `48073243238`, loaded the real one-job comparison, copied its share link, and opened it in a new tab without an API request before the visitor clicked **Compare runs**. The shared pair then loaded successfully and had no horizontal overflow at 390 px. No page exceptions occurred in this direct run.
