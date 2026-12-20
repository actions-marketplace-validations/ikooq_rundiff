# Launch measurements

What GitHub records about the repository, how to read it, and the questions it can and cannot answer. RunDiff has no analytics and adds none: nothing here counts people who used the demo.

## Collect

```
npm run metrics                      # ikooq/rundiff, as Markdown
node scripts/metrics.js owner/repo   # another repository
node scripts/metrics.js --json       # the same numbers as JSON
```

[scripts/metrics.js](../scripts/metrics.js) sends only GET requests, through the GitHub CLI and its sign-in; it never sees a token. Traffic needs push access to the repository; without it, those lines say "not available" rather than 0. It prints a table, the referring sites and most viewed pages, what it cannot measure, and a row for the table below. Copy the row by hand after checking it.

## What each number means

| Number | Source | Read it with care |
| --- | --- | --- |
| Stars, forks, watchers | Repository | Totals, not a measure of use. |
| Repository views and unique visitors | Traffic, last 14 days | Visits to the repository on github.com, including the owner's own. Not visits to the demo on GitHub Pages, which GitHub does not report. The data arrives a day or more late; the script prints the window it covers. |
| Clones and unique cloners | Traffic, last 14 days | Every `git clone` and fetch, which may include automated checkouts and mirrors. Not a count of people. |
| Referring sites and most viewed pages | Traffic, last 14 days | GitHub reports the top 10; the script prints every referrer and the five most viewed pages. A post that brought visitors shows up here as its site. |
| Issues and pull requests by others | Issues and pulls | Everyone except the repository owner and bots, all time. The first 1,000 of each are read. |
| Mentions elsewhere | Issue search | Issues and pull requests in other repositories that contain `ikooq/rundiff`. |
| Workflows of other owners | Code search | Repositories outside the `ikooq` account whose workflow files contain `ikooq/rundiff`, a lower bound of Action adoption: code search covers only the default branch of indexed public repositories. It does not count runs. The owner's own repositories (focal, hadzar, oqulens, rundiff-quickstart-check) are left out. |
| Pages links elsewhere | Code search | Other repositories whose files link `ikooq.github.io/rundiff`. |

## Action adoption

The number to watch while the Action is the main product. The same search runs inside `npm run metrics`; on its own:

```
gh api -X GET search/code -f q='"ikooq/rundiff" path:.github/workflows -user:ikooq' -f per_page=100 -q '.total_count, (.items[].repository.full_name)'
```

| Observed | Workflow files of other owners | Repositories | Notes |
| --- | ---: | --- | --- |
| 2026-12-19 | 0 | none | Without `-user:ikooq` the same search finds 5 files, all in `ikooq` repositories: rundiff (2), focal, hadzar, oqulens. The test repository rundiff-quickstart-check, created that day, was not yet indexed. |

A repository appears here only after GitHub indexes its default branch, which can take days. Zero means no indexed public workflow names the Action; it says nothing about private repositories.

Not measured at all: visits to the demo, analyses run in it, how often visitors hit the anonymous API limit, runs of the Action, and anything said outside GitHub issues and pull requests.

## Observations

| Observed | Traffic window | Views | Unique visitors | Clones | Unique cloners | Stars | Forks | Issues by others | Pull requests by others | Notes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 2026-12-09, before v0.6 | n/a | 7 | 1 | n/a | n/a | 0 | 0 | n/a | n/a | Read-only check; includes project-owner activity. |
| 2026-12-15, after v0.20.2 | 2026-11-30 – 2026-12-13 | 19 | 5 | 408 | 152 | 0 | 0 | 0 | 0 | First run of `scripts/metrics.js`. Referrer: github.com only (8 views, 1 unique). No mentions, workflows, or Pages links in other repositories. Clones far exceed visitors, so they are mostly automated. |
| 2026-12-19, after v1.0.0 | 2026-12-05 – 2026-12-18 | 569 | 25 | 2094 | 448 | 1 | 0 | 0 | 0 | Referrer: github.com only (41 views, 4 unique). Most views are of one Actions run page (188 views, 10 unique). Workflows of other owners: 0. Pages link: only `ikooq/ikooq`. |

Recheck about a week after a public introduction and again after 14 days, and compare the same windows. No scheduled monitoring is configured.

## Questions worth measuring

Each question names what could support it and what would not. With fewer than about 20 unique visitors in 14 days, a change in any count is noise: do not credit a release or a post with it.

| Question | What could support it | What would not |
| --- | --- | --- |
| Do the offline examples help people understand RunDiff quickly? | In feedback conversations, people describe what an example showed without being told. | Any count above: nothing records who opens an example. |
| Do real cases draw more interest than descriptions? | After a post that links [CASES.md](CASES.md) or a prefilled run, that site appears among referrers and CASES.md among the most viewed pages. | Views of the repository's front page alone. |
| Does the Action bring repeated use? | Workflows of other owners that name `ikooq/rundiff` ([Action adoption](#action-adoption)), kept over several checks; issues about the Action. The v1.0 criterion is three real repositories. | Clones, stars, or this repository's own workflow. |
| How often do visitors hit the anonymous API limit? | Issues or feedback that mention it. | No count exists by design. A history cost 8–10 of the 60 requests an hour in the checks of 2026-12-15, and busy workflows cost more: that says what can happen, not how often it does. |
| Which scenarios raise questions? | Topics of issues opened by others, and the questions asked in feedback conversations. | The absence of issues: with few visitors, silence says little. |

The first useful feedback target is three independent developers describing a real CI investigation, not a star count. [LAUNCH.md](LAUNCH.md) has the questions to ask. Record concrete reports in issues or notes only with the reporter's consent.
