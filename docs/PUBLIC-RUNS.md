# RunDiff on 110 public runs

## Repeated on current code — 2026-12-18

The same 110 runs from 22 repositories (`work/public-validation/sample.txt`) were checked again on `main` `72d6d50` (v0.28.0 code). The check now runs the shared path that the web app, the Action, and the command line use (`analyzePair`, `analyzeLoadedHistory`). It judges each result against the Action's default performance budget, and checks that the budget's result is known, its numbers are null or finite, it never fails without being asked, and it is never exceeded without an increase. Requests went through `gh`.

| Mode | Result | Refused, with a reason for the reader | Timed out | Unexplained | Requests (median, max) | Seconds (median, max) |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| Previous successful run | 97 | 13 | 0 | 0 | 5, 23 | 8.5, 76.6 |
| Compare with history | 108 | 2 | 0 | 0 | 7, 16 | 13.4, 83.8 |

- **No unexplained result.**
- **Refused, ten times as on 2026-12-15:** `No previous successful run found…`, with the pointer to **Compare with history**.
- **Refused, five times because of GitHub:** 3 previous and 2 history analyses of 5 runs (python/cpython ×2, denoland/deno, junegunn/fzf, jqlang/jq) got `Could not reach GitHub, or it did not answer in time.` Analyzed again right after, all 5 gave results in both modes with no problem.
- **Budgets,** with the defaults (more than 25 % and 30 s; at least 3 timed earlier runs):
  - history: 50 within budget, 44 not comparable (failed, cancelled, rerun, or no jobs), 12 not enough data, 2 exceeded;
  - previous success: 59 not enough data (one earlier run is fewer than 3), 38 not comparable.
