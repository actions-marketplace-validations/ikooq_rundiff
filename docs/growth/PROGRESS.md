# Growth progress

Newest first. "Published" only after it is live with the owner's permission.

## 2026-12-16 — day 0: audit, research, cases, first package

**Done (branch `growth/launch-kit`, not pushed):**

- Baseline: 0 stars, 0 forks, 5 unique repository visitors in 14 days, no external issues, PRs, mentions or Action users ([BASELINE.md](BASELINE.md), [METRICS.md](METRICS.md)).
- Earlier publications checked: DEV article of 2026-12-10 (5 reactions, 0 comments, no dev.to referrer); no HN item; Reddit not readable without login.
- Research: competitors ([COMPETITORS.md](COMPETITORS.md)), audience threads and segments ([AUDIENCE-RESEARCH.md](AUDIENCE-RESEARCH.md)), platform rules for Reddit, HN, directories, awesome lists and the Marketplace ([../launch/](../launch/)).
- Six cases on real public runs, measured with v0.23.0 code, with screenshots ([CASES.md](CASES.md)).
- Positioning and copy for all lengths ([POSITIONING.md](POSITIONING.md)); repository and SEO audit with proposals ([REPO-AND-SEO-AUDIT.md](REPO-AND-SEO-AUDIT.md)).
- Three article drafts, ten social posts, per-subreddit drafts, HN fact sheet, directory cards, awesome-list entries.
- Visuals: og/social cards (1200×630, 1280×640), case screenshots, replay demo MP4/GIF (synthetic, labeled).
- Distribution plan, experiments table, 30-day calendar, feedback process.

**Found:**

- The public demo returned "GitHub API rate limit reached" during this audit because research scripts on the same IP used the anonymous quota. A visitor on a shared IP can hit this on the first click. Proposal to the main developer below.
- "RunDiff" collides with two other GitHub repositories and a GitHub user named `Rundiff`, which also blocks a bare "RunDiff" Marketplace name.
- HN forbids generated or AI-edited text; DEV requires AI-assistance disclosure; r/opensource does not accept the project yet.

**Proposals sent to the main developer (not implemented here):**

1. `og:image`, Open Graph, Twitter card, canonical in `index.html`; image ready at [images/og-card-1200x630.png](images/og-card-1200x630.png).
2. Static `<h1>` + short description in `<main>` for crawlers and no-JS readers.
3. README first screen: GIF or screenshot directly under the headline; link to real cases.
4. Rate limit: when a live analysis hits the limit, offer the prefilled link's case as an offline snapshot where one exists, or make "Try the offline example" the primary button (it already exists).
5. Issue template "Investigation feedback" ([FEEDBACK.md](FEEDBACK.md)).

**Waiting on the owner:** approval of the publication package ([PACKAGE.md](PACKAGE.md)); repository description/topics; accounts (Product Hunt, DevHunt) and Marketplace prerequisites.
