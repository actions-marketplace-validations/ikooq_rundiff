---
title: "I added a CI inspector to GitHub Actions run pages"
status: draft — needs owner approval before publishing (P15)
target: DEV (canonical), after A2 and A3
tags: githubactions, ci, devops, opensource
cover: docs/growth/images/extension-cover-1280x720.jpg (real recording, 2026-12-16)
disclosure: "I build RunDiff. Prepared with an AI assistant; numbers come from the public runs linked below, checked on 2026-12-16."
---

# I added a CI inspector to GitHub Actions run pages

The moment you wonder "is this run slow?" you are usually already on the run page. GitHub shows that run's total time and its jobs, but not how it compares with the runs before it. To answer that, you open older runs in other tabs and compare by eye.

So I made the comparison a button on that page. RunDiff's browser extension (a preview, MIT) adds **Analyze with RunDiff** to public GitHub Actions run pages. Press it, and a panel above the run summary compares the run with up to five earlier successful runs of the same workflow and branch.

![The Analyze with RunDiff button in the run header](../../growth/images/extension-button-rust-analyzer.jpg)

## A real example: rust-analyzer's nightly release

[Run 41367183126](https://github.com/rust-lang/rust-analyzer/actions/runs/41367183126) is a scheduled `release` run on master. One click gives:

- **This run:** 26 m 20 s. **Median of 5 earlier successes:** 25 m 13 s. **Difference:** +1 m 7 s (+4.4%).
- **Largest job changes against each job's own median:**
  - `dist (x86_64-pc-windows-msvc)`: −9 m 10 s (−41.9%), mostly in step "Dist"
  - `dist (x86_64-unknown-linux-gnu)`: +4 m 44 s (+46.6%)
  - `dist (x86_64-apple-darwin)`: +2 m 37 s (+17%)

![The RunDiff panel on the run page](../../growth/images/extension-panel-rust-analyzer.jpg)

The total says "a bit slower". The jobs say something else: big moves in both directions that almost cancel out. You can only see that by comparing each job with its own history, and that is what the panel does. It never adds parallel jobs together; run time is wall-clock time.

It also does not explain. The panel says these are observations, not causes. For the macOS job, the web app adds one fact (and so does the extension, since 0.5, if you turn on its opt-in matrix check in Settings): between these runs, the workflow file moved `dist` from `macos-14` to `macos-15` without the job name changing. That is the topic of [my previous post](LINK-TO-A2).

## What else is in the panel

- **Previous success:** this run against the last successful run before it.
- **Saved baseline:** save a known-good run, open another, compare the two; **Swap** exchanges them.
- **What failed first:** on a failed run, the first failed job and step GitHub reports, labelled as where to look first.
- **Copy Markdown** for an issue or pull request, **Copy share link**, and **Open full investigation** in the web app.

## How it stays out of the way

- **No token, no sign-in, no cookies.** It reads public data from the GitHub API anonymously. Private repositories are not supported.
- **Nothing happens until you press the button.** No requests on page load. One "Earlier runs" analysis is about 10 anonymous API requests, out of GitHub's 60 per hour per IP.
- **Permissions:** `storage`, `contextMenus`, github.com and api.github.com. There is no analytics and no third-party server. The extension pages have a CSP whose only allowed connection is api.github.com.
- **Same engine as the web app.** The comparison code is the pure-function core that the web app and the GitHub Action also use.

## Limitations

- **Preview, not in any store.** Download the ZIP from the [extension-v0.7.0 release](https://github.com/ikooq/rundiff/releases/tag/extension-v0.7.0), unzip it and choose "Load unpacked" (Chrome/Edge), or load it as a temporary add-on in Firefox 140+. No build needed.
- **Public repositories on github.com only.**
- **The matrix check is off by default.** When you turn it on in Settings, the extension also reads workflow files from raw.githubusercontent.com, as the web app does.
- **The recording above is from 0.4.0.** 0.7.0 adds run toggles on Actions run lists and on a pull request's Checks tab, and a first-use guide.
- **It shows where time moved, not why.**

## Try it, and tell me where it gets in the way

Source and install guide: [github.com/ikooq/rundiff/tree/main/extension](https://github.com/ikooq/rundiff/tree/main/extension). Web app: [ikooq.github.io/rundiff](https://ikooq.github.io/rundiff/). If the install was a pain, the button confused you, or the panel did not answer your question, I would like to know: [issue #40](https://github.com/ikooq/rundiff/issues/40).
