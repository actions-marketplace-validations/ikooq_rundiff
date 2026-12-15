# v0.1.0 execution plan

## Ownership

| Agent | Branch | Owned paths | Deliverable |
| --- | --- | --- | --- |
| 1: integration | main | src/github/, src/io/, src/samples/, src/main.js, action/, action.yml, scripts/, package.json, .github/, README.md, docs/, test/integration/, test/action/ | GitHub fetcher, sample data, application wiring, import/export, local server, CI, final release checks |
| 2: comparison | feat/comparison-core | src/core/, test/core/ | Pure deterministic comparison engine and boundary tests |
| 3: interface | feat/comparison-ui | index.html, src/ui/, styles/, test/ui/ | Responsive accessible comparison UI and UI-specific checks |

Agents 2 and 3 must not edit shared contract, package.json, main.js, each other's files, or integration files. They may work in parallel against CONTRACT.md. Use temporary in-memory fixtures inside owned tests for development; never commit real private run data.

Integration handoff: agent 2 completed commit 9724b5b. Agent 3 reached its usage limit after writing four UI modules. The integrator preserved them in commit bb54c99, merged both branches, and completed HTML, CSS, UI checks, and boundary repairs after the user supplied the handoff. The shared CONTRACT.md remained unchanged.

## Integration order

1. Implement comparison and interface independently against the frozen contract.
2. Agent 1 reviews and integrates both branches, adds live GitHub data, sample snapshots, JSON import, and standalone export.
3. Verify URL validation, pagination, rate-limit errors, rerun attempts, missing timings, ambiguous matches, untrusted strings, keyboard flow, mobile layout, and offline demo.
4. Check at least one real public pair plus deterministic fixtures. CI must run actual tests.
5. Replace foundation README with verified setup, limitations, screenshots, a demo, and release notes. Publishing launch posts is a separate user-authorized task.

## Completion gate

The repository foundation is not a finished app. v0.1.0 is complete only when the documented demo and public-run comparison work, import/export behave as documented, relevant tests pass, and limitations are explicit. Never estimate GitHub star counts as a guaranteed outcome.
