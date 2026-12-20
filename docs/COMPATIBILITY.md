# How the RunDiff products agree

RunDiff ships as a web app, a GitHub Action, and a browser extension. They look different on purpose. Their calculations must not differ. This page says what they share, how that is tested, and which differences are allowed.

Checked on 2026-12-18 against `main` at `a2638d2` (web app 0.25.0, extension 0.7.0) plus the branch that added this page.

## One engine

All three products import the same modules from `src/`. None of them has its own timing code.

| Step | Module | Web app | Action | Extension |
| --- | --- | --- | --- | --- |
| Read a run, its attempt, and its jobs | `src/github/client.js` (`fetchRun`) | yes | yes, with the job's token | yes |
| Find the previous success, or up to five earlier first-attempt successes | `src/github/load.js`, `src/github/previous.js` | yes | yes | yes |
| Two runs: search note, matrix warning, comparison | `src/core/analysis.js` (`analyzePair`) | yes | yes | not yet: same calls in `extension/background/analysis.js` |
| A history | `src/core/analysis.js` (`analyzeLoadedHistory`) | yes | yes | not yet: same calls in `extension/background/analysis.js` |
| What stands out, Markdown | `src/core/investigation.js`, `src/io/markdown.js` | yes | job summary | panel and **Copy Markdown** |

`src/core/analysis.js` is new. Before it, `src/main.js` and `action/run.js` each composed the result themselves. The extension still does. Its code gives the same result today, which the parity test checks, and it can switch to the shared functions when its maintainer chooses.

## The parity test

`test/integration/compatibility.test.js` builds small repositories from `test/fixtures/compat/github.js` and serves them through one GitHub double. Each scenario then runs through:

- the web app's live path, exactly as `src/main.js` composes it, without the page;
- the Action's `analyze()` from `action/run.js`;
- the extension's `runAnalysis()` from `extension/background/analysis.js`.

For each scenario, the test requires:

- the same Markdown summary from all three. The Action is compared after its own wording of notes (`forAction`).
- the same `candidate-ms`, `baseline-ms`, and `change-ms` in the Action's outputs as the web app computes. Unknown is empty, never 0.
- the same `result`: `compared`, or `alone` when nothing earlier exists.
- no cookies on any request.

| Scenario | History | Previous success | Two given runs |
| --- | --- | --- | --- |
| Slower run: elapsed, job, and step times | ✓ | ✓ | |
| Failed run: first failed job and step | ✓ | ✓ | |
| Partial rerun (attempt 2 reran one job), and an earlier success that was a rerun | ✓ (excluded, said) | ✓ | |
| Cancelled run and jobs | ✓ | ✓ | |
| Unknown job and step timing | ✓ | ✓ | |
| Jobs in only one run (added, removed) | ✓ | ✓ | |
| Branch without earlier successes: default-branch fallback | ✓ | ✓ | |
| Two earlier successes; no earlier run at all | ✓ | Action only, see below | |
| Two workflows with the same name | | | web and extension |
| Matrix values a job name hides | | ✓ (web app; extension with its check on and off) | |
| Runner labels of a job changed (macos-14 → macos-15), in 2 of 5 earlier runs and against the previous success | ✓ | ✓ | |

Mutation check: six changes to the shared path or the Action's use of it, each caught by these tests.

## Allowed differences

| Difference | Where | Why |
| --- | --- | --- |
| Matrix warning (v0.25.0) | web app always (live runs); extension only when its optional matrix check is on (off by default, since 0.7.0); never in the Action | It needs the workflow file from `raw.githubusercontent.com`. The Action does not read it. With the check on, the extension gives the web app's warning word for word; with it off, the rest of the analysis is the same. |
| Runner labels beside a job (since 1.1.0) | extension panel | The extension is paused until 2027-01-03, and `extension/` is unchanged. It imports `compare.js`, `history.js`, `snapshot.js`, and `markdown.js` from `src/`, so its next build gives the same warning and the same Markdown, which the parity test checks. Its own job list would still need the `Runner … → …` badge from `runnerRowText` in `src/core/runner.js`. |
| Comparing two chosen runs | web app (two URLs), extension (saved baseline) | The Action analyzes one finished run, against history or its previous success. |
| No earlier success with **previous** | The web app and the extension stop with an error that suggests history. The Action summarizes the run alone, with `result=alone`. | A workflow should not fail because a repository is new. |
| Wording of a few notes | Action | `forAction()` says "use compare-with: history" instead of "choose Compare with history", and drops "Compare two run URLs manually". Its rate-limit text names the job's token. |
| Where errors go | all | The web app and extension show the message and, in the web app, its advice. The Action writes one error annotation and exits 1. |
| Token | Action | The Action reads its own repository with the job's token, so private repositories work there. Its summary then has no link to the public web app. The web app and the extension are anonymous and public-only. |
| Command line | `scripts/rundiff.js` uses the web app's path: the same loaders, `analyzePair`/`analyzeLoadedHistory`, the matrix check (not for offline snapshot files), and the Action's default budget | Its Markdown and HTML are the web app's exports; its text and JSON are its own views of the same result. |
| Performance budget | Action always, with its defaults (25 %, 30 s, 3 samples, never failing unless asked); web app only when the link carries budget parameters; extension not yet | The parity test judges the web app's result with the Action's default budget and requires the same section and `budget-result`. |
| Version | Action | Until 2026-12-18 this repository's own workflow pinned `ikooq/rundiff@dd1ce9f…` (v0.20.1); it now pins `ac7578d` (v0.26.1). On the same fixtures, that version gives the same numbers and outputs. A history from it lacks the step that changed most in each job (v0.23.0) and cache-step notes (v0.24.0). Updating the pin is the next stage. |

## Changes made for the extension's proposals

These come from [docs/extension/HANDOFF.md](extension/HANDOFF.md).

1. **Advice apart from the message.** GitHub errors now carry `advice` (for example "Try again later, or use the built-in demo or local JSON snapshots.") separately from `message`, which says only what happened. The web app shows both with `messageWithAdvice`. The Action and the extension use the message and their own advice. The two `replace()` calls in the extension's `describeError` no longer match anything and can be removed.
2. **Lighter shared modules.**
   - `parseRunUrl` lives in `src/github/run-url.js`. It does not import the REST client or snapshot code.
   - `isSyntheticDemoUrl` lives in `src/samples/synthetic.js`, apart from the example data.
   - `share`, `status`, `markdown`, `report`, `image`, `app`, and `form-check` import from these modules.
   - `client.js` and `demo.js` still export the same names, as declarations, because the extension's build accepts no re-exports.
   - Result: the example data left the content script. A one-line change in `extension/shared/urls.js`, importing `parseRunUrl` from `src/github/run-url.js`, would take the 0.7.0 content script from 120,996 to 99,204 bytes (−18%). All 70 extension tests passed with that change. It was measured locally, not committed: `extension/` belongs to its maintainer.
3. **Stable shared modules.** The extension's build copies the `src/` modules it imports. These changes therefore change the extension's package bytes and checksums, though not its behaviour. Rebuild and re-record the checksums in `docs/extension/RELEASE.md` after merging. The checks for this branch: `node extension/scripts/build.js`, `check.js`, and `package.js` pass, along with all 70 extension tests.

## When you change a shared module

- Run `npm test`. It includes the parity test and the extension's tests.
- Run `node extension/scripts/build.js` and `node extension/scripts/check.js`. The extension's build rejects `export { … } from`, `export *`, and default exports.
- If a product should differ, add the difference to the table above together with the test that pins it.
