# Extension architecture

RunDiff — GitHub Actions Inspector is a Manifest V3 extension in `extension/`. It has no dependencies and no build tool beyond Node.js scripts in `extension/scripts/`. The analysis reuses the web app's modules in `src/` unchanged; the build copies them into the package as `lib/`.

## Parts

```
 github.com tab                          extension
 ┌──────────────────────────┐            ┌────────────────────────────────────┐
 │ content script           │  port      │ service worker (background)        │
 │  content/main.js         │──────────▶ │  background/service-worker.js      │
 │  - page detection        │  start /   │  - sender and schema checks        │
 │  - button in the header  │  cancel    │  - analysis.js → src/ modules      │──▶ api.github.com
 │  - panel (closed shadow) │◀────────── │  - job dedupe, abort, small cache  │    (GET, anonymous,
 │                          │  progress, │  - baseline.js (storage.session)   │     credentials: omit)
 │                          │  result,   │  - menus.js (context menu)         │
 └──────────────────────────┘  error     │  - app:open after a public check   │
          ▲  tab commands                └────────────────────────────────────┘
          │  page:state, panel:analyze,             ▲ runtime messages
          │  panel:close                            │
 ┌──────────────────────────┐            ┌──────────────────────┐
 │ popup/popup.js           │────────────│ options/options.js   │
 │ (also renders the panel  │            │ storage.local prefs  │
 │  for pasted links)       │            └──────────────────────┘
 └──────────────────────────┘
```

- **Content script** (`content/main.js`, bundled to one classic script `content/content.js`): classifies `location.href` with `shared/urls.js`; on run, attempt, and job pages adds one button before `.PageHeader-actions` in the run header and, on request, the panel above the run summary (`[role=region][aria-label="Workflow run summary"]`), at the top of a job page, or floating when GitHub offers no slot. Both live in closed shadow roots; styles are inlined from `styles/panel.css`. It never fetches anything.
- **Navigation** (`content/navigation.js`): GitHub uses Turbo. The script listens for `turbo:load`, `turbo:render`, `turbo:frame-load`, `popstate`, `pageshow`, and the Navigation API's `navigatesuccess`, coalesced to one `sync()` per animation frame. A `MutationObserver` watches one subtree (`turbo-frame#repo-content-turbo-frame`, else `main`) for GitHub's live updates of the header, also once per frame. No timers, no polling.
- **Orphan handling**: when the extension is reloaded, updated, or removed, the old content script sees `runtime.id` disappear on its next event, removes its elements, and stops listening, so it cannot fight a newer copy.
- **Service worker** (`background/service-worker.js`): the only network client. Listeners are registered at the top level, so a worker that the browser stopped restarts on the next message. Identical analyses share one job; a job is aborted when the last port leaves. A bounded cache (12 runs) and two bounded maps (50 entries) live only as long as the worker.
- **Panel** (`shared/panel.js`): one implementation for the page and the popup. It owns the mode switch (Earlier runs, Previous success, Saved baseline), progress and cancel, errors with Retry, the baseline bar, copy actions with a fallback text area, and `aria-live` announcements.
- **View model** (`shared/view-model.js`): turns the app's history or comparison result into plain data: headline, figures, coverage, chart points, largest changes, failure facts, warnings, links, Markdown. Unknown values stay `null`.
- **Rendering** (`shared/render.js`): DOM built with `createElement` and `textContent` only; links only to `https://github.com/` or the web app.

## Messages

| Channel | From → to | Messages |
| --- | --- | --- |
| Port `rundiff-analysis` | content script or popup → worker | `start {requestId, url, mode, swap?}`, `cancel {requestId}` |
| Port reply | worker → port | `progress {requestId, text}`, `result {requestId, view}`, `error {requestId, error}` |
| `runtime.sendMessage` | pages → worker | `baseline:get`, `baseline:set {url}`, `baseline:clear`, `app:open {url}` |
| `tabs.sendMessage` | popup or worker → content script | `page:state`, `panel:analyze {mode?}`, `panel:close` |

Every message is checked for exact keys, types, string lengths, and a canonical `https://github.com/<owner>/<repo>/actions/runs/<id>` URL (`shared/messages.js`). Results larger than 256 KiB are refused. Senders are checked in `background/senders.js`: the extension's own pages, or its content script in a top-level `https://github.com/` frame.

## Data flow of one analysis

1. Click → panel opens in the idle state of the default mode and starts at once (`panel.analyze`).
2. The panel connects a port and sends `start` with a fresh `requestId`.
3. The worker validates, joins or starts a job: `loadHistory` / `loadPrevious` / `fetchRun` + `compareRuns` from `src/`, whose API client (`src/github/client.js`) sends every request with `credentials: 'omit'` and `referrerPolicy: 'no-referrer'` and no Authorization header.
4. With Settings → Matrix check on (off by default), the worker also reads each run's workflow file from `raw.githubusercontent.com` with the web app's `src/github/workflow-file.js` and adds its matrix warning ([MATRIX-CHECK.md](MATRIX-CHECK.md)). The worker reads the settings and the saved baseline before a job starts; a newer message on the port wins over a start still waiting for them.
5. Progress text is posted while the job runs; the result is turned into a view, size-checked, and posted.
6. A stale `requestId` (the person switched mode, closed the panel, or navigated) is ignored; the port is disconnected and the job aborted when nobody waits.

## Builds

`scripts/build.js` writes `dist/chromium` (module service worker) and `dist/firefox` (`background.scripts` with `type: module`, `browser_specific_settings.gecko`, `data_collection_permissions: none`). It copies only files reachable from the manifest, maps `src/` imports to `lib/`, bundles the content script, normalizes line endings, and refuses forbidden patterns (remote imports, `eval`, `new Function`, `innerHTML` assignment, `insertAdjacentHTML`, `document.write`, inline handlers). `scripts/package.js` writes deterministic ZIP files (sorted entries, fixed 1980 timestamps) and `SHA256SUMS.txt`.

## Why these choices

- **Content script without network access**: the page world never sees the analysis code, and the worker can enforce one list of operations.
- **Closed shadow roots**: GitHub's CSS cannot break the panel and page scripts cannot read it; Primer's CSS variables still inherit, so the panel follows GitHub's theme.
- **`storage.session` for the baseline**: nothing about the runs you look at outlives the browser session.
- **No `tabs`, `activeTab`, or `scripting` permission**: host access to github.com is enough for the popup to read a GitHub tab's address and for the declared content script; nothing is injected on demand.
