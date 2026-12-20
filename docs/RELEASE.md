# RunDiff release and launch materials

## v1.1.0: a warning when a job moved to another runner

- **Runner labels:** when a job ran on different `runs-on` labels than in the baseline or in earlier runs, RunDiff says so beside that job, for example **Runner macos-14 → macos-15**, and in one warning near the top. In a history it also says how many earlier runs differ: "in 5 of 5 earlier runs".
- **Everywhere:** the web page, the Markdown summary, the HTML report, the command line, and the GitHub Action's job summary.
- **An observation, not a cause:** times, medians, coverage, and budgets stay as measured.
- **What it cannot see:** labels are not the runner image. When `ubuntu-latest` moves to a new image, the labels stay the same and RunDiff gives no warning. Snapshots saved before this release have no labels and give no warning.
- No extra request: the labels come from the jobs list RunDiff already reads.

[Checks](https://github.com/ikooq/rundiff/actions/runs/50596065976) and [Pages](https://github.com/ikooq/rundiff/actions/runs/50596065986) passed on merge commit `e37d2a5` ([PR 58](https://github.com/ikooq/rundiff/pull/58)). 436 tests pass. On the public demo (assets `3c8c98056429`, the published files match the merge commit), the rust-analyzer pair 41257001362 → 41367183126 showed **Runner macos-14 → macos-15** on both `dist (…-apple-darwin)` jobs and the warning, at desktop width and at 375 px. The history of 41367183126 showed the same jobs with "in 5 of 5 earlier runs", with no element wider than the page. The docs and this repository's RunDiff workflow still pin the Action at `v1.0.0`; to get the warning in the Action, pin the commit tagged `v1.1.0`.

## v0.28.0: a lighter first screen, and RunDiff everywhere you need it

- **Fewer things to read past:** before a result, the page no longer shows disabled buttons for exports and images; they appear with a result. The main button says **Analyze run**.
- **Get RunDiff:** a link in the header opens one page for the web app, the browser extension, the GitHub Action, and the command line: what each is for, how to set it up, and what it reads.
- Existing links and examples work as before.

[Checks](https://github.com/ikooq/rundiff/actions/runs/50292513903) and [Pages](https://github.com/ikooq/rundiff/actions/runs/50292513968) passed on merge commit `0aff0d8` ([PR 49](https://github.com/ikooq/rundiff/pull/49)). On the public demo all scripts and styles carry version `d04223e3f9bb`. **Analyze run** is the main button, **Export report** and **Copy Markdown summary** are hidden before a result and shown after the offline **Five-run history** (no request), **Get RunDiff** opens docs/INSTALL.md (200 on GitHub), and at 390 px no element is wider than the page.

## v0.27.0: RunDiff from the terminal (preview)

- **Command line:** `node scripts/rundiff.js history <run-url>`, `analyze <run-url>` (the previous success), and `compare <baseline> <candidate>`, or two snapshot files offline. It gives the same analysis, matrix warning, and performance budget as the web app and the Action.
- **For people and for scripts:** text for reading, `--format json` for pipelines (stdout carries only the result), and the web app's Markdown and HTML. `--output` never replaces a file without `--force`.
- **Exit codes you can build on:** 0 written, 1 budget exceeded with `--fail-on-regression`, 2 wrong command line, 3 GitHub or a file unavailable.
- No dependencies and no token needed for public runs. A `GITHUB_TOKEN` is sent to api.github.com only. Not published to npm.

[Checks](https://github.com/ikooq/rundiff/actions/runs/50286299570) and [Pages](https://github.com/ikooq/rundiff/actions/runs/50286299751) passed on merge commit `27f0602` ([PR 48](https://github.com/ikooq/rundiff/pull/48)). On `main` after the merge, `node scripts/rundiff.js --version` printed 0.27.0. `history` of that merge commit's own Checks run as JSON gave 36 s against a median of 32 s from 2 timed earlier runs, so **Not enough data** for the default 3, exit 0. The web app is unchanged (assets `de651b9c9f82`), and Pages does not serve `scripts/`.

## v0.26.1: performance budgets in the GitHub Action

- **The budget in CI:** the Action now judges every run against a performance budget and reports it in the job summary and the new `budget-result`, `change-percent`, and `sample-count` outputs. Set the limits with `max-increase-percent`, `min-increase-seconds`, `minimum-samples`, and `max-duration-seconds`.
- **Fails only when asked:** `fail-on-regression: 'true'` fails the step when the budget is exceeded. Otherwise an exceeded budget is a warning.
- **A network problem is not your build's problem:** when GitHub cannot be read, the step passes with a warning and `result=unavailable`, unless `on-unavailable: fail`. A wrong run ID or missing permission still fails.
- **What failing can do:** a `workflow_run` job cannot change the run it analyzed, and its check is attached to the default branch, so it cannot block a pull request. [ACTION.md](ACTION.md#what-failing-can-and-cannot-do) explains how to gate instead.

[Checks](https://github.com/ikooq/rundiff/actions/runs/50283134702) and [Pages](https://github.com/ikooq/rundiff/actions/runs/50283134644) passed on merge commit `ac7578d` (PR 46). On the merge commit the Checks `action` job ran the action on a real runner: history Within budget (13 s against a 13 s median), previous Not enough data, a 1 s `max-duration-seconds` a warning ("Elapsed time: 13 s against a limit of 1 s."), and the same with `fail-on-regression` a failed step. The web app is unchanged (assets still `de651b9c9f82`, files match the commit). A `workflow_run` with this code needs the pin in `rundiff.yml` moved, which is not done yet.

## v0.26.0: performance budgets (preview)

- **Say how much slower is too slow:** add `max-increase-percent`, `min-increase-seconds`, `minimum-samples`, or `max-duration-seconds` to a RunDiff link. The result shows whether the run stayed within that budget, with the numbers and the limits applied.
- **Honest about what cannot be judged:** a failed, cancelled, or rerun run, or another workflow, is **Not comparable**. An unknown time or too few earlier runs is **Not enough data**. Neither is treated as faster or slower.
- Also in the Markdown and HTML exports. The page never blocks anything, and a budget is a limit, not a cause.
- Includes v0.25.1 below, which was merged without a release of its own.

[Checks](https://github.com/ikooq/rundiff/actions/runs/50275675898) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/50275675908) passed on merge commit `85e1bea` (PR 44; PR 43 merged as `586a79d`). On the public demo, all 3 entry assets carry version `de651b9c9f82`, and the published `budgets.js`, `analysis.js`, `budget-params.js`, and `main.js` match the merge commit. The history of [rust-analyzer 41552608051](https://github.com/rust-lang/rust-analyzer/actions/runs/41552608051) with `max-increase-percent=10&min-increase-seconds=30&minimum-samples=3` requested nothing until **Analyze history**, then 14 requests (9 API, 5 workflow files), and showed **Performance budget: Within budget**: 24 m 54 s against a median of 25 m 40 s, −46 s (−3%), 5 timed earlier runs. At 390 px no element wider than the page.

## v0.25.1: one analysis path for every product

- **The same result everywhere:** the web app and the GitHub Action now compose their results through one module. A test runs the web app, the Action, and the browser extension on the same ten scenarios and requires the same numbers and summary. [COMPATIBILITY.md](COMPATIBILITY.md) lists what may differ, such as the web app's matrix warning.
- **Clearer errors:** when GitHub's limit is reached or GitHub cannot be reached, the message says what happened, and the advice (try again, or use the offline example) follows it as its own sentence.
- The Action stays pinned to v0.20.1; updating it is the next step.

## v0.25.0: matrix values a job name hides

- **Same name, different work:** a job named from some of its matrix values, such as `dist (${{ matrix.target }})`, keeps its name when the others change, for example its runner. RunDiff now reads the workflow file at each run's commit and warns when they did: `"dist (aarch64-apple-darwin)" (os: macos-14 → macos-15)`. A history says in how many earlier runs, because the median may mix them.
- **Where it applies:** push, scheduled, manual, and merge-queue runs, with a matrix written out in the file. Pull request runs, matrices computed when the run starts, and jobs that call reusable workflows get no check and no warning.
- **A new connection:** the page now also connects to `raw.githubusercontent.com`, without credentials or referrer. Files are read by commit, kept for the page's life, and do not count against the 60 anonymous API requests an hour. Imports and offline examples read nothing.
- The Action stays pinned to v0.20.1.

[Checks](https://github.com/ikooq/rundiff/actions/runs/49742239547) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49742239579) passed on merge commit `cfe6c89`. On the public demo, all 36 scripts and styles carry version `68e8b12abf06`, the page's policy lists `https://raw.githubusercontent.com` under `connect-src`, and the published `matrix.js`, `workflow-yaml.js`, `workflow-file.js`, and `main.js` match the merge commit. The rust-analyzer pair link (41257001362 → 41367183126) requested nothing until **Compare runs**, then 4 API requests and 2 workflow files, and showed `The workflow file at each run's commit gives 2 jobs different matrix values…` (os: macos-14 → macos-15) as its only warning. The offline history example requested nothing. At 390 px no element wider than the page.

## v0.24.1: link preview and a clearer rate-limit error

- **Link preview:** a link to RunDiff shared in chat or on social sites shows a card with a real history result, a title, and a description, where the site supports Open Graph or Twitter cards.
- **When GitHub's anonymous limit is spent:** the error says the 60 requests an hour are shared by everyone on the same network or VPN, and the offline example becomes the main button.
- **Without JavaScript**, the page says what RunDiff does and links to the README.
- **Investigation feedback** issue template: what you tried to find out, whether the first result answered it, and what you still opened GitHub for.
- The Action stays pinned to v0.20.1.

[Checks](https://github.com/ikooq/rundiff/actions/runs/49730792947) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49730792911) passed on merge commit `5f3bec0`. On the public demo the page served `RunDiff: compare GitHub Actions runs and find slow jobs and steps`, the canonical and card tags, and the card itself (`image/png`, 51,906 bytes); with JavaScript on it showed one `h1` and no `noscript` text; with GitHub's answer replaced in the page by a spent quota (simulated, no request left the page), the error said the quota is shared on the network and **Try the offline example** was the primary button and had focus. No horizontal overflow at 390 px.

## v0.24.0: a cache step to check

- **Cache step:** **What stands out** now notes a step whose name says it restores a cache when it took 2 seconds or less in one run and 10 seconds or more in the other, or against its median in a history: `"Cache Rust" took 1 s, against 1 m in the baseline. It may have found nothing to restore; its log says whether it did.`
- **Checked before it shipped:** on 153 public runs in 17 repositories it fired 43 times, and in every readable log the step had found no cache. It reads only step names and times, so a cache restored inside another step is not seen.
- It is in the page, the Markdown summary, and the HTML report. The Action stays pinned to v0.20.1.

[Checks](https://github.com/ikooq/rundiff/actions/runs/49727810884) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49727810807) passed on merge commit `9992e90`, and a history link was opened on the public demo: nothing was requested until **Analyze history**, then 9 requests, and **What stands out** said `"Cache Go build outputs on release branches" took 1 s, against its median of 2 m 47 s from 5 of 5 earlier runs`. No horizontal overflow at 390 px.

## v0.23.0: history names the step

- **The step, not only the job:** in a history, each of the largest changes now ends with the step that differs most from its own median, for example `most in step "cargo test" +15 m 58 s (+840%)`. Before, only a two-run comparison named it. It is in the page, the Markdown summary, and the HTML report.
- **Honest about fewer runs:** when a step ran in fewer earlier runs than its job, the line says from how many.
- **Also in this release:** the run cache size limit of v0.22.4, which was merged without a release.
- The Action stays pinned to v0.20.1.

[Checks](https://github.com/ikooq/rundiff/actions/runs/49722101607) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49722101620) passed on merge commit `a8c9699`, and a history link was opened on the public demo: nothing was requested until **Analyze history**, then 4 requests, and **What stands out** ended the cancelled Windows job with `most in step "cargo test" +15 m 58 s (+840%)`. No horizontal overflow at 390 px.

## v0.22.4 (merged, not released): the run cache has a size limit

- **Bounded memory:** the cache of finished runs kept up to 90 entries of any size; 90 runs at the per-run limit would hold about 483 MB in one tab. It now also keeps at most 140,000 jobs and steps, about 37 MB.
- **Same reuse:** a repeated analysis, another mode on the same runs, and the history of the next run still read only what is new. Typical runs, of tens of jobs, are kept as before.
- The Action stays pinned to v0.20.1.

Merged as `0f73686` ([PR 31](https://github.com/ikooq/rundiff/pull/31)); [Checks](https://github.com/ikooq/rundiff/actions/runs/49635485978) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49635486442) passed. Not tagged: the owner chose to merge without a release, so the public demo runs it, and the next release will list it. On the public demo, against a **simulated** GitHub (runs of 1,000 jobs × 19 steps), the history of run 100 read 60 job pages, again none, the history of 101 only run 101's 10 pages, of 102 only 102's, and back to 100 only run 95's.

## v0.22.3: share links say what they do

- **Opened from a link:** the form says `Filled in from a shared link. Nothing is requested from GitHub until you choose Analyze history.` (or **Compare runs**), so a visitor knows the page is waiting for them and why.
- **Copy share link explains itself:** a hint under the buttons says why the button is disabled (no URL yet, both URLs needed, the result of **Previous successful run** not shown yet, or fields that differ from the result) or that the link holds only the run URLs.
- **Success looks like success:** **Share link copied** and **Markdown summary copied** are in the text colour, not the red of an error.
- The Action stays pinned to v0.20.1.

[Checks](https://github.com/ikooq/rundiff/actions/runs/49631522181) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49631522148) passed on merge commit `5d9078a`, and a history share link was opened on the public demo: the note showed, nothing was requested until **Analyze history**, and the hint explained the disabled button at 390 px.

## v0.22.2: say why a run did not load

- **Too large, said plainly:** a run with more than 20,000 jobs and steps together stops loading at the page that passes the limit, instead of after all of them, and says `This run has more than 20,000 jobs and steps together, the most RunDiff reads.` Before, it spoke of a snapshot nobody had imported, and an earlier run of that size was listed as **GitHub could not be reached**.
- **Reasons by kind:** each earlier run that did not load is named by what happened: not reachable, an answer RunDiff cannot use, jobs that changed while loading, too large, not found, an HTTP status, or the rate limit. Anything else reads **could not be loaded**, not a guess.
- The Action stays pinned to v0.20.1.

[Checks](https://github.com/ikooq/rundiff/actions/runs/49626953133) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49626953111) passed on merge commit `e2a23e0`. On the public demo a live history behaved as before, and a simulated GitHub showed the new reasons; no real run over the limit was used.

## v0.22.1: keyboard focus stays with you

- **Focus while loading:** starting an analysis from the keyboard no longer drops focus to the page. It moves to **Cancel** while loading, then to the heading of the result, to **Retry** after an error, or back to the button after a cancel.
- **Visible focus on the replay:** **Speed** and **Zoom** have the amber focus ring in the light theme too; the violet one was 2.6:1 on the dark panel.
- **Smaller fixes:** an `aria-label` that screen readers ignore is gone from the headline example, and the label of **Hide names and run numbers in the image** is a 44 px target.
- Checked on every view at 320 px and at desktop width, in both themes, and with the keyboard; not yet with a screen reader. See [VALIDATION.md](VALIDATION.md).
- The Action stays pinned to v0.20.1.

[Checks](https://github.com/ikooq/rundiff/actions/runs/49624304447) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49624304395) passed on merge commit `1735f10`, and focus and the replay's ring were checked on the public demo with a live run at desktop width and 390 px.

## v0.22.0: checked on 110 public runs

- **Checked on 110 public runs from 22 repositories**, each analyzed both ways a single URL allows: 210 results and 10 refusals that say why, no unexplained error. The method, the runs, and the limits are in [PUBLIC-RUNS.md](PUBLIC-RUNS.md); `npm run validate:public` repeats it.
- **Skipped jobs and steps are no longer warnings.** A skipped step did not run, so its time is not unknown. One deno comparison had shown 2,314 such warnings; the bat comparison went from 265 to 4.
- **Why no job ran:** a run that GitHub lists without jobs says why, from its conclusion: waiting for approval, as GitHub asks for some pull requests from forks, or a workflow that failed to start. The page, the Markdown summary, and the HTML report show it, and the warnings say the run has no jobs instead of calling its time unknown.
- **A dash for what did not run:** a skipped job or step shows a dash, and the row says **No time to compare**. A run in which no job ran reads **No jobs** or **Every job skipped** in its figures, chart, and exports, instead of **Unknown**. A time that should exist and does not still reads **Unknown**.
- The Action stays pinned to v0.20.1; its job summary gets these changes when the pin moves.
- **Pages publication:** the build job of `pages.yml` also has `pages: read`, after GitHub refused `actions/configure-pages` with `contents: read` alone.

[Checks](https://github.com/ikooq/rundiff/actions/runs/49619889869) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49619889927) passed on merge commit `78877c3`, and the new wording was checked on the public demo with live runs at desktop width and 390 px. Details are in [VALIDATION.md](VALIDATION.md) and [PUBLIC-RUNS.md](PUBLIC-RUNS.md).

## v0.21.0: zoom into the replay

- **Replay zoom:** choose 2×, 4×, 8×, or 16× to see part of the shared ruler around the selected moment, down to ten seconds. The visible part stays put while the line moves inside it. A bar cut by an edge fades there, and a job outside the visible part says when it ended or starts.
- **Playback follows the zoom:** at 1× the line crosses the visible part in 20 seconds, so a zoomed replay plays slower in run time and turns to the next part when the line leaves it.
- Zoom is not saved in share links or exports. A new comparison opens with the whole run.

[Checks](https://github.com/ikooq/rundiff/actions/runs/49541502142) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49541502066) passed on merge commit `b290023`, and the zoom was checked on the public demo at desktop width and 390 px. Details are in [VALIDATION.md](VALIDATION.md).

## v0.20.2: the public demo enforces the page policy

- **Content-Security-Policy on GitHub Pages:** the public demo now carries the same policy as the local server, in a `<meta>` element because Pages cannot send headers. The page may connect only to `api.github.com`, loads only its own scripts and styles, and runs nothing inline (AUDIT A9, found in the new 33-scenario browser checklist). Pages still cannot forbid framing; the local server does.
- **Handoff and checklist:** [HANDOFF.md](HANDOFF.md) for the next maintainer, and [BROWSER-CHECKLIST.md](BROWSER-CHECKLIST.md) with 33 scenarios and their last result.

[Checks](https://github.com/ikooq/rundiff/actions/runs/49534288817) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49534288713) passed on the merge commit, and a public browser check with a live analysis followed.

## v0.20.1: say which new jobs are named

- **Clearer warning:** when different jobs ran, the warning names only the jobs still running after the other side had ended, because only those can explain the difference, and now says so: `Only in the candidate and still running after the earlier runs ended: test (24).` Before, one name read as if it were the only new job (AUDIT A8, found in the v0.20.0 check). The same sentence appears in the page, Markdown, HTML reports, and the GitHub Action's summary.
- **Action pin:** `uses: ikooq/rundiff@dd1ce9fef8f2c84d1b5f17ff038b065ce4ea3b29 # v0.20.1`, the commit whose action passed the `action` CI job with this change.

[Checks](https://github.com/ikooq/rundiff/actions/runs/49529300163) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49529299996) passed on the merge commit, the [RunDiff workflow_run](https://github.com/ikooq/rundiff/actions/runs/49529344932) used the new pin, and a public browser check followed.

## v0.20.0: the same comparison in GitHub Actions (preview)

- **GitHub Action:** after each run of a workflow, a `workflow_run` workflow with `uses: ikooq/rundiff@167a7fbcc89fc3c01613749f597073eaacaf83ea` writes the RunDiff summary to its job summary: elapsed time against up to five earlier successes, what failed first, the jobs that changed most, and warnings. Outputs give the numbers for a threshold of your own.
- **Safe by default:** `actions: read` and the job's own token only; it checks out and runs nothing from the analyzed run, does not comment on pull requests, and keeps imported names out of the log. Private repositories work; their summaries have no link to the web app.
- **Preview:** not in the Marketplace and no `v1` tag. Pin the commit SHA above. Research and sources: [ACTION-RESEARCH.md](ACTION-RESEARCH.md); usage: [ACTION.md](ACTION.md).

On the merge commit, [Checks](https://github.com/ikooq/rundiff/actions/runs/49527622798) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49527622920) passed, and the first [RunDiff workflow_run](https://github.com/ikooq/rundiff/actions/runs/49527693985) summarized that Checks run. Details are in [VALIDATION.md](VALIDATION.md).

## v0.19.0: share what changed

- **Images:** **Download PNG** or **Download SVG** saves a picture of the result: elapsed times, the change, and up to twelve jobs on one clock, or each job against its earlier median. **Hide names and run numbers in the image** leaves out the repository, workflow, branch, run numbers, and job names. Drawn in the browser; nothing is uploaded.
- **Example links:** `?demo=slowdown`, `?demo=failure`, and `?demo=history` open an offline example directly, and **Copy share link** copies that link while an example is shown.
- **Readable Markdown:** the summary opens with a table of runs, outcomes, and elapsed time, and names are escaped only where they would start Markdown, so `test (ubuntu-latest, 3.11)` stays as written (AUDIT A6). Issue references such as `#12` and `GH-12` in names no longer link an issue when pasted on GitHub.

Details are in [VALIDATION.md](VALIDATION.md). [Checks](https://github.com/ikooq/rundiff/actions/runs/49522160226) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49522160246) passed on the merge commit, followed by a public browser check.

## v0.18.1: no false precision in the spread

When earlier runs varied by less than a second, **What stands out** said they differed from their median by `0 ms`. GitHub times are to the second, so it now says that at least half of them took within a second of their median, or that they all took the same time. With one earlier run it no longer says "all 1". Found in the v0.18.0 public check; see [VALIDATION.md](VALIDATION.md).

[Checks](https://github.com/ikooq/rundiff/actions/runs/49510756118) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49510756138) passed on the merge commit, followed by a public browser check.

## v0.18.0: why did your run change?

A new first screen asks **Why did your GitHub Actions run change?** and offers three offline examples: a slower run, a failed run, and a five-run history. The page has a dark graphite theme and the light one, following the system until you choose. The earlier median now says how many earlier runs it comes from, right beside it. The replay can play, at 1×, 2×, or 4×, and respects reduced motion. Skipped jobs are labeled on the ruler, and a failed run's summary line is red. Text contrast is checked by a test in both themes. Details are in [VALIDATION.md](VALIDATION.md) and [DESIGN.md](DESIGN.md).

[Checks](https://github.com/ikooq/rundiff/actions/runs/49507978250) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49507978543) passed on the merge commit, followed by a public browser check. No community announcement is part of this release.

## v0.17.0: what stands out, first

Every result now starts with a short list of observations: the jobs whose time changed most, with the step that changed most inside each, whether the run took longer or shorter than all earlier runs, job outcomes, jobs only in one run, how many jobs ran at once, and long stretches with no job running. The page, the Markdown summary, and the HTML report say the same thing. Nothing in it names a cause, and parallel job times are never added. A run in which no job started is now shown on its own after two requests instead of up to fourteen. Measurements are in [VALIDATION.md](VALIDATION.md) and [PERFORMANCE.md](PERFORMANCE.md).

[Checks](https://github.com/ikooq/rundiff/actions/runs/49487751314) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49487751391) passed on the merge commit, followed by a public browser check. No community announcement is part of this release.

## v0.16.0: history survives a missing run

One earlier run that GitHub could not return, because it was deleted, failed, or the connection dropped, used to end the whole history and discard the four that had loaded. RunDiff now compares with the runs that loaded and says first which were not: `Compared with 4 of 5 earlier successful runs.` After a quota answer it stops requesting and shows when the limit resets. Each run also keeps its branch, trigger, workflow, and source repository, so a shared link of two runs from different branches now warns about it. Loading names its stage and can be cancelled; an error offers Retry and the offline example. Measurements and limits are in [VALIDATION.md](VALIDATION.md); open findings are in [AUDIT.md](AUDIT.md).

[Checks](https://github.com/ikooq/rundiff/actions/runs/49481721169) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49481721028) passed on the merge commit, followed by a public browser check. No community announcement is part of this release.

## v0.15.1: exports read like the page

The page showed `1 h 47 m 10 s`, but the Markdown summary and the HTML report wrote `6430.00 s`. Those exports are what people paste into a pull request, so they now use the units of the page. The HTML report also no longer prints `NaN s` or a negative time for a missing or broken duration. Measurements and limits are in [VALIDATION.md](VALIDATION.md).

[Checks](https://github.com/ikooq/rundiff/actions/runs/49476342584) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49476342631) passed on the merge commit, followed by a public browser check. No community announcement is part of this release.

## v0.15.0: a second analysis costs less

RunDiff used to download every run again for each analysis, even runs it had just read. Within one visit it now keeps completed runs in memory, so analyzing a second failed check of the same run, switching modes, or moving to the next run of the workflow asks only for what can still change. In the measured sequences that saved about one request in four. Measurements and limits are in [VALIDATION.md](VALIDATION.md).

[Checks](https://github.com/ikooq/rundiff/actions/runs/49464505059) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49464505011) passed on the merge commit, followed by a public browser check. No community announcement is part of this release.

## v0.14.1: large runs survive a GitHub timeout

GitHub sometimes gives up on a list of 100 jobs after about ten seconds, and one such answer used to end the whole analysis. RunDiff now asks for the same jobs in smaller pages and keeps what it already has. Other requests are repeated once after a transient failure. The loading message says that large runs can take a minute or more. Measurements and limits are in [VALIDATION.md](VALIDATION.md).

[Checks](https://github.com/ikooq/rundiff/actions/runs/49457400643) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49457400626) passed on the merge commit, followed by a public browser check. No community announcement is part of this release.

## v0.14.0: paste the link of a failed check

GitHub opens a job page from a pull request check, and RunDiff used to reject that link. It now accepts it and analyzes the run in the attempt that job belongs to, so a failed check does not turn into a later successful rerun. A pull request link gets a message that says what to paste instead. Measurements and limits are in [VALIDATION.md](VALIDATION.md).

[Checks](https://github.com/ikooq/rundiff/actions/runs/49381685261) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49381685195) passed on the merge commit, followed by a public browser check. No community announcement is part of this release.

## v0.13.0: a run that skipped its jobs is no longer "faster"

A run that skips its long jobs is short, and RunDiff used to report that as a speedup without mentioning the missing jobs. It now labels the difference **Different jobs ran** and names the jobs, in history, pairs, Markdown, and HTML exports. Measurements and limits are in [VALIDATION.md](VALIDATION.md).

[Checks](https://github.com/ikooq/rundiff/actions/runs/49376888519) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49376888550) passed on the merge commit, followed by a public browser check. No community announcement is part of this release.

## v0.12.0: a useful result without a baseline

A run with no earlier success used to end with only an error, even when GitHub had returned everything about it. **Compare with history** now shows that run on its own: elapsed time, what failed first, its jobs, and why there is no baseline. Workflows required by an organization no longer produce a misleading "Run or attempt not found". Measurements and limits are in [VALIDATION.md](VALIDATION.md).

[Checks](https://github.com/ikooq/rundiff/actions/runs/49367907093) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49367907076) passed on the merge commit, followed by a public browser check. No community announcement is part of this release.

## v0.11.0: failed runs are no longer "faster"

A run that failed after one minute used to be shown as more than 90% faster than a complete one. RunDiff now labels such a difference **Not a speedup** and shows **What failed first**: the unsuccessful jobs by finish time, the failed step, and a link to the log. Both appear in history, pairs, Markdown, and HTML exports. Order is an observation, not a proven cause. Measurements and limits are in [VALIDATION.md](VALIDATION.md).

[Checks](https://github.com/ikooq/rundiff/actions/runs/49364898692) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49364898677) passed on the merge commit, followed by a public browser check. No community announcement is part of this release.

## v0.10.1: no mixed files after a release

GitHub Pages lets browsers keep files for ten minutes, so someone who used the app just before a release could get a new page running old modules. The build now gives every module and stylesheet link one version derived from their content. A cached page can still show the previous release for up to ten minutes. The README and first-screen images now match the current interface.

[Checks](https://github.com/ikooq/rundiff/actions/runs/49361573234) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49361572984) passed on the merge commit, followed by a public browser check. No community announcement is part of this release.

## v0.10.0: a baseline for new pull requests

The first run on a new branch used to end with "No previous successful run found". Both one-URL modes now compare it with the repository's default branch when its own branch has no usable earlier success. The result says that the baseline comes from a different branch, and that notice stays in the replay, Markdown summary, and HTML report. The two branches are never mixed in one sample. Measurements and limits are in [VALIDATION.md](VALIDATION.md).

[Checks](https://github.com/ikooq/rundiff/actions/runs/49359599086) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49359599317) passed on the merge commit, followed by a public browser check. No community announcement is part of this release.

## v0.9.0: from history to replay, for fewer API requests

Each earlier run in a history result now has a **Replay** button. It opens that run beside the candidate with jobs, steps, and the shared clock, and **Back to history** returns to the same result. Both use snapshots already loaded, so neither makes an API request. Previously this meant copying two URLs into another form, losing the history, and downloading both runs again.

A history analysis now needs about 8–9 anonymous API requests instead of 13–19 on the measured public workflows. Run metadata from the listing is reused, and long histories are narrowed by creation time instead of being read page by page. If run numbers and creation times disagree, the complete search still runs. An unfinished candidate is rejected after one request. The count of excluded reruns now covers only reruns that could have entered the sample. Measurements and limits are in [VALIDATION.md](VALIDATION.md).

[Checks](https://github.com/ikooq/rundiff/actions/runs/49357957452) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49357958251) passed on the merge commit, followed by a public browser check of the offline and live paths. No community announcement is part of this release.

## v0.8.0: reliable history and rerun replay

The first screen now opens the one-URL history workflow; explicit pair links still open the two-run form without fetching automatically. History discovery no longer fails automatically after 300 listed successes. It filters by the candidate creation time, divides saturated GitHub API result windows, and returns early only when run numbers prove the nearest eligible baselines. A 24-listing-request ceiling and the anonymous API quota remain practical limits; an unverified result is never presented as nearest.

Replay no longer places jobs that finished before a selected rerun at 0:00. Such jobs are labeled, while jobs spanning the attempt start are clipped to the replay ruler. History job aggregation indexes each comparison once, reducing CPU work for large workflows without changing the calculated result. The verification record and its limits are in [VALIDATION.md](VALIDATION.md).

[Checks](https://github.com/ikooq/rundiff/actions/runs/49346071551) and [Pages publication](https://github.com/ikooq/rundiff/actions/runs/49346071368) passed for the implementation commit. The public Pages browser check confirmed the default history form, offline five-run result, and 390 px layout. No community announcement is part of this release.

## v0.7.0: history you can inspect and share

Post-deployment Chrome checks on the tagged public Pages site passed for the offline five-run example, a live five-run history, a live two-run comparison, share-link prefill without automatic comparison, Markdown copy, HTML download, keyboard step expansion, and 390 px document width. A follow-up verified public JSON import, the manual-copy fallback when clipboard writing is denied, forced-colors layout, and rejection of an invalid snapshot without retaining an old result. The repository social preview is uploaded and visible in public metadata. Details and links are in [VALIDATION.md](VALIDATION.md).

History now shows the candidate outcome and six individual elapsed-time observations. Failed and cancelled candidate jobs are prioritized in the overview. Synthetic examples no longer link to nonexistent GitHub runs. A history link carries only a public candidate run URL and `mode=history`; opening it fills the form without starting network requests. History results can be copied as bounded Markdown or exported as script-free standalone HTML. The five-run loader reuses candidate metadata and loads baselines in pairs while retaining bounded, order-independent discovery. A public CI history measured 13 requests and 4.8 seconds on 2026-12-09; this is one network observation, not a latency promise.

The first-screen, desktop history, mobile history, and social card images were refreshed from the local browser on 2026-12-09. GitHub's repository social-preview setting requires a separate upload; the checked-in image was uploaded during the follow-up above. [CI](https://github.com/ikooq/rundiff/actions/runs/48310794562) and [Pages deployment](https://github.com/ikooq/rundiff/actions/runs/48310794544) passed on the feature merge; HTTPS delivery was checked. The interactive public-browser check followed later, as recorded in [VALIDATION.md](VALIDATION.md). No promotional posts were sent.

## v0.6.0: compare with history

One public run URL can now be compared with up to five earlier completed, successful first attempts of the same workflow and branch. RunDiff shows their observed elapsed-time median and range, candidate change, sample size, and job-level coverage. A synthetic offline example demonstrates the view. Rerun baselines are excluded because they may contain only selected jobs; a rerun candidate remains visibly qualified. The anonymous API quota is a practical limit for this multi-run view.

The live API client, 63 local tests, static build, [CI](https://github.com/ikooq/rundiff/actions/runs/48300891260), [Pages deployment](https://github.com/ikooq/rundiff/actions/runs/48300891325), and public-browser history and pair flows passed as recorded in [VALIDATION.md](VALIDATION.md). Four reproducible public cases are in [CASES.md](CASES.md), and launch drafts are in [LAUNCH.md](LAUNCH.md). No community posts have been sent.

The 1280 × 640 [social-preview.png](images/social-preview.png) was built from the checked-in replay screenshot and visually inspected. `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/social-preview.ps1` regenerates it on Windows. Upload it in the repository's **Settings → General → Social preview** if a repository card image is wanted; GitHub does not use the checked-in file automatically. The upload has not been performed in this release.

## v0.5.0

This release adds **Run replay**, a shared elapsed-time ruler for two GitHub Actions runs. A slider and jump control show which jobs and steps were active at any selected moment, including parallel jobs. A redesigned timing workbench makes the synthetic 4:08 versus 8:00 example visible before any API request. The ruler shows at most 12 job tracks while its time horizon and activity readout cover all jobs; the complete comparison remains below. Missing timings and unpaired duplicate names remain explicit. The timeline is an observation of timing and overlap, not a dependency or root-cause analysis.

The [two-minute demonstration](DEMO.md) works without GitHub API access after the app loads. Browser, CI, and Pages evidence is recorded in [VALIDATION.md](VALIDATION.md). No community posts have been sent.

## v0.4.0

This release adds a bounded Markdown summary that the user can copy into a PR or issue. It includes verified run links, elapsed wall time, outcomes, warnings, and up to ten jobs; it does not post anything to GitHub. Clipboard failure exposes a manual-copy field. The generator, browser UI, fallback, malicious-string cases, CI, and public Pages were verified as recorded in [VALIDATION.md](VALIDATION.md). No community messages have been sent.

## v0.3.0

This release adds a one-URL path: find the previous successful run of the same workflow and branch, compare the selected attempts, then share the resolved pair. Search scans at most 300 successful runs and reports when that bound or the anonymous API limit prevents a result. The implementation follows [GitHub's workflow-run REST endpoints](https://docs.github.com/en/rest/actions/workflow-runs). [Checks](https://github.com/ikooq/rundiff/actions/runs/48078426699) and [Pages deployment](https://github.com/ikooq/rundiff/actions/runs/48078426587) passed on the tagged commit. The public browser flow also passed with direct anonymous GitHub API requests after its quota reset; details are in [VALIDATION.md](VALIDATION.md). No community posts have been sent.

## v0.2.0

This release adds shareable comparison links. The link carries two public GitHub Actions run URLs and pre-fills the form; the visitor starts the API request explicitly. It also adds contributor guidance, issue templates, and repository topics. [Checks](https://github.com/ikooq/rundiff/actions/runs/48073243238) and [Pages deployment](https://github.com/ikooq/rundiff/actions/runs/48073243093) passed on the integration commit; the public browser check is recorded in [VALIDATION.md](VALIDATION.md). Draft technical and short community posts are in [LAUNCH.md](LAUNCH.md); they have not been posted.

## v0.1.1 history

v0.1.0 remains at `c117b6846b0f8a6065faa3b522daa1b65d52fa22`. The 0.1.1 patch release adds the Pages deployment, published demo links, and the QA fix that clears an old comparison after invalid form submission. The second agent's test record is in [QA.md](QA.md). [Checks](https://github.com/ikooq/rundiff/actions/runs/48037902787) and [Pages deployment](https://github.com/ikooq/rundiff/actions/runs/48037902817) passed on the integrated code, followed by a public browser smoke check.

## Release gate

- Run `npm run check`, `npm test`, and `npm run build` from a clean checkout on Node 22+.
- Exercise the demo, two public run URLs, an explicit rerun attempt, JSON import, and standalone report export in a browser.
- Check mobile layout and keyboard operation. Verify that untrusted text is inert.
- Confirm anonymous API limits are explained, and missing timings remain unknown.
- Check README screenshots against the actual app. Run `npm run smoke:live -- BASELINE_URL CANDIDATE_URL` on a completed pair.
- Inspect CI before tagging. Record actual results in VALIDATION.md; do not treat a successful build alone as release approval.

## GitHub Pages deployment

The application is a static site. No API keys, backend, npm install, or bundler are needed.

The repository uses `.github/workflows/pages.yml` on pushes to `main`. It runs syntax checks, tests, and build before uploading `dist/`; a separate job deploys with only `pages: write` and `id-token: write`. GitHub Pages uses the GitHub Actions source. The public demo is https://ikooq.github.io/rundiff/.

## Draft release notes

RunDiff compares two GitHub Actions runs directly in your browser. See which jobs and steps changed duration or outcome, explore a synthetic demo, import schema-versioned snapshots, and export a script-free HTML report.

Limitations: public github.com runs only for live fetching; anonymous API quotas apply. Step matching uses exact unique names and never guesses duplicate matches or renames. Added/removed indicates presence in the selected attempt, not necessarily a workflow definition change. Reruns can contain only selected jobs. Run elapsed time ends at the latest known non-skipped job finish and can cover a partial rerun; it is not billed runner time. Timing differences do not prove a cause. JSON imports must use RunDiff schemaVersion 1.

## Launch drafts (do not auto-post)

Show HN title: `Show HN: RunDiff – compare GitHub Actions runs in your browser`

Suggested first comment:

> I built RunDiff to make a common CI question quicker to answer: which jobs and steps changed between two GitHub Actions runs? Paste two public run links into the browser demo, or try the synthetic example without API requests. The report shows measured differences; it does not infer causes from timings. Reruns may contain only selected jobs, and anonymous GitHub API requests are rate-limited. The code and limitations are in the repository. I would especially value feedback on matching matrix jobs and handling incomplete run data.

Replace “I built” with the author’s own description before posting. Link the [demo](https://ikooq.github.io/rundiff/) and [source](https://github.com/ikooq/rundiff). Show HN requires something visitors can try; follow its current rules and participate in the discussion without asking for votes.

Short Reddit-style draft for a relevant CI community, subject to its current self-promotion rules:

> I made a small browser tool to compare two public GitHub Actions runs. It pairs jobs and steps by name and shows where duration or outcome changed. There is a one-click sample and local JSON import. If you regularly investigate slow CI, which comparison details are missing from GitHub’s UI for you? [demo](https://ikooq.github.io/rundiff/) [source](https://github.com/ikooq/rundiff)

Technical article outline: how attempt-specific jobs pagination works; why updated_at is not a completion timestamp; how unique step-name matching handles inserted steps; what the report can and cannot establish.

After release, seek feedback in relevant developer communities according to their current posting rules. No promotional messages have been sent.
