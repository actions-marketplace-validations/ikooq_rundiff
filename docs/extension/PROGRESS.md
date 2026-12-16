# Extension progress

## 2026-12-16

- Branch `feat/browser-extension` from `main` at `405a2b9` (v0.23.0).
- Research: GitHub run-page markup and navigation, API limits, Chrome/Edge/Firefox MV3 differences, store rules ([RESEARCH.md](RESEARCH.md)).
- Built stages 0.1–0.4 ([PLAN.md](PLAN.md)): content script with header button and panel, popup, settings, service worker with anonymous analysis, baseline, context menu, command.
- Build, check, and package scripts with no dependencies; reproducible ZIP files with SHA-256.
- Tests: 61 extension unit tests (`test/extension/`); the full suite passes (334).
- Browser checks: `extension/scripts/browser-qa.js`, 35 scenarios, in temporary Chrome 159 and Edge 159 profiles: 33 pass, 0 fail, 2 not checked in each; results in [VALIDATION.md](VALIDATION.md).
- Firefox check: `extension/scripts/firefox-qa.js` (WebDriver BiDi and Marionette, temporary profile), Firefox 162.0.1: 12 of 12 scenarios pass; no extension change was needed ([VALIDATION.md](VALIDATION.md#firefox)).
- Fixes found by the browser checks: see VALIDATION.md, "Fixed because of these checks".
- Store images in `store/`: 5 screenshots at 1280×800, promo tile 440×280, marquee 1400×560.
- Docs: README (with a short Russian install guide), PRIVACY, ARCHITECTURE, SECURITY, STORE-LISTING, PUBLISHING, RELEASE, GROWTH-KIT, HANDOFF.

## Open

- Firefox: the clipboard, context menu, shortcut, Turbo navigation, and narrow widths were not checked there.

- Stage 0.5 (run lists, pull request Checks tab).
- Owner decisions: merge, store accounts, publication.
