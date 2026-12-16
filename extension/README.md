# RunDiff — GitHub Actions Inspector

A browser extension that brings [RunDiff](https://ikooq.github.io/rundiff/) to GitHub. Open a public GitHub Actions run, press **Analyze with RunDiff**, and see how this run compares with earlier successful runs of the same workflow and branch, without leaving GitHub. On Actions run lists and on a pull request's Checks tab, select one run, or two to compare them.

**Install:** [docs/extension/INSTALL.md](../docs/extension/INSTALL.md) (Chrome, Edge, Firefox; not in any store yet).

Not affiliated with GitHub. GitHub is a trademark of GitHub, Inc.

## What it is

RunDiff compares GitHub Actions runs: total time, the jobs and steps that changed, and for a failed run the first failed job and step it observed. The web app does this from a pasted link. The extension does the same on the run page itself:

- a button in the run header, added only on run, attempt, and job pages;
- a small select toggle beside each run on Actions run lists, workflow pages, and a pull request's Checks tab, with one floating bar of actions once a run is selected;
- a panel above the run summary (or above the list), filled only after you ask;
- links to the full investigation in the web app, for public repositories only.

It reads public data from the GitHub API anonymously. It never uses your GitHub sign-in, cookies, or tokens.

## Features

- **Earlier runs.** This run against the median of up to 5 earlier successful runs of the same workflow and branch: this run, the median, the difference in time and percent, how many runs had timing, the largest job and step changes, and a small chart of those runs with a text version for screen readers. Missing timing is shown as unknown, never as zero.
- **Previous success.** This run against the last successful run before it.
- **Saved baseline.** Save any run as a baseline, then compare other runs with it; swap the two sides; clear it. Warnings appear when the workflow, branch, or repository differs. The baseline is kept only for the browser session.
- **Failed runs.** The first failed job and step that GitHub reports, labelled as observed, never as a proven cause.
- **Share.** Open the full investigation in the web app, copy a share link, or copy a Markdown summary for an issue or pull request.
- **Run lists and pull request checks.** On `/owner/repo/actions`, a workflow's page, and `/owner/repo/pull/N/checks`: select one run for **Analyze**, **Previous success**, **Saved baseline**, or **Set as baseline**; select two for **Compare** (the older run is the baseline; **Swap** reverses it). Only GitHub Actions runs get a toggle; other CI services' checks are left alone. Selecting requests nothing, and no run is analyzed in the background.
- **Matrix check (opt-in).** As in the web app, warn when a job name hides matrix values that changed, such as its runner. Off by default; when on, it reads each run's workflow file from raw.githubusercontent.com ([MATRIX-CHECK.md](../docs/extension/MATRIX-CHECK.md)).
- **Popup.** On a run page: analyze, compare with the previous success, or open the run in the web app. Elsewhere: paste a public run link and see the result in the popup.
- **Settings.** Show or hide RunDiff on GitHub's pages, choose the default comparison, expand details by default, turn on the matrix check, and clear the saved baseline. The settings page and the popup explain where RunDiff works and how to try it; nothing opens by itself after install.
- **Context menu** on run links: save the run as the baseline, or open it in RunDiff.
- **Keyboard.** Every control is reachable with Tab; Escape closes the panel and returns focus to the button. A shortcut for "Analyze the current run" can be set in the browser's extension shortcuts page.
- Light and dark themes follow GitHub; high contrast (forced colors) and reduced motion are supported.

## Screenshots

From the browser checks on real public runs (Chrome, signed out):

![The RunDiff panel on a GitHub Actions run page, comparing the run with the median of five earlier successful runs](../docs/extension/images/chrome-06-history-light.png)

![A failed run with the first failed job and step](../docs/extension/images/chrome-17-failed.png)

More, with dark theme, baseline, popup, and a narrow window: [docs/extension/VALIDATION.md](../docs/extension/VALIDATION.md#screenshots).

## Installation

See [docs/extension/INSTALL.md](../docs/extension/INSTALL.md): Chrome, Edge, and Firefox, plus how to update, remove, and troubleshoot. In short: `node extension/scripts/build.js`, then load `extension/dist/chromium` with **Load unpacked** (Chrome, Edge) or `extension/dist/firefox/manifest.json` as a temporary add-on (Firefox).

### Установка без магазина (кратко, для владельца)

1. В корне репозитория выполните `node extension/scripts/build.js`.
2. Chrome: откройте `chrome://extensions`, включите «Режим разработчика», нажмите «Загрузить распакованное расширение» и выберите папку `extension\dist\chromium`. Указывайте именно папку: ZIP-файл Chrome так не устанавливает.
3. Edge: то же самое на странице `edge://extensions` («Режим разработчика» → «Загрузить распакованное»).
4. Откройте любой запуск публичного репозитория, например `https://github.com/ikooq/rundiff/actions/runs/49722476415`, и нажмите «Analyze with RunDiff» в шапке. В списке `https://github.com/ikooq/rundiff/actions` выберите два запуска переключателями рядом с ними и нажмите «Compare».
5. После `git pull` и новой сборки нажмите «Обновить» у расширения на странице расширений и перезагрузите вкладку GitHub.

## Build

```
node extension/scripts/build.js      # extension/dist/chromium and extension/dist/firefox
node extension/scripts/check.js      # syntax, manifests, permissions, packaged files
node extension/scripts/package.js    # store ZIP files and SHA256SUMS.txt in extension/dist
```

The build copies only the files the manifest needs, bundles the content script into one classic script, maps the shared app modules from `src/` into `lib/`, and refuses remote code, `eval`, and HTML injection. Packages are reproducible: the same sources give the same bytes and the same SHA-256.

## Usage

1. Open a run of a public repository on github.com, for example `https://github.com/owner/repo/actions/runs/123`.
2. Press **Analyze with RunDiff** in the run header. Nothing is requested before this.
3. Switch between **Earlier runs**, **Previous success**, and **Saved baseline** at the top of the panel.
4. Use **Open full investigation** for the web app, or copy a Markdown summary or a share link.

## Supported pages

| Page | Button | Panel |
| --- | --- | --- |
| `github.com/<owner>/<repo>/actions/runs/<id>` (summary) | yes | above the run summary |
| `…/runs/<id>/attempts/<n>` | yes | above the run summary |
| `…/runs/<id>/job/<id>` | yes | at the top of the job page |
| `…/runs/<id>/workflow`, `…/usage` | yes | floating panel |
| `…/actions`, `…/actions/workflows/<file>` (run lists) | a toggle per run | above the list |
| `…/pull/<n>/checks` | a toggle per GitHub Actions run | above the checks |
| Other pull request tabs, other GitHub pages | no | popup only |
| Other sites | the extension does not run there | popup only |

GitHub Enterprise Server and other hosts are not supported.

## Permissions

| Permission | Why |
| --- | --- |
| `https://github.com/*` | Add the button and panel to run pages, and let the popup read the address of a GitHub tab. |
| `https://api.github.com/*` | Read public run, job, and workflow data, anonymously, after you ask. |
| `storage` | Keep your settings (`storage.local`) and the saved baseline for the browser session (`storage.session`). |
| `contextMenus` | The two items on run links. |

There is no access to other sites, cookies, history, downloads, other tabs, or network interception.

## Privacy

See [PRIVACY.md](PRIVACY.md). In short: no analytics, no accounts, no data sent anywhere but the public GitHub API, and only after you ask. Links to the web app are offered only after the repository is confirmed public.

## Limitations

- Public repositories only. A private run, or one you can see only when signed in, is reported as not found or not public; the extension does not use your sign-in to get around that.
- The anonymous GitHub API allows 60 requests an hour per IP address, shared with everything else on your network. One "Earlier runs" analysis of a small workflow used 10 in the checks; larger workflows need more. When the limit is reached, the panel says when it resets.
- Timing comes from GitHub's job and step times. Queued time and runner start-up are not separated.
- The page button and the list toggles depend on GitHub's markup. When GitHub changes it, they may be missing until the extension is updated; the popup keeps working.
- The pull request **Conversation** tab is not decorated; use the Checks tab.
- Firefox was checked in Firefox 162 on Windows: 17 scenarios, including the clipboard, context menu, shortcut, in-page navigation, and narrow widths (see docs/extension/VALIDATION.md). It is not signed by Mozilla yet, so it installs only as a temporary add-on.

## Troubleshooting

- **No button on a run page, or no toggles on a list:** reload the tab after installing or updating the extension; check that **Show RunDiff on GitHub** is on in the settings; use the popup meanwhile.
- **"Rate limit reached":** wait until the reset time shown, or try from another network.
- **"Run not found or not public":** the repository is private, the run was deleted, or the link is wrong.
- **"The analysis was interrupted":** the browser stopped the extension's background worker; press **Retry**.
- **"The extension is not available":** the extension was updated or turned off; reload the tab.

## Development

```
extension/
  manifest.json           Manifest V3 (Chromium); the Firefox manifest is generated
  background/             service worker: messages, analysis, baseline, menus
  content/                content script: page detection, button, run-list toggles, panel placement
  popup/, options/        toolbar popup and settings page
  shared/                 URL rules, message schemas, view model, rendering, panel
  styles/panel.css        panel styles (inlined into the content script)
  scripts/                build, check, package, browser checks
```

The analysis itself reuses the web app's modules in `src/` (API client, history, comparison, investigation, Markdown, share links) unchanged. Architecture and security notes: [docs/extension](../docs/extension/).

## Testing

```
node --test "test/extension/*.test.js"    # extension unit tests
npm test                                  # all tests, app included
node extension/scripts/browser-qa.js      # 35 browser scenarios in a temporary Chrome profile
node extension/scripts/browser-qa.js --browser edge
node extension/scripts/run-list-qa.js     # run lists and pull request Checks tab (add --browser edge)
node extension/scripts/parity.js          # same runs through the web app's path and the extension's
```

`browser-qa.js` starts Chrome or Edge with a new temporary profile, loads `extension/dist/chromium`, and drives real GitHub pages. The extension's API requests are answered with the same requests made through the GitHub CLI (`gh`) and cached, so repeated checks do not spend the anonymous quota; the requests the extension sends are still checked for cookies and tokens. Results go to `report.json` with screenshots.

## License

MIT, as the rest of the repository: [LICENSE](../LICENSE).

## Main repository

[github.com/ikooq/rundiff](https://github.com/ikooq/rundiff) · web app [ikooq.github.io/rundiff](https://ikooq.github.io/rundiff/) · [issues](https://github.com/ikooq/rundiff/issues)
