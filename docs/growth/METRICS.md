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
| 2026-12-19 | 3 | | | | | | | | | | | | | |
| 2026-12-23 | 7 | | | | | | | | | | | | | |
| 2026-12-30 | 14 | | | | | | | | | | | | | |
| 2027-01-15 | 30 | | | | | | | | | | | | | |

## Publications

| Date checked | Publication | Views (if shown) | Reactions | Comments | Referrer visits in GitHub traffic | Notes |
| --- | --- | ---: | ---: | ---: | ---: | --- |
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
