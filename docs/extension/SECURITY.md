# Extension security

What the extension may do, what it must never do, and where each rule is enforced. A change that weakens any line here needs a review by the repository owner.

## Threat model

| Who | Could try to | Defence |
| --- | --- | --- |
| A GitHub page or a script on it (including text in run, job, step, workflow, branch names) | inject HTML or script into the panel | Panel in a **closed** shadow root; DOM built with `createElement` + `textContent` only (`shared/render.js`); the build refuses `innerHTML`/`outerHTML` assignment, `insertAdjacentHTML`, `document.write`, inline `on*` handlers. |
| The same page | make the extension request an arbitrary URL, or a private resource | The page cannot talk to the worker: it has no access to `chrome.runtime` and the worker accepts ports and messages only from its own content script (top frame of `https://github.com/`) or its own pages (`background/senders.js`). Every message is validated against a fixed list of operations and schemas (`shared/messages.js`); a URL must be a canonical `https://github.com/<owner>/<repo>/actions/runs/<id>[/attempts/<n>]` link. The worker builds API paths itself. |
| Another extension | send messages to the worker | `onMessageExternal` / `onConnectExternal` are not used; `externally_connectable` is not declared; sender ID is checked. |
| A link in the panel | open a phishing or `javascript:` URL | `safeLink` allows only `https://github.com/…` and the web app's own origin; links get `rel="noopener noreferrer"`. |
| The API response | be huge or malformed | The app's parser validates fields; results over 256 KiB are refused before they reach a page; strings are capped. |
| A private repository | leak through share links or the public web app | `app:open` and the context-menu "Open in RunDiff" first ask `GET /repos/{owner}/{repo}` anonymously and require `private === false`. Analyses run anonymously, so a private run simply fails as "not found or not public"; no link is built from a failed analysis. |

## Never

- Read GitHub cookies, tokens, local storage, or page content beyond `location.href` and the header/summary elements it attaches to.
- Send credentials: every API request uses `credentials: 'omit'`, `referrerPolicy: 'no-referrer'`, and no `Authorization` header (`src/github/client.js`). The browser checks (`scripts/browser-qa.js`) record any request with a cookie or token header; there were none.
- Intercept or modify requests (no `webRequest`, `declarativeNetRequest`).
- Run remote code: no CDN, Pages, or raw.githubusercontent scripts; no dynamic `import()`, `eval`, `new Function`; extension page CSP `script-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; connect-src https://api.github.com`.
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

## Reporting a problem

Open an issue at https://github.com/ikooq/rundiff/issues. For something that should not be public, use GitHub's private vulnerability reporting on the repository if it is enabled, or contact the owner through their GitHub profile.
