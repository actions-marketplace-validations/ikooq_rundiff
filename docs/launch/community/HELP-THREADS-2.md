# Help threads, round 2

Research date: 2026-12-16. Read-only: nothing was posted, commented on or signed up for.

**Already handled, excluded:** community#215482, #164672, #187614; SO 79747212, 79066332; projectbluefin/server#650.

**Rules (same as [P5-answers.md](P5-answers.md)):**
- The owner writes every answer in their own words. These are fact sheets and outlines, not text to paste.
  - Stack Overflow [bans AI-generated content](https://stackoverflow.com/help/gen-ai-policy). No RunDiff mention there at all.
  - GitHub Community threads are already full of AI-sounding and vendor replies. Only a short, specific, visibly hand-written answer helps.
- Solve the asker's problem first. A RunDiff line is allowed only where marked, at the end, as one disclosed sentence.
- One answer per thread, no follow-up pushes. Do not open issues in other repositories to promote anything.

## What the search found

The supply of fitting threads is thin.

- **GitHub Community, Actions category:** about 1,000 discussions since mid-October 2026 were scanned by title. Most are outage reports (runs stuck in queued, startup failures, macOS runner acquisition, late cron runs, billing locks). Almost none ask "my workflow got slower, which step?". The questions that do touch durations mostly already have long, accurate replies.
- **Stack Overflow:** only 8 new `github-actions` questions since 2026-09-15. One fits.
- **Issues in public repos:** most "CI got slower" issues in the last 60 days are maintainers' own trackers, often written by their agents, with the measurement already done. An outside comment there would be noise, so they are listed as skipped below.

## Priority

| # | Thread | State on 2026-12-16 | Rating | RunDiff line? |
| --- | --- | --- | --- | --- |
| 1 | [SO 80017951](https://stackoverflow.com/questions/80017951): pnpm cache never hits in a PR-only workflow | 0 answers, open, asked 2026-11-21 | **High** | **No** (SO) |
| 2 | [lnis-uofu/OpenFPGA discussion #2917](https://github.com/lnis-uofu/OpenFPGA/discussions/2917): CI takes 2–3 h, ccache 0 hits | 1 off-topic reply, author asks for feedback | **High** | Yes, optional |
| 3 | [nunit/nunit#5582](https://github.com/nunit/nunit/issues/5582): "MacOS got slower again", flaky timing test | Open, 3 maintainer comments, no cause found | **Medium-high** | **No** |
| 4 | [community#211773](https://github.com/orgs/community/discussions/211773): run and job timestamps +1 h on 2026-11-01 | 1 reply, no data on the window or on cleanup | **Medium** (new measured data) | **No** |
| 5 | [community#214139](https://github.com/orgs/community/discussions/214139): proposal for runner fingerprints and per-job telemetry | 2 replies, one from another comparison tool (disclosed) | **Medium** | Yes, optional |
| 6 | [actions/runner-images#12545](https://github.com/actions/runner-images/issues/12545): macos-15 Intel runner very slow | Open since 2025-07, last comment 2026-12-04 | **Low-medium** (only with own measurements) | **No** |

---

## 1. SO 80017951: pnpm caching in a pull-request-only workflow

**Problem.** The workflow runs only on `pull_request`. It uses `pnpm/setup@v3.2.0` with `cache: true` and `save-cache: false`, because the pnpm README suggests not saving from pull requests. So nothing is ever saved and nothing is ever restored. The asker wants to know why the advice exists and how to cache.

**Existing answers:** none (checked through the Stack Exchange API on 2026-12-16; not closed).

**Facts checked:**
- A cache saved by a `pull_request` run belongs to the merge ref (`refs/pull/<n>/merge`). Only re-runs of that same pull request can restore it. The base branch and other pull requests cannot ([GitHub docs, "Restrictions for accessing a cache"](https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching#restrictions-for-accessing-a-cache)).
- A pull request run *can* restore caches from its base branch and from the default branch (same section).
- Caches not accessed for 7 days are removed. Above the repository limit (10 GB by default), the least recently accessed are evicted first ([same page, usage limits and eviction](https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching)). So per-PR caches mostly use up space and can push out the useful `main` cache. That is the reason behind pnpm's advice.
- The pnpm/setup README shows the intended pattern: `save-cache: ${{ github.ref == 'refs/heads/main' }}`. The README says "The lockfile verification cache is still saved" even with `save-cache: false` ([pnpm/setup README, "Cache the pnpm store"](https://github.com/pnpm/setup#cache-the-pnpm-store)).
- Restore "looks for the most recent entry for the current lockfile" (same README). A PR that changes `pnpm-lock.yaml` will not get a store hit.
- The lockfile verification log is saved and restored on every run, independently of `cache`. The README's table for ~2000 lockfile entries shows 13.5 s without the log against 1.5 s with it when `minimumReleaseAge` and `trustPolicy` are set ([README, "Lockfile verification cache"](https://github.com/pnpm/setup#lockfile-verification-cache)). Related: [actions/setup-node#1672](https://github.com/actions/setup-node/issues/1672) reports that `setup-node`'s `cache: pnpm` does not keep this log.

**Outline:**
1. Explain the scoping rule in two sentences, with the docs link. That answers "why does pnpm recommend it".
2. Fix: something on `main` has to write the cache. Either add `push: branches: [main]` to the same workflow, or add a small workflow that only installs on `main`. Use `save-cache: ${{ github.event_name == 'push' }}` (or the README's `github.ref` form), so PR runs restore from `main` and never save.
3. Caveats: a PR that changes the lockfile gets no store hit; a `main` cache unused for 7 days is evicted, so a quiet repository may want a weekly `schedule` on the warm-up workflow.
4. Optional: in a two-job workflow, only one job needs to save.
5. Suggest checking the effect by looking at the install step's time in a PR run before and after. No promised number.

**RunDiff mention:** none. Stack Overflow, and the question is about caching, not comparing runs.

---

## 2. OpenFPGA discussion #2917: "CI is slow: ccache is not effective"

**Problem.** Master CI (`build.yml`) takes 2–3 h, once 8 h 46 m. The author (a maintainer) already measured it: the `Build` step takes 60–107 min, ccache had 0 hits out of 8118 compiles, the repo is over the 10 GB cache quota (11.5 GB), and the ccache action appends a timestamp to every key. They propose fixes and ask "Feedback welcome, especially on which matrix variants must run on every PR."

**Existing replies:** one, from another user pointing to their own issue. No technical feedback yet.

**Facts checked:**
- `build.yml` uses `hendrikmuhs/ccache-action@v1.2`, with keys like `${{ github.job }}-${{ runner.os }}-${{ matrix.config.cc }}` ([build.yml](https://github.com/lnis-uofu/OpenFPGA/blob/master/.github/workflows/build.yml)).
- The action's inputs ([action.yml](https://github.com/hendrikmuhs/ccache-action/blob/main/action.yml)):
  - `save` ("If 'false', do not save the cache, only restore");
  - `append-timestamp` (default `true`);
  - `max-size` (default `500MB`);
  - `evict-old-files`, where the value `job` evicts files not touched during the job;
  - `job-summary`, which publishes ccache statistics in the job summary (needs ccache 4.10+).
- PR-scoped caches can be restored only by re-runs of that PR, never by `master`. A PR run can restore from its base branch ([GitHub docs, restrictions](https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching#restrictions-for-accessing-a-cache)). This supports the author's idea to save only on master.
- The 10 GB limit is a default. For an organization-owned repository, the maximum comes from the organization's settings, and storage above 10 GB is billed ([same page, "Increasing cache size"](https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching)).

**Outline (short, adds to their plan rather than repeating it):**
1. Agree with item 1, with the docs reason: PR caches cannot help master, so `save: ${{ github.ref == 'refs/heads/master' }}` stops PRs filling the quota.
2. Add `evict-old-files: job` on the saving jobs, so each saved cache holds only what that build used. That keeps the size close to one build's objects, so a raised `max-size` does not grow without limit. Without it, a cache saved after a matrix change keeps objects nobody needs.
3. The timestamp is what makes every save a new entry. With saving limited to master, the default can stay, since `restore-keys` picks the newest. Say that `append-timestamp: false` would stop new saves once a key exists, so it is not a fix on its own. (Check this reasoning against the action's README before posting; do not post it if unsure.)
4. `job-summary` is on by default, so the hit rate per job is already in each run's summary. That is the number to watch after the change, not only wall time.
5. Matrix question: leave the choice of PR variants to the maintainers. Offer one way to choose: list the variants whose failures were unique on master over the last N runs (`gh api repos/lnis-uofu/OpenFPGA/actions/runs/{id}/jobs?filter=all` gives each job's conclusion and step times).
6. To check the effect, compare the `Build` step of the first warm master run with the runs before. Compare steps, not totals: the total also depends on queueing for 4-core runners.

**RunDiff mention (optional, last line, only if 1–6 are written first):**
> Disclosure: I build RunDiff, a browser page that compares a public run with up to five earlier successful runs of the same workflow and branch, job by job and step by step. It may help for step 6. It shows times only and does not say why something changed.

Before posting, run RunDiff once on a recent master run of this repo and confirm it loads (many jobs, anonymous quota of 60 requests an hour).

---

## 3. nunit/nunit#5582: "MacOS got slower again"

**Problem.** A time-dependent test fails regularly on the macOS job, and a rerun fixes it. `SimpleTestUsingBoolean` waits up to 500 ms for a value. A maintainer first thought the image had moved from macos-14 to macos-15, then saw that `NUnit.CI.yml` already uses `runs-on: macos-26`. They wonder whether runner load (the .NET 11 launch day) explains it. The issue is still open; last activity 2026-11-11.

**Facts checked:**
- The test ([DelayedConstraintTests.cs](https://github.com/nunit/nunit/blob/main/src/NUnitFramework/tests/Constraints/DelayedConstraintTests.cs)): `SetValuesAfterDelay(DELAY)` starts a new `Thread` that waits `DELAY = 100` ms and then sets `_boolValue`. The assertion allows `AFTER = 500` ms with `POLLING = 50` ms. A failure means that thread needed more than ~400 ms of extra time to start and run.
- The fixture is marked `[TestFixture, NonParallelizable]` (line 12 of the same file).
- The `NUnit.CI.yml` macOS job uses `runs-on: macos-26` (read from the workflow file on 2026-12-16). The runs endpoint `repos/nunit/nunit/actions/workflows/NUnit.CI.yml/runs` works, and two of its three latest runs had failed on 2026-12-16. Which job failed was not checked.
- Standard macOS arm64 runners for public repositories (labels `macos-latest`, `macos-15`, `macos-26`) have 3 CPUs (M1) and 7 GB of RAM. Linux x64 has 4 CPUs and 16 GB ([GitHub-hosted runners reference](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)). So moving from macos-15 to macos-26 does not change the hardware class.
- The exact image version of a job is in its "Set up job" log ([runner-images README FAQ, "What image version is used in my build?"](https://github.com/actions/runner-images#what-image-version-is-used-in-my-build)). The jobs API returns only the requested label (`labels: ["macos-26"]`), not the image version (checked on a public run's job record).

**Outline:**
1. Point out that the margin is about 400 ms for a new thread to start and run on a 3-CPU VM. The fixture is marked `[TestFixture, NonParallelizable]`, so other NUnit tests should not run beside it. A stall from something else on the VM, or from the test host, is still enough, and no image change is needed to explain it. Say this is a hypothesis, not a measured cause.
2. Offer a way to check whether it got worse: list the macOS job's results over the last weeks, with reruns. Example: `gh api "repos/nunit/nunit/actions/workflows/NUnit.CI.yml/runs?per_page=100"` for runs and `run_attempt`, then `/runs/{id}/attempts/1/jobs` for the macOS job's conclusion. Then group the failures by the image version from the "Set up job" log. If they cluster on one image version, that is something to report to actions/runner-images. If they are spread out, it is the test's margin.
3. Options for the test, for the maintainers to choose: a larger `AFTER` for this fixture on CI, or start the thread before measuring. Do not suggest which; the fixture tests the constraint's timing.

**RunDiff mention:** none. The question is about a flaky test, not about comparing runs.

---

## 4. community#211773: run and job timestamps +1 h on 2026-11-01

**Problem.** On 1 Nov 2026 (the day US daylight saving time ended), new runs got `created_at`, `run_started_at` and job `started_at`/`completed_at` exactly one hour late, while step times were correct. The one reply (2026-11-12) agrees it is GitHub-side. Nobody has said when it stopped or whether the records were fixed.

**New data, measured on 2026-12-16 from public `cli/cli` runs** (job `started_at` minus its first step's `started_at`):

| Run | Recorded `created_at` | Offset |
| --- | --- | --- |
| [41285884313](https://github.com/cli/cli/actions/runs/41285884313) | 2026-11-01 07:42:58 | 0 s |
| [41288110465](https://github.com/cli/cli/actions/runs/41288110465) | 2026-11-01 09:15:46 | +3599 s |
| [41288636500](https://github.com/cli/cli/actions/runs/41288636500) | 2026-11-01 09:23:06 | +3599 s |
| [41290021076](https://github.com/cli/cli/actions/runs/41290021076) (the asker's example) | 2026-11-01 09:43:04 | +3599 s |
| [41292197339](https://github.com/cli/cli/actions/runs/41292197339) | 2026-11-01 09:13:48 | −1 s |

In this repository's sample of 51 runs from 05:00–14:00 UTC, the 7 affected runs were really created between 08:15 and 08:43 UTC (recorded as 09:15–09:43). The last correct run before them was created at 07:42 UTC and the first correct one after them at 09:13 UTC, so the window began and ended somewhere inside those gaps. **The stored records were not corrected:** they still show the extra hour two weeks later. Runs on later days (sampled 2 Nov – 16 Dec) are correct.

**Outline:**
1. Give the window as measured in one repository, with the run links. Say it is one repository's sample, not GitHub's statement.
2. Give the check for tool authors: `gh api repos/OWNER/REPO/actions/runs/ID/jobs --jq '.jobs[] | ((.started_at|fromdateiso8601) - (.steps[0].started_at|fromdateiso8601))'`. About 3600 means the run is affected.
3. Within one level, durations are still right (job start to job end, step to step). Mixing levels (a step's position inside its job, or a run's start against the current time) is off by an hour for those runs.

**RunDiff mention:** none. The data stands on its own.

**Finding for the main developer (not a post):** open `https://github.com/cli/cli/actions/runs/41290021076` in RunDiff and check that the step bars sit inside their job, or that the result says the timestamps are inconsistent. If RunDiff draws steps an hour before their job, that is a bug worth a guard: steps outside the job's own start and end.

---

## 5. community#214139: proposal for runner fingerprints and per-job telemetry

**Problem.** Product feedback: expose a reproducible runner fingerprint (image build, CPU model) and per-job telemetry, because cross-run comparisons cannot tell whether two jobs ran on the same environment. The second reply (2026-12-07) is from the maintainer of WorldBisect, a baseline-replay tool, with authorship disclosed.

**Facts checked:**
- The jobs API gives `labels`, `runner_name`, `runner_group_name` and `runner_id`. For a hosted job, `labels` is the requested label (`ubuntu-latest`), not the image that ran (checked on a public `cli/cli` job, 2026-12-16; [workflow jobs API](https://docs.github.com/en/rest/actions/workflow-jobs)).
- The image version is documented only in the "Set up job" log ([runner-images FAQ](https://github.com/actions/runner-images#what-image-version-is-used-in-my-build)). Inside the job, `ImageVersion` is set when the image is built ([configure-environment.sh](https://github.com/actions/runner-images/blob/main/images/ubuntu/scripts/build/configure-environment.sh)). [community#212032](https://github.com/orgs/community/discussions/212032) shows one job where the two values differed.
- Standard runners are documented as a hardware class, not a CPU model ([runners reference](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)). [actions/runner#4096](https://github.com/actions/runner/issues/4096) reports that the CPU vendor varies.

**Outline:**
1. Support the request with the concrete gap: the API's `labels` field holds the label that was asked for, so two jobs with `ubuntu-latest` look identical even across an image rollout.
2. Workaround for today: a first step that writes `ImageOS`, `ImageVersion` and the CPU model (`/proc/cpuinfo` or `sysctl -n machdep.cpu.brand_string`) to the job summary or an artifact. Mention the 212032 case: the setup log and `ImageVersion` can disagree, so record both.
3. One related case that a fingerprint would not cover: a job named from only some matrix values keeps its name when the others change, such as `runs-on`.

**RunDiff mention (optional, relevant because the thread is about tools comparing runs):**
> Disclosure: I build RunDiff, which compares runs by job and step times. It cannot see the image either. The closest it gets is a warning when a matched job's hidden matrix values differ between the two runs' workflow files, such as `os: macos-14 → macos-15`.

That warning is in the README on `main` as of v0.25.0. The browser extension does not have it, and pull request runs get no check. Do not claim more.

---

## 6. actions/runner-images#12545: macos-15 Intel runner very slow

**Problem.** A long thread (opened 2025-07, 39 comments) that macos-15 Intel builds are many times slower than other macOS runners. The latest comment (2026-12-04) is about Azure DevOps on macos-26. An earlier comment asked whether the difference could be documented with Actions performance metrics.

**Facts checked:** the macOS Intel class (`macos-15-intel`, `macos-26-intel`) is documented as 4 CPUs and 14 GB, and Apple silicon as 3 CPUs (M1) and 7 GB, both for public repositories ([runners reference](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)).

**Outline:** only worth posting with the owner's own numbers. That means the same commit, the same job, on `macos-15-intel` and `macos-15` in one matrix run. Give step times and image versions from "Set up job", for one public repository and 3+ runs, so variance is visible. Without that, a comment adds noise to a maintainer tracker.

**RunDiff mention:** none. It is a runner-image bug tracker.

---

## Reviewed and not recommended

| Thread | Why not |
| --- | --- |
| [community#211084](https://github.com/orgs/community/discussions/211084): run 28m43s vs job 6m25s | The asker could not reproduce the gap and closed the loop on 2026-10-23. |
| [community#213851](https://github.com/orgs/community/discussions/213851): total duration 22 h vs 4 h | Fully explained in replies (queue and schedule delay, with the asker's numbers). |
| [community#215019](https://github.com/orgs/community/discussions/215019): job `in_progress` with `conclusion: success` | Two accurate replies with API checks already. |
| [community#215110](https://github.com/orgs/community/discussions/215110): job-step status consistency | Three detailed replies; not a duration question. |
| [community#198986](https://github.com/orgs/community/discussions/198986): CPU and memory per job | Feature request; workarounds and a vendor reply already there. RunDiff does not measure resources. |
| [community#214575](https://github.com/orgs/community/discussions/214575), [#211222](https://github.com/orgs/community/discussions/211222): runner shutdown signal | Answered from the runner's source code already. |
| [community#57843](https://github.com/orgs/community/discussions/57843): org-level view of runs | Two replies on 2026-12-07/08 cover Actions metrics and the API. |
| [community#215675](https://github.com/orgs/community/discussions/215675): cron delay grew all year | About the scheduler, not run durations; well measured by the asker already. |
| [JuliaPlots/Plots.jl discussion #6089](https://github.com/JuliaPlots/Plots.jl/discussions/6089): reduce CI time | The maintainer decided on 2026-12-10 to leave CI as is. |
| [actions/runner-images#15542](https://github.com/actions/runner-images/issues/15542): Defender updates during runs | Maintainers reproduced it on 2026-12-16 and posted a workaround. |
| [apache/datafusion#25088](https://github.com/apache/datafusion/issues/25088), [IntersectMBO/mithril#3729](https://github.com/IntersectMBO/mithril/issues/3729), [jessolmstead/greycard#359](https://github.com/jessolmstead/greycard/issues/359), [vintasoftware/pr-review-canvas#166](https://github.com/vintasoftware/pr-review-canvas/issues/166), [lingkaix/openkit#533](https://github.com/lingkaix/openkit/issues/533), [greydragon888/real-router#3049](https://github.com/greydragon888/real-router/issues/3049) | Maintainers' own trackers with the measurement done; they do not ask outsiders for analysis. |
| [Sidiora-Labs discussion #2118](https://github.com/orgs/Sidiora-Labs/discussions/2118), [apache/airflow discussion #75395](https://github.com/apache/airflow/discussions/75395) | Usage requests from GitHub staff and a PMC member to a project; not ours to answer. |
