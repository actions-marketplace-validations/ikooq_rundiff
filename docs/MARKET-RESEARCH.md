# RunDiff market research

Desk research, checked on **2026-12-15**. Every source below was opened on that date unless it is marked *search result only*. Star counts, prices and rules change; recheck before acting on them.

## Method and limits

- Read-only web research: public pages, GitHub's public REST API for repository metadata, and the Hacker News Algolia API. Nothing was posted, starred, submitted or signed up for.
- **Reddit and Stack Overflow could not be opened** by the research tool (both refused automated access on 2026-12-15). No Reddit or Stack Overflow thread is summarized here, including the Reddit link the owner suggested. This is a real gap: both are likely places for the questions in section 1.
- No user interviews were done. Statements about demand are inferences from public posts, not measurements.
- Vendor capabilities are described from the vendor's own pages; claims such as speedups or root-cause accuracy are the vendor's, not verified.
- RunDiff facts come from the local README (version 0.16.0) and `api.github.com/repos/ikooq/rundiff`: created 2026-12-08, 0 stars, 0 forks.

## 1. Real developer questions

Quotations are avoided; needs are paraphrased.

| Source and date | Need | What they got | Relevance and limits |
| --- | --- | --- | --- |
| [GitHub Community #211421](https://github.com/orgs/community/discussions/211421), opened 2026-10-27 | Scheduled runs created 4 to 7 hours late. The poster measured it by comparing the cron time with each run's creation time over 10 runs, later 48. | A community answer blamed the scheduler and suggested `gh run list` evidence and an external `workflow_dispatch` trigger. Several others reported the same through 2026-11-24. No GitHub staff reply was visible. | Shows people measure across many runs by hand. **Out of RunDiff's scope:** the delay happens before the run exists, and RunDiff measures from `run_started_at`. |
| [GitHub Community #196638](https://github.com/orgs/community/discussions/196638), opened 2026-05-22 | `git` checkouts stalling or crawling on self-hosted runners. One user timed about 30 builds to separate fast and slow paths. | Accepted answer (2026-06-03): GitHub moved traffic off a degraded network path on 2026-05-29. Recurrences were reported in September 2026. | A step that grows across runs is what RunDiff's history and replay show, but most reporters used self-hosted runners and possibly private repositories, which RunDiff does not support. |
| [GitHub Community #200704](https://github.com/orgs/community/discussions/200704), opened 2026-07-01 | Show how long each job waited in the queue after it starts; today only the execution time remains visible. | Automated acknowledgment only. | An unmet need RunDiff also does not meet: its snapshot contract has no queue time. Adding it would be a contract change. |
| [GitHub Community #142513](https://github.com/orgs/community/discussions/142513), 2024-10-24 to 2025-03 | Feedback on GitHub's Actions Performance Metrics: branch filters, median and percentiles, trend charts, an API. | Staff (2024-11): API and enterprise dashboard on the roadmap, no ETA; no GHES plans. | Users want branch-aware, median-based context. RunDiff gives that for one run, not as an org dashboard. Older thread; some asks may since be met. |
| [actions/runner-images #7320](https://github.com/actions/runner-images/issues/7320), 2023-03-21, closed 2025-03-10 | Windows runners far slower than Linux. The reporter compared step timings over 20 to 30 builds a day and built a reproduction repository. | Marked a duplicate, then closed as beyond the scope of runner images; no root cause given. A CUE maintainer later reported moving to a third-party runner provider. | Evidence came from manual step comparisons, RunDiff's core task. Old issue; it is about runner platforms, not a repository change. |
| [Visualizing GitHub workflow run length time](https://fzakaria.com/2024/03/03/visualizing-github-workflow-run-length-time), blog, 2024-03-03 | Verify that a fix shortened CI; the author notes GitHub had no built-in way to chart run times. | Self-built: `gh run list` for 100 runs, then pandas and plotnine. | Same "trust but verify" need. Blog, not a thread, and from 2024. RunDiff's five-run sample is smaller than this 100-run trend. |
| [citrend on DEV](https://dev.to/_06a3df6b50aec966668fb/github-actions-wont-tell-you-your-ci-is-getting-worse-i-built-a-zero-dep-cli-that-does-260o), 2026-07-03 | Actions shows runs one at a time, so gradual decline is invisible. | The author built a zero-dependency CLI; one visible comment. Its repository `jjdoor/citrend` has 0 stars. | Same need, plus evidence that a small tool for it gained no visible traction. |
| Hacker News: [The Pain That Is GitHub Actions](https://news.ycombinator.com/item?id=43419701) (2025-03-20, 704 points, 562 comments); [I hate GitHub Actions with passion](https://news.ycombinator.com/item?id=46614558) (2026-01-14, 490/341); [GitHub Actions is slowly killing engineering teams](https://news.ycombinator.com/item?id=46908491) (2026-02-06, 404/208) | Broad frustration. The 2026-02-06 [essay](https://www.iankduncan.com/engineering/2026-02-05-github-actions-killing-your-team/) describes clicking through check, workflow, job and step pages, a log viewer that struggles with long logs, and opaque cache misses that make it hard to see why one run was slower. | Comment threads were not read individually. | Strong evidence that the pain is widespread and discussed; weak evidence that people want a separate comparison tool. |
| Older examples: [Jekyll forum](https://talk.jekyllrb.com/t/github-pages-workflow-huge-time-increase/7124) (2022-03-18); [SonarSource forum](https://community.sonarsource.com/t/massive-slowdown-of-scans-using-github-actions/95690) (2023-07-13) | Build time swinging from about 1 to 27 minutes; a scan going from 30 minutes to the 6-hour limit. | "GitHub had issues; rerun", and "enable verbose logging". Both resolved themselves without a root cause. | The first question is often "is it me or the platform?". Old threads. |

**Recurring answers people get:** rerun, check the status page, enable debug logging, script `gh run list`, or buy faster runners (mostly vendor content). Nobody in these threads was pointed to a run-comparison tool.

**A current trigger:** GitHub moved `ubuntu-latest` from Ubuntu 24.04 to 26.04 between 2026-10-19 and 2026-11-19 and warned that this can break builds ([changelog, 2026-09-17](https://github.blog/changelog/2026-09-17-ubuntu-26-generally-available-and-latest-migration)). A third-party guide notes that during the rollout a failing step is easy to misread as flaky (*search result only*). RunDiff would show the timing or outcome change, but not the image change itself, because it does not read logs.

## 2. Competitors and alternatives

### Comparison table

Checked 2026-12-15. "Unknown" means the vendor page did not say.

| Tool | Time to first result | Install | Sign-up | Cost | History | Failure analysis | Visualization | Export | Privacy and data path |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **RunDiff** (reference) | Seconds; can exceed a minute for runs with over 100 jobs | None | None | Free, MIT | Up to 5 earlier first-attempt successes, same branch or default | First failed jobs and steps, link to log; no log reading | History dot scale, two-run replay | Markdown, standalone HTML, JSON snapshots | Browser to `api.github.com`, anonymous; public github.com only; about 60 requests/hour per IP |
| [GitHub run page + Actions metrics](https://docs.github.com/en/actions/concepts/metrics) | Immediate | None | GitHub account; repository-level performance data is for repository members ([changelog](https://github.blog/changelog/2025-03-14-actions-performance-metrics-are-generally-available-and-enterprise-level-metrics-are-in-public-preview)) | All GitHub Cloud plans | Up to 1 year of averages, failure rates, queue times; custom range up to 100 days | Copilot "Explain error" ([docs](https://docs.github.com/en/actions/how-tos/troubleshoot-workflows)); counts toward Copilot Free chat limits | Run graph; aggregate dashboards; no run-to-run comparison documented | Usage metrics as CSV; performance export not documented | Stays in GitHub |
| [Datadog CI Pipeline Visibility](https://docs.datadoghq.com/continuous_integration/pipelines/github/) | After app install; pipelines appear once enabled; backfill unknown | Private GitHub App, Actions read-only | Datadog account | [$8 per committer/month annual, $12 on demand](https://www.datadoghq.com/pricing/?product=ci-cd-monitoring#products) | Retention not stated | LLM-based log analysis; log correlation needs separately billed Log Management | Dashboards, queue time, critical-path filter | Unknown | Workflow data sent to Datadog |
| [BuildPulse](https://buildpulse.io/) | Unknown | Test-result upload or runner swap | Required | Test Intelligence $99 to $119/month, 14-day trial; runners 3,000 free minutes/month | Unknown | Flaky-test ranking; claims to attribute red builds to runner, flaky test or code | Pass rate, build duration, coverage trends | Unknown | Test data sent to BuildPulse |
| [Trunk](https://trunk.io/pricing) | Unknown | Test-result upload; merge queue | Unknown (site offers "Book a demo") | Free up to 5 committers; Dynamic CI enforced costs 30% of CI spend saved | Test status history | AI summaries of failures in Flaky Tests | Dashboards | Webhooks, Slack, Jira, Linear | Data sent to Trunk; job-duration analytics not described |
| [Depot analytics](https://depot.dev/docs/github-actions/observability/github-actions-metrics) | Unknown | Depot organization; runner requirement not stated | Required | Not stated | Duration trends, 50 slowest runs per job | Failure-rate ranking | Step breakdown with CPU and memory | Unknown | Data held by Depot; no side-by-side comparison described |
| [Blacksmith analytics](https://www.blacksmith.sh/blog/launch-github-actions-analytics) (2025-02-25) | After the "one-line" runner change | Runner swap | Required | 3,000 free runner minutes/month | Trends and percentile exemplars | Flaky jobs, timeout versus early failure | Dashboard | Unknown | Jobs run on Blacksmith |
| [Pipetrics](https://pipetrics.com/) | Unknown | Read-only Actions permissions | Required | Free with 14-day retention; Pro $10/repository/month | 14 to 360 days | Cost of failures; commit-linked regressions | Average and p95 trends; Grafana on Pro | Grafana | Data sent to Pipetrics |
| [CICube](https://cicube.io/) | Unknown | "Read-only" integration, method not stated | Required | 14-day trial; $8 per committer/month annual | Unknown | Root-cause suggestions, AI assistant | Dashboards, weekly e-mail | Reporting, format unknown | Data sent to CICube |
| [actions-timeline](https://github.com/Kesin11/actions-timeline) (337 stars, pushed 2026-12-13) | Next run after adding the step | Workflow step; some repositories need `actions: read` | None | Free, MIT | One run | Failures visible on the timeline | Mermaid Gantt in job summary, interactive HTML artifact | HTML artifact | Runs inside the workflow |
| [gh-workflow-stats](https://github.com/fchimpan/gh-workflow-stats) (115 stars, pushed 2026-11-14) | Minutes | `gh` CLI plus extension | GitHub CLI login presumably; README does not say | Free | Aggregates many runs: min, max, mean, median, deviation | Most-failed jobs and steps | Text tables | JSON | Local |
| [ghadiff](https://github.com/Aswincloud/ghadiff) (0 stars, pushed 2026-12-12) | Minutes | Python from source; PyPI "once published" | Personal access token recommended, `repo` and `workflow` scopes | Free, MIT | Two runs | Status changes per job and step | Text | Text, JSON, Markdown, HTML | Local, uses the token |
| [gha-timeline-graph](https://github.com/SebastianSiedler/gha-timeline-graph) (0 stars, created 2026-12-07) | Seconds: paste a run URL at [gha.sebastiansiedler.com](https://gha.sebastiansiedler.com/) | None, or an Action | None for public runs | Free, MIT | One run | Critical path highlighted | Timeline, DAG, compact SVG | SVG URL | Cloudflare Worker; timings encoded in the URL; says it keeps no logs or tokens |
| OpenTelemetry: [collector GitHub receiver](https://www.cncf.io/blog/2026/09/08/distributed-tracing-for-ci-pipelines-without-touching-a-single-workflow-file/), [otel-cicd-action](https://github.com/dash0hq/otel-cicd-action) (94 stars) | After collector and backend setup | Collector with an organization webhook, or an Action with OTLP secrets | Backend account or self-hosting | Free software plus backend cost | Backend-dependent | Via backend queries | Traces in Tempo, Jaeger, Datadog and others | OTLP | Your own backend; receiver described as alpha |
| [Grafana GitHub data source](https://grafana.com/docs/plugins/grafana-github-datasource/latest/) | After token and dashboard setup | Plugin, Grafana 11.6.7 or later, token | Grafana instance; Cloud free tier available | Free tier available | Bounded by the API (details unknown) | Failure-rate panels, alerting | Dashboards | Grafana | Your Grafana |

### Other findings

- [workflow-timer](https://github.com/deviesdevelopment/workflow-timer) (9 stars): an Action that comments on a pull request with the duration change against the latest run on `main`.
- [catchpoint/workflow-telemetry-action](https://github.com/catchpoint/workflow-telemetry-action) and its former `runforesight` address both returned **404**. StepSecurity publishes a [drop-in replacement](https://github.com/step-security/workflow-telemetry-action) (0 stars) with step traces and CPU, memory, network and disk charts. Thundra Foresight's status is **unknown**: runforesight.com failed a TLS handshake.
- [KittyChiu/workflow-metrics](https://github.com/KittyChiu/workflow-metrics) was archived on 2026-02-28; its owner points users to GitHub's own performance metrics. Native features can displace small tools.
- [github-actions-ui](https://github.com/GauJosh/github-actions-ui) (1 star, created 2026-10-19): a local viewer with a token-free demo mode; viewing your own repositories needs a fine-grained token. It is not a hosted service.
- Meziantou.GitHubActionsTracing (a .NET tool exporting traces, HTML and OpenTelemetry, [blog 2026-03-09](https://www.meziantou.net/visualize-github-actions-runs-with-meziantou-githubactionstracing.htm)): its standalone repository is archived; current status unclear.
- Microsoft's [GenAIScript "GitHub Action Investigator"](https://microsoft.github.io/genaiscript/samples/gai) sample uses an LLM over the log diff between a failed job and the same job in the last successful run, plus the commit diff. That is the "what changed" question answered with logs, which RunDiff deliberately does not read.
- [BuildBeacon](https://buildbeacon.io/) (Show HN 2026-01-08, 2 points) returned HTTP 530 on 2026-12-15.

### Top competitor facts

1. **GitHub's native Actions Performance Metrics are free on all Cloud plans** but aggregate (averages, failure rates, queue times), and repository-level data is for repository members. GitHub documents no run-to-run comparison.
2. **Paid observability (Datadog $8 to $12 per committer, CICube, Pipetrics, Depot, Blacksmith) requires sign-up and an app, runner or integration**, and most now pitch AI failure analysis. The closest free tools need a CLI and token (ghadiff, gh-workflow-stats) or a workflow change (actions-timeline, workflow-timer).
3. **"Paste a run URL, no install" already exists for single runs** (gha.sebastiansiedler.com, created 2026-12-07). No verified tool takes one public run URL and builds a same-branch baseline of earlier successes without a token.

## 3. Positioning

Hypothesis: *"Paste a GitHub Actions URL and investigate what changed without installing anything."*

**Distinctive?** Only in part.

- "Paste a URL, no install" is not unique: GitHub's run page and gha-timeline-graph offer it for single runs.
- "One public URL becomes a comparison against up to five earlier successes on the same branch, with replay and Markdown or HTML export, and no token or backend" was not found elsewhere in this research. That combination is RunDiff's defensible difference.
- "What changed" overpromises. RunDiff shows changes in timing, status and job presence. It does not show changes in commits, dependencies, runner images or logs, which is often what people mean (see the GenAIScript sample and the Ubuntu 26.04 migration). The README's current wording, *find out whether a run was unusual*, is more accurate.

**For whom?**

- Outside contributors and maintainers investigating a public repository where they are not members. Native performance metrics serve repository members (per GitHub's changelog; anonymous access was not tested).
- Someone writing an issue or pull request comment who needs a shareable, bounded summary.
- People who cannot install a GitHub App or change workflows in an organization they do not administer.

**Not for:** private repositories (likely where most paid CI pain is), organization-wide trend monitoring, cost control, flaky-test management, or log-level root cause.

**Supports it:**

- Native metrics are aggregate.
- People compare step timings by hand (runner-images #7320, #196638) or write scripts (fzakaria).
- Several small tools exist for the same need.
- A CNCF author calls avoiding per-workflow instrumentation the core value of their approach.
- Most vendor tools require sign-up, an app, or a runner switch.

**Weakens it:**

- Comparable small tools show no visible demand: citrend 0 stars, ghadiff 0, gha-timeline-graph 0, github-actions-ui 1. Show HN launches for [Pipetrics](https://news.ycombinator.com/item?id=45388771) got 5 points and BuildBeacon 2.
- Public-only scope, and a shared anonymous quota of about 60 requests an hour per IP.
- AI explanations (Copilot "Explain error", Datadog, Trunk, GenAIScript) target the "why" of failures, which RunDiff leaves to the user.
- A native GitHub feature could absorb the niche, as KittyChiu's archive note shows.
- RunDiff's own signal is nil so far: about 5 unique visitors in 14 days, and no comments on the [DEV post](https://dev.to/ikooq/is-this-github-actions-run-actually-unusual-a-practical-way-to-compare-ci-historych-4731) of 2026-12-10, which is labeled "Fully Autonomous".

**Verdict:** the positioning holds only as a narrow claim. A sharper version: *"Is this public Actions run unusual? Paste its link to compare it with up to five earlier successes on the same branch. No sign-up, token or install."* Demand is unvalidated until independent users report real investigations.

## 4. Distribution

### 4a. The three links the owner suggested

| Source | What still holds | Evidence or opinion | Cautions |
| --- | --- | --- | --- |
| [HackerNoon playbook](https://hackernoon.com/the-ultimate-playbook-for-getting-more-github-stars), Zevi Reinitz, 2023-08-14 | Clear README and social card, docs, awesome lists, GitHub topics, dev newsletters and directories, technical writing. | One project's own report (about 1.5k stars in 12 weeks); per-tactic claims are anecdote or opinion. | It recommends asking friends and family to star, coordinating early HN votes, giveaways, and outreach to stargazers. These conflict with HN rules and GitHub's [Acceptable Use Policies](https://docs.github.com/en/site-policy/acceptable-use-policies/github-acceptable-use-policies), which prohibit rank abuse and inauthentic interactions. |
| [GitHub Community #168576](https://github.com/orgs/community/discussions/168576), 2025-08-03 | Accepted answer is a generic checklist: solve a real need, write a good README, use topics, share on DEV or HN, respond to issues, offer a Pages demo, submit to awesome lists. A reply calls stars a vanity metric and points to the Community Standards checklist. | Opinion; no data. A late-2026 reply is from a disclosed daily.dev co-founder. | Many replies are star-exchange requests. Do not take part: this likely falls under the AUP's inauthentic activity. RunDiff already has a Pages demo, screenshots, CONTRIBUTING and templates. |
| [Reddit r/github thread](https://www.reddit.com/r/github/comments/m71k10/whats_the_best_strategy_to_get_contributors_and/) | **Not verified:** the page could not be opened on 2026-12-15. | — | Ask the owner to read it directly. |

None of the three gives controlled evidence. The advice with the best support (product usefulness, an easy demo, responsiveness) is already in place. What remains is to put a usable demo in front of the right people.

### 4b. Hacker News rules (checked 2026-12-15)

From [Show HN](https://news.ycombinator.com/showhn.html) and the [guidelines](https://news.ycombinator.com/newsguidelines.html), paraphrased:

- **What qualifies:** something people can try now. Titles start with "Show HN". Easy access without sign-ups or e-mail is preferred, and RunDiff meets this.
- **Off-topic:** blog posts, sign-up pages, newsletters, lists, landing pages, fundraisers.
- **New features:** routine upgrades and version announcements generally do not qualify. Post one Show HN, not one per release.
- **No generated one-offs:** do not post quickly generated one-offs.
- **No vote solicitation:** do not ask friends to vote or comment, do not solicit votes, comments or submissions, do not delete and repost, do not automate posting.
- **Promotion:** self-promotion only part of the time; titles without capitals, exclamation marks or praise.
- **AI-generated text:** the guidelines say: "Don't post generated text or AI-edited text." They also ask people to write post text themselves.

**Consequences for RunDiff:**

- The owner must write the HN title, text and every comment personally. The drafts in `docs/LAUNCH.md` were agent-written and cannot be pasted.
- The project was built by AI agents (see `AGENTS.md`). The owner should be ready to say so honestly and explain personal motivation and design choices, to avoid being read as a quickly generated one-off.

**Related rules elsewhere:**

- DEV requires disclosure of AI assistance ([guidelines](https://dev.to/guidelines-for-ai-assisted-articles-on-dev), *search result only*).
- free-for-dev closes AI-generated submissions.
- r/devops reportedly runs a weekly self-promotion thread and requires disclosure (*third-party mirror only, unverified*).

### 4c. Shortlist of lists and directories

| Place | Fit | Rules and minimums | Last activity | Similar tools listed | Verdict |
| --- | --- | --- | --- | --- | --- |
| [Console.dev](https://console.dev/selection-criteria) newsletter | Good | Pre-1.0 or beta releases only (RunDiff 0.16.0 qualifies); favors self-service tools that respect privacy; submit by e-mail; editorial choice, 2 to 3 tools a week | Active | Not checked | **Submit now** (the owner, personally) |
| [ejboy/awesome-efficient-devtools](https://github.com/ejboy/awesome-efficient-devtools) (87 stars) | Good: prefers open source, local-first, single-purpose | No stated star or age minimum; CONTRIBUTING not read | Pushed 2026-12-15 | actionlint; no CI timing tool | **Candidate now**; small audience; the maintainer lists their own tools |
| [wmariuss/awesome-devops](https://github.com/wmariuss/awesome-devops) (4,493 stars) | Good: CI/CD section | ≥100 stars and ≥6 months of history; one tool per PR; automated and AI review ([CONTRIBUTING](https://github.com/wmariuss/awesome-devops/blob/main/CONTRIBUTING.md)) | Pushed 2026-12-15 | No Actions timing tools | **Not eligible** before 2027-06-08 and 100 stars |
| [DevHunt](https://devhunt.org/) | Moderate: weekly dev-tool launch votes | Login needed; rules not stated | Active (87 launches this week) | Not checked | Optional |
| [ligurio/awesome-ci](https://github.com/ligurio/awesome-ci) (4,188 stars) | Weak: a table of CI services | Generic contributing rules | Pushed 2026-10-06 | CICube, Thundra Foresight | Later, if a tools section appears |
| [adriannovegil/awesome-observability](https://github.com/adriannovegil/awesome-observability) (756 stars) | Weak: no CI section | Rejects projects too new to evaluate | Pushed 2026-11-28 | None for CI timing | Not now |
| [sdras/awesome-actions](https://github.com/sdras/awesome-actions) (28.5k stars) | Poor: lists Actions, not web tools | No minimums | **Last push 2024-09-01**; 439 open issues and PRs | BuildPulse | Skip |
| [free-for-dev](https://github.com/ripienaar/free-for-dev) (145k stars) | None | Excludes purely client-side or browser tools; closes AI-generated submissions | Pushed 2026-12-14 | — | **Ineligible** |

Best places now: (1) one Show HN written by the owner, (2) a Console.dev submission, (3) awesome-efficient-devtools. Later: awesome-devops, once RunDiff is eligible. Expect modest results; similar Show HNs got 2 to 5 points.

## 5. GitHub topics

Rules: at most 20 topics, lowercase letters, digits and hyphens, at most 50 characters ([docs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/classifying-your-repository-with-topics)). Repository counts are from topic pages on 2026-12-15. The effect of topics on discovery is unmeasured; the advice to use them is opinion.

| Topic | Repositories | Recommendation |
| --- | ---: | --- |
| github-actions | 64,467 | **Keep.** The core subject; topic page has a description. |
| ci | 13,075 | **Keep.** Accurate. |
| developer-tools | 109,828 | **Keep.** Accurate but crowded. |
| ci-cd | 20,167 | **Add.** Common term in the field. |
| continuous-integration | 5,373 | **Add.** Precise, and has a topic description. |
| devops | 58,469 | **Add.** Field and community. |
| github-api | 9,984 | **Add.** RunDiff is built on the GitHub REST API. |
| javascript | not checked | **Add.** Language topics are explicitly suggested. |
| ci-performance | 6 | **Add.** Exact match; tiny but neighbors similar tools. |
| visualization | not checked | Optional: replay and dot scale, but data-visualization libraries dominate. |
| devtools | 11,065 | Optional: duplicates developer-tools. |
| workflow | 19,007 | **Remove.** Dominated by workflow engines (n8n, Airflow, Dify). |
| comparison | not checked | Weak. Vague; keep only if no better slot use. |
| performance | not checked | Skip. Usually means application performance. |
| github-pages | not checked | Skip. Describes hosting, not purpose. |
| open-source | not checked | Skip. Not descriptive. |
| build-analysis | 13 | Skip. Dominated by C++ build analyzers. |

## 6. Growth hypotheses and measurement without tracking scripts

Tools available without adding scripts:

- Repository traffic: views, unique visitors, referring sites, popular content. 14 days only, visible to anyone with push access ([docs](https://docs.github.com/en/repositories/viewing-activity-and-data-for-your-repository/viewing-traffic-to-a-repository)). The docs do not say it counts GitHub Pages visits; assume it does not.
- Stars, forks, issues and discussions.
- GitHub search for backlinks, such as `ikooq.github.io/rundiff` in public issues.
- Hacker News points and comments via the Algolia API.
- DEV's author dashboard.
- Manual entries in `docs/METRICS.md`.

1. **Audience: non-members of public repositories.** Developers investigating a public repository they do not administer will use RunDiff on a failed or slow check. *Test:* ask people in relevant public threads, by direct and disclosed outreach, as in the `docs/LAUNCH.md` feedback draft. *Measure:* count independent reports with a real run URL, and the share that come from non-members. *Pass:* at least 3 within 30 days (the bar `docs/METRICS.md` already sets).
2. **Shared summaries spread.** Copied Markdown summaries and share links will appear in other projects' issues and pull requests. *Measure:* weekly GitHub issue and code search for `ikooq.github.io/rundiff`, excluding the owner's own repositories. *Pass:* any organic occurrence within 60 days. Zero means export is not a growth loop.
3. **Owner-written Show HN versus autonomous posts.** A single Show HN written by the owner yields more qualified feedback than the "Fully Autonomous" DEV post. *Measure:* HN comments, the `news.ycombinator.com` referrer in traffic, and issues opened within 14 days, against the DEV post's comments and referrer counts over the same window. *Caveat:* only one launch, so results are anecdotal.
4. **Curated directories bring steady visitors.** A Console.dev feature or an awesome-list entry produces referrers that last beyond one 14-day window. *Measure:* referring sites in two consecutive 14-day snapshots after listing, recorded by date.
5. **Missing-scope hypothesis.** Real users will ask for private repositories, queue time, runner image or log context more than for better step diffs. *Measure:* tag every feature request and feedback answer by category, and give the counts after 30 days. *Decision:* if private repositories dominate, that implies tokens, which the project rules restrict. If queue time dominates, it needs a contract change proposed to the integration agent first.

Do not use star counts as the success measure, and do not infer adoption from one traffic snapshot.
