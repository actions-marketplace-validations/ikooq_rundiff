# P9: two awesome-list pull requests

Re-checked on 2026-12-16 with `gh`. There is one PR per list, the author is disclosed, and the descriptions avoid marketing language.

## Opened on 2026-12-16

- https://github.com/SquadcastHub/awesome-sre-tools/pull/330
- https://github.com/moimikey/awesome-devtools/pull/570

## Honest odds

Both lists accept outside entries, but the maintainers merge rarely and in batches:

| List | Stars | Open PRs | Last merges | Rules |
| --- | ---: | ---: | --- | --- |
| [SquadcastHub/awesome-sre-tools](https://github.com/SquadcastHub/awesome-sre-tools) | 1,536 | 99 | five PRs on 2026-10-26, nothing since | [CONTRIBUTING](https://github.com/SquadcastHub/awesome-sre-tools/blob/master/CONTRIBUTING.md): no duplicates, add at the **bottom** of the section, no dead URLs, "No marketing lingo" |
| [moimikey/awesome-devtools](https://github.com/moimikey/awesome-devtools) | 546 | 115 | last external entry 2026-06-23 | [CONTRIBUTING](https://github.com/moimikey/awesome-devtools/blob/main/CONTRIBUTING.md): browser-based, direct link to the tool, "100% free — no signups, trials, paywalls, or usage limits" |

Expect weeks or months, or no answer at all. Each PR costs about 10 minutes and needs no follow-up. Do not ping or bump the maintainers.

**One rule to disclose in the moimikey PR.** RunDiff has no limits of its own, but live analysis uses GitHub's anonymous API quota (60 requests an hour per IP), and a strict reader could count that as a usage limit. The offline examples have no limit. The PR says this up front, so the maintainer decides knowing the facts.

## 1. SquadcastHub/awesome-sre-tools

**Section:** `## Continuous Integration`, as the last line after Sengi (README line 173 on 2026-12-16).

**Line:**

```markdown
- [RunDiff](https://github.com/ikooq/rundiff) - Browser tool and preview GitHub Action that compare a GitHub Actions run with its earlier successful runs and show which jobs and steps changed and which step failed first.
```

**Commit / PR title:** `Add RunDiff to Continuous Integration`

**PR body:**

> Adds RunDiff at the bottom of Continuous Integration.
>
> RunDiff compares a GitHub Actions run with up to five earlier successful runs of the same workflow and shows the jobs and steps that changed and the first failing step. It runs in the browser for public repositories, with no backend or sign-in; a preview GitHub Action writes the same comparison to the job summary. MIT licensed.
>
> I'm the author.

## 2. moimikey/awesome-devtools

**Section:** `### Diffing`. The list is alphabetical, so RunDiff goes last, after JSONDiffPatch (README line 61 on 2026-12-16). This is a direct link to the tool, as the rules ask.

**Line:**

```markdown
- [RunDiff](https://ikooq.github.io/rundiff/) - Compare a public GitHub Actions run with its earlier successful runs: which jobs and steps got slower, the first failure, and a replay of two runs on one clock.
```

**Commit / PR title:** `Add RunDiff to Diffing`

**PR body:**

> Adds RunDiff to Diffing (alphabetical, after JSONDiffPatch).
>
> - Browser-based: a static page, nothing to install.
> - Direct link to the tool.
> - Free: no sign-up, trial or paywall, MIT licensed. One thing to know: live analysis calls the GitHub API from your browser, so GitHub's anonymous limit (60 requests an hour per IP) applies; the built-in offline examples need no requests.
>
> I'm the author.

## How it is opened (after approval)

The agent opens both PRs from `ikooq` with `gh`:
1. Fork the list into `ikooq`. This creates two public forks in the owner's account; they can be deleted after the PRs are closed.
2. Add the one line on a branch `add-rundiff`.
3. Open the PR with the text above.

Nothing else changes in those repositories. No issues, no comments, no reminders. The result goes into [EXPERIMENTS.md](../../growth/EXPERIMENTS.md) (E9).
