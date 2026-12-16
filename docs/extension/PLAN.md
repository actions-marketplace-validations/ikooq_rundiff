# Extension plan

Versions of the extension are independent of the web app's versions.

| Stage | Scope | State |
| --- | --- | --- |
| 0.1 Integration | strict run-page detection; "Analyze with RunDiff" button in the run header; Turbo/SPA navigation and cleanup; popup for run pages, other pages, and pasted links | done, checked in Chrome |
| 0.2 In-page analysis | panel after an explicit click: this run, median, difference and %, coverage, largest changes, failure facts, warnings; Open full investigation, Compare with previous, Copy Markdown, Copy share link, Retry, Close; chart of up to 5 earlier runs + this run + median with a screen-reader summary | done, checked in Chrome |
| 0.3 Baseline | Set as baseline, Compare with saved baseline, Swap, Clear; warnings for a different repository, workflow, or branch; `storage.session` only | done, checked in Chrome |
| 0.4 Convenience | context menu on run links; command "Analyze the current run" (no default key); Escape closes the panel; settings page | done; menu and command are unit-tested only (native menus and shortcuts cannot be driven by the browser checks) |
| 0.5 Next (not started) | buttons on Actions run lists; RunDiff in the pull request Checks tab (experimental, behind a setting); Firefox checks for the remaining scenarios (clipboard, menu, shortcut, widths). Done meanwhile: a Firefox check of 12 scenarios; store screenshots and promo images | proposed |

## Not planned

- Private repositories or signing in with GitHub: the extension stays anonymous by design.
- Log downloads, artifact inspection, or re-running workflows.
- Any server, analytics, or account.

## Proposals for the core (agent №1)

None required: the extension uses `src/` modules as they are. Two small, optional improvements would help it:

1. `src/github/client.js` appends "Try again later or use the built-in demo or local JSON snapshots" to the rate-limit message. The extension strips the demo advice (`describeError` in `extension/background/analysis.js`). A field such as `error.advice` separate from `error.message` would avoid string surgery.
2. The content script bundle is about 94 KiB because the shared modules it imports (share, status, Markdown) also import the demo samples and snapshot code. Splitting the URL parsing and formatting it needs into modules without those imports would make it much smaller. The extension works either way.
