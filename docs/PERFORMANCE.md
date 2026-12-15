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

## Run cache memory

Measured on 2026-12-16 with Node.js 22.22.2 (`--expose-gc`), on the same desktop. Each snapshot was built as the page builds it: GitHub's JSON parsed from text, `normalizeRun`, then the copy the cache keeps. Heap after garbage collection, divided by the number of snapshots held. Step names repeat as they do in real runs; job names are all different.

| Jobs × steps | Jobs and steps | Held per snapshot | As JSON | Bytes per job or step |
| ---: | ---: | ---: | ---: | ---: |
| 18 × 12 | 234 | 0.07 MB | 0.04 MB | 308 |
| 100 × 20 | 2,100 | 0.58 MB | 0.32 MB | 287 |
| 234 × 15 | 3,744 | 1.03 MB | 0.57 MB | 289 |
| 1,000 × 19 | 20,000 | 5.74 MB | 3.01 MB | 301 |

- A cached snapshot holds about 300 bytes per job or step, whatever the run's size.
- Until v0.22.4 the cache was bounded only by its 90 entries. Ninety runs at the per-run limit of 20,000 jobs and steps held **483 MB**. Reaching that takes about 900 requests in one tab, some fifteen hours of the anonymous quota, but nothing stopped it.
- Since v0.22.4 it also keeps at most 140,000 jobs and steps: seven runs at the limit, **36.7 MB** measured. That is a history (a candidate and five earlier runs) and then the history of the next run, which shares five of them, so moving on by one run reads only the new run. Ninety runs of 18 jobs still fit (5.8 MB); of runs of 234 jobs, 37 fit (37.2 MB).
- A cache hit hands out a copy: 25 to 40 ms for a snapshot of 20,000 jobs and steps, against ten pages from GitHub.
- Not measured: memory in a browser. `performance.memory` is coarse and delayed in Chrome, so the numbers above are from Node, whose JavaScript engine is the one Chrome uses.
