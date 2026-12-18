# Channels, round 2: new candidates for RunDiff

Date checked: **2026-12-16**. Research only: no account was created, nothing was posted or submitted, and nobody was contacted.

RunDiff state used for fit: MIT, static web app on `ikooq.github.io` (no own domain, no backend, no signup), v0.25.0, 0 stars, solo maintainer. The GitHub Action is a preview and not on Marketplace. The browser extension preview loads **unpacked only**: it is not in the Chrome Web Store or Firefox Add-ons.

Already used or in progress, so excluded here: DEV (2 articles), LinkedIn, X, Bluesky, DevHunt (free listing), Changelog News (submitted), console.dev (emailed), awesome-sre-tools and moimikey/awesome-devtools PRs, Product Hunt (account only), Reddit drafts (owner posts), Show HN (done once, do not repeat). Earlier directory research is in [../launch/directories/DIRECTORIES.md](../launch/directories/DIRECTORIES.md). This file re-checks those entries where rules changed or were unverified, and adds new channels.

Standing constraints: HN and Stack Overflow ban AI-written text. **Habr bans it too** (below). The owner approves every external publication ([PACKAGE.md](PACKAGE.md)). No paid promotion.

## Summary

| Channel | Available now | Self-promo rule (short quote) | Account needs | GHA relevance | Cost | RunDiff qualifies? | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GitHub Community, Actions category | Yes | Avoid "unsolicited links to your own projects" in others' threads | GitHub account | **Very high** | Free | Yes, as an own discussion with context | **Top pick** |
| Hashnode | Yes | No using it "primarily for self-promotion" | Free account | Medium | Free | Yes (cross-post with canonical URL) | Good, low effort |
| Habr (ru) | Yes, via sandbox | Ads only in company blogs or once in «Я пиарюсь» | Sandbox moderation, then invite | Medium-high (large RU dev audience) | Free | Yes for a technical article; **AI text banned** | Good if the owner writes it |
| JavaScript Weekly (Cooperpress) | Yes, by email | No published process; curated in-house | None (email) | Low-medium (JS angle) | Free | Pitch the no-backend article, not the tool | Worth one email |
| Mastodon (hachyderm / mastodon.social) | Yes | Hachyderm: "Feel free to say whatever you want about your project" | Account; Fosstodon is invite-only | Medium (#GitHubActions, #DevOps) | Free | Yes | Good, cheap |
| LibHunt | Yes | None published | Repo URL form | Low-medium | Free | Yes (no star minimum seen) | Quick, low reach |
| SRE Weekly | Yes, by email | Wants submissions "written by humans, not agents" | None (email) | Low-medium (incident focus) | Free | Only a human-written case-study link | Maybe later |
| Lobsters | Invite-only | New users "are not allowed to submit self-promo" | Invite + 70 days | Medium | Free | Not before ~70 days after joining | Not now |
| AlternativeTo | Yes, slow queue | Declines "simple online tools" | Account, verified email | Low | Free (slow) or paid priority | Web app: risky; extension: unreleased | Poor fit |
| OpenAlternative | Yes | Lists open-source alternatives to proprietary software | Sign-in | Low | Paid tiers seen ($97+); free route unconfirmed | Not a clear alternative to a named SaaS | Poor fit |
| DevOps Weekly | Unclear | No submission route published | n/a | High topic match | Free | Unknown | No route found |
| DevOps'ish | Unclear | No submission route published | n/a | Medium | Free | Unknown | No route found |
| TLDR DevOps | Ads only | Only advertise.tldr.tech found | n/a | Medium | **Paid** | n/a | Excluded (paid) |
| Main Branch (GitHub-focused weekly) | Active (#52, 2026-12-14) | No submission route published | n/a | High | Free | Unknown | No route found |
| GitHub Actions Marketplace News | Active (posts 2026-12-13) | Covers Marketplace actions | n/a | High | Free | Only after Marketplace publish | Later, passive |
| r/chrome_extensions | Unverified (reddit blocked for agent) | Rules page not readable; posts use a "Self Promotion" flair | Reddit account | Low | Free | Extension unpublished | Wait for store listing |
| Mozilla Discourse, Add-ons | Yes | "Promotional content" counts as spam | Account | Low | Free | No showcase category exists | Poor fit |
| Chrome Web Store spotlight self-nomination | Needs a store listing | n/a | Published extension | Low-medium | Free | **No** (unpacked only) | Later |
| Reactiflux `#i-built-this` | Yes | "This is a community, not a free audience" | Discord account | Low (React community) | Free | Formally yes | Poor fit |
| Indie Hackers | Site returned 403 to the fetch | No official rule found | Account | Low (founder audience) | Free | Yes | Poor fit |

## Details

### GitHub Community Discussions, Actions category
- Pages: [Actions category](https://github.com/orgs/community/discussions/categories/actions); ["Show & Tell" label](https://github.com/orgs/community/discussions?discussions_q=label%3A%22Show+%26+Tell%22); [Community Code of Conduct](https://docs.github.com/en/site-policy/github-terms/github-community-code-of-conduct).
- There is **no Show & Tell category** in `community/community`. There is a "Show & Tell" **label**, described as a place where "members share their projects, experiments, or accomplishments". It is rarely used (9 threads listed, newest 2026-04-05). New discussions in Actions are created from a template.
- Rules (Code of Conduct): links should not be posted "simply to drive traffic". Avoid "unsolicited links to your own projects or sites" in other people's threads. Pasting AI content "verbatim to inflate your reputation" is prohibited.
- Fit: the exact audience, and the category is full of "why is my workflow slow / what changed" questions. A single **own** discussion in Actions works best: state the problem, show one real public run comparison, disclose authorship, and ask for feedback. Do not drop links into other people's threads. The owner should write it.
- Submission path: github.com/orgs/community/discussions → New discussion → Actions → fill the template.

### Hashnode
- Pages: [hashnode.com](https://hashnode.com/) (Free plan "$0 forever", posts appear in the Hashnode feed); [Code of Conduct](https://hashnode.com/code-of-conduct).
- Rules: using the platform "primarily for self-promotion without contributing" is spam. AI content is allowed, but "you must review and take responsibility" for it.
- Fit: medium. It is a second home for the problem-first articles A2 and A3, with the canonical URL pointing to DEV. Little extra work. Discovery comes from the Hashnode feed and tags such as `github-actions` and `devops`.
- Path: create a free blog (`*.hashnode.dev`), then republish the article with the canonical URL set to the DEV post.

### Habr (Russian)
- Pages: [rules](https://habr.com/ru/docs/help/rules/), [sandbox](https://habr.com/ru/docs/help/sandbox/), [«Я пиарюсь» hub](https://habr.com/ru/hubs/i_am_advertising/).
- Self-promotion: Habr is not a place to promote projects or products. Ads are allowed only in company blogs or once in «Я пиарюсь» (translated quote: "only in company blogs or once in the «Я пиарюсь» hub"). Violations can lead to ReadOnly mode.
- **AI-generated text is banned.** This covers texts generated, written or edited with neural networks. AI cover images are allowed. A moderator may move suspected AI text to drafts.
- New authors: the first article goes to the sandbox. Moderators review it in a couple of days (a week or more for long articles). Approval grants an invite and puts the article on the main site. A rejected article is not stored, so keep a copy.
- «Я пиарюсь» is active (posts up to 2026-12-15) but ratings are often heavily negative.
- Fit: medium-high reach, provided the article is a genuine technical piece written by the owner in Russian (for example, the matrix-name trap with real data, or the no-backend architecture). RunDiff is mentioned as the tool used, not as the subject. Skip «Я пиарюсь».

### JavaScript Weekly / Node Weekly / Frontend Focus (Cooperpress)
- Pages: [javascriptweekly.com](https://javascriptweekly.com/) (815 issues since 2010); no submission form; links curated in-house ([Cooperpress on Medium](https://medium.com/cooper-press/how-we-collect-and-curate-the-links-for-our-email-newsletters-video-983041bfcce)). The editorial address editor@cooperpress.com is already noted in [DIRECTORIES.md](../launch/directories/DIRECTORIES.md).
- Fit: JavaScript Weekly is low-medium for the tool but medium for the A3 "CI tool with no backend" article, which is plain ES modules in the browser. Node Weekly is low. Frontend Focus is low (no CSS or HTML angle).
- Path: one short, human-written email to the editor with the A3 link after it is published.

### Mastodon (Fediverse)
- [Fosstodon rules](https://fosstodon.org/api/v1/instance/rules) say "DO NOT post commercial promotions, or advertise". Registration is **closed** (invite-only, per the [instance API](https://fosstodon.org/api/v2/instance)).
- [Hachyderm account types](https://community.hachyderm.io/docs/account-types/): individuals may post about their own projects ("Feel free to say whatever you want about your project"). Hachyderm does not want to "host an ad server". OSS project accounts must verify the project's web page. Whether registration is open could not be verified (hachyderm.io timed out).
- Fit: medium and cheap. Use the #GitHubActions, #DevOps and #CICD hashtags. It reaches people who left X. Post as a person, not as a project account.
- Path: personal account on hachyderm.io (if open) or mastodon.social. Cross-post the same short updates as Bluesky.

### LibHunt
- Pages: [libhunt.com](https://www.libhunt.com/), [submit form](https://www.libhunt.com/repo/submit) (a single "Repo URL" field), [JavaScript list](https://www.libhunt.com/l/javascript).
- Ranking is driven by tracked mentions. Several listed projects have 0 stars, so there is no visible star gate. There is a weekly JavaScript trending newsletter, built from that ranking rather than from submissions.
- Fit: low-medium. It takes a minute and gives a permanent indexed page plus "alternatives" SEO. Expect little direct traffic.
- Path: /repo/submit → `https://github.com/ikooq/rundiff` (sign-in may be required).

### SRE Weekly
- [sreweekly.com](https://sreweekly.com/) is active (issue #547, 2026-12-13). [About page](https://sreweekly.com/about/): prefers submissions "written by humans, not agents"; no embargoed content. Submit by replying to the newsletter or by emailing the editor (address on the about page).
- Fit: low-medium. It mostly covers incident and reliability articles, not tools. A human-written case study (for example from [CASES.md](CASES.md)) has a better chance than a tool link.

### Lobsters
- [lobste.rs/about](https://lobste.rs/about): invite-only. Self-promo should be "less than a quarter of one's stories and comments". New users (first 70 days) "are not allowed to submit self-promo" and cannot use the `show` tag.
- Fit: medium audience, but the earliest possible self-post is about 70 days after receiving an invite. Not now.

### AlternativeTo (re-checked)
- [FAQ](https://alternativeto.net/faq/): account with a verified email. Free queue with no date. A paid priority review takes 1-2 business days, and paying "does not buy approval". Common decline reasons include "Simple online tools". Closed-beta or Early Access apps are not accepted. No policy covers browser extensions specifically.
- Fit: **poor**. The web app risks the "simple online tool" decline. The extension is not released in any store. Revisit after a store listing.

### OpenAlternative (re-checked)
- [About](https://openalternative.co/about): a "community-driven list of open source alternatives to proprietary software". The submit page requires sign-in. Search snippets of its submit pages show paid packages: $97 (published within 48h), $137 and $197/month ([search result pages](https://openalternative.co/submit/manage)). A free queue is reported by third parties ([ideaproof.io](https://ideaproof.io/launch-directories/open-alternative)) but is unconfirmed. [Advertise](https://openalternative.co/advertise) ads cost $147-597/month.
- Fit: **poor**. RunDiff is not a drop-in alternative to a named proprietary product, and the free route is unconfirmed.

### DevOps / CI newsletters without a submission route
- **DevOps Weekly** ([devopsweekly.com](https://www.devopsweekly.com/)): the only contact shown is for unsubscribing and personal data. No route.
- **DevOps'ish** ([buttondown.com/devopsish](https://buttondown.com/devopsish)): only a subscribe form and social links. thedevopsish.com did not resolve. No route.
- **TLDR DevOps** ([tldr.tech/devops](https://tldr.tech/devops)): sent Mon/Wed/Fri; only [advertise.tldr.tech](https://advertise.tldr.tech/). Paid, so excluded.
- **Main Branch** by Andrea Griffiths ([mainbranch.beehiiv.com](https://mainbranch.beehiiv.com/)): GitHub fundamentals weekly, #52 on 2026-12-14. No submission route.
- **DevOps Bulletin** ([devopsbulletin.com](https://www.devopsbulletin.com/), Substack) and **Pointer** ([pointer.io](https://www.pointer.io/), engineering leaders): no submission route shown.
- **GitHub Actions Marketplace News** ([devops-actions.github.io/github-actions-marketplace-news](https://devops-actions.github.io/github-actions-marketplace-news/)): posts about Marketplace actions, latest 2026-12-13. How actions are selected is not documented. It is likely relevant only after the Action is on Marketplace.

### Browser-extension communities
- **r/chrome_extensions**: the rules page could not be read (reddit is blocked for the agent). Mirrors show a "Self Promotion" flair in use ([search](https://r.datuan.dev/r/chrome_extensions/top)). Posting would be the owner's manual step after reading the sidebar rules. The value is low while the extension has no store link: unpacked installs ask a lot of strangers.
- **Mozilla Discourse, Add-ons** ([category](https://discourse.mozilla.org/c/add-ons/35), [guidelines](https://discourse.mozilla.org/guidelines)): subcategories are Development, Support, AMO, Themes, Android, Announcements and Contribute. There is no showcase, and "Promotional content" is treated as spam. Poor fit.
- **Chrome Web Store spotlight**: Chrome has a self-nomination form ([form](https://docs.google.com/forms/d/e/1FAIpQLSf4goBOeJDSVwp7xGCZw5vORovPOBhCv_kWM-VXWDhSA0NUQg/viewform), found via search, not opened). It needs a published store listing. Later.
- **chromium-extensions Google Group** ([promotion thread](https://groups.google.com/a/chromium.org/g/chromium-extensions/c/SOJlzZxcXQU)): a developer-support group, not a promotion venue.

### Discord / Slack showcase channels
- **Reactiflux** ([promotion rules](https://www.reactiflux.com/promotion)): `#i-built-this` is for side projects and libraries. The checks include "Can people benefit without paying?". The audience is React, so fit is low.
- No DevOps or CI Discord or Slack with a public, documented showcase policy was found. The rules of most servers are visible only after joining. Not recommended without the owner reading the pinned rules themselves.

### Indie Hackers
- indiehackers.com returned 403 to the fetch, and no official posting guidelines were found ([search results](https://www.indiehackers.com/post/how-do-you-deal-with-self-promotion-hate-0d64208508)). The audience is founders and revenue-focused. Poor fit for a free CI tool.

## Ranked: new channels worth doing

1. **GitHub Community, Actions category: one own discussion, written by the owner.** This is the only channel where every reader runs GitHub Actions. It is free and searchable, and an own thread with a real run comparison and disclosure follows the Code of Conduct.
2. **Habr sandbox article in Russian, written by the owner.** It reaches a large technical audience, and passing the sandbox grants a permanent invite. It must be a genuine technical piece (matrix trap or no-backend design), not an ad. AI-written text is banned, so the agent supplies only facts and an outline.
3. **Hashnode cross-post of A2/A3 with a canonical URL to DEV.** It costs almost nothing, AI-assisted text is allowed with review, and it adds a second feed and search footprint for the same problem-first content.
4. **Mastodon (personal account on hachyderm.io if registration is open, else mastodon.social).** It is free, individuals may talk about their own projects, and the #GitHubActions and #DevOps hashtags reach engineers who are not on X or Bluesky. Fosstodon is closed and bans promotion.
5. **JavaScript Weekly: one human-written email pitching the A3 no-backend article.** It is free, and an editorial pick reaches a large JS audience. It fits only the architecture angle, so expect a low hit rate.
6. **LibHunt repo submission.** It is a one-minute free form with no star gate and gives a permanent indexed page. Expect little traffic.

Not now: Lobsters (invite plus 70 days), extension communities and the Chrome spotlight (wait for a store listing), SRE Weekly (needs a human-written case study), AlternativeTo and OpenAlternative (poor fit or paid), TLDR (paid), DevOps Weekly, DevOps'ish and Main Branch (no submission route), Indie Hackers and Reactiflux (wrong audience). GitHub Actions Marketplace News becomes relevant on its own once the Action is published to Marketplace.
