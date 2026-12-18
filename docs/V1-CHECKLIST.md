# Release candidate checklist for v1.0

The criteria come from [ROADMAP.md](ROADMAP.md#v10-criteria) and the owner's brief of 2026-12-18. Each item says whether it is met now, with the evidence, and who can close it. Nothing is published, and no `v1` tag exists.

Checked on 2026-12-18 at `main` `23b0b79` (v0.28.0).

## Product criteria

| Criterion | Status | Evidence, or what is missing | Who |
| --- | --- | --- | --- |
| Every analysis shows a complete result or says what is missing | Met for the cases tested | Unknown times stay unknown in every product (parity test, [COMPATIBILITY.md](COMPATIBILITY.md)); budgets say *not enough data* or *not comparable* instead of guessing | Agent 1 |
| 100 public runs in 15 repositories without an unexplained error | **Met on current code** (2026-12-18, `72d6d50`) | [PUBLIC-RUNS.md](PUBLIC-RUNS.md): the same 110 runs in 22 repositories, both modes, with budgets; no unexplained result; 5 network gaps gave results when repeated. Repeat on the final `v1` commit | Agent 1 |
| Keyboard and screen reader on all views; no overflow from 320 px | **Met with Narrator** (2026-12-18) | Keyboard, focus, the accessibility tree, and 320 px were checked (VALIDATION.md, 2026-12-16 and later). The owner ran Windows Narrator on the public demo (v0.28.0) through the start screen, the offline history, a two-run replay, and an error, and reported no problem. NVDA, JAWS, and VoiceOver were not tried | Owner (done) |
| The Action has run in at least three real repositories | **Not met** | It runs only in this repository. It needs three other repositories whose owners agree, each with a link to a successful run | **Owner** finds the repositories; agent 1 records the evidence |
| Documentation matches released behaviour | Met for v0.28.0 | README, ACTION.md, CLI.md, INSTALL.md, and CONTRACT.md were updated with each release; the example workflows are tested against `action.yml` | Agent 1 |

## Action and Marketplace

| Item | Status | Notes |
| --- | --- | --- |
| `action.yml` at the root, `runs.using: node24` | Ready | `test/integration/action-examples.test.js` checks it |
| `name` unique | Probably | `RunDiff timing summary` matched nothing on 2026-12-16 ([docs/launch/marketplace/MARKETPLACE.md](launch/marketplace/MARKETPLACE.md)). Do not shorten it to `RunDiff`: a GitHub user `Rundiff` exists. Only the release form confirms the name |
| `description` under 125 characters | Ready | 111 characters, tested |
| `branding` | Ready | `clock`, `blue` |
| Inputs and outputs documented | Ready | [ACTION.md](ACTION.md); every input and output has a description in `action.yml` (tested) |
| Minimal, advanced, and Performance Guard workflows | Ready | [examples/](examples/): parsed, `actions: read` only, pinned to one full SHA, inputs checked against `action.yml` |
| A real job summary | Ready | [examples/job-summary.md](examples/job-summary.md), from the current code on a real run |
| Permissions and security notes | Ready | ACTION.md, [SECURITY.md](../SECURITY.md) |
| Private vulnerability reporting | **On** (turned on 2026-12-18 at the owner's request; the API reports `enabled: true`) | SECURITY.md points to it |
| Limits stated | Ready | ACTION.md: github.com only, `workflow_run` from the default branch, a `workflow_run` check cannot gate a pull request, no proxy support |
| Two-factor authentication on the publishing account | Unknown | **Owner** checks in GitHub settings |
| Marketplace Developer Agreement | Not accepted | **Owner**, on the first publish |
| Primary category | Not chosen | Suggested: Continuous integration; secondary: Monitoring |
| Version tags | Decision needed | Releases use immutable `vX.Y.Z` tags, and the docs pin full SHAs. A moving `v1` tag is common for actions, but moving a tag is against this project's rules. The **owner** decides whether to allow one major tag that moves, or to keep SHA and `vX.Y.Z` pins only |

## Before tagging v1.0.0

1. Owner: three repositories with consent, each with a successful RunDiff run. Record them in VALIDATION.md.
2. Repeat the public-run check on the candidate commit.
3. A real screen-reader pass on the start screen, a pair result, a history, the replay, and an error.
4. Owner: 2FA, the version-tag decision, and permission to publish. (Private vulnerability reporting is on.)
5. Release from a tag on the candidate commit, with the Marketplace box ticked only after the owner says so.
