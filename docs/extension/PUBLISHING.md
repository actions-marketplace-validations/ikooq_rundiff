# Publishing the extension

**Nothing has been published.** Every step below that creates an account, pays a fee, accepts an agreement, or submits a package needs the repository owner to do it, or to say so explicitly.

## Before any store

1. Merge the extension branch into `main`, so that the privacy policy and homepage links in the listing resolve.
2. Check: `node extension/scripts/check.js`, `npm test`, `node extension/scripts/browser-qa.js` (and `--browser edge`).
3. Build and package: `node extension/scripts/build.js && node extension/scripts/package.js`. Record `extension/dist/SHA256SUMS.txt`.
4. Regenerate the store screenshots if the UI changed: `node extension/scripts/store-screenshots.js` (see [STORE-LISTING.md](STORE-LISTING.md)).
5. Tag the extension release, for example `extension-v0.4.0` (independent of the app's `vX.Y.Z` tags). Do not move existing tags.

## Chrome Web Store (owner)

1. Register a developer account at https://chrome.google.com/webstore/devconsole (one-time fee; check the current amount there) and accept the developer agreement.
2. New item → upload `rundiff-extension-chrome-<version>.zip`.
3. Store listing, Privacy (single purpose, justifications, remote code: No, data use), Distribution (Public or Unlisted; all regions) from STORE-LISTING.md.
4. Submit for review. Broad host access is not requested, which shortens review; still expect days.

## Microsoft Edge Add-ons (owner)

1. Partner Center account at https://partner.microsoft.com/dashboard/microsoftedge (no fee found).
2. Upload the same Chrome ZIP; fill in the same listing text and privacy URL.
3. Test in Edge first: `node extension/scripts/browser-qa.js --browser edge`.

## Firefox Add-ons (owner, after a real Firefox test)

1. Install Firefox and test `extension/dist/firefox` with `about:debugging` → Load Temporary Add-on, or `web-ext run` (not a project dependency). Record the result in VALIDATION.md; until then do not list Firefox as supported.
2. Account at https://addons.mozilla.org/developers/ and accept the agreement.
3. Upload `rundiff-extension-firefox-<version>.zip`; upload the source ZIP and build steps (STORE-LISTING.md, Firefox section).
4. The add-on ID is `rundiff-extension@ikooq.github.io`; keep it for every later version.

## Updating

- Raise `version` in `extension/manifest.json` (both builds read it), add an entry to RELEASE.md, rebuild, repackage, and upload the new ZIP to each store.
- Never reuse a version number; stores refuse it.
- Do not add permissions in an update without a new review of SECURITY.md; Chrome disables the extension until people accept new permission warnings.

## Rollback

Stores do not roll back automatically: upload the previous package again with a higher version number (for example 0.4.1 containing 0.4.0's code).
