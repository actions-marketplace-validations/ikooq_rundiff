# Matrix check in the extension

Web app v0.25.0 warns when a job name hides matrix values that changed. For example, `dist (aarch64-apple-darwin)` moved from macos-14 to macos-15 under the same name. To tell, it reads each run's workflow file at the run's commit from `raw.githubusercontent.com`, for push, schedule, workflow_dispatch, and merge_group runs. Extension 0.4.0 did not do this. This note records how the extension does it from 0.5.0, and why.

## Options considered

| Option | Privacy | API cost | Permission / store effect | Value | If the person declines |
| --- | --- | --- | --- | --- | --- |
| 1. Optional host permission for `raw.githubusercontent.com`, asked at runtime | Same request as the web app | 0 | Adds an optional permission and a browser prompt. Technically unneeded: the host answers `Access-Control-Allow-Origin: *`, so a credential-free request works without it. | Full | Check skipped |
| 2. GitHub contents API (`/repos/…/contents/…?ref=sha`) on the existing host | Same | +1 request per distinct workflow file and commit: up to 6 more per history analysis, about 60% more of the 60-an-hour quota | None | Full, at the cost of fewer analyses an hour | — |
| 3. Web app only | Nothing new | 0 | None | Missing in the extension | — |
| 4. Opt-in setting; fetch the public host directly; add it to `connect-src` only | Same request as the web app; credential-free, no referrer | 0 | No new permission and no install prompt. The CSP and privacy policy name the host. | Full when on | Off by default: the analysis is exactly 0.4.0's |

## Choice: option 4

- **Setting.** Settings → **Matrix check**, off by default. The text says what is read, from where, and that it does not count against the API limit.
- **Request.** With it on, the worker uses the web app's own code, `src/github/workflow-file.js`, unchanged: a credential-free GET, a 1 MiB cap, a 10 s timeout, a per-commit cache, only the same-commit events, and any failure skipped silently. The file is parsed as data by `src/core/workflow-yaml.js` and never run.
- **Manifest.** No new permission. `connect-src` in the extension pages' CSP lists `https://raw.githubusercontent.com` next to `https://api.github.com`. The permission list and install warning are unchanged.
- **Privacy policy.** It names the host and the condition.
- **Claims.** The store text and README do not claim the extension has every analysis of the web app. With the setting off, the matrix warning is the one thing missing.

## Checked

- **Parity.** `node extension/scripts/parity.js` runs the web app's path (as in `src/main.js`) and the extension's on the same real runs, with API answers replayed from `gh api`.
  - ikooq/rundiff 49722476415 and nodejs/node 49684144908 (history and previous success), and rust-analyzer 49774290224 (history): identical with the check on and off. None of these runs has a hidden matrix change.
  - rust-analyzer 41367183126 (history and previous success): identical to the web app with the check on, including the warning on `dist (aarch64-apple-darwin)` and `dist (x86_64-apple-darwin)`, macos-14 → macos-15. With it off, the only difference is that warning.
- **Unit tests.** `test/extension/worker.test.js`: no workflow file is read while the check is off; with it on, both files are read without credentials and the warning names the changed runner.
