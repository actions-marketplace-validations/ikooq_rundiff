# Browser extension campaign (draft, 2026-12-16)

Facts checked against `extension/` (manifest 0.4.0), [docs/extension/GROWTH-KIT.md](../../extension/GROWTH-KIT.md) and a real recording made today. Nothing here is published.

## What we can say, and what we must not

| Say | Do not say |
| --- | --- |
| A preview extension for Chrome, Edge and Firefox (temporary add-on) that adds **Analyze with RunDiff** to public GitHub Actions run pages | That it is in the Chrome Web Store, Edge Add-ons or Firefox Add-ons (nothing is submitted) |
| No sign-in, no token, no cookies, no analytics; zero requests until you press the button, about 10 anonymous requests for one "Earlier runs" analysis | That it works on private repositories or GitHub Enterprise |
| Earlier runs (median of up to 5 successes), Previous success, Saved baseline with Swap, What failed first, Copy Markdown, share link, Open full investigation | That it finds a "root cause", or anything about why a job got slower |
| MIT, same analysis code as the web app; since 0.5 an **opt-in** matrix check (off by default; reads workflow files from raw.githubusercontent.com when on) | That the matrix warning is on by default |
| Since 2026-12-17: download a ZIP from the [extension-v0.7.0 release](https://github.com/ikooq/rundiff/releases/tag/extension-v0.7.0), unzip, "Load unpacked" (Firefox: temporary add-on) | "One-click install", "available in the store" |

**Installation barrier: reduced on 2026-12-17.** The main developer published ready ZIPs for Chrome/Edge and Firefox in the [extension-v0.7.0 release](https://github.com/ikooq/rundiff/releases/tag/extension-v0.7.0) (reproducible, with SHA256SUMS). Testers no longer need git or Node, but still need Developer mode and "Load unpacked"; a store listing would remove that step. Posts published on 12-16 still say "load it unpacked from the repo"; new posts point to the release.

## Angles (pick one per post; every post names RunDiff with its link first)

1. **The button:** "I added a button to GitHub Actions run pages that compares the run with its previous successful builds."
2. **No context switch:** "You are already on the run page when you wonder 'is this slow?'. Now the answer is on that page."
3. **Privacy first:** "A GitHub extension that asks for no token: it reads public run data anonymously and only when you click."
4. **The real example:** "rust-analyzer's nightly release, one click: 1 m 7 s slower than the median of 5 earlier successes, but the job changes inside go both ways: Windows −9 m, Linux +4 m 44 s."
5. **Baseline workflow:** "Pin a known-good run as your baseline, then press the button on any other run to compare."

Angle 4 is the strongest: real numbers, honest ("the total hides changes in both directions"), and it shows what the panel is for.

## Demo assets (made 2026-12-16 from real public data)

Recorded with `docs/growth/demo/record-extension.mjs`: a temporary Chrome profile with the built extension, signed out, on [rust-analyzer run 41367183126](https://github.com/rust-lang/rust-analyzer/actions/runs/41367183126). GitHub API answers came through `gh`, like the extension's own browser checks. Nothing on screen was edited. Captions were added afterwards, and the loading wait (about 7 s) is cut and labelled as cut.

| Asset | Where | Notes |
| --- | --- | --- |
| 15 s MP4, 1280×800 | private folder `rundiff-growth-private/ext-demo/rundiff-extension-15s.mp4` | Run page → button → panel → largest job changes |
| 15 s vertical MP4, 1080×1920 | `…/rundiff-extension-15s-vertical.mp4` | Panel crop for Shorts/Reels/LinkedIn mobile |
| 15 s GIF, 800 px, about 1 MB | `…/rundiff-extension-15s.gif` | For README or DEV |
| Uncut real-time recording, 22.7 s | `…/realtime.mp4` | Shows the real loading time |
| Cover 1280×720 | [images/extension-cover-1280x720.jpg](../../growth/images/extension-cover-1280x720.jpg) | DEV / video cover |
| Button on the run page | [images/extension-button-rust-analyzer.jpg](../../growth/images/extension-button-rust-analyzer.jpg) | |
| Panel with results | [images/extension-panel-rust-analyzer.jpg](../../growth/images/extension-panel-rust-analyzer.jpg) | |
| Web app matrix warning, same runs as a pair | [images/webapp-matrix-warning-rust-analyzer.jpg](../../growth/images/webapp-matrix-warning-rust-analyzer.jpg) | From the public web app today |
| Store-size screenshots (1280×800) by the main agent | [docs/extension/store/](../../extension/store/) | Real public runs |

What the panel showed (real, 2026-12-16): this run took 26 m 20 s against a median of 25 m 13 s over 5 earlier successes on master, so it was 1 m 7 s slower (+4.4%). Largest job changes: `dist (x86_64-pc-windows-msvc)` −9 m 10 s, `dist (x86_64-unknown-linux-gnu)` +4 m 44 s, `dist (x86_64-apple-darwin)` +2 m 37 s.

### 30 s and 45 s scenarios (scripts, not recorded yet)

**30 s.** 0–3 s run page. 3–5 s press the button (loading cut and labelled). 5–12 s panel summary. 12–18 s scroll to `dist (x86_64-apple-darwin)` +2 m 37 s and its step "Dist". 18–24 s press **Open full investigation**; the web app opens the same comparison. 24–30 s **Copy Markdown**, then paste into an issue draft (a local text area, not a real issue).

**45 s.** The 30 s scenario, then a pair comparison in the web app of [41257001362](https://github.com/rust-lang/rust-analyzer/actions/runs/41257001362) (macos-14) and [41367183126](https://github.com/rust-lang/rust-analyzer/actions/runs/41367183126) (macos-15), showing the warning "gives 2 jobs different matrix values … os: macos-14 → macos-15". End on a real job summary written by the Action in [RunDiff's own workflow](https://github.com/ikooq/rundiff/actions/workflows/rundiff.yml).

Recording these needs the web app step scripted in the same browser. The page calls the API anonymously, so record at most once an hour.

## Posts (drafts)

**LinkedIn / Bluesky (angle 4):**

> RunDiff now has a browser extension preview: a button on GitHub Actions run pages that compares the run with earlier successful runs, right on the page.
> https://github.com/ikooq/rundiff/tree/main/extension
>
> On rust-analyzer's nightly release it said: 1 m 7 s slower than the median of 5 earlier successes. The total hides more than it shows. Inside, the Windows dist job was 9 minutes faster and the Linux one almost 5 minutes slower.
>
> No sign-in or token. It only reads public data, and only when you press the button. It's a preview: you load it unpacked from the repo for now. I'd like to hear where it gets in the way.

**X (≤280):**

> RunDiff extension preview: a button on GitHub Actions run pages that compares the run with earlier successes, without leaving GitHub. On rust-analyzer's release: +1m7s overall, yet Windows −9m and Linux +4m44s inside. No token. https://github.com/ikooq/rundiff/tree/main/extension

(Final text, 251/280 on X; also used on Bluesky, 280/300.)

## Beta testing (voluntary)

The feedback goes into a pinned issue **in our own repository**: no DMs, no posts in other repositories.

**Pinned issue:** opened and pinned on 2026-12-16 as [#40](https://github.com/ikooq/rundiff/issues/40) (P19 approved).

Title: `Extension preview: tell us where it gets in the way`

> (Body updated on 2026-12-18 with the ZIP install steps from the [extension-v0.7.0 release](https://github.com/ikooq/rundiff/releases/tag/extension-v0.7.0); the questions below are unchanged.)
>
> The RunDiff extension adds **Analyze with RunDiff** to public GitHub Actions run pages. It is a preview: you install it unpacked ([steps](https://github.com/ikooq/rundiff/tree/main/extension#installation)). A report that it did not help is as useful as one that it did.
>
> If you try it, a comment with any of these helps:
> 1. How hard was the install? Where did you get stuck?
> 2. Was it clear what the button does before you pressed it?
> 3. Did the panel answer your question, or did you still open the logs? What for?
> 4. What data was missing?
> 5. Anything broken (browser, page, run URL)? No private links, please.
> 6. Would you use it again? What would make you come back?
>
> Please don't include tokens or private repository data.

Where to point people: the extension README, the pinned issue, and the existing [investigation feedback template](https://github.com/ikooq/rundiff/issues/new?template=investigation-feedback.md).
