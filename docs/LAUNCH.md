# Launch drafts

## v0.10 request for feedback — not posted

For personal messages to developers who have recently investigated slow CI. Ask for a description of what happened, not for stars.

**English:**

> Hi! You mentioned a slow GitHub Actions run. I made a small browser tool that compares one public run with earlier successful runs of the same workflow, and then shows the jobs and steps side by side. For a new pull request it compares with the default branch. [Here is a real example](https://ikooq.github.io/rundiff/?mode=history&candidate=https%3A%2F%2Fgithub.com%2Fpallets%2Fflask%2Factions%2Fruns%2F41077327268): choose **Analyze history**. Could you paste the link of a failed or slow check from one of your public repositories and tell me where you got stuck, or what you still had to look up on GitHub?

**Russian:**

> Привет! Ты упоминал медленный запуск GitHub Actions. Я сделал небольшой инструмент в браузере: он сравнивает один публичный запуск с прошлыми успешными запусками того же workflow и показывает jobs и шаги рядом. Новый PR сравнивается с основной веткой. [Вот настоящий пример](https://ikooq.github.io/rundiff/?mode=history&candidate=https%3A%2F%2Fgithub.com%2Fpallets%2Fflask%2Factions%2Fruns%2F41077327268), нужно нажать **Analyze history**. Вставь ссылку на упавшую или медленную проверку из своего публичного репозитория и напиши, где застрял или что всё равно пришлось искать на GitHub.

**What to ask afterwards:**

1. What were you trying to find out about that run?
2. Did the result change what you looked at next?
3. What was missing or unclear?

Private repositories are not supported, so check that the person has a public run first. Record answers only with their consent.

## v0.7 technical note draft — not posted

**Title:** Five CI runs are more useful when you can see all five

RunDiff now shows every earlier run beside the median when you compare one public GitHub Actions run with its recent successful history. The candidate outcome appears first, so a failed or cancelled run is not reduced to a timing delta. Each job keeps its sample coverage. This is context for an investigation, not a claim that a five-run sample proves a regression.

[Open the prefilled public example](https://ikooq.github.io/rundiff/?mode=history&candidate=https%3A%2F%2Fgithub.com%2Fikooq%2Frundiff%2Factions%2Fruns%2F48256689554), then choose **Analyze history**. The URL contains only one public run link and does not fetch data until clicked. The offline example works with no API request. History can now be copied as bounded Markdown or exported as a script-free HTML file for a PR discussion. The public example made 13 anonymous GitHub API requests in one measurement; quotas and latency vary.

**Short post draft:** I updated [RunDiff](https://ikooq.github.io/rundiff/) so the one-URL CI history view shows every earlier elapsed time, the candidate outcome, and job coverage. You can [open a prefilled public case](https://ikooq.github.io/rundiff/?mode=history&candidate=https%3A%2F%2Fgithub.com%2Fikooq%2Frundiff%2Factions%2Fruns%2F48256689554) or use the offline example. What context is still missing when you investigate an unusual Actions run?

These are drafts for the project owner. No post has been sent.

## v0.6 technical walkthrough draft

**Title:** Is this GitHub Actions run actually unusual?

A single slow run can be misleading. I added a history view to RunDiff so you can paste one public GitHub Actions run URL and compare its elapsed time with up to five earlier successes of the same workflow and branch. The page reports a median, a range, how many runs had usable timing, and job-level coverage. It does not call the observed difference a regression or infer its cause.

For example, [this public RunDiff CI run](https://github.com/ikooq/rundiff/actions/runs/48256689554) took 14 seconds. Its five earlier first-attempt successes on `main` had an elapsed-time median of 18 seconds. The exact run links and a larger 306-job matrix example are in the [case notes](CASES.md). You can explore a larger synthetic difference using **Try history example** in the [browser demo](https://ikooq.github.io/rundiff/), with no GitHub API request.

The implementation searches by workflow ID and branch, chooses earlier runs by run number rather than assuming API response order, and excludes rerun attempts from the baseline because a rerun may contain only selected jobs. It uses completed run wall time, not the sum of parallel jobs. Missing timing is excluded and shown as missing. Anonymous API access is limited, so the history view can hit a quota sooner than a two-run comparison. Source, tests, and limitations: [RunDiff repository](https://github.com/ikooq/rundiff).

## v0.6 short post draft

I added a one-URL history view to [RunDiff](https://ikooq.github.io/rundiff/): compare a public GitHub Actions run with the median and range of up to five earlier successful runs on the same branch. It shows which jobs have comparable timing and warns about reruns or missing data. The offline example works without API access. [Here are four reproducible public cases](CASES.md). If you investigate slow CI, what context would make this view more useful?

These are drafts only. Check the destination's current rules and the accuracy of the live demo before publishing. Do not ask for votes or stars.

These are drafts for the project owner to review and post personally. The sharing feature was verified on the public demo, but no community messages have been sent. Check each community's current rules and replace first-person wording with the author's own account.

## Technical article draft

**Title:** Comparing GitHub Actions runs without adding a CI service

When CI gets slower, I usually have two links: a run that felt normal and a newer run that did not. GitHub shows each run, but I wanted a quick way to line up their jobs and steps. RunDiff takes those two public run URLs and builds a comparison in the browser. The [demo](https://ikooq.github.io/rundiff/) also has a synthetic example, so you can inspect the interface without making an API request.

The important part is choosing what the numbers mean. Jobs can run in parallel, so adding every job duration does not give the elapsed time of the workflow. RunDiff treats the run summary as elapsed wall time, from the run start to the latest known eligible job completion. If the timestamps are missing, the duration stays unknown. A zero-millisecond duration remains zero, while a percentage change from a zero baseline stays unavailable.

GitHub Actions reruns need their own handling. A run URL can select an explicit attempt; otherwise RunDiff pins the latest attempt when loading starts. It paginates jobs for that attempt. A rerun may include only selected jobs, so a missing job in the comparison does not necessarily mean the workflow definition changed. The interface warns about this rather than inventing a cause.

Matching is deliberately conservative. Jobs and steps are paired by exact unique names, including matrix suffixes. A duplicate name is ambiguous, and a rename appears as removal plus addition. This can leave some comparisons unresolved, but it avoids presenting a guessed pair as fact. A longer step is an observation, not proof that a cache, dependency, or code change caused it.

RunDiff has no backend, account, analytics, or token storage. Public run data comes from GitHub's API directly to the browser, subject to anonymous rate limits. You can also import two RunDiff JSON snapshots locally and export a standalone HTML report. That report can contain run names and metadata, so review it before sharing.

The current release adds a link that preloads the two public run URLs into the form. Opening the link does not fetch run data until the visitor explicitly starts the comparison. The link carries only those two URLs, not snapshots, reports, or credentials. A [pre-filled public rerun example](https://ikooq.github.io/rundiff/?baseline=https%3A%2F%2Fgithub.com%2Factions%2Frunner%2Factions%2Fruns%2F47853886128%2Fattempts%2F1&candidate=https%3A%2F%2Fgithub.com%2Factions%2Frunner%2Factions%2Fruns%2F47853886128%2Fattempts%2F2) illustrates the flow.

If you investigate slow CI, I would value concrete examples where matching by name is insufficient, especially matrix jobs or partial reruns. The [source and issue templates](https://github.com/ikooq/rundiff) are open for feedback.

## Short post draft

I built [RunDiff](https://ikooq.github.io/rundiff/) to compare two public GitHub Actions runs in the browser. It lines up jobs and steps, keeps unknown timings unknown, and warns when a rerun may contain only some jobs. The synthetic example works without API requests. You can also share a link that fills in the two run URLs, with the actual comparison still started by the visitor. What detail would help you investigate a slow workflow? [Source](https://github.com/ikooq/rundiff)

Review the wording before using this draft. Post only where the topic fits and the community permits project posts; do not request votes or stars.
