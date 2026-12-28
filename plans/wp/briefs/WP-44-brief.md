# WP-44 brief: Task 12: release tooling (WP-44)

Task 12 of wave 4 (`docs/superpowers/plans/2026-12-27-vein-wave-4.md`; its text is below). Branch `w4/wp-44`, worktree `../vein.worktrees/wp-44`, cut from `wave-4` (prefix `w4`). Merged `--no-ff` by the lead. Group B, after Task 4 has merged, beside Tasks 5 and 6a. In `apps/vein/` you hold only `main.blood`, `about.blood` and their tests; Task 5 holds `cli.blood` and `generate_cmd.blood` beside you.

## Read first, in order

1. `AGENTS.md` (tooling is written in Blood; the only shell is commands a person types) and `plans/wp/briefs/COMMON.md` ("Wave 4 conventions": child processes, real services).
2. This brief.
3. Your row in `plans/STATUS.md`: WP-44.
4. `plans/wp/ledger.md`: "Wave 4 (lead)": W4-1, W4-28, W4-40, OQ-3; P92 (the binary holds only what `vein new` writes); C18; "Task 16" (WP-39: Debian 13 and `lld` for Blood in a container) and `plans/wp/WP-39.md` ("Real runs on Blood 0.0.25": the Linux arm64 build, and the second-`blood`-command finding at line 392).
5. `docs/design/2026-12-24-vein-design.md`: 9.16 (the host-package recipe), 6.4; `docs/design/2026-12-24-vein-contracts.md`: 22 (`veincli.run`; you add `run_stamped` and `BuildStamp` through the lead).
6. Your note `plans/wp/WP-44.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## The task (the plan's text)

**Files:** `tools/vein-release/**` (new), `apps/vein/main.blood`, `about.blood`, their tests, contracts 22 (`run_stamped`, `BuildStamp`), `plans/wp/WP-44.md`.

- **Step 1 (stamping, tests first):** `vein about` unstamped prints today's three lines; stamped it prints the fourth (W4-40); `veincli.run` is `run_stamped` with no stamp.
- **Step 2 (`vein_release.main -- build --out dist`):** writes a host package for the working tree's commit (refusing a dirty tree), builds it with its own store for this machine's target, runs the built `vein about` and compares the stamp, packs the archive (through `std` if it has an archive writer, checked with `blood map`; else `tar` as a child with an argument array) and writes `SHA256SUMS`. Tests drive the pure parts (the host package text, the archive's name, the sums file); the build itself is the task's recorded run.
- **Step 3 (`-- linux --arch arm64|amd64`):** the same build inside `debian:trixie-slim` for the platform, `BLOOD_CPU=generic`; then, in a fresh container of that platform with Blood installed, the unpacked `vein` runs `about`, `new`, `check` and `test` on a new app. x86-64 runs under emulation on this machine: if the build or the run does not finish in two hours, stop and report (OQ-3's fallback).
- **Step 4:** on macOS, the same four commands with the unpacked binary in a scratch folder, fetched with `curl` from a local file server to prove no quarantine prompt. Gates 1, 2, 3. Commit.

## What is where today

- `tools/vein-release` does not exist; `plans/wp_map.yml` gives it to WP-44 (it was `tools/release` in the design until W4-40 named it). It needs a `package.blood` (package `vein_release`, entry `vein_release.main`) and, if the checker asks, a member line in `workspace.blood` and a row in `tools/vein-check/table.blood`: those two files are the lead's and WP-00's, so name the lines you need under "Contract text for the lead" unless the dispatch gives them to you. Dependencies stay inside design 5's approved list; a need beyond it stops for the lead.
- `veincli.run` is `apps/vein/main.blood:14`: `pub fn run(args: Vec<str>) -> u8 needs { std.sys.Fs, std.sys.Env, std.sys.Process, std.sys.Stdio, std.sys.Clock, std.sys.Random }` (contracts 22). `about` is `apps/vein/about.blood` (private; `about_text` in its tests). Outside an app it prints three lines today: `vein 0.6.0`, `blood toolchain 0.0.25`, `not in an app (no package.blood here)`.
- "Contracts 22" is in your file list, and the contracts are the lead's: give the exact text for `run_stamped` and `BuildStamp` under "Contract text for the lead" unless the dispatch gives you the file.
- The two vendored licences are `vendor/hotwire/LICENSE-turbo` and `vendor/hotwire/LICENSE-stimulus`; `LICENSE` is at the root.
- `dist/` is an output folder: it is not committed (say what ignores it; `.gitignore` is the lead's).
- The install page and the README are Task 13's to rewrite from your "What users see" (downloads first, "Build from source" second); Task 4's tests hold the recipe's tag and the quoted `vein about` output, so say exactly what a stamped and an unstamped `vein about` print.
- Every temporary workspace (the host package, the new apps the unpacked binary makes) lives outside the repository with its own `BLOOD_DB` and is deleted; `ls ~/.cache/blood/v1/ws | wc -l` must not grow. Containers are named `vein-w4-…`, use Docker Hub images only (`debian:trixie-slim`) and are removed.
- Nothing is uploaded by this task. The artefacts for the release are built at the release candidate (Task 14) and uploaded to the tag's GitHub Release at the checkpoint on the owner's word.

## Rulings that bind this task (quoted)

- **W4-40**: Release tooling: `tools/vein-release` (package `vein_release`, entry `vein_release.main`) builds `vein` from a host package at the commit being released, with its own store, and writes `dist/vein-<version>-<target>.tar.gz` (`vein`, `LICENSE`, the two vendored licences, `README.txt`) and `dist/SHA256SUMS`. Linux targets are built inside `debian:trixie-slim` containers the tool starts. Stamping: `veincli.run_stamped(args, stamp: BuildStamp)` with `pub struct BuildStamp { pub commit: str, pub target: str }`; a stamped `vein about` prints a fourth line `build <commit, 12 characters> <target>`; an unstamped build prints the three lines it prints today. The host-package recipe stays on the install page as "Build from source". No install script.
- **OQ-3** (owner): prebuilt `vein`: yes. macOS arm64, Linux arm64, Linux x86-64 (glibc, `BLOOD_CPU=generic`), built by a Blood tool; uploaded to the tag's GitHub Release at the checkpoint on the owner's word. If the x86-64 build cannot be built and run under emulation, it is left out and the site says so.
- **W4-1**: `vein.gen.VEIN_VERSION = "0.6.0"`; the archive's `<version>` is that constant.
- **P92**: the binary is self-contained: no data folder.
- Global Constraints: child processes (`blood`, `docker`, `tar`, `git`) take argument arrays, a timeout and an environment that carries no `*_MASTER_KEY`.

## Named risks you pin

- A dirty tree is refused: the archive is the commit it names, and the built `vein about` must print the stamp the tool gave it or the build fails.
- The stamp is text the tool chose (a commit id, a target name), written into a generated host package: it is validated (hex of a fixed length; a target from a fixed list) before it is written into Blood source, so no argument can inject code into the host package.
- `SHA256SUMS` names every archive in `dist/` and nothing else; an archive holds exactly the five files, with no path that leaves its folder.
- The x86-64 fallback is a stop-and-report, not a silent omission: the report says what ran, for how long, and where it stopped.
- The second-`blood`-command failure in a later image layer (ruling 39-linux-second-command) will meet a build inside a container: one `RUN` or one container command per workspace, as the generated Dockerfile does.

## STATUS items routed to this task

1. **From the Linux runs (STATUS row WP-43, "never run"): x86_64 Linux.** Where: `site/docs/installation/index.html:113` says "x86-64 has not been tried"; no code. Step 3 runs it under emulation, or reports OQ-3's fallback.
2. **Work-packages, the WP-44 row:** "Build and package the self-contained `vein` binary … version stamping." Steps 1 to 4.

Routed elsewhere, for your information: the WP-44 row's own routed check (the README's and the site's recipe name `VEIN_VERSION`'s tag) is Task 4's (W4-28).

## Gates and report

Global Constraints as in COMMON.md "Wave 4 conventions". Gates 1, 2, 3 (`blood test apps/vein tools/vein-release`, `blood check`, `blood lint pkg apps tools examples`, `blood run vein_check.main`). Report as `impl-common.md` says, with: each recorded run (macOS arm64, Linux arm64, Linux x86-64): the commands, how long, the archive's name and size, its sum, what the unpacked `vein` printed for `about`, `new`, `check` and `test`; "What users see" (the download's name and contents, the three commands a user copies, the fourth `vein about` line, which targets exist); "Contract text for the lead" (contracts 22; the workspace and table lines); upstream symbols (P48); that no container and no scratch folder is left.
