# Repository and SEO audit — 2026-12-16

Read as a developer who lands on the repository or the demo from a post. Changes to `index.html`, `README.md`, workflows and code belong to the main developer; items marked **proposal** go to them, not into this branch.

## The question that matters

*Why would a developer star or bookmark this?* Because next time a run is slow they want to find the tool again. The README must make the "paste a run URL → see the slow step" moment obvious within one screen, and the demo must work on the first click.

## Repository

| Item | Now | Finding | Action |
| --- | --- | --- | --- |
| Name | RunDiff | Short, but collides with `akira-toriyama/rundiff` and `rundiff-hq/rundiff` in search | Always write "RunDiff for GitHub Actions" in posts; no rename |
| Description | 159 chars, starts "Investigate GitHub Actions timing…" | Accurate; the main action (paste a URL) comes late | **Proposal:** `Paste a GitHub Actions run URL and see which jobs and steps got slower than earlier runs. Browser-only, no sign-in, MIT.` (owner's setting, not a file) |
| Topics | ci, comparison, developer-tools, github-actions, workflow | Missing the topics people browse: `ci-cd`, `devops`, `devtools`, `performance`, `visualization`, `continuous-integration`, `github-api` | **Proposal (owner setting):** add those 7; keep the 5 existing (total 12, limit 20). Skip `open-source`, `javascript`, `build-tools`, `ci-performance`, `github-actions-workflows` — low-traffic or not descriptive |
| Website | Pages demo | Good | — |
| Social preview | Custom image set | Good; check it shows a real result, not only a logo | Reviewed with the images below |
| README first screen | Headline, one paragraph, links, then a long paragraph about synthetic numbers, then an image | 30 KB; the first image is below a dense paragraph; no animated demo | **Proposal:** move the screenshot or a 10-second GIF right under the headline; shorten the synthetic-example paragraph to one line; add a "Real public cases" link to [CASES.md](CASES.md) |
| License | MIT | Good | — |
| CONTRIBUTING | Present | Good | — |
| CODE_OF_CONDUCT | Missing | Community profile 71% | **Proposal:** add Contributor Covenant 2.1 when the owner agrees on a contact address |
| Issue templates | Markdown templates | Fine; a "Share a run where RunDiff did not help" template would invite the feedback we need | **Proposal** |
| Good first issues | None | No entry point for contributors | Create 2–3 real, small issues (e.g. sitemap/meta tags, docs example) after the owner approves |
| Discussions | Off | Feedback has nowhere informal to go | **Proposal:** enable, with one pinned "Show a run that surprised you" thread |
| Releases | 30 in 9 days | Very frequent releases look busy but make the changelog hard to read | Fine; announce only notable ones |

## Live page (https://ikooq.github.io/rundiff/)

Checked with `curl` and a browser on 2026-12-16.

| Item | Now | Proposal |
| --- | --- | --- |
| `<title>` | `RunDiff \| GitHub Actions timing investigation` | `RunDiff — compare GitHub Actions runs and find slow jobs and steps` |
| Meta description | Present (166 chars) | Use the 152-char line from [POSITIONING.md](POSITIONING.md) |
| Canonical | **Missing** | `<link rel="canonical" href="https://ikooq.github.io/rundiff/">` |
| Open Graph | **Missing** (`og:title`, `og:description`, `og:url`, `og:type`) | Add |
| `og:image` | **Missing** — links shared on Slack, X, LinkedIn, Reddit show no picture | 1200×630 PNG served from the site, e.g. `/rundiff/og.png`, absolute URL in `og:image` and `twitter:image` |
| Twitter card | **Missing** | `twitter:card=summary_large_image` |
| Favicon | Inline SVG data URL | Works in browsers; add `/rundiff/favicon.svg` file and `apple-touch-icon` for bookmarks |
| HTML without JS | `<main id="app">` is empty; only nav, noscript and footer | Crawlers that do not run JS see no content. **Proposal:** a static `<h1>` and 2–3 sentences plus links to the offline examples inside `<main>` that the app replaces; or a separate static page (below) |
| `robots.txt` / `sitemap.xml` | 404 (`robots.txt` must live at the user site root, which this repo cannot serve) | A `sitemap.xml` under `/rundiff/` can still be submitted in Search Console by the owner if they want; low priority |
| Headings | None in static HTML | Covered by the static block |
| CSP | `<meta>` CSP, `img-src 'self' data:` | Adding an `og:image` file needs no CSP change (it is fetched by the social site, not the page) |
| Speed | 2 KB HTML, ES modules with `?v=` hashes | Fine |

### Search intent and useful pages (not mass-generated)

Search phrases from the brief, and what a person typing them wants:

| Intent | Example query | Page that would genuinely answer it |
| --- | --- | --- |
| Compare two runs | "compare github actions runs", "diff two workflow runs" | The app itself, with a static intro |
| Find the slow step | "github actions which step is slow", "workflow suddenly slow" | **Guide:** "Find which job or step made a GitHub Actions run slower" — the manual API method plus the tool; based on [the article draft](../launch/articles/why-your-workflow-got-slower.md) |
| Duration history | "github actions job duration history" | **Guide:** what GitHub's own Actions metrics show, what they don't, and the five-run history view |
| Parallel jobs | "github actions total time vs billable", "matrix elapsed time" | **Guide:** "Elapsed time is not the sum of jobs" with the 306-job case |
| Reruns | "github actions rerun failed jobs timing" | Short section in the guide above |

Three static HTML pages under `/rundiff/guides/` (or Markdown in `docs/` linked from the README) would cover these without spam. Each must contain real measurements and link to the runs. This is the main developer's or owner's call because Pages publishes `dist/`.

## Mobile

The live page at 375 px was checked by the main developer for v0.22.1 (320 px reflow). Images in [images/](images/) for posts are produced at 1280 px; social images are checked at phone width before use.
