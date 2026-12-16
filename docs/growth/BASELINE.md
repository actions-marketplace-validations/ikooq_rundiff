# Growth baseline — 2026-12-16

The starting point for every later comparison. Measured before any post from this growth plan. Recheck on **2026-12-19 (day 3), 2026-12-23 (day 7), 2026-12-30 (day 14), 2027-01-15 (day 30)** and add a row to [METRICS.md](METRICS.md).

## Product state

| | Value | Source |
| --- | --- | --- |
| Version | v0.23.0, released 2026-12-16 | [release](https://github.com/ikooq/rundiff/releases/tag/v0.23.0) |
| `main` | `405a2b9` | `git log` |
| Tests | 273 (`npm test`, Node 22 and 24) | [HANDOFF.md](../HANDOFF.md) |
| Public-run check | 110 public runs from 22 repositories, with both analyses | [PUBLIC-RUNS.md](../PUBLIC-RUNS.md) |
| Action | Preview, pinned by commit, not in the Marketplace, no `v1` tag | [ACTION.md](../ACTION.md) |
| Live demo | Works; three offline examples need no API request | checked in a browser 2026-12-16 |

## Repository counts (2026-12-16, `npm run metrics`)

| Metric | Value |
| --- | ---: |
| Stars | 0 |
| Forks | 0 |
| Watchers | 0 |
| Repository views, 2026-11-30 – 2026-12-13 | 19 |
| Unique visitors, same window | 5 |
| Clones / unique cloners, same window | 408 / 152 (mostly automated; see below) |
| Open issues | 0 |
| Issues and PRs by others, all time | 0 / 0 |
| Releases | 30 |
| Issues/PRs elsewhere naming `ikooq/rundiff` | 0 |
| Other repositories whose workflows use the Action | 0 |
| Other repositories linking the Pages site | 0 |

Daily views: 7 on 12-08, 4 on 12-09, 5 on 12-10, 1 on 12-11, 2 on 12-12, 0 on 12-13. The DEV article was published on 12-10; no `dev.to` referrer appears. Referrers: only `github.com` (8 views, 1 unique). Traffic includes the owner's own visits and arrives a day or more late.

**Clones are not people.** 408 clones from 152 cloners against 5 unique visitors means almost all clones are automated (CI checkouts of this repository, mirrors, indexers).

## Repository metadata

| | Value |
| --- | --- |
| Description | "Investigate GitHub Actions timing in your browser: compare a run with up to five earlier successes, replay two runs, and share findings. No backend or tokens." |
| Website | https://ikooq.github.io/rundiff/ |
| Topics | `ci`, `comparison`, `developer-tools`, `github-actions`, `workflow` |
| Social preview | Custom image set |
| License | MIT |
| Community profile | 71%: README, LICENSE, CONTRIBUTING present; no CODE_OF_CONDUCT, no PR template; issue templates exist as Markdown files |
| Discussions | Off |

## Earlier publications (checked 2026-12-16)

| Where | What | Date | Visible result | Source |
| --- | --- | --- | --- | --- |
| DEV | "Is this GitHub Actions run actually unusual? A practical way to compare CI history" | 2026-12-10 | 5 reactions, 0 comments | [article](https://dev.to/ikooq/is-this-github-actions-run-actually-unusual-a-practical-way-to-compare-ci-historych-4731), [DEV API](https://dev.to/api/articles?username=ikooq) |
| r/devops | Post or comment (owner's report) | before 12-16 | Not verified: Reddit blocks anonymous API reads | owner |
| r/sideprojects | Post removed by Reddit filters; modmail refused | before 12-16 | Do not repeat | owner |
| Hacker News | Show HN blocked by the Show HN limit; no HN item about RunDiff found | — | [HN search](https://hn.algolia.com/api/v1/search?query=rundiff) | HN Algolia |

No referrer from DEV or Reddit reached the repository in the traffic window, so those posts brought at most a handful of visits that GitHub did not attribute.

## What cannot be measured

- Visits to the Pages demo and analyses run in it: no analytics, by design. GitHub does not report Pages traffic.
- Runs of the Action in other repositories (only workflow files on default branches are searchable).
- Reddit post statistics without the owner's login.

## Findings that shape the plan

1. **The anonymous GitHub API limit is a growth risk.** During this audit the public demo returned "GitHub API rate limit reached" for a history analysis after background research used the same IP address. A visitor from a post who shares an office or VPN IP can hit the same wall on the first try. Offline examples always work; the first message of every post should point to them or to a prefilled link, and the main developer should consider a clearer fallback (tracked in [PROGRESS.md](PROGRESS.md)).
2. **Name collision.** `akira-toriyama/rundiff` (Go, command-output diff) and `rundiff-hq/rundiff` exist; web search for "rundiff" mixes them. Posts should always say "RunDiff for GitHub Actions" and link directly.
3. **Zero external signal so far.** Any change after the first post will be visible against this baseline; with fewer than ~20 unique visitors in 14 days, small changes are noise.
