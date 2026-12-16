# P17: Product Hunt card with all three parts (draft, 2026-12-16)

This replaces the P8 card for the launch itself. P8 was approved as a kit; this card changes the text and the gallery, so it **needs a new approval**, and so does the launch date.

## Account and rules, re-checked 2026-12-16

- **Account:** https://www.producthunt.com/@ikooq, signed in through GitHub; the profile has a headline and an X link. The "Submit a product" form opens for this account today. I did not submit anything.
- **Waiting period: not confirmed either way.** The older help article ([access to post](https://help.producthunt.com/posting/how-can-i-get-access-to-post)) mentioned a one-week wait for new accounts. The current [launch guide](https://help.producthunt.com/en/collections/19793093-launch-guide) only asks for a personal account and a verified email ([how PH works](https://help.producthunt.com/en/articles/17734306-1-how-product-hunt-works)). Whether the form will refuse a scheduled launch from a new account only shows when a draft is saved.
- **Scheduling:** from tomorrow up to 30 days ahead; launches start at 00:01 PT, and the date can be changed later ([pick a date](https://help.producthunt.com/en/articles/17734355-3-set-your-goals-and-pick-your-launch-date)).
- **Limits:** name 40, tagline 60, description 500, up to 3 launch tags, logo 240×240, gallery 1270×760, maker comment up to 5,000 characters, video by link ([build your page](https://help.producthunt.com/en/articles/17834537-4-build-your-product-page)).
- **Rules:** "Never ask for upvotes"; ask for feedback instead ([promotion](https://help.producthunt.com/en/articles/17734384-5-how-to-promote-your-launch-and-what-to-avoid)). No extra accounts, no coordinated voting, no paid boosts.
- **Pre-schedule checklist:** "Product works in production". The web app and the Action do. The extension is a preview loaded unpacked, so the card presents it as a preview and does not link it as the main product.

## Card

| Field | Text | Length |
| --- | --- | --- |
| Name | `RunDiff` | 7 |
| Tagline | `See where a GitHub Actions run spent its time` | 45 |
| Launch tags | Developer Tools, GitHub, Open Source | 3 |
| Main link | https://ikooq.github.io/rundiff/ | |
| Open source | https://github.com/ikooq/rundiff | |

**Description (463/500):**

> When a GitHub Actions run gets slower or fails, RunDiff shows where. It compares a run with up to five earlier successful runs and names the jobs and steps that changed most, or the first failing step. Three ways to use it: a web page (paste a public run URL, no sign-in), a GitHub Action that writes the comparison to your job summary, and a browser extension preview that adds a button to run pages. Free, MIT, no backend. It shows where the time went, not why.

**Gallery (1270×760, all in [../../growth/images/](../../growth/images/)):**
1. `ph-gallery-1-history.png`: web app, history of a real public run.
2. `ph-gallery-4-extension.png`: the extension panel on a real public run (from the main agent's store screenshots).
3. `ph-gallery-2-replay.png`: replay of two runs on one clock (synthetic example; label it).
4. `ph-gallery-3-failure.png`: a failed run (synthetic example; label it).

**Video:** the 15 s extension demo (`rundiff-growth-private/ext-demo/rundiff-extension-15s.mp4`) has to be uploaded somewhere with a link, such as YouTube or Loom. **That needs an account and is the owner's step.** Without it, the card goes out with no video.

**Logo:** `logo-240.png`.

## Maker comment (outline; the owner writes it in their own words)

1. Why it exists: when a run gets slower, you end up building a table of earlier runs by hand.
2. What it does, with one real example: rust-analyzer's release run was +1 m 7 s overall, while inside it Windows was −9 m and Linux +4 m 44 s.
3. The three parts, with the extension clearly a preview.
4. Limits: public repositories, 60 anonymous requests an hour, where and not why.
5. Ask: "What would make you open it the next time a run is slow?" Ask for feedback, not votes.

## Technical FAQ (for answering comments)

- **Does it need my GitHub token?** No. It reads public data anonymously. Private repositories are not supported by the web app or the extension. The Action runs with your workflow's own `GITHUB_TOKEN` and `actions: read`.
- **Where does my data go?** Nowhere. There is no backend or analytics. The browser talks to api.github.com, and the web app also fetches workflow files from raw.githubusercontent.com.
- **Why not just look at the run duration?** Jobs run in parallel and change in both directions. The total can stay flat while one job doubles.
- **Is the extension in the Chrome Web Store?** Not yet. It's a preview you load unpacked.
- **Does it tell me why it got slower?** No. It shows which job and step moved and what else changed, such as matrix values in the web app. Those are observations, not causes.

## Owner decisions needed

1. Approve this card text and gallery.
2. Pick the launch date (any day from 2026-12-17 to 2027-01-15). Choose a day you can answer comments; avoid the holidays from 12-24 to 01-01, when traffic is low.
3. Optional: upload the demo video to YouTube or Loom and send the link.
