# P8: Product Hunt and DevHunt

Rules re-read on 2026-12-16. Images are in [../../growth/images/](../../growth/images/).

## Done on 2026-12-16

- **DevHunt:** page https://devhunt.org/tool/rundiff and the free queue. The free queue does exist, but 10,642 tools are ahead, and DevHunt estimates the launch on 2031-12-09. Two default settings were changed: "Answer questions with AI while I'm away" (replies under the owner's name) is **off**, and the maker comment DevHunt drafted is cleared. It claimed people would "switch", which nobody said. DevHunt also offers to move the tool up the queue if the owner posts about DevHunt on X or LinkedIn. That is the owner's choice; the agent did not do it.

## What changed since the plan

**DevHunt no longer has a free launch queue.** Its [FAQ](https://devhunt.org/faq) says listing a tool is free, and every tool gets a permanent page with a nofollow link. A *launch* (a week on the home page, a place in the newsletter, voting) costs $49, and "super boosts" cost $99–199. We do not pay for promotion, so on DevHunt RunDiff gets only the **free listing**. The earlier note ("~6-month free queue") is out of date.

**Product Hunt is unchanged** ([how to post](https://help.producthunt.com/en/articles/479557-how-to-post-a-product), [access to post](https://help.producthunt.com/posting/how-can-i-get-access-to-post)):
- Posting needs a personal account; company accounts cannot post.
- A new account waits one week before posting. Subscribing to the newsletter skips the wait; that is the owner's choice.
- There is no fee for posting.

## Owner steps

1. **Product Hunt:** create a personal account at https://www.producthunt.com in the built-in browser. Then wait a week, and spend that week reading and commenting a little, as PH suggests. The agent does not create accounts.
2. **DevHunt:** sign in at https://devhunt.org with GitHub (`ikooq`). Then the agent can fill in the free listing, but not pay for a launch.
3. **Launch day on Product Hunt:** scheduled up to 30 days ahead; launches start at 00:00 PT. Pick a day when the owner can answer comments for most of the day. Required before scheduling: name, tagline, description, logo, gallery image, launch tags, maker role.

## Product Hunt listing

| Field | Limit | Text | Length |
| --- | --- | --- | --- |
| Name | 40 | `RunDiff` | 7 |
| Tagline | 60 | `Paste a GitHub Actions run URL, see where the time went` | 55 |
| Launch tags | 3 | Developer Tools, GitHub, Open Source | |
| Open source | | yes, https://github.com/ikooq/rundiff | |
| Links | | https://ikooq.github.io/rundiff/ (main), the repository | |

**Description** (≤500 characters; this one is 413):

> When a GitHub Actions run gets slower or fails, RunDiff tells you where. Paste one public run URL: it finds up to five earlier successful runs of the same workflow, shows whether this run is outside their range, and names the jobs and steps that changed most and the first failing step. A replay shows two runs on one clock. Free and MIT-licensed. Runs in your browser: no sign-in, no backend, nothing to install.

**Logo** (240×240): [logo-240.png](../../growth/images/logo-240.png). It is the two-bar mark from the page's favicon: violet for the earlier runs, mint for this run.

**Gallery** (1270×760). Each image is labelled real or synthetic, as everywhere else:

1. [ph-gallery-1-history.png](../../growth/images/ph-gallery-1-history.png): "What stands out" for a real cancelled nightly build (projectbluefin/server, already named in the published DEV article).
2. [ph-gallery-2-replay.png](../../growth/images/ph-gallery-2-replay.png): the replay; synthetic demo, labelled.
3. [ph-gallery-3-failure.png](../../growth/images/ph-gallery-3-failure.png): a failed run with the first failing step on top; synthetic demo, labelled.

**Video:** `rundiff-15s-history.mp4` from the local folder `rundiff-growth-private/videos/` (not in the repository). PH takes videos by link, so it has to be uploaded somewhere first (YouTube unlisted, for example). That is the owner's choice. The gallery is enough without it.

**Interactive demo:** https://ikooq.github.io/rundiff/?demo=history (no API request).

### Maker comment (the owner writes it; this is an outline)

PH readers react to the maker's own voice, and an AI-written first comment is easy to spot. Points to cover, in the owner's words:

1. The problem in one sentence: a run got slower or failed, and GitHub shows one run at a time.
2. What it does: one URL → comparison with the last five successes, the step that changed, the first failure.
3. What it deliberately does not do: no "why", no AI, no account, no backend; public repositories only in the web app; slow growth over months looks normal.
4. A real example with its link (the bluefin case).
5. The ask: runs where it did **not** help, through the feedback template.

Do not ask for upvotes, here or anywhere else: PH's guide says "Ask for feedback, never for upvotes" and that "Please upvote!" breaks its rules ([build your product page](https://help.producthunt.com/en/articles/17834537-4-build-your-product-page)).

## DevHunt free listing

| Field | Text |
| --- | --- |
| Name | RunDiff |
| Website | https://ikooq.github.io/rundiff/ |
| Description | Same as the PH description above |
| Logo | [logo-240.png](../../growth/images/logo-240.png) |
| Screenshots | the three gallery images |

## Measure

PH: votes, comments and referrers (`producthunt.com`) on launch day and day 7. DevHunt: the `devhunt.org` referrer only, since the listing is nofollow and slow.
