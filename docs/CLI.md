# RunDiff command line (preview)

The same analysis as the web app and the GitHub Action, from a terminal. It runs on Node.js 22 or newer and has no dependencies. It is not published to npm. Run it from a clone of this repository:

```sh
node scripts/rundiff.js history https://github.com/owner/repo/actions/runs/123
node scripts/rundiff.js analyze https://github.com/owner/repo/actions/runs/123
node scripts/rundiff.js compare <baseline run URL> <candidate run URL>
node scripts/rundiff.js compare --baseline-file a.json --candidate-file b.json
```

| Command | Compares |
| --- | --- |
| `history <run-url>` | The run against the median of up to five earlier first-attempt successes of its workflow and branch, like **Compare with history**. |
| `analyze <run-url>` | The run against its previous successful run, like **Previous successful run**. |
| `compare <baseline> <candidate>` | Two runs you name. |
| `compare --baseline-file … --candidate-file …` | Two saved snapshots (from **Export** or `npm run snapshot`), offline, without any request. |

## Options

| Option | Meaning |
| --- | --- |
| `--format text\|json\|markdown\|html` | `text` (default) for reading; `json` for scripts; `markdown` is the web app's summary; `html` is its self-contained report. |
| `--output <file>` | Write to a new file instead of stdout. An existing file is refused before any request, unless `--force`. |
| `--no-color` | Plain text. Colour is used only when stdout is a terminal and `NO_COLOR` is not set. |
| `--max-increase-percent`, `--min-increase-seconds`, `--minimum-samples`, `--max-duration-seconds` | The performance budget, as in the [Action](ACTION.md#performance-budget). Defaults: 25, 30, 3, none. An empty value turns a limit off. |
| `--fail-on-regression` | Exit 1 when the budget is exceeded. |
| `--help`, `--version` | |

Every result carries the performance budget: within budget, exceeded, not enough data, not comparable, or unavailable, with the measurements and limits. A budget is a limit you set, not a finding about why a run took longer.

## Output and exit codes

- The result goes to stdout, or to `--output`. Messages go to stderr, so `--format json` can be piped.
- JSON has `schema: "rundiff-cli/1"`, `kind` (`history` or `pair`), the runs, `measurements` (`candidateMs`, `baselineMs`, `changeMs`, `changePercent`, `sampleCount`), `standsOut`, `warnings`, `jobs`, and `budget`. An unknown time is `null`, never 0.

| Exit code | Meaning |
| --- | --- |
| 0 | The analysis was written, whatever the budget result, unless `--fail-on-regression` |
| 1 | The budget was exceeded and `--fail-on-regression` was given |
| 2 | The command line was wrong, or `--output` exists without `--force` |
| 3 | GitHub, a snapshot file, or the output could not be read or written |

## Tokens and privacy

- Public runs need no token. Anonymous requests share GitHub's limit of 60 an hour per IP address. A history takes about ten.
- If `RUNDIFF_TOKEN` or `GITHUB_TOKEN` is set, it is sent to `api.github.com` only: never to `raw.githubusercontent.com` and never to any other host. It never appears in any output.
- With a token, private repositories can be read, and the output then contains their run names. The CLI writes only to stdout or your `--output` file and sends nothing anywhere else.
- For the matrix warning, the CLI reads each run's workflow file from `raw.githubusercontent.com` without credentials, like the web app. For a private repository that read fails and the warning is left out.
- Names from GitHub are printed without control characters, so a job name cannot move the cursor or change colours in your terminal.

## Limits

- Tested on Windows (development) and Linux (CI, Node 22 and 24). Not tested on macOS.
- Node's built-in `fetch` does not read `HTTPS_PROXY` by default.
- Not published to npm. `package.json` declares `bin.rundiff` so a later package could install it, but publishing needs the owner's decision.
