# Extension materials for the growth work

For the growth agent (`docs/growth/`, `docs/launch/`). Facts only; nothing here is published. Announcing the extension needs the owner's permission and, for stores, a published listing (see [PUBLISHING.md](PUBLISHING.md)).

## One line

RunDiff — GitHub Actions Inspector: press one button on a GitHub Actions run page to see how this run compares with earlier successful runs, and where a failed run first went wrong.

## What can be claimed (checked)

- Works on run, attempt, and job pages of public repositories on github.com, in Chrome 159 and Firefox 162 (0.7.0), and in Edge 159 (0.4.0); see VALIDATION.md.
- On Actions run lists and on a pull request's Checks tab: select one run, or two to compare, with a toggle beside each GitHub Actions run. Other CI services' checks get none. Selecting makes no request.
- Install: [INSTALL.md](INSTALL.md) (unpacked; no store yet). Download: GitHub Release [extension-v0.7.1](https://github.com/ikooq/rundiff/releases/tag/extension-v0.7.1), with SHA-256 sums.
- Zero API requests until the button is pressed; about 10 anonymous requests for one "Earlier runs" analysis.
- No sign-in, cookies, tokens, analytics, or third parties. Permissions: `storage`, `contextMenus`, github.com, api.github.com.
- Open source, MIT; the same analysis code as the web app. The matrix check (a warning when a job name hides matrix values that changed) is on in the web app and **opt-in** in the extension (Settings → Matrix check): it reads workflow files from raw.githubusercontent.com. With it on, the extension's results match the web app's on the checked runs; with it off, only that warning is missing.

## What must not be claimed

- Store availability in Firefox Add-ons (not signed or submitted). Firefox 162 passed 19 scenarios as a temporary add-on.
- "Works with any CI": only GitHub Actions runs get toggles on the Checks tab.
- Availability in any store (not submitted).
- Private repositories, GitHub Enterprise, or "root cause" detection: the extension shows the first observed failure, not a cause.
- Any affiliation with GitHub. Use "for GitHub Actions" or "on GitHub run pages", never GitHub's logo.

## Demo: run list (30 s, 0.5.0+)

1. Open `https://github.com/ikooq/rundiff/actions`. A small RunDiff toggle sits beside each run's "…" menu.
2. Select two runs. A bar at the bottom of the window names them and offers **Compare**; the older run is the baseline.
3. Press **Compare**: the panel opens above the list. **Swap** reverses the sides.
4. On a pull request with GitHub Actions and another CI service, open the **Checks** tab: only the Actions runs have a toggle.

## Demo scenario (60–90 s)

1. Open `https://github.com/ikooq/rundiff/actions`, then any recent "Checks" run. Point out the **Analyze with RunDiff** button next to the run's actions.
2. Press it. The panel appears above the run summary: this run, the median of earlier successes, the difference, and a small chart.
3. Switch to **Previous success**: the nearest earlier success only.
4. Press **Set as baseline**. Open another run from the list; press the button, then **Saved baseline**: the two runs side by side; **Swap** exchanges them.
5. Open a failed public run (for example a failed scheduled run in a large project). The panel shows **What failed first**: the job and step, with the note that it is where to look first, not a proven cause.
6. **Copy Markdown** and paste into an issue draft; **Open full investigation** opens the same result in the web app.

Record in a clean browser profile, signed out, with no other extensions visible. Use real public runs; do not edit numbers.

## Screenshots

Taken by `extension/scripts/browser-qa.js` from real public runs (Chrome, signed out, 1360 px wide). Paths are listed in [VALIDATION.md](VALIDATION.md). Store sizes (1280×800) still need to be cropped; see [STORE-LISTING.md](STORE-LISTING.md).

## Links for posts

- Source and install guide: https://github.com/ikooq/rundiff/tree/main/extension (after the branch is merged)
- Privacy: https://github.com/ikooq/rundiff/blob/main/extension/PRIVACY.md
- Web app: https://ikooq.github.io/rundiff/
