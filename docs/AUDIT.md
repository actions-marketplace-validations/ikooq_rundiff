# RunDiff audit — 2026-12-15

Scope: v0.15.1 on `main` (`b3b165e`). Read the code, tests, docs, workflows, repository settings, and traffic; ran `npm run check` (51 files), `npm test` (144 passed), and `npm run build`; used the app in a browser at 390 px with offline examples and public runs.

Priorities: **P0** wrong or lost results, **P1** reliability or trust, **P2** usefulness and UX, **P3** polish and debt. Status is `fixed in v0.16` only when the change, its tests, and a browser check exist.

## Confirmed defects

### A1 · P0 · One unavailable earlier run ended the whole history — fixed in v0.16

- Cause: `loadHistory` loaded earlier runs with `Promise.all`, so the first rejection discarded every snapshot that had loaded.
- Repro: history for a run whose third earlier success returns 404 for its jobs (deleted run, GitHub 5xx, or a dropped connection). Before: an error and no result. Measured on a real cli/cli run with one job list replaced by 404.
- Fix: each earlier run settles on its own. Loaded runs are kept, the missing ones are named with a reason, and a quota answer stops further requests. With none loaded, the run is shown on its own with the reasons.
- Done when: `test/integration/partial-history.test.js` covers 5, 4, 1, and 0 of 5, quota mid-way and at the start, network and invalid answers, cancellation, and retry; the UI, Markdown, and HTML say `Compared with 4 of 5`.

### A2 · P1 · A shared link of two runs lost the branch warning — fixed in v0.16

- Cause: snapshots kept no branch, trigger, or workflow ID. The warning existed only as a note from the search, which a plain two-run comparison never runs.
- Repro: open `?baseline=<push run on trunk>&candidate=<pull request run>` for cli/cli and compare. Before: no warning about branch or trigger.
- Fix: snapshots carry optional `context`; `compareRuns` derives warnings for different workflow file, source repository, branch, and trigger from the runs. Older snapshots without context load and make no guess.
- Done when: `test/core/context.test.js` passes, and the shared link shows both warnings in the browser.

### A3 · P1 · No way to stop or follow a long analysis — fixed in v0.16

- Cause: loading showed one fixed sentence; there was no Cancel, and an error offered no next step.
- Fix: named stages (`Loading earlier runs: 2 of 5 done.`), Cancel that aborts requests, and Retry plus the offline example under an error. No percentage is shown, since the work per stage is unknown in advance.
- Done when: `test/ui/loading.test.js` passes and the browser shows no request after Cancel.

### A4 · P2 · Runs in which no job started still load earlier runs — fixed in v0.17

- Cause: history loads baselines before it knows the candidate has no jobs. 13 of 52 surveyed runs (`startup_failure`, `action_required`) spent 3 to 11 requests on baselines they cannot be compared with.
- Fix: load the candidate's jobs first; with no jobs, show it on its own without loading earlier runs.
- Done when: a test counts requests for a zero-job candidate. Measured on 18 public runs: 147 requests before, 40 after.

### A5 · P2 · A partial sample is labeled below the chart — fixed in v0.18

- The 4-of-5 notice is the first item under **Read before sharing**, below the dot chart. The intro says `Candidate versus 4 timed earlier successes`, which is true but easy to read as complete.
- Fixed: the earlier median says `From 4 of 5 earlier successes` beside it, in the warning color when runs are missing, and adds `few runs` below three.

### A6 · P3 · Markdown escapes plain punctuation — fixed in v0.19.0

- `safeText` escapes `.`, `(`, `#`, and similar, so the raw summary reads `runs\. Not loaded: \#123 \(not found\)\.`. It renders correctly on GitHub but is noisy when pasted elsewhere.
- Fixed: only what would start Markdown or HTML is escaped. GitHub's Markdown renderer, called without posting, showed that a backslash does not stop `#12`, `GH-12`, `/issues/12`, or a checkbox after a list marker, so those now get a zero-width space like `@`. Forty-one hostile names render as plain text there, in list items, failure lines, and table cells. Remaining on purpose: `$x$` can render as math, and a bare commit hash can link to a commit; neither notifies anyone.

### A7 · P3 · A zero spread reads as false precision — fixed in v0.18.1

