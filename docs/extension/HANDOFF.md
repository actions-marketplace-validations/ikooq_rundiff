# Extension hand-over

For the next person working on the extension, and for the core developer (agent №1).

## Where things are

- Branch `feat/browser-extension`, based on `main` at `405a2b9` (v0.23.0).
- Code: `extension/` (see [ARCHITECTURE.md](ARCHITECTURE.md)). Tests: `test/extension/`. Docs: `docs/extension/` and `extension/README.md`, `extension/PRIVACY.md`.
- Shared code: the extension imports `src/core`, `src/github`, `src/io/markdown.js`, `src/ui/format.js`, `src/ui/share.js`, `src/ui/status.js`, `src/ui/summary.js`, and (through the share, status, and Markdown modules) `src/samples/demo.js` as they are. No file outside `extension/`, `test/extension/`, and `docs/extension/` was changed. A change to those `src/` modules changes the extension's package too; run the extension tests after it.

## Commands

```
node extension/scripts/check.js             # static checks of both builds
node --test "test/extension/*.test.js"      # extension unit tests (npm test runs them too)
node extension/scripts/build.js             # extension/dist/chromium, extension/dist/firefox
node extension/scripts/package.js           # store ZIPs + SHA256SUMS.txt in extension/dist
node extension/scripts/browser-qa.js        # 35 browser scenarios, temporary Chrome profile
node extension/scripts/browser-qa.js --browser edge
node extension/scripts/run-list-qa.js       # run lists and pull request Checks tab (add --browser edge)
node extension/scripts/firefox-qa.js --firefox <path>   # live API, about 41 requests
node extension/scripts/perf.js              # CPU time of the content script on four pages
```

`extension/dist/` is ignored by git; never commit it or the ZIP files.

## State

- Stages 0.1–0.7 done ([PLAN.md](PLAN.md)). 0.7.0 is the release candidate (sums in [RELEASE.md](RELEASE.md)). Browser results: [VALIDATION.md](VALIDATION.md).
- Store images are done (screenshots, 440×280 tile, 1400×560 marquee in `docs/extension/store/`).
- Firefox 162 checked: 17 of 17 scenarios (`extension/scripts/firefox-qa.js`, [VALIDATION.md](VALIDATION.md#firefox)).
- Branch `feat/extension-next` (after PR #36 was merged). Run lists: `content/run-list.js` (all selectors at its top).
- Not done: the Edge check of 0.7.0 (Edge would not start on this machine).
- Released on GitHub: `extension-v0.7.1` is the current one (https://github.com/ikooq/rundiff/releases/tag/extension-v0.7.1); `extension-v0.7.0` before it. Build the package from the exact commit you tag: changes to the shared `src/` modules change the package. Nothing in any store, no store account created. Store readiness: [STORES.md](STORES.md).

## Known limitations

- Public repositories only, anonymous API (60 requests an hour per IP, shared).
- The header button depends on GitHub's `PageHeader` markup; if GitHub changes it, the button disappears (the popup still works). `content/github.js` holds every selector.
- Chrome does not inject the content script into tabs that were open before install or update; those tabs need a reload. The old copy removes itself when it notices.
- The context menu and the keyboard command are covered by unit tests only.

## For agent №1 (optional proposals, nothing required)

1. Separate the rate-limit advice from the message in `src/github/client.js` (an `advice` field), so the extension does not strip "use the built-in demo" from the text.
2. Keep the URL parsing and formatting helpers the content script needs free of the demo-sample imports; the content script (about 94 KiB) would shrink.
3. When the branch is merged, a short "Browser extension" section in the main README could link to `extension/README.md` (owner's call; the main README was not changed).

## For the growth work

[GROWTH-KIT.md](GROWTH-KIT.md): what can and cannot be claimed, a demo script, screenshot sources.
