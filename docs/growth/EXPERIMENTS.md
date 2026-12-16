# Growth experiments

Statuses: **prepared** · **awaiting approval** · **published** · **rejected** · **blocked** · **needs work** · **results unknown**.

Attribution rule: a star, issue or visit is credited to an experiment only when its site shows up in GitHub's referrers in the same window, or the person says where they came from. Overlapping experiments are reported together, not split by guesswork.

Baseline for all: [BASELINE.md](BASELINE.md) (0 stars, 5 unique visitors in 14 days, 2026-12-16).

| # | Name | Hypothesis | Audience | Channel | Planned date | Content | Status | Link | Views | Referrer visits | Stars Δ (window) | Comments | Feedback | Conclusion | Next decision |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- | --- | --- |
| E0 | DEV article #1 (history) | A practical article brings the first visitors | DEV readers, #githubactions | DEV | 2026-12-10 | [DEV article](https://dev.to/ikooq/is-this-github-actions-run-actually-unusual-a-practical-way-to-compare-ci-historych-4731) | published | ↑ | author dashboard | 0 (no dev.to referrer) | 0 | 0 | none | 5 reactions, no visible traffic to the repo | Learn: the article led with the feature, not a problem people search for |
| E1 | Article "where the time went" with real cases | A problem-first article with real public runs gets more referrer visits than E0 | Developers with a slow workflow | DEV (canonical) | 2026-12-16 06:02 UTC | [source](../launch/articles/why-your-workflow-got-slower.md); AI disclosure "Fully Autonomous" + line in text | published | [dev.to/ikooq/your-github-actions…](https://dev.to/ikooq/your-github-actions-run-got-slower-here-is-how-to-find-where-the-time-went-9jh) | | | | | | | Measure referrers on day 3 and 7 |
| E2 | Article "four ways to misread timing" | A how-to without product focus is shared more | DevOps, CI owners | Hashnode or DEV | +7 days after E1 | [draft](../launch/articles/reading-github-actions-timing.md) | prepared | | | | | | | | |
| E3 | Architecture article | JS/web audience is interested in no-backend design; may bring contributors | JS developers | DEV, Habr (ru) | day 10–14 | [draft](../launch/articles/no-backend-ci-tool.md) | prepared | | | | | | | | |
| E4 | Reddit — channel per [reddit drafts](../launch/reddit/) | One rule-compliant post in a fitting sub brings first external feedback | r/githubactions, r/devops megathreads | Reddit | r/githubactions approved 2026-12-16 | [DRAFTS.md §1](../launch/reddit/DRAFTS.md) | approved; owner posts by hand (reddit blocked for the agent) | | | | | | | | |
| E5 | Helpful answers in open threads | Problem-first answers where RunDiff is directly relevant bring qualified visitors | People asking about slow runs | GitHub Discussions, Stack Overflow | rolling | [answer outlines](AUDIENCE-RESEARCH.md) | awaiting approval | | | | | | | | |
| E6 | og:image + meta tags | Shared links with a preview image get more clicks (unmeasurable directly; check referrers) | Everyone clicking shared links | Site (main developer) | after PR 35 merges | [PR 35](https://github.com/ikooq/rundiff/pull/35) | prepared (implemented, awaiting merge) | | | | | | | | |
| E7 | README first screen with GIF | A visible 15-second demo raises the share of visitors who try the demo | Repository visitors | GitHub | only if the owner asks for a GIF | GIF (local `rundiff-growth-private/videos/rundiff-15s-history.gif`) | awaiting approval | | | | | | | | |
| E8 | Topics and description | Better topics put RunDiff on topic pages people browse | Topic browsers | GitHub | 2026-12-16 | [proposal](REPO-AND-SEO-AUDIT.md) | published (repo settings changed 2026-12-16) | | | | | | | | Check `/topics/github-actions` referrer |
| E9 | Directories (top free) | Listings give slow, steady referrers | Tool seekers | see [DISTRIBUTION.md](DISTRIBUTION.md) | days 8–14 | cards | prepared | | | | | | | | |
| E10 | Action beta with 2–3 repositories | Real use of the Action is the strongest adoption signal | OSS maintainers | Issues opened on request only | days 15–21 | [post 9](../launch/linkedin/POSTS.md) | blocked: main developer must confirm Action readiness | | | | | | | | |
