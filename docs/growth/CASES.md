# Technical cases on public runs

Six cases measured on 2026-12-16 with RunDiff v0.23.0 code (`loadHistory`, `loadPrevious`, `fetchRun`, `compareRuns` and the Markdown summary), reading public runs through `gh api` (GET only). Each "Open in RunDiff" link fills the form; nothing is requested from GitHub until you press the button, and each analysis uses 4–15 of the 60 anonymous API requests an hour.

**Ground rules for using these cases in posts:** a timing change is an observation, not a cause and not a mistake by the project. Name a third-party repository in a public post only with the owner's approval. Do not open issues or comment in these repositories to promote RunDiff.

| # | Case | Type | Repository | Requests |
| --- | --- | --- | --- | ---: |
| 1 | A nightly build that ran into a 5-hour limit | slowdown, cancelled run, history | projectbluefin/server | 9 |
| 2 | A failed run beside the previous success | first failing step | vitejs/vite | ~6 |
| 3 | Two failures among 51 jobs | failed run, large workflow | astral-sh/ruff | ~8 |
| 4 | 306 jobs: elapsed time vs the sum of jobs | big matrix | actions/setup-python | 15 |
| 5 | A rerun that is not a new run | partial rerun | actions/runner | ~4 |
| 6 | A pull request with no history of its own | new branch vs default branch | pallets/flask | ~9 |

---

## 1. A nightly build that ran into a 5-hour limit

**Problem.** A scheduled image build on `main` started to run for hours and was cancelled. Which job and which step took the time, and is this run really unusual?

