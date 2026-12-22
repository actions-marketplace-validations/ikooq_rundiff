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

**Proposals sent to the main developer (not implemented here).** Answer of 2026-12-16: items 1, 2, 4 and 5 are in [PR 35](https://github.com/ikooq/rundiff/pull/35) (v0.24.1, CI green, awaiting the owner's merge): canonical, Open Graph and Twitter tags with the og card as `assets/og-card.png`; a `<noscript>` h1 and summary inside `main#app`; the investigation-feedback issue template; a clearer rate-limit message with the offline example as the primary action. Item 3 (README GIF) declined for now: the README already has a screenshot under the headline; a GIF would need the owner's request and a frame-by-frame review. The original list:

1. `og:image`, Open Graph, Twitter card, canonical in `index.html`; image ready at [images/og-card-1200x630.png](images/og-card-1200x630.png).
2. Static `<h1>` + short description in `<main>` for crawlers and no-JS readers.
3. README first screen: GIF or screenshot directly under the headline; link to real cases.
4. Rate limit: when a live analysis hits the limit, offer the prefilled link's case as an offline snapshot where one exists, or make "Try the offline example" the primary button (it already exists).
5. Issue template "Investigation feedback" ([FEEDBACK.md](FEEDBACK.md)).

**Waiting on the owner:** approval of the publication package ([PACKAGE.md](PACKAGE.md)); repository description/topics; accounts (Product Hunt, DevHunt) and Marketplace prerequisites.


## 2026-12-22: A2 published on DEV

- [Same job name, different work: a GitHub Actions matrix trap](https://dev.to/ikooq/same-job-name-different-work-a-github-actions-matrix-trap-2146), published 2026-12-22 08:56 UTC on the owner's approval for this one article. Tags githubactions, ci, devops, performance; DEV label "Fully Autonomous" and the disclosure line at the end.
- Before publishing: Action pin moved to v1.1.0 (`21a1c0a`, same as the release and README); the runner-label warning added with the Action's real output for rust-analyzer run 41367183126; the matrix check described as web-app only, as in the code; all 16 links and 20 durations re-checked.
- Checked as a visitor: page returns 200; one copy on the profile; the table, 3 code blocks and 21 links render.
- Social posts stay paused; A2 is not being promoted elsewhere.

## 2026-12-20: new two-week plan

- The owner approved [PLAN-2W.md](PLAN-2W.md) in the main session: until 2027-01-03, the goal is 5–10 real users and 3 outside repositories with the Action, not reach. Reason: social posts gave 68 impressions and no traced visit.
- The main link is now the Action install (Marketplace v1.0.0 since 2026-12-18). A2 got a "Try it in your repo" block with the pinned YAML; the matrix warning is described as a web app feature, since the Action does not do it.
- Social posts are paused. Measurements become weekly (12-26, 01-02). The outside-adopter query (`ikooq/rundiff path:.github/workflows -user:ikooq`) returns 0 today.
- Six new help threads researched for the owner ([HELP-THREADS-3.md](HELP-THREADS-3.md)): DBD-MariaDB#255, community#214575, libical#1562 (high fit); orchard#63, nosnoc_py#102, actions/cache#1808 (medium). RunDiff fits only orchard#63, optionally.

## 2026-12-19: day-3 measurement

- **GitHub:** 1 star, 0 forks, 0 watchers, 0 issues or PRs by others, 0 comments on #40. Traffic still ends on 12-17 (GitHub lags 1–2 days), so the Stack Overflow, OpenFPGA and Community posts of 12-18 are not visible in it yet. Only referrer: github.com 23/2.
- **Action adopters:** 0 outside. Code search finds 4 workflows that use RunDiff, all in ikooq's own repositories.
- **Product Hunt:** unchanged, 1 upvote, 2 followers, no outside comments.
- **DEV:** E1 (12-16) 0 reactions; 12-10 article 5. **Bluesky:** 1 like on each post.
- **Help posts (12-18):** SO answer score 0, not accepted, no comments; OpenFPGA reply no reactions or replies; community#215892 1 upvote, only the bot reply. Too early to judge; next check 12-23.
- **Awesome-list PRs #330 and #570:** open, no comments.
- **Post 2 (partial reruns, P6) published** on LinkedIn, [X](https://x.com/zlzllzzzllz/status/2134023829475512648) and [Bluesky](https://bsky.app/profile/ikooq.bsky.social/post/3n4xtoifr3c2t) after the owner signed in again; text as approved, example run re-checked (actions/runner 47853886128 attempt 2: cancelled, 8 jobs). LinkedIn profile shows 68 post impressions in total so far.
- **Read:** nothing published so far has brought a visible outside visitor. The next real test is A2 on DEV (12-21) and replies to the 12-18 posts.

## 2026-12-18: first help answer (P20)

- The owner wrote and posted an answer to [SO 80017951](https://stackoverflow.com/questions/80017951) (pnpm cache never restored in a pull-request-only workflow): [answer 80023732](https://stackoverflow.com/a/80023732), 2026-12-18 12:51 UTC. Written by the owner; the agent only checked the facts (cache scope, why pnpm restores only in PRs, saving from pushes to main). RunDiff is not mentioned, by design. Score 0, not accepted at posting.
- The owner also replied in [OpenFPGA discussion #2917](https://github.com/lnis-uofu/OpenFPGA/discussions/2917#discussioncomment-20516223) (ccache 0 hits, 2–3 h CI), 2026-12-18 12:56 UTC: agrees with the maintainer's cache and matrix plan, adds `evict-old-files: job` to keep a larger cache bounded, and suggests choosing PR variants from which ones caught unique failures. Facts checked against ccache-action's action.yml. No RunDiff mention.
- The owner opened [community#215892](https://github.com/orgs/community/discussions/215892) ("Could we compare a GitHub Actions run with its previous successful runs?"), Actions, Product Feedback, 2026-12-18 13:31 UTC. The only reply so far is the automatic "Your Product Feedback Has Been Submitted" bot comment that every Product Feedback post gets; 1 upvote (the author's own is not counted separately).
- Goal: help, and build a track record in the places where GitHub Actions users ask. It is not expected to bring traffic directly.

## 2026-12-18: Product Hunt result and the extension ZIP

- **Product Hunt (12-17):** 1 upvote, 2 followers, no comments besides the maker's, not featured. GitHub traffic shows 3 views from 3 visitors on 12-17 and no producthunt.com referrer. Verdict: a launch with no existing audience brings almost nothing; do not repeat it.
- **GitHub:** first star (1). No forks, no outside issues or PRs. Most of the 12-16 views were RunDiff's own Actions run pages, likely our own checks.
- **Bluesky:** 1 like on each post. DEV E1: 0 reactions. LinkedIn/X not checked (signed out).
- **Extension ZIPs:** the main developer published [extension-v0.7.0](https://github.com/ikooq/rundiff/releases/tag/extension-v0.7.0) with Chrome/Edge and Firefox ZIPs. Issue [#40](https://github.com/ikooq/rundiff/issues/40) now has the ZIP install steps; CAMPAIGN.md and A4 were updated (no build needed; the matrix check exists since 0.5 but is opt-in and off by default; run toggles on run lists and the Checks tab).
- **Next:** 12-19 measurement, A2 on DEV 12-21, a new extension post about the ZIP (needs approval), and the owner's own answers in help threads (P20/P21), which reach people already asking.

## 2026-12-17: Product Hunt maker comment

The owner approved the drafted maker comment as is. The launch edit form no longer offers a first-comment field after scheduling, so it was posted as the first comment on the launch page; Product Hunt shows it pinned with the Maker badge. It asks for feedback, not votes.

## 2026-12-16 (night): X, Bluesky and the Product Hunt schedule

- **P15 complete:** [X](https://x.com/zlzllzzzllz/status/2133265252930203925) with the panel screenshot and [Bluesky](https://bsky.app/profile/ikooq.bsky.social/post/3n4sladosik2o) (text only) published after the owner signed in again.
- **P17 scheduled:** the owner said "today"; Product Hunt schedules from the next day, so the launch is **2026-12-17 at 00:01 PT (13:01 Almaty)**. The date can still be changed in the draft. The first (maker) comment is empty and is the owner's to write; per the outline in [P17-READY.md](../launch/product-hunt/P17-READY.md) it asks for feedback, not votes. No video.
- **Launch day rules:** no upvote requests anywhere, no extra accounts, no coordinated voting; share the page only as "feedback welcome".

## 2026-12-16 (late): Package 2 approvals carried out

The owner approved P15–P19.

- **P19 published:** feedback issue [#40](https://github.com/ikooq/rundiff/issues/40) opened and pinned.
- **P18 under moderation:** LibHunt already listed the repository ([libhunt.com/r/rundiff](https://www.libhunt.com/r/rundiff)); suggested the name RunDiff, the web app as website and the README as docs.
- **P15:** LinkedIn post published with the real panel screenshot. X and Bluesky were signed out in the built-in browser; they wait for the owner to sign in. The X/Bluesky text now starts with "RunDiff extension preview:" to keep the rule that every post names RunDiff first (251/280 on X).
- **P16 approved:** A4 waits for A2 (12-21) and A3; the issue link is filled in.
- **P17 approved:** the launch date is still needed before the agent schedules the card.

## 2026-12-16 (evening): results check and the extension campaign

- **Results:** 0 stars, 0 forks, 0 issues or PRs from others. GitHub traffic ends 12-13: 19 views from 5 unique visitors, all before the 12-16 publications. DEV: the 12-10 article has 5 reactions, the 12-16 article 0. Both awesome-list PRs are open without comments. No replies from console.dev or Changelog. **It is too early to judge any channel**; the first comparable data is due 12-19.
- **Extension demo:** recorded on a real run (rust-analyzer 41367183126) in a temporary Chrome with the built extension. Outputs: a 15 s MP4, a vertical version, a GIF, a cover and screenshots. The recorder is [demo/record-extension.mjs](demo/record-extension.mjs).
- **Matrix example re-checked in the public web app:** the pair 41257001362 → 41367183126 warns "2 jobs different matrix values … os: macos-14 → macos-15". The extension does not show this warning; only the web app does.
- **Product Hunt:** the current launch guide does not state a waiting period for new accounts (the older help page did). Launches can be scheduled from tomorrow up to 30 days ahead. Nothing is submitted.
- **New channels:** [CHANNELS-2.md](CHANNELS-2.md); materials in [channels-2/MATERIALS.md](../launch/channels-2/MATERIALS.md).
- **Biggest barrier found:** the extension can only be installed by building from source. Proposal for the main developer: a release with the built folder as a ZIP.
