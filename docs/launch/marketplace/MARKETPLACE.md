# GitHub Marketplace: publishing the RunDiff action

Date checked: 2026-12-16. Research only: `action.yml` and `docs/ACTION.md` were read, not edited; nothing was published.

## Official sources
- Publishing: https://docs.github.com/en/actions/how-tos/create-and-publish-actions/publish-in-github-marketplace
- Metadata syntax: https://docs.github.com/en/actions/reference/workflows-and-actions/metadata-syntax
- Releasing and maintaining: https://docs.github.com/en/actions/how-tos/create-and-publish-actions/release-and-maintain-actions

## Official requirements (hard)
From the publishing page (checked 2026-12-16), quoted:
1. "The action must be in a public repository."
2. "Each repository must contain a single action metadata file (`action.yml` or `action.yaml`) at the root."
3. "The `name` in the action's metadata file must be unique."
   - "The `name` cannot match an existing action name published on GitHub Marketplace."
   - "The `name` cannot match a user or organization on GitHub, unless the user or organization owner is publishing the action."
   - "The `name` cannot match an existing GitHub Marketplace category."
   - "GitHub reserves the names of GitHub features."
4. Two-factor authentication: "Publishing requires you to use two-factor authentication."
5. Accept the **GitHub Marketplace Developer Agreement**: the "Publish" checkbox stays disabled until the owning account accepts it.
6. The metadata must validate: fix errors until the release page shows "Everything looks good!".
7. Publish from a release: tick "Publish this Action to the GitHub Marketplace", choose a **primary category**, enter a tag (version) and a release title. A secondary category is optional.
- Review: "Actions are published to GitHub Marketplace immediately and aren't reviewed by GitHub" when they meet the requirements.
- Unpublish: clear the checkbox on each published release; deleting the repo deletes the listing.

From the metadata syntax page: `name` and `description` are **required**; `author` and `branding` are optional. Branding color must be one of `white`, `black`, `yellow`, `blue`, `green`, `orange`, `red`, `purple`, `gray-dark`; icon is a Feather v4.28.0 icon name. `runs.using: node24` is supported.

