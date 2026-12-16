# P6: posts 1, 2, 4 and 10, ready to post

Final texts for the four posts in [PACKAGE.md](../../growth/PACKAGE.md) P6, updated 2026-12-16 from [POSTS.md](POSTS.md).
- Every link returned HTTP 200 on 2026-12-16.
- Numbers are the same measured runs as in [CASES.md](../../growth/CASES.md).
- Short versions fit X (280, with links counted as 23) and Bluesky (300 graphemes); counts are given.

**Before posting**
- The owner needs to say which accounts exist (LinkedIn, X, Bluesky, Mastodon). The agent has no access to any of them, so the owner posts by hand.
- No platform requires an AI label for these posts. They are short, factual and written for the owner's account. If the owner wants to say so anyway, the line is: "Drafted with an AI assistant; numbers checked against the linked runs."
- No hashtag spam. At most `#GitHubActions` on LinkedIn and X.
- Do not ask for stars, likes or reposts. Reply to comments yourself.

**Order:** one post every 2–3 days, so each gets its own replies.

| Day | Post | Why first |
| --- | --- | --- |
| 1 | 1: elapsed vs sum | Pure fact; no product in the post, so it earns trust |
| 3 | 2: partial reruns | Same style; a second useful fact |
| 5 | 4: the 15-s video | First post that shows the product |
| 8 | 10: asking for runs where it did not help | Needs some readers first |

---

## Post 1: elapsed time vs the sum of jobs

**Published on LinkedIn 2026-12-16** (https://www.linkedin.com/feed/update/urn:li:activity:7538857200824401920/). Lesson: a post with no product name left readers with a card for someone else's repository (LinkedIn previews the first link). Every post now names RunDiff and puts its link first, so the card shows RunDiff.

**LinkedIn** (as published)

> I build RunDiff, a free open-source page for GitHub Actions: paste a run URL and see which jobs and steps got slower than earlier runs. No sign-in, runs in the browser.
> https://ikooq.github.io/rundiff/
>
> One thing it keeps people from getting wrong: a run in actions/setup-python has 306 jobs. Their durations add up to about 2 h 50 min, but the run took 4 min 28 s from start to finish, because up to 262 jobs ran at the same time.
>
> The sum is runner time; wall time is what a pull request waits for. RunDiff never adds parallel jobs together: it compares wall time and shows how many jobs overlapped.
>
> Longer write-up with more real runs: https://dev.to/ikooq/your-github-actions-run-got-slower-here-is-how-to-find-where-the-time-went-9jh

**X / Bluesky** (X 211, Bluesky 252)

```
306 jobs in one GitHub Actions run. Sum of their durations: ~2h50m. Wall time: 4m28s, because up to 262 ran at once.

When someone says "CI got slower", ask: runner time or waiting time?

https://github.com/actions/setup-python/actions/runs/47980032370
```

Likely question: "How was the sum computed?" From the jobs API, `completed_at − started_at` per job, summed. Billable minutes are different again: rounded up per job, with multipliers for Windows and macOS.

## Post 2: partial reruns

**LinkedIn**

> Attempt 2 of a GitHub Actions run looked 11 seconds faster than attempt 1.
> Seven of its eight jobs had exactly the same durations, to the second.
>
> "Re-run failed jobs" runs only some jobs again; the others are carried over with their earlier timing. Compare attempt 2 of one run with attempt 1 of another, and you are mixing old and new data. Put /attempts/N in the URL when you compare.
>
> The run: https://github.com/actions/runner/actions/runs/47853886128/attempts/2

**X / Bluesky** (X 197, Bluesky 197)

```
A rerun of a GitHub Actions run looked 11 s faster. But 7 of its 8 jobs had the same durations to the second: carried over from attempt 1, not rerun.

Comparing timings? Pin /attempts/N in the URL.
```

## Post 4: the 15-second video

**Media** (in the local folder `rundiff-growth-private/videos/`, not in the repo):
- `rundiff-15s-history.mp4` for LinkedIn and X;
- `rundiff-15s-history-vertical.mp4` (1080×1920) for mobile-first feeds;
- `rundiff-15s-history.gif` where video is awkward.

The loading wait is cut and labelled "loading shortened" in the video.

The run in the video (projectbluefin/server) is already named publicly in the approved DEV article, so naming it here adds nothing new. The earlier ⚠ is covered by P1.

**LinkedIn**

> When a GitHub Actions run suddenly takes much longer, the first question is where the time went.
>
> In this video: a nightly build that usually takes about an hour ran for 5 hours and was cancelled. RunDiff takes the run URL, finds the last five successful runs of the same workflow, shows the run is outside their range, and names the step that took +4 h 24 min.
>
> It shows where, not why. Free, open source (MIT), runs in the browser with no sign-in: https://ikooq.github.io/rundiff/

**X / Bluesky** (X 257, Bluesky 266)

```
A nightly build that usually takes ~1 h ran 5 h and was cancelled. Pasting the run URL into RunDiff shows it was outside the range of the last 5 successes, and one step took +4h24m.

Where, not why. Free, open source, in the browser: https://ikooq.github.io/rundiff/
```

The first-person line from the old draft ("I paste its URL…") is gone: it described a habit of the owner's that nobody confirmed.

## Post 10: asking for runs where it did not help

**LinkedIn**

> I'm looking for GitHub Actions runs where RunDiff did *not* help.
>
> If you have a public run that surprised you (slow, flaky, failed), paste it into https://ikooq.github.io/rundiff/ and tell me what you still had to open GitHub for. There is a short form for that: https://github.com/ikooq/rundiff/issues/new?template=investigation-feedback.md
>
> Honest "it didn't help" reports are the most useful ones.

**X / Bluesky** (X 186, Bluesky 250)

```
I'm looking for GitHub Actions runs where RunDiff did NOT help. Paste a public run into https://ikooq.github.io/rundiff/ and tell me what you still had to open GitHub for: https://github.com/ikooq/rundiff/issues/new?template=investigation-feedback.md
```

---

## After posting

Send the post URLs. They go into [EXPERIMENTS.md](../../growth/EXPERIMENTS.md); on day 3 and day 7, read the repository's referrers (`gh api repos/ikooq/rundiff/traffic/popular/referrers`) and the platform's own counts. Only numbers that can be seen are recorded; no tracking links are added.
