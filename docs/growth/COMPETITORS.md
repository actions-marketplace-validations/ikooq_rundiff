# Competitors and neighbors

Desk research, measured on **2026-12-16**. This extends [../MARKET-RESEARCH.md](../MARKET-RESEARCH.md) (checked 2026-12-15); it does not repeat its vendor detail for GitHub metrics, Datadog, Depot, Blacksmith, Pipetrics or gha-timeline-graph, but adds star counts, growth histories, distribution evidence and positioning. Nothing was posted, starred, commented on or signed up for.

## Method

- Repository facts (stars, created, last push, license, archived) come from `gh api repos/OWNER/REPO` on 2026-12-16. A repository URL is the source for each of those numbers.
- **Star histories.** The stargazer list endpoint returned 404 for every repository tried, including `octocat/Hello-World`. GitHub restricted it to admins and collaborators in 2026 ([changelog 2026-06-30](https://github.blog/changelog/2026-06-30-upcoming-access-restrictions-to-public-api-endpoints-and-ui-views/)) and added a privacy-safe weekly count endpoint, `GET /repos/{owner}/{repo}/stargazers/history` ([changelog 2026-09-04](https://github.blog/changelog/2026-09-04-new-api-endpoint-provides-privacy-safe-star-history-data), [docs](https://docs.github.com/en/rest/activity/starring?apiVersion=2026-03-10)). All histories below use that endpoint, aggregated by month. **No user logins were requested or stored.** Two Wayback Machine snapshots were used as a cross-check: actions-timeline showed 140 stars on 2023-10-22 and 203 on 2024-05-24 ([CDX index](https://web.archive.org/cdx/search/cdx?url=github.com/Kesin11/actions-timeline)), matching the endpoint's cumulative 146 (end of Oct 2023) and 202 (end of May 2024).
- Hacker News evidence comes from the [Algolia HN API](https://hn.algolia.com/api), searched by repository URL and name.
- Reddit could not be read (see MARKET-RESEARCH). No Reddit claim is made here.
- Stars measure attention, not use. Everything below about launches is **correlation in time, not causation**.

## Comparison table

Stars on 2026-12-16. "n/a" = not an open-source repository. "Unknown" = the source did not say.

| Tool | Stars | Core function | Price | License | Sign-up | Install | Public run, no setup | History / trends | Visualization | Main limitation | Attention evidence |
| --- | ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **RunDiff** (reference) | 0 | Compare one run with up to 5 earlier successes, previous success, or two runs; replay | Free | MIT | No | No | **Yes** | 5 runs | Dot scale, replay, PNG/SVG/HTML | Public only, no trends, no causes | DEV post, no comments (MARKET-RESEARCH) |
| [GitHub Actions metrics](https://docs.github.com/en/actions/concepts/metrics) | n/a | Aggregate usage and performance per repo/org | Included in GitHub Cloud plans | n/a | GitHub account, repo member | No | No (members) | Up to 1 year | Dashboards | No run-to-run comparison, no API found | [GA changelog 2025-03-14](https://github.blog/changelog/2025-03-14-actions-performance-metrics-are-generally-available-and-enterprise-level-metrics-are-in-public-preview) |
| [Datadog CI Visibility](https://docs.datadoghq.com/continuous_integration/pipelines/github/) | n/a | Pipeline observability | [$8/committer/mo annual, $12 on demand](https://www.datadoghq.com/pricing/?product=ci-cd-monitoring#products) | Proprietary | Yes | GitHub App | No | Yes | Dashboards, flame graphs | Paid, data leaves GitHub | Vendor marketing |
| [CICube](https://cicube.io/) | n/a | GitHub Actions monitoring, AI assistant | $8/committer/mo annual, $12 on demand, 14-day trial | Proprietary | Yes | Read-only integration | No | Yes | Dashboards | Paid, Actions only | Listed in [ligurio/awesome-ci](https://github.com/ligurio/awesome-ci); [DEV posts](https://dev.to/cicube/the-must-have-github-actions-dashboard-cicube-3jga) |
| [BuildPulse](https://buildpulse.io/pricing) | n/a | Flaky tests, runners, CI analytics | Test Intelligence $99/$249/$499 per month; runners 3,000 free min | Proprietary | Yes | Test upload or runner swap | No | Yes | Trends | Test-centric | Listed in [sdras/awesome-actions](https://github.com/sdras/awesome-actions) |
| [Trunk](https://trunk.io/blog/analytics-for-github-actions) | n/a | CI Analytics (2023), now flaky tests and merge queue | $7/user/mo at CI Analytics launch (2023-01-19) | Proprietary | Yes | App | No | 30 days backfill at launch | Trends, anomaly alerts | CI Analytics not on current [docs home](https://docs.trunk.io/ci-analytics); status unclear | [TechCrunch 2023-01-19](https://techcrunch.com/2023/01/19/trunk-extends-its-developer-toolkit-with-ci-analytics); HN [Trunk Flaky Tests](https://news.ycombinator.com/item?id=42117789) 15 pts |
| Depot / Blacksmith / [WarpBuild](https://docs.warpbuild.com/ci/observability) | n/a | Analytics bundled with paid runners | Runner pricing | Proprietary | Yes | Runner swap | No | Yes | Step + CPU/memory | Only for jobs on their runners | Vendor blogs (MARKET-RESEARCH) |
| [Meercode](https://news.ycombinator.com/item?id=24786135) | n/a | Actions dashboard (SaaS) | Unknown | Proprietary | Yes | GitHub App | No | Yes | Dashboard | **Likely defunct**: meercode.io did not resolve (DNS) on 2026-12-16 | HN 2020-10-15: [7 pts](https://news.ycombinator.com/item?id=24786135), [5 pts](https://news.ycombinator.com/item?id=24790859) |
| Thundra / Catchpoint Foresight | n/a | CI and test observability | Was "Free" in awesome-ci | Proprietary | Yes | Action/app | No | Yes | Dashboards | Status unknown; Thundra acquired by Catchpoint 2023 ([BusinessWire](https://www.businesswire.com/news/home/20230418005333/en/Catchpoint-Invests-to-Advance-API-Cloud-Functions-and-Microservices-Monitoring)) | Show HN 2021-07-28: [4 pts](https://news.ycombinator.com/item?id=27981730), [3 pts](https://news.ycombinator.com/item?id=27981693) |
| [Develocity](https://gradle.com/pricing) | n/a | Gradle/Maven build scans | On request; free OSS program | Proprietary | Yes | Build plugin + [actions](https://github.com/gradle/develocity-actions) (11★) | No | Yes | Build scans | JVM builds only | OSS sponsorship ([page](https://gradle.com/oss-sponsored-by-develocity/)) |
| [BuildBuddy](https://github.com/buildbuddy-io/buildbuddy) | 816 | Bazel build event viewer, cache, RBE | Free OSS + paid | NOASSERTION per API | For cloud | Bazel config | No | Yes | Build timing | Bazel only, not an Actions tool | HN [2 pts](https://news.ycombinator.com/item?id=37461430) |
| [actions-timeline](https://github.com/Kesin11/actions-timeline) | 337 | Gantt of one run in the job summary | Free | MIT | No | Workflow step | No | 1 run | Mermaid Gantt | Must be added to the workflow; one run | [Marketplace v4.0.0](https://github.com/marketplace/actions/actions-timeline); [Zenn 2023-10-17](https://zenn.dev/cybozu_ept/articles/20231002_actions_timeline) |
| [grafana/github-datasource](https://github.com/grafana/github-datasource) | 311 | Grafana plugin incl. workflows, workflow runs, usage | Free; Grafana Cloud free tier | Apache-2.0 | Grafana | Plugin + token | No | Yes | Dashboards, alerts | Dashboard setup | [Grafana docs](https://grafana.com/docs/plugins/grafana-github-datasource/latest/) |
| [honeycombio/buildevents](https://github.com/honeycombio/buildevents) + [gha-buildevents](https://github.com/honeycombio/gha-buildevents) | 232 / 59 | CI traces to Honeycomb | Free tool; Honeycomb account | Apache-2.0 / MIT | Honeycomb | Action in **every** job + API key | No | Backend | Traces | Per-job instrumentation | Vendor-owned |
| [github-action-dashboard](https://github.com/chriskinsman/github-action-dashboard) | 228 | Self-hosted org status dashboard | Free | MIT | No | Self-host + GitHub App | No | Latest run per branch | Web dashboard | README: "No Longer Supported"; last push 2024-04-22 | [Show HN 2021-02-19](https://news.ycombinator.com/item?id=26196182), 2 pts |
| [Thoth (opentelemetry-github)](https://github.com/plengauer/Thoth) | 170 | OpenTelemetry instrumentation for shell and Actions | Free | Apache-2.0 | Backend | Action | No | Backend | Traces | Needs OTLP backend | Not found |
| [otel-export-trace-action](https://github.com/inception-health/otel-export-trace-action) | 128 | Export a workflow run as OTel trace | Free | MIT | Backend | Workflow | No | Backend | Traces | Last push 2024-04-29; superseded by otel-cicd-action | Not found |
| [gh-workflow-stats](https://github.com/fchimpan/gh-workflow-stats) | 115 | `gh` extension: success rate, duration stats | Free | MIT | GitHub CLI login | CLI | No (CLI + login) | Many runs: mean, median, stdev | Text, JSON | Terminal only | [DEV 2024-03-17](https://dev.to/fchimpan/get-success-rate-and-average-time-from-your-github-actions-workflow-runs-and-jobs-59b0); [Show HN 2024-05-26](https://news.ycombinator.com/item?id=40483791), 1 pt |
| [CIAnalyzer](https://github.com/Kesin11/CIAnalyzer) | 115 | Export CI data from many services for self-hosted dashboards | Free | MIT | No | Self-host + BigQuery etc. | No | Yes | Your BI tool | Heavy setup | Same author as actions-timeline |
| [otel-cicd-action](https://github.com/dash0hq/otel-cicd-action) | 94 | Export run as OTel traces/metrics (CICD semconv) | Free + backend | MIT | Backend | Workflow + OTLP secrets | No | Backend | Traces | Backend required | [Dash0 guide](https://dash0.com/guides/github-actions-observability-opentelemetry-tracing) (Dash0 now maintains it) |
| [github-actions-opentelemetry](https://github.com/paper2/github-actions-opentelemetry) | 85 | Metrics and traces to OTLP | Free | MIT | Backend | Workflow | No | Backend | Traces | Backend required | [Marketplace news blog](https://devops-actions.github.io/github-actions-marketplace-news/tags/paper2) |
| [workflow-timer](https://github.com/DeviesDevelopment/workflow-timer) | 9 | PR comment: duration vs. latest run on main | Free | MIT | No | Workflow | No | Latest main run | Text comment | One number | Not found |
| [workflow-telemetry-action](https://github.com/step-security/workflow-telemetry-action) | 0 (StepSecurity fork) | CPU, memory, I/O and step trace in job summary | Free | Apache-2.0 | No | Workflow | No | 1 run | Charts | Original catchpoint repo returns 404 | [HN 2022-06-07](https://news.ycombinator.com/item?id=31658820), 1 pt |
| [ghadiff](https://github.com/Aswincloud/ghadiff) | 0 | CLI: diff two runs, job/step timing and status | Free | MIT | Token | `pip install ghadiff` | No (token) | 2 runs | Text, JSON, MD, HTML | Two runs only | [PyPI](https://pypi.org/project/ghadiff/) 2.1.3; [pypistats](https://pypistats.org/packages/ghadiff): 27 downloads last month |
| [gha-timeline-graph](https://github.com/SebastianSiedler/gha-timeline-graph) | 0 | Paste run URL, get timeline and critical path | Free | MIT | No | No | **Yes** | 1 run | Timeline, DAG, SVG | One run, Cloudflare Worker | Not found |

**Correction to MARKET-RESEARCH:** ghadiff *is* on PyPI (versions 0.1.0 on 2025-12-11 through 2.1.3 on 2026-01-24, per the [PyPI JSON API](https://pypi.org/pypi/ghadiff/json)); its PyPI metadata points to `Aswintechie/ghadiff`, which redirects to `Aswincloud/ghadiff`.

## Per-tool notes

**GitHub's own metrics.** Free and native, so the strongest substitute for trend questions. Docs cover job run time, queue time and failure rate ([docs](https://docs.github.com/en/actions/concepts/metrics)); no REST endpoint for performance metrics was found in the changelog on 2026-12-16. KittyChiu/workflow-metrics was archived on 2026-02-28 pointing to it ([repo](https://github.com/KittyChiu/workflow-metrics)), a concrete case of a native feature displacing a small tool.

**Datadog, CICube, BuildPulse, Trunk, runner vendors.** All need sign-up and an app, upload or runner swap; all sell to private-repo teams. None documents a "paste a public run URL" mode. CICube's pricing mirrors Datadog's ($8/$12 per committer; [cicube.io](https://cicube.io/)). Trunk launched CI Analytics for GitHub Actions on 2023-01-19 at $7/user/month ([blog](https://trunk.io/blog/analytics-for-github-actions)); the current [docs page](https://docs.trunk.io/ci-analytics) talks only about flaky tests and merge queue, so CI Analytics' status is unclear. WarpBuild collects runner telemetry via OpenTelemetry and only for jobs longer than about one minute ([docs](https://docs.warpbuild.com/ci/observability)).

**Meercode and Foresight.** Two 2020–2021 SaaS entrants that launched on HN with single-digit points (links in the table). Meercode's domain no longer resolves; Foresight's site failed TLS on 2026-12-15 (MARKET-RESEARCH). A dev.to comment calling Meercode dead was seen only as a search snippet and is not relied on.

**actions-timeline** (Kesin11, created 2023-08-22, last push 2026-12-13). The best-known free tool in the niche. One line in a workflow writes a Mermaid Gantt chart to the job summary. Its author notes it stores no data, so it cannot give medians or percentiles ([Zenn article](https://zenn.dev/cybozu_ept/articles/20231002_actions_timeline)). It is published on the Marketplace ([listing](https://github.com/marketplace/actions/actions-timeline)) and used in large projects, e.g. an [Apache Superset PR](https://github.com/apache/superset/pull/42507). No HN submission found.

**gh-workflow-stats** (created 2023-12-11, last push 2026-11-14). Closest free tool for "is this normal": many runs, mean/median/stdev, most-failed jobs. Needs the GitHub CLI and login ([DEV post](https://dev.to/fchimpan/get-success-rate-and-average-time-from-your-github-actions-workflow-runs-and-jobs-59b0)).

**OpenTelemetry exporters** (otel-cicd-action, otel-export-trace-action, github-actions-opentelemetry, Thoth, gha-buildevents). Each turns runs into traces for a backend you already run. Good for teams with observability stacks; useless for a one-off look at someone else's public repo. otel-cicd-action began as a fork of otel-export-trace-action by Corentin Musard and is now maintained by Dash0 ([Dash0 guide](https://dash0.com/guides/github-actions-observability-opentelemetry-tracing)).

**ghadiff** (created 2025-12-11). The only verified tool with the same "compare runs" framing. After a year: 0 stars, 27 PyPI downloads in the last month (download counts include mirrors and bots). A weak but direct signal that a token-based two-run diff CLI does not attract attention on its own.

**Other compare-related finds.** [gawd](https://github.com/sgl-umons/gawd) (13★) diffs workflow *YAML files*, not runs. [GitHub's visualization graph](https://docs.github.com/en/actions/how-tos/monitor-workflows/use-the-visualization-graph) shows job dependencies for one run. [colcon-gha-visualize](https://pypi.org/project/colcon-gha-visualize/) draws Mermaid Gantt charts for colcon builds. None compares a run with a baseline.

## Growth case studies (100–1,000 stars)

Monthly new stars from the star-history endpoint (cumulative in brackets). Only months with notable change are listed.

| Repo | Created | Path to 100 stars | Months that stand out | Coinciding events (evidence) |
| --- | --- | --- | --- | --- |
| [actions-timeline](https://github.com/Kesin11/actions-timeline) (337) | 2023-08-22 | **~1.5 months** (146 by end Oct 2023) | Sep 2023: 36; **Oct 2023: 109**; Aug 2024: 20; **Oct 2024: 46**; then 1–7/month | v1.0.0 released 2023-09-28; 30 stars on 09-28/29. Author's Zenn article on the Cybozu productivity team's publication, dated 2023-10-17: 75 stars on 10-16 to 10-18. Oct 1–2, 2024 (34 stars): no event found. |
| [gh-workflow-stats](https://github.com/fchimpan/gh-workflow-stats) (115) | 2023-12-11 | ~21 months (100 by Sep 2025) | **Mar 2024: 48**; May 2024: 11; then 1–6/month | First release 2024-03-12; author's DEV post 2024-03-17; 38 stars on 03-19/20. Show HN 2024-05-26 (1 point): 4 stars in the following days. |
| [github-action-dashboard](https://github.com/chriskinsman/github-action-dashboard) (228) | 2021-02-12 | ~15 months (103 by May 2022) | Feb 2021: 4; steady 3–8/month; May 2022: 17 | Show HN 2021-02-19 (2 points): 4 stars that month. No event found for May 2022. Still gains 1–2/month after being declared unsupported. |
| [otel-export-trace-action](https://github.com/inception-health/otel-export-trace-action) (128) | 2021-12-28 | ~3 years (101 by Jan 2025) | No month above 9 | None found. Slow, steady discovery, probably search and Marketplace (unverified). |
| [Thoth](https://github.com/plengauer/Thoth) (170) | 2023-09-15 | ~19 months (102 by Apr 2025) | Aug 2024: 34; Apr 2025: 36 | None found. |

Smaller references: [paper2/github-actions-opentelemetry](https://github.com/paper2/github-actions-opentelemetry) got 32 of its 85 stars on 2025-02-24 to 02-28 (event not found); [otel-cicd-action](https://github.com/dash0hq/otel-cicd-action) got 13 on 2026-10-15 (event not found); [grafana/github-datasource](https://github.com/grafana/github-datasource) got 20 in Sep 2020, probably a vendor release (unverified).

**What the data shows (correlation only):**

1. The two fastest starts coincide with **an article written by the author in a developer community** (Zenn, DEV) in the days right after a first stable release. In both cases about 30–75 stars arrived within 72 hours of the post.
2. **Hacker News submissions in this niche got 1–7 points** (Show HNs for github-action-dashboard, gh-workflow-stats, Foresight and Pipetrics; plain submissions for Meercode and workflow-telemetry-action). For the open-source repos among them, no star spike followed.
3. After the spike, every project settles at **1–10 stars a month** for years, even unmaintained ones. Reaching 100 took 1.5 months with a strong article and 15–36 months without.
4. Several spikes (actions-timeline Oct 2024, Thoth, paper2) have **no public event we could find**; likely causes such as social posts, newsletters or conference talks could not be checked.
5. actions-timeline, the clear leader, was **an Action people add to their own workflow**, sold with "add one line", and listed on the Marketplace. That makes every adopting repository a place where others see it, which a standalone website lacks.

## Positioning options

**Option 1 — Zero-setup investigator for public runs.** "Paste a public run link; see which jobs and steps differ from the last five successes." Rivals: GitHub's run page, gha-timeline-graph (one run). Evidence for: no other verified tool builds a baseline from a URL without a token; every tool in the table except gha-timeline-graph needs sign-up, a token, a CLI or a workflow change. Evidence against: the closest same-framing tool (ghadiff) got no attention; outside contributors are a small audience.

**Option 2 — Timeline and replay visualizer.** Rivals: actions-timeline (337★, Marketplace, job summary), gha-timeline-graph, workflow-telemetry-action. Evidence against: actions-timeline already owns the phrase and the install base; Replay is a second-step feature (see [POSITIONING.md](POSITIONING.md)).

**Option 3 — Lightweight CI analytics / trends.** Rivals: GitHub metrics (free, native), gh-workflow-stats, Datadog, CICube, Grafana. Evidence against: RunDiff holds only five runs; GitHub gives a year of aggregates for free; small analytics tools get archived in favor of native features (KittyChiu).

**Recommended: Option 1**, with the preview Action as the distribution route. Reasons:

- It is the only position where RunDiff has no verified rival (table above).
- Option 2 and 3 put RunDiff against tools with 100–300 stars or a free native feature, where it loses on every measurable axis.
- The growth data says reach comes from author-written articles and from being installed in other people's workflows. The web app fits the article route (a link people can try instantly, which HN and Console.dev prefer, per MARKET-RESEARCH). The Action fits the install route: like actions-timeline, it writes to the job summary, but it adds the one thing actions-timeline says it cannot do, a baseline comparison.
- This matches the already chosen line in [POSITIONING.md](POSITIONING.md): "Paste a GitHub Actions run URL. See where the time went."

## Where RunDiff is weaker

- **Attention:** 0 stars against 94–337 for the free neighbors; no article with traction yet.
- **History:** at most five earlier successes. gh-workflow-stats, GitHub metrics and every SaaS cover months.
- **Private repositories:** not in the web app. That is where the paid tools' customers are.
- **No cause:** no logs, commits, runner image or dependency changes. Datadog, CICube, Trunk and Copilot now pitch AI failure explanations.
- **No resource data:** no CPU, memory or I/O (workflow-telemetry-action, WarpBuild, Depot show them).
- **No queue time** (actions-timeline shows wait-for-runner where available, per its README).
- **Anonymous API quota:** about 60 requests an hour per IP; large runs can use it up.
- **No org-wide view, no alerts, no GHES** (actions-timeline and the Grafana plugin support GHES).
- **Action is a preview** with no `v1` tag and no Marketplace listing ([../ACTION.md](../ACTION.md)), while the Marketplace is where actions-timeline lives. (The Action does work in private repositories; only the web app is public-only.)
- **Fragile niche:** a native GitHub "compare with previous run" feature would remove the main reason to visit.
- **Name collision** (below).

## Name collision

On 2026-12-16 a GitHub repository search for `rundiff in:name` returned 23 repositories ([search API](https://api.github.com/search/repositories?q=rundiff+in:name)). The relevant ones:

| Repo | Stars | Created | What it is |
| --- | ---: | --- | --- |
| [rundiff-hq/rundiff](https://github.com/rundiff-hq/rundiff) | 0 | 2026-09-03 (last push 2026-09-30, no license) | "Pre-merge behavioral diffing for pull requests": compare baseline and candidate runtime behavior (latency, SQL, jobs) and report to GitHub. Rails app. The organization profile names the domain **rundiff.com** (the site returned 404 on 2026-12-16). |
| [akira-toriyama/rundiff](https://github.com/akira-toriyama/rundiff) | 0 | 2026-07-03 (archived) | Go pipe wrapper that diffs a command's output against its previous run, for AI coding agents. |
| [techmoderndev/ci-rundiff](https://github.com/techmoderndev/ci-rundiff) | 0 | — | "Local-first evidence for CI runs that fail and then pass on rerun." |
| [NickBr4ine/RunDiff](https://github.com/NickBr4ine/RunDiff) | 0 | — | Compare two JSON test runs in the browser. |

A general web search for "rundiff" returned mostly the gem5 simulator's `util/rundiff` script ([gem5 source](https://gem5.googlesource.com/amd/gem5/+/master/util/rundiff)) and the R function `runDiff` ([rdocumentation](https://www.rdocumentation.org/packages/systemPipeR/versions/1.6.2/topics/runDiff)); ikooq/rundiff did not appear. The names `rundiff` on [PyPI](https://pypi.org/pypi/rundiff/json) and [npm](https://registry.npmjs.org/rundiff) returned 404 (unclaimed) on 2026-12-16.

Implications:

- **rundiff-hq is the real conflict.** Same name, same "compare runs, report on the PR" idea, and it holds the .com domain. If it launches, people searching "RunDiff GitHub" may land there. Trademark status was not checked; this is not legal advice.
- The bare name has no search value. Always pair it with the category: "RunDiff for GitHub Actions", "RunDiff – compare GitHub Actions runs", in the repo description, page title and post titles.
- Search traffic will come from phrases like "compare GitHub Actions runs" or "why is my GitHub Actions run slower", not from the name. That supports keeping those phrases in the README's first lines.
- If the owner ever considers a rename, now (0 stars, few links) is the cheapest time. This document does not recommend one, only notes the cost grows with every link.
