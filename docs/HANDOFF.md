# Handoff

For the next person or agent who works on RunDiff. Read this, then [AGENTS.md](../AGENTS.md), [README.md](../README.md), [CONTRACT.md](CONTRACT.md), and the newest entries of [PROGRESS.md](PROGRESS.md). You should not need any earlier conversation.

Last updated 2026-12-20, for v1.1.0.

## What RunDiff is

A static web page that compares GitHub Actions runs of public repositories: one run with up to five earlier successes, one run with the previous success, or two runs. It shows wall-clock change, job and step changes, failures, and a replay of both runs on one clock. It also runs as a GitHub Action (preview) that writes the same comparison to a job summary.

Timing differences are observations. RunDiff never claims a cause.

- Repository: https://github.com/ikooq/rundiff
- Demo: https://ikooq.github.io/rundiff/
- Releases: https://github.com/ikooq/rundiff/releases

## Current state

| | |
| --- | --- |
| Version | 1.1.0 (`package.json`); tag `v1.1.0` is on the commit that records its public check |
| `main` | after v0.28.0: the v1.0 release candidate materials (PR 50), the public-run check repeated on current code (PR 51), and the extension 0.7.1 docs (PR 42, PR 52); Checks and Pages passed. No app release for these |
| Pages | publishes `dist/` from every push to `main` with `assets/`; v1.1.0 was checked on asset version `3c8c98056429`; its docs commit publishes `c4011e6dd8aa`, the same code with the release docs |
| Action | 1.0.0, tag `v1.0.0` (annotated, the owner's) on `0e4169d`; pinned by commit: `ikooq/rundiff@0e4169d718b3779e381fe2e2e1328872ffa3eeda`. Release tags never move; no moving `v1` alias. Published on the [GitHub Marketplace](https://github.com/marketplace/actions/rundiff-timing-summary) on 2026-12-18. Tag `v1.1.0` adds the runner label warning; the docs still pin `v1.0.0`, and the Marketplace listing of 1.1.0 is the owner's step |
| Tests | 436 with `npm test` (70 of them for the extension, 10 that run the web app, the Action, and the extension on the same fixtures), on Node 22 and 24 in CI |
| Open defects | none confirmed; see [AUDIT.md](AUDIT.md) for code risks and UX notes |

## Rules that are easy to break

From AGENTS.md and the project owner. They take priority over speed.

- **No dependencies, no backend, no framework.** Browser ES modules, HTML, CSS, and Node 22+ built-ins only. Ask the owner before adding any of these.
- **No tokens kept anywhere.** The web app is anonymous. The Action sends its token only to `https://api.github.com` and masks it.
- **Untrusted text is data.** Render it with `textContent`. Markdown goes through `safeText`, HTML reports through `escapeHtml`, SVG through `escapeXml`. Never run workflow content: workflow files are only read as data, by `src/core/workflow-yaml.js`.
- **Unknown is `null`, never zero.** A duration difference never establishes a cause.
- **Git:** work on a branch, open a pull request, and merge only after the owner says yes. No force push, no moving or deleting tags, no rewriting history. Check that `gh api user -q .login` prints the owner's account before any push.
- **Leave untracked files you did not create alone:** do not run, commit, or delete them.
- **Nothing public without the owner's explicit permission** for that site and that text: posts, comments, Marketplace listing, issues on other repositories. No tracking, analytics, or paid services.
- **Docs say what is verified, not what is planned.** "Released" only after the public check.

## Where things are

| Path | What |
| --- | --- |
| `src/core/` | Pure calculations: comparison, history, coverage, investigation summary, timeline. No DOM, no network. |
| `src/github/` | URL parsing, the REST client with pagination and limits, loaders for pair, previous, and history, and `workflow-file.js`, which reads workflow files from raw.githubusercontent.com. |
| `src/io/` | Markdown, HTML report, PNG and SVG image. |
| `src/ui/` | The page. `app.js` (about 800 lines) builds the form, the actions, and the pair result, and delegates to `history-view.js`, `jobs-view.js`, and `replay-view.js`; `sections.js` holds blocks both results use, `form-check.js` the URL checks. `dom.js`, `theme.js`, `player.js`, `zoom.js`, `share.js`, and others are helpers. |
| `src/main.js` | Wires the UI to loaders and exports. |
| `action/`, `action.yml` | The GitHub Action: `run.js` (logic, testable), `main.js` (entry). Imports `src/` directly; no build step. |
| `scripts/` | `serve.js` (local server with CSP), `build.js` and `version-assets.js` (Pages build with `?v=` hashes), `check.js` (syntax), `snapshot.js`, `smoke-live.js`, `measure-history.js`, `metrics.js`, and `validate-public.js` (both analyses on recent public runs through `gh`; it builds the views with the test DOM from `test/ui/fake-dom.js`). |
| `extension/`, `docs/extension/` | The browser extension (Manifest V3, Chrome, Edge, Firefox), which reuses `src/` and builds with `node extension/scripts/build.js`; its own [HANDOFF](extension/HANDOFF.md), privacy policy, and store drafts. Pages does not publish it. |
| `test/` | `core/`, `integration/`, `ui/`, `action/`, `extension/`. `npm test` runs `test/**/*.test.js`, so a helper such as `test/ui/fake-dom.js`, a small DOM for view tests, is not counted as a test. |
| `.github/workflows/` | `ci.yml` (check, tests on Node 22 and 24, and an `action` job on a real runner), `pages.yml` (publish), `rundiff.yml` (this repository's own use of the Action after each Checks run). |
| `docs/` | See the list below. |

Docs worth knowing: [V1-CHECKLIST.md](V1-CHECKLIST.md) (what v1.0 still needs, and from whom), [INSTALL.md](INSTALL.md) (the four products, for users), [PROGRESS.md](PROGRESS.md) (what was done and verified, newest first), [COMPATIBILITY.md](COMPATIBILITY.md) (what the web app, Action, and extension share, and their allowed differences), [ROADMAP.md](ROADMAP.md) (versions and v1.0 criteria), [AUDIT.md](AUDIT.md) (defects with status), [VALIDATION.md](VALIDATION.md) (evidence for each change), [BROWSER-CHECKLIST.md](BROWSER-CHECKLIST.md) (the 35 browser scenarios and the last result), [RELEASE.md](RELEASE.md) (release notes), [ACTION.md](ACTION.md) and [ACTION-RESEARCH.md](ACTION-RESEARCH.md), [CASES.md](CASES.md) (public runs used as examples), [PUBLIC-RUNS.md](PUBLIC-RUNS.md) (the check on 110 public runs), [LAUNCH.md](LAUNCH.md) and [METRICS.md](METRICS.md) (unposted drafts and traffic notes).

## Commands

```
npm run check     # syntax of every JavaScript file
npm test          # all tests
node scripts/rundiff.js --help   # the command line, docs/CLI.md
npm run build     # dist/ as Pages serves it
npm start         # http://127.0.0.1:4173 with a CSP header
npm run metrics   # repository counts through gh; see METRICS.md
npm run validate:public -- owner/repo ...   # both analyses on recent public runs through gh; see PUBLIC-RUNS.md
```

`node scripts/snapshot.js <run URL> <file.json>` saves a public run for import. Live scripts use the anonymous API quota (60 requests an hour for your IP address); check it with `curl -s https://api.github.com/rate_limit`. `validate:public` and `metrics` use `gh` instead, signed in as you, so keep the machine awake: a sleep makes every request in flight time out at once.

## How a change gets released

1. Branch from `main`, commit, push the branch, open a pull request. Wait for both Checks runs (push and pull request).
2. Ask the owner to merge. Then `gh pr merge <N> --merge --match-head-commit <sha>`, `git switch main`, `git pull --ff-only`.
3. Wait for **Checks** and **Publish demo** on the merge commit: `gh run list --branch main --commit <sha>`.
4. Check the public demo in a browser with [BROWSER-CHECKLIST.md](BROWSER-CHECKLIST.md): at least scenarios 1, 31, 32, and the ones the change touches. Reload until every asset has the new `?v=` value.
5. If the Action changed: move the pin in README, ACTION.md, and `.github/workflows/rundiff.yml` to a commit whose `action` CI job passed, and check the next `RunDiff` workflow run.
6. Commit the evidence on `main`: VALIDATION, RELEASE, PROGRESS, ROADMAP. Wait for its checks.
7. Tag that commit with an annotated tag, push the tag, then `gh release create vX.Y.Z --title "…" --notes-file <file> --verify-tag`.

## Things that surprised earlier work

- **Windows checkouts use CRLF.** Tests that read repository files normalize line endings; do the same in new ones.
- **The browser caches the old version** for a few minutes after Pages publishes.
- **The Pages build job needs `pages: read`.** On 2026-12-15 `actions/configure-pages` began failing with `Resource not accessible by integration` under `contents: read` alone, with nothing changed on our side (PR 27). A branch run of `pages.yml` builds but cannot deploy: the github-pages environment allows only `main`.
- **Job summaries are hidden from visitors who are not signed in to GitHub**, and the REST API does not return them. Check the Action through its log, its outputs, or a local run of `action/run.js`.
- **`workflow_run` workflows run only from the default branch**, so a changed `rundiff.yml` takes effect after merge.
- **GitHub Markdown links issue numbers and mentions.** `safeText` breaks `@name`, `#123`, `GH-123`, issue and pull request paths, and emoji codes with a zero-width space. Test new Markdown through GitHub's renderer (`gh api -X POST markdown`).
- **The anonymous quota runs out during browser checks.** A history cost 8–10 requests in the last check. Prefer the offline examples and snapshots.
- **The page's Content-Security-Policy is a `<meta>` element**, because Pages cannot send headers (since v0.20.2; AUDIT A9). It comes from `scripts/csp.js`, and tests keep `index.html`, the build, and the local server's header equal. It also blocks a test script's `fetch` of anything but `api.github.com` and `raw.githubusercontent.com`, including `blob:` download URLs; BROWSER-CHECKLIST.md says how to work around it.

## What comes next

In the owner's order of priority: correctness, data safety, reliability, usefulness, UX, performance, looks, reaching users, features.

1. Launch material: [LAUNCH.md](LAUNCH.md) holds drafts that were never posted. Posting anywhere needs the owner's permission for that site and text.
2. Rerun `npm run metrics` about a week after any public introduction and record the row in METRICS.md.
3. Toward v1.0 (ROADMAP): a real screen reader on every view (keyboard, focus, contrast, and 320 px were checked for v0.22.1; checklist scenario 36), and the Action in three real repositories before a Marketplace listing or a `v1` tag. The public-run criterion was met by v0.22.0 ([PUBLIC-RUNS.md](PUBLIC-RUNS.md)); repeat `npm run validate:public` on the code that gets the tag.