- **The two exceeded budgets are real increases over earlier runs:**
  - [actions/setup-python 48599887014](https://github.com/actions/setup-python/actions/runs/48599887014): 8 m 34 s against a median of 5 m 37 s (+52.5 %);
  - [sveltejs/svelte 49545265548](https://github.com/sveltejs/svelte/actions/runs/49545265548): 4 m 11 s against 3 m 16 s from 3 runs (+28.1 %), above the earlier range.
- **Not covered:** the matrix warning. It needs workflow files, which this check does not read.

The earlier check follows.

## Checked on 2026-12-15

Checked on 2026-12-15 with `npm run validate:public` on commit `d85b981`: 110 recent runs from 22 public repositories, each analyzed the two ways a reader can start from one URL, **Previous successful run** and **Compare with history**. These are 220 analyses through the page's own loaders, calculations, exports, and views. The result supports the v1.0 criterion of 100 public runs across 15 repositories without an unexplained error ([ROADMAP.md](ROADMAP.md)).

The check describes what RunDiff showed. It does not say why any run took the time it did.

## Result

| Mode | Result | Refused, with a reason for the reader | Timed out | Unexplained | Requests (median, max) | Seconds (median, max) |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| Previous successful run | 100 | 10 | 0 | 0 | 4, 15 | 5.4, 69.2 |
| Compare with history | 110 | 0 | 0 | 0 | 7, 13 | 7.6, 46.6 |

- **Every refusal was checked against GitHub.** All 10 say `No previous successful run found for this workflow on this branch` (and, in 9, `or the default branch`), with a pointer to **Compare with history**. For each, the API listed no earlier success of that workflow from the same source on the run's branch or on the default branch. In seven of the ten the default branch does have successes, but every one came from a fork whose branch has the same name, such as 515 runs of `Check labels` in python/cpython; RunDiff rightly does not compare with another repository's code.
- **History never refused.** 79 runs were compared with five earlier successes, 15 with one to four, and 16 were shown on their own: 9 without an earlier success, and 7 in which no job started.
- **The replay drew a timeline** in all 100 two-run results.
- **A network gap was handled as the page would handle it.** For about 40 seconds of the final pass, 7 analyses of 6 runs got no answer from GitHub through `gh`. Each stopped with `Could not reach GitHub, or it did not answer in time.` and a pointer to retry, and one history that was loading at the time kept 4 of its 5 earlier runs and named the one it could not load ([vite 49532132846](https://github.com/vitejs/vite/actions/runs/49532132846)). Rerun minutes later, the 7 gave the same outcomes as in the pass before; the table counts the rerun.

## Found and fixed

The first pass on the same 110 runs, before the fixes, found three defects on the page, and checking them in the browser found a fourth; [AUDIT.md](AUDIT.md) has the details.

- **A10: skipped steps were warned about as unknown.** The 97 two-run results carried 6,826 warnings, 6,648 of them `… has an unknown duration`, up to 2,320 in one deno comparison. After the fix the 100 results carry 200, at most 22 in one. The 18 that remain are real: 17 are steps that GitHub left `pending` or `in_progress` with no end time in a deno macOS release job that failed, and one is a `Complete job` step still `in_progress` in another deno run.
- **A11: a run without jobs was said to have ended.** Six pull requests from forks were waiting for approval (`action_required`) and one workflow failed to start (`startup_failure`). They now say so under **Why no job ran**. A seventh had been approved and rerun between the passes, so the final pass met it as attempt 2.
- **A12: a step that did not run showed Unknown.** It shows a dash, and the row says **No time to compare**.
- **A13: a run in which no job ran showed Unknown as its time.** Its figures, chart, and exports now read **No jobs** or **Every job skipped**, and its change **No time to compare**.

After the fixes, a pass on `50fafb3` and the final pass on `d85b981` had no unexplained result. The first pass also flagged four results and three timeouts that were not RunDiff's fault:

- The check reported the word `RunDiff` in images that hide names. The workflow of ikooq/rundiff is called **RunDiff**, which is also the image title. The check now ignores words every image shows.
- The three timeouts ended at the same moment, after about 16,320 seconds: the computer slept for 4 h 32 min (Windows power log), and every request in flight timed out on waking. Repeated by hand, one of them took 27 seconds and 10 requests, and all three passed in the final pass.

## What the check looks for

For every analysis, as the page would run it:

- Every job and step of both runs appears in exactly one row, so nothing is lost or counted twice.
- Durations are `null` or a non-negative number; every change is candidate minus baseline, or `null`; replay bars stay on the ruler.
- In history, the counts add up, the median lies within the earlier range, and each candidate job name appears once. Each earlier run also passes the two-run checks, as **Replay** would show it.
- The summary, Markdown, HTML report, image, and the views built in a test DOM contain no `NaN`, `undefined`, `Infinity`, or `[object …]` outside names taken from the run.
- The HTML report has no script, frame, event handler, or `javascript:` link.
- The image with hidden names shows no repository, workflow, branch, run number, or long job name.
- Nothing shaped like a GitHub token appears in any output or saved result.

A thrown error counts as explained only when it is a message written for a reader. A `TypeError` or similar counts as unexplained.

## The sample

Five runs from each repository's 100 newest completed runs: a push success, a pull-request success, a failure, a rerun, and another conclusion, then the newest runs of other workflows. The list was chosen once and analyzed again after each fix.

- Repositories: ikooq/rundiff, actions/runner, actions/setup-python, cli/cli, microsoft/TypeScript, python/cpython, vitejs/vite, denoland/deno, react/react (requested as facebook/react), tailwindlabs/tailwindcss, astral-sh/ruff, pallets/flask, psf/requests, sveltejs/svelte, BurntSushi/ripgrep, sharkdp/bat, junegunn/fzf, jqlang/jq, golangci/golangci-lint, prettier/prettier, eslint/eslint, rust-lang/rust-analyzer.
- Conclusions in the final pass: success 74, failure 19, cancelled 6, action required 6, skipped 4, startup failure 1. Nine were reruns.
- Jobs per run: 0 to 306, median 1. Busy repositories run many one-job bot workflows (labels, triage, locking), so 56 runs have one job or none; 34 have ten or more, and 4 have more than a hundred.

## Observations, not defects

- **Workflow names that differ** (3 comparisons) were Dependabot runs whose name names the update. Different names there mean different work, so the warning stays.
- **Different triggers** (33 comparisons) come from pull requests whose branch had no earlier success, so the baseline came from a push on the default branch. The page says so.
- **A run that skipped every job** still loads earlier runs in history, because they show how long those jobs usually take. Its own time is reported as absent, not unknown.

## Limits

- Requests went through `gh`, signed in, to fit 220 analyses into one hour; the page uses the anonymous API. Both reach the same public endpoints through the same client code. The anonymous path was checked in the browser on four of these runs, recorded as [BROWSER-CHECKLIST.md](BROWSER-CHECKLIST.md) scenario 35.
- Views were built in the test DOM, not laid out in a browser. Layout, focus, and narrow screens are covered by the browser checklist, not by this check.
- The checks are internal consistency and safety. They do not compare RunDiff's times with another clock; the times are GitHub's timestamps.
- Runs change: approvals, reruns, and deletions alter what the same URL shows. The table below is the final pass.

## Reproduce

```sh
npm run validate:public -- --per-repo 5 owner/repo other/repo
npm run validate:public -- --urls work/public-validation/sample.txt
```

The first form chooses new runs and writes their list to ignored `work/public-validation/sample.txt`; the second analyzes a saved list. Results go to `results.json` and `summary.md` in the same folder, and the exit code is 1 when anything is unexplained. Keep the computer awake while it runs.

<details>
<summary>The 110 runs and their final result</summary>

| Run | Conclusion | Jobs | Previous successful run | History |
| --- | --- | ---: | --- | --- |
| [ikooq/rundiff 49546218438](https://github.com/ikooq/rundiff/actions/runs/49546218438) | success | 3 | result | 5 earlier |
| [ikooq/rundiff 49545493651](https://github.com/ikooq/rundiff/actions/runs/49545493651) | success | 3 | result | 1 earlier |
| [ikooq/rundiff 49546270895](https://github.com/ikooq/rundiff/actions/runs/49546270895) | success | 1 | result | 5 earlier |
| [ikooq/rundiff 49546218449](https://github.com/ikooq/rundiff/actions/runs/49546218449) | success | 2 | result | 5 earlier |
| [ikooq/rundiff 49545885797](https://github.com/ikooq/rundiff/actions/runs/49545885797) | success | 1 | result | 5 earlier |
| [actions/runner 49387161430](https://github.com/actions/runner/actions/runs/49387161430) | success | 10 | result | 5 earlier |
| [actions/runner 49466645449](https://github.com/actions/runner/actions/runs/49466645449) | success | 10 | result | 5 earlier |
| [actions/runner 49233439666](https://github.com/actions/runner/actions/runs/49233439666) | failure | 1 | refused | run alone |
| [actions/runner 49538166714](https://github.com/actions/runner/actions/runs/49538166714) | action required | 0 | result | run alone |
| [actions/runner 49538163874](https://github.com/actions/runner/actions/runs/49538163874) | action required | 0 | result | run alone |
| [actions/setup-python 48599887014](https://github.com/actions/setup-python/actions/runs/48599887014) | success | 196 | result | 5 earlier |
| [actions/setup-python 48732916523](https://github.com/actions/setup-python/actions/runs/48732916523) | success | 306 | result | 1 earlier |
| [actions/setup-python 49165942163](https://github.com/actions/setup-python/actions/runs/49165942163) | failure | 1 | result | 5 earlier |
| [actions/setup-python 49457025564](https://github.com/actions/setup-python/actions/runs/49457025564) | success | 66 | result | 5 earlier |
| [actions/setup-python 49060545784](https://github.com/actions/setup-python/actions/runs/49060545784) | success | 1 | result | 5 earlier |
| [cli/cli 49382661652](https://github.com/cli/cli/actions/runs/49382661652) | success, attempt 2 | 2 | result | 5 earlier |
| [cli/cli 49372821317](https://github.com/cli/cli/actions/runs/49372821317) | failure | 1 | refused | run alone |
| [cli/cli 49382660147](https://github.com/cli/cli/actions/runs/49382660147) | success, attempt 2 | 7 | result | 5 earlier |
| [cli/cli 49390792792](https://github.com/cli/cli/actions/runs/49390792792) | skipped | 7 | result | 5 earlier |
| [cli/cli 49543811779](https://github.com/cli/cli/actions/runs/49543811779) | success | 1 | result | 5 earlier |
| [microsoft/TypeScript 49427526171](https://github.com/microsoft/TypeScript/actions/runs/49427526171) | success | 1 | result | 5 earlier |
| [microsoft/TypeScript 49469209940](https://github.com/microsoft/TypeScript/actions/runs/49469209940) | success | 29 | result | 5 earlier |
| [microsoft/TypeScript 49466107018](https://github.com/microsoft/TypeScript/actions/runs/49466107018) | failure | 29 | result | 5 earlier |
| [microsoft/TypeScript 49420042073](https://github.com/microsoft/TypeScript/actions/runs/49420042073) | success, attempt 2 | 29 | result | 5 earlier |
| [microsoft/TypeScript 49487890963](https://github.com/microsoft/TypeScript/actions/runs/49487890963) | success, attempt 2 | 1 | result | 5 earlier |
| [python/cpython 49541521930](https://github.com/python/cpython/actions/runs/49541521930) | success | 9 | result | 5 earlier |
| [python/cpython 49548046352](https://github.com/python/cpython/actions/runs/49548046352) | success | 2 | result | 2 earlier |
| [python/cpython 49548046627](https://github.com/python/cpython/actions/runs/49548046627) | failure | 2 | refused | run alone |
| [python/cpython 49518469083](https://github.com/python/cpython/actions/runs/49518469083) | cancelled | 43 | result | 5 earlier |
| [python/cpython 49541521777](https://github.com/python/cpython/actions/runs/49541521777) | success | 17 | result | 5 earlier |
| [vitejs/vite 49529473385](https://github.com/vitejs/vite/actions/runs/49529473385) | success | 10 | result | 5 earlier |
| [vitejs/vite 49532132846](https://github.com/vitejs/vite/actions/runs/49532132846) | success | 10 | result | 4 earlier, 1 not loaded |
| [vitejs/vite 49532127394](https://github.com/vitejs/vite/actions/runs/49532127394) | failure | 10 | result | 5 earlier |
| [vitejs/vite 49532132786](https://github.com/vitejs/vite/actions/runs/49532132786) | skipped | 1 | result | 5 earlier |
| [vitejs/vite 49532132779](https://github.com/vitejs/vite/actions/runs/49532132779) | success | 1 | result | 5 earlier |
| [denoland/deno 49460152221](https://github.com/denoland/deno/actions/runs/49460152221) | success | 1 | refused | run alone |
| [denoland/deno 49475678606](https://github.com/denoland/deno/actions/runs/49475678606) | failure | 118 | result | 5 earlier |
| [denoland/deno 49460152362](https://github.com/denoland/deno/actions/runs/49460152362) | success, attempt 2 | 134 | result | 5 earlier |
| [denoland/deno 49541986139](https://github.com/denoland/deno/actions/runs/49541986139) | action required | 0 | result | run alone |
| [denoland/deno 49514748182](https://github.com/denoland/deno/actions/runs/49514748182) | cancelled | 10 | result | 5 earlier |
| [react/react 49435332771](https://github.com/react/react/actions/runs/49435332771) | success | 4 | result | 5 earlier |
| [react/react 49539651575](https://github.com/react/react/actions/runs/49539651575) | action required | 0 | result | run alone |
| [react/react 49547937047](https://github.com/react/react/actions/runs/49547937047) | success | 1 | result | 5 earlier |
| [react/react 49547507464](https://github.com/react/react/actions/runs/49547507464) | success | 1 | result | 5 earlier |
| [react/react 49539651488](https://github.com/react/react/actions/runs/49539651488) | action required | 0 | result | run alone |
| [tailwindlabs/tailwindcss 48361696835](https://github.com/tailwindlabs/tailwindcss/actions/runs/48361696835) | success | 14 | result | 5 earlier |
| [tailwindlabs/tailwindcss 48365644649](https://github.com/tailwindlabs/tailwindcss/actions/runs/48365644649) | success | 9 | result | 5 earlier |
| [tailwindlabs/tailwindcss 48361696790](https://github.com/tailwindlabs/tailwindcss/actions/runs/48361696790) | failure | 25 | result | 5 earlier |
| [tailwindlabs/tailwindcss 48358815391](https://github.com/tailwindlabs/tailwindcss/actions/runs/48358815391) | success, attempt 2 | 3 | result | 5 earlier |
| [tailwindlabs/tailwindcss 49169710442](https://github.com/tailwindlabs/tailwindcss/actions/runs/49169710442) | action required | 0 | result | run alone |
| [astral-sh/ruff 49547491310](https://github.com/astral-sh/ruff/actions/runs/49547491310) | success | 1 | result | 5 earlier |
| [astral-sh/ruff 49547663664](https://github.com/astral-sh/ruff/actions/runs/49547663664) | success | 19 | result | 5 earlier |
| [astral-sh/ruff 49528668989](https://github.com/astral-sh/ruff/actions/runs/49528668989) | failure | 53 | result | 5 earlier |
| [astral-sh/ruff 49527233574](https://github.com/astral-sh/ruff/actions/runs/49527233574) | success, attempt 2 | 42 | result | 2 earlier |
| [astral-sh/ruff 49544985853](https://github.com/astral-sh/ruff/actions/runs/49544985853) | cancelled | 53 | result | 5 earlier |
| [pallets/flask 41077465599](https://github.com/pallets/flask/actions/runs/41077465599) | success | 1 | result | 5 earlier |
| [pallets/flask 41077327237](https://github.com/pallets/flask/actions/runs/41077327237) | success | 1 | result | 5 earlier |
| [pallets/flask 37633292268](https://github.com/pallets/flask/actions/runs/37633292268) | failure | 12 | result | 5 earlier |
| [pallets/flask 49426380693](https://github.com/pallets/flask/actions/runs/49426380693) | success | 1 | result | 5 earlier |
| [pallets/flask 37632517706](https://github.com/pallets/flask/actions/runs/37632517706) | success | 1 | result | 3 earlier |
| [psf/requests 47872146504](https://github.com/psf/requests/actions/runs/47872146504) | success | 2 | result | 5 earlier |
| [psf/requests 47872167326](https://github.com/psf/requests/actions/runs/47872167326) | success | 1 | result | 3 earlier |
| [psf/requests 47872166939](https://github.com/psf/requests/actions/runs/47872166939) | failure | 1 | result | 5 earlier |
| [psf/requests 49425664382](https://github.com/psf/requests/actions/runs/49425664382) | success | 1 | result | 5 earlier |
| [psf/requests 49340581797](https://github.com/psf/requests/actions/runs/49340581797) | success | 1 | result | 5 earlier |
| [sveltejs/svelte 49537707503](https://github.com/sveltejs/svelte/actions/runs/49537707503) | success | 1 | result | 5 earlier |
| [sveltejs/svelte 49545265548](https://github.com/sveltejs/svelte/actions/runs/49545265548) | success | 9 | result | 3 earlier |
| [sveltejs/svelte 49537707074](https://github.com/sveltejs/svelte/actions/runs/49537707074) | failure | 9 | result | 5 earlier |
| [sveltejs/svelte 49547492409](https://github.com/sveltejs/svelte/actions/runs/49547492409) | skipped | 1 | result | 5 earlier |
| [sveltejs/svelte 49547492475](https://github.com/sveltejs/svelte/actions/runs/49547492475) | skipped | 1 | result | 5 earlier |
| [BurntSushi/ripgrep 45419825332](https://github.com/BurntSushi/ripgrep/actions/runs/45419825332) | success | 23 | result | 5 earlier |
| [BurntSushi/ripgrep 49471126601](https://github.com/BurntSushi/ripgrep/actions/runs/49471126601) | success | 23 | result | 5 earlier |
| [BurntSushi/ripgrep 49515343065](https://github.com/BurntSushi/ripgrep/actions/runs/49515343065) | failure | 23 | result | 5 earlier |
| [BurntSushi/ripgrep 45080939891](https://github.com/BurntSushi/ripgrep/actions/runs/45080939891) | success | 1 | result | 1 earlier |
| [BurntSushi/ripgrep 45080355946](https://github.com/BurntSushi/ripgrep/actions/runs/45080355946) | success | 18 | refused | run alone |
| [sharkdp/bat 49365061588](https://github.com/sharkdp/bat/actions/runs/49365061588) | success | 1 | result | 5 earlier |
| [sharkdp/bat 49538359238](https://github.com/sharkdp/bat/actions/runs/49538359238) | success | 1 | result | 2 earlier |
| [sharkdp/bat 49325069985](https://github.com/sharkdp/bat/actions/runs/49325069985) | failure | 1 | refused | run alone |
| [sharkdp/bat 49268558801](https://github.com/sharkdp/bat/actions/runs/49268558801) | cancelled | 23 | result | 5 earlier |
| [sharkdp/bat 49538359269](https://github.com/sharkdp/bat/actions/runs/49538359269) | success | 23 | result | 1 earlier |
| [junegunn/fzf 49293383721](https://github.com/junegunn/fzf/actions/runs/49293383721) | success | 1 | result | 5 earlier |
| [junegunn/fzf 49299914649](https://github.com/junegunn/fzf/actions/runs/49299914649) | success | 1 | result | 5 earlier |
| [junegunn/fzf 49299912939](https://github.com/junegunn/fzf/actions/runs/49299912939) | failure | 1 | result | 5 earlier |
| [junegunn/fzf 48964903335](https://github.com/junegunn/fzf/actions/runs/48964903335) | success, attempt 2 | 1 | result | 5 earlier |
| [junegunn/fzf 49299909909](https://github.com/junegunn/fzf/actions/runs/49299909909) | startup failure | 0 | refused | run alone |
| [jqlang/jq 49478784530](https://github.com/jqlang/jq/actions/runs/49478784530) | success | 2 | result | 5 earlier |
| [jqlang/jq 49478784614](https://github.com/jqlang/jq/actions/runs/49478784614) | success | 1 | result | 5 earlier |
| [jqlang/jq 49478784508](https://github.com/jqlang/jq/actions/runs/49478784508) | success | 2 | result | 5 earlier |
| [jqlang/jq 49478784568](https://github.com/jqlang/jq/actions/runs/49478784568) | success | 1 | result | 5 earlier |
| [jqlang/jq 49478784572](https://github.com/jqlang/jq/actions/runs/49478784572) | success | 16 | result | 5 earlier |
| [golangci/golangci-lint 49375995690](https://github.com/golangci/golangci-lint/actions/runs/49375995690) | success | 7 | result | 5 earlier |
| [golangci/golangci-lint 49359596957](https://github.com/golangci/golangci-lint/actions/runs/49359596957) | success | 1 | refused | run alone |
| [golangci/golangci-lint 49101493482](https://github.com/golangci/golangci-lint/actions/runs/49101493482) | failure | 1 | refused | run alone |
| [golangci/golangci-lint 49375995539](https://github.com/golangci/golangci-lint/actions/runs/49375995539) | success, attempt 2 | 1 | result | 5 earlier |
| [golangci/golangci-lint 49116013204](https://github.com/golangci/golangci-lint/actions/runs/49116013204) | cancelled | 3 | result | 5 earlier |
| [prettier/prettier 49502885113](https://github.com/prettier/prettier/actions/runs/49502885113) | success | 1 | result | 5 earlier |
| [prettier/prettier 49540675366](https://github.com/prettier/prettier/actions/runs/49540675366) | success | 1 | refused | run alone |
| [prettier/prettier 49540673840](https://github.com/prettier/prettier/actions/runs/49540673840) | failure | 1 | result | 5 earlier |
| [prettier/prettier 49540443862](https://github.com/prettier/prettier/actions/runs/49540443862) | cancelled | 1 | result | 5 earlier |
| [prettier/prettier 49541203151](https://github.com/prettier/prettier/actions/runs/49541203151) | success | 1 | result | 5 earlier |
| [eslint/eslint 49544359345](https://github.com/eslint/eslint/actions/runs/49544359345) | success | 10 | result | 5 earlier |
| [eslint/eslint 49492669584](https://github.com/eslint/eslint/actions/runs/49492669584) | success | 10 | result | 5 earlier |
| [eslint/eslint 49544359603](https://github.com/eslint/eslint/actions/runs/49544359603) | success | 1 | result | 5 earlier |
| [eslint/eslint 49544360016](https://github.com/eslint/eslint/actions/runs/49544360016) | success | 18 | result | 5 earlier |
| [eslint/eslint 49544359373](https://github.com/eslint/eslint/actions/runs/49544359373) | success | 9 | result | 5 earlier |
| [rust-lang/rust-analyzer 49500706129](https://github.com/rust-lang/rust-analyzer/actions/runs/49500706129) | success | 1 | result | 5 earlier |
| [rust-lang/rust-analyzer 49521182086](https://github.com/rust-lang/rust-analyzer/actions/runs/49521182086) | success | 1 | result | 2 earlier |
| [rust-lang/rust-analyzer 49521181830](https://github.com/rust-lang/rust-analyzer/actions/runs/49521181830) | failure | 1 | result | 1 earlier |
| [rust-lang/rust-analyzer 49521181842](https://github.com/rust-lang/rust-analyzer/actions/runs/49521181842) | failure | 18 | result | 1 earlier |
| [rust-lang/rust-analyzer 49512511827](https://github.com/rust-lang/rust-analyzer/actions/runs/49512511827) | success | 1 | result | 2 earlier |

</details>
