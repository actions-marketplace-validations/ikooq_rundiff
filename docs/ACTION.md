# RunDiff GitHub Action

The action compares a finished workflow run with earlier successful runs of the same workflow and writes the result to the job summary. It uses the same loading, matching, and Markdown code as the web app.

Version 1.1.0. Pin it to a full commit SHA. The one below is the commit tagged `v1.1.0`. Its code passed the Checks `action` job on a real runner, and this repository's own [RunDiff workflow](../.github/workflows/rundiff.yml) uses it. Version 1.0.0 (`0e4169d`) was also checked in three other repositories. Release tags such as `v1.1.0` never move, and there is no moving `v1` alias. The SHA is the safest pin.

## Use it

Add a workflow that starts when another workflow finishes:

```yaml
name: RunDiff
on:
  workflow_run:
    workflows: [CI]          # the name of the workflow to analyze
    types: [completed]
permissions:
  actions: read
jobs:
  summary:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: ikooq/rundiff@21a1c0afa25ece7e3001d7f891ae337f485f339d # v1.1.0
```

After each run of `CI`, the `RunDiff` run shows a summary like the one the web app copies: elapsed time against the median of up to five earlier first-attempt successes, what failed first, the jobs that changed most, and warnings such as different jobs or a different baseline branch.

The workflow file must be on the default branch: GitHub starts `workflow_run` workflows only from there. Readers must be signed in to GitHub to see job summaries.

## Examples

Each example is tested against `action.yml`: it parses, asks only for `actions: read`, pins one full commit SHA, and uses only real inputs.

- [Minimal](examples/rundiff-minimal.yml): a summary and an informational budget after every CI run.
- [Performance Guard](examples/rundiff-budget.yml): stricter limits and `fail-on-regression` on `main`.
- [Advanced](examples/rundiff-advanced.yml): on demand for any run ID, both comparisons, and the outputs in a later step.
- [A real job summary](examples/job-summary.md) from this repository's Checks, unedited.

## Inputs

| Input | Default | Meaning |
| --- | --- | --- |
| `run-id` | the run that triggered `workflow_run` | ID of a completed run in this repository. Set it to analyze a run from `workflow_dispatch` or `schedule`. |
| `run-attempt` | the attempt that triggered `workflow_run` | Attempt of that run. With an explicit `run-id`, empty means its latest attempt. |
| `compare-with` | `history` | `history`: the median of up to five earlier first-attempt successes. `previous`: the nearest earlier success, like the web app's pair comparison. |
| `token` | `github.token` | Token for the REST API. Keep the default; the job needs `actions: read`. |
| `max-increase-percent` | `25` | Performance budget: an increase counts only when it is more than this percentage of the baseline, and more than `min-increase-seconds`. Empty turns this limit off. |
| `min-increase-seconds` | `30` | Performance budget: an increase counts only when it is more than this many seconds, and more than `max-increase-percent`. Empty turns this limit off. |
| `minimum-samples` | `3` | Earlier runs with a known time needed before an increase is judged, 1 to 5. `previous` gives one. |
| `max-duration-seconds` | empty | The most seconds the run itself may take, judged without earlier runs. |
| `fail-on-regression` | `false` | `true` fails this step when the budget is exceeded. |
| `on-unavailable` | `warn` | When GitHub cannot be read (no answer, a server error, the rate limit): `warn` passes with a warning, `fail` fails the step. A wrong run ID or missing permissions always fails. |

## Outputs

| Output | Meaning |
| --- | --- |
| `result` | `compared`; `alone` when no earlier success was found and the run is summarized on its own; `unavailable` when GitHub could not be read. |
| `candidate-ms` | Elapsed wall time of the analyzed run, in milliseconds. |
| `baseline-ms` | The earlier median (`history`) or the earlier run's elapsed time (`previous`). |
| `change-ms` | `candidate-ms` minus `baseline-ms`. |
| `change-percent` | `change-ms` as a percentage of `baseline-ms`, one decimal; empty when unknown or when `baseline-ms` is 0. |
| `sample-count` | Earlier runs with a known time behind `baseline-ms`; 1 for `previous`. |
| `budget-result` | `within_budget`, `budget_exceeded`, `insufficient_data`, `not_comparable`, or `unavailable`. |

An unknown time is an empty output, never zero.

## Performance budget