- Found in the v0.18.0 public check on ikooq/rundiff run 48256689554: earlier runs took 10 to 18 s, most of them exactly 18 s, so the median absolute deviation is zero and **What stands out** says `They typically differed from their median by 0 ms.` GitHub timestamps have one-second resolution.
- Fixed: under a second of deviation the sentence reads `At least half of them took within a second of their median.`; with all runs within a second, `They all took the same time, to within a second.`; with one earlier run there is no variation sentence, and it reads `the one timed earlier run`.

### A8 · P3 · The different-jobs warning lists only some new jobs — fixed in v0.20.1

- Found in the v0.20.0 check on ikooq/rundiff run 49527622798. The earlier runs had one job, `test`; this run had `action`, `test (22)`, and `test (24)`. The warning reads `Only in the candidate: test (24).`, because it names only jobs still running after the earlier runs had ended: those can explain extra elapsed time. The rule is sound, but the sentence reads as if `test (24)` were the only new job.
- Fixed: the warning says what the list is: `Only in the candidate and still running after the earlier runs ended: test (24).` On the other side it reads `Only in the baseline` (or `in earlier runs`) `and still running after the candidate ended`. The **Different jobs ran** section adds that other jobs that differ but finished earlier are not listed. Markdown summaries keep warnings up to 260 characters, so the longest such sentence is never cut.

### A9 · P2 · The public demo had no Content-Security-Policy — fixed in v0.20.2

- Found in the 33-scenario browser check: `scripts/serve.js` sent a policy, but GitHub Pages cannot set headers and `index.html` had no `<meta>` policy, so the public demo ran without one. Imported text was already rendered with `textContent`, so this was a missing layer of defense, not a known hole.
- Fixed: `index.html` carries the same policy in a `<meta>` element; `scripts/csp.js` holds it for both, and tests keep them equal, place it before every script and stylesheet, and refuse inline scripts, style attributes, markup writes, and string evaluation. Framing still cannot be forbidden on Pages: `frame-ancestors` works only as a header.

## Code risks

- Fixed after v0.21.0: `src/ui/app.js` had grown to 1,628 lines with the pair, history, jobs, and replay views in one closure, so changes were hard to review and test in isolation (P2). The history, jobs, and replay views, the shared result sections, and the URL checks are now modules of their own, each tested without `mountApp`; `app.js` keeps the form, the actions, and the pair result in 796 lines.
- The run cache is bounded by run count (30), not size. Thirty runs of 1,000 jobs could hold tens of MB in one tab. Measure in `docs/PERFORMANCE.md` before changing (P3).
- Error classification for history uses message patterns for invalid answers. New client messages must keep the words `invalid`, `inconsistent`, `incomplete`, or `duplicate`, or they are reported as a connection failure (P3; covered by one test).

## UX

- Fixed in v0.18: the first screen asks "Why did your GitHub Actions run change?", offers three offline examples, and keeps the URL field on the first screen of a 390 × 844 phone. The mode switch remains above the field.
- Share links fill the form and wait for **Compare**, to protect the shared anonymous quota. This is intentional but not stated on the page (P3).
- Fixed in v0.18: dark and light themes, following the system unless chosen.

## Positioning and adoption

- Traffic for 14 days: 19 views by 5 unique visitors; 0 stars. Discovery, not features, is the main gap.
- Topics are generic, and `workflow` mostly attracts workflow engines. [MARKET-RESEARCH.md](MARKET-RESEARCH.md) suggests replacements.
- "What changed" overpromises: RunDiff shows timing, status, and job changes, not commits, runner images, or logs. The research suggests a narrower claim for public repositories (see its section 3).
- Hacker News does not allow generated or AI-edited text, so the agent-written drafts in `docs/LAUNCH.md` cannot be posted as they are.

## Missing features (planned, see ROADMAP.md)

Investigation summary (v0.17), redesign with themes (v0.18), `?demo=` links and image export (v0.19), a GitHub Action (v0.20).

## Postponed ideas

- CLI and local `gh` snapshots: useful for private repositories, but a second interface to maintain. Revisit after the Action.
- Longer history (more than five runs): needs more requests than the anonymous quota allows; reconsider with the Action, which has a token.
- Budgets and alerts: imply judgment RunDiff does not make. Not planned.
