# Distribution plan

Research behind it: [AUDIENCE-RESEARCH.md](AUDIENCE-RESEARCH.md), [COMPETITORS.md](COMPETITORS.md), [../launch/reddit/RULES.md](../launch/reddit/RULES.md), [../launch/hacker-news/RULES.md](../launch/hacker-news/RULES.md), [../launch/directories/DIRECTORIES.md](../launch/directories/DIRECTORIES.md), [../launch/directories/AWESOME-LISTS.md](../launch/directories/AWESOME-LISTS.md), [../launch/marketplace/MARKETPLACE.md](../launch/marketplace/MARKETPLACE.md).

## Five channels, in priority order

| # | Channel | Why (evidence) | What we have | Owner action |
| --- | --- | --- | --- | --- |
| 1 | **Problem-first articles with real public runs** (DEV canonical, then Hashnode; Habr in Russian) | People with slow CI search for the problem, not for a tool; the first DEV article led with the feature and drew no visible referrer traffic ([BASELINE.md](BASELINE.md)) | 3 drafts in [../launch/articles/](../launch/articles/) | Edit into own voice, AI disclosure, publish E1 |
| 2 | **Helpful answers in active threads** (GitHub Community Discussions, Stack Overflow, issues where people ask how to compare runs) | Open questions about slow or flaky runs exist; answers persist and are found by search | Answer drafts in [AUDIENCE-RESEARCH.md §4](AUDIENCE-RESEARCH.md) (outlines; the owner writes the answer) once audience research is merged | Post from own account, problem first, disclose authorship |
| 3 | **Reddit, rule-compliant** (r/githubactions; r/github megathread; Showoff Saturday in r/webdev and r/javascript) | Exact topic match in r/githubactions; megathreads are the only allowed place elsewhere | [../launch/reddit/DRAFTS.md](../launch/reddit/DRAFTS.md) | Check each sidebar signed in; rewrite; one sub per day |
| 4 | **Editorial newsletters** (console.dev, Changelog News) | Free, editorial, dev-tool audience; self-submission accepted | Cards below | Send from own email / account |
| 5 | **GitHub Marketplace + qualifying awesome lists** | Marketplace is where people look for actions; two awesome lists accept RunDiff now | [../launch/marketplace/MARKETPLACE.md](../launch/marketplace/MARKETPLACE.md), entries below | Marketplace only after the main developer says the Action is ready; 2FA + agreement are owner steps |

Queue now (no publication yet, but long waits): **DevHunt** (~6-month free queue) and a **Product Hunt** personal account (new accounts wait a week before posting). Both need the owner to sign up — approval needed.

Not now: Show HN (limit reached), r/opensource (age/contributor rule), r/programming, BetaList (paid), AlternativeTo (rejects "simple online tools"; slow queue), wmariuss/awesome-devops (needs 100 stars and 6 months: earliest 2027-06-08).

## Ready-to-submit cards

### console.dev (email to the editors; see DIRECTORIES.md for the address and checked date)

> **Subject:** RunDiff — compare a GitHub Actions run with its earlier successes
>
> RunDiff is a free, open-source (MIT) web page: paste a public GitHub Actions run URL and it compares the run with up to five earlier first-attempt successes of the same workflow, then shows which jobs and steps changed most, which step failed first, and a replay of two runs on one clock. It runs in the browser with no sign-in and no backend; a preview GitHub Action writes the same comparison to the job summary.
> Demo: https://ikooq.github.io/rundiff/ · Code: https://github.com/ikooq/rundiff
> Limits, honestly: public repositories in the web app, GitHub's anonymous API limit (60 requests/hour), and it shows where time went, not why.
> I'm the author.

### Changelog News (submission form)

- **Title:** RunDiff compares GitHub Actions runs in your browser
- **URL:** https://github.com/ikooq/rundiff
- **Text:** Paste one public run URL to see how it compares with up to five earlier successful runs: jobs and steps that changed, the first failure, and a two-run replay. No backend, no dependencies, MIT. (Author submission.)

### DevHunt / Product Hunt (when the owner has accounts)

- **Name:** RunDiff
- **Tagline (≤60):** Paste a GitHub Actions run URL, see where the time went
- **Description:** from [POSITIONING.md](POSITIONING.md) (≤260)
- **Images:** [images/og-card-1200x630.png](images/og-card-1200x630.png); gallery 1270×760 to be cut from the case screenshots; logo 240×240 to be made from the brand mark
- **Video:** local `rundiff-growth-private/videos/` (scripts: [SCRIPTS.md](../launch/videos/SCRIPTS.md))
- **Maker comment:** problem, what it deliberately does not do, request for runs where it did not help

### Awesome lists that accept RunDiff now (one PR each, authorship disclosed, after owner approval)

| List | Section | Entry |
| --- | --- | --- |
| SquadcastHub/awesome-sre-tools | Continuous Integration | `- [RunDiff](https://github.com/ikooq/rundiff) - Compare a GitHub Actions run with earlier successful runs to find the jobs and steps that changed. Browser-only, MIT.` |
| moimikey/awesome-devtools | (per CONTRIBUTING) | `- [RunDiff](https://ikooq.github.io/rundiff/) - Paste a GitHub Actions run URL to see which jobs and steps got slower than earlier runs. Free, no sign-in.` |

Exact rules, last commits and recent merges: [AWESOME-LISTS.md](../launch/directories/AWESOME-LISTS.md). No mass PRs.
