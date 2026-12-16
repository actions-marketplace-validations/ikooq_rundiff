# Video scripts

All videos are recorded from the live site (https://ikooq.github.io/rundiff/, v0.23.0) in headless Edge at 1280×720, dark theme, with a scripted browser session; no editing beyond captions. Synthetic examples carry an on-screen label. Rendered MP4/GIF files are kept outside the repository (owner's local folder `rundiff-growth-private/videos/`, next to the checkout) to keep the repository small; they are attached to posts directly.

## 1. "Why did this run get slower?" — 15 s [real run]

File: `rundiff-15s-history.mp4` / `.gif`, vertical `rundiff-15s-history-vertical.mp4`.

| Time | Screen | Caption |
| --- | --- | --- |
| 0–3 s | Empty form; a public run URL is typed | "Paste one GitHub Actions run URL" |
| 3–6 s | **Analyze history** → loading | "RunDiff finds the last 5 successful runs" |
| 6–11 s | Result: elapsed vs median, What stands out | "Outside the range of all 5. Job `build` +4 h 20 m, one step" |
| 11–15 s | Replay of the run beside an earlier run | "Replay both on one clock" |

Run: projectbluefin/server 42451136898 (⚠ third-party repository, owner approval before posting). Uses ~9 anonymous API requests.

## 2. Failed run — 30 s [real run]

File: `rundiff-30s-failed.mp4`.

| Time | Screen | Caption |
| --- | --- | --- |
| 0–5 s | **Previous successful run** tab, paste failed run URL | "A run failed. What failed first?" |
| 5–10 s | Result loads | "RunDiff finds the previous success" |
| 10–18 s | "What failed first": job, step, time, **Open log on GitHub** | "First failing job and step, with the log link" |
| 18–25 s | Warning "did not succeed, so its shorter time is not a speedup" | "A failed run isn't faster" |
| 25–30 s | Job table, outcome changes first | "Everything else that changed, in order" |

Run: vitejs/vite 49494778937 vs 49491336318 (⚠).

## 3. The Action — 45 s [real workflow, preview]

Not recorded yet: the job summary is visible only to signed-in GitHub users, so it must be recorded by the owner (screen recording of `https://github.com/ikooq/rundiff/actions/workflows/rundiff.yml` → latest run → Summary). Script:

| Time | Screen | Caption |
| --- | --- | --- |
| 0–10 s | `.github/workflows/rundiff.yml` in the repository: `workflow_run` trigger, `uses: ikooq/rundiff@<sha>` | "Add one workflow" |
| 10–20 s | Actions tab: Checks run finishes, RunDiff run starts | "Runs after your CI" |
| 20–38 s | Job summary: history table, What stands out | "The comparison lands in the job summary" |
| 38–45 s | ACTION.md install section | "Preview. Pinned by commit. Feedback welcome." |

Only after the main developer confirms the Action is ready for outside users.

## 4. Replay demo — 12 s [synthetic]

File: `rundiff-replay-demo.mp4` / `.gif` (recorded). Built-in **Slower run** example; label "Synthetic demo example · no API request" is burned in.

## Mobile check

Captions are ≥22 px at 1280 width (≈11 px on a 375 px phone, readable in the GIF at 800 px). The vertical cut crops to the result panel.
