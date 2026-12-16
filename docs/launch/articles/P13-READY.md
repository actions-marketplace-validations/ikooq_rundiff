# P13: second and third articles

Prepared 2026-12-16. Both articles were checked against main (v0.25.0, 307 of 307 tests passing) and the GitHub API. Every link was checked and returns HTTP 200.

## What changed from the earlier plan

- **The "Four ways to misread timing" draft is withdrawn.** Three of its four examples (setup-python's 306 jobs, the actions/runner rerun, the failed vite run) and the history section are already in the published DEV article (P1). Publishing it would repeat P1.
- **Replaced by a new article with new data:** [same-job-name-different-work.md](same-job-name-different-work.md). Matrix jobs keep their name when their runner changes. The example is rust-analyzer: [commit c932800](https://github.com/rust-lang/rust-analyzer/commit/c932800df7743086e558dc9effd9bed48905e3d5) moved `dist` from macos-14 to macos-15. The article has a table of 5 runs before and 5 after; the x86_64 median went from 15 m 21 s to 17 m 55 s, and aarch64 stayed within its normal spread. It says plainly that the same commit also bumped the deployment target, so the cause is not established. The survey numbers (692 files, 52 repositories, 65 of 423 jobs) come from the project's [AUDIT.md](https://github.com/ikooq/rundiff/blob/main/docs/AUDIT.md) and are cited there.
- **Architecture article updated to v0.25.0:** [no-backend-ci-tool.md](no-backend-ci-tool.md). Changes: about 6,600 lines and 307 tests, a CSP with two origins (raw.githubusercontent.com added), and a new section on reading workflow files without a YAML dependency and without spending API quota.

## Order and sites

| # | Article | Site | When | Tags |
| --- | --- | --- | --- | --- |
| A2 | Same job name, different work | DEV, canonical | from 2026-12-21 (a week after P1) | `githubactions, ci, devops, performance` |
| A3 | No backend, no build step, no dependencies | DEV | about a week after A2 | `javascript, webdev, githubactions, opensource` |
| A3-ru | A Russian article for Habr, written for Habr readers rather than translated | Habr | later, after A3 | separate approval (the owner's account, Habr rules) |

Rules for both: choose the AI-assistance label in DEV's form and keep the disclosure line at the end. No requests for likes, stars or shares. Rust-analyzer appears as a public example, and the wording stays neutral: an observation, not someone else's mistake.

## How they are published (after approval)

This works the same way as P1. The owner is signed in to DEV in the built-in browser. The agent pastes the text from the file without the front matter, sets the title, tags and AI label, publishes, opens the page as a visitor and records the URL in EXPERIMENTS (E1b, E1c). On the day of publishing, the agent re-checks the links and the version.

Covers are optional; P1 went without one. Habr is not included in this approval.
