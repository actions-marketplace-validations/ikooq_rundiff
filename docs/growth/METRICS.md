# Growth metrics

One row per check. Collect with `npm run metrics` (GET only, through `gh`), then add DEV and post statistics by hand. Definitions and caveats: [docs/METRICS.md](../METRICS.md). Baseline: [BASELINE.md](BASELINE.md).

Rules for reading this table:

- Repository views are visits to github.com/ikooq/rundiff, including the owner. They are not demo visits; Pages traffic is not reported by GitHub.
- Clones are mostly automated. Do not report them as users.
- A star or visit is credited to a post only if the post's site appears among referrers in the same window, or a person says where they came from.
- Below ~20 unique visitors in 14 days, differences are noise.

## Repository

| Date | Day | Traffic window | Views | Unique visitors | Clones | Unique cloners | Stars | Forks | Watchers | Issues by others | PRs by others | Workflows elsewhere | Mentions elsewhere | Referrers (views/uniques) |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 2026-12-16 | 0 | 11-30 – 12-13 | 19 | 5 | 408 | 152 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | github.com 8/1 |
| 2026-12-18 | 2 | 12-04 – 12-17 | 453 | 21 | 1733 | 412 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | github.com 23/2 |
| 2026-12-19 | 3 | 12-04 – 12-17 (GitHub has not added 12-18 yet) | 453 | 21 | 1733 | 412 | 1 | 0 | 0 | 0 | 0 | 0 (4 workflows reference the Action, all in ikooq's own repositories) | 3 (owner's SO answer, OpenFPGA reply, community#215892) | github.com 23/2 |
| 2026-12-26 | 10 | | | | | | | | | | | | | |
| 2027-01-02 | 17 | | | | | | | | | | | | | |
| 2026-12-30 | 14 | | | | | | | | | | | | | |
| 2027-01-15 | 30 | | | | | | | | | | | | | |

**Re-checked 2026-12-16, evening (`npm run metrics`):** same numbers. GitHub traffic still ends on **2026-12-13**, so it contains nothing from the publications of 12-16. The first data that can show their effect will come around 12-18/12-19.

Note for 2026-12-18: 413 of the 453 views are on 12-16 and mostly on RunDiff's own Actions run pages (`/actions/runs/49722476415` 164/8), most likely the owner's and the agents' own checks, not new visitors. 12-17, the Product Hunt day: 3 views from 3 visitors. Clones are inflated by CI and agents. The first star is from a GitHub account the agent cannot attribute to any channel.

From 2026-12-20 measurements are weekly (see [PLAN-2W.md](PLAN-2W.md)). Lead metric: outside workflows using the Action, `gh api -X GET search/code -f q="ikooq/rundiff path:.github/workflows -user:ikooq"` (2026-12-20: 0).

## Submissions and external pull requests (status 2026-12-16)

| Item | Status | Result so far |
| --- | --- | --- |
| [A2 on DEV](https://dev.to/ikooq/same-job-name-different-work-a-github-actions-matrix-trap-2146) | published 2026-12-22 | check 2026-12-26 |
| [awesome-sre-tools#330](https://github.com/SquadcastHub/awesome-sre-tools/pull/330) | open, 0 comments | — |
| [awesome-devtools#570](https://github.com/moimikey/awesome-devtools/pull/570) | open, 0 comments | — |
| [DevHunt page](https://devhunt.org/tool/rundiff) | listed, free queue (DevHunt estimates 2031) | no visible stats |
| Changelog News | submitted (12-16), not in the feed yet | — |
| console.dev | email sent (12-16, 15:33) | no reply yet |
| [Product Hunt](https://www.producthunt.com/products/rundiff?launch=rundiff) | launched 2026-12-17 00:01 PT; maker comment pinned | 12-18: 1 upvote, 2 followers, 0 comments from others, not featured; no producthunt.com referrer in GitHub traffic (web app traffic is not measured) |
| [LibHunt](https://www.libhunt.com/r/rundiff) | listed (auto-synced); edits suggested 12-16 | moderation status not checked |
| [SO answer 80023732](https://stackoverflow.com/a/80023732) (P20, owner) | posted 2026-12-18, no RunDiff mention | score 0, not accepted (12-18); check 12-23 |
| [OpenFPGA #2917 reply](https://github.com/lnis-uofu/OpenFPGA/discussions/2917#discussioncomment-20516223) (P20, owner) | posted 2026-12-18, no RunDiff mention | no replies yet (12-18); check 12-23 |
| [community#215892](https://github.com/orgs/community/discussions/215892) (P21, owner) | posted 2026-12-18, Product Feedback / Actions | 1 upvote, only the automatic bot reply (12-19); check 12-23 |
| Post 2, partial reruns (P6) | published 12-19 on LinkedIn, X, Bluesky | check 12-23 |
| Extension post (P15) | LinkedIn, X, Bluesky published 12-16 | Bluesky 1 like each on both posts (12-18); LinkedIn and X need the owner's sign-in |
| [Feedback issue #40](https://github.com/ikooq/rundiff/issues/40) | pinned 12-16; ZIP install steps added 12-18 | 0 comments |
| LinkedIn / X / Bluesky post 1 | published 12-16 | post statistics need the owner's sign-in; not collected |

**Name collisions seen in GitHub search:** `rundiff-hq/rundiff` (0 stars, created 2026-09) and `aman-abeb/rundiff` (an unrelated experiment tracker). Searching "rundiff" alone is ambiguous; posts should always say "RunDiff for GitHub Actions" and link the repository.

## Publications

| Date checked | Publication | Views (if shown) | Reactions | Comments | Referrer visits in GitHub traffic | Notes |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| 2026-12-19 | DEV, 2026-12-16 (E1) | author dashboard | 0 | 0 | — | day 3 |
| 2026-12-19 | DEV, 2026-12-10 | author dashboard | 5 | 0 | — | unchanged |
| 2026-12-18 | DEV, 2026-12-16 (E1) | author dashboard | 0 | 0 | 0 | — |
| 2026-12-16 | [DEV, 2026-12-16 (E1)](https://dev.to/ikooq/your-github-actions-run-got-slower-here-is-how-to-find-where-the-time-went-9jh) | author dashboard | 0 | 0 | — | Published 06:02 UTC; check day 3 (12-19) and 7 (12-23) |
| 2026-12-16 | [DEV, 2026-12-10](https://dev.to/ikooq/is-this-github-actions-run-actually-unusual-a-practical-way-to-compare-ci-historych-4731) | owner's dashboard only | 5 | 0 | 0 (no dev.to referrer) | Views are visible only in the author's DEV dashboard |

## Commands

```powershell
npm run metrics
```

```powershell
gh api repos/ikooq/rundiff/traffic/popular/referrers
```

```powershell
gh search code "ikooq/rundiff" --filename "*.yml"
```
