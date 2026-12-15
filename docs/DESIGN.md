# RunDiff interface direction

RunDiff is a timing workbench for developers investigating GitHub Actions. The first screen asks **Why did your GitHub Actions run change?**, offers three offline examples (**Slower run**, **Failed run**, **Five-run history**), and keeps the URL field on the first screen of a 390 × 844 phone. The help on finding a run URL is folded into **Where do I find a run URL?** and still describes the fields to screen readers. The synthetic preview uses the same 4:08 and 8:00 durations as the bundled example; no example makes a network request.

Every result starts with **What stands out**: a few labeled observations, never causes. The history view then gives the earlier median with its coverage beside it (`From 4 of 5 earlier successes`, in the warning color when runs are missing), the candidate, and the observed change. A shared dot scale shows each earlier run and the candidate. Unknown durations have no dot. A failed candidate's summary line uses the error color whatever its time did.

The two-run replay uses a shared ruler. Baseline uses a violet stripe; candidate uses solid mint. Each run is aligned to its own start. The selected moment is one vertical line across the tracks, and the readout names active jobs and steps. **Play** moves the line across the ruler in 20 seconds at 1× (2× and 4× available); with reduced motion it moves in one-second steps, and the readout's live region is muted until playback stops. It visualizes timing and overlap, not a dependency graph or root cause.

## Themes

The page follows `prefers-color-scheme` until the visitor chooses **Dark** or **Light** in the top bar. `src/theme-init.js` runs before the page is drawn and stores only the word `dark` or `light` under `rundiff-theme`; **System** removes it. All colors are tokens in `styles/app.css`, defined once for light and once for `:root[data-theme=dark]`.

| Role | Light | Dark |
| --- | --- | --- |
| Page | `#f1f4f9` | `#0b111c` graphite navy |
| Surface | `#ffffff` | `#121a28` |
| Text / muted | `#18243a` / `#495b72` | `#e6ecf5` / `#a3b1c6` |
| Accent (links, primary button in dark) | `#275e92` | `#5eead4` teal, `#2dd4bf` button |
| Baseline (violet) | `#6854ab` | `#a998f5` |
| Candidate (emerald) | `#087c66` | `#34d3a6` |
| Slower (orange) | `#8a410a` | `#fb9a52` |
| Errors (red) | `#b42318` | `#f87171` |

The opener and the replay stay dark in both themes. Durations use a monospaced face and tabular figures. `test/ui/contrast.test.js` checks every text pair against 4.5:1 and bars, control borders, and the focus ring against 3:1, in both themes.

## Exported images

PNG and SVG exports always use the dark theme's colors, so a picture looks the same wherever it is posted: baseline violet, candidate mint, slower orange, faster green, failure red. They use system fonts and are 1200 units wide; the PNG is drawn at twice that. The time axis uses round steps such as 0, 1 m, 2 m.

## Layout and access

At narrow widths the opener, inputs, dot chart, tracks, and controls stack without horizontal page overflow from 320 to 1920 px. Controls keep a visible focus ring and touch targets of at least 44 px; a native range input and native selects provide keyboard control. Forced-colors mode retains borders, dot outlines and labels. Synthetic IDs render as plain text so the demo never implies a fake GitHub run is live.
