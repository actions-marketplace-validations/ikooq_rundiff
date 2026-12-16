---
title: "Your GitHub Actions run got slower. Here is how to find where the time went."
status: draft — needs owner approval before publishing
target: DEV (canonical), then Hashnode/Medium with canonical_url pointing to DEV
tags: githubactions, devops, ci, opensource
disclosure: "I build RunDiff, the open-source tool used in part of this article."
cover: docs/growth/images/case-bluefin-history.png (real public run)
---

# Your GitHub Actions run got slower. Here is how to find where the time went.

A workflow that usually takes an hour suddenly takes five and gets cancelled. Or a pull request check that used to finish in four minutes now takes nine. The first question is rarely "why". It is "where": which job, which step, and is this run actually unusual or just a noisy day?

This post walks through how to answer that from the data GitHub already has, first by hand and then with a small open-source tool I wrote. All examples are real public runs; the links are below each one so you can check the numbers.

## The data you already have

Every workflow run has a jobs endpoint:

```
GET /repos/{owner}/{repo}/actions/runs/{run_id}/attempts/{attempt}/jobs
```

Each job carries `started_at`, `completed_at`, `conclusion`, and a list of steps with their own timestamps. That is enough to answer "where" for most slowdowns. What it does not give you is a comparison: you have to pick a "normal" run yourself and line the two up.

## The manual way

1. Open the slow run. Note the duration of each job.
2. Find an earlier successful run of the same workflow on the same branch. Note the same.
3. Do this for a few more runs, because one earlier run might itself have been slow.
4. Expand the job that changed most and compare its steps.

It works. In [projectbluefin/server#650](https://github.com/projectbluefin/server/issues/650) a maintainer did exactly this for a nightly build that started hitting a 5-hour limit, building a table of runs by hand. It takes a while, and it is easy to make three mistakes along the way.

## Three mistakes that are easy to make

**1. Adding up parallel jobs.** [This setup-python run](https://github.com/actions/setup-python/actions/runs/47980032370) has 306 jobs. Their durations add up to about 2 hours 50 minutes. The run itself took 4 minutes 28 seconds from start to finish, because up to 262 jobs ran at the same time. The sum is runner time; wall time is what people wait for. When you compare runs, compare wall time and per-job durations, never the sum.

**2. Treating a rerun as a new run.** [Attempt 2 of this actions/runner run](https://github.com/actions/runner/actions/runs/47853886128/attempts/2) looks 11 seconds faster than attempt 1. But seven of its eight jobs have exactly the same durations as in attempt 1: they were carried over from attempt 1, and RunDiff's replay marks them as finished before attempt 2 started. Only one job ran again. A partial rerun is not comparable to a full run.

**3. Calling a failed run "faster".** A run that fails early is short. [This vite run](https://github.com/vitejs/vite/actions/runs/49494778937) failed and was 12 seconds shorter than the previous success. The interesting fact is which job and step failed first, not the 12 seconds.

## Comparing with history instead of one run

One earlier run is a weak baseline. Five is better: take the median, look at the range, and see if the slow run is outside it.

Here is the nightly build from the issue above, [run 42451136898](https://github.com/projectbluefin/server/actions/runs/42451136898), compared with the five previous successful scheduled runs on `main`:

| | Earlier median (5 runs) | This run |
| --- | ---: | ---: |
| Elapsed | 59 m 57 s (range 40 m – 1 h 12 m) | 5 h 0 m 49 s, cancelled |
| Job `build` | 39 m 36 s | 5 h 0 m 16 s |
| Step "Build and export the image set" | | +4 h 24 m against its own median |

So: outside the range of all five, one job, one step. That is the same step the maintainers found by hand. What it does **not** tell you is why that step ran long. In that issue, the timing alone never settled the cause; cache misses were the leading suspect later. Timing tells you where to look.

## Doing this without the table

[RunDiff](https://github.com/ikooq/rundiff) is an open-source tool I build that does this table for you: a static web page that does the steps above in the browser. You paste one public run URL and it:

- finds up to five earlier successful first attempts of the same workflow and branch (or the default branch for a new PR),
- shows where the run sits against their median and range,
- names the jobs and the step inside each that changed most,
- puts the first failing job and step on top for a failed run,
- warns about reruns, different jobs, and small samples.

[Open the nightly-build example above](https://ikooq.github.io/rundiff/?mode=history&candidate=https%3A%2F%2Fgithub.com%2Fprojectbluefin%2Fserver%2Factions%2Fruns%2F42451136898) and press **Analyze history**. There is no backend and no sign-in: your browser calls the GitHub API directly. That also means GitHub's anonymous limit of 60 requests an hour per IP applies, and a history costs about 4–15 of them. If you hit the limit, the [offline examples](https://ikooq.github.io/rundiff/?demo=history) need no requests at all.

![History of the cancelled nightly build](../../growth/images/case-bluefin-history.png)

## Where this does not help

RunDiff was checked against five public slowdown issues to see whether it actually helps. In three, it pointed at the same job or step that people had found by hand. In none did it find the cause. In one noisy workflow it helped only partly: the useful signal (a cache step that suddenly took 1 s instead of 62 s) was visible in the step table but not highlighted. That case led to a change: since v0.24.0, **What stands out** notes a cache step that took almost no time, so you can check in its log whether it found anything to restore. In one case it did not help at all, for two reasons:

- **Gradual growth.** A build that went from 2 to 20 minutes over several months looks normal against its last five runs.
- **Renamed jobs.** When a job moves into a reusable workflow, its name changes and RunDiff reports "different jobs ran" instead of matching them.

Single-step jobs ("Run tests") also limit how far step timing can go. If you need trends over months, a metrics pipeline (OpenTelemetry exporters, a datastore, dashboards) is the right tool; this is for the "what happened in this run?" moment.

## Try it on your own run

If you have a public run that surprised you, paste it into [RunDiff](https://ikooq.github.io/rundiff/) and tell me whether the first screen answered your question, or what you still had to open GitHub for. Issues are open at [github.com/ikooq/rundiff](https://github.com/ikooq/rundiff/issues). Code is MIT, plain JavaScript with no dependencies.

*All numbers above were measured on 2026-12-16 from public runs; links go to the original runs on GitHub. Timing differences are observations, not causes.*

*Disclosure: I build RunDiff. This article was written by an AI agent from measurements of public runs and published with my approval; every number and link was checked against the runs on the day of publishing.*
