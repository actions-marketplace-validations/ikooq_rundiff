# Extension security

What the extension may do, what it must never do, and where each rule is enforced. A change that weakens any line here needs a review by the repository owner.

## Threat model

| Who | Could try to | Defence |
| --- | --- | --- |
| A GitHub page or a script on it (including text in run, job, step, workflow, branch names) | inject HTML or script into the panel | Panel in a **closed** shadow root; DOM built with `createElement` + `textContent` only (`shared/render.js`); the build refuses `innerHTML`/`outerHTML` assignment, `insertAdjacentHTML`, `document.write`, inline `on*` handlers. |
| The same page | make the extension request an arbitrary URL, or a private resource | The page cannot talk to the worker: it has no access to `chrome.runtime` and the worker accepts ports and messages only from its own content script (top frame of `https://github.com/`) or its own pages (`background/senders.js`). Every message is validated against a fixed list of operations and schemas (`shared/messages.js`); a URL must be a canonical `https://github.com/<owner>/<repo>/actions/runs/<id>[/attempts/<n>]` link. The worker builds API paths itself. |
| The same page, on a run list or Checks tab | plant a fake row so the extension acts on a URL it chooses | A row counts only when its title link classifies as a canonical run summary link (`shared/urls.js`), on the Checks tab only in the pull request's own repository; labels are read with `textContent`, capped, and shown with `textContent` or `setAttribute`. Selecting requests nothing; an analysis starts only from the bar's buttons, which sit in a closed shadow root the page cannot reach. The worst case is an anonymous analysis of another public run, which the person sees named in the bar first. |
| Another extension | send messages to the worker | `onMessageExternal` / `onConnectExternal` are not used; `externally_connectable` is not declared; sender ID is checked. |
| A link in the panel | open a phishing or `javascript:` URL | `safeLink` allows only `https://github.com/…` and the web app's own origin; links get `rel="noopener noreferrer"`. |
| The API response | be huge or malformed | The app's parser validates fields; results over 256 KiB are refused before they reach a page; strings are capped. |
| A private repository | leak through share links or the public web app | `app:open` and the context-menu "Open in RunDiff" first ask `GET /repos/{owner}/{repo}` anonymously and require `private === false`. Analyses run anonymously, so a private run simply fails as "not found or not public"; no link is built from a failed analysis. |

## Never

- Read GitHub cookies, tokens, local storage, or page content beyond `location.href`, the header/summary elements it attaches to, and, on run lists and the Checks tab, each run's link, number, workflow name, and title.
- Send credentials: every API request uses `credentials: 'omit'`, `referrerPolicy: 'no-referrer'`, and no `Authorization` header (`src/github/client.js`). The browser checks (`scripts/browser-qa.js`) record any request with a cookie or token header; there were none.
- Intercept or modify requests (no `webRequest`, `declarativeNetRequest`).
- Run remote code: no CDN, Pages, or raw.githubusercontent scripts; no dynamic `import()`, `eval`, `new Function`; extension page CSP `script-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; connect-src https://api.github.com https://raw.githubusercontent.com` (the second only for the opt-in matrix check, as data).
- Download logs or artifacts, or run anything from a workflow.
- Collect analytics, history, or identifiers; send anything to a third party.
- Request anything before the person asks for an analysis. A page load costs zero API requests (checked in the browser, scenario 5).

## Permissions

`storage`, `contextMenus`, host access to `https://github.com/*` and `https://api.github.com/*`. Not requested: `<all_urls>`, `tabs`, `activeTab`, `scripting`, `cookies`, `history`, `downloads`, `webRequest`, `clipboardRead`, `clipboardWrite` (copying uses `navigator.clipboard.writeText` after a click; if the browser refuses, a read-only text area is shown).

Network reach beyond the permissions: the extension pages' CSP allows `connect-src https://raw.githubusercontent.com` for the opt-in matrix check. That host serves public files to any site (`Access-Control-Allow-Origin: *`), so no permission is involved. The request is credential-free, capped at 1 MiB and 10 s, and its text is parsed as data, never run ([MATRIX-CHECK.md](MATRIX-CHECK.md)).

The brief listed `activeTab` and `scripting` as allowed. They are not needed: the content script is declared for github.com, and the popup reads a GitHub tab's address through the github.com host permission. Leaving them out is narrower.

## Storage

| Area | Key | Content | Lifetime |
| --- | --- | --- | --- |
| `storage.local` | `preferences` | `showButton`, `defaultMode`, `expandDetails` | until changed or the extension is removed |
| `storage.session` | `baseline` | URL, repository, run ID, attempt, workflow name, branch, saved time of one run | until the browser closes |

Worker memory: up to 12 analysed runs, 50 recently analysed run labels, 50 repository names confirmed public. Lost when the worker stops.

## Enforcement points

- `extension/scripts/build.js`: allowed permissions and hosts, manifest checks, forbidden-pattern scan of every packaged file, a scan for secrets and personal paths.
- `extension/scripts/check.js`: both manifests, packaged-file list (no tests, docs, scripts, maps, dotfiles), icon sizes, every permission explained in `PRIVACY.md`.
- `test/extension/messages.test.js`, `worker.test.js`: schemas, sender rules, the public check before `app:open`, menu handling.
- `extension/scripts/browser-qa.js`: request log (hosts, method, credential headers) in a real browser.

## Review for 0.7.0 (2026-12-16)

Checked against the brief's list. Method: the built package (`extension/dist/chromium`), not only the sources.

| Rule | Result | Evidence |
| --- | --- | --- |
| No `<all_urls>`, `cookies`, `history`, `clipboardRead`, `tabs` | none requested | manifest: `storage`, `contextMenus`; hosts github.com, api.github.com; `check.js` fails on any other permission |
| No tracking libraries, no remote code | none | no third-party file in the package; no `eval`, `new Function`, `import()`, `importScripts`; the only network origins in the code are api.github.com, raw.githubusercontent.com (data), github.com and ikooq.github.io (links) |
| No history collection | none | the worker keeps up to 12 results and 50 labels in memory only; nothing about visited pages is stored |
| Tokens and cookies | never read or sent | `credentials: 'omit'`, no `Authorization`; browser checks: 113 requests in Chrome, 0 with credentials; 0 non-API |
| Web page cannot start privileged requests | holds | no `externally_connectable`, no `web_accessible_resources`, no `window` message listener; worker checks sender ID, frame, and URL; messages are schema-checked; run URLs canonical only |
| Content inserted into GitHub | only closed shadow roots | the build refuses `innerHTML` and similar; hosts carry `data-rundiff` and are removed on navigation |

Nothing in this review needed a code change.

## Reporting a problem

Open an issue at https://github.com/ikooq/rundiff/issues. For something that should not be public, use GitHub's private vulnerability reporting on the repository if it is enabled, or contact the owner through their GitHub profile.
