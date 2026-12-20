# RunDiff

Why did your GitHub Actions run change? Paste one public run link to compare it with up to five previous successful runs on the same branch, read what stands out, or replay two runs on one clock.

Browser-native JavaScript. No backend, API keys, or installation to try the demo.

## GitHub Action

Every run of your CI workflow gets a job summary: its time against earlier successes, what failed first, the jobs and steps that changed most, and a performance budget.

1. Save this as `.github/workflows/rundiff.yml` on your default branch. GitHub starts `workflow_run` workflows only from there.
2. Replace `CI` with the `name:` of the workflow to watch, exactly as written in its file.
3. When that workflow next finishes, open **Actions**, then the **RunDiff** run, and read its **Summary**. You must be signed in to GitHub to see job summaries.

```yaml
name: RunDiff
on:
  workflow_run:
    workflows: [CI]   # the name: of the workflow to watch
    types: [completed]
permissions:
  actions: read
jobs:
  summary:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: ikooq/rundiff@21a1c0afa25ece7e3001d7f891ae337f485f339d # v1.1.0
```

The summary follows the watched run within seconds. In a clean test repository whose 30-second `CI` runs on every push, the first one appeared 55 seconds after this file was committed. If your workflow runs only for pull requests, the first summary comes with the next pull request. It needs only `actions: read` and never checks out or runs code from the analyzed run. The budget is informational unless you set `fail-on-regression: 'true'`. It reads "Not enough data" until three earlier successes have a known time. Inputs, outputs, and limits: [Use it in GitHub Actions](#use-it-in-github-actions) and [docs/ACTION.md](docs/ACTION.md).

## Web app

**[Try the live demo](https://ikooq.github.io/rundiff/)** · **[See four verified public cases](docs/CASES.md)** and [six more with screenshots](docs/growth/CASES.md) · **[Follow the two-minute walkthrough](docs/DEMO.md)** · [Browser extension (preview)](#browser-extension-preview) · **[Get RunDiff](docs/INSTALL.md)**: web, extension, Action, command line · **[Report a bug](https://github.com/ikooq/rundiff/issues/new/choose)**

For an immediate offline demonstration, choose **Five-run history**. The synthetic candidate takes 8:00 against a five-run median of 4:20 from 5 of 5 earlier successes. Six measurements are shown individually, and no API request is needed. **Slower run** opens the two-run replay, and **Failed run** shows a run that failed in its tests beside its last success. Synthetic run IDs are labels, not GitHub links.

![RunDiff's five-run history in the dark theme: the earlier median with its coverage, what stands out, and each earlier run](docs/images/history.png)

The page follows the system's light or dark setting. **Theme** in the top bar switches to dark or light; only that word is stored in the browser. [See the first screen](docs/images/home.png) and [the first screen on a phone](docs/images/home-mobile.png).

## What it does

- Paste two public GitHub Actions run URLs to compare completed runs.
- Paste one public run URL to find and compare the previous successful run of the same workflow and branch.
- Paste one public run URL to compare it with the median and range of up to five earlier first-attempt successes of the same workflow and branch.
- Check the first run of a new pull request against the default branch, clearly labeled as a different branch.
- Open any of those earlier runs beside the candidate in the replay, then return to the history, without loading the runs again.
- Copy a link that fills two run URLs, opens one-URL history mode, or opens an offline example; the visitor starts any live comparison explicitly.
- Read a short **What stands out** list first, with the number of earlier runs behind the median shown next to it: the largest measured job changes with the step that changed most, cache steps that took almost no time, where the run lies among earlier runs, job outcomes, how many jobs ran at once, and long stretches with no job running.
- See job and step durations, status changes, and added or removed items.
- See which job and step failed first in an unsuccessful run, with a link to its log on GitHub.
- Replay both runs against one shared elapsed-time ruler to see which jobs and steps were active at a selected moment.
- Try three built-in synthetic examples without authentication or API calls, or link straight to one.
- Import normalized JSON snapshots and export a standalone HTML report.
- Copy a short Markdown summary into a PR or issue yourself.
- Download the result as a PNG or SVG image, with an option to hide repository, workflow, run, and job names.
- Run the same comparison as a GitHub Action after each run of a workflow, and read it in the job summary.
- Process imported files in the browser; no backend or paid API.

Timing differences are observations, not proof of a root cause. RunDiff does not claim that a slower step proves a cache failure or a code regression; it can point at a cache step to check in its log.

## What stands out

Every result starts with a few plain observations, the same in the page, the Markdown summary, and the HTML report:

- **Changed:** the jobs whose measured duration changed most, ranked by absolute change, then relative change, then name. Each names the step that changed most inside it. In a history, a job and its step are each measured against their own median in earlier runs, and the line says how many earlier runs the median comes from (also for the step, when it ran in fewer). A job that failed or was cancelled is marked, since it stopped at a different point.
- **Cache step:** a step whose name says it restores a cache, such as `Cache Rust`, `Restore target cache`, or `Run Swatinem/rust-cache@v2`, that succeeded and took 2 seconds or less on one side against 10 seconds or more on the other (in a history, its median). It says the step may have found nothing to restore, and that its log says whether it did. RunDiff reads only step names and times, never the workflow or the log, so steps that save, build, clean, or report on a cache are left out, and a cache restored inside another step, such as `actions/setup-go`, is not seen.
- **Compared with earlier runs:** whether the candidate took longer than all, shorter than all, or within the range of the earlier runs, and how much they typically differed from their median (median absolute deviation). With fewer than three runs, it says the range means little.
- **Ran in one run only**, **Job outcomes**, and **Jobs at once**: the most jobs running at the same time, from their start and finish times.
- **No job running** and **Before the first job:** shown only when they add up to 30 seconds or more. RunDiff cannot tell whether that was waiting for a runner, an approval, or a job dependency, and it does not call it queueing.

Parallel job times are never added together, and nothing in the list names a cause. The rules are in `src/core/investigation.js`.

![RunDiff's Failed run example in the light theme: what failed first and what stands out](docs/images/failure.png)

## Run replay

Choose **Slower run** to see the shared timeline without any API calls. Move the **Replay time** slider, choose **Jump to baseline finish**, or press **Play**. Play moves the line across the visible ruler in 20 seconds at 1×, or faster at 2× and 4×; that is not the real length of the runs. With reduced motion turned on in the system, the line moves in one-second steps. Moving the slider or jumping pauses it, and the status line stays quiet for screen readers until playback stops. At **4:08**, the baseline is finished while the candidate is still in **Run tests**. The candidate finishes at **8:00**.

**Zoom** shows part of the ruler around the selected moment: 2×, 4×, 8×, or 16×, as long as at least ten seconds stay in view, because GitHub reports whole seconds. The visible part stays put while the line moves inside it, and moves on when the line leaves it. A bar that continues past an edge fades there, and a job outside the visible part says when it ended or starts. A new comparison opens with the whole run. This view makes parallel work and the order of steps visible; it does not infer dependencies or diagnose a cause.

The timeline aligns each run to its own start and displays the first 12 jobs. A skipped job is labeled **Skipped**. The full job and step comparison remains below it. Missing or invalid timestamps are marked as unknown. Jobs already finished before a selected rerun began are labeled instead of drawn at 0:00. Reruns can contain only selected jobs, so a timeline of one attempt may describe only a partial rerun.

![RunDiff replay zoomed to 4× around the baseline finish at 4:08, showing 3:08 to 5:08, with the candidate still running tests](docs/images/replay.png)

[See the mobile replay](docs/images/replay-mobile.png).

A short presentation walkthrough is in [docs/DEMO.md](docs/DEMO.md).

## Run locally

Requires **Node.js 22 or later**. No npm install, dependencies, API keys, or build step are needed for local use.

```sh
git clone https://github.com/ikooq/rundiff.git
cd rundiff
npm start
```

Open **http://127.0.0.1:4173**. The first screen accepts one public run URL for history analysis. Use **Try history example** to explore it without contacting GitHub. To compare a specific pair, choose **Compare two runs** and paste both URLs:

```text
https://github.com/OWNER/REPO/actions/runs/BASELINE_ID
https://github.com/OWNER/REPO/actions/runs/CANDIDATE_ID
```

An explicit attempt URL ending in `/attempts/2` is supported. Without it, RunDiff selects and pins the latest attempt reported when loading begins.

The link of one job works too, such as the one GitHub opens from a failed pull request check (`/actions/runs/123/job/456`). RunDiff analyzes the whole run in the attempt that job belongs to, so the link of a failed job does not open a later successful rerun. That lookup costs up to two extra API requests, and only for runs with several attempts. A pull request link is not enough, because one pull request can have many runs: open one of its checks and paste that link.

## Compare with the previous successful run

Choose **Previous successful run**, paste the candidate URL, then choose **Find & compare**. RunDiff searches successful runs of the same workflow, source repository, and branch, selects the one with the highest run number below the candidate, and compares both selected attempts. A fork's branch with the same name is not treated as the candidate's branch. The chosen pair appears in the two-URL form, where you can copy a share link. If the source repository or branch cannot be identified, or the bounded search cannot verify a result, RunDiff explains the problem and you can compare two URLs manually.

For a real example, use `https://github.com/ikooq/rundiff/actions/runs/48073941369`. The previous successful run on `main` for that workflow is `48073243238`. GitHub API quotas can prevent a fresh anonymous comparison until they reset.

![RunDiff comparing a run with the previous successful run](docs/images/previous.png)

## Compare with recent history

Choose **Compare with history**, paste one public completed run URL, and select **Analyze run**. RunDiff finds up to five earlier completed, successful first attempts of that workflow from the same source repository and branch. It shows the candidate outcome, each earlier elapsed time on a shared dot scale, median and range, candidate change, and job-level coverage and outcomes. Unknown times stay visible without a dot and are excluded from the median. Successful reruns are excluded because they may contain only selected jobs. A candidate rerun is labeled as potentially partial.

### New branches and pull requests

If the candidate's own branch has no usable earlier success, both one-URL modes look at the repository's default branch instead. One usable success on the candidate's branch is enough to stay there, and the two branches are never mixed in one sample. The result names the baseline branch, and the notice stays in the replay, Markdown summary, and HTML report. A different branch has different code, and a pull request can trigger different jobs, so check job coverage before reading the total. A workflow that never succeeded on either branch has no baseline; see the next section.

For example, [this pallets/flask pull request run](https://ikooq.github.io/rundiff/?mode=history&candidate=https%3A%2F%2Fgithub.com%2Fpallets%2Fflask%2Factions%2Fruns%2F41077327268) is compared with `main`.

![RunDiff comparing a flask pull request run with five earlier successes on main, with a notice that the branches differ](docs/images/pull-request.png)

### Runs without a baseline

Some runs have nothing to compare with: the workflow never succeeded on either branch, only reruns succeeded, the fork was deleted, the search reached its limit, or GitHub does not list earlier runs because the organization requires the workflow. **Compare with history** then shows the run on its own: elapsed time, what failed first, its jobs, and the reason there is no baseline. Markdown and HTML exports work too. Without a baseline, RunDiff does not say whether the run was unusual. Network and quota problems with the pasted run itself are still reported as errors.

### Earlier runs that cannot be loaded

If some earlier successes are found but cannot be loaded (deleted, an error from GitHub, an invalid answer, or no connection), RunDiff compares with the ones that did load and says so first: `Compared with 4 of 5 earlier successful runs. Not loaded: #49044799377 (not found).` The same line is in the Markdown summary and the HTML report. After a quota answer, RunDiff requests nothing more and shows when GitHub says the limit resets. If none of them loads, the run is shown on its own with the reasons.

A run in which no job started, such as a `startup_failure` or a run waiting for approval, is shown on its own after two requests, without looking for earlier runs it could not be compared with.

While it loads, the page names the current stage, such as `Loading earlier runs: 2 of 5 done.`, without a made-up percentage. **Cancel** stops the requests. After an error or a cancellation, **Retry** repeats the same analysis, and **Try the offline example** needs no request.

For example, [this failed cargo pull request run](https://ikooq.github.io/rundiff/?mode=history&candidate=https%3A%2F%2Fgithub.com%2Frust-lang%2Fcargo%2Factions%2Fruns%2F49227196389) had no earlier success when checked on 2026-12-14.

### Different jobs ran

Path filters, conditions, and workflow changes can make a run skip its long jobs. Such a run is short, not fast. When jobs that ran on only one side finished after the other side's whole elapsed time, RunDiff labels the difference **Different jobs ran** instead of showing a percentage, and names those jobs. History applies this when it holds for at least half of the timed earlier runs. Jobs that ended earlier do not trigger it, so a small extra job does not hide a real change. Jobs are matched by exact name, so a renamed job also counts as different.

For example, [this biome benchmark run](https://ikooq.github.io/rundiff/?mode=history&candidate=https%3A%2F%2Fgithub.com%2Fbiomejs%2Fbiome%2Factions%2Fruns%2F49243992398) took 20 s against a median of 26 m 34 s. Only one of its jobs ran.

### Failed and cancelled runs

A run that fails early is short, not fast. When the shorter side of a comparison did not succeed, RunDiff labels the difference **Not a speedup** (or **Not a slowdown** for an unsuccessful baseline) instead of calling it faster or slower. The same rule applies to each job and step. A failed run that took longer keeps its measured difference.

**What failed first** lists up to five unsuccessful jobs of the candidate by finish time, with the first failed step and a link to the job log. Markdown and HTML exports include the list. An earlier failure can lead to later ones, but the order does not prove it. RunDiff does not read logs; opening one on GitHub may require signing in. A run that GitHub lists without jobs shows **Why no job ran** instead, from its own conclusion: waiting for approval (often a pull request from a fork), a workflow that failed to start, or a run that ended before any job started.

For example, [this tokio run](https://ikooq.github.io/rundiff/?mode=history&candidate=https%3A%2F%2Fgithub.com%2Ftokio-rs%2Ftokio%2Factions%2Fruns%2F49199619419) ended in 1 m 26 s against an earlier 24 m 19 s. Three of its jobs failed, the formatting check first.

### Open an earlier run in the replay

Choose **Replay** beside an earlier run to see its jobs and steps next to the candidate on one clock. **Back to history** returns to the same result. Both steps use the snapshots already in memory and make no API request. While the pair is open, its share link, Markdown summary, and report describe that pair.

[See the mobile history view](docs/images/history-mobile.png).

Try [the prefilled RunDiff history example](https://ikooq.github.io/rundiff/?mode=history&candidate=https%3A%2F%2Fgithub.com%2Fikooq%2Frundiff%2Factions%2Fruns%2F48256689554) or the offline **Try five-run history**. The link selects history and fills one URL; it requests no GitHub data until you choose **Analyze run**. The public example had a five-run median of 18 s and a 14 s candidate when checked on 2026-12-09. The [case notes](docs/CASES.md) include the exact baseline runs. A median is context for investigating an observed change; it does not establish a cause or statistical significance.

History search filters runs by the candidate's creation time and splits saturated date ranges. It checks run numbers rather than trusting API response order. When the first page of a long history already holds a full sample, RunDiff asks once more for everything created since the oldest of those runs instead of reading every page; if run numbers and creation times disagree, it falls back to the complete search. The search stops at 24 listing requests; unusually large or sparse histories can still exceed that bound.

An analysis with five baselines and one-page job lists usually takes 8–9 API requests, so the usual anonymous quota covers about six or seven per hour. Runs with more than 100 jobs need more, and can take over a minute. GitHub sometimes gives up on a long job list after about ten seconds; RunDiff then asks for the same jobs in pages of 50, then 25, which costs extra requests. Within one visit, RunDiff keeps the runs it has already read once they are completed, so the next analysis in the same repository asks only for what can still change: the run lists and the latest attempt. Across 22 sequences of two to four analyses in 8 public repositories, that saved 24% of the requests. Nothing is stored after the page closes. Measure one with `npm run measure:history -- RUN_URL`. Falling back to the default branch adds two or more. An unfinished candidate is rejected after one request. The browser's anonymous GitHub quota is shared with other users on the same IP. Use the offline example if live requests are unavailable.

## Share a comparison

Enter two public GitHub Actions run URLs, then choose **Copy share link**. The link opens RunDiff with those URLs filled in. After a result loads, the link pins the attempts shown on screen, even if the original input omitted `/attempts/N`. It does not start a GitHub API request, and says so under the field; the visitor chooses **Compare runs** to fetch and compare them. A hint under the buttons says why **Copy share link** is disabled, or what the link holds. Clipboard access requires a secure context and browser permission. If the browser blocks it, RunDiff displays the link for manual copying.

A link to the page itself shows a preview card with the title, a short description, and an image of a real history result where the sharing site supports it (Open Graph and Twitter card tags).

Pair links contain only two normalized run URLs in `baseline` and `candidate` query parameters. In history mode, **Copy share link** contains only `mode=history` and one normalized `candidate` URL. Neither link contains snapshots, comparison results, or credentials. The repository names and run IDs are visible in the link, browser history, and any place you paste it, so share only public runs you are comfortable disclosing. Invalid or unsupported parameters are ignored with a message. Links use the current site path, including `/rundiff/` on GitHub Pages. Clipboard failure shows the link for manual copying.

A link can also open one of the offline examples directly, without any API request: [slower run](https://ikooq.github.io/rundiff/?demo=slowdown), [failed run](https://ikooq.github.io/rundiff/?demo=failure), and [five-run history](https://ikooq.github.io/rundiff/?demo=history). While an example is on screen and no run URL is typed, **Copy share link** copies that link. A `demo` parameter next to run URLs is ignored as ambiguous.

Try a [pre-filled public rerun comparison](https://ikooq.github.io/rundiff/?baseline=https%3A%2F%2Fgithub.com%2Factions%2Frunner%2Factions%2Fruns%2F47853886128%2Fattempts%2F1&candidate=https%3A%2F%2Fgithub.com%2Factions%2Frunner%2Factions%2Fruns%2F47853886128%2Fattempts%2F2), then choose **Compare runs**. Rerun attempts may contain only selected jobs.

## Local snapshots and reports

Import two RunDiff JSON snapshots to compare them locally. Each file must use `schemaVersion: 1` and be at most 10 MiB. Generic GitHub API responses are not the snapshot format.

Try the committed synthetic [baseline](docs/examples/baseline.json) and [candidate](docs/examples/candidate.json), or create snapshots of public runs:

```sh
npm run snapshot -- https://github.com/OWNER/REPO/actions/runs/123 baseline.json
npm run snapshot -- https://github.com/OWNER/REPO/actions/runs/456 candidate.json
```

The snapshot command refuses to overwrite existing files. The [full schema](docs/CONTRACT.md) describes the normalized format.

Export produces a standalone HTML report with job and step timing, outcomes, and warnings. It contains no scripts, fonts, or external resources, and opens without a server or network connection. Names and run metadata remain in the report: review them before sharing it.

## Copy a Markdown summary

After any comparison, choose **Copy Markdown summary** to copy a compact report for a PR or issue. It opens with a small table of the two runs, their outcomes, and elapsed time, then lists what failed first, what stands out, up to ten jobs, and warnings. Durations use the same units as the page, such as `1 h 47 m 10 s`, in the summary and in the HTML report. Status and presence changes appear first, followed by the largest measured job duration changes. Unknown timings stay unknown; the report never adds parallel job times or claims a cause for a change.

Names are escaped only where they would start Markdown or HTML, so `test (ubuntu-latest, 3.11)` stays as written. Mentions, issue references such as `#12`, `GH-12`, or `/issues/12`, and bare addresses in names get a zero-width space or a backslash: GitHub shows the text but does not notify anyone, link an issue, or make a link. A name like `$x$` can still render as math on GitHub, and a bare commit hash can still link to a commit.

If clipboard access is unavailable, RunDiff displays a text field for manual copying. Clipboard access normally requires HTTPS and a browser permission. The summary can include public run names, job names, and metadata from imported snapshots: review it before pasting. RunDiff never posts it automatically. The full HTML export remains available when you need all jobs and steps.

## Download an image

After any comparison, **Download PNG** or **Download SVG** saves a picture of the result for a chat, a slide, or a forum that does not render Markdown: the elapsed times, the change, and up to twelve jobs on one clock, or each job against its earlier median for a history. The image is drawn in the browser; nothing is uploaded.

![Image of a public flask comparison: totals and twelve jobs on one clock](docs/images/export.png)

With **Hide names and run numbers in the image**, the repository, workflow, branch, run numbers, and job names are left out, and jobs are numbered instead. Durations, outcomes, and the number of jobs stay visible; check them before sharing. The SVG has no scripts, links, or outside resources.

## Performance budgets (preview)

A budget says how much slower a run may get before RunDiff says so. Add it to a link:

```
https://ikooq.github.io/rundiff/?mode=history&candidate=<run URL>&max-increase-percent=25&min-increase-seconds=30&minimum-samples=3
```

- **max-increase-percent** and **min-increase-seconds:** an increase counts only when it is larger than both. 30 s on a 2-hour run, or 50 % of 4 seconds, is not flagged. Leave one empty to use only the other.
- **minimum-samples:** how many earlier runs with a known time a history needs before the increase is judged (1 to 5, default 3). Two runs compared with each other count as one.
- **max-duration-seconds:** a limit on the run's own elapsed time, judged without earlier runs.

The result is one of **Within budget**, **Budget exceeded**, **Not enough data** (a time is unknown, or too few earlier runs), **Not comparable** (the run failed or was cancelled, is a rerun of selected jobs, or the two runs are of different workflows), or **Unavailable**. It shows on the page and in the Markdown and HTML exports, with the measurements and the limits applied. A page never blocks anything, and exceeding a budget does not say why the run took longer. Without these parameters, nothing changes.

## Use it from a terminal (preview)

```sh
node scripts/rundiff.js history https://github.com/owner/repo/actions/runs/123 --format json
```

`history`, `analyze` (the previous success), and `compare` (two runs or two snapshot files) give the same analysis and performance budget in text, JSON, Markdown, or HTML. Results go to stdout, messages to stderr, and `--fail-on-regression` exits 1 when the budget is exceeded. It runs on Node.js 22 or newer and has no dependencies. Public runs need no token. See [docs/CLI.md](docs/CLI.md).

## Use it in GitHub Actions

The repository is also a JavaScript action. Started by `workflow_run`, it compares the run that just finished with up to five earlier successes and writes the summary that **Copy Markdown summary** gives, to the job summary of its own run:

```yaml
name: RunDiff
on:
  workflow_run:
    workflows: [CI]
    types: [completed]
permissions:
  actions: read
jobs:
  summary:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: ikooq/rundiff@21a1c0afa25ece7e3001d7f891ae337f485f339d # v1.1.0
```

It also judges a performance budget (an increase of more than 25 % and 30 s against at least 3 earlier runs, by default) and reports it in the summary and in the `budget-result` output. It never fails the step unless you set `fail-on-regression: 'true'`; see [docs/ACTION.md](docs/ACTION.md#performance-budget).

It needs only `actions: read` and the job's own token, never checks out or runs code from the analyzed run, does not comment on pull requests, and does not fail a workflow because a run was slower. It works in private repositories too; their summaries have no link to the web app. Pin a full commit SHA, such as the one above (the `v1.1.0` release), which this repository's own [RunDiff workflow](.github/workflows/rundiff.yml) uses. Inputs, outputs, and limits: [docs/ACTION.md](docs/ACTION.md).

## Browser extension (preview)

The [browser extension](extension/README.md) adds **Analyze with RunDiff** to GitHub Actions run pages. On an Actions run list or a pull request’s **Checks** tab, select one public run to analyze it or two to compare them.

Analysis starts only when you ask. The extension reads public data from `api.github.com` without signing in. The optional [matrix check](docs/extension/MATRIX-CHECK.md) reads workflow files from `raw.githubusercontent.com` to detect changes hidden by identical job names. It is off by default. See the [privacy policy](extension/PRIVACY.md).

[Download the v0.7.1 preview](https://github.com/ikooq/rundiff/releases/tag/extension-v0.7.1) and follow the [installation guide for Chrome, Edge, or Firefox](docs/extension/INSTALL.md). To build from source, run `node extension/scripts/build.js`.

## How comparisons work

- Jobs match by exact full name, including matrix suffixes. GitHub numeric job IDs differ across runs and are not used for matching.
- Steps match by exact unique name within a matched job, including when their step numbers move.
- Duplicate names stay ambiguous. Renames appear as removed and added items; RunDiff does not guess.
- Unknown timing stays unknown. A genuine zero duration remains zero; percentages are unavailable when the baseline is zero.
- A skipped job or step did not run: it shows a dash rather than an unknown time, and it is not a warning. A run with no jobs, or one that skipped every job, reads **No jobs** or **Every job skipped** instead of an unknown time, and its change reads **No time to compare**.
- Run elapsed time is measured from `run_started_at` to the latest known non-skipped job completion. It never sums parallel job times or uses mutable `updated_at` as completion time.
- Added/removed means presence in the selected attempts. A partial rerun can omit jobs whose earlier outputs were reused; it does not establish a workflow definition change. Reruns show a warning.
- Previous-success search uses the candidate's workflow ID, source repository, and branch. It chooses the greatest earlier successful run number it can verify within 24 listing requests, relying on GitHub numbering a workflow's runs in creation order once the observed runs confirm it; if the bound is reached, it reports the limit instead of guessing.
- A job named from only some of its matrix values, such as `dist (${{ matrix.target }})`, keeps its name when the others change, for example its runner. For push, scheduled, manual, and merge-queue runs, RunDiff reads the workflow file at each run's commit and warns when a matched job's hidden values differ: `os: macos-14 → macos-15`. The file is read as data, never run. Pull request runs, matrices computed when the run starts, and jobs that call reusable workflows get no check and no warning.
- Each job keeps the runner labels GitHub reports for it, the `runs-on` value such as `macos-15` or `ubuntu-latest`. When a matched job asked for different labels than before, the job row and the warnings say so, for example `Runner macos-14 → macos-15`, on the page, in Markdown, and in the Action's job summary. The job may not have run on a comparable machine, so its time may not be comparable; RunDiff still shows the time as measured and counts it. Labels do not name the runner image: when `ubuntu-latest` moves to a new image, the label stays the same and RunDiff cannot see the change, which only the job's "Set up job" log shows. Snapshots exported before this have no labels and get no such warning.
- To read one run on its own, `gh run view <run-id> --json jobs` lists its jobs, steps, and times. RunDiff is for setting a run against earlier ones: it matches the jobs and steps, takes medians, and says what changed.
- Each loaded run keeps its workflow ID, branch, trigger, and source repository, also in exported snapshots. Any comparison of two runs, including one opened from a shared link, warns when they differ. Older snapshots without this context still load; RunDiff then makes no guess.
- History mode applies the same workflow and branch search, selects up to five earlier successes by run number, and excludes rerun attempts from its baseline. Only completed successful runs with known elapsed timing contribute to the median. Job coverage shows how many timed baselines had an unambiguous matching job.

## Privacy and limits

- Live fetching supports public repositories on **github.com**. Private repositories and GitHub Enterprise hosts are outside the current release.
- Live requests go from your browser directly to `api.github.com`, and for workflow files to `raw.githubusercontent.com`, without credentials. Workflow files do not count against the API quota. No backend, analytics, or token storage is used.
- Anonymous GitHub REST access is usually limited to **60 requests per hour per IP address**, shared by everyone on the same network or VPN, so the first analysis of a visit can find it spent. Then the error makes the offline example the main action. Each two-URL comparison needs metadata plus every page of jobs for each run (100 jobs per page). Previous-success and history searches also request candidate metadata and workflow-run listings, up to 24 listing requests for busy or sparse histories. History then loads the candidate and up to five baselines, so it uses more of that quota. Errors explain quota and network failures.
- Imported files are processed locally. The demo works after the app has loaded, even when the network is disabled. First loading the hosted application still requires access to the host; there is no service-worker installation.
- Live fetching has a 10,000-job cap per attempt and stops at 20,000 jobs and steps together. Snapshots have the same 20,000 combined job/step cap per file. Run names, steps and imported text are displayed as text, never executed.
- The page may connect only to `api.github.com` and `raw.githubusercontent.com`, loads only its own scripts and styles, and runs nothing inline. A Content-Security-Policy in `index.html` enforces this on GitHub Pages, which cannot send one as a header; the local server sends the same policy. Pages cannot forbid other sites from framing the page; the local server does.
- Browser-native modules and modern AbortSignal APIs require a current browser.

## Verify and build

```sh
npm run check
npm test
npm run build
node scripts/serve.js --dist
```

`npm test` uses Node's built-in runner and mocked network responses; it needs no live GitHub access. `dist/` is a static site with relative asset paths, suitable for a GitHub Pages project site. The build adds one content-based version to every module and stylesheet link, so a new page does not load modules cached from an earlier release. Stop the development server before serving the build on the same port.

An optional real-data smoke check downloads snapshots and a report into ignored `work/live/`:

```sh
npm run smoke:live -- BASELINE_RUN_URL CANDIDATE_RUN_URL
```

A larger check runs both one-URL analyses on recent runs of public repositories, with the exports and views, and looks for results that do not add up; it uses `gh` for the higher hourly limit and writes to ignored `work/public-validation/`. The last results are in [docs/PUBLIC-RUNS.md](docs/PUBLIC-RUNS.md).

```sh
npm run validate:public -- owner/repo other/repo
```

## Project notes

- Product scope and shared interface: [docs/CONTRACT.md](docs/CONTRACT.md)
- GitHub Action and the research behind it: [docs/ACTION.md](docs/ACTION.md), [docs/ACTION-RESEARCH.md](docs/ACTION-RESEARCH.md)
- Two-minute demonstration: [docs/DEMO.md](docs/DEMO.md)
- Ownership and integration: [docs/PLAN.md](docs/PLAN.md)
- Agent instructions: [AGENTS.md](AGENTS.md)
- Validation evidence: [docs/VALIDATION.md](docs/VALIDATION.md)
- Browser checklist of 35 scenarios, with the last result: [docs/BROWSER-CHECKLIST.md](docs/BROWSER-CHECKLIST.md)
- Handoff for the next maintainer or agent: [docs/HANDOFF.md](docs/HANDOFF.md)
- Reproducible public examples: [docs/CASES.md](docs/CASES.md); six more cases on public runs with screenshots, measured with v0.23.0: [docs/growth/CASES.md](docs/growth/CASES.md)
- Checks on public runs from many repositories: [docs/PUBLIC-RUNS.md](docs/PUBLIC-RUNS.md)
- Demo publishing instructions and release drafts: [docs/RELEASE.md](docs/RELEASE.md)
- Technical launch and short-post drafts: [docs/LAUNCH.md](docs/LAUNCH.md)
- Repository metrics, how to read them, and `npm run metrics`: [docs/METRICS.md](docs/METRICS.md)
- Bug reports and pull requests: [CONTRIBUTING.md](CONTRIBUTING.md). To tell us how a real investigation went, helpful or not, open an issue with the **Investigation feedback** template.

## Positioning

Existing tools include [ghadiff](https://github.com/Aswincloud/ghadiff) and [github-actions-ui](https://github.com/GauJosh/github-actions-ui). RunDiff focuses on a browser workflow: one public run link for recent-history context or two links for a direct comparison, without installing a CLI or modifying workflows. This distinction still needs user validation.

## License

MIT
