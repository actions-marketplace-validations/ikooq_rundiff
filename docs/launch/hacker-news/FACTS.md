# Hacker News — facts for the owner to write from

HN guidelines: "Don't post generated text or AI-edited text" ([newsguidelines](https://news.ycombinator.com/newsguidelines.html)); see [RULES.md](RULES.md). So there is **no draft text here**: the owner writes the title and any comment personally. No repeat Show HN. No vote requests, no second accounts, no asking friends to upvote or comment.

## What is allowed

A regular link submission of a substantive article the owner wrote (the Show HN page itself says reading material "should be regular submissions"). Best candidate: the owner's own version of "where the time went" or "four ways to misread timing", once published on DEV or a personal blog. Submit at most once; if it gets no traction, do not resubmit.

## Facts (all verifiable, measured 2026-12-16)

- 306-job run in actions/setup-python: sum of job durations ≈ 2 h 50 min; wall time 4 min 28 s; up to 262 jobs at once. [run](https://github.com/actions/setup-python/actions/runs/47980032370)
- Partial rerun in actions/runner: attempt 2 is 11 s shorter, 7 of 8 jobs have identical durations. [attempt 2](https://github.com/actions/runner/actions/runs/47853886128/attempts/2)
- Scheduled build in projectbluefin/server: median of 5 earlier successes 59 m 57 s, run 5 h 0 m 49 s (cancelled), +4 h 24 m in one step; maintainers reached the same step by hand in [#650](https://github.com/projectbluefin/server/issues/650).
- Validation: RunDiff matched the human-found job/step in 3 of 5 public slowdown issues, never the cause; failed on gradual growth and renamed jobs.
- Architecture: no backend, no dependencies, ~6,600 lines of ES modules, 307 tests (v0.25.0), the page connects only to api.github.com and, for workflow files at a run's commit, raw.githubusercontent.com, both without credentials, anonymous 60 req/h limit is the main constraint.

## Suggested structure for a comment (owner's words)

1. One sentence on what the article is about (the problem, not the tool).
2. The one surprising number.
3. What the tool does not do.
4. A question to readers: how do they decide a CI run is unusual?
