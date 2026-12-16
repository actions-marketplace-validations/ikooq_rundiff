# P7: console.dev and Changelog News, ready to send

Both rules re-read on 2026-12-16. RunDiff is at v0.24.1 (released 2026-12-16).

## console.dev

**Rules** ([selection criteria](https://console.dev/selection-criteria)):
- 2–3 tools a week. Submissions go by email to the editors' address on that page.
- Reviews are never sponsored.
- A separate **Betas** list takes pre-1.0 tools, or tools marked "preview", where developers are the primary user. RunDiff qualifies: v0.24.1, and the Action is marked preview.

**How RunDiff answers their questions** (all checked in the repository on 2026-12-16):

| Their question | RunDiff |
| --- | --- |
| Primary user a developer? | Yes: people who own GitHub Actions workflows |
| Self-service, try without talking to anyone? | Yes: no sign-in, offline demos need no API request |
| Part of the development flow? Helps with build times? | Yes: finds which job and step made a run slower |
| Dark mode, keyboard, accessibility? | Dark/light follows the system plus a **Theme** switch; reduced motion is respected; the replay status stays quiet for screen readers until playback stops (README) |
| API / CLI? | No CLI; a preview GitHub Action writes the comparison to the job summary |
| Multiple platforms, easy to install? | A static page in any modern browser; nothing to install |
| Actively maintained? | 33 releases since 2026-12-08 (v0.25.0) |
| Docs? | README, Action docs, cases with links to real runs |
| Security and privacy? | No backend, no tracking; tokens are never stored or exported; a strict CSP lets the page connect only to api.github.com and, for workflow files at a run's commit, raw.githubusercontent.com, both without credentials |

**Email**

Subject: `RunDiff (beta): see where a GitHub Actions run spent its time`

> Hi,
>
> RunDiff is a free, open-source (MIT) web page for GitHub Actions. You paste one public run URL, and it compares the run with up to five earlier successful runs of the same workflow and branch. It shows whether the run is outside their range, which jobs and steps changed most, the step that failed first, and a replay of two runs on one clock.
>
> It runs entirely in the browser: no sign-in, no backend, no tracking. The browser calls the GitHub API directly, so GitHub's anonymous limit of 60 requests an hour applies; offline examples need none. It is pre-1.0 (v0.25.0), and a preview GitHub Action writes the same comparison to a job summary.
>
> Try it: https://ikooq.github.io/rundiff/ (or the offline example: https://ikooq.github.io/rundiff/?demo=history)
> Code: https://github.com/ikooq/rundiff
> Real cases with links to the runs: https://github.com/ikooq/rundiff/blob/main/docs/growth/CASES.md
>
> What it does not do: it shows where the time went, not why; it compares the last few runs, so slow growth over months looks normal; and the web app reads public repositories only.
>
> I'm the author. Thanks for taking a look.

## Changelog News

**Rules** ([submit page](https://changelog.com/news/submit)):
- Sign in or sign up first.
- Fields: URL, Title, "What's interesting about it?" (Markdown).
- "Submitting your own work is also encouraged."
- Not wanted: how-tos and tutorials, commercial products. So submit the project, **not** the DEV article.

**URL:** `https://github.com/ikooq/rundiff`

**Title:** `RunDiff compares a GitHub Actions run with its earlier successes, in your browser`

**What's interesting about it?**

> Paste one public GitHub Actions run URL and RunDiff finds up to five earlier successful runs of the same workflow, then tells you whether this run is outside their range and which job and step the time went to. For a failed run, it puts the first failing step on top.
>
> It's a static page with no backend and no npm dependencies: the browser calls the GitHub API directly, unknown durations stay unknown instead of becoming zero, and it never adds parallel jobs together. A 306-job matrix whose jobs "take" 2 h 50 min in total finished in 4 min 28 s, and RunDiff reports the latter.
>
> MIT licensed. Offline demo: https://ikooq.github.io/rundiff/?demo=history. (I'm the author.)

## Who sends

- **console.dev:** the owner, by email from their own mailbox. The agent does not send email.
- **Changelog News:** the owner, or the agent in the built-in browser once the owner has signed in to changelog.com there.

Send each once. Do not follow up or resend. If either is published, record it in [EXPERIMENTS.md](../../growth/EXPERIMENTS.md) (E9 / newsletters).
