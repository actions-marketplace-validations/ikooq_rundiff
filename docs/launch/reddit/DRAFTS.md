# Reddit drafts

Rules and verdicts: [RULES.md](RULES.md). Reddit could not be read without a login during research, so **the owner opens each sidebar while signed in and checks the rules before posting.** Many subs remove AI-written posts: these are drafts for the owner to rewrite in their own words. Disclose authorship in every post. Never ask for upvotes or stars, never post from a second account, never re-post something a filter removed. One sub per day at most; reply to every comment.

Do **not** post in: r/sideprojects (removed earlier), r/opensource (age/contributor rule), r/programming (tool posts), r/coding, r/selfhosted, r/learnprogramming. r/devops: only in a new weekly thread and only with something new (e.g. the Action), since the owner already posted there.

---

## 1. r/githubactions — normal post (verify that tool posts are allowed)

**Title:** Finding where a slow GitHub Actions run spent its time (and a free tool for it)

**Body:**

> When a run is much slower than usual, it helps to compare it with the last few successful runs of the same workflow before guessing at causes: wall time first, then which job, then which step. A few easy traps: adding up parallel jobs (a 306-job matrix "takes" 2h50m but finished in 4m28s), comparing a partial rerun with a full run (jobs carried over from attempt 1 keep identical durations), and treating a failed run as "faster".
>
> I built a small open-source page that does this comparison for public repos: paste one run URL, it finds up to five earlier first-attempt successes on the same branch and shows the median, the range, and the jobs/steps that changed most. No sign-in, no backend (the browser calls the GitHub API, so the anonymous 60 req/hour limit applies). Offline examples need no API calls: https://ikooq.github.io/rundiff/?demo=history
>
> Source (MIT): https://github.com/ikooq/rundiff — I'm the author.
>
> It shows *where* time went, not *why*. It does poorly with gradual slowdowns over months and with renamed jobs. If you have a public run where it doesn't help, I'd like to see it.

## 2. r/github — self-promotion megathread only

> **RunDiff** — compare a public GitHub Actions run with earlier successful runs in your browser. Paste one run URL → median and range of up to 5 earlier successes, jobs and steps that changed most, first failing step, replay of two runs on one clock. No sign-in, no backend, MIT. I'm the author; looking for runs where it didn't help.
> Demo: https://ikooq.github.io/rundiff/ · Code: https://github.com/ikooq/rundiff

## 3. r/webdev — Showoff Saturday only

**Title:** [Showoff Saturday] A CI investigation tool with no backend, no build step and zero npm dependencies

> RunDiff compares GitHub Actions runs entirely in the browser: plain ES modules, a `<meta>` CSP that only allows `api.github.com`, every string from GitHub rendered with `textContent`, unknown durations kept as `null` instead of 0. The hardest constraint was GitHub's anonymous limit (60 requests/hour/IP), so share links fill the form but never fetch until you click, and there are offline examples.
>
> Demo (offline example, no API calls): https://ikooq.github.io/rundiff/?demo=slowdown
> Code: https://github.com/ikooq/rundiff (I'm the author). Curious how others handle rate limits in no-backend tools.

## 4. r/javascript — Showoff Saturday thread only

> Built a GitHub Actions run comparison tool in vanilla JS — no framework, no bundler, no dependencies, 273 tests on `node --test`. Same core modules power a GitHub Action. Demo: https://ikooq.github.io/rundiff/?demo=slowdown · Code: https://github.com/ikooq/rundiff (author here). Feedback on the replay timeline UI welcome.

## 5. r/cicd — verify rules first

**Title:** Elapsed time vs the sum of jobs: a 306-job run that "takes" 2h50m and finishes in 4m28s

> [Use the "four ways to misread timing" points as the body, problem-first. Mention RunDiff in one line at the end with disclosure, only if the sub allows it.]

## 6. r/SideProject — only if the account passes the karma filter

> I made RunDiff: paste a public GitHub Actions run URL, see which jobs and steps got slower than earlier successful runs. Static page, no sign-in, MIT. I'm looking for honest feedback, especially from people who debug slow CI: what did you still have to open GitHub for? https://ikooq.github.io/rundiff/

## 7. r/devops — weekly self-promotion thread, later

Only when there is something new since the owner's earlier post, e.g. the Action leaving preview or a new case study. One short paragraph, authorship disclosed.

---

## Measuring

Record each post in [../../growth/EXPERIMENTS.md](../../growth/EXPERIMENTS.md): link, date, upvotes and comments at 24 h and 7 days, `reddit.com` referrer visits in GitHub traffic. If a post is removed, record it and do not repost.
