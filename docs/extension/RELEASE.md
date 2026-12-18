# Extension releases

Extension versions are independent of the web app's (`vX.Y.Z` tags belong to the app). Tag form: `extension-vX.Y.Z`. Released on GitHub: 0.7.0, 0.7.1. Nothing has been published in a store.

## How to make a release

1. Raise `version` in `extension/manifest.json`.
2. `node extension/scripts/check.js && npm test`
3. `node extension/scripts/build.js && node extension/scripts/browser-qa.js && node extension/scripts/run-list-qa.js`, the same two with `--browser edge`, and `node extension/scripts/firefox-qa.js --firefox <path>` (live API, about 41 requests)
4. `node extension/scripts/package.js` → `extension/dist/rundiff-extension-chrome-<v>.zip`, `rundiff-extension-firefox-<v>.zip`, `SHA256SUMS.txt`. Run it twice; the sums must match (the packages are reproducible).
5. Add an entry below with the sums, then follow [PUBLISHING.md](PUBLISHING.md) with the owner's permission. Do not commit `dist/` or ZIP files.

## 0.7.1 — released on GitHub (tag `extension-v0.7.1` on `72d6d50`)

**GitHub Release:** https://github.com/ikooq/rundiff/releases/tag/extension-v0.7.1, published 2026-12-18. Not marked Latest; the web app's release keeps that place. Files built from `72d6d50` in a clean checkout. After the upload, they were downloaded from the release and checked with `sha256sum -c`: both OK.

```
ae64620b3353928c2d9532e3adfdfd278723499014bd9566bb42c2580e7e2e54  rundiff-extension-chrome-0.7.1.zip   (133.0 KiB, 46 files)
4b725f4d947be11637cbcf55a0d77a5416c924544886a572c8832ae32e84c0c0  rundiff-extension-firefox-0.7.1.zip  (133.0 KiB, 46 files)
```

The extension's own code is the same as 0.7.0. The files differ because the extension bundles shared `src/` modules from the web app:
- PR #43 (`586a79d`, one analysis path for the web app and the Action): `client.js` changed, `errors.js` and `run-url.js` were added, and others changed.
- Later `main` changes up to `72d6d50`: `format.js` and `markdown.js`, among others.

For that reason the version was raised from 0.7.0 rather than publishing other bytes under a used number. Sums recorded earlier for 0.7.1 (45 files, from `586a79d`) were never published; they are superseded by the ones above.

**Lesson for the next release:** any change to the shared `src/` modules in `main` changes the extension's package. Build the package from the exact commit being tagged, check it, and only then tag.

## 0.7.0 — released on GitHub (tag `extension-v0.7.0` on `a2638d2`)

**GitHub Release:** https://github.com/ikooq/rundiff/releases/tag/extension-v0.7.0, published 2026-12-17. It is not marked Latest, so the web app's release keeps that place. Files: the two ZIPs below and `SHA256SUMS.txt`, built from `a2638d2`. After the upload, the files were downloaded from the release and checked with `sha256sum -c`: both OK. Not submitted to any store.

The candidate was built twice from `28e8481` (Node 22.22.2, Windows 11), with the same bytes both times:

```
34b477f817a33da7346bcb2ddde5856c468b35437df05ee58d39244695a0f294  rundiff-extension-chrome-0.7.0.zip   (128.8 KiB, 43 files)
a393a77d0f622d1cb0338b37c3b3e12af16d9721b22058db16f81fb3424bcae1  rundiff-extension-firefox-0.7.0.zip  (128.9 KiB, 43 files)
```

Later commits on the branch change only docs and test scripts. Those files are not packaged, so the sums stay the same; `package.js` prints them again to confirm.

**Merged into `main`** as `a2638d2` (PR #41, 2026-12-16). Rebuilt from `a2638d2`, twice, with the same bytes: the sums above, unchanged. `main` had not changed the shared `src/` modules since `28e8481`, so the tag `extension-v0.7.0` went on `a2638d2` with these files.

What changed since 0.4.0:
- **0.5.0** — toggles on Actions run lists and workflow pages: select one run (Analyze, Previous success, Saved baseline, Set as baseline) or two (Compare, Swap). Opt-in matrix check (Settings), reading workflow files from raw.githubusercontent.com as data.
- **0.6.0** — the same toggles on a pull request's Checks tab, on GitHub Actions runs only.
- **0.7.0** — a first-use guide in the popup (closed until asked) and the settings page; a settings label that names everything it controls; a contrast fix for the toggle; no horizontal scrolling in the popup.

0.5.0 and 0.6.0 were steps on the branch. Each was built and checked but never published, and no package carries those numbers outside this branch. 0.7.0 is the first candidate after 0.4.0, which is not to be published ([below](#040-after-the-merge--why-main-gives-different-bytes)).

### GitHub Release

Done, with the owner's go-ahead: tag `extension-v0.7.0` on `a2638d2`. Both API calls answered HTTP 500, but each one had taken effect. The release was checked after each error rather than retried blindly, so there is no duplicate. Kept below: the plan it followed.

- Tag: `extension-v0.7.0` (separate from the app's `vX.Y.Z` tags; existing tags are never moved).
- Title: `RunDiff extension 0.7.0`
- Files: the two ZIPs and `SHA256SUMS.txt` from `node extension/scripts/package.js`.
- Notes:

> Browser extension for GitHub Actions run pages, run lists, and a pull request's Checks tab. Not in any store yet: install it unpacked ([docs/extension/INSTALL.md](INSTALL.md)). Chrome and Edge: unzip `rundiff-extension-chrome-0.7.0.zip` and choose **Load unpacked**. Firefox: `about:debugging` → **Load Temporary Add-on** (unsigned, removed when Firefox closes).
>
> Public repositories only; anonymous GitHub API (60 requests an hour per IP); no sign-in, cookies, tokens, or analytics. Checked in Chrome 159 and Firefox 162 (see VALIDATION.md); Edge 159 was last checked with 0.4.0.
>
> SHA-256: see `SHA256SUMS.txt`.

## 0.4.0 after the merge — why main gives different bytes

0.4.0 was never published, tagged, or uploaded. Its sums above came from branch head `4a24e4a`. Rebuilt from main `ea82ff5` (Node 22.22.2, Windows 11), twice with the same bytes:

```
bf301e40fa23c3d62b078ef9bb1826f4010d241e91c7f87eb4c9e7727124d8f5  rundiff-extension-chrome-0.4.0.zip   (107.6 KiB, 40 files)
59cb1ffaadb6fb1e2ad764ab1fa2f95ba698ab1a91109362a8f31ebe2ebc688d  rundiff-extension-firefox-0.4.0.zip  (107.7 KiB, 40 files)
```

Cause, checked file by file, by unpacking both builds:
- Same 40 file names. `extension/` did not change between `4a24e4a` and `ea82ff5`.
- 7 files differ. Six are shared modules copied from `src/`, each byte-identical to `src/` at its commit: `lib/core/compare.js`, `lib/core/history.js`, `lib/core/investigation.js`, `lib/github/client.js`, `lib/github/snapshot.js`, `lib/ui/summary.js`. The web app changed them for v0.25.0 (matrix detection and snapshot fields `headSha` and `workflowPath`). The seventh, `content/content.js`, bundles `snapshot.js`.
- No line-ending differences: the packaged files have no CR characters. Same Node version; the packager fixes file order, times, and permissions.

So the same version number would name two different archives. Neither is published. The next release candidate is **0.5.0**; 0.4.0 is not to be published.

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
