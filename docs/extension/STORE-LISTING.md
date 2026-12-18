# Store listing (draft)

Ready-to-paste text for the Chrome Web Store, Microsoft Edge Add-ons, and Firefox Add-ons. Nothing here has been submitted. Submitting needs the owner's accounts and permission (see [PUBLISHING.md](PUBLISHING.md)).

## Name

`RunDiff — GitHub Actions Inspector` (34 characters; fits Chrome's 75 and AMO's 50).

## Summary (manifest description, 98 characters; Chrome limit 132)

Compare GitHub Actions runs, investigate failures, and explore CI timing changes directly on GitHub.

## Category

Chrome: Developer Tools. Edge: Developer tools. Firefox: Other → "Web Development".

## Description

> RunDiff adds an "Analyze with RunDiff" button to GitHub Actions run pages of public repositories.
>
> Press it to see, on the page:
> • how long this run took against the median of up to five earlier successful runs of the same workflow and branch, with the difference in time and percent;
> • which jobs and steps changed the most;
> • for a failed run, the first failed job and step that GitHub reports — shown as the place to look first, never as a proven cause;
> • a small chart of those earlier runs, with a text version for screen readers.
>
> You can also compare with the previous successful run, or save any run as a baseline and compare other runs with it (the baseline is kept only until the browser closes).
>
> On an Actions run list, a workflow's page, or a pull request's Checks tab, a small toggle beside each GitHub Actions run lets you select one run to analyze, or two runs to compare. Checks from other CI services are left alone.
>
> Share the result: open the full investigation in the RunDiff web app, copy a share link, or copy a Markdown summary for an issue or pull request.
>
> Privacy: RunDiff reads public data from the GitHub API anonymously, only after you ask. Selecting runs requests nothing. It does not use your GitHub sign-in, cookies, or tokens, collects no analytics, and sends nothing to anyone else. It works on public repositories only.
>
> Open source (MIT): https://github.com/ikooq/rundiff
>
> RunDiff is not affiliated with or endorsed by GitHub. GitHub is a trademark of GitHub, Inc.

## Single purpose (Chrome privacy tab)

Analyze GitHub Actions runs of public repositories on their GitHub run pages: compare run timing with earlier runs and show the first observed failure.

## Permission justifications

| Item | Justification |
| --- | --- |
| Host `https://github.com/*` | Adds the "Analyze with RunDiff" button and the results panel to GitHub Actions run pages, and a select toggle beside each run on Actions run lists and a pull request's Checks tab; lets the toolbar popup read the address of a GitHub tab to know which run is open. On those pages it reads only run links and their labels; on other GitHub pages it adds nothing. |
| Host `https://api.github.com/*` | Reads public run, job, and workflow data from the GitHub REST API, anonymously (no cookies or tokens), only after the user asks for an analysis. |
| `storage` | Saves the user's four settings on the device, and one baseline run for the browser session only. |
| `contextMenus` | Adds "Save run as RunDiff baseline" and "Open run in RunDiff" to the right-click menu of GitHub Actions run links. |
| Remote code | No. All code is in the package; no remote scripts, `eval`, or dynamic imports. With the opt-in matrix check, workflow files are fetched from raw.githubusercontent.com and parsed as data (YAML text); nothing fetched is executed. |

## Data use (Chrome)

- Collects: none of the listed categories. (Run URLs are handled on the device and sent only to api.github.com to fetch public data the user asked for; nothing is sent to the developer.)
- Certify: not sold to third parties; not used or transferred for purposes unrelated to the single purpose; not used for creditworthiness or lending.
- Privacy policy URL: https://github.com/ikooq/rundiff/blob/main/extension/PRIVACY.md (valid after the branch is merged).

## Notes for reviewers (all stores)

> RunDiff needs no account and no sign-in. To test:
> 1. Open https://github.com/ikooq/rundiff/actions/runs/49722476415 (a public run) and press "Analyze with RunDiff" in the run header. The panel compares the run with earlier successful runs of the same workflow.
> 2. Open https://github.com/ikooq/rundiff/actions, press the small RunDiff toggle beside two runs, then "Compare" in the bar at the bottom of the window.
> 3. Open https://github.com/prettier/prettier/pull/20779/checks: toggles appear on GitHub Actions runs only, not on other CI services' checks.
> 4. The toolbar popup accepts a pasted run link on any page.
> Requests go only to api.github.com, without cookies or tokens (credentials: "omit"), and only after a click. The anonymous GitHub API allows 60 requests an hour per IP address; if a test hits that limit, the panel says when it resets. Source: https://github.com/ikooq/rundiff/tree/main/extension. Build: `node extension/scripts/build.js` (Node.js 20+, no dependencies); the build is reproducible and `node extension/scripts/package.js` prints the SHA-256 of each package.

## Firefox (AMO)

- `data_collection_permissions: { required: ["none"] }` is in the generated manifest.
- Source submission: required, because `content/content.js` is bundled and `lib/` is copied from `src/`. Upload a ZIP of the repository at the release tag; build steps: `node extension/scripts/build.js` (Node.js 20+, no dependencies), output `extension/dist/firefox`. The build is reproducible; reviewers can compare `SHA256SUMS.txt`.
- License: MIT.

## Images

| Asset | Size | Status |
| --- | --- | --- |
| Icon | 128×128 (artwork about 96×96 on a transparent margin) | `extension/icons/icon-128.png` |
| Screenshots | 1280×800, 5 | ready in [`store/`](store/), made by `node extension/scripts/store-screenshots.js` from real public runs (Chrome 159, signed out, 1600×1000 page captured at 0.8 scale; nothing edited) |
| Small promo tile | 440×280 | ready: [`store/promo-440x280.png`](store/promo-440x280.png), made by `node extension/scripts/promo-tile.js` (HTML and CSS rendered in headless Chrome; the chart is decorative, with no numbers; no GitHub logo) |
| Marquee | 1400×560 | ready: [`store/promo-1400x560.png`](store/promo-1400x560.png), made by `node extension/scripts/promo-tile.js --size marquee`; the right side is an unedited crop of `store/1-earlier-runs.png`, so regenerate the screenshots first |

Upload order and captions (captions are for the listing text, not drawn on the images):

1. `1-earlier-runs.png` — This run against the median of earlier successful runs, with the largest job and step changes.
2. `2-failed-run.png` — A failed run: the first observed failed job and step, next to the timing change.
3. `3-saved-baseline.png` — Save one run as a baseline and compare any other run with it.
4. `4-previous-success-dark.png` — Compare with the previous successful run; follows GitHub's dark theme.
5. `5-failed-run-dark.png` — The failed-run view in the dark theme.

Regenerate them after UI changes: `node extension/scripts/build.js && node extension/scripts/store-screenshots.js`. Screenshots must show real public runs; do not show GitHub's logo larger than it appears on the page, and do not add text implying GitHub endorsement.

## Support and links

- Homepage: https://github.com/ikooq/rundiff/tree/main/extension
- Support: https://github.com/ikooq/rundiff/issues
