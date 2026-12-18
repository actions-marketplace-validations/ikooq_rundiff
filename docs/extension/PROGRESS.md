# Extension progress

## 2026-12-16

- Branch `feat/browser-extension` from `main` at `405a2b9` (v0.23.0).
- Research: GitHub run-page markup and navigation, API limits, Chrome/Edge/Firefox MV3 differences, store rules ([RESEARCH.md](RESEARCH.md)).
- Built stages 0.1–0.4 ([PLAN.md](PLAN.md)): content script with header button and panel, popup, settings, service worker with anonymous analysis, baseline, context menu, command.
- Build, check, and package scripts with no dependencies; reproducible ZIP files with SHA-256.
- Tests: 64 extension unit tests (`test/extension/`); the full suite passes (337).
- Browser checks: `extension/scripts/browser-qa.js`, 35 scenarios, in temporary Chrome 159 and Edge 159 profiles: 33 pass, 0 fail, 2 not checked in each; results in [VALIDATION.md](VALIDATION.md).
- Firefox check: `extension/scripts/firefox-qa.js` (WebDriver BiDi and Marionette, temporary profile), Firefox 162.0.1: 17 of 17 scenarios pass (clipboard, context menu, shortcut, in-page navigation, and widths included); no extension change was needed ([VALIDATION.md](VALIDATION.md#firefox)).
- Fixes found by the browser checks: see VALIDATION.md, "Fixed because of these checks".
- Store images in `store/`: 5 screenshots at 1280×800, promo tile 440×280, marquee 1400×560.
- Docs: README (with a short Russian install guide), PRIVACY, ARCHITECTURE, SECURITY, STORE-LISTING, PUBLISHING, RELEASE, GROWTH-KIT, HANDOFF.

## 2026-12-16, branch `feat/extension-next`

- Release integrity: 0.4.0 rebuilt from `main` gives other bytes, because the shared `src/` modules changed for app v0.25.0. Recorded in [RELEASE.md](RELEASE.md); 0.4.0 is not to be published.
- Matrix check, as in web app v0.25.0: opt-in, no new permission ([MATRIX-CHECK.md](MATRIX-CHECK.md)); `scripts/parity.js` compares the web path with the extension.
- 0.5.0: toggles on Actions run lists; one run or two (Compare, Swap).
- 0.6.0: the same on a pull request's Checks tab, on GitHub Actions runs only.
- 0.7.0: first-use guide (popup, settings), design fixes.
- Checks: Chrome 33 pass / 2 not checked, run lists and Checks 18 of 18; Firefox 19 of 19 on the live API; Edge not run this round (would not start). [VALIDATION.md](VALIDATION.md).
- Security review and CPU measurements (`scripts/perf.js`): [SECURITY.md](SECURITY.md), [VALIDATION.md](VALIDATION.md).
- Store readiness and requirements: [STORES.md](STORES.md). Install page: [INSTALL.md](INSTALL.md).

## Open

- Edge check of 0.7.0 after Edge restarts.
- Merged into `main` as `a2638d2` (PR #41); packages from `main` are byte-identical to the candidate.
- GitHub Release `extension-v0.7.0` on `a2638d2`, published 2026-12-17: https://github.com/ikooq/rundiff/releases/tag/extension-v0.7.0. Downloaded files match the sums.
- GitHub Release `extension-v0.7.1` on `72d6d50`, published 2026-12-18: https://github.com/ikooq/rundiff/releases/tag/extension-v0.7.1. Same extension code, newer shared modules. Chrome 33/0/2 and 18 of 18, Firefox 19 of 19; downloaded files match the sums.
- Owner decisions: store accounts and publication.