Every analysis is judged against a budget, and the job summary ends with a **Performance budget** section: the result, the reason, the measurements, and the limits that applied. With the defaults the step never fails because a run was slower; an exceeded budget is a warning annotation. A budget is a limit you set, not a finding about why a run took longer.

| Result | When |
| --- | --- |
| `within_budget` | The run is comparable, there are enough timed earlier runs, and no limit was exceeded. |
| `budget_exceeded` | The increase is larger than both `max-increase-percent` and `min-increase-seconds` (each limit that is set), or the run took longer than `max-duration-seconds`. |
| `insufficient_data` | A needed time is unknown, or there are fewer timed earlier runs than `minimum-samples`. |
| `not_comparable` | The run did not succeed (a failed run that stopped early is not "faster"), it is a rerun (attempt 2 or later, which may contain only some jobs), the baseline did not succeed, or the two runs belong to different workflows. |
| `unavailable` | GitHub could not be read. The step passes with a warning unless `on-unavailable: fail`. |

Exit codes: 0 when the analysis was written, including `budget_exceeded` with `fail-on-regression: false` and `unavailable` with `on-unavailable: warn`; 1 for a setup problem (inputs, run ID, permissions, token), for `budget_exceeded` with `fail-on-regression: true`, and for `unavailable` with `on-unavailable: fail`. When the budget fails the step, the summary and outputs are written first.

```yaml
      - id: rundiff
        uses: ikooq/rundiff@<commit SHA>
        with:
          max-increase-percent: '20'
          min-increase-seconds: '60'
          minimum-samples: '3'
          fail-on-regression: 'true'   # opt in: fail this RunDiff job when the budget is exceeded
```

### What failing can and cannot do

- A `workflow_run` workflow is a separate run. Failing it does not change the status or conclusion of the run it analyzed; that run has already finished.
- GitHub starts `workflow_run` workflows from the default branch. In this repository the RunDiff job's check is attached to the latest commit of `main`, not to a pull request's head commit (checked on 2026-12-18: the check runs of PR 44's head commit list only the Checks jobs; the RunDiff `summary` runs are on `main` commits). So a RunDiff `workflow_run` job cannot serve as a required check that blocks a pull request.
- To gate a pull request, run the action as a later job of the same workflow, with `needs:` on the jobs to measure, and pass `run-id` of an earlier finished run. The action cannot analyze the run it is part of, because that run has not finished.

## What it does and does not do

- It reads run metadata, workflow-run listings, and job lists of **this repository** through the REST API with the job's token. It requests no other permission and needs no personal access token.
- It never checks out, downloads, or runs anything from the analyzed run. Job and step names are treated as untrusted text: they are escaped in the summary and never printed to the log, so they cannot start a workflow command.
- It does not comment on pull requests, create checks, or write anywhere except the job summary and the step outputs.
- It sends the token only to `api.github.com`. It does not store the token or put it in the summary or outputs.
- For a public repository, the summary ends with a link that opens the same run in the web app. For a private or internal repository there is no link, and nothing leaves GitHub.
- A `history` analysis of a small workflow takes about eight API requests; each run needs one request per 100 jobs. `GITHUB_TOKEN` requests have their own limit per repository.

## Limits

- github.com only. GitHub Enterprise Server and GHE.com are not supported yet.
- It cannot analyze the run it is part of, because that run has not finished. Use `workflow_run`, or pass the ID of an earlier run.
- A run from a fork's pull request is compared with earlier successes on that branch, or on the default branch with a warning, as in the web app.
- The summary shows at most ten jobs and five warnings, and stays under 16,000 characters: escaped names are shortened so that names made of `<` or `[` cannot make it fail.
- Not tested on self-hosted runners behind a proxy: Node's built-in `fetch` does not read `HTTPS_PROXY` by default.
- When no earlier success exists, both modes summarize the run alone with `result` set to `alone`.

## Verification

Each push and pull request runs the action from that commit in the `action` job of [Checks](../.github/workflows/ci.yml), on a real runner with `actions: read`, against a finished run of this repository. After each Checks run, [RunDiff](../.github/workflows/rundiff.yml) runs the example above on that run, pinned to a commit SHA. See [ACTION-RESEARCH.md](ACTION-RESEARCH.md) for the GitHub behavior this design relies on, with sources.
