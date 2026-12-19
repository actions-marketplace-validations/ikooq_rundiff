# Help threads, round 3 (researched 2026-12-20)

The owner writes every answer in their own words. Stack Overflow and Habr ban AI-written text, so nothing here is meant to be pasted there. GitHub's Code of Conduct forbids unsolicited links to your own project. RunDiff is mentioned only where it would directly help the person who asked, and always with the disclosure "I build RunDiff". The notes below are facts and talking points, not draft replies.

How this was searched: GitHub Community discussions in the Actions category (GraphQL search on slow, slower, timeout, queued, cache, flaky, performance, longer, minutes, matrix, hang, restore, duration, retry and other terms, plus a full listing of Actions discussions created since 2026-11-15 with at most one human reply), GitHub issue and discussion search across other repos, the open issues of actions/cache, actions/runner, actions/runner-images and the setup-* actions, and the Stack Exchange API (tag github-actions, since 2026-11-15). Stack Overflow had no new unanswered question on the topic: the only matches were the excluded 80017951 and one already-accepted answer. Most new Actions discussions are queued-run or billing outages, and most new issues are trackers filed by coding agents in their own repos. Only six threads passed the bar of "a real person is stuck, and a careful answer would add something".

## Summary

| # | Link | What was asked | Created | Replies so far | Fit | RunDiff mention? |
|---|---|---|---|---|---|---|
| 1 | [perl5-dbi/DBD-MariaDB#255](https://github.com/perl5-dbi/DBD-MariaDB/issues/255) | Should CI cache the MariaDB/MySQL server tarballs, and why did the test cache miss on the second run? | 2026-11-30 | 6 comments, no PR yet | High | No: the cause is cache eviction, which the logs and docs explain |
| 2 | [community#214575](https://github.com/orgs/community/discussions/214575) | Hosted runner shuts down mid-pytest with no failure; a 1 s suite runs 5 to 11 min first | 2026-12-02 | 2 human replies (one is the OP) | High | No: a single private run; RunDiff is not the fix |
| 3 | [libical/libical#1562](https://github.com/libical/libical/discussions/1562) | Help wanted: the Windows vcpkg build is very slow because nothing is cached | 2026-12-18 | 2 comments + 2 replies (a volunteer offered) | High | No |
| 4 | [brianpartridge/orchard#63](https://github.com/brianpartridge/orchard/issues/63) | Plan to speed up a macOS CI job; wants per-step before/after tables over at least two runs | 2026-12-12 | 0 | Medium | Optional: the issue asks for a per-step comparison over several runs |
| 5 | [nosnoc/nosnoc_py#102](https://github.com/nosnoc/nosnoc_py/issues/102) | "Improve the slow CI situation": slow integration tests | 2026-12-01 | 0 | Medium | No |
| 6 | [actions/cache#1808](https://github.com/actions/cache/issues/1808) | Why is `cache-hit` false after a partial restore, and how to skip a build after any restore? | 2026-11-27 | 1 (the author's own workaround) | Medium | No |

---

## 1. perl5-dbi/DBD-MariaDB#255: cache the server tarballs, and why the second run missed

**Asked.** Someone from the MariaDB Foundation asked the maintainers to cache `~/cache`, because each of the roughly 200 matrix jobs downloads its server tarball from archive.mariadb.org on every push. A maintainer (choroba) tried it on a fork. The forced second run still printed `Cache not found`, and concluded the cache "is not persistent across action runs". Another maintainer asked whether they might be hitting a 10 GB limit. Nobody has confirmed the cause, and there is no PR yet.

**Facts checked.**
- The workflow on the default branch builds the matrix with yq and jq and runs the `build-n-test` job on `ubuntu-22.04` with `fail-fast: false`. Only `~/.cpan/sources` is cached, under the fixed key `cache-cpan`. ([ci.yaml](https://github.com/perl5-dbi/DBD-MariaDB/blob/master/.github/workflows/ci.yaml))
- choroba's test run [46758175040](https://github.com/choroba/DBD-MariaDB/actions/runs/46758175040) has 218 jobs and was a push to branch `db-cache` at b98345b. Its workflow adds `actions/cache@v6` on `~/cache` with key `cache-db-${{ matrix.server-version }}-${{ matrix.client-version }}`.
- Job logs for `perl-system/mysql-8.0.15/same-as-server/dbi-latest`, read through the API:
  - Attempt 1 (job 143039662676): `Cache not found` at 22:23:49, then `Cache saved with key: cache-db-mysql-8.0.15-same-as-server` at 22:25:38 UTC. The entry was 376,315,749 bytes (about 376 MB).
  - Attempt 2 (job 143071670998): `Cache not found for input keys: cache-db-mysql-8.0.15-same-as-server` at 23:17:10. It then saved the same key again. That save would not succeed if the entry still existed, because existing caches cannot be changed.
  - So the cache was saved and was gone about 52 minutes later. "Not persistent across runs" is not the right explanation: the entry was evicted.
- GitHub docs ([Dependency caching reference, Usage limits and eviction policy](https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching#usage-limits-and-eviction-policy)): the default limit is 10 GB per repository. When a repository exceeds it, GitHub saves the new cache and then evicts entries "in order of last access date, from oldest to most recent". Entries not accessed in 7 days are removed. The docs warn about "cache thrashing". Repo admins can raise the limit, and storage above 10 GB is billed.
- One entry is 376 MB, and the run has 218 jobs, each saving its own key. A large share of them saving a server tarball goes well past 10 GB in one run. The total size is an inference: I did not add up every job.
- The same log also shows `Path Validation Error: Path(s) specified in the action for caching do(es) not exist` for `~/.cpan/sources` on that `perl-system` job. The cpan cache is not saved from such jobs.
- `cache-cpan` is a fixed key. The docs say "You cannot change the contents of an existing cache", so whichever job saves it first wins until it is evicted. That matches grooverdan's remark that the cpan cache "seems to be missing".

**How to help.**
- Show the two log lines: saved at 22:25, not found at 23:17. This is the 10 GB eviction grooverdan suspected, not a lack of persistence. With about 200 keys of tens to hundreds of MB each, the matrix evicts its own entries within the run.
- Point out that the eviction affects their existing cpan cache too. Every key competes for the same 10 GB, so caching the tarballs naively could make the cpan cache miss more often.
- Options that fit the Foundation's goal of fewer archive downloads:
  - Cache per server version, not per server-client pair. The tarball depends on the server version, so this cuts the number of keys.
  - Cache only the downloaded archive, not anything extracted. Check what lands in `~/cache`: 376 MB for 8.0.15 is worth looking at.
  - Raise the repository cache limit in Settings > Actions. This is billed above 10 GB.
  - Store the old, immutable tarballs once somewhere the project controls, such as release assets on a dedicated repo, and download from there.
- Explain the cpan key: a fixed key never updates. A key such as `cache-cpan-${{ hashFiles(...) }}` or one per perl and DBI version, with a `restore-keys` prefix, keeps it fresh. Jobs where the path does not exist simply skip the save.
- Answer choroba's worry about stale dependencies directly. A key that names the exact server and client version can only restore that version's files. The earlier problem with wrong versions came from coarse keys, not from caching itself.

**RunDiff.** No. The question is about cache storage, and the logs answer it.

**Unverified.** The total cache size of one full run (not summed). Whether `~/cache` holds extracted files as well as the tarball.

---

## 2. community#214575: hosted runner shuts down mid-pytest

**Asked.** On a private repo, `pytest -q` on `ubuntu-latest` normally finishes the whole suite in about 1 second. After one commit, six attempts were cancelled after 4m53s to 11m01s. Each log stops at 24% and 48% progress and then shows "The runner has received a shutdown signal", with no failure or summary. The OP asks whether this is a known runner problem and how to find out why.

**Facts checked.**
- Thread content as described. One reply (naman-kumar2397) suggests checking the audit log, billing limits and the status page, adding `timeout-minutes`, and opening a Support ticket. Nobody has pointed out that a 1 s suite running for 5 to 11 minutes means the test process itself is stuck or growing. ([discussion](https://github.com/orgs/community/discussions/214575))
- Standard runners for private repositories have 2 CPUs and 8 GB RAM. Public repositories get 4 CPUs and 16 GB. ([GitHub-hosted runners reference](https://docs.github.com/en/actions/reference/runners/github-hosted-runners))
- A runner-images maintainer reproduced the same message by exhausting memory. Above RAM plus swap, "the runner was lost with the same shutdown message", and "once memory runs out, the VM stops responding before an OOM message can reach the log". The issue was closed as matching out-of-memory. ([actions/runner-images#15202](https://github.com/actions/runner-images/issues/15202), maintainer comment of 2026-11-05)
- The OP says the commit under test changed a test fixture (a missing field caused a KeyError). The earlier commit ran 296 passed and 2 failed in 1.02 s.

**How to help.**
- Reframe the evidence. A suite that takes 1 s cannot spend 5 to 11 minutes at 48% unless one test hangs or loops. A test that loops and allocates memory explains the shutdown message on an 8 GB private-repo runner. Cite the maintainer's reproduction in runner-images#15202.
- Find the test cheaply. Run `pytest -v` (or `-rA`) so the last test name is printed before the runner dies. Add `pytest-timeout` (for example `--timeout=60`) or set `faulthandler_timeout`, so a hanging test fails with a traceback instead of taking the VM down.
- Make memory visible. Run a background `free -m` or `vmstat 5` in the step, or check `/proc/meminfo` from a small step. If memory climbs, it is the test.
- Put a short `timeout-minutes` on the test step (for example 5) as well as on the job, so a stuck run ends fast with a clear status.
- Reproduce locally at the commit under test with `pytest -x -v` and the same Python, since the fixture changed in exactly that commit. It is cheaper than more reruns, and the OP has said they will not rerun again.

**RunDiff.** No. The repo is private, and the gap is obvious without a tool.

**Unverified.** The cause in this specific repo (private, logs not visible). The memory explanation is a strong hypothesis supported by #15202, not a confirmed diagnosis.

---

## 3. libical/libical#1562: Windows vcpkg build is slow because nothing is cached

**Asked.** The libical maintainer asks for help with CI. First on the list: a Windows build that uses vcpkg was "super-slow because it wasn't using a vcpkg cache". The maintainer also wants cppcheck and clang-tidy report steps and more build combinations. A volunteer (ksuther) offered to do it with an AI assistant, and the maintainer agreed.

**Facts checked.**
- In [build.yml](https://github.com/libical/libical/blob/master/.github/workflows/build.yml), the `build-windows` job runs on `windows-2022` with `timeout-minutes: 20`. The vcpkg configure line is commented out ("the vcpkg build is very slow"), and it used `%VCPKG_ROOT%\scripts\buildsystems\vcpkg.cmake` with `-DLIBICAL_GLIB=False`.
- [vcpkg.json](https://github.com/libical/libical/blob/master/vcpkg.json) lists `icu`, `libxml2` and `glib` as unconditional dependencies, plus `pkgconf`, `berkeleydb` and `libiconv` on Windows, with a `builtin-baseline`. In manifest mode, vcpkg builds glib and icu even when CMake is configured with `LIBICAL_GLIB=False`.
- The vcpkg GitHub Actions cache backend (`x-gha`) has been removed: "Removed: This feature has been removed from vcpkg" ([binary caching reference](https://learn.microsoft.com/vcpkg/reference/binarycaching)). Its tutorial page carries a caution that it is no longer maintained ([vcpkg-docs source](https://github.com/microsoft/vcpkg-docs/blob/main/vcpkg/consume/binary-caching-github-actions-cache.md)). Old blog posts that use `x-gha` no longer work.
- Supported alternatives in the same reference: the `files,<absolute path>[,rw]` provider, the default local cache (`VCPKG_DEFAULT_BINARY_CACHE`, otherwise `%LOCALAPPDATA%\vcpkg\archives`), and NuGet on GitHub Packages ([binary-caching-default](https://github.com/microsoft/vcpkg-docs/blob/main/vcpkg/consume/binary-caching-default.md)). `VCPKG_MANIFEST_FEATURES` and `VCPKG_MANIFEST_NO_DEFAULT_FEATURES` exist for CMake ([cmake-integration](https://github.com/microsoft/vcpkg-docs/blob/main/vcpkg/users/buildsystems/cmake-integration.md)).
- The windows-2022 image ships vcpkg and sets `VCPKG_INSTALLATION_ROOT=C:\vcpkg`. `VCPKG_ROOT` is not in the image's environment table ([Windows2022-Readme](https://github.com/actions/runner-images/blob/main/images/windows/Windows2022-Readme.md)).

**How to help.**
- Warn early that `x-gha` was removed. Many top search results still use it, and that will waste the volunteer's time.
- Simplest working pattern: set `VCPKG_DEFAULT_BINARY_CACHE` (or `VCPKG_BINARY_SOURCES=clear;files,<dir>,readwrite`) to a folder in the workspace. Wrap it in `actions/cache` with a key built from `hashFiles('vcpkg.json')`, the triplet and the runner image or vcpkg commit, plus a `restore-keys` prefix. Save it from pushes to master, so pull requests can restore it: caches created by a pull_request run are scoped to the merge ref.
- Biggest win before any caching: do not build glib and icu when they are not used. Move `glib` (and possibly `icu`) into a vcpkg manifest feature and enable it only in the configuration that needs it. As it stands, the vcpkg job compiles glib even with `LIBICAL_GLIB=False`.
- Use the vcpkg that ships with the image (`%VCPKG_INSTALLATION_ROOT%`), or pin your own checkout. The `%VCPKG_ROOT%` in the commented line may not be set on the runner unless the MSVC setup action sets it (unverified).
- For cppcheck and clang-tidy "report, don't fail": `continue-on-error: true` on those steps, with the output written to `$GITHUB_STEP_SUMMARY` or uploaded as an artifact. Keep them in their own job so they don't slow the build matrix.

**RunDiff.** No.

**Unverified.** Whether `ilammy/msvc-dev-cmd` sets `VCPKG_ROOT` on this runner. The actual vcpkg build time (the job was never run with vcpkg in the current workflow).

---

## 4. brianpartridge/orchard#63: investigate a faster macOS CI

**Asked.** The maintainer's own planning issue: how to make the `test` job on `xcode-27` faster, measuring first. It contains a per-step timing table (empty caches 9m37s, both caches 6m45s) and lists options. The acceptance criteria ask for a per-step before/after table, and the test plan says to "compare at least two CI runs for each option, because the runner's times change from run to run". It is explicitly not urgent ("start it when CI is slow enough to matter").

**Facts checked.**
- In [ci.yml](https://github.com/brianpartridge/orchard/blob/main/.github/workflows/ci.yml), the packages cache key is `packages-<os>-hashFiles(.xcode-version, Package.resolved)`, with a `restore-keys` prefix. The compilation cache key is `compilation-<os>-<same hash>` with no `restore-keys`, saved only when that exact key missed. So it is written once per lockfile and never picks up the app's own code. The issue says this too.
- Both caches use `actions/cache/restore` and `save`, and the save of the packages happens before the builds (so a failed build does not lose it).
- Cache scope: a pull_request run creates caches for the merge ref, which only re-runs of that PR can restore. Runs can restore from the current branch and the default branch ([docs](https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching#restrictions-for-accessing-a-cache)).
- From the issue: restoring both caches costs 33 s, and package tests take 155 to 170 s, of which the tests themselves take under 1 s.

**How to help.**
- Compilation cache: use a key that changes per commit on main, for example `compilation-<os>-<lockfile hash>-${{ github.sha }}`, with `restore-keys: compilation-<os>-<lockfile hash>-`. Save it only on pushes to main. PRs then restore the newest main entry, which contains the app's own code. This is the "refresh from main" option in the issue, made concrete.
- Keep an eye on the 10 GB repo cache limit once keys change per commit. Xcode compilation caches can be large, and old entries are evicted oldest-access first.
- The parallel-job option trades runner minutes for wall time. On a personal account, macOS concurrency is lower than Linux (see the [limits docs](https://docs.github.com/en/actions/reference/limits)), so a second macOS job may queue rather than run in parallel. Measure queue time as well as step time.
- The measurement plan is right. Step times on hosted macOS vary between runs, so compare the median of several runs per option, not one before and one after.

**RunDiff.** Optional, with disclosure. The issue literally asks for a per-step comparison of a run against earlier runs, which is what RunDiff produces. One sentence is enough: "I build RunDiff, which compares a run's jobs and steps with earlier successful runs, if you want that table without doing it by hand."

**Unverified.** Exact macOS concurrency for this account's plan. The size of the Xcode compilation cache.

---

## 5. nosnoc/nosnoc_py#102: improve the slow CI situation

**Asked.** A maintainer filed a one-line issue: the integration test suite has some quite slow tests, and something should be done. There are no details and no replies.

**Facts checked.**
- The default branch's [tests.yml](https://github.com/nosnoc/nosnoc_py/blob/main/.github/workflows/tests.yml) is old: a single job, virtualenv, and pytest with `--cov`. Recent PR runs use a newer file from the PR branches (for example `ap/cls-shift-warmstart`). That file has a matrix over Python 3.12, 3.13 and 3.14 on `ubuntu-latest`, runs `pytest ... --cov=nosnoc ... -n 2`, and has a separate `test_comment` job.
- Run [49524729510](https://github.com/nosnoc/nosnoc_py/actions/runs/49524729510) (PR from a fork, 2026-12-15): the "Run tests" step took 14m11s, 14m27s and 14m34s on 3.13, 3.14 and 3.12. Install took about 17 s. The tests are essentially the whole job.
- Recent PR runs take about 15 to 22 minutes in total (runs API listing, 2026-11-26 to 2026-12-15).
- Public-repo standard Linux runners have 4 CPUs ([runner reference](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)). The workflow uses `-n 2`.
- coverage.py's `sysmon` core is available on Python 3.12+ and the default on 3.14+ ([coverage config docs](https://github.com/nedbat/coveragepy/blob/master/doc/config.rst)). The 3.14 leg is no faster than 3.12, so tracing overhead is probably not the main cost (inference).

**How to help.**
- Measure first: `pytest --durations=25` prints the slowest tests in the existing log at no cost.
- `-n auto` (or `-n 4`) instead of `-n 2` uses all 4 CPUs on public-repo runners. This is a quick test if the solver tests are CPU-bound and independent.
- Mark the long integration tests (`@pytest.mark.slow`). Run them on one Python version per PR, or only on pushes to main or on a schedule, and keep the fast unit tests on all three versions. Right now the full 14-minute suite runs three times per PR.
- Note that the equal timings across 3.12, 3.13 and 3.14 suggest coverage overhead is not the bottleneck. Measure with and without `--cov` once before optimising that.
- Optional: the default branch's tests.yml differs from what PRs run. Worth syncing so the issue's discussion refers to one file.

**RunDiff.** No.

**Unverified.** Which tests are slow (the JUnit artifacts are kept for 1 day only). Why the `publish test results comment` job failed on the fork PR: a read-only token on fork PRs is likely, but I did not check.

---

## 6. actions/cache#1808: `cache-hit` is false after a partial restore

**Asked.** The author was frustrated that after a partial match the cache files are restored but `cache-hit` is `false`, so a step guarded by `cache-hit != 'true'` still runs the build. The author posted a workaround: use `actions/cache/restore`, check `cache-matched-key`, then save explicitly. No maintainer reply.

**Facts checked.**
- actions/cache README: `cache-hit` is "a string value to indicate an exact match was found for the key". It is `false` "when the cache is restored using `restore-keys`". The README recommends installing missing or updated dependencies after a partial match ([README](https://github.com/actions/cache/blob/main/README.md)).
- The restore action outputs `cache-primary-key` and `cache-matched-key` ("Key of the cache that was restored, it could either be the primary key on cache-hit or a partial/complete match of one of the restore keys"). For an all-or-nothing restore, leave `restore-keys` empty and use `fail-on-cache-miss` ([restore README](https://github.com/actions/cache/blob/main/restore/README.md)).
- GitHub docs describe the lookup as: an exact match on `key`, then partial matches of `key`, then `restore-keys` ([dependency caching reference](https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching#cache-action-usage)). That "partial matches of `key`" step is easy to miss and may explain surprise restores even without `restore-keys`.

**How to help.**
- Explain why the design is this way. A partial match is by definition a stale cache, so the default assumes the build must still run to update it. Skipping the build after a partial restore would save a cache that never changes again, because cache entries are immutable.
- Give the clean decision rule:
  - Run the build when `cache-hit != 'true'` (exact key missed).
  - Use `cache-matched-key != ''` only to know whether anything at all was restored.
  - If the build must be skipped only on an exact match, drop `restore-keys`.
- Mention the docs' lookup order (exact key, then partial key, then restore-keys), so readers know a prefix match can happen.
- Keep the tone factual. The thread is a rant, and a calm explanation with doc links helps later readers more than the author.

**RunDiff.** No.

**Unverified.** Whether the "partial matches of `key`" step in the GitHub docs behaves differently from `restore-keys` in the current action version (not tested).

---

## Considered and skipped

- [community#215953](https://github.com/orgs/community/discussions/215953) (partial-clone checkout stalls since 2026-12-18): already two good answers, including the point that `actions/checkout` retries `fetch` but not `checkout`. It is a platform incident.
- [community#214989](https://github.com/orgs/community/discussions/214989), and about 30 other "run stuck in queued, cancel returns 409" threads: platform-side, already answered (force-cancel, change the concurrency group, contact Support). Nothing to add.
- [community#215482](https://github.com/orgs/community/discussions/215482) (matching matrix jobs across runs): already well answered and marked answered. Close to RunDiff's domain, so commenting there would look promotional.
- [Kishor-git22/image-regonization#184](https://github.com/Kishor-git22/image-regonization/issues/184): fixed by the merged PR #186.
- [asouthgate/mini-connectivity#72](https://github.com/asouthgate/mini-connectivity/issues/72): the author says it was transient, and runs are back to about 2.5 minutes.
- [mem0ai/mem0#8318](https://github.com/mem0ai/mem0/issues/8318): resolved in the thread (the dead cache step is being removed).
- [actions/setup-node#1672](https://github.com/actions/setup-node/issues/1672), [actions/setup-go#820](https://github.com/actions/setup-go/issues/820), [actions/runner-images#15509](https://github.com/actions/runner-images/issues/15509): maintainers are already on them, and a fix is planned or rolling out.
- [aether-lang-dev/ae3d#1317](https://github.com/aether-lang-dev/ae3d/issues/1317), [DataBoar/data-boar#2584](https://github.com/DataBoar/data-boar/issues/2584), [Cloeille/picsou-finance#1003](https://github.com/Cloeille/picsou-finance/issues/1003), [blockdalegend/evolutionarycicd#38](https://github.com/blockdalegend/evolutionarycicd/issues/38): trackers written by coding agents in their own repos, each with its own plan. An outside comment would add little.
- Stack Overflow: no qualifying new question since 2026-11-15.
