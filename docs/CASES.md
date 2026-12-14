# Public runs to try in RunDiff

These observations were checked on 2026-12-09 through RunDiff's anonymous GitHub API client. They are measurements of the selected attempts, not explanations for timing changes. Open the [live demo](https://ikooq.github.io/rundiff/) and choose the indicated mode. GitHub may later remove runs or change API availability.

## One URL: compare with five earlier successes

Choose **Compare with history** and paste [this RunDiff CI run](https://github.com/ikooq/rundiff/actions/runs/48256689554). The client found five earlier completed, successful first attempts of the same workflow on `main`: [48256348967](https://github.com/ikooq/rundiff/actions/runs/48256348967), [48185358094](https://github.com/ikooq/rundiff/actions/runs/48185358094), [48184229829](https://github.com/ikooq/rundiff/actions/runs/48184229829), [48079123956](https://github.com/ikooq/rundiff/actions/runs/48079123956), and [48078426699](https://github.com/ikooq/rundiff/actions/runs/48078426699). Their elapsed-time median was **18 s**; the candidate was **14 s**, an observed **4 s decrease**. All five had known elapsed times. Each run in this example has one `test` job; its job-duration median was 14 s and the candidate's job duration was 11 s.

The offline **Try history example** uses a deliberately larger difference so you can understand the view without relying on the API.

The run also works as a test of the path from history to detail: choose **Replay** beside an earlier run, then **Back to history**. Neither makes an API request.

## Two URLs: a small ordinary comparison

Choose **Compare two runs** and paste [baseline 48073243238](https://github.com/ikooq/rundiff/actions/runs/48073243238/attempts/1) and [candidate 48073941369](https://github.com/ikooq/rundiff/actions/runs/48073941369/attempts/1). Both have one job. Observed run elapsed time was **9 s → 8 s**; no comparison warnings appeared. This is a quick way to see the form, result, replay, and share link with little API usage.

## Parallel matrix: 306 jobs per attempt

Compare [setup-python baseline 47743795977](https://github.com/actions/setup-python/actions/runs/47743795977/attempts/1) with [candidate 47980032370](https://github.com/actions/setup-python/actions/runs/47980032370/attempts/1). Each attempt had **306 jobs**, requiring four pages of job results. The run elapsed times were **211 s → 268 s**, an observed **57 s increase**. Jobs can overlap; adding 306 job durations would not be the run elapsed time. This example consumes more anonymous API requests than the small comparison. A transient HTTP 504 occurred on the first check; a retry succeeded.

## Rerun: attempt coverage matters

Compare [actions/runner attempt 1](https://github.com/actions/runner/actions/runs/47853886128/attempts/1) with [attempt 2](https://github.com/actions/runner/actions/runs/47853886128/attempts/2). Both selected attempts contained eight jobs. Their observed elapsed times were **186 s → 175 s**, an **11 s decrease**. RunDiff warns that a rerun can contain only selected jobs and that some step durations here are unknown. Presence differences across attempts cannot, by themselves, establish a workflow definition change.

## Reproduce from a terminal

```sh
npm run smoke:live -- https://github.com/ikooq/rundiff/actions/runs/48073243238/attempts/1 https://github.com/ikooq/rundiff/actions/runs/48073941369/attempts/1
```

The smoke script writes snapshots and an HTML report under ignored `work/live/`. The five-run history can be explored from the browser or its synthetic example. All live examples require access to public GitHub runs and are subject to anonymous API limits.
