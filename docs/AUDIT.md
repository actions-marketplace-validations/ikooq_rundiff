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

### A10 · P2 · Skipped jobs and steps were warned about as unknown durations — fixed in v0.22.0

- Found by `npm run validate:public` on 110 public runs (PUBLIC-RUNS.md). The 97 two-run results carried 6,559 `Step … has an unknown duration.` and 87 `Job … has an unknown duration.` warnings. In three of them, rebuilt from GitHub (deno, bat, cpython), every such warning was a skipped step or job: 3,133 steps and 2 jobs in deno alone. That deno comparison showed **2314 warnings** on the page and in the HTML report, above the job list.
- Cause: `compareRuns` warned for every `null` duration, and a skipped item's duration is `null` by contract. A skipped step did not run; nothing about it is unknown, and the job list already says **Skipped**.
- Fixed: only a time that should exist and does not is a warning. The bat comparison went from 265 warnings to 4, all of them about branch, source, trigger, and the cancelled candidate.
- Done when: `test/core/compare.test.js` keeps the warning for an untimed step and drops it for skipped ones; the browser shows the bat comparison with 4 warnings.

### A11 · P2 · A run without jobs was said to have ended before any job started — fixed in v0.22.0

- Found in the same sample: 7 runs were `action_required` with no jobs (six were still pull requests from forks waiting for approval when checked; one had been approved and rerun as attempt 2) and 1 was `startup_failure`. The page said `GitHub lists no jobs for this run, so it ended before any job started.` under **What failed first**, and the warnings called the elapsed time unknown.
- Fixed: **Why no job ran**, with a sentence chosen by GitHub's conclusion, on the page and in both exports. The warnings say `The candidate run has no jobs, so it has no elapsed time.` or `… skipped every job …` (4 sampled runs were skipped).
- Done when: `test/core/outcome.test.js` covers the three reasons on the page, in Markdown, and in HTML, and the browser shows them for a real `action_required` run.

### A12 · P3 · A job or step that did not run showed an unknown time — fixed in v0.22.0

- Found while checking A10 in the browser: a skipped step showed **Unknown** as its time, and a row present in one run only said **Time change unknown**.
- Fixed: such a side shows a dash, and the row says **No time to compare**; the history cards, the Markdown job table, and the HTML report do the same. A time that should exist and does not still reads **Unknown**.
- Done when: `test/ui/views.test.js` checks the job list, the history cards, and both exports.

### A13 · P3 · A run in which no job ran showed Unknown as its time — fixed in v0.22.0

- Found in the browser check of A11 on cli/cli run 49390792792, which skipped every job: the figures read **Candidate Unknown** and **Observed change Unknown**, the chart said the same, each job card said **Median Unknown** for jobs no earlier run had timed, and **What stands out** said `Candidate time unknown`, while the warning below said the run skipped every job.
- Fixed: such a run reads **No jobs** or **Every job skipped**, and its change reads **—** with **No time to compare**, on the page, in the Markdown summary, in the HTML report, and in the image. **What stands out** says `The candidate run skipped every job, so it has no time to place among 5 timed earlier runs.` A job that no earlier run timed shows a dash for its median, next to its 0/5 coverage. A time GitHub left out still reads **Unknown**.
- Done when: `test/core/outcome.test.js` covers both kinds of run on both sides, in the figures, the chart, the job table, and every export, and a truly untimed run stays **Unknown**; the browser shows the three live runs of checklist scenario 35.

### A14 · P2 · Keyboard focus fell to the page when an analysis started — fixed in v0.22.1

- Found in the accessibility check of 2026-12-16 on a live cli/cli history: pressing **Enter** in the URL field, or **Analyze history**, disables that control while loading, and the browser drops focus to the page. After the result, `document.activeElement` was the body, so **Tab** started again at **Skip to comparison**, and a screen reader said nothing about where the result began.
- Fixed: only when the focused control has been disabled or hidden, focus moves to **Cancel** while loading, then to the heading of the new result, to **Retry** after an error, or back to the main button after a cancel. Focus the reader moved to a control that still works stays there.
- Done when: `test/ui/accessibility.test.js` walks the four paths and the left-alone case, and the browser shows them with the real keyboard on a live history, a cancel, and a run that does not exist.

