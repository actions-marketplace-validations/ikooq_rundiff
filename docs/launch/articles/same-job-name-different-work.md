---
title: "Same job name, different work: a GitHub Actions matrix trap"
status: published 2026-12-22 at https://dev.to/ikooq/same-job-name-different-work-a-github-actions-matrix-trap-2146
target: DEV (canonical)
tags: githubactions, ci, devops, performance
disclosure: "I build RunDiff, which now warns about this. This article was written by an AI agent from measurements of public runs and published with my approval; the numbers and links were checked against the runs on the day of publishing."
---

# Same job name, different work: a GitHub Actions matrix trap

When a GitHub Actions run gets slower, the first thing most of us do is line up its jobs against an earlier run by name: `build (linux)` here, `build (linux)` there, compare the durations. That only works if a job with the same name did the same work. With matrix jobs it often did not.

## How a matrix job gets its name

If a matrix job has no `name:`, GitHub names it after the job id and **all** of its matrix values, for example `test (ubuntu-latest, 3.12)`. Change any value and the name changes too.

Many workflows set a shorter name from **some** of the values:

```yaml
dist:
  strategy:
    matrix:
      include:
        - os: macos-15
          target: aarch64-apple-darwin
  name: dist (${{ matrix.target }})
  runs-on: ${{ matrix.os }}
```

Now the job is called `dist (aarch64-apple-darwin)` whatever runner it uses. If `os` moves from `macos-14` to `macos-15`, the name stays the same, and any comparison by name puts the old runner and the new one side by side.

