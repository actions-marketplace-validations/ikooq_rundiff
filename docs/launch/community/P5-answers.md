# P5: answers without promotion

Four threads from [AUDIENCE-RESEARCH.md §4](../../growth/AUDIENCE-RESEARCH.md) (Q2, Q3, Q5, Q6). All four were re-read on 2026-12-16, and every fact below was checked against the source linked next to it.

**Rules for all four:**
- The owner writes the answer in their own words. These are fact sheets and outlines, not text to paste.
  - Stack Overflow [bans AI-generated content](https://stackoverflow.com/help/gen-ai-policy).
  - The GitHub Community threads are already full of AI and vendor replies, so only a visibly hand-written, specific answer helps.
- **No link to RunDiff, no mention of it.** The value is the answer itself; the owner's profile is enough.
- One answer per thread. No follow-up pushes.

## Priority

| # | Thread | State on 2026-12-16 | Worth answering? |
| --- | --- | --- | --- |
| 1 | [SO 79747212](https://stackoverflow.com/questions/79747212): Docker build 19–20 min → 5–6 min, and image size | 2 answers (scores −1 and 0), none accepted | **Yes.** Two gaps nobody covered: image size, and one obfuscator process per file. |
| 2 | [SO 79066332](https://stackoverflow.com/questions/79066332): .NET build on Windows twice as slow | **0 answers**, last activity 2026-08-28 | **Yes.** The first answer, with new facts from `setup-dotnet` v6.1.0. |
| 3 | [community#164672](https://github.com/orgs/community/discussions/164672): Node matrix slow | Accepted answer from 2025-07; one AI/vendor reply 2026-12-15 | **Yes, short:** the accepted answer's cache example is unsafe for a Node matrix. A correction helps later readers. |
| 4 | [community#187614](https://github.com/orgs/community/discussions/187614): best practices to speed up workflows | Accepted answer; 3 later replies, all from vendors (Sengi, Skipbox, Depot) | **No.** The asker got an answer in February; another general list adds nothing. Skip unless something new comes up. |

---

## 1. SO 79747212: Docker build time and image size

**What exists.** The two answers cover layer order (`COPY . .` before the build), BuildKit cache mounts, and `type=gha` layer cache. One adds the caveat that cache mounts start empty on a new hosted VM. Nobody answered the second half of the title (image size), and nobody touched how the obfuscator is invoked.

**Outline:**

1. **The obfuscation loop starts one Node process per file.** The log shows the step taking ~292–300 s in each environment. `javascript-obfuscator` accepts a directory and handles every `.js` file under it in one process. With `--output` to another folder, it writes the same tree there. [Source: README, "Obfuscate directory recursively"](https://github.com/javascript-obfuscator/javascript-obfuscator#obfuscate-directory-recursively). It also has `--exclude` for the `spec`/`dto` paths ([CLI options](https://github.com/javascript-obfuscator/javascript-obfuscator#cli-options)). Suggest trying that first and comparing the step time. Do not promise a number; it has not been measured.
2. **`--self-defending true` also costs build time and runtime.** Mention it only as a trade-off for them to weigh. No figure.
3. **The other ~15 minutes.** The obfuscation is ~5 of the ~20 minutes. Ask them to look at the `#N DONE` times in the BuildKit log for every step, or the step durations on the job page, before optimising anything else. Likely candidates to check: `npm install -g npm@latest`, `npm install`, `npm run build`, and the `apk add` of a full toolchain.
4. **Image size (not answered yet).** Use a multi-stage build:
   - a build stage with `build-base`, `*-dev` packages, `python3`, `g++` and devDependencies;
   - a final `node:22-alpine` stage with only the runtime libraries (`cairo`, `pango`, `jpeg`, `giflib`, `librsvg`, without `-dev`), `npm ci --omit=dev`, and the obfuscated `dist`.

   Also: `.env.production` is copied into the image. Point out that this bakes secrets into a layer, and anyone who can pull the image can read them. That alone is worth the answer.
5. Optional: `npm ci` instead of `npm install` for reproducible installs from the lockfile.

## 2. SO 79066332: .NET publish on Windows vs macOS vs Ubuntu

**What exists.** Nothing. The question asks three things: why `setup-dotnet` is slower on Windows, why restore and publish are slower, and whether any of it can be optimised.

**Facts checked:**

- **.NET 8 is already on all three images.** The `toolset-2022.json` and `toolset-2025.json` files for Windows list SDK versions 8.0, 9.0, 10.0 and 11.0, and so does `toolset-2404.json` for Ubuntu ([runner-images toolsets](https://github.com/actions/runner-images/tree/main/images/windows/toolsets)). So the "Setup .NET" time is not a full install of a missing SDK. Before v6.1.0, the action looked up the latest `8.0.x` online and ran the installer script, and it also installed an LTS runtime first.
- **`actions/setup-dotnet` v6.1.0 (2026-11-03) added two inputs for this** ([release notes](https://github.com/actions/setup-dotnet/releases/tag/v6.1.0), [README](https://github.com/actions/setup-dotnet#readme)):
  - `check-latest: false` reuses an SDK already installed and skips SDK resolution and download.
  - `skip-lts-prepass: true` skips the extra LTS runtime install.
  - Alternatively, drop `setup-dotnet` entirely when the preinstalled 8.0 SDK is enough, pinned with `global.json`.
- **Restore.** Use `setup-dotnet` with `cache: true`. It needs `packages.lock.json` (`RestorePackagesWithLockFile`) and otherwise throws an error ([README, caching](https://github.com/actions/setup-dotnet#caching-nuget-packages)). Then publish with `--no-restore`.
- **Not Defender.** A common guess is antivirus scanning. On GitHub-hosted Windows images, Windows Defender real-time monitoring is turned off and `C:\` and `D:\` are excluded ([Configure-WindowsDefender.ps1](https://github.com/actions/runner-images/blob/main/images/windows/scripts/build/Configure-WindowsDefender.ps1)). Saying so in the answer is useful, because it rules out the usual explanation.
- **For the rest:** suggest measuring instead of guessing. `dotnet publish … -bl` writes an MSBuild binary log (open in MSBuild Structured Log Viewer), or `-clp:PerformanceSummary` prints time per target and task. Comparing two or three runs per OS also shows how much of the gap is noise. Do **not** claim a specific cause for the remaining Windows gap; nothing here measures it.

## 3. community#164672: Node.js matrix (short correction)

**What exists.** The accepted answer's first example caches `**/node_modules` with the key `${{ runner.os }}-node-${{ hashFiles('**/package-lock.json') }}`. The key does not include the Node version, so every leg of the matrix shares one `node_modules`.

**Outline (3–5 sentences):**

- With a Node-version matrix, that key restores the same `node_modules` into every leg. Native addons compiled for one Node version can then fail on another.
- `npm ci` deletes an existing `node_modules` before installing ([npm docs](https://docs.npmjs.com/cli/commands/npm-ci)), so that cache is thrown away anyway.
- The actions/cache examples say: "It is not recommended to cache `node_modules`, as it can break across Node versions and won't work with `npm ci`" ([examples.md, Node – npm](https://github.com/actions/cache/blob/main/examples.md#node---npm)).
- Use `setup-node` with `cache: npm`, which caches `~/.npm`. The 2026-12-15 reply already says this; the point here is only to flag the unsafe example for later readers.
- Also: the example pins `actions/cache@v3` and `setup-node@v3`. Recommend current major versions.

Tone: a correction for future readers, not criticism of the person who answered.

## 4. community#187614: skip

Answered in February and accepted. Since then, three vendors have replied with their runners. A "measure first" reply (time each step across several recent runs, then fix the step that grew) would be correct, but nobody is waiting for it there. Keep that angle for a thread where someone actually asks how to find the slow step.
