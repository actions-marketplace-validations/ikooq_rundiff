# Extension research (2026-12-16)

Facts the extension's design rests on, with where they came from. Items marked **unverified** were not confirmed from an official page during this work and must be checked again before they are relied on.

## GitHub pages (observed in Chrome 159, signed out, 2026-12-16)

- Run, attempt, and job pages use Turbo. From the Actions list to a run is a Turbo visit (no page load); from a run to a job was a full page load in these checks. Events seen: `turbo:load`, `turbo:render`, `turbo:frame-load`, `turbo:visit`, and the Navigation API's `navigatesuccess`.
- Run header: `page-header .PageHeader-titleBar` (flex) contains `.PageHeader-actions` (display: block). Putting the button inside the actions block stacked it above "Sign in to view logs"; it is placed as a sibling just before it.
- Summary page: `[role=region][aria-label="Workflow run summary"]`. Job page: `.PageLayout-content` with sections labelled "Check run summary".
- The header's parent is a `js-updatable-content` element that GitHub replaces live; the stable root to observe is `turbo-frame#repo-content-turbo-frame`.
- Primer CSS variables (`--fgColor-default`, `--bgColor-default`, `--fgColor-done`, `--fgColor-severe`, `--button-default-*`) inherit into shadow roots; the theme is detected from the luminance of `--bgColor-default`.

## GitHub API

- Anonymous REST API: 60 requests per hour per IP address; `x-ratelimit-remaining` and `x-ratelimit-reset` headers; CORS allows any origin. (docs.github.com, "Rate limits for the REST API")
- Endpoints used (all GET): `/repos/{o}/{r}` (public check), `/repos/{o}/{r}/actions/runs/{id}`, `…/runs/{id}/attempts/{n}`, `…/attempts/{n}/jobs`, `/repos/{o}/{r}/actions/jobs/{id}` (job links), `/repos/{o}/{r}/actions/workflows/{id}/runs` (earlier runs of the same workflow and branch).
- One "Earlier runs" analysis used 10 requests in the browser checks (scenario 6).

## Browsers

- Chrome: Manifest V3 module service worker; `tabs.Tab.url` is available to an extension that has host permission for the tab's site, without the `tabs` permission (developer.chrome.com, `chrome.tabs`). `storage.session` is in-memory and cleared when the browser closes.
- Chrome 137+ branded builds ignore `--load-extension`; automated checks load the unpacked build with the DevTools protocol (`Extensions.loadUnpacked`) over `--remote-debugging-pipe` with `--enable-unsafe-extension-debugging`.
- Edge: Chromium; the same package loads.
- Firefox: Manifest V3 needs `background.scripts` (event page) instead of `service_worker`; `browser_specific_settings.gecko.id` is required for signing; `data_collection_permissions` is now expected in the manifest (`required: ["none"]`). Since Firefox 127, host permissions requested in `host_permissions` are granted at install. **Not tested in a real Firefox here** (not installed on this machine).

## Stores

- **Chrome Web Store**: name up to 75 characters; summary (manifest description) up to 132; 1–5 screenshots of 1280×800 or 640×400; small promo tile 440×280; 128×128 icon with about 96×96 of artwork; privacy tab with single purpose, a justification for each permission and host, remote-code declaration, and data-use certification. One-time developer registration fee (historically US$5, **unverified** for 2026). Review: days to weeks; broad host permissions lengthen it.
- **Firefox Add-ons (AMO)**: name up to 50 characters (45 is safe), summary up to 250; if any packaged file is generated or bundled (the content script is), reviewers need the source and build steps, and rebuild to compare. No fee found.
- **Microsoft Edge Add-ons**: Partner Center account; no fee found; listing similar to Chrome's.
- **Brand**: do not suggest affiliation with GitHub; write "GitHub" with a capital G and H; a "for GitHub" or "on GitHub" phrase is used by many listings, but the GitHub logo is not used.

## Decisions taken from this

- Strict URL rules and closed shadow roots, because the page is untrusted and GitHub's markup changes.
- No `tabs`, `activeTab`, or `scripting`: host access to github.com is enough.
- Zero requests until a click, because the anonymous quota is small and shared by every tab and script on the network.
- Session-only baseline; preferences in `storage.local`.
- One codebase for both browsers; the Firefox manifest is generated.