## Recommended, not required (nice-to-haves)
- Repository contains only the action: "the repository only includes the metadata file, code, and files necessary for the action" and "Creating a single repository for the action allows you to tag, release, and package the code in a single unit." (publishing page; wording is a recommendation, not in the requirement list).
- Semantic version tags ("We recommend creating releases using semantically versioned tags") and keeping major `v1` and minor `v1.1` tags current (release-and-maintain page).
- "Maintain a `README` with plenty of usage examples and guidance", a workflow status badge, and community health files (`CODE_OF_CONDUCT`, `CONTRIBUTING`, `SECURITY`) (release-and-maintain page).
- Description length: community reports say Marketplace flags descriptions of 125 characters or more ([matlab-actions/run-command PR #12](https://github.com/matlab-actions/run-command/pull/12); [Marketplace news blog](https://devops-actions.github.io/github-actions-marketplace-news/blog/2026/04/08/sweny-triage-sre-alert-investigation)). **Not in GitHub's docs**; treat <125 as a safe target.

## Name availability (checked 2026-12-16)
- Marketplace search "rundiff": **0 results** (https://github.com/marketplace?type=actions&query=rundiff).
- Marketplace search "compare runs": 6 results - CIFuse CI log triage, nf-diff, **Workflow Timer** ("compares it to historical runs"), Ember Test Audit comparison (x2), Duplicate Run Action. None named RunDiff. (https://github.com/marketplace?type=actions&query=compare+runs)
- Marketplace search "workflow duration": 4 results - Workflow Timer, GitHub Workflow Duration Calculator, GitHub Workflows Metrics, Workflow Duration Action. Closest competitor: **Workflow Timer**. (https://github.com/marketplace?type=actions&query=workflow+duration)
- **GitHub user `Rundiff` exists** (`gh api users/rundiff` -> login `Rundiff`, type User, created 2025-06-05). By the rule "The `name` cannot match a user or organization on GitHub", a bare `name: RunDiff` would likely be **rejected**. An org `rundiff-hq` also exists (repo `rundiff-hq/rundiff` in `gh api search/repositories?q=rundiff`), but no user/org is named exactly "RunDiff timing summary".
- Current name `RunDiff timing summary` matches no Marketplace result and no account; exact-match uniqueness can only be confirmed by the release form's validation.

## Current state vs requirements (from `action.yml`, `docs/ACTION.md`, gh API)

| Item | State | Status |
| --- | --- | --- |
| Public repo | `ikooq/rundiff` is public | OK |
| Single `action.yml` at root | yes (`action.yml`, `runs.using: node24`, `main: action/main.js`) | OK |
| `name` | `RunDiff timing summary` | OK as far as can be checked; do **not** shorten to `RunDiff` (user `Rundiff` exists) |
| `description` | 103 chars | OK (< 125) |
| `author` | `ikooq` | OK (optional) |
| `branding` | `icon: clock`, `color: blue` | OK (optional; both valid values) |
| Two-factor authentication | required to publish (item 4 above) | **Owner confirms** in Settings > Password and authentication before publishing |
| Developer Agreement | not accepted yet as far as known | **Owner action** on first publish |
| Release | releases exist (latest `v0.23.0`, 2026-12-16), none published to Marketplace | Needs a release with the publish checkbox |
| Primary category | not chosen | Suggest **Continuous integration**, secondary **Monitoring** |
| Repo contains only the action | no: also the web app (`index.html`, `src/`, `styles/`), tests, docs, and 3 workflows (`ci.yml`, `pages.yml`, `rundiff.yml`) | Nice-to-have only; not a listed requirement |
| `v1` major tag | none; docs/ACTION.md tells users to pin a SHA | Nice-to-have (recommended); also matters for awesome lists |
| README usage for the action | README is mostly about the web app; action section "Use it in GitHub Actions (preview)" is far down (line ~185); details in `docs/ACTION.md` | Gap: the Marketplace page shows the repo README, so action usage should be easy to find |
| Preview wording | ACTION.md and README say "It is not listed in the GitHub Marketplace, and there is no `v1` tag" | Must be updated when publishing |
| Security file | no `SECURITY.md` at root (root has AGENTS.md, CONTRIBUTING.md, LICENSE, README.md) | Nice-to-have |
| Limits to state on listing | github.com only (no GHES/GHE.com); needs `workflow_run`; `actions: read` | Already documented in ACTION.md |

## Draft listing text

**Name (action.yml `name`):** `RunDiff timing summary` (keep). Alternative if taken: `RunDiff workflow run comparison`.

**Description (<= 125 chars):**
- Current (103): "Compare a finished workflow run with earlier successful runs and write what changed to the job summary."
- Alternative (113): "Compare a finished workflow run with earlier successes and write which jobs and steps changed to the job summary."

**Categories:** primary Continuous integration; secondary Monitoring.

**Release title:** `v0.24.0 - RunDiff timing summary action` (any semver tag; plus a moving `v0` or `v1` tag if adopted).

**README section outline (for the Marketplace page)**
1. One-line what it does + screenshot of a real job summary.
2. Quick start: the `workflow_run` YAML with `permissions: actions: read`, pinned to `@v1` (and a SHA alternative).
3. What the summary shows: elapsed time vs median of up to five first-attempt successes, first failure, jobs that changed most, warnings.
4. Inputs table (`run-id`, `run-attempt`, `compare-with`, `token`).
5. Outputs table (`result`, `candidate-ms`, `baseline-ms`, `change-ms`) + example threshold step.
6. Permissions and security: only `actions: read`, never checks out or runs code from the analyzed run, token only sent to api.github.com, no PR comments.
7. Limits: github.com only, cannot analyze its own run, proxy caveat, summary size caps.
8. Link to the web app for the same comparison in the browser.
9. Versioning policy (`v1` moves, pin SHA for strictness) and license (MIT).

## Steps for the owner (not done here)
1. Confirm that the publishing account meets the two-factor authentication requirement.
2. Decide on a `v1` (or `v0`) major tag policy; update README/ACTION.md preview wording.
3. Move the action quick start near the top of README.
4. Draft a new release, tick "Publish this Action to the GitHub Marketplace", accept the Developer Agreement, check "Everything looks good!", choose categories, publish.
