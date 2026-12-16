# Extension releases

Extension versions are independent of the web app's (`vX.Y.Z` tags belong to the app). Suggested tag form: `extension-vX.Y.Z`. Nothing below has been tagged or published.

## How to make a release

1. Raise `version` in `extension/manifest.json`.
2. `node extension/scripts/check.js && npm test`
3. `node extension/scripts/build.js && node extension/scripts/browser-qa.js && node extension/scripts/browser-qa.js --browser edge`
4. `node extension/scripts/package.js` → `extension/dist/rundiff-extension-chrome-<v>.zip`, `rundiff-extension-firefox-<v>.zip`, `SHA256SUMS.txt`. Run it twice; the sums must match (the packages are reproducible).
5. Add an entry below with the sums, then follow [PUBLISHING.md](PUBLISHING.md) with the owner's permission. Do not commit `dist/` or ZIP files.

## 0.4.0 — not released (branch `feat/browser-extension`)

First version: stages 0.1–0.4 of [PLAN.md](PLAN.md).

- Run, attempt, and job pages: "Analyze with RunDiff" button in the run header; panel above the run summary.
- Earlier runs (median of up to 5 successes, chart, largest changes, coverage), Previous success, Saved baseline with Swap and Clear.
- Failed runs: first observed failed job and step.
- Open full investigation, Copy share link, Copy Markdown; links only for repositories confirmed public.
- Popup for run pages, other pages, and pasted links; settings page; context menu on run links; optional keyboard command.
- Anonymous API access only; no requests before a click; permissions `storage`, `contextMenus`, hosts github.com and api.github.com.

Packages built from this branch on 2026-12-16 at the worker-port fix (Chrome ZIP 105.7 KiB, Firefox ZIP 105.8 KiB) (reproducible; two builds gave the same bytes):

```
60dbebfe31cf050de088472e20c9eb6a50a59126d80d4a04655bd110e043a821  rundiff-extension-chrome-0.4.0.zip
8529785aec39b62c8b77ac801d568aebbbf11c7c7a208e7c60a5feab6aaac711  rundiff-extension-firefox-0.4.0.zip
```

These sums change when any packaged file changes, including the `src/` modules copied into `lib/`; rebuild and record them again at release time.