This is common. The RunDiff project read [692 workflow files in 52 public repositories](https://github.com/ikooq/rundiff/blob/main/docs/AUDIT.md): 65 of 423 matrix jobs are named from only some of their matrix values. A value the name hides, most often the runner image, can change without the name changing.

## A real example: rust-analyzer's release builds

On 2026-11-01, [commit c932800](https://github.com/rust-lang/rust-analyzer/commit/c932800df7743086e558dc9effd9bed48905e3d5) in rust-lang/rust-analyzer ("Use macOS 15 runners and bump deployment target") changed the two macOS entries of the `dist` matrix from `macos-14` to `macos-15`. The job names, `dist (x86_64-apple-darwin)` and `dist (aarch64-apple-darwin)`, did not change.

Here are the five successful release runs before and after that commit. Each time is the job's own duration, from `started_at` to `completed_at` in the jobs API.

| Run | Runner | x86_64 | aarch64 |
| --- | --- | ---: | ---: |
| [Oct 28](https://github.com/rust-lang/rust-analyzer/actions/runs/40609111051) | macos-14 | 16 m 23 s | 17 m 36 s |
| [Oct 29](https://github.com/rust-lang/rust-analyzer/actions/runs/40794385744) | macos-14 | 15 m 54 s | 15 m 16 s |
| [Oct 30](https://github.com/rust-lang/rust-analyzer/actions/runs/40980038067) | macos-14 | 14 m 15 s | 14 m 24 s |
| [Oct 31](https://github.com/rust-lang/rust-analyzer/actions/runs/41149973518) | macos-14 | 15 m 21 s | 14 m 17 s |
| [Nov 1](https://github.com/rust-lang/rust-analyzer/actions/runs/41257001362) | macos-14 | 14 m 10 s | 13 m 52 s |
| [Nov 2](https://github.com/rust-lang/rust-analyzer/actions/runs/41367183126) | macos-15 | 17 m 58 s | 14 m 56 s |
| [Nov 2, push](https://github.com/rust-lang/rust-analyzer/actions/runs/41400282194) | macos-15 | 17 m 23 s | 15 m 25 s |
| [Nov 3](https://github.com/rust-lang/rust-analyzer/actions/runs/41552608051) | macos-15 | 19 m 54 s | 13 m 44 s |
| [Nov 4](https://github.com/rust-lang/rust-analyzer/actions/runs/41746554943) | macos-15 | 17 m 55 s | 16 m 14 s |
| [Nov 5](https://github.com/rust-lang/rust-analyzer/actions/runs/41941189324) | macos-15 | 16 m 6 s | 16 m 53 s |
| **Median** | | **15 m 21 s → 17 m 55 s** | **14 m 24 s → 15 m 25 s** |

Two things to take from this table, and one thing not to.

- **x86_64:** every macos-15 run took longer than the median of the macos-14 runs, and the median grew by 2 m 34 s. If you compared `dist (x86_64-apple-darwin)` from Nov 3 with Oct 31 by name, you would see "+4 m 33 s" with no hint that the runner had changed.
- **aarch64:** the ranges overlap (13 m 52 s–17 m 36 s before, 13 m 44 s–16 m 53 s after). A one-minute change in the median is well inside the normal spread.
- **Not the cause.** The same commit also raised the macOS deployment target. The table shows *when* the durations moved and *what else* changed at that moment; it cannot tell you which of the two changes, if either, made the job slower.

## How to check by hand

The jobs API returns the labels each job asked for, which shows the runner even when the name does not:

```bash
gh api --paginate "repos/OWNER/REPO/actions/runs/RUN_ID/jobs?per_page=100" \
  -q '.jobs[] | "\(.name)\t\(.labels | join(","))"'
```

Run it for both runs. If a job has the same name but different labels, you are comparing different machines. For values that are not runner labels (a toolchain version, a feature flag, a container image), read the workflow file at each run's `head_sha` and compare the matrix entries.

When you report a slowdown in such a job, say both things: "`dist (x86_64-apple-darwin)` went from a median of 15 m 21 s to 17 m 55 s, and in the same commit its runner moved from macos-14 to macos-15."

## What RunDiff does about it

RunDiff matches jobs by exact name, so it fell into this trap too. It now checks two things.

**Runner labels.** Since v1.1.0, the web app and the GitHub Action compare the labels from the jobs API and warn when a matched job asked for a different runner. For the Nov 2 run in the table, the Action's summary says:

> Runner labels changed: "dist (x86_64-apple-darwin)" macos-14 → macos-15 in 5 of 5 earlier runs; "dist (aarch64-apple-darwin)" macos-14 → macos-15 in 5 of 5 earlier runs. Their times may not be comparable; RunDiff shows them as measured.

Labels are not the runner image. When `ubuntu-latest` moves to a new image, the label stays the same and there is no warning.

**Other hidden matrix values.** This check is in the web app, not in the Action. For push, scheduled, manual and merge-queue runs, it reads the workflow file at each run's commit, as data and never executed, and warns when a job it matched by name has different hidden matrix values:

> The workflow file at each run's commit gives job "dist (aarch64-apple-darwin)" different matrix values, which its name does not show: os: macos-14 → macos-15. Matched by name, the two jobs may not have done the same work.

The matrix check does not cover pull request runs, matrices computed when the run starts, or jobs that call reusable workflows; those get no warning. The files come from raw.githubusercontent.com, so this check does not use your GitHub API quota.

## Try it in your repo

RunDiff is also a GitHub Action ([Marketplace](https://github.com/marketplace/actions/rundiff-timing-summary), v1.1.0). Add this file as `.github/workflows/rundiff.yml` on your default branch, with your workflow's name in place of `CI`:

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

After each run of `CI`, its job summary shows the run's time against the median of up to five earlier successes, the jobs and steps that changed most, jobs that moved to other runner labels, what failed first, and an informational performance budget. It needs only `actions: read`, never checks out or runs code from the analyzed run, and does not fail anything unless you set `fail-on-regression: 'true'`. It works in private repositories too. For public repositories, the summary links to the same run in the web app, which also does the matrix check.

For a one-off look at any public run, paste its URL at [ikooq.github.io/rundiff](https://ikooq.github.io/rundiff/). The code is MIT-licensed at [github.com/ikooq/rundiff](https://github.com/ikooq/rundiff). If you add the Action and something in the summary is wrong or missing, or you know another way a job keeps its name while its work changes, please open an [issue](https://github.com/ikooq/rundiff/issues).

*Durations measured on 2026-12-16 from the public runs linked above and re-checked on 2026-12-22.*

*Disclosure: I build RunDiff, which now warns about this. This article was written by an AI agent from measurements of public runs and published with my approval; the numbers and links were checked against the runs on the day of publishing.*
