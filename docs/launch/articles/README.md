# Article drafts

| Draft | Angle | First site | Then |
| --- | --- | --- | --- |
| [why-your-workflow-got-slower.md](why-your-workflow-got-slower.md) | Problem-first: find where a slow run spent its time; real cases; where RunDiff does not help | DEV (canonical) | Hashnode / Medium with `canonical_url` → DEV |
| [same-job-name-different-work.md](same-job-name-different-work.md) | Matrix jobs that keep their name while the runner changes; rust-analyzer before/after | DEV, a week after P1 | — |
| ~~[reading-github-actions-timing.md](reading-github-actions-timing.md)~~ | Superseded: repeats P1 | — | — |
| [no-backend-ci-tool.md](no-backend-ci-tool.md) | Architecture: no backend, CSP, null-not-zero, anonymous API limit | DEV | Habr: a Russian version written for Habr readers, not a machine translation |

## Before publishing — required

1. **The owner reads, fact-checks and edits each draft into their own voice.** Every number links to a public run; re-check the links on the day of publishing.
2. **AI disclosure.** These drafts were prepared with an AI assistant. DEV asks authors to disclose AI assistance and to fact-check it ([DEV guidelines for AI-assisted articles](https://dev.to/guidelines-for-ai-assisted-articles-on-dev), [code of conduct](https://dev.to/code-of-conduct)); use DEV's disclosure option or a line at the end. Habr and Medium: check their current rules on the day.
3. **Hacker News does not accept generated or AI-edited text** ([guidelines](https://news.ycombinator.com/newsguidelines.html)). Do not paste any of this into HN. See [../hacker-news/](../hacker-news/) for facts the owner can write from.
4. **Third-party repositories** (projectbluefin/server, vitejs/vite, astral-sh/ruff, actions/*, pallets/flask) are named as public examples. Keep the neutral wording: an observation, not a mistake of the project. Owner approves naming them.
5. **Canonical URL.** Publish on one site first; on the others set the canonical link to it (DEV: `canonical_url` front matter; Hashnode: "Originally published at"; Medium: import tool sets canonical). Habr gets a separate Russian article, not a duplicate.
6. **No requests for stars, likes or shares.**
