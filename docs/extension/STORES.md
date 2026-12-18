# Store readiness

**Nothing has been submitted or published.** No developer account was created, no fee paid, and no agreement accepted. Each of those is the owner's step. Facts below come from the stores' official pages, read on 2026-12-16; "not stated" means those pages do not say it. Listing text: [STORE-LISTING.md](STORE-LISTING.md). Steps: [PUBLISHING.md](PUBLISHING.md).

## Readiness

| Item | Chrome Web Store | Microsoft Edge Add-ons | Firefox Add-ons (AMO) |
| --- | --- | --- | --- |
| Package | ready: `rundiff-extension-chrome-0.7.0.zip` | ready: the same Chrome ZIP | ready: `rundiff-extension-firefox-0.7.0.zip` |
| Checked in that browser | Chrome 159: 33 pass, 2 not checked; run lists and Checks 18 of 18 | Edge 159 on 0.4.0: 33 pass, 2 not checked. 0.7.0 not run (Edge would not start, see VALIDATION.md) | Firefox 162: 19 of 19, live API |
| Name, summary, description | ready | ready (description is within the 250 to 10,000 characters Edge asks for) | ready (summary is 98 characters; AMO's limit is 250) |
| Icon | 128×128 ready | 128×128 ready (300×300 recommended, 128×128 minimum) | 16, 32, 48, 128 px in the package (AMO recommends 32 and 64; it reads the package's icons) |
| Screenshots | 5 at 1280×800 ready (they show the run-page panel; none shows the run-list toggles yet; `store-screenshots.js` can add one) | same 5 (up to 6 allowed) | same 5 |
| Promo images | 440×280 and 1400×560 ready (both optional) | same (both optional) | not used |
| Privacy policy URL | `extension/PRIVACY.md`; resolves only after the branch is merged into `main` | same | same; AMO requires one only when data leaves the device |
| Privacy tab: single purpose, permission justifications, remote code "No", data use | text ready | text ready | `data_collection_permissions: {required: ["none"]}` is in the manifest |
| Reviewer notes | ready | ready | ready |
| Source code for review | not needed | not needed | **needed**: the content script is one file built from several, which AMO counts as generated code. Upload a ZIP of the repository at the release commit with the build steps (Node.js 20+, `node extension/scripts/build.js`, no dependencies, so no lockfile) |
| Add-on ID | — | — | `rundiff-extension@ikooq.github.io`, fixed for every version |
| Developer account | owner: not created | owner: not created | owner: not created |
| Store-specific blockers | merge for the policy URL | merge for the policy URL; rerun the Edge check | merge for the policy URL |

## Chrome Web Store

- **Account and cost:** a one-time registration fee. The official register page gives no amount; the dashboard shows it at sign-up (historically US$5). 2-Step Verification on the Google account is required to publish. https://developer.chrome.com/docs/webstore/register
- **Trader or non-trader:** every developer declares one (EU Digital Services Act). A trader gives a legal name, a phone number (verified by SMS), and an address, **shown publicly on the listing**. A hobby open-source project with no income is usually non-trader, but that is the owner's call. https://developer.chrome.com/docs/webstore/program-policies/trader-verification-faq
- **Listing:** name up to 75 characters, summary up to 132 (ours: 98). Required: a 128×128 icon and at least one screenshot (1280×800 or 640×400, up to 5). Optional: a 440×280 tile (items without one are listed lower) and a 1400×560 marquee (needed to be featured). https://developer.chrome.com/docs/webstore/images
- **Privacy tab:** single purpose, a justification per permission, a remote code declaration, data-use disclosures that match the privacy policy. https://developer.chrome.com/docs/webstore/cws-dashboard-privacy
- **Review:** "most" items take a few days, up to a few weeks; new developers and new items can take longer. Minified code is allowed, obfuscated code is not. After approval, the item must be published within 30 days or it returns to draft. https://developer.chrome.com/docs/webstore/review-process
- **Trademarks:** do not imply that GitHub authorized or endorsed the product. The listing says "not affiliated with or endorsed by GitHub". https://developer.chrome.com/docs/webstore/program-policies/impersonation-and-intellectual-property

## Microsoft Edge Add-ons

- **Account and cost:** "There is no registration fee." A Microsoft account is needed (signing in with GitHub is offered). Choose Individual or Company; **account type and country cannot be changed later**. Publisher display name up to 50 characters. https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/create-dev-account
- **Listing:** description 250 to 10,000 characters, a category, a logo (1:1, 300×300 recommended). Optional: 440×280 and 1400×560 tiles, up to 6 screenshots. Search terms: up to 7. https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/publish-extension
- **Package:** Chrome packages are accepted with minimal changes (no `update_url`, and no "Chrome" in the name or description; ours has neither). https://learn.microsoft.com/en-us/microsoft-edge/extensions/developer-guide/port-chrome-extension
- **Review:** certification "can take up to seven business days". The extension must be fully testable; the notes field takes the reviewer notes. https://learn.microsoft.com/en-us/legal/microsoft-edge/extensions/developer-policies
- **Trademarks:** the extension must not claim to represent a company without permission (policy 1.1.2).

## Firefox Add-ons (AMO)

- **Account and cost:** a Mozilla account with two-factor authentication. No fee is stated. A trader declaration is not stated. https://extensionworkshop.com/documentation/publish/submitting-an-add-on/
- **Data consent:** since 3 November 2025, new extensions declare data collection in the manifest; ours declares `"none"`, supported from Firefox 140 (our minimum). https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/
- **Source code:** required for code produced by tools that "generate a single file from other files". https://extensionworkshop.com/documentation/publish/source-code-submission/
- **Signing:** every add-on must be signed to install permanently in release Firefox. A listed add-on appears on AMO; an unlisted (self-distributed) one is signed too but only installs from a file you host. Signing can take up to 24 hours; a manual review takes longer. https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/
- **Listing:** summary up to 250 characters; screenshots 1280×800 recommended; up to 2 categories; support site; licence (MIT).

## Not decided (owner)

- Which stores, and in which order. A sensible order: Edge (free, ready), then Chrome (one fee), then AMO (free; source upload).
- Individual or company account; trader status in the Chrome Web Store.
- Public or unlisted listing at first.
- Merging `feat/extension-next` into `main` first, so the privacy policy and homepage links resolve.