### A15 · P2 · The focus ring of the replay's Speed and Zoom was faint in the light theme — fixed in v0.22.1

- Found by measuring each focus ring against what is behind it: in the light theme the replay's two lists kept the violet `--focus` ring on the midnight panel, **2.60:1**, below the 3:1 of WCAG 1.4.11. The rule that gives the dark bands an amber ring named buttons, links, inputs, and summaries, but not lists.
- Fixed: the dark-band rule names the same elements as the page-wide focus rule. The ring is amber, 11.05:1 in the light theme and 11.27:1 in the dark one.
- Done when: `test/ui/contrast.test.js` keeps both rules on the same elements and checks amber on the replay panel.

### A16 · P3 · The masthead example carried a label that screen readers ignore — fixed in v0.22.1

- The example under the headline had `aria-label` on a plain `div`. Screen readers do not read a label on an element without a role, so the label promised something it did not do; the visible text, **Baseline · 4:08** and **Candidate · 8:00**, is read either way.
- Fixed: the label is gone. `test/ui/accessibility.test.js` fails on a label on a plain `div`, `span`, or `p` in any state of the page, as it does on a reference to a missing id or a control without a name.

### A17 · P3 · The image checkbox was a 16 px target — fixed in v0.22.1

- **Hide names and run numbers in the image** is a 16 × 16 px box in a label 21 px tall. Its label toggles it and the next control was 33 px away, so WCAG 2.5.8 was likely met by spacing, but the target was smaller than any other on the page.
- Fixed: the label is at least 44 px tall, like the buttons beside it. A test keeps the size and the label's link to the box.

### A18 · P2 · A run too large to read was called unreachable, after every page was spent — fixed in v0.22.2

- Found while replacing the message patterns of the code risk below. A run within the 10,000-job limit can still pass the 20,000 jobs-and-steps limit of a snapshot: 1,000 jobs of 25 steps is 26,000. RunDiff read all 10 job pages, then refused the pasted run with `Snapshot contains too many jobs or steps (limit 20,000).`, words about a file nobody imported. In a history, such an earlier run was listed as **GitHub could not be reached**, because its message held none of the words the reason was chosen by. A step name over 20,000 characters, or any other answer the snapshot check refused, was named the same way.
- Fixed: the job pages stop at the one that passes the limit (8 of 10 in that example; more when an earlier failure has made the pages smaller), and the run is refused with `This run has more than 20,000 jobs and steps together, the most RunDiff reads. Use a smaller run.` An answer the check refuses reads `GitHub returned run data that RunDiff cannot read: …` with the field. In a history they are **too many jobs and steps to read** and **invalid response from GitHub**; a run whose jobs changed while loading is **its jobs changed while loading**.
- Done when: `test/integration/large-runs.test.js` counts the pages and checks both messages, and `test/integration/partial-history.test.js` names five failures of five earlier runs by kind; in the browser, a simulated GitHub gave the same reasons and messages.

### A19 · P3 · A copy that worked was shown in the error colour — fixed in v0.22.3

- Found while adding the share hints: **Share link copied to clipboard.** and **Markdown summary copied to clipboard.** appeared in the same place and the same red (`--error-text`) as a refused URL, so a success looked like a failure.
- Fixed: the form message has a tone. A copy that worked is in the text colour (15.53:1 light, 14.68:1 dark); a problem stays red (7.54:1 and 9.15:1). Both remain an alert, so a screen reader still hears them.
- Done when: `test/ui/sharing.test.js` copies a link and a Markdown summary with a clipboard and checks the tone, and a refused link keeps the error tone.

### A20 · P3 · A history named the job that changed, not the step — fixed in v0.23.0

- Found while checking RunDiff on real slowdowns discussed in public issues: in a two-run comparison **What stands out** said `most in step "cargo test" +15 m 25 s`, but the history of the same run said only which job changed. People in those issues had built that step table by hand.
- Fixed: `analyzeHistory` keeps, for each job, its matched steps against the median of their own earlier times, and a history line ends with the step that differs most: `…against its median, from 5 of 5 earlier runs; most in step "Build and export the image set" +4 h 24 m 10 s (+748%)`. When the step ran in fewer earlier runs than its job, the line says from how many.
- Done when: `test/core/history.test.js`, `test/core/investigation.test.js`, and `test/ui/summary.test.js` cover step medians, the step chosen, and the text.

