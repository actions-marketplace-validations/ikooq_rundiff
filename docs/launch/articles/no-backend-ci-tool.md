---
title: "Building a CI investigation tool with no backend, no build step and no dependencies"
status: draft — needs owner approval before publishing
target: DEV (en); Habr (ru translation, separate original, not a cross-post)
tags: javascript, webdev, githubactions, opensource
disclosure: "This is about RunDiff, a project I build. Prepared with an AI assistant; facts checked against the repository on 2026-12-16 (v0.25.0)."
---

# Building a CI investigation tool with no backend, no build step and no dependencies

RunDiff compares GitHub Actions runs: paste a run URL and it shows which jobs and steps changed against earlier successful runs. The goal was something you can open from a link in a pull request and use immediately, so it has no server, no sign-in, and no npm dependencies. About 6,600 lines of plain ES modules (web app and Action), 307 tests on `node --test`. Here is what that constraint forced, and what it cost.

## The browser talks to GitHub directly

There is no backend to proxy requests. The page calls `https://api.github.com` from the visitor's browser, anonymously. Public repositories need no token for reading Actions data, so nobody has to paste a secret into a web page.

The cost is GitHub's anonymous limit: **60 requests an hour per IP address**. A two-run comparison of small workflows takes about 4 requests. A five-run history takes 8–15, because the tool searches for earlier runs, then loads jobs for each, paginating at 100 jobs per page. A 306-job matrix needs four pages per run.

Things that helped:

- **Do not fetch on page load.** A share link fills the form but requests nothing until the visitor presses the button. Opening a link in Slack previews costs nobody quota.
- **Reuse what you have.** Runs loaded for the history are reused when you open one of them in the replay.
- **Fail with a way out.** When the limit is reached, the page says when it resets and offers offline examples that need no request.
- **Show the budget.** Large runs are labeled as using more requests.

It is still the main weakness. People behind one office NAT or VPN share the 60 requests. Background scripts on the same network can use the quota before a visitor clicks anything.

## Content Security Policy without headers

GitHub Pages cannot send custom HTTP headers, so the CSP lives in a `<meta>` element:

```
default-src 'self'; connect-src https://api.github.com https://raw.githubusercontent.com; script-src 'self';
style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'
```

The page can talk to exactly two origins: the GitHub API, and raw.githubusercontent.com for workflow files (more on that below). That makes the "no backend, no tracking" promise checkable by anyone with DevTools rather than a sentence in a README. A test keeps the meta tag, the build output and the local dev server's header identical.

## Treat every string from GitHub as hostile

Workflow names, job names and step names come from other people's repositories. They end up in the page, in Markdown you paste into a PR, in a standalone HTML report, and in SVG. Each output has its own escaping: `textContent` in the DOM (never `innerHTML` with data), an escaping function for HTML reports, XML escaping for SVG, and for Markdown a pass that breaks `@mentions`, `#123` issue references and emoji codes with a zero-width space so a pasted summary cannot ping someone or link the wrong issue.

## Unknown is not zero

A job that never started has no duration. Storing that as `0` makes it look like the fastest job in the run and turns a "+100%" into nonsense. Every duration in RunDiff is a number of milliseconds or `null`, and every calculation propagates `null`. A percentage change from a zero baseline is `null` too, not infinity.

## Parallel jobs are never added

Run elapsed time is the span from the run's start to the last job's completion, not the sum of jobs. The replay draws both runs on one shared clock so you can see overlap; it never infers dependencies between jobs.

## Matching is by exact name, and that is a trade-off (with one check)

Jobs and steps are matched across runs by their exact names, including matrix suffixes. A duplicate name is ambiguous and stays unmatched. A renamed job shows up as one removed and one added. Smarter matching would sometimes be right and sometimes confidently wrong; for an investigation tool I preferred "I cannot pair these" over a guess. Real consequence: when a job moves into a reusable workflow and becomes `build-and-deploy / build (ubuntu)`, RunDiff reports that different jobs ran.

The opposite problem is harder: a matrix job named `dist (${{ matrix.target }})` keeps its name when its runner changes from macos-14 to macos-15. In 692 workflow files from 52 public repositories, 65 of 423 matrix jobs were named from only some of their values. So since v0.25.0 RunDiff reads the workflow file at each run's commit and warns when a job it matched by name ran with different hidden values. Two constraints shaped it:

- **No YAML dependency.** The project takes none, so it has a small YAML reader written for this check. It refuses what it does not understand instead of guessing; a refused file gives no warning rather than a wrong one. It read all 692 surveyed files.
- **No quota.** The file at a fixed commit never changes and is public, so it comes from raw.githubusercontent.com, outside the 60-request API limit. That is why the CSP lists a second origin. The file is parsed as data and never executed.

## No build step

The source in `src/` is what the browser runs. The Pages build only copies files and appends content hashes (`?v=1e9f57307482`) for cache busting. There is no bundler to configure and nothing to audit in `node_modules`, because there is no `node_modules`. The trade-off is writing small things by hand: a small fake DOM for view tests, the Markdown and HTML report writers, PNG export through a canvas.

## The same code as a GitHub Action

Because the core is pure functions (`src/core/` has no DOM and no network), the GitHub Action imports it directly. After a workflow finishes, the Action loads the run and its history and writes the same comparison to the job summary. It is still a preview, pinned by commit.

## What I would do differently

- Put the rate limit front and center from day one: it shapes every design decision.
- Write the "where it does not help" section of the docs early. Testing on real slowdown issues showed that gradual growth over months and renamed jobs are blind spots; saying so up front saves people time.

Code, tests and docs: [github.com/ikooq/rundiff](https://github.com/ikooq/rundiff). The [offline examples](https://ikooq.github.io/rundiff/?demo=slowdown) work without any API request. If you have built something similar, I would like to hear how you handled the anonymous limit.
