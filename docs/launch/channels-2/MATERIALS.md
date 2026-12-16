# Materials for the new channels (draft, 2026-12-16)

The research and its sources are in [../../growth/CHANNELS-2.md](../../growth/CHANNELS-2.md). Ranked by expected use: GitHub Community Discussions, Habr, Hashnode, Mastodon, JavaScript Weekly, then LibHunt.

**Where AI text is not allowed, the owner writes it.** Habr, Hacker News, Stack Overflow and SRE Weekly ban AI-written text. GitHub's Code of Conduct forbids pasting AI content "verbatim to inflate your reputation". For those places this file gives facts and an outline, not a finished text.

## 1. GitHub Community, one discussion of our own in Actions (owner writes)

- **Rule:** no unsolicited links to your own project in other people's threads. One discussion of our own, with authorship disclosed, is fine.
- **Proposed title:** "Comparing a run with its earlier successes: what would you want to see?"
- **Outline:**
  1. The problem in two lines: a run is slower, and you open five tabs to compare.
  2. One real example with numbers: rust-analyzer's release +1 m 7 s overall, while Windows was −9 m and Linux +4 m 44 s inside. Add the screenshot `extension-panel-rust-analyzer.jpg`.
  3. "I build RunDiff (MIT), which does this from a run URL, as a GitHub Action, or as an extension button." Three links.
  4. Questions to the community: how do you compare runs today, and what is missing in GitHub's run page?
- **After posting:** answer replies yourself. No other posts in the category.

## 2. Habr, a sandbox article in Russian (owner writes)

- **Rules:** Habr bans AI-written and AI-edited text; advertising is allowed once in the «Я пиарюсь» hub, which gets downvoted. So write a technical article, not an ad.
- **Topic:** «Почему сумма длительностей job'ов в GitHub Actions врёт, и как сравнивать запуски» is already covered in English. Better: «Одинаковое имя job'а — разная работа: matrix в GitHub Actions» (A2 rewritten for a Russian audience in your own words).
- **Facts to use:** everything in A2, all checked: commit c932800, the 10 runs, the medians. Add a note that the cause is not established.

## 3. Hashnode, cross-posts with a canonical URL (needs an account)

- After A2 and A3 are on DEV: republish each on a free `ikooq.hashnode.dev` blog, with "Originally published at" pointing to DEV. Tags: `github-actions`, `devops`, `ci-cd`.
- Rule: no blog used "primarily for self-promotion". Only republish technical articles, no announcements.
- **Owner step:** create the Hashnode account (GitHub sign-in). Then the agent can republish.

## 4. Mastodon (needs an account)

- Personal account on hachyderm.io if sign-ups are open, otherwise mastodon.social. Fosstodon is invite-only and bans promotion.
- Posts: the same texts as Bluesky (P6, plus the extension post in [../extension/CAMPAIGN.md](../extension/CAMPAIGN.md)), with #GitHubActions #DevOps #CICD.
- **Owner step:** create the account. Then the agent posts, after approval.

## 5. JavaScript Weekly (one email, after A3 is published; owner writes)

- No submission form; one short email to the editors (editor@cooperpress.com, an organisational address).
- Pitch the article, not the tool: "a CI investigation tool in plain ES modules: no backend, no bundler, no dependencies, CSP with two origins, 307 tests on node --test" plus the A3 link.
- Expect a low hit rate. Send once and don't follow up.

## 6. LibHunt (agent can do it after approval)

- Form: https://www.libhunt.com/repo/submit, one field: `https://github.com/ikooq/rundiff`. It may ask for a GitHub sign-in.
- Result: a permanent indexed page and "alternatives" listings. Little traffic.

## Not now

- **Lobsters:** invite-only, and no self-promotion for 70 days.
- **AlternativeTo:** declines simple online tools; the extension isn't in a store.
- **OpenAlternative:** paid from $97, and we are not an alternative to a named paid product.
- **TLDR DevOps:** ads only.
- **SRE Weekly:** human-written submissions; covers incident write-ups.
- **Chrome/Firefox extension showcases:** need a store listing first.
- **Indie Hackers:** founder audience.
- **Show HN:** already done once; do not repeat.
