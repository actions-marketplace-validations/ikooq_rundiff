# Social posts — LinkedIn, X, Bluesky, Mastodon

Drafts for the owner. Final texts of posts 1, 2, 4 and 10 (package item P6) are in [P6-READY.md](P6-READY.md). Which accounts the owner has is not known yet; each post fits LinkedIn as written, and the **X/Bluesky** line is a ≤280-character version. Real runs are marked **[real]**, synthetic demos **[demo]**. Never ask for stars or reposts. Images are in [../../growth/images/](../../growth/images/) and [../videos/](../videos/).

All numbers measured 2026-12-16. Naming a third-party repository needs the owner's OK (marked ⚠).

---

## 1. Technical — elapsed time vs the sum of jobs [real]

**Audience:** DevOps, platform engineers. **Hypothesis:** a counter-intuitive number gets engagement from people who own CI budgets. **Image:** none or a two-number card.

> A GitHub Actions run in actions/setup-python has 306 jobs.
> Add up their durations: ~2 h 50 min.
> Wall time of the run: 4 min 28 s.
>
> Up to 262 jobs ran at once. The sum is runner time; wall time is what a pull request waits for. When someone says "CI got slower", ask which of the two they mean.
>
> Run: https://github.com/actions/setup-python/actions/runs/47980032370

**X/Bluesky:** `306 jobs in one GitHub Actions run. Sum of job durations: ~2h50m. Wall time: 4m28s. Up to 262 jobs ran at once. "CI got slower" — runner time or waiting time? https://github.com/actions/setup-python/actions/runs/47980032370`

**Likely questions:** "how did you compute the sum?" → jobs API, `completed_at − started_at`, summed; "billable minutes?" → different again (rounding per job, OS multipliers).

## 2. Technical — partial reruns [real]

> Attempt 2 of a GitHub Actions run looked 11 seconds faster than attempt 1.
> Seven of its eight jobs had exactly the same durations, to the second.
>
> "Re-run failed jobs" executes only some jobs; the rest are shown with their earlier results. Compare attempt 2 of one run with attempt 1 of another and you are mixing old and new data. Put /attempts/N in the URL when you compare.

**X/Bluesky:** `Rerun attempt 2 of a GitHub Actions run: 11 s "faster". 7 of 8 jobs had identical durations to the second — carried over, not rerun. Pin /attempts/N before comparing timings.`

## 3. Technical — a failed run is not faster [real]

> A failed CI run finished 12 seconds sooner than the previous success. That's not a speedup: it stopped early. For a failed run, the first useful fact is which job and step failed first, and when.

**X/Bluesky:** `A failed CI run that's 12 s shorter than the last success isn't faster. It stopped. First question for a failed run: which job and step failed first?`

## 4. Video — "Why did this run get slower?" (15 s) [real]

**Audience:** anyone with GitHub Actions. **Hypothesis:** seeing paste → answer in 15 s converts better than text. **Media (local folder rundiff-growth-private/videos):** `rundiff-15s-history.mp4` (LinkedIn/X), `rundiff-15s-history.gif` (Bluesky/README).

> When a GitHub Actions run suddenly takes much longer, paste its URL into RunDiff. It finds the last five successful runs of the same workflow, shows whether this one is outside their range, and names the job and the step where the time went.
>
> Here: a nightly build that usually takes ~1 h ran for 5 h and was cancelled. One step accounts for +4 h 24 m. (It shows where, not why.)
>
> Free, open source, runs in the browser: https://ikooq.github.io/rundiff/

⚠ The video shows projectbluefin/server.

## 5. Video — replay two runs on one clock [demo]

**Media:** `rundiff-replay-demo.mp4` (synthetic "Slower run" example, labeled).

> Two runs of the same workflow, both drawn from 0:00 on one ruler. Move the line and you see what each run was doing at that moment: at 4:08 the baseline is done, the candidate is still running tests.
>
> (Synthetic example built into the page; it makes no API request.) https://ikooq.github.io/rundiff/?demo=slowdown

## 6. Real case — a 5-hour nightly build [real] ⚠

> A maintainer of an open-source project built a table of CI runs by hand to find why a nightly image build had started hitting its 5-hour limit. They traced it to one step.
>
> I pasted the cancelled run into RunDiff: "Longer than all 5 timed earlier runs", job `build` +4 h 20 m, step "Build and export the image set" +4 h 24 m. Same step, one link.
>
> What the timing could not show: why. That's still the human's job.
>
> Case with all links: https://github.com/ikooq/rundiff/blob/main/docs/growth/CASES.md

## 7. Real case — a PR without history [real]

> The first CI run of a new pull request has no earlier runs on its branch. What's "normal" for it?
> RunDiff compares it with the default branch and says so. For a pallets/flask PR: 33 s against a median of 38 s on main (range 36–45 s). Labeled "different branch" so nobody mistakes it for the same baseline.

## 8. Architecture [real]

**Audience:** frontend/JS developers. **Link:** the architecture article once published.

> I built a CI investigation tool with no backend, no build step and no npm dependencies. The browser calls the GitHub API directly; the page connects only to the GitHub API and, for workflow files, raw.githubusercontent.com; every unknown duration is null, never zero. 307 tests on node --test.
> The hardest constraint: GitHub's anonymous limit of 60 requests an hour per IP. Write-up: <article link>

## 9. The Action [real, preview]

> RunDiff also runs as a GitHub Action (preview). After your workflow finishes, it compares the run with earlier successes and writes the slower jobs, steps and first failure to the job summary. Pinned by commit until it's stable. Setup: https://github.com/ikooq/rundiff/blob/main/docs/ACTION.md
> I'm looking for 2–3 public repositories willing to try it and tell me what's missing.

**Note:** post only after the main developer confirms the Action is ready for outside use.

## 10. Asking for feedback

> I'm looking for runs where RunDiff did *not* help. If you have a public GitHub Actions run that surprised you — slow, flaky, failed — paste it in https://ikooq.github.io/rundiff/ and tell me what you still had to look up on GitHub. Issues: https://github.com/ikooq/rundiff/issues

**X/Bluesky:** `Looking for GitHub Actions runs where my tool did NOT help. Paste a public run into https://ikooq.github.io/rundiff/ and tell me what you still had to open GitHub for.`
