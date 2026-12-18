# Get RunDiff

One analysis engine, four ways to use it. They compute the same numbers; [COMPATIBILITY.md](COMPATIBILITY.md) lists where they differ.

| | Best for | Setup | Reads |
| --- | --- | --- | --- |
| [Web app](#web-app) | Looking into one slow or failed run | None | Public runs, anonymously |
| [Browser extension](#browser-extension) | Doing that from the run page on GitHub | Load a ZIP or a build; not in any store yet | Public runs, anonymously |
| [GitHub Action](#github-action) | A summary and a performance budget after every workflow run | One workflow file | Your repository, with the job's token |
| [Command line](#command-line) | Scripts, CI steps, and terminals | A clone and Node.js 22 | Public runs; private with a token |

## Web app

Open [ikooq.github.io/rundiff](https://ikooq.github.io/rundiff/) and paste a run link, such as `https://github.com/owner/repo/actions/runs/123`. **Analyze run** compares it with up to five earlier successes. The examples on the page work offline. Add `&max-increase-percent=25` (and the other [budget parameters](../README.md#performance-budgets-preview)) to a link to see a performance budget.

## Browser extension

The extension adds **Analyze with RunDiff** to run pages on github.com. It is not in the Chrome Web Store or Firefox Add-ons yet.

- **Download:** the ZIP files in the [extension-v0.7.0 release](https://github.com/ikooq/rundiff/releases/tag/extension-v0.7.0), checked with `SHA256SUMS.txt`.
- **Install:** step by step for Chrome, Edge, and Firefox in [docs/extension/INSTALL.md](extension/INSTALL.md). It is maintained with the extension.

## GitHub Action

Add `.github/workflows/rundiff.yml` to the repository:

```yaml
name: RunDiff
on:
  workflow_run:
    workflows: [CI]          # the workflow to analyze
    types: [completed]
permissions:
  actions: read
jobs:
  summary:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: ikooq/rundiff@0e4169d718b3779e381fe2e2e1328872ffa3eeda # v1.0.0
```

- Each run of `CI` gets a job summary and a performance budget that never fails anything unless you set `fail-on-regression: 'true'`.
- Version 1.0.0: pin the full commit SHA above. Release tags never move, and there is no moving `v1` alias.
- Inputs, outputs, and what failing can and cannot do: [ACTION.md](ACTION.md).

## Command line

```sh
git clone https://github.com/ikooq/rundiff.git
cd rundiff
node scripts/rundiff.js history https://github.com/owner/repo/actions/runs/123
```

- No dependencies to install.
- Text, JSON, Markdown, or HTML output, and exit codes for CI.
- Not published to npm yet.
- Details: [CLI.md](CLI.md).
