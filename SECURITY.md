# Security

## Reporting a problem

Please do not put the details of a security problem in a public issue. Private vulnerability reporting is not turned on for this repository yet. Until it is, open an issue that says only that you have a security report, with no details, and the maintainer will arrange a private channel.

## What RunDiff does with data

- **Web app and browser extension:** they read public GitHub Actions data anonymously from `api.github.com`. The web app also reads workflow files from `raw.githubusercontent.com`, and so does the extension's optional matrix check. Both are read without credentials. There is no backend, no account, and no analytics. Imported files stay in the browser.
- **GitHub Action:** it uses the job's own token with `actions: read`, sends it only to `api.github.com`, and never checks out, downloads, or runs code from the analyzed run. It writes only the job summary and step outputs, and never comments on pull requests. For a private repository the summary has no link to the public web app.
- **Command line:** a token from `GITHUB_TOKEN` or `RUNDIFF_TOKEN` goes to `api.github.com` only and never appears in its output.
- **Imported text:** run, job, and step names from GitHub are treated as untrusted text:
  - the page sets them with `textContent`;
  - the Markdown and HTML exports escape them;
  - the Action keeps them out of its log;
  - the command line removes control characters from them.

Details: [docs/ACTION.md](docs/ACTION.md), [docs/CLI.md](docs/CLI.md), [extension/PRIVACY.md](extension/PRIVACY.md).
