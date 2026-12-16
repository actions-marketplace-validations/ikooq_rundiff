# Positioning

Checked against the product on 2026-12-16 (v0.23.0). Every sentence below describes something the live demo does today. Banned: "revolutionary", "game-changing", "ultimate", "AI-powered" (there is no AI), "best", promises of saved time or money, invented quotes or numbers.

## What RunDiff is, in one breath

A free, open-source web page that takes a public GitHub Actions run URL and shows where its time went compared with earlier successful runs: the jobs and steps that changed, the first failure, and a replay of two runs on one clock. No sign-in, no install, no backend.

## Candidate lines

| Line | Strength | Weakness | Verdict |
| --- | --- | --- | --- |
| Why did your GitHub Actions run get slower? | The question people actually type and post (see [AUDIENCE-RESEARCH.md](AUDIENCE-RESEARCH.md)) | Promises "why"; RunDiff answers "where" | Use as a **headline question**, answered with "where" in the next line |
| Compare GitHub Actions runs in seconds. | Clear category, matches search phrase "compare GitHub Actions runs" | "in seconds" depends on API speed and quota; history takes 2–11 s in tests | Use without "in seconds" |
| Investigate slow and failed GitHub Actions runs. | Covers both use cases | Abstract | Good for descriptions |
| Paste a GitHub Actions URL. See what changed. | Shows the zero-setup action | "what changed" may suggest code diffs | **Primary tagline** |
| Replay your CI and find timing changes. | Distinctive visual | Replay is the second thing people need, not the first | Use for GIF/video posts |

## Chosen positioning

**"Paste a GitHub Actions run URL. See where the time went."**

Reasoning, in order of evidence:

1. The people we can reach today ask "which job/step got slower" and assemble tables by hand (five public issues in the sibling check; threads in [AUDIENCE-RESEARCH.md](AUDIENCE-RESEARCH.md)). "Where the time went" is exactly the answer RunDiff gives, and only that.
2. The established tools (Datadog CI Visibility, Trunk, BuildPulse, CICube and others in [COMPETITORS.md](COMPETITORS.md)) need sign-up, installation or a token. The honest differentiator is zero setup for a public run, so the action "paste a URL" goes in the line.
3. It avoids the trap of "why": RunDiff never claims a cause, and every case shows that.

Alternative positions considered:

- **"Lightweight CI analytics"** — puts RunDiff against dashboards with months of history, where it loses (no trends, no private repos in the web app).
- **"GitHub Actions timeline visualizer"** — accurate for Replay, but timeline actions (e.g. Kesin11/actions-timeline) already own that phrase, and visuals alone do not answer the investigator's question.

## Descriptions by length

**≤50:** `See where a GitHub Actions run spent its time.` (47)

**≤100:** `Paste a public GitHub Actions run URL and see which jobs and steps changed against earlier runs.` (96)

**≤160 (meta description):** `Compare a GitHub Actions run with earlier successful runs: see which jobs and steps got slower, what failed first, and replay two runs. Free, no sign-in.` (152)

**≤300:** `RunDiff compares a public GitHub Actions run with up to five earlier successful runs of the same workflow. It shows where the run sits against their median, which jobs and steps changed most, which step failed first, and a replay of two runs on one clock. Open source, in the browser, no sign-in.` (292)

## Elevator pitch (spoken, ~30 s)

When a GitHub Actions run suddenly takes twice as long, the first question is where the time went. GitHub shows one run at a time, so people open five runs and copy durations into a table. RunDiff does that table for you: paste the run URL and it finds the earlier successful runs, shows whether this one is outside their range, and names the job and step that changed most. It runs in your browser, needs no account, and it is open source. It tells you where to look, not why it happened.

## Technical description

RunDiff is a static site in plain JavaScript ES modules with no runtime dependencies. The browser calls the GitHub REST API directly (anonymous for public repositories, 60 requests an hour per IP). From one run URL it searches up to 300 runs of the same workflow and branch, picks up to five earlier first-attempt successes by run number, pins attempts, paginates jobs, and computes per-job and per-step medians. Wall time is never derived from summed parallel jobs; unknown durations stay `null`. Reruns, different branches, different job sets, and small samples produce explicit warnings. Results export to Markdown, standalone HTML, PNG and SVG; share links contain only run URLs. A preview GitHub Action runs the same code after a workflow and writes the comparison to the job summary. 307 tests (v0.25.0); checked on 110 public runs from 22 repositories.

## Explaining it to a user (one paragraph, plain)

Paste the link of a GitHub Actions run (the page that ends in `/actions/runs/123…`). RunDiff looks up the last five times the same workflow succeeded and shows whether this run was unusual, which job took longer, and which step inside it. If the run failed, it shows the first failing step and a link to its log. Nothing is installed and nothing is stored.

## Listing texts

### GitHub Marketplace (when the owner and main developer agree to list the Action)

- **Name:** `RunDiff — compare workflow run timing` (check uniqueness; see [../launch/marketplace/MARKETPLACE.md](../launch/marketplace/MARKETPLACE.md))
- **Description (≤125):** `Compare each workflow run with earlier successes and write the slower jobs, steps and first failure to the job summary.` (118)

### Product Hunt / directories

- **Tagline (≤60):** `Paste a GitHub Actions run URL, see where the time went` (55)
- **Description (≤260):** `RunDiff compares a public GitHub Actions run with earlier successful runs and shows which jobs and steps changed, what failed first, and a replay of two runs. Free and open source; runs in the browser with no sign-in or backend.` (226)
- **Topics:** Developer Tools, GitHub, Open Source, DevOps.
- **First comment (maker):** what problem prompted it, what it deliberately does not do (causes, private repos in the web app, trends), and a request for runs where it was not useful.

### AlternativeTo / SaaSHub / LibHunt

`Open-source web tool that compares GitHub Actions runs. Paste one public run URL to compare it with up to five earlier successful runs, or two URLs to compare a pair. Shows job and step timing changes, the first failing step, and a two-run replay. No account, no backend, MIT.`

Alternative to (only where true): manual comparison in the GitHub UI; CI analytics dashboards for a one-off investigation. Do not claim feature parity with them.