**Sources.** Candidate run [42451136898](https://github.com/projectbluefin/server/actions/runs/42451136898) (scheduled, 2026-11-08, cancelled). The project's own investigation: [projectbluefin/server#650](https://github.com/projectbluefin/server/issues/650), where a maintainer assembled a table of runs by hand.

**Open in RunDiff:** [history of run 42451136898](https://ikooq.github.io/rundiff/?mode=history&candidate=https%3A%2F%2Fgithub.com%2Fprojectbluefin%2Fserver%2Factions%2Fruns%2F42451136898) → **Analyze history**.

**Measurements (RunDiff output).**

| | Earlier median (5 successes on `main`) | Candidate |
| --- | ---: | ---: |
| Elapsed | 59 m 57 s (range 40 m 25 s – 1 h 12 m 15 s) | 5 h 49 s, cancelled |
| Job `build` | 39 m 36 s | 5 h 16 s (+4 h 20 m 40 s) |
| Step "Build and export the image set" | — | +4 h 24 m 11 s against its median |

RunDiff's first lines: "Longer than all 5 timed earlier runs. They typically differed from their median by 10 m 16 s." and "What was cancelled: build / Build and export the image set — cancelled after 5 h 41 s".

**Explanation.** One link gave the same job and step that the maintainers reached by hand in #650. Log output of a cancelled step is often unhelpful; the step timing is still there.

![History of the cancelled nightly build](images/case-bluefin-history.png)

![What stands out for the same run](images/case-bluefin-stands-out.png)

**Limits.** RunDiff does not explain *why* the step ran long. In #650 the cause was not established by timing; the limit was later raised and remaining cancellations were attributed to cache misses. RunDiff also warns that different jobs ran (8 jobs skipped after the cancellation), so this is not a like-for-like slowdown.

**Short version (social).** A nightly build usually took ~1 h. One night it ran 5 h and was cancelled. Pasting the run URL into RunDiff: "longer than all 5 earlier successes", job `build` +4 h 20 m, almost all in one step. Same step the maintainers found by building a table by hand. It shows *where*, not *why*.

**Long version (article).** Use the problem → standard approach (open five runs, copy durations into a table) → RunDiff result → what it cannot tell (cache, host load) structure from [articles/why-your-workflow-got-slower.md](../launch/articles/why-your-workflow-got-slower.md).

---

## 2. A failed run beside the previous success

**Problem.** A CI run on `main` failed. Which job failed first, in which step, and did anything else change?

**Sources.** Candidate [49494778937](https://github.com/vitejs/vite/actions/runs/49494778937) (failure, 2026-12-15); previous success found by RunDiff: [49491336318](https://github.com/vitejs/vite/actions/runs/49491336318).

**Open in RunDiff:** [pair](https://ikooq.github.io/rundiff/?baseline=https%3A%2F%2Fgithub.com%2Fvitejs%2Fvite%2Factions%2Fruns%2F49491336318%2Fattempts%2F1&candidate=https%3A%2F%2Fgithub.com%2Fvitejs%2Fvite%2Factions%2Fruns%2F49494778937%2Fattempts%2F1) → **Compare runs**. (The **Previous successful run** tab finds the same baseline from the candidate URL alone.)

**Measurements.** Elapsed 5 m 59 s → 5 m 47 s. What failed first: "Build&Test: node-26, macos-latest / Test build — failure after 5 m 41 s", with a link to the job log. Outcomes: 9 succeeded → 8 succeeded, 1 failed. Up to 7 jobs ran at once in both.

**Explanation.** The run was 12 s *shorter*, and RunDiff says plainly that a shorter failed run is not a speedup. The useful answer is the first line: which job, which step, and the log link.

**Limits.** It does not read logs or classify the failure (flaky vs real).

![Failed vite run beside the previous success](images/case-vite-failed.png)

**Short version.** A failed run is not "12 seconds faster". RunDiff puts the first failing job and step on top, with the log link, before any timing.

---

## 3. Two failures among 51 jobs

**Problem.** In a large workflow, two jobs failed. Which failed first, and are the other timing changes meaningful?

**Sources.** Candidate [48584536368](https://github.com/astral-sh/ruff/actions/runs/48584536368) (failure, 2026-12-10); previous success [48581002672](https://github.com/astral-sh/ruff/actions/runs/48581002672).

**Open in RunDiff:** [pair](https://ikooq.github.io/rundiff/?baseline=https%3A%2F%2Fgithub.com%2Fastral-sh%2Fruff%2Factions%2Fruns%2F48581002672%2Fattempts%2F1&candidate=https%3A%2F%2Fgithub.com%2Fastral-sh%2Fruff%2Factions%2Fruns%2F48584536368%2Fattempts%2F1).

**Measurements.** Elapsed 13 m 24 s → 12 m 49 s. Failed first: "cargo hawk / Install Hawk — failure after 2 m 1 s", then "cargo test (wasm) / Run jetli/wasm-pack-action@… — failure after 3 m 23 s". 51 jobs; up to 25 at once. Benchmark jobs moved by ±2–4 minutes in both directions.

**Explanation.** In a 51-job run, "what changed" is noisy: benchmark jobs swing by minutes between ordinary runs. The failures are the signal; RunDiff orders them by time.

![Two failures in a 51-job ruff run](images/case-ruff-failed.png)

**Limits.** Two runs are one observation each. Use the history mode to see whether a ±4 m swing is normal for that job.

---

## 4. 306 jobs: elapsed time vs the sum of jobs

**Problem.** "Our CI takes 3 hours" — or does it?

**Sources.** Baseline [47743795977](https://github.com/actions/setup-python/actions/runs/47743795977), candidate [47980032370](https://github.com/actions/setup-python/actions/runs/47980032370) ("Validate Python e2e").

**Open in RunDiff:** [pair](https://ikooq.github.io/rundiff/?baseline=https%3A%2F%2Fgithub.com%2Factions%2Fsetup-python%2Factions%2Fruns%2F47743795977%2Fattempts%2F1&candidate=https%3A%2F%2Fgithub.com%2Factions%2Fsetup-python%2Factions%2Fruns%2F47980032370%2Fattempts%2F1) (15 API requests: four pages of jobs per run).

**Measurements.**

| | Candidate |
| --- | ---: |
| Jobs | 306 |
| Elapsed wall time | 4 m 28 s (baseline 3 m 31 s, +57 s) |
| Sum of all job durations | 169.7 min (≈ 2 h 50 min), computed from the jobs API |
| Most jobs at once | 262 (baseline 251) |

**Explanation.** Adding job durations gives runner time (what you pay for on private repos), not how long people wait. RunDiff never adds parallel jobs together; it reports wall time and how many jobs overlapped. The biggest job changes went both ways (+1 m 52 s on one macOS job, −1 m 52 s on another), which is typical runner variance in a large matrix.

![306-job setup-python comparison](images/case-setup-python-matrix.png)

**Limits.** RunDiff shows the 10 largest job changes in Markdown; the page lists all. It does not report billable minutes.

**Short version.** 306 jobs. Sum of job durations: ~2 h 50 min. Actual wall time: 4 m 28 s. Don't add parallel jobs together.

---

## 5. A rerun that is not a new run

**Problem.** Attempt 2 of a run finished in 2 m 55 s, attempt 1 in 3 m 6 s. Is attempt 2 faster?

**Sources.** [actions/runner 47853886128, attempt 1](https://github.com/actions/runner/actions/runs/47853886128/attempts/1) and [attempt 2](https://github.com/actions/runner/actions/runs/47853886128/attempts/2).

**Open in RunDiff:** [pair](https://ikooq.github.io/rundiff/?baseline=https%3A%2F%2Fgithub.com%2Factions%2Frunner%2Factions%2Fruns%2F47853886128%2Fattempts%2F1&candidate=https%3A%2F%2Fgithub.com%2Factions%2Frunner%2Factions%2Fruns%2F47853886128%2Fattempts%2F2).

**Measurements.** Elapsed 3 m 6 s → 2 m 55 s. Outcome failure → cancelled. Seven of eight jobs show *identical* durations (0 ms change); only `build (linux-x64)` was actually rerun (failure → success, +1 s).

**Explanation.** A rerun of failed jobs carries the other jobs over from attempt 1. RunDiff warns: "Rerun attempts may contain only selected jobs … elapsed time may cover a partial rerun" and "The candidate run did not succeed (cancelled), so its shorter time is not a speedup."

The replay marks the carried-over jobs in attempt 2 as "Finished before this attempt started", and "Jobs at once" reports that 7 of 8 jobs have no timing inside the attempt.

![Partial rerun in actions/runner](images/case-runner-rerun.png)

**Limits.** Carried-over jobs show a 0 ms change in the job table; read it together with the replay label.

**Short version.** Rerun attempt 2 looked 11 s faster. Seven of eight jobs had identical durations: they were carried over, not rerun.

---

## 6. A pull request with no history of its own

**Problem.** The first CI run of a new pull request has no earlier runs on its branch. What is "normal"?

**Sources.** [pallets/flask run 41077327268](https://github.com/pallets/flask/actions/runs/41077327268) (`pull_request`, 2026-10-30).

**Open in RunDiff:** [history](https://ikooq.github.io/rundiff/?mode=history&candidate=https%3A%2F%2Fgithub.com%2Fpallets%2Fflask%2Factions%2Fruns%2F41077327268).

**Measurements.** Baseline branch: `main`, labeled as a different branch. Five earlier successes: median 38 s (range 36–45 s); candidate 33 s, "Shorter than all 5 timed earlier runs. They typically differed from their median by 1 s." Biggest job change: `typing` +10 s.

**Explanation.** For a new branch, RunDiff compares with the default branch instead of giving up, and says so: "Candidate versus 5 timed earlier successes on main, not the candidate's own branch."

![PR run compared with main](images/case-flask-pr-history.png)

**Limits.** Step names that contain a pinned action SHA change when Dependabot bumps the pin, so the step matched only 2 of 5 earlier runs ("against its median from 2 of 5 earlier runs"). Renamed steps and jobs are not matched.

---

## Where RunDiff did not help (keep for honesty)

From a separate check of five public slowdown issues (2026-12-16): RunDiff named the same job or step as the humans in three cases, never the cause (cache misses, host load, code growth). It did not help with a gradual slowdown over months, nor with renamed jobs. Say this in articles; it builds more trust than the successes.
