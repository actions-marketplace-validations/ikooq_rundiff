# RunDiff roadmap

Plans, not promises. A version is released only after its tests, a browser check, and a public Pages check. Findings behind each item are in [AUDIT.md](AUDIT.md).

## v0.16 · Reliable loading (released)

- Keep the earlier runs that loaded when others fail, and say which are missing and why.
- Stop requesting after a quota answer; show when the limit resets.
- Keep each run's workflow, branch, trigger, and source repository, so every comparison warns when they differ.
- Name the loading stage; Cancel, Retry, and the offline example.

## v0.17 · Investigation summary (released)

- A pure `src/core/investigation.js`: ranked changes (absolute and relative, deterministic ties), historical spread (median, range, coverage, small-sample caveats), failure overview, and parallelism (concurrency, idle gaps) without critical-path or queueing claims.
- Skip baseline loading for runs in which no job started (AUDIT A4).

## v0.18 · Redesign (released)

- Dark and light themes with a system default and a manual switch.
- First screen with one URL field and three offline examples (slowdown, failure, history).
- Coverage next to the headline figure (AUDIT A5); Replay with zoom, play/pause, speed, and reduced motion.
- Split `src/ui/app.js` by view. DOM helpers, theme, and playback were split out in v0.18; the history, jobs, and replay views followed after v0.21.0.
- Replay zoom was not done in v0.18; it shipped in v0.21.0.

## v0.19 · Sharing (released)

- Better Markdown with a metric table and the largest changes; less escaping (AUDIT A6).
- PNG/SVG export without dependencies, with an option to hide names.
- `?demo=slowdown|failure|history` links.

## v0.20 · GitHub Action preview (released)

- Research with sources first: [ACTION-RESEARCH.md](ACTION-RESEARCH.md).
- Reuse `src/` to write a job summary for `workflow_run` or an explicit run ID. Informational, `actions: read` only, no PAT, no checkout of untrusted code, no PR comments. See [ACTION.md](ACTION.md).
- Not published to the Marketplace, and no `v1` tag, before it has worked in real repositories (v1.0 criteria: at least three).

## v0.22 · Public-run check

- `npm run validate:public`: both analyses on recent runs from many public repositories, through the page's own modules, with checks on rows, durations, replay bounds, exports, hidden names, and token-shaped text. See [PUBLIC-RUNS.md](PUBLIC-RUNS.md).
- Fixes from the first pass: skipped items are not unknown (AUDIT A10), runs without jobs say why (A11), items that did not run show a dash (A12), and a run in which no job ran says so instead of **Unknown** (A13).

## v0.25–v0.28 · Regular performance control (released)

- One analysis path and a parity test across the web app, the Action, and the extension ([COMPATIBILITY.md](COMPATIBILITY.md)).
- Performance budgets on the page, in exports, and in the Action, with `fail-on-regression` only when asked.
- A command line ([CLI.md](CLI.md)), a lighter first screen, and one page for every product ([INSTALL.md](INSTALL.md)).

## v1.0 criteria

Status of each, and the Marketplace items: [V1-CHECKLIST.md](V1-CHECKLIST.md).

- Every analysis either shows a complete result or says exactly what is missing.
- Tested on at least 100 public runs across 15 repositories without an unexplained error. Met on 2026-12-15 by the v0.22.0 code: 110 runs from 22 repositories ([PUBLIC-RUNS.md](PUBLIC-RUNS.md)). Repeat it on the code that gets the `v1` tag.
- Keyboard and screen-reader checks pass on all views; no horizontal overflow from 320 px. Keyboard, focus, the browser's accessibility tree, contrast, and 320 px were checked on every view on 2026-12-16 after the v0.22.1 fixes ([VALIDATION.md](VALIDATION.md)). Not met until a real screen reader has been used on them.
- The Action has run in at least three real repositories.
- Documentation matches the released behavior.
