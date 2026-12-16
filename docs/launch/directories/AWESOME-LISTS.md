# Awesome lists for RunDiff

Date checked: 2026-12-16. Data from `gh api repos/OWNER/REPO`, `gh api repos/OWNER/REPO/commits?per_page=1`, CONTRIBUTING files via `gh api .../contents`, and `gh pr list -R OWNER/REPO --state merged --limit 5` (GET only). No PR was opened.

RunDiff state on 2026-12-16: created 2026-12-08 (8 days old), 0 stars, 1 contributor, MIT, latest release v0.23.0, action not on Marketplace and no `v1` tag ([repo](https://github.com/ikooq/rundiff)).

## Summary

| List | Stars | Last commit | Recent merges | Fit | Qualifies now? |
| --- | --- | --- | --- | --- | --- |
| [moimikey/awesome-devtools](https://github.com/moimikey/awesome-devtools) | 546 | 2026-07-27 | yes (2026-06/07) | Tools > Performance or Diffing | **Yes** (rate-limit caveat) |
| [SquadcastHub/awesome-sre-tools](https://github.com/SquadcastHub/awesome-sre-tools) | 1,536 | 2026-10-26 | yes (batch 2026-10-26) | Continuous Integration | **Yes** |
| [awelist/awesome-github-actions](https://github.com/awelist/awesome-github-actions) | 12 | 2026-12-07 | 1 (2026-08) | Tools & Utilities | **Yes, early-stage may be considered** |
| [ejboy/awesome-efficient-devtools](https://github.com/ejboy/awesome-efficient-devtools) | 87 | 2026-12-15 | yes (2026-10/12) | Build & Test Efficiency | **Borderline** (needs efficiency story) |
| [wmariuss/awesome-devops](https://github.com/wmariuss/awesome-devops) | 4,493 | 2026-11-27 | yes (2026-11) | Continuous Integration & Delivery | **No**: 100 stars + 6 months |
| [sdras/awesome-actions](https://github.com/sdras/awesome-actions) | 28,526 | 2024-09-01 | last 2024-09-01 | Monitoring | Formally yes; list dormant |
| [ligurio/awesome-ci](https://github.com/ligurio/awesome-ci) | 4,188 | 2026-10-06 | yes | CI *services* only | **No** (not a CI service) |
| [awesome-soft/awesome-devops](https://github.com/awesome-soft/awesome-devops) | 539 | 2025-06-05 | last 2025-06 | Monitor / CI | Formally yes; slow |
| [devtoolsd/awesome-devtools](https://github.com/devtoolsd/awesome-devtools) | 695 | 2025-10-12 | last 2025-10 | DevOps/Infra | Formally yes; 349 open PRs |
| [dastergon/awesome-sre](https://github.com/dastergon/awesome-sre) | 13,828 | 2022-10-08 | last 2022-10 | (resources, not tools) | **No** (dormant, wrong type) |
| [AntBranch/awesome-github](https://github.com/AntBranch/awesome-github) | 2,191 | 2026-12-03 | last external merge 2017 | - | **No** (owner-only updates) |
| [Kikobeats/awesome-github](https://github.com/Kikobeats/awesome-github) | 702 | 2020-03-09 | - | - | **No** (abandoned) |
| [sindresorhus/awesome](https://github.com/sindresorhus/awesome) | 553,391 | 2026-09-02 | - | lists only | **No** (lists only; PRs "temporarily disabled" per description) |

Not relevant (checked): [jonico/awesome-runners](https://github.com/jonico/awesome-runners) and [neysofu/awesome-github-actions-runners](https://github.com/neysofu/awesome-github-actions-runners) (runners only), [johnbillion/awesome-github-actions-security](https://github.com/johnbillion/awesome-github-actions-security) (security only), [agarrharr/awesome-cli-apps](https://github.com/agarrharr/awesome-cli-apps) (archived; CLI only), [Alliedium/awesome-github-actions](https://github.com/Alliedium/awesome-github-actions) (last push 2024-02).

## Details and draft entries

### moimikey/awesome-devtools
- Stars 546; last commit 2026-07-27 "Cleanup cruft"; merged PRs: #412 (2026-07-27), #379, #363, #361 (2026-06-23), #323 (2026-04-06); 115 open PRs. No license field.
- Requirements ([CONTRIBUTING.md](https://github.com/moimikey/awesome-devtools/blob/main/CONTRIBUTING.md)): tools must be **browser-based** (no downloads), a **direct link** to the tool, and **100% free - no signups, trials, paywalls, or usage limits**. No star/age minimum.
- Category: `### Performance` (only "Perflink" today) or `### Diffing`.
- Qualifies now: **yes**. Caveat: GitHub's anonymous API quota limits how many live comparisons a visitor can run per hour; a strict reader could call that a "usage limit". The built-in offline examples are unlimited.
- Draft (Diffing format is `[Name](link) - description.`):
  `- [RunDiff](https://ikooq.github.io/rundiff/) - Compare public GitHub Actions runs in the browser: job and step timing against earlier successes, first failure, and a shared-clock replay.`

### SquadcastHub/awesome-sre-tools
- Stars 1,536; CC-BY-4.0; last commit 2026-10-26 (merge #203); merged PRs #217-#221 all 2026-10-26 (batch merges, incl. "Add Sengi to Continuous Integration"); 99 open PRs (batches are infrequent).
- Requirements ([CONTRIBUTING.md](https://github.com/SquadcastHub/awesome-sre-tools/blob/master/CONTRIBUTING.md)): no duplicates; add at the **bottom** of the section; no dead URLs; plain commit/PR messages, "No marketing lingo". No star/age minimum.
- Category: `## Continuous Integration` (already holds GitHub Actions tools such as CI Health Audit).
- Qualifies now: **yes**.
- Draft:
  `- [RunDiff](https://github.com/ikooq/rundiff) - Browser tool and GitHub Action that compare a GitHub Actions run with earlier successful runs and show which jobs and steps changed.`

### awelist/awesome-github-actions
- Stars 12; last commit 2026-12-07; 1 merged PR (#28, 2026-08-13); 2 open PRs. Has a PR template.
- Requirements ([CONTRIBUTING.md](https://github.com/awelist/awesome-github-actions/blob/main/CONTRIBUTING.md)): one resource per PR, canonical URL; **disclose your relationship** (creator/maintainer); concise non-promotional description; use the official PR template; "Early-stage projects may be considered, but limited operating history or external validation can affect an inclusion decision"; "No single metric, including GitHub stars... determines acceptance"; creator affiliation or AI use is not disqualifying.
- Category: `## Tools & Utilities` (format uses an en dash: `[act](...) – ...`).
- Qualifies now: **yes, at maintainer discretion**. Low reach (12 stars).
- Draft:
  `- [RunDiff](https://github.com/ikooq/rundiff) – Compare a workflow run with earlier successful runs, in the browser or as a job summary.`

### ejboy/awesome-efficient-devtools
- Stars 87; last commit 2026-12-15; merged PRs #33 (2026-12-08), #30, #26, #25, #23 (2026-10/11); 1 open PR.
- Requirements ([CONTRIBUTING.md](https://github.com/ejboy/awesome-efficient-devtools/blob/main/CONTRIBUTING.md)): a "clear, meaningful efficiency story" (e.g. less infrastructure, less setup, less workflow friction); usable today, documented; trust and safety screening (no unexpected telemetry, careful credential handling); non-AI categories have **no minimum project age** and no star thresholds; disclose affiliation; alphabetical order.
- Category: `## Build & Test Efficiency` (actionlint is listed there).
- Qualifies now: **borderline** - the case is "no backend, no token, no install; investigating a slow run takes one pasted URL instead of clicking through job logs". The PR description must state that concretely.
- Draft (alphabetical, after "Oh My Android"):
  `- [RunDiff](https://github.com/ikooq/rundiff) - Compares a GitHub Actions run with earlier successes in the browser, with no backend or token, to show which jobs and steps slowed down.`

### wmariuss/awesome-devops
- Stars 4,493; CC0; last commit 2026-11-27; merged PRs #685, #684 (2026-11-27), #680, #678, #675 (2026-11-24); 39 open PRs. Automated maturity review on each PR.
- Requirements ([CONTRIBUTING.md](https://github.com/wmariuss/awesome-devops/blob/main/CONTRIBUTING.md)): open-source tool needs a public repo with OSS license, **at least 100 stars and 6 months of history**; activity in the last two years; fits an existing section; one tool per PR; format `- [Name](link) - One sentence. \`oss\``.
- Category: `## Continuous Integration & Delivery`.
- Qualifies now: **no**. Remaining conditions: >= 100 stars (now 0) **and** repo age >= 6 months (earliest **2027-06-08**).
- Draft for later:
  `- [RunDiff](https://github.com/ikooq/rundiff) - Compares GitHub Actions runs with earlier successful runs, in the browser or as a job summary. \`oss\``

### sdras/awesome-actions
- Stars 28,526; CC0; last commit 2024-09-01; last merged PRs all 2024-09-01 (#658, #652, #636, #632, #619); **421 open PRs**. The list looks dormant.
- Requirements ([contributing.md](https://github.com/sdras/awesome-actions/blob/main/contributing.md)): add at the end of the relevant category; short description (ideally one line); one PR per suggestion; Title Casing; format `[List Name](link)`; useful PR title (not "Update readme.md"); commit body must contain a link to the repository. No star/age/Marketplace minimum stated.
- Category: `### Monitoring` (Lighthouse/benchmark actions).
- Qualifies now: formally **yes**, but better after a Marketplace listing and a `v1` tag, and merge odds are low.
- Draft (that section mostly uses descriptive link text):
  `- [Compare a Workflow Run With Earlier Successes in the Job Summary](https://github.com/ikooq/rundiff)`

### ligurio/awesome-ci
- Stars 4,188; last commit 2026-10-06; merges in 2026 (#187, #172, #167, #153). The README has one list: "List of Continuous Integration services". [CONTRIBUTING.md](https://github.com/ligurio/awesome-ci/blob/master/CONTRIBUTING.md) is a generic code workflow (issue first, fork, PR).
- Qualifies: **no** - RunDiff is not a CI service.

### awesome-soft/awesome-devops
- Stars 539; MIT; last commit 2025-06-05; merges #22, #21 (2025-06-05), then 2023; 21 open PRs; no CONTRIBUTING file.
- Qualifies: formally yes (no stated rules), low chance and stale. Draft: `- [RunDiff](https://github.com/ikooq/rundiff) - Compare GitHub Actions runs with earlier successful runs.`

### devtoolsd/awesome-devtools
- Stars 695; Unlicense; last commit 2025-10-12; merges #20-#24 (2025-08/10); **349 open PRs**; no CONTRIBUTING file.
- Qualifies: formally yes, low chance. Category: DevOps/Infra (from merged PR #22 title).

### dastergon/awesome-sre, AntBranch/awesome-github, Kikobeats/awesome-github, sindresorhus/awesome
- dastergon: last commit 2022-10-08, 77 open PRs, and it lists SRE reading resources, not tools - no.
- AntBranch: owner pushes updates, but the last merged external PR is from 2017-10-08 (8 open PRs) - no.
- Kikobeats: last commit 2020-03-09 - no.
- sindresorhus/awesome: only accepts awesome *lists*; repo description says PRs are "temporarily disabled" - no.

## Order to submit (one PR each, author disclosed)
1. SquadcastHub/awesome-sre-tools (active, no thresholds, exact section).
2. moimikey/awesome-devtools (exact criteria match: browser-based, free, no signup).
3. ejboy/awesome-efficient-devtools (only with a concrete efficiency argument).
4. awelist/awesome-github-actions (low reach, quick).
5. After Marketplace + `v1`: sdras/awesome-actions.
6. After 2027-06-08 and 100 stars: wmariuss/awesome-devops.
