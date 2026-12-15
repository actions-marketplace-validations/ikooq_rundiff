# GitHub Action research

Facts the action's design relies on, read from GitHub's documentation, changelog, and source on 2026-12-15. Quotes are short; the links hold the full text. Where a point is an inference and not a GitHub statement, it says so.

## Runtime and packaging

- **Node 24.** Action metadata accepts `node20` and `node24` ([metadata syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/metadata-syntax)). Node 24 became the default on 2026-06-16, and Node 20 was removed from GitHub-hosted runners on 2026-09-23 ([deprecation](https://github.blog/changelog/2025-09-19-deprecation-of-node-20-on-github-actions-runners/), [removal](https://github.blog/changelog/2026-09-23-node-20-is-no-longer-available-in-github-actions/)). Node 24 does not run on macOS 13.4 or earlier, and has no official ARM32 support. **Decision:** `using: node24`.
- **No build step.** The runner starts the `main` file with its own bundled Node.js and runs no package installation ([NodeScriptActionHandler](https://github.com/actions/runner/blob/main/src/Runner.Worker/Handlers/NodeScriptActionHandler.cs)). The docs say an action must include its dependencies ([create a JavaScript action](https://docs.github.com/en/actions/tutorials/create-actions/create-a-javascript-action)). RunDiff has none. GitHub's own template is an ES module package ([javascript-action](https://github.com/actions/javascript-action/blob/main/package.json)). **Decision:** `action/main.js` is an ES module, found through the repository's `"type": "module"`, and imports `src/` directly. Inference: because the file is passed to `node`, Node's usual module rules apply.

## Token and limits

- **`actions: read` is enough.** Listing workflow runs, reading a run or attempt, and listing its jobs need the repository permission "Actions: read" for installation tokens ([permissions for GitHub Apps](https://docs.github.com/en/rest/authentication/permissions-required-for-github-apps)). `GITHUB_TOKEN` is such an installation token ([GITHUB_TOKEN](https://docs.github.com/en/actions/concepts/security/github_token)). Setting any permission sets every unlisted one to none. **Decision:** the documented workflow sets only `actions: read`; no personal access token.
- **Rate limits.** `GITHUB_TOKEN` requests are limited to 1,000 per hour per repository, and 15,000 for Enterprise Cloud resources ([REST rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)). A filtered list of workflow runs returns at most 1,000 results ([workflow runs](https://docs.github.com/en/rest/actions/workflow-runs)). A `history` analysis of a small workflow takes about eight requests, so the limit matters only for very busy repositories.

## `workflow_run` and untrusted data

- **What runs.** A `workflow_run` workflow starts only if its file is on the default branch, and runs that branch's version ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)).
- **Its power.** It "is able to access secrets and write tokens, even if the previous workflow was not" (same page), and "running untrusted code on the `workflow_run` trigger may lead to security vulnerabilities". GitHub Security Lab treats artifacts from untrusted pull requests as untrusted and calls this pattern safe when pull request content is "treated as passive data" ([preventing pwn requests](https://securitylab.github.com/resources/github-actions-preventing-pwn-requests/)).
- **Decision.** The action checks out nothing, downloads no artifact, and runs nothing from the analyzed run. The documented workflow sets `permissions: actions: read`, so the token cannot write even though `workflow_run` could. No official statement calls a read-only REST design safe; this is an inference from the guidance above.
- **Untrusted text.** Branch names, run titles, and job and step names come from whoever pushed. GitHub says such values "should be treated as potentially untrusted input" ([script injections](https://docs.github.com/en/actions/concepts/security/script-injections)). **Decision:** they are escaped in the summary with the same `safeText` as the web app, never printed to the log, and never put into outputs; outputs are numbers and fixed words.

## Workflow commands and outputs

- **Commands in the log.** The runner trims a log line and treats it as a command when it starts with `::`; an older form also matches `##[` ([ActionCommand.cs](https://github.com/actions/runner/blob/main/src/Runner.Common/ActionCommand.cs)). Logging untrusted data caused injections before ([2020 changelog](https://github.blog/changelog/2020-10-01-github-actions-deprecating-set-env-and-add-path-commands/)). `@actions/core` encodes `%`, CR, and LF in command data ([command.ts](https://github.com/actions/toolkit/blob/main/packages/core/src/command.ts)); that keeps a message on one line but does not neutralize a whole line. **Decision:** the log gets only the token mask, one line of numbers, or one `::error` line whose text is RunDiff's own, encoded the same way, with `##[` broken.
- **Step outputs.** For values with line breaks, GitHub asks for a delimiter that cannot occur on a line of the value, or a file instead ([workflow commands](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands)). **Decision:** outputs are single-line numbers or `compared`/`alone`, written as `name=value`.

## Job summary

- GitHub Flavored Markdown, at most 1 MiB per step, and at most 20 step summaries shown per job; secrets are masked (same page). RunDiff's summary is at most 16,000 characters.
- Anyone who can read the repository can read its runs ([view run history](https://docs.github.com/en/actions/how-tos/monitor-workflows/view-workflow-run-history)). Observed on 2026-12-15: a signed-out browser showed this public repository's run page without job summaries, next to "Sign in to view logs", and the REST check-run output for the job was empty. So readers need a GitHub account to see the summary. Whether an `@mention` in a summary notifies anyone is not documented; RunDiff breaks mentions and issue references anyway.

## Versions and the Marketplace

- **Pin a SHA.** GitHub's security guidance is to "pin references to actions to a commit SHA", because tags can be moved or deleted ([secure use](https://docs.github.com/en/actions/reference/security/secure-use)). The older toolkit guidance suggests moving major tags such as `v1` ([action versioning](https://github.com/actions/toolkit/blob/main/docs/action-versioning.md)). **Decision:** no `v1` tag until the action has run in real repositories; the docs tell users to pin the commit SHA from the release notes.
- **Marketplace.** A listing needs a public repository with one `action.yml` at its root, a unique name that matches no existing action, user, organization, or category, two-factor authentication, and the Marketplace Developer Agreement ([publish in the Marketplace](https://docs.github.com/en/actions/how-tos/create-and-publish-actions/publish-in-github-marketplace)). The current page has no rule against workflow files in the repository; older versions did. Actions in subdirectories can be used as `owner/repo/path@ref` but are not listed. **Decision:** `action.yml` is at the root, so a later listing is possible; RunDiff is not listed now.

## Open questions

- Whether an action declaring `node20` now fails or runs on Node 24 is not stated; RunDiff declares `node24`, so it does not matter here.
- Workflow lockfiles were announced as an alternative to SHA pinning; this research did not read that announcement, so the docs do not mention them.
