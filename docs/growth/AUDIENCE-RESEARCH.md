# RunDiff audience research

Desk research, done on **2026-12-16**. Every row links to its source. Read-only: nothing was posted, commented, voted, starred or signed up for.

## Method and limits

- **GitHub Community Discussions and GitHub issues:** `gh api graphql` discussion search and `gh search issues` (GET only), then each candidate's body and latest comments read through the API.
- **Hacker News:** the [Algolia HN API](https://hn.algolia.com/api), stories and comments since 2024-01-01; per-item points and top-level comment counts come from `/api/v1/items/<id>`.
- **Stack Overflow:** the [Stack Exchange API](https://api.stackexchange.com/docs) (`search/advanced`, `questions/{ids}`).
- **Reddit:** `reddit.com` and `old.reddit.com` refused the research tools (403, or a redirect to a login page). Reddit posts below come from the **PullPush** archive API (`api.pullpush.io`). It returns a copy taken soon after posting, so comment counts and `[removed]` flags can be stale. Check each Reddit thread signed in before acting on it. Only titles, dates, text and permalinks were used.
- **DEV and blogs:** fetched pages.
- **No personal data was collected.** Posts are referred to by URL only. A URL can still contain an organization or repository name.
- **"Can participate"** is a judgement based on the platform's rules and the thread's state on 2026-12-16. It is not a promise that a reply would be welcome.
- **Already known, not repeated as findings:** five issues where people built timing tables by hand ([sshdw/Nexora#255](https://github.com/sshdw/Nexora/issues/255), [jtouley/health-data-registry#354](https://github.com/jtouley/health-data-registry/issues/354), [projectbluefin/server#650](https://github.com/projectbluefin/server/issues/650), [elastic/elastic-agent#18230](https://github.com/elastic/elastic-agent/issues/18230), [vincentk/dedekind#900](https://github.com/vincentk/dedekind/issues/900)). Also already covered: the threads and competitors in [../MARKET-RESEARCH.md](../MARKET-RESEARCH.md) (for example Community #211421, #196638, #200704, #142513, actions/runner-images#7320, citrend, ghadiff, actions-timeline) and the subreddit rules in [../launch/reddit/RULES.md](../launch/reddit/RULES.md).

### Platform participation rules used below

| Platform | Rule that matters | Source |
| --- | --- | --- |
| GitHub Community | Links must come with a full explanation and must not be posted "simply to drive traffic". AI-generated content must not be posted verbatim "to inflate your reputation", and must not read as if it were an official GitHub answer. | [Community Code of Conduct](https://github.com/community/community/blob/main/CODE_OF_CONDUCT.md) (sections "Improve the discussion" and "Reasonable use of AI generated content") |
| Stack Overflow | If you mention your product, you "must disclose your affiliation"; answering only where your product fits is treated as spam. Drafting answers with LLM services is not allowed. | [How to not be a spammer](https://stackoverflow.com/help/promotion); [generative AI policy](https://stackoverflow.com/help/gen-ai-policy) (both read 2026-12-16 with curl) |
| Hacker News | Show HN needs something people can try without sign-up. No asking friends to upvote. Old threads stop accepting comments: the page of the 2026-02-06 story 46908491 had no comment form on 2026-12-16, while a 2026-12-14 item had one. | [Show HN guidelines](https://news.ycombinator.com/showhn.html) |
| Reddit | Self-promotion only in megathreads or weekly threads in r/github and r/devops; the 9:1 guidance applies. Reddit archives posts after 6 months by default, which closes them to comments (a subreddit can turn this off; not verifiable here). | [../launch/reddit/RULES.md](../launch/reddit/RULES.md) |
| Issue trackers of other projects | No platform-wide rule. RunDiff's own rule for third-party repositories: **do not open issues or comment there to promote RunDiff.** | [CASES.md](CASES.md) "Ground rules" |

---

## 1. Discussions where people struggle with slow, changed or failed runs

Thirty-eight entries. Fit means fit for RunDiff: **high** means the person needs "which job or step changed, compared with earlier runs" on a public repository or through the Action. Status is as of 2026-12-16.

### 1a. GitHub Community Discussions

| # | URL | Opened | Problem (1 line) | Fit | Status / last activity | Can participate? |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | [community#187614](https://github.com/orgs/community/discussions/187614) | 2026-02-20 | "What are the best practices to speed up GitHub Actions workflows?" Tests and installs take long. | **High.** RunDiff covers the step every good answer skips: measure which step is slow, and whether it was always slow. | Open, marked answered; last comment 2026-12-15 | Yes. Several answers already exist, some AI-written "on behalf of" a user, so a reply must add something new. |
| 2 | [community#164672](https://github.com/orgs/community/discussions/164672) | 2025-07-01 | A Node.js matrix workflow "starting to feel a bit slow" and costly; asks for caching and setup-node advice. | **Medium.** Wants fixes, not diagnosis, but "which matrix leg got slower" is a RunDiff view. | Open, answered; last comment 2026-12-15 | Yes, only with a concrete new point. |
| 3 | [community#198986](https://github.com/orgs/community/discussions/198986) | 2026-06-14 | Feature request: CPU and memory graphs per job. A later comment asks to correlate resource use with individual steps "over time". | **Medium.** RunDiff has no CPU or memory data. It does have the per-step "over time" half of the request. | Open, product feedback; last comment 2026-12-14 | Yes. Only as a workaround alongside native data; it is a feature request, not a question. |
| 4 | [community#215482](https://github.com/orgs/community/discussions/215482) | 2026-12-13 | How to match "the same matrix job" across completed runs when the job name omits a matrix axis. Asked by the maintainer of Drift, a small tool that compares two Actions jobs. | **High (peer problem).** RunDiff has to solve the same matching. A peer-to-peer technical answer, not a user. | Open, 3 replies, last 2026-12-13 | Yes. A real technical contribution is possible; see Q1. |
| 5 | [community#57843](https://github.com/orgs/community/discussions/57843) | 2023-06-12 | Coming from Jenkins: no org-level view of the latest run of every workflow. | **Low.** RunDiff is one run at a time, not an org dashboard. | Open; last comment 2026-12-08 | Yes, but RunDiff should not be mentioned. |
| 6 | [community#214575](https://github.com/orgs/community/discussions/214575) | 2026-12-02 | Hosted runners repeatedly shut down mid-`pytest` with no failure or summary. Is it runner-side? | **Medium.** "First failing step plus the previous success" frames the run, but the cause is a runner signal RunDiff cannot see. | Open, last comment 2026-12-03 | Yes, but answered already; nothing RunDiff-specific to add. |
| 7 | [community#215182](https://github.com/orgs/community/discussions/215182) | 2026-12-09 | Status page stays green while one runner label has no machines, so users "can't tell a platform problem from a problem in our own workflow". | **Low to medium.** Same question ("is it us or the platform?"), but the jobs never start, so there is nothing to compare. | Open, last comment 2026-12-15 | Feature request; no RunDiff angle. |
| 8 | [community#211885](https://github.com/orgs/community/discussions/211885) | 2026-11-02 | `macos-latest` ARM64 jobs cancelled with zero steps after runner acquisition failures. 46 comments. | **Low.** Zero steps, so there is nothing to diff. | Open, last comment 2026-12-15 | Not useful for RunDiff. |
| 9 | [community#181437](https://github.com/orgs/community/discussions/181437) | 2025-12-08 | GitHub's "Let's talk about GitHub Actions" feedback thread. Users list wishes, "faster builds" among them. | **Low.** A general wish list. | Open, last comment 2026-12-11 | Possible, but a tool plug there would read as advertising. Do not. |

Observation: several recent answers in these threads carry a banner saying an AI model is "responding on behalf of" a user (for example the 2026-12-15 replies in #164672 and #187614). That is a crowded, low-trust answer style, and the Code of Conduct cautions against verbatim AI content. Any RunDiff-author reply must be visibly hand-written and specific.

### 1b. GitHub issues in public repositories

| # | URL | Opened | Problem (1 line) | Fit | Status / last activity | Can participate? |
| --- | --- | --- | --- | --- | --- | --- |
| 10 | [ValenceOSS/Valence#1076](https://github.com/ValenceOSS/Valence/issues/1076) | 2026-12-15 | Release test step grew from 12½ min (September) to more than 30 min. The issue cites a specific run and proposes measuring test timings. | **High.** A public run, a known earlier baseline, and step-level growth: exactly a two-run or history comparison. | Open, 5 comments, active 2026-12-16 | Only with the maintainers' data in hand. No RunDiff plug (CASES rule). |
| 11 | [MehdiMamas/gh-runners#162](https://github.com/MehdiMamas/gh-runners/issues/162) | 2026-11-05 | A Windows self-hosted runner job went from ~3.5 to 8–13 min. The reporter built a step-timing table across dated runs by hand (`npm ci` 2m32s → longer). | **High (pattern).** Another hand-built timing table. The runner itself is self-hosted; the consumer repository's visibility was not checked. | Closed the same day | No (closed). Use as evidence only. |
| 12 | [Majik-Gaming/majik#6130](https://github.com/Majik-Gaming/majik/issues/6130) | 2026-12-15 | An automated check reports CI legs at more than 70% of `timeout-minutes`, with a table of the slowest of the last 5 green runs. | **High (pattern).** The project wrote its own "last 5 green runs" comparison, the same idea as RunDiff's history mode. | Open, auto-generated, 0 comments | No; it is an automated tracker. Evidence only. |
| 13 | [rusty-pi/pimu#217](https://github.com/rusty-pi/pimu/issues/217) | 2026-11-03 | The release workflow takes 12–17 min per tag (last seven runs), with a hand-made per-step table of one run. Every minute is billed. | **High (pattern).** | Open, 0 comments | Evidence only. |
| 14 | [hyperlight-dev/hyperlight#627](https://github.com/hyperlight-dev/hyperlight/issues/627) | 2025-06-14 | "CI is slow": a checklist (Windows benchmarks slower than Linux, duplicate test runs, caching). 4.8k-star project. | **Medium.** Optimization list; per-step history would show which items paid off. | Open, last update 2026-10-23 | Possible, only with concrete measurements; no plug. |
| 15 | [github/gh-aw#75701](https://github.com/github/gh-aw/issues/75701) | 2026-11-07 | GitHub's agentic-workflows repo: one step's time and simple-workflow latency "rising over the last week"; the cause is not established. | **High (problem), low (venue).** GitHub's own repository; RunDiff should not be promoted there. | Open, last update 2026-11-21 | No promotion. Evidence that even GitHub teams investigate duration drift by hand. |
| 16 | [runs-on/runs-on#467](https://github.com/runs-on/runs-on/issues/467) | 2026-03-24 | Windows runners take ~5:30 to come online although the VM is up after ~1 min. | **Low.** Startup and queue time happen before `run_started_at`, so RunDiff cannot see them. | Closed 2026-04-01 | No. |
| 17 | [bazel-contrib/rules_go#4179](https://github.com/bazel-contrib/rules_go/issues/4179) | 2024-11-22 | "rules_go CI is slow": wants to run only affected tests. | **Low.** Test selection, not diagnosis. | Open, no activity since opening | No. |
| 18 | [nvaccess/nvda#18023](https://github.com/nvaccess/nvda/issues/18023) | 2025-04-28 | Reading SCons script files "ridiculously slow" on GitHub Actions compared with local. | **Medium.** A local vs CI comparison RunDiff does not do; run-over-run history would date the change. | Closed 2025-05-06 | No. |
| 19 | [systemd/systemd#33156](https://github.com/systemd/systemd/issues/33156) | 2024-06-02 | One test is "very slow on GitHub Actions". | **Medium.** | Closed 2025-01-09 | No. |
| 20 | [MrRowey/Little-Heroes-Village#49](https://github.com/MrRowey/Little-Heroes-Village/issues/49) | 2026-11-23 | "Audit and speed up GitHub Actions feedback." | **Medium.** A 0-star repository. | Open, 0 comments | Not worth it. |
| 21 | [bojanrajkovic/atc#266](https://github.com/bojanrajkovic/atc/issues/266) | 2026-05-23 | Feature for a real-time Actions dashboard: workflow duration distribution (P50/P95). | **Medium (signal).** Another builder wanting duration distributions. | Open | No (a competitor's roadmap). |

Many issue-search hits were from small or agent-driven repositories with automatically written issues. Rows 12, 13 and 20 may have no human audience. They still show the pattern: people, or their bots, assemble per-step timing tables across recent runs by hand.

### 1c. Hacker News

| # | URL | Date | Problem (1 line) | Fit | Status | Can participate? |
| --- | --- | --- | --- | --- | --- | --- |
| 22 | [HN 46908491](https://news.ycombinator.com/item?id=46908491): "GitHub Actions is slowly killing engineering teams" | 2026-02-06 | Essay plus 201 comments: the log viewer, click-depth to a step, opaque slowness. | **High (pain), low (venue now).** | 404 points; no comment form on 2026-12-16 | **No** (closed to comments) |
| 23 | [HN 43419701](https://news.ycombinator.com/item?id=43419701): "The Pain That Is GitHub Actions" | 2025-03-20 | Slow inner loop; caches and parallelism are hard to use well. | Medium | 704 points, 556 comments | No (old thread) |
| 24 | [HN 46614558](https://news.ycombinator.com/item?id=46614558): "I hate GitHub Actions with passion" | 2026-01-14 | Move logic into scripts; GHA as thin plumbing. | Low to medium | 490 points | No (old thread) |
| 25 | [HN 42764762](https://news.ycombinator.com/item?id=42764762): "I'll think twice before using GitHub Actions again" | 2025-01-20 | Caching and artifacts as the main cause of slow CI; log usability. | Medium | 336 points | No |
| 26 | [HN 44247020](https://news.ycombinator.com/item?id=44247020): "GitHub CI/CD observability with OpenTelemetry" | 2025-06-11 | Interest in CI traces; comments say setting up OTel is heavy. | Medium (the "lightweight alternative to OTel" angle) | 152 points | No |
| 27 | [HN 46291156](https://news.ycombinator.com/item?id=46291156): "Pricing Changes for GitHub Actions" | 2025-12-16 | 2026 pricing change; minutes now matter to more teams. | Medium (why time matters) | 802 points | No |
| 28 | [HN 49612772](https://news.ycombinator.com/item?id=49612772): "Our GitHub Actions bill kept climbing, so we moved CI to one box" | 2026-09-08 | Agent-heavy teams push CI volume and cost up. | Medium | 30 points | No (over 3 months old) |
| 29 | [HN 46967724](https://news.ycombinator.com/item?id=46967724): "Ask HN: How do you manage flaky E2E tests at scale?" | 2026-02-10 | Flaky E2E triage. | Low to medium (first failing step only) | 3 points | No |
| 30 | Comparable Show HNs: [ghtrack](https://news.ycombinator.com/item?id=48631602) (2026-06-22, 3 points), [gh-workflow-stats](https://news.ycombinator.com/item?id=40483791) (2024-05-26, 1 point), [BuildBeacon](https://news.ycombinator.com/item?id=46539786) (2026-01-08, 2 points), [RunWatch](https://news.ycombinator.com/item?id=47213083) (2026-03-02, 2 points) | 2024–2026 | Tools for workflow duration and success tracking. | Evidence about the channel | All got 1–3 points | No |

**HN takeaway:** the pain is popular (400–800-point threads), but duration and observability tools launched on HN got 1–3 points each. A launch post alone is a weak channel for this category. The big threads are closed to comments.

### 1d. Stack Overflow

| # | URL | Asked | Problem (1 line) | Fit | Status / last activity | Can participate? |
| --- | --- | --- | --- | --- | --- | --- |
| 31 | [SO 79747212](https://stackoverflow.com/questions/79747212) | 2025-08-26 | Build-and-deploy job takes 19–20 min; wants 5–6 min (Docker, Node). | **Medium.** Needs "which step" first, then Docker caching. | Open, 2 answers, none accepted; activity 2026-11-14; 322 views | Yes. Hand-written only (SO bans LLM drafting); disclose if RunDiff is named. |
| 32 | [SO 79066332](https://stackoverflow.com/questions/79066332) | 2024-10-08 | .NET build: Windows 1m45s vs macOS 43s vs Linux 48s. Why? | **Medium.** Per-step comparison across matrix legs. | Open, **0 answers**; activity 2026-08-28 | Yes. Answer the Windows question itself; RunDiff not needed. |
| 33 | [SO 72175613](https://stackoverflow.com/questions/72175613) | 2022-05-09 | Is there a variable for a workflow run's total duration (for a Slack message)? 3.3k views. | Low to medium | 1 answer, not accepted; activity 2025-04-15 | Yes, but RunDiff is not the answer (the API is). |
| 34 | [SO 79868582](https://stackoverflow.com/questions/79868582) | 2026-01-15 | `docker pull` from a private AWS registry on hosted runners: some layers take minutes. | Low | 1 answer; activity 2026-01-23 | No RunDiff angle. |
| 35 | [SO 76159179](https://stackoverflow.com/questions/76159179) | 2023-05-02 | A self-hosted runner is 1h40m vs 15 min locally on the same machine. 3.8k views. | Medium (shows which step blew up) | 0 answers; activity 2023-10-31 | Possible, but old and probably private. |

### 1e. Reddit (via the PullPush archive)

| # | URL | Posted | Problem (1 line) | Fit | Status | Can participate? |
| --- | --- | --- | --- | --- | --- | --- |
| 36 | [r/github: "How do you debug slow GitHub Actions pipelines?"](https://www.reddit.com/r/github/comments/1swjdeg/how_do_you_debug_slow_github_actions_pipelines/) | 2026-04-26 | Pipelines "randomly take way longer"; "comparing runs and spotting patterns is painful". | **Very high (exact problem).** | 14 comments in the archive. Over 6 months old, so probably archived. | **No.** The poster mentioned their own tool at the end and was called out: a commenter dismissed "I built a thing but wanted to hear what you're doing" as an ad pitch. Answers pointed to running workflows locally (`act`), AI agents reading logs, and GitHub's gh-aw "ci-coach" workflow. |
| 37 | [r/devops: "our ci/cd testing is so slow devs just ignore failures now"](https://www.reddit.com/r/devops/comments/1qr00b5/our_cicd_testing_is_so_slow_devs_just_ignore/) | 2026-01-30 | 800 tests, 45–60 min, 5–10 random failures per run, so people just rerun. | **Medium.** Flaky triage plus duration; RunDiff helps with "which step and how much", not flakiness ranking. | 41 comments, score 84 in the archive; probably archived | No (age) |
| 38 | [r/devops: "AI is making CI/CD the slowest part of DevOps"](https://www.reddit.com/r/devops/comments/1q817dy/ai_is_making_cicd_the_slowest_part_of_devops_how/) | 2026-01-09 | Code is written fast, but 10–15 min CI now dominates feedback. | Medium (framing) | 24 comments; probably archived | No (age) |

Also seen in the archive, all **removed** soon after posting: [r/devops "Does CI usually get slower over time in your team?"](https://www.reddit.com/r/devops/comments/1q2r9xn/does_ci_usually_get_slower_over_time_in_your_team/) (2026-01-03), ["CI kept getting slower because our repo kept growing"](https://www.reddit.com/r/devops/comments/1qzr9z0/ci_kept_getting_slower_because_our_repo_kept/) (2026-02-09), ["Optimizing slow CI pipeline in Nx monorepo (40min+)"](https://www.reddit.com/r/devops/comments/1swx22p/optimizing_slow_ci_pipeline_in_nx_monorepo_40min/) (2026-04-27), ["What made your GitHub Actions bill jump last time…"](https://www.reddit.com/r/devops/comments/1wwt2ql/what_made_your_github_actions_bill_jump_last_time/) (2026-10-03), and an ["Open Source CI/CD KPI Tracker"](https://www.reddit.com/r/devops/comments/1jazur5/open_source_cicd_kpi_tracker_optimize_build_times/) launch (2025-03-14). The pattern: in r/devops, survey-style "how do you deal with X" posts and tool posts get removed. Genuine first-person problem posts with detail (rows 37–38) survive.

### 1f. DEV

| URL | Date | What it shows | Fit | Can participate? |
| --- | --- | --- | --- | --- |
| [dev.to/byteframe: "GitHub Actions CI Is Slow? Here's What's Actually Wasting Your Time"](https://dev.to/byteframe/github-actions-slow-whats-actually-wasting-your-time-4elh) | 2026-04-16 | Advises tracking duration trends with `gh run list` and job timings; promotes the author's GitHub App (Kleore). 0 comments. | Competitor content | Comments open but empty; low value |
| [dev.to/fralps: "Speed Up GitHub Actions: Find and Fix Slow Workflows"](https://dev.to/fralps/speed-up-github-actions-find-and-fix-slow-workflows-2aao) | Dec 14 (year not shown) | "Track the median duration… not the duration of the last run"; compare steps before and after a jump. Promotes Squidly ($10/month). 0 comments. | Competitor content; validates the "median of earlier runs" idea | Low value |

**Count:** 38 numbered entries (9 GitHub Community, 12 GitHub issues, 9 HN, 5 SO, 3 Reddit), plus 2 DEV articles and 5 removed Reddit posts as context.

---

## 2. Growth lessons for a tiny, no-budget project

### 2a. The three sources the owner asked for

**[HackerNoon: "The Ultimate Playbook for Getting More GitHub Stars"](https://hackernoon.com/the-ultimate-playbook-for-getting-more-github-stars)** (2023-08-14; a company project, ~1.5k stars in 12 weeks; the author calls his observations "non-scientific").

- *Usable:* a clear description, a visual README and a social card. Announce only once some stars exist. Problem-first content on DEV, Hashnode and daily.dev. PRs to relevant awesome lists. Free newsletter and directory submissions. Answer in communities within their self-promotion rules. Show HN with a first comment. Celebrate real milestones.
- *Spammy, or needs budget (avoid):* the first 100 stars came from asking friends, family and coworkers, which the author calls "decidedly artificial". DMing everyone who engaged with a post to ask for a star. Emailing stargazers of similar repos found through public emails. A star-to-enter giveaway. Paid ads, paid or ghostwritten bloggers, paid influencers.

**[GitHub Community #168576 "Increasing Star in Repo"](https://github.com/orgs/community/discussions/168576)** (2025-08-03, open, last activity 2026-12-12).

- The best-received reply says stars are a vanity metric. The goal is users, and the repo's Community Standards checklist is a good start.
- A 2026-11-16 reply: "write about the problem, not the repo", and post again with each release. It came from a co-founder of a distribution platform who disclosed it, which is itself an example of the disclosure norm.
- The thread also has generic, AI-looking checklists. The norm there is "build something useful", not tactics.

**[r/github: "What's the best strategy to get contributors and stars on a repository?"](https://www.reddit.com/r/github/comments/m71k10/whats_the_best_strategy_to_get_contributors_and/)** (2021-03-17, read via PullPush; old, so probably archived).

- A license, README, code of conduct and contributing guide help people who already visit; they don't bring visitors.
- "Promotion is NOT spam", but only post where it is relevant.
- **The best tactic from the thread:** find someone with the problem your project solves (Stack Overflow, Reddit, GitHub issues) and explain how to solve it. This is the basis of section 4.

### 2b. Recent growth stories (2024–2026)

| Story | What worked | What didn't | Relevance to RunDiff |
| --- | --- | --- | --- |
| [Tabularis: 0 → 1,000 stars in 10 weeks](https://dev.to/debba/from-0-to-1000-github-stars-in-10-weeks-what-actually-worked-59a6) (DEV, 2026-04-14; desktop DB client) | Shipping often (15 releases in week 1, 41 by week 11). A plugin system that let 14 contributors add value. | No per-channel attribution; a commenter asked what drove 270 → 1,000 and got no answer. | Frequent visible releases and an extension point (the Action) give reasons to post again. |
| [Usertour: 1.2k stars in ~3 months](https://dev.to/eason_4d12db696ed0477/how-i-promoted-my-open-source-project-and-got-1k-github-stars-17i9) (DEV, 2025-05-19) | Launch early with a clear README and live demo. r/selfhosted and r/webdev for steady traffic. HN for spikes on major updates. Changelog posts with GIFs and video. Building from issue requests. | Going silent after launch. Polished marketing posts did worse than honest progress notes. | RunDiff has a live demo; post changelog-style "what we learned from real runs" notes. |
| [Logdy: 0 → 500 stars in 3 months](https://logdy-dev.pages.dev/blog/post/from-0-to-500-stars-logdy-github-journey-in-3-months) (2024; Go log viewer) | HN launch (~170 stars in 2 days). Golang Weekly (~2,000 visitors, ~120 stars, after weeks of polite follow-up with the editor). Helpful HN comments only where relevant. SEO posts, slow but cumulative. | Reddit and Discord posts, awesome lists (many unmaintained), Medium and DEV reprints as a strategy. | The closest analogue: a developer utility with a browser UI. Niche newsletters beat broad posting. |
| [killpy: the road to 100 stars](https://dev.to/tlaloces/from-0-to-100-github-stars-with-a-python-cli-spoiler-its-not-as-easy-as-they-say-2c5d) (DEV, 2026; Python CLI) | ~35 stars in month 1. ~80 more after a refactor, better README and SEO, then a second round of posts. One outside PR mattered most. | An awesome-list PR left open about a year, then closed for "not enough stars". A Reddit thread turned hostile over "AI" accusations and was closed. | Expect slow, small numbers. Be ready to disclose AI use honestly. Don't argue in threads. |
| [CLI with zero audience: 10 days](https://dev.to/krit83/i-launched-an-open-source-cli-tool-with-zero-audience-heres-what-happened-in-10-days-1d6g) (DEV) | A problem-first LinkedIn post (~676 reached). DEV articles kept bringing search traffic. Prebuilt binaries. | Show HN: 2 points, 0 comments. The r/python post was caught by the spam filter until a mod approved it. | Matches RunDiff's comparables (1–3 HN points). Search-indexed articles outlast launch posts. |
| [arXiv 2511.04453: HN launch-day effect on stars](https://arxiv.org/html/2511.04453v1) (2025; 138 AI-tool repos) | Mean +121 stars in 24 h, +289 in a week (median far lower). HN points and posting hour (12–17 UTC best) predict growth. | The "Show HN" label gave **no** significant advantage. | One HN shot should be timed well and saved for a strong, concrete story. |

### 2c. Practices that fit RunDiff (tiny, no budget, rule-respecting)

1. **Answer real questions with problem-first help.** Name the tool only when it directly solves the asker's problem, and always say you made it. (Sources: r/github m71k10 replies; SO promotion policy; GitHub Community Code of Conduct.)
2. **Show, don't tell.** Use a real public run with numbers ("step X went from 2m32s to 6m10s"), not feature lists. The hand-made tables in rows 10–13 show this is the language people already use.
3. **Write about the problem, not the repo**, on DEV or a blog with the repo link at the end. Post again only when something new ships. (#168576; Usertour; krit83.)
4. **Use niche, editorial newsletters** over broad social posting, and follow up politely. (Logdy and Golang Weekly; console.dev and Changelog are already planned in [DISTRIBUTION.md](DISTRIBUTION.md).)
5. **Release often and visibly**, with a changelog and short GIFs. (Tabularis; Usertour.)
6. **Make one HN attempt count:** something people can try immediately, posted in the 12–17 UTC window, author present to answer. Expect little: comparable tools got 1–3 points. (arXiv; section 1c.)
7. **Track users, not stars:** Action adoptions, share-link opens, returning visitors. (#168576.)

### 2d. Practices to avoid (spammy or against the rules)

- Asking friends or coworkers to star or upvote: a voting ring on HN, "artificial" by the HackerNoon author's own words.
- DMing people who engaged with posts, or emailing stargazers of similar repos.
- Star-for-entry giveaways.
- **Fake surveys** ("how do you all debug X? …btw I built Y"). Called out as an ad in the r/github thread (row 36), and r/devops removes survey-style posts.
- Repeating the same post across many subreddits, or reposting where it was removed.
- Commenting in third-party issue trackers to promote RunDiff (RunDiff's own rule in [CASES.md](CASES.md)), including the rows 10–15 repositories.
- AI-written answers posted as is: banned on Stack Overflow and discouraged on GitHub Community, where AI "on behalf of" answers are already crowding threads.

---

## 3. Segments

| Segment | Problem | Message | Demo example | Where they are | Why they'd try | Why they'd return |
| --- | --- | --- | --- | --- | --- | --- |
| **OSS maintainers** (public repos) | CI on `main` or a release got slower, or a nightly hit its time limit, and they build timing tables by hand to see what changed (rows 10–14; the five known issues). | "Paste a run URL: see which job and step changed against the last five successful runs. Nothing to install, no token." | [CASES.md](CASES.md) case 1: projectbluefin nightly, median 59m57s vs a 5h cancelled run. | Their own issue trackers, GitHub Community, HN readers, language newsletters | Zero setup on public repos; the Markdown output pastes straight into the issue they are already writing | Every slow or red release; share links in PRs and issues; the Action in the job summary |
| **DevOps / platform engineers** | Pipelines drift slower; bills rise (2026 pricing); they need evidence for "which step, since when" (r/devops rows 37–38; HN 46291156, 49612772). | "A median-of-five baseline for any run, as a job summary. No vendor, no data leaves GitHub on private repos." | The Action's job summary; [CASES.md](CASES.md) case 4 (306 jobs, elapsed vs sum). | r/devops weekly threads, HN, CNCF/OTel circles, company Slack | Lighter than OTel or Datadog; the Action works on private repos with `GITHUB_TOKEN` ([../ACTION.md](../ACTION.md)) | Only if the Action stays installed; otherwise one-off |
| **Backend developers** | "My PR made CI slower?" Test suites and Docker builds creep up (SO rows 31, 35; community #164672). | "Before you optimize, see which step actually grew." | A two-run compare of a PR run vs the previous success on `main` ([CASES.md](CASES.md) case 6). | Stack Overflow, GitHub Community, DEV | Fast answer to a concrete question | Weak unless the Action is in their repo |
| **Frontend developers** | Slow `npm ci`, Playwright or Cypress steps; flaky E2E (community #164672; HN 46967724). | "Did `npm ci` or the E2E step get slower, and since when?" | The gh-runners #162 shape: `npm ci` growing across dated runs (row 11). | r/webdev Showoff Saturday, DEV, Next.js/Vite communities | Visual replay is approachable | Low; their pain is more often flakiness than duration |
| **Students / learners** | First CI pipelines; don't know where time goes. | "See your workflow as a timeline." | Replay of any public run. | r/learnprogramming, GitHub Education | Curiosity, free | Low; small workflows change little. Good for awareness, poor for retention. |
| **Teams on GitHub Actions** (product teams) | Bills and slow PR feedback; AI agents multiply runs (HN 49612772; r/devops row 38). | "Put the comparison in every run's summary." | Action summary + Markdown in a PR. | Same as DevOps, plus engineering managers | Cost conversation | The Action, if adopted, gives recurring exposure |

### Two priority segments

1. **OSS maintainers of public repositories.** Strongest evidence and best product fit:
   - Nine independent hand-built timing comparisons on public repos: the five known issues plus rows 10–13 (a 12½ → 30 min release step, a 3.5 → 8–13 min Windows job, a "last 5 green runs vs timeout" table, a 7-run release table).
   - The exact question in r/github row 36 ("comparing runs and spotting patterns is painful").
   - RunDiff's hard limits (public repos only, anonymous API, no logs) hurt least here.
   - They reach them through the threads they already write in. That makes answer-style help (section 4) and problem-first articles the right channels.
2. **DevOps / platform engineers, through the Action.** The largest, most vocal pain (HN 400–800-point threads; r/devops rows 37–38; community #187614 and #198986), plus a cost trigger (2026 pricing, agent-driven CI volume).
   - Their repos are often private, so the web app alone misses them.
   - The Action (private repos, `GITHUB_TOKEN`, nothing leaves GitHub) is the entry point. It also gives the "why return" loop the web app lacks.
   - Caveat: competitors (Datadog, Depot, Blacksmith, Pipetrics, Squidly, Kleore) target this group with content. RunDiff's angle is "no vendor, no data leaves GitHub, median-of-five in the job summary".

Not prioritized now: students (low retention) and frontend developers (their pain is mostly flakiness, which RunDiff only partly addresses).

---

## 4. Open questions we could genuinely answer

Nothing has been posted. These are outlines for the owner to write **in their own words**: SO forbids LLM-drafted answers, and GitHub Community discourages verbatim AI content. Mention RunDiff only where marked, always with "I made this" disclosure.

| # | Thread | Why it qualifies | What the answer should say | Mention RunDiff? |
| --- | --- | --- | --- | --- |
| Q1 | [community#215482](https://github.com/orgs/community/discussions/215482): matching matrix jobs across runs | Open (2026-12-13), a precise technical question from a peer tool author; the existing replies confirm that the API has no matrix coordinates | Share how RunDiff handles it: jobs and steps are matched by exact, unique name, and duplicate names are refused with an "Ambiguous job name … cannot be matched" warning instead of guessed (`src/core/compare.js`). So a name that omits an axis is safe only while it stays unique, and a renamed job shows up as added plus removed. Suggest attempt-aware matching: compare `run_attempt` jobs against earlier attempts' names and flag ambiguity instead of guessing. Offer a small counter-example. | Yes, as "how another comparer handles it", with disclosure. Directly relevant. **Update 2026-12-16: answered and fixed by the asker; do not post. See [P4-215482.md](../launch/community/P4-215482.md).** |
| Q2 | [community#187614](https://github.com/orgs/community/discussions/187614): best practices to speed up workflows | Open, active 2026-12-15; existing answers list fixes but say little on measuring first | 1) Measure before optimizing: per-step durations across several recent successful runs, not one run. 2) Use the median of the last N as the baseline. 3) Separate queue time from execution (`created_at` vs `run_started_at`). 4) Optimize the critical path only. 5) Then cache, cancel superseded runs, split jobs. | Optional, one line, disclosed, as one way to do step 1–2 on public repos or via the Action. |
| Q3 | [community#164672](https://github.com/orgs/community/discussions/164672): Node matrix getting slow | Open, active 2026-12-15 | Concrete: `setup-node` `cache:` restores `~/.npm`, not `node_modules`, so time the restore step. `fail-fast` and `concurrency` cancel wasted runs. Run the full matrix only on `main` or nightly. Compare legs to find the one that grew. | Only if the asker wants to compare legs over time; otherwise no. |
| Q4 | [community#198986](https://github.com/orgs/community/discussions/198986): CPU/memory per job | Open feedback, active 2026-12-14; a commenter wants per-step trends "over time" | Support the request (+1 with a concrete use case). As an interim step: compare per-step durations across runs to spot the step that changed, then sample resources only for that step. Name existing step-level telemetry actions. | Optional, disclosed, clearly framed as covering durations only, not CPU. |
| Q5 | [SO 79066332](https://stackoverflow.com/questions/79066332): .NET build Windows 1m45s vs Linux/macOS | Open, **0 answers**, activity 2026-08-28 | ~~Explain the usual Windows-runner overheads (filesystem and Defender scanning…)~~ **Corrected 2026-12-16: Defender is disabled on hosted Windows images; see [P5-answers.md](../launch/community/P5-answers.md).** Show how to read per-step times per matrix leg to see which step accounts for the minute. Suggest NuGet caching and `--no-restore` builds. Verify against GitHub docs before posting. | No. Not needed to answer. |
| Q6 | [SO 79747212](https://stackoverflow.com/questions/79747212): 19–20 min build to 5–6 min | Open, no accepted answer, activity 2026-11-14 | First find which step takes the time (job page step timings or the jobs API). Then Docker-specific fixes: BuildKit layer cache (`cache-from/to: type=gha`), order Dockerfile layers so `npm ci` is cached, multi-stage build, avoid reinstalling in the final stage. | At most one disclosed line; better without. |
| Q7 | [ValenceOSS/Valence#1076](https://github.com/ValenceOSS/Valence/issues/1076): test step 12½ → 30+ min | Open, active 2026-12-16, maintainers actively measuring | **Only if adding data they lack:** e.g. which package's tests grew between the September release run and the cited run, as a table. No link drop. Per [CASES.md](CASES.md), do not promote RunDiff in third-party trackers; if a link is included at all, disclose authorship and keep the data in the comment itself. | Default **no**. Ask the owner first. |

**Not recommended despite the fit:** the [r/github "How do you debug slow GitHub Actions pipelines?"](https://www.reddit.com/r/github/comments/1swjdeg/how_do_you_debug_slow_github_actions_pipelines/) thread (probably archived, and its tool mention was already called out as an ad), HN threads (closed to comments), [github/gh-aw#75701](https://github.com/github/gh-aw/issues/75701) (GitHub's own repo), and closed issues (rows 11, 16, 18, 19).

---

## Sources not reachable

- `reddit.com` and `old.reddit.com` (403 or redirect to login); Reddit content came from the PullPush archive instead. Comment counts and archive or lock state need checking signed in.
- `stackoverflow.com` pages through the fetch tool (blocked). Read through the Stack Exchange API and plain `curl` instead.
- The [Medium "first 100 GitHub stars" post](https://medium.com/@MirArshadTalpur/how-i-reached-my-first-100-github-stars-and-why-it-was-harder-than-fundraising-753608ee43ec) returned 403 and is not summarized.
- The DEV API rate-limited tag listing ("Retry later"), so DEV coverage is limited to two articles found by web search.
