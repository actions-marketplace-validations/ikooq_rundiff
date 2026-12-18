# Publishing the extension

**Nothing has been published.** Every step below that creates an account, pays a fee, accepts an agreement, or submits a package needs the repository owner to do it, or to say so explicitly.

## Before any store

1. The extension is in `main` (PR #41, `a2638d2`), so the privacy policy and homepage links in the listing resolve.
2. Check: `node extension/scripts/check.js`, `npm test`, `node extension/scripts/browser-qa.js` (and `--browser edge`).
3. Build and package: `node extension/scripts/build.js && node extension/scripts/package.js`. Record `extension/dist/SHA256SUMS.txt`.
4. Regenerate the store screenshots if the UI changed: `node extension/scripts/store-screenshots.js` (see [STORE-LISTING.md](STORE-LISTING.md)).
5. Tag the extension release, for example `extension-v0.7.2` (independent of the app's `vX.Y.Z` tags). Do not move existing tags.

## Chrome Web Store (owner)

1. Register a developer account at https://chrome.google.com/webstore/devconsole (one-time fee; the dashboard shows the amount, historically US$5), turn on 2-Step Verification, declare trader or non-trader status (a trader's name, phone, and address are public), and accept the developer agreement. Details: [STORES.md](STORES.md).
2. New item → upload `rundiff-extension-chrome-<version>.zip`.
3. Store listing, Privacy (single purpose, justifications, remote code: No, data use), Distribution (Public or Unlisted; all regions) from STORE-LISTING.md.
4. Submit for review. Broad host access is not requested, which shortens review; still expect days.

## Microsoft Edge Add-ons (owner)

1. Partner Center account at https://partner.microsoft.com/dashboard/microsoftedge ("There is no registration fee"; Individual or Company, which cannot be changed later).
2. Upload the same Chrome ZIP; fill in the same listing text and privacy URL.
3. Test in Edge first: `node extension/scripts/browser-qa.js --browser edge`.

## Firefox Add-ons (owner)

1. Check the build again in Firefox: `node extension/scripts/firefox-qa.js --firefox <path to firefox.exe>` (Firefox 162 passed 19 of 19 on 0.7.0; see VALIDATION.md). A full run spends about 41 anonymous API requests, so run it once an hour at most.
2. Account at https://addons.mozilla.org/developers/ and accept the agreement.
3. Upload `rundiff-extension-firefox-<version>.zip`; upload the source ZIP and build steps (STORE-LISTING.md, Firefox section).
4. The add-on ID is `rundiff-extension@ikooq.github.io`; keep it for every later version.

## Updating

- Raise `version` in `extension/manifest.json` (both builds read it), add an entry to RELEASE.md, rebuild, repackage, and upload the new ZIP to each store.
- Never reuse a version number; stores refuse it.
- Do not add permissions in an update without a new review of SECURITY.md; Chrome disables the extension until people accept new permission warnings.

## Rollback

Stores do not roll back automatically: upload the previous package again with a higher version number (for example 0.4.1 containing 0.4.0's code).
