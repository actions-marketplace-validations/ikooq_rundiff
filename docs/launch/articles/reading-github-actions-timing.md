---
title: "Four ways to misread GitHub Actions timing (with real runs)"
status: superseded on 2026-12-16 — do not publish. Mistakes 1–3 and the history section were already published in the DEV article (P1). Replaced by same-job-name-different-work.md
target: DEV or Hashnode; canonical on the first site where it is published
tags: githubactions, ci, devops, performance
disclosure: "I build RunDiff, which I used to produce the tables here."
---

# Four ways to misread GitHub Actions timing (with real runs)

GitHub Actions gives you exact timestamps for every run, job and step. It is still surprisingly easy to draw the wrong conclusion from them. Here are four mistakes I kept making, each with a public run you can open and check.

## 1. Adding up parallel jobs

[actions/setup-python run 47980032370](https://github.com/actions/setup-python/actions/runs/47980032370) has 306 jobs. Sum their durations from the jobs API and you get about **2 hours 50 minutes**. The run took **4 minutes 28 seconds**.

```js
// Sum of job durations — runner time, not waiting time
jobs.reduce((t, j) => t + (Date.parse(j.completed_at) - Date.parse(j.started_at)), 0);
// Wall time — what people wait for
Math.max(...jobs.map(j => Date.parse(j.completed_at))) - Date.parse(run.run_started_at);
```

Up to 262 jobs were running at the same moment. The sum is a reasonable proxy for runner usage; it says nothing about how long a pull request waited. When a run "got slower", compare wall time first, then individual jobs.

## 2. Treating a rerun attempt as a fresh run

[actions/runner run 47853886128](https://github.com/actions/runner/actions/runs/47853886128) has two attempts. Attempt 2 finished in 2 m 55 s, attempt 1 in 3 m 6 s. Faster?

| Job | Attempt 1 | Attempt 2 |
| --- | ---: | ---: |
| build (linux-x64) | 2 m 46 s, failure | 2 m 47 s, success |
| docker (ubuntu-latest) | 2 m 32 s | 2 m 32 s |
| docker (ubuntu-24.04-arm) | 1 m 59 s | 1 m 59 s |
| build (win-arm64) | 2 m 17 s | 2 m 17 s |
| …four more jobs | identical | identical |

Seven of eight jobs have identical durations, to the second. That is what a partial rerun looks like: one job was executed again, and the others appear in attempt 2 with their results from attempt 1. Comparing attempt 2 with another run's attempt 1 mixes old and new results. Use `/attempts/N` in URLs and API calls, and exclude rerun attempts from any baseline.

## 3. Calling a failed run faster

[vitejs/vite run 49494778937](https://github.com/vitejs/vite/actions/runs/49494778937) failed and was 12 seconds shorter than the previous success. The macOS build-and-test job failed in its "Test build" step at 5:41. A failed run stops early or skips dependent jobs, so its duration is not comparable. The useful question for a failed run is "what failed first?", and the timestamps answer it: sort failing steps by `completed_at`.

In [astral-sh/ruff run 48584536368](https://github.com/astral-sh/ruff/actions/runs/48584536368), two of 51 jobs failed. Ordered by time, "Install Hawk" failed after 2 m 1 s and the wasm test job after 3 m 23 s. Meanwhile benchmark jobs moved by ±2–4 minutes in both directions between two ordinary runs. That leads to the last mistake.

## 4. Comparing with a single earlier run

One earlier run might itself be the outlier. Benchmark jobs in a large workflow can swing by minutes from run to run. Compare against several earlier successes instead: take the median, look at the range, and ask whether the run is outside it.

For a scheduled build in [projectbluefin/server](https://github.com/projectbluefin/server/actions/runs/42451136898), five earlier successes ranged from 40 m to 1 h 12 m with a median of 59 m 57 s. The run in question took 5 h before it was cancelled. That one is clearly outside the range; a run at 1 h 10 m would not be, even though it is 10 minutes slower than the median.

For the first run of a new pull request there is no history on its branch; the default branch is the closest baseline, but say so when you report the number.

## A checklist

- Compare **wall time**, never the sum of jobs.
- Pin **attempts**; exclude reruns from baselines.
- For failures, report **what failed first**, not the duration.
- Use **several earlier successes** and their range, not one.
- Treat a step that got slower as **where to look**, not as the cause.

## The tool I use for this

I built [RunDiff](https://github.com/ikooq/rundiff) to apply this checklist automatically: paste one public run URL and it compares wall time, jobs and steps against up to five earlier first-attempt successes, flags reruns and failures, and never adds parallel jobs together. It runs in the browser with no sign-in; the GitHub API's anonymous limit (60 requests an hour) applies, and the [offline examples](https://ikooq.github.io/rundiff/?demo=history) need none.

If one of your own runs breaks one of these rules in a way I have not covered, I would like to see it: [open an issue](https://github.com/ikooq/rundiff/issues).

*Numbers measured on 2026-12-16 from public runs; follow the links to check them.*
