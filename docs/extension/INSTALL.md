# Install RunDiff — GitHub Actions Inspector

The extension is **not in any store yet**. Until it is, install it from a build of this repository. It works in Chrome, Edge, and Firefox (as a temporary add-on), on public repositories on github.com.

![The RunDiff panel on a GitHub Actions run page](images/chrome-06-history-light.png)

## What you get

- **Run and job pages:** an **Analyze with RunDiff** button in the run header. The panel compares the run with earlier successful runs of the same workflow and branch, with the previous success, or with a baseline you saved, and shows where a failed run first failed.
- **Actions run lists and workflow pages:** a small RunDiff toggle beside each run. Select one run for its actions, or two runs to compare them.
- **A pull request's Checks tab:** the same toggle on each GitHub Actions run. Checks from other CI services get none.
- **Toolbar button:** paste a public run link anywhere. **Right-click** a run link to save it as a baseline or open it in the RunDiff web app.

Nothing is read from GitHub until you choose an action. See [Permissions](#permissions) and the [privacy policy](../../extension/PRIVACY.md).

## Download, or build

**Download:** the [GitHub Release extension-v0.7.1](https://github.com/ikooq/rundiff/releases/tag/extension-v0.7.1) has `rundiff-extension-chrome-0.7.1.zip` (Chrome, Edge), `rundiff-extension-firefox-0.7.1.zip` (Firefox), and `SHA256SUMS.txt`. Unzip the file for your browser and load the unzipped folder as described below, in place of `extension/dist/chromium` or `extension/dist/firefox`.

**Build:** you need Node.js 20 or newer. There are no dependencies to install.

```
git clone https://github.com/ikooq/rundiff.git
cd rundiff
node extension/scripts/build.js
```

This writes `extension/dist/chromium` (Chrome and Edge) and `extension/dist/firefox`.

## Chrome

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Choose **Load unpacked** and select the folder `extension/dist/chromium`. Chrome loads a folder; it does not install the ZIP files from `package.js` this way.
4. Optional: pin RunDiff from the puzzle-piece menu. To set a shortcut for "Analyze the current run", open `chrome://extensions/shortcuts`.

## Edge

1. Open `edge://extensions`.
2. Turn on **Developer mode** (left menu).
3. Choose **Load unpacked** and select `extension/dist/chromium`.
4. Shortcuts: `edge://extensions/shortcuts`.

## Firefox (temporary add-on)

1. Open `about:debugging#/runtime/this-firefox`.
2. Choose **Load Temporary Add-on…** and select `extension/dist/firefox/manifest.json`.
3. A temporary add-on stays until Firefox closes. A permanent install needs a version signed by Mozilla, which does not exist yet.

Checked in Firefox 162 on Windows; Firefox 140 or newer is required.

## Try it

1. Open an example run: https://github.com/ikooq/rundiff/actions/runs/49722476415
2. Press **Analyze with RunDiff** in the run header.
3. Open https://github.com/ikooq/rundiff/actions, select two runs with the toggles beside them, and press **Compare** in the bar at the bottom of the window.

No run at hand, or no network? The web app has an [offline example](https://ikooq.github.io/rundiff/?demo=slowdown) that makes no request.

## Update

1. `git pull`, then `node extension/scripts/build.js`.
2. On the extensions page, press the reload button on RunDiff (Chrome, Edge), or **Reload** in `about:debugging` (Firefox).
3. Reload open GitHub tabs. A tab that was open before the update keeps the old page script until it is reloaded; that copy removes itself when it notices the update.

## Remove

- Chrome or Edge: **Remove** on the extensions page.
- Firefox: **Remove** in `about:debugging`, or close Firefox (temporary add-on).

Removing deletes the settings. The saved baseline is kept only for the browser session in any case. Nothing is stored anywhere else.

## Permissions

| Permission | Why |
| --- | --- |
| `https://github.com/*` | Show the button, the toggles, and the panel on GitHub, and let the popup read the address of a GitHub tab. |
| `https://api.github.com/*` | Read public run data, anonymously, only after you choose an action. |
| `storage` | Your settings on this device, and the baseline for this browser session. |
| `contextMenus` | "Save run as RunDiff baseline" and "Open run in RunDiff" on run links. |

There is no access to other sites, tabs, history, cookies, downloads, or the clipboard's contents. With the opt-in **Matrix check** setting, an analysis also reads each run's workflow file from `raw.githubusercontent.com`, anonymously. That needs no permission, because GitHub serves those files to any site.

## Limits

- Public repositories on github.com only. The extension never uses your GitHub sign-in, so a private run reads as "not found or not public". GitHub Enterprise is not supported.
- The anonymous GitHub API allows 60 requests an hour per network address, shared with everything else on that network. When the limit is reached, the panel says when it resets.
- Timing comes from GitHub's job and step times. A difference in time does not establish its cause.
- The button and toggles depend on GitHub's page markup. If GitHub changes it, they may be missing until the extension is updated. The toolbar button keeps working.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| No button on a run page, or no toggles on a list | Reload the tab. In RunDiff's settings, check that **Show RunDiff on GitHub** is on. The toolbar button works meanwhile. |
| "GitHub API limit reached" | Wait until the reset time shown, or use another network. **Previous success** needs fewer requests than **Earlier runs**. |
| "Run not found or not public" | The repository is private, the run was deleted, or the link is wrong. |
| "The analysis was interrupted" | The browser stopped the extension's background worker. Press **Retry**. |
| "The extension is not available" | The extension was updated or turned off. Reload the tab. |
| Firefox: the add-on is gone | Temporary add-ons are removed when Firefox closes. Load it again. |

## Feedback

Report a problem or suggest something: https://github.com/ikooq/rundiff/issues/new?labels=extension. Include the browser and version, the page address (public runs only), and what you expected.