### A21 · P2 · Jobs matched by name could have run with different matrix values — fixed in v0.25.0

- Found by reading 692 workflow files in 52 public repositories: 65 of 423 matrix jobs are named from only some of their matrix values, so a value the name hides, such as the runner image, can change while the job keeps its name. RunDiff matched them as the same work. In rust-analyzer's release workflow, `dist (aarch64-apple-darwin)` moved from macos-14 to macos-15 under the same name.
- Fixed: for runs whose head commit holds the file that ran, the workflow file at each commit is read, and a warning names the job and the values. No warning when a file cannot be read, or its matrix or names cannot be predicted.
- Done when: `test/core/workflow-yaml.test.js`, `test/core/matrix.test.js`, and `test/integration/workflow-file.test.js` cover the reader, the expansion, the names, the request rules, and the text; `test/core/history.test.js` and `test/core/context.test.js` cover where the warning goes and its escaping in exports.

## Code risks

- Open since v0.25.0: `src/core/workflow-yaml.js` is a YAML reader written for this check, because the project takes no dependencies. It refuses what it does not read instead of guessing, so a refused file gives no warning; it read all 692 surveyed files. A file it reads differently from GitHub could give a wrong warning or none; the tests cover the forms the survey found.

- Fixed after v0.21.0: `src/ui/app.js` had grown to 1,628 lines with the pair, history, jobs, and replay views in one closure, so changes were hard to review and test in isolation (P2). The history, jobs, and replay views, the shared result sections, and the URL checks are now modules of their own, each tested without `mountApp`; `app.js` keeps the form, the actions, and the pair result in 796 lines.
- Fixed in v0.22.4: the run cache was bounded by entries (90), not size (P3). Measured in [PERFORMANCE.md](PERFORMANCE.md): about 300 bytes per job or step, so 90 runs at the per-run limit held 483 MB. It now also keeps at most 140,000 jobs and steps, seven runs at the limit (36.7 MB), which still covers a history and the history of the next run.
- Fixed after v0.22.1: the reason an earlier run did not load was chosen by words in its error message, so a new message without them was reported as a connection failure (P3). Client errors now carry a `kind`, and an error of no known kind reads **could not be loaded** instead of a guess. A pull-request link is recognised the same way.

## UX

- Fixed in v0.28.0: before any result the first screen showed 11 controls under the heading. Four of them were disabled result actions: **Copy Markdown summary**, **Export report**, and the PNG and SVG downloads with their checkbox. Those now appear with a result. The main button reads **Analyze run** instead of **Analyze history**. The three comparison modes stay in place, so existing links and steps keep working. The extension, the Action, and the command line were not reachable from the page; a **Get RunDiff** link in the header opens [INSTALL.md](INSTALL.md).

- Fixed in v0.24.1: when the anonymous quota was spent, the error offered **Retry** first and the offline example as a secondary button, and said the limit was per IP without saying that everyone on the same network or VPN shares it. Found by the growth review and in this project's own checks, where the quota of one address ran out on 2026-12-16. Now the error says so, the offline example is the main button and takes focus, and **Retry** stays for after the reset.
- Fixed in v0.24.1: a shared link to the page showed no image, and without JavaScript `main` was empty. The page has a canonical URL, Open Graph and Twitter card tags with a 1200 × 630 card, and a heading and two sentences in `<noscript>` inside `main`, which the app replaces.
- Fixed in v0.18: the first screen asks "Why did your GitHub Actions run change?", offers three offline examples, and keeps the URL field on the first screen of a 390 × 844 phone. The mode switch remains above the field.
- Fixed in v0.22.3: share links fill the form and wait for **Compare**, to protect the shared anonymous quota, and the page now says so under the field: `Filled in from a shared link. Nothing is requested from GitHub until you choose Analyze history.` The note goes once an analysis starts or the field changes.
- Fixed in v0.22.3: **Copy share link** was disabled with no reason given (BROWSER-CHECKLIST note). A hint under the buttons, which the button is described by, now says why (no URL, both URLs needed, Previous successful run before its result, fields that differ from the result) or what the link holds.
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
