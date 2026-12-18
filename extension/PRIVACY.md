# RunDiff — GitHub Actions Inspector: privacy policy

Last updated: 2026-12-16. Applies to the browser extension in this folder, version 0.4.0 and later.

**Short version:** the extension collects nothing about you. It has no server, no account, no analytics, and no tracking. When you ask it to analyze a GitHub Actions run, it reads that run's public data from the GitHub API without signing in, shows the result on the page, and forgets it.

## What the extension reads

| What | When | Where it goes |
| --- | --- | --- |
| The address of the current tab, if it is on `github.com` | When a GitHub page loads or changes, and when you open the popup | Nowhere. It is used in your browser to decide whether the page is a workflow run. |
| Public run data from `api.github.com`: run, attempt, and job metadata, job and step names, times, and conclusions; the list of earlier successful runs of the same workflow; whether the repository is public | Only after you choose **Analyze**, **Compare with previous**, **Saved baseline**, or **Open in RunDiff** | Requested from GitHub directly by your browser, without cookies, without a token, and without a referrer. GitHub sees the request like any visit to its API and applies its own [privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). |
| Workflow files from `raw.githubusercontent.com`, only if you turn on **Matrix check** in the settings (off by default): the workflow file of each compared run, at that run's commit | Only during an analysis you started, and only while the setting is on | Requested directly by your browser, without cookies, without a token, and without a referrer. The text is read as data and never run. It does not count against the GitHub API limit. |

The extension never reads cookies, tokens, passwords, page contents, logs, or source code. It does not read private repositories: requests are anonymous, so GitHub answers them only for public repositories.

## What the extension sends

- To `api.github.com`: GET requests for public data, as above.
- To `raw.githubusercontent.com`: GET requests for workflow files, only while **Matrix check** is on.
- To the RunDiff web app (`https://ikooq.github.io/rundiff/`), only when you choose **Open full investigation**, **Open in RunDiff**, or copy a share link: the link contains the public run URL(s). Before a link is opened from the popup or the context menu, the extension asks GitHub anonymously whether the repository is public; if GitHub does not confirm it, no link is opened.
- To no one else. There are no third-party services, analytics, crash reports, or advertising.

## What the extension stores

| Data | Storage | How long | How to delete |
| --- | --- | --- | --- |
| Settings: show the header button, the first comparison, whether details start open | `storage.local`, on this device only | Until you change them or remove the extension | Change them on the settings page, or remove the extension |
| The saved baseline: one public run URL, its repository, run number, attempt, and, if it was analyzed, its workflow and branch names | `storage.session`, in memory | Until the browser closes | **Clear** in the panel or on the settings page, or close the browser |
| Analysis results and completed runs | Memory of the background worker | Until the browser stops the worker, usually after 30 seconds without use | Automatic |

No browsing history is kept. Nothing is synced to an account.

## Permissions and why

| Permission | Why |
| --- | --- |
| `https://github.com/*` | To add the **Analyze with RunDiff** button and panel on workflow run pages, and to let the popup see whether the current GitHub tab is a run page. The content script does nothing on other GitHub pages except notice navigation. |
| `https://api.github.com/*` | To read public run data, anonymously, after you ask. |
| `storage` | To keep your settings on this device and the baseline for this browser session. |
| `contextMenus` | To offer **Save run as RunDiff baseline** and **Open run in RunDiff** when you right-click a link to a workflow run on GitHub. |

The extension does not ask for access to all websites, tabs, history, cookies, downloads, or web requests.

## Children, sale of data, and changes

The extension does not collect personal data, so it has none to sell, share, or use for advertising or credit decisions. Any change to this policy will be made in this file in the public repository, with its date.

## Contact

Questions or problems: [open an issue](https://github.com/ikooq/rundiff/issues/new?labels=extension) in the public repository. RunDiff is an independent open-source project and is not affiliated with or endorsed by GitHub.
