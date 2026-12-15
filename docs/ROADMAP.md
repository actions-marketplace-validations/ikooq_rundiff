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

## v1.0 criteria

- Every analysis either shows a complete result or says exactly what is missing.
- Tested on at least 100 public runs across 15 repositories without an unexplained error.
- Keyboard and screen-reader checks pass on all views; no horizontal overflow from 320 px.
- The Action has run in at least three real repositories.
- Documentation matches the released behavior.
