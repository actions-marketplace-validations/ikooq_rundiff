# New article topics: checked against what exists (2026-12-16)

Already **published** on DEV:
- [Is this run actually unusual?](https://dev.to/ikooq/is-this-github-actions-run-actually-unusual-a-practical-way-to-compare-ci-historych-4731) (12-10): comparable runs, wall time vs summed jobs, reruns.
- [Your run got slower](https://dev.to/ikooq/your-github-actions-run-got-slower-here-is-how-to-find-where-the-time-went-9jh) (12-16, P1): parallel sum, reruns, failed runs, history.

**Approved** (P13): A2 "Same job name, different work" (from 12-21) and A3 "No backend, no build step" (about a week later). **Withdrawn:** "Four ways to misread timing".

| # | Proposed topic | Verdict | Why |
| --- | --- | --- | --- |
| 1 | I added a CI inspector directly to GitHub Actions | **New, drafted as A4** ([A4-extension-inspector.md](A4-extension-inspector.md), P15) | The extension is new; real rust-analyzer data recorded today |
| 2 | Identical job names on different operating systems | **Already A2** | A2 covers exactly this with the rust-analyzer before/after table. A second article would repeat it. |
| 3 | What we learned from 692 workflows in 52 repositories | **Possible later, needs data the project doesn't publish yet** | Only the totals (692 files, 65 of 423 matrix jobs) are in AUDIT.md. A real article needs the per-repository list and the method from the main developer. Ask before writing. |
| 4 | Why adding job durations gives the wrong runtime | **Do not write** | Covered in both published DEV articles |
| 5 | A browser extension without a backend or a personal access token | **New angle, outline below**; publish after A4 | A3 is about the web app; the extension has its own constraints (MV3 worker, zero requests before a click, CSP for extension pages, anonymous quota) |
| 6 | Comparing runs with a shared JavaScript engine | **Fold into A5** | One section: `src/core/` is pure functions used by the web app, the Action and the extension. Not enough for its own article. |

## A5 outline: "A GitHub extension that asks for no token"

- **Intro:** most GitHub extensions ask for a token, and this one doesn't. Why that matters for a tool you try on a whim.
- **Problem:** MV3 constraints. The service worker gets suspended, content scripts on a single-page app re-render, and the anonymous quota is 60 requests an hour.
- **Real data:** about 10 requests per analysis and zero before the click (from docs/extension/VALIDATION.md); permissions are `storage` and `contextMenus` plus two hosts; the extension pages' CSP allows a single connection origin.
- **Reproducible steps:** build, load unpacked, open DevTools → Network, show that nothing is requested until the click.
- **Screenshots:** the panel; DevTools Network before and after the click (record when written).
- **Limitations:** public repositories only, the shared quota, preview status.
- **Shared engine section (topic 6):** the same `src/core/` modules power the web app, the Action and the extension, so one bug fix lands in all three.
- **Links:** extension source, SECURITY.md, PRIVACY.md.
- Check every claim against docs/extension/ARCHITECTURE.md and SECURITY.md on the day of writing.
