# Reddit: subreddit rules for RunDiff

Date checked: 2026-12-16. Research only: nothing was posted.

## What could and could not be verified

Reddit blocked every direct read on 2026-12-16:

- `old.reddit.com/r/github/about.json` and `/about/rules.json` with a browser User-Agent returned `302` to `old.reddit.com/login/?reason=lor2`.
- `www.reddit.com/r/github/about.json` returned `403` with an HTML block page.
- WebFetch reported that it "is unable to fetch from www.reddit.com", and the built-in browser was refused access to reddit.com.
- Third-party Reddit front ends (Redlib/Libreddit mirrors) were not used: the session's permission policy refused them.

So **no rule in this file was read from Reddit itself**. Each line below comes from news reports, search-result snippets of mirrors, or third-party marketing guides, and says which. Subscriber counts come from aggregator pages that give no collection date and disagree with each other. **Before any post, open `https://www.reddit.com/r/NAME/about/rules` and the sidebar/wiki while signed in, and record the rule text in this file.**

Owner context: one DEV article, posts/comments in r/devops, one r/sideprojects post removed by filters (do not re-post there). RunDiff repo created 2026-12-08, 0 stars, 1 contributor, MIT ([gh api repos/ikooq/rundiff](https://github.com/ikooq/rundiff), checked 2026-12-16). Several subs now ask about or restrict AI involvement in projects and posts; if any of RunDiff or a post was AI-assisted, be ready to disclose it truthfully.

Reddit-wide: Reddit's own guidance cited by several guides is the "9:1" / "10%" rule (most activity should not be self-promotion). Source: r/webdev sidebar as quoted by [r-weld.vercel.app/r/webdev](https://r-weld.vercel.app/r/webdev) (search snippet, 2026-12-16); [redship.io blog](https://redship.io/blog/reddit-self-promotion-rules.md).

## Summary table

| Subreddit | Exists | Members (unverified) | Self-promo rule (best available) | Verdict |
| --- | --- | --- | --- | --- |
| r/github | yes | ~304K | Recurring self-promotion megathread; promo posts outside it removed | **Fits only in megathread** |
| r/githubactions | yes | ~18K | Rules not found | **Probably fits** (topic is exact) - verify rules first |
| r/devops | yes | ~222K-250K | Weekly self-promotion thread; Rule 4 covers self-promotion/disclosure; AI low-effort rule under discussion | **Fits only in weekly thread** (owner already posted there - do not repeat soon) |
| r/cicd | yes | ~12K-34K | Rules not found | **Probably fits** - verify |
| r/sre | yes | ~55K-65K | Rules not found | **Weak fit** - only as a discussion/article, verify |
| r/opensource | yes | ~120K-140K | Since 2026-10: no AI-made/AI-related projects; project >= 1 year old, 3+ contributors, OSI license | **Does not fit** (age 8 days, 1 contributor) |
| r/programming | yes | ~4.7M-6.2M | Strict anti-blogspam; AI-content rules in 2026; project-post policy unclear | **Does not fit** for a tool post; maybe a substantive technical article later |
| r/webdev | yes | ~1.2M-1.5M | Projects only on **Showoff Saturday**; removed other days | **Fits only on Showoff Saturday** |
| r/javascript | yes | ~2.8M (guide) | Weekly **Showoff Saturday** thread for projects | **Fits only in megathread** |
| r/SideProject | yes | ~280K | Promotion-friendly per guides; karma gate reported (10-50) | **Fits** (if karma allows) - not r/sideprojects |
| r/coding | yes | ~450K (guide) | "I made this" posts discouraged | **Does not fit** for a launch post |
| r/node | yes | ~180K-354K | Self-promo OK for active members (guide only) | **Weak fit** (RunDiff is browser JS, Node only for scripts/action) |
| r/selfhosted | yes | ~350K-420K | Projects < 3 months only in Friday **New Project Megathread**, AI-involvement field | **Does not fit** (nothing to self-host; it is a static page) |
| r/learnprogramming | yes | ~5M | Self-promo "sparingly and tastefully"; not for product feedback | **Does not fit** |
| r/coolgithubprojects | yes | ~95K (guide) | Posts are a repo link + short description | **Fits** - verify rules |
| r/sideprojects | yes | - | Owner's post was removed by filters | **Do not re-post** (owner instruction) |

## Per subreddit

### r/github
- Rules page: https://www.reddit.com/r/github/about/rules (not readable 2026-12-16).
- Members: ~304K per [painonsocial.com/products/github-actions](https://painonsocial.com/products/github-actions) (undated, checked 2026-12-16).
- Self-promotion: search snippets of r/github mirrors (Aug 2024 snapshot) describe a recurring "Self-Promotion Megathread" ("Showcase: Promote your projects here") and say other promotion posts are deleted. Sources: [redlib.hackliberty.org/r/github](https://redlib.hackliberty.org/r/github), [reddit.birdcat.cafe/r/github](https://reddit.birdcat.cafe/r/github) (search snippets only, 2026-12-16).
- Karma/age: not found.
- Verdict: **fits only in the megathread.** Unverified whether the megathread is still current.

### r/githubactions
- Rules page: https://www.reddit.com/r/githubactions/about/rules (not readable).
- Members: ~18K per [painonsocial.com](https://painonsocial.com/products/github-actions).
- Self-promotion rules, karma, recurring threads: **not found** by any search (2026-12-16).
- Verdict: topic match is exact (a GitHub Actions run comparison tool + an action). **Probably fits as a normal post if the rules allow tools**; verify the sidebar first.

### r/devops
- Rules page: https://www.reddit.com/r/devops/about/rules (not readable).
- Members: ~222K ([painonsocial](https://painonsocial.com/products/github-actions)); ~250K ([teract.ai guide](https://www.teract.ai/resources/reddit-marketing-developer-tools-2026)).
- Self-promotion: a weekly self-promotion thread exists ("promote any projects, ideas, or any repos you're wanting to share"), per a mirror snippet at [r.datuan.dev/r/devops](https://r.datuan.dev/r/devops); a mirrored post cites "Rule 4" when disclosing authorship of a tool ([t.me/s/r_devops](https://t.me/s/r_devops)). Moderators asked the community about adding a rule against low-effort/AI-generated content, especially from new accounts ([redlib.hackliberty.org/r/devops](https://redlib.hackliberty.org/r/devops) snippet; [digitalbiztalk.com](https://digitalbiztalk.com/article/the-ai-content-dilemma-should-devops-communities-ban-ai-generated-posts)).
- Karma/age: not found.
- Verdict: **fits only in the weekly self-promotion thread**, with authorship disclosed. The owner has already posted/commented there; wait for a new thread and add new information (e.g. the action) rather than repeating.

### r/cicd
- Members: ~34K ([painonsocial](https://painonsocial.com/products/github-actions)); ~12K on other pages of the same site ([painonsocial.com/products/codefresh](https://painonsocial.com/products/codefresh)).
- Rules: not found. A 2023 mirror snapshot exists ([libreddit.winscloud.net/r/cicd](https://libreddit.winscloud.net/r/cicd)) but its rules were not readable.
- Verdict: **probably fits** (small, on-topic); verify rules.

### r/sre
- Members: ~65K ([painonsocial SRE page](https://painonsocial.com/subreddits/site-reliability-engineers)); ~55K ([GummySearch](https://gummysearch.com/tools/subreddit-finder/devops)).
- Rules: not found.
- Verdict: **weak fit**; CI timing is adjacent to SRE. Only a discussion-style post (e.g. "how do you decide a CI run is unusual?") would suit; verify rules.

### r/opensource
- Members: ~140K ([painonsocial](https://painonsocial.com/products/github-actions)).
- Rules (announced around 2026-10-24, reported by press): projects that use AI, are made by AI, or are intended for AI are not welcome; projects must be at least one year old, actively maintained, with "subjectively 3+" contributors and an OSI license. Sources: [Help Net Security, 2026-10-26](https://helpnetsecurity.com/2026/10/26/reddit-r-opensource-ai-ban); [Winbuzzer, 2026-10-27](https://winbuzzer.com/2026/10/27/reddits-open-source-forum-bans-ai-assisted-projects-xcxwbn/); [Tom's Hardware](https://www.tomshardware.com/tech-industry/artificial-intelligence/reddits-r-opensource-bans-ai-made-and-ai-focused-projects-also-bans-non-english-speakers-sweeping-new-rules-spark-backlash-over-linux-kernel-contributions-and-solo-developers).
- Verdict: **does not fit.** Remaining conditions: repo age >= 1 year (earliest 2027-12-08), 3+ contributors, and the AI rule.

### r/programming
- Members: ~4.7M ([painonsocial](https://painonsocial.com/products/github-actions)) to 6.2M ([teract.ai](https://www.teract.ai/resources/reddit-marketing-developer-tools-2026)).
- Rules: May 2024 moderator post revised rules "to reduce low quality blogspam" ([redlib.ssps.io mirror of the post](https://redlib.ssps.io/r/programming/comments/1chs4ib/the_state_of_the_subreddit_may_2024), search snippet). April 2026: temporary ban on LLM-related content ([Tom's Hardware](https://www.tomshardware.com/tech-industry/artificial-intelligence/the-largest-programming-community-on-reddit-just-banned-all-content-related-to-ai-llms-r-programming-is-prioritizing-only-high-quality-discussions-about-ai)), later replaced by quality rules against low-effort AI-generated submissions ([aiweekly.co](https://aiweekly.co/alerts/rprogramming-replaces-ai-ban-with-quality-rules)). One marketing guide claims self-promotion is "Saturdays only" ([teract.ai](https://www.teract.ai/resources/reddit-marketing-developer-tools-2026)); another says it is not allowed ([redship.io](https://redship.io/best-subreddits/developers)) - conflicting, unverified.
- Verdict: **does not fit** for a tool announcement. A genuinely technical article (e.g. how GitHub's API reports run timing) might be acceptable later; verify first.

### r/webdev
- Members: ~1.2M-1.5M (painonsocial / teract.ai).
- Rules: sidebar (quoted on [r-weld.vercel.app/r/webdev](https://r-weld.vercel.app/r/webdev), snippet) says sharing a project, portfolio or content to show off or get feedback is limited to **Showoff Saturday**, otherwise removed; commercial promotion banned; follow the 9:1 rule. Free projects can still be removed from Showoff Saturday if they read like ads ([yomotherboard.com](https://yomotherboard.com/question/why-was-my-free-front-end-website-removed-from-showoff-saturday/)).
- Verdict: **fits only on Showoff Saturday** (static browser app is on topic for web devs); frame it around how it is built.

### r/javascript
- Members: ~2.8M per [teract.ai](https://www.teract.ai/resources/reddit-marketing-developer-tools-2026) (unverified).
- Rules: wiki (mirror [reddit.birdcat.cafe/r/javascript/wiki/index](https://reddit.birdcat.cafe/r/javascript/wiki/index), snippet) says to show off a project you can use the weekly **Showoff Saturday** post; a December 2024 mod notice redirects project posts there.
- Verdict: **fits only in the Showoff Saturday thread.**

### r/SideProject (not r/sideprojects)
- Members: ~280K ([teract.ai](https://www.teract.ai/resources/reddit-marketing-developer-tools-2026)).
- Rules: guides call it promotion-friendly / feedback-focused; one says promotion goes in a Friday "Promote Your Project" thread; karma gate reported at 10+ or 50 - all conflicting third-party claims ([indiehackers.com post](https://www.indiehackers.com/post/every-subreddit-has-different-unwritten-rules-and-heres-how-to-decode-them-before-posting-1wSck8RGykjDv4FAwS69), [teract.ai](https://www.teract.ai/resources/reddit-marketing-developer-tools-2026), [thehiveindex.com](https://thehiveindex.com/communities/r-sideproject)).
- Verdict: **fits** if the account passes the karma filter; ask for feedback rather than announce. The removed post was in the different, smaller r/sideprojects - do not re-post there.

### r/coding
- Members: ~450K ([teract.ai](https://www.teract.ai/resources/reddit-marketing-developer-tools-2026)).
- Rules: a 2022 mirror snapshot of the sidebar says seeing what you made does not intrinsically benefit others, i.e. "I made this" posts are discouraged ([lr.sudovanilla.org/r/coding](https://lr.sudovanilla.org/r/coding), snippet).
- Verdict: **does not fit** for a launch post.

### r/node
- Members: ~180K ([teract.ai](https://www.teract.ai/resources/reddit-marketing-developer-tools-2026)) or ~354K ([thehiveindex.com](https://thehiveindex.com/communities/r-node/)).
- Rules: only a guide's summary ("allowed if you're an active community member").
- Verdict: **weak fit**: RunDiff is a browser app; the Node part is a snapshot script and a `node24` action. Skip unless there is a Node-specific angle.

### r/selfhosted
- Members: ~350K-420K.
- Rules: projects younger than three months go only in the Friday **New Project Megathread**, with an AI-involvement field; a bot asks about AI use and checks repo age < 3 months ([Winbuzzer](https://winbuzzer.com/2026/10/27/reddits-open-source-forum-bans-ai-assisted-projects-xcxwbn/); [letsdatascience.com](https://letsdatascience.com/news/ropensource-moderators-ban-ai-projects-and-draw-backlash-ac4ed72a)).
- Verdict: **does not fit**: RunDiff is a hosted static page that calls the public GitHub API, not a self-hosted service. (It could be self-hosted as static files, but that is not its point.)

### r/learnprogramming
- Members: ~5M ([painonsocial](https://painonsocial.com/products/github-actions)).
- Rules: wiki says self-promotion "sparingly and tastefully", resources should be complete, and the sub is not for brainstorming/feature feedback on your product (2019 rules overhaul, [redlib.hbubli.cc mirror](https://redlib.hbubli.cc/r/learnprogramming/comments/ada8pk/announcement_rules_overhaul), snippet).
- Verdict: **does not fit.**

### r/coolgithubprojects (extra)
- Members: ~95K ([teract.ai](https://www.teract.ai/resources/reddit-marketing-developer-tools-2026)).
- Rules: not found; mirrored posts are a GitHub repo link plus one-line description ([t.me/s/r_CoolGithubProjects](https://t.me/s/r_CoolGithubProjects?after=9983)).
- Verdict: **fits** (repo-link format); verify rules.

## Suggested order (after verifying each sidebar)

1. r/githubactions (exact topic) - normal post if allowed.
2. r/github - self-promotion megathread.
3. r/webdev and r/javascript - Showoff Saturday threads (one Saturday each, not the same day if possible).
4. r/cicd - normal post if allowed.
5. r/SideProject - feedback post, if karma allows.
6. r/devops - only a later weekly thread, with something new (e.g. the action once on Marketplace).

Every post: disclose authorship, say it is free/MIT with no backend, be honest about AI assistance if asked, and stay in the comments to answer.
