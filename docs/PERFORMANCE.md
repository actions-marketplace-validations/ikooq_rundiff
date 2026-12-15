# RunDiff performance

Measured on 2026-12-15 with Node.js 22.22.2 on a Windows desktop with 12 logical processors. Times are the mean of five runs after one warm-up, on synthetic runs with 20 steps per job and 50 different start times. A browser on a phone will be slower; it was not measured.

| Jobs | `compareRuns` | `investigatePair` | Summary text | Markdown summary | History of 5 runs plus `investigateHistory` |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 5.1 ms | 1.2 ms | 0.1 ms | 1.0 ms | 12.3 ms |
| 100 | 19.7 ms | 3.0 ms | < 0.1 ms | 3.0 ms | 81.2 ms |
| 1,000 | 134.4 ms | 10.5 ms | < 0.1 ms | 11.9 ms | 754.5 ms |

- The investigation summary adds little: about 10 ms at 1,000 jobs.
- A history of five runs with 1,000 jobs each takes about three quarters of a second, almost all of it in the five comparisons. All of this runs on the page's main thread, so the page does not respond during that time. The largest public runs seen so far had 234 jobs.
- On seven real public runs (1 to 18 jobs), `investigateHistory` took 0.02 to 0.18 ms.
- Network time dominates real analyses: from a few seconds to over a minute for runs with more than 100 jobs (see VALIDATION.md).

To repeat: build synthetic snapshots like those in `test/core/investigation.test.js` at the sizes above and time the functions with `performance.now()`.
