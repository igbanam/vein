# Upgrade work package brief: Blood 0.0.25 port (wave 3b Task 2, WP-UP25-port)

Filled from `UPGRADE.md`. The pin is workspace-wide, so this one brief covers every package (plan:
one port task on one branch). `COMMON.md` holds the shared mechanics. Where they differ, this
brief and the ledger rulings B1 to B18 (`plans/wp/ledger.md`, "Wave 3b (Blood 0.0.25 upgrade,
lead)") win over the plan.

Everything below was measured by Task 1 on 2026-12-27 in scratch folders, on the trunk at 90a813f.
You do not need to derive any of it again; you do need to run the gates, because the pin has not
moved yet.

## Header

- Upgrade: Blood `0.0.23` to `0.0.25` (0.0.24 is skipped; 0.0.25 is a patch over it with no
  breaking change of its own). Survey: `plans/upstream/0.0.23-0.0.25/survey.md`: **16 findings,
  0 blocked** (Break 7, Convention 9; no flipped fact, no overtaken stand-in, no capability
  finding).
- Packages: `veincli` (the one code break), `vein.gen` (the pin and version constants, generated
  texts), `tools/vein-accept`, `tools/vein-upstream` (test rows), `examples/blog`, and the pin
  texts. Owning WPs: WP-2A (`apps/vein`, `pkg/vein/gen`), WP-03 (`examples/blog`), LEAD (tools,
  documents).
- Branch and worktree: `w3b/port` in `../vein.worktrees/w3b-port`, from trunk `wave-3b` after
  Task 1 has merged. This task moves the pin (procedure step 6) on its own branch.
- Toolchain for this work: `0.0.25`. The first commit sets `toolchain: "0.0.25"` in
  `workspace.blood` and runs `blood pkg update` and `blood pkg fetch` (`blood pkg` takes no
  `--db`).

## Read first

1. `docs/upgrading-blood.md` (procedure; steps 5 and 6 are this task's).
2. The plan, Task 2, and its Review Focus 1, 2, 4 and 5.
3. Ledger "Wave 3b": the quoted release notes, and rulings B7 to B18.
4. `plans/upstream.md`, "Re-tried on Blood 0.0.25".
5. Under 0.0.25: `blood guide upgrading` (new), `blood guide packages`, and
   `~/.blood/toolchains/v0.0.25/share/migrations/` (`UPGRADE.md`, `api-diff.txt`,
   `to-0.0.24.blood`).

## Running `blood` in this wave

- Begin every command with `export PATH=$HOME/.blood/toolchains/v0.0.25:$PATH;` and confirm
  `blood --version` prints `blood 0.0.25 (store vintage #e480e909)` once. Never change the
  machine's default toolchain.
- **0.0.25 refuses a pin below 0.0.24** (B11): in a folder still pinned 0.0.23 every verb answers
  `blood: ./workspace.blood pins Blood 0.0.23, which is older than the minimum allowed checkout pin
  0.0.24; raise the pin, or set BLOOD_TOOLCHAIN=0.0.23 (or BLOOD_TOOLCHAIN=local) if you trust this
  checkout` (exit 2; a standalone package says `./package.blood`). So set the pin first, then
  `blood pkg update`. Anything you must still run on 0.0.23 (a comparison) needs
  `~/.blood/toolchains/v0.0.23` first on `PATH`. The same refusal stops the published v0.4.x
  install recipe (a host package pinned 0.0.23) and every command in an app made by v0.4.0 on a
  fresh Blood; `BLOOD_TOOLCHAIN=0.0.23` exported makes both work, through `vein` too (measured,
  B11). That is Task 3's to write; it is here so you know why gate 8's host package, the adapters
  package and every generated manifest must carry the new pin in the same commit.
- A program started by `blood run` or `blood test` that itself starts `blood` gets the binary on
  `PATH`, whatever `BLOOD_TOOLCHAIN` says (U8, still true on 0.0.25). With 0.0.25 first on `PATH`
  and the pin at 0.0.25 this is what you want for gate 8.
- Every `blood` command except `blood pkg ...` takes `--db <worktree>/.blood/store` right after
  the verb. Scratch workspaces live outside the repository with `BLOOD_DB` inside their own folder.
  Record `ls ~/.cache/blood/v1/ws | wc -l` before and after the gates (it was 4 at the end of
  Task 1; one entry belongs to another session and is not ours to remove).
- The 0.0.25 store format is new (`CACHE_FORMAT` 37): the worktree's store is rebuilt on the first
  command. That is expected.

## Findings and decisions

`Break` and `Convention`: fix without asking. Nothing here needs a ruling you do not already have.

| # | Class | Subject | Before | After | Decision |
|---|---|---|---|---|---|
| 1–3 | Break | `veincli (blood check)`, `(blood lint)`, `(blood test)` | passed | `[access] rejected view_escapes: borrowed view (borrowed at expr 0) (veincli:veincli.markup_step) at apps/vein/check_cmd.blood:243:31` | One refusal (B7). In `markup_step`, `for line in scan.trusted` (line 237) borrows `scan`; line 243 passes the owned `scan.findings` on. Restructure so no owned part leaves a borrowed value: for example take `scan` apart with a `let` pattern before the loop, or print from a clone of `trusted`. Do not `.clone()` `findings` if moving works. No behaviour changes: the literal-markup tests of `apps/vein/check_cmd_tests.blood` must pass unchanged, and they are the pin. It is not the false refusal 0.0.25 fixed. |
| 4 | Break | `vein_accept (blood test)`, `tools/vein-accept/steps_tests.blood:208` | passed | "the host package pins the workspace's toolchain" fails | A pin test. `HOST_TOOLCHAIN` (`tools/vein-accept/steps.blood:229`) moves to `"0.0.25"` in the commit that moves the pin. |
| 5 | Break | `vein_check (blood test)`, `tools/vein-check/graph_tests.blood:43` | passed | "the generator's toolchain is the workspace's pin" fails | A pin test. `VEIN_TOOLCHAIN` (`pkg/vein/gen/new_app.blood:12`) moves to `"0.0.25"` in the same commit. |
| 6 | Break | `std.sys.Net` (vein.web, vein.mail.smtp) | 26 operations | adds `fn set_broadcast(_fd: std.os.Fd, _on: bool) fails { IoError }` | No Vein layer implements `std.sys.Net` (grep: 0). No code. The baseline is re-recorded at the exit (Task 4). |
| 7 | Break | `derive:std.Json` (vein.mail, vein.job, vein.web, vein.testing) | field tables `"\x02\0ok"` | `"\0\x02\0ok"` | Internal to `std`. No code. Re-recorded at the exit. |
| 8–16 | Convention | guide topics `overview`, `packages`, `perf`, `ffi`, `style`, `naming`, `traps`, new `upgrading`; `help-all` | | | B8: no code change. `VALUE_FLAGS` stays at 18 entries (the only new flag, `--read-only-store`, takes no value). See "Checks no table covers" for what to confirm. |

Rules for the implementer: as `UPGRADE.md`. Anything that would change a D-numbered decision, the
approved dependency list, a capability ceiling (contracts 1) or a seam another package depends on:
stop and report to the lead.

## Release notes: what each item means for Vein

The quotes are in the ledger. "Not used" rows give the search that shows it (all over
`pkg apps tools examples`, `*.blood`, spikes left out).

| Item (0.0.24 unless marked) | Vein | Task 2 |
|---|---|---|
| Ownership: an owning part from a borrowed value needs `.clone()` | `apps/vein/check_cmd.blood:243` only; the rest of the workspace checks clean on 0.0.25 (survey). | Row 1–3 above. |
| No write through a returned read-only slice (`view_of_mut`) | Not used: the copy checks clean; grep `view_of_mut` 0. | None. |
| External `@derive` outputs and default or layer-step calls are bounded by the writer package's grants | Vein's derivers expand inside apps: `vein.record.Model` (its `fn {T}.require` is the only output with `needs`: `sql.Db`), `vein.record.Draft`, `vein.record.Enum`, `vein.model.Validate`/`Named`/`Fields` (`caps: []`, pure helpers), `vein.web.Params`. **Measured (B10):** an app made by this trunk's `vein` with Vein as a Git source, a scaffold, a job, a mailer, authentication and a channel, re-pinned to 0.0.25: `blood check` ok, lint 0, 118 of 118 tests, manifest and grants untouched. | Expect gate 8 to pass with no generator change. Still to run, because Task 1 did not: `--api`, `--database postgresql` (Step 6's hand run), the adapters' fetch smoke. If a derive is refused for a missing grant, the fix is in `pkg/vein/gen/graph.blood` or the manifest text with contracts 1 unchanged, or it stops for the owner. |
| 0.0.25: `test_caps` honoured for derives from `test_deps` | `vein.testing` is a test dependency of generated apps; its tests ran in the measured app. | None. |
| `--frozen` means locked and offline; `--read-only-store` is the old meaning | Not used: grep `--frozen`, `read-only-store` over code, docs, site, README: 0. | None. |
| `blood lint --json`: `schema_version: 1` + `findings` | Nothing reads `blood lint --json` (grep `"--json"`: only `tools/vein-upstream/probes.blood:166`, with `check`, whose `{ ok, diagnostics }` is unchanged). | None. |
| An unknown `blood-lint.json` key exits 2 | Keys Vein writes: `allow`, `affine` (generated apps, `pkg/vein/gen/generators/app/deploy_files.blood:27`; pinned at `app_tests.blood:368`), `lexicon` (the workspace's). 0.0.25 knows `allow`, `affine`, `lexicon`, `cache_keys`. | Confirm with `blood lint` in a freshly generated app (Step 5). |
| `is_and_fallthrough` retired | Not used: grep 0. | None. |
| `pkg/config`: a TOML array in a later layer replaces the earlier one | **Does not reach Vein (B13).** `vein.settings` flattens `app.toml` itself (`pkg/vein/settings.blood:215`) and layers pair snapshots; measured the same on both toolchains: a later layer's `web.hosts.0` replaces item 0 and keeps the earlier tail; a variable's text replaces both. | Step 4's three tests, named and expecting as B13 says (below). The comment at `config_files.blood:43` and `examples/blog/config/app.toml:4` stays unless a test disagrees. |
| New variants `std.sys.IoKind.NotPermitted`, `http.RequestError.PrivateAddress` | No exhaustive `match` over either: `IoKind` 4 hits (a parameter type and `IoKind.message` in the inventory and the symbols table); `RequestError`, `PrivateAddress`, `NotPermitted` 0. | None. |
| `http.Pool`, `FetchRequest` removed | Not used: `http\.Pool` 0, `http\.Fetch` 0; `FetchRequest` 14 hits, all the JavaScript class inside the vendored Turbo text (`pkg/vein/gen/generators/scripts/hotwire.blood`). | None. Do not touch the vendored text. |
| `http.TraceContext` moved to `std.log.SpanContext` (`RequestMeta.trace`) | Not used: `TraceContext` 0; `RequestMeta` 39 hits, `.trace` 0. | None. |
| `blood --version` without `(#hash)` | Prints `blood 0.0.25 (store vintage #e480e909)`. `version_word` (`tools/vein-upstream/baseline.blood:397`) still answers `0.0.25`. `vein about` prints `VEIN_TOOLCHAIN` and runs no `blood --version`. | Add that line as a row of the test at `tools/vein-upstream/baseline_tests.blood:187`. |
| `pkg/image` 4:4:4 JPEG rounding | `image.jpeg_encode` at `pkg/vein/storage/media/variant.blood:124`. JPEG variants made after the upgrade may differ in bytes; stored ones are reused (keyed by blob and the spec's digest). No test pins JPEG bytes (B14). | None. If a golden or digest of yours moves because of it, say so in your note. |
| Verified witness impls, sealed `priv` trait ops, non-capitalized enum variants | Not used: `priv trait` 0, lowercase variant patterns 0 (B14). | None. |
| Build-cache format changed | Stores are per worktree or temporary. | None. |
| `Self` and primitive names refused as type names | The copy checks clean. | None. |
| `blood rewrite --to 0.0.24 --from 0.0.23` (135 rules) | **Run dry by Task 1 (B9): nothing to apply.** One diff (the pin line, to 0.0.24, which you do not use) and 114 notes, all guesses by method name about `http.Pool.close`/`.clear`/`.send` and `http.TraceContext.format`; no package skipped; no `.Rename` old name occurs in Vein. In a generated app: 0 files, 5 notes of the same kind. | Do not run `--apply` on the workspace. Set the pin by hand. |

## What to change (the whole list)

1. `workspace.blood`: `toolchain: "0.0.25"`; `blood pkg update`; `package.lock` (24 dependencies
   move from f3fc22cb to 427981f4).
2. `apps/vein/check_cmd.blood` `markup_step` (row 1–3).
3. `pkg/vein/gen/new_app.blood:12` `VEIN_TOOLCHAIN = "0.0.25"`, and `VEIN_VERSION = "0.5.0"`
   (B1); `tools/vein-accept/steps.blood:229` `HOST_TOOLCHAIN`; every golden, digest and test that
   holds either value (each re-recording explained in your note).
4. The pin texts of Review Focus 4 that are yours: `AGENTS.md:32`,
   `plans/wp/briefs/COMMON.md:17` and `:19`, its lines 37 to 39 (the temporary-workspace rule's
   "0.0.23 refuses `BLOOD_DB` there ... on 0.0.23 default stores ... are never freed": still true
   on 0.0.25 for the refusal, re-tried; say "0.0.23 and 0.0.25") and line 165 (U15, "0.0.23 first
   on PATH"). One rule did change (B11), so add a short "Wave 3b conventions" section to
   `COMMON.md`: `~/.blood/toolchains/v0.0.25` first on `PATH` and `blood --version` printing
   0.0.25 once; a 0.0.25 `blood` refuses a folder pinned below 0.0.24, so a checkout or
   worktree still on the old pin (an older branch, the spikes) needs `BLOOD_TOOLCHAIN=0.0.23`
   or the 0.0.23 folder first on `PATH`; never change the default toolchain. Also: `script/reviewer_prompt.md:7` ("in Blood 0.0.23"); the golden Dockerfiles in
   `pkg/vein/gen/generators/deploy/files_tests.blood` (lines 46 to 48 and 104 to 106); the
   assertions `toolchain: \"0.0.23\"` at `tools/vein-accept/steps_tests.blood:374` and `:400`
   (the reviewer named test names in `tools/vein-check/graph_tests.blood`; a grep for `0.0.23`
   there finds none, and in `tools/vein-check/` only the comments at `table.blood:147` and
   `namespaces.blood:8`, which state limits and stay); work-packages section 9 (lines 30 and 289), design line 6, D6 (137), 292, 1368 and
   R1 (1754), contracts 112, 130 and 2520, `docs/upgrading-blood.md` (the pin sentence; "Done for
   0.0.25" is Task 4's), `examples/blog/Dockerfile:15`–`17`, the generated Dockerfile
   (`pkg/vein/gen/generators/deploy/dockerfile.blood:112`: the installer URL
   `https://raw.githubusercontent.com/anomalyco/blood/v0.0.25/tools/install/install.sh` answers
   200, checked 2026-12-27) and README. **Not** the site, the root `README.md` or the release
   notes (Task 3).
5. Comments that say "0.0.22 and 0.0.23" about a limit: leave them unless you re-checked the
   limit; the ones Task 1 re-checked on 0.0.25 are listed in `plans/upstream.md` and you may add
   "and 0.0.25" where you touch the file anyway. `pkg/vein/gen/graph.blood:25` ("The first-party
   rows are the manifests of Blood 0.0.23") becomes 0.0.25 (compared below).
6. Step 4's tests (below), Step 5's test rows (below), `examples/blog` (pin, lock, Dockerfile,
   whatever the generators now write differently).

## Step 4: lists in layered settings (Review Focus 2, ruling B13)

Write the tests first, in `pkg/vein/gen/generators/app_tests.blood` and
`examples/blog/main_tests.blood`, each asserting what `web_config(settings, snapshot).hosts` holds:

- "a list set in the environment's section replaces the default section's items one by one":
  `[default] web.hosts = ["a.example", "b.example", "c.example"]` and
  `[production] web.hosts = ["p.example"]` give `["p.example", "b.example", "c.example"]`.
- "a list set only in the default section is kept".
- "a list from a variable replaces both sections' lists": `<PREFIX>_WEB__HOSTS=x.example,y.example`
  gives `["x.example", "y.example"]` (`list_setting` reads the whole text first).

These are Task 1's measurements with `config` alone on 0.0.23 and 0.0.25; they should pass without
a code change, and then the generated comment ("Lists merge item by item, so set each list in one
section only") stays as it is. If one fails, the test is right and the text changes; `list_setting`
changes only if a test shows a defect. Tell the lead either way: Task 3 writes the-app and
deployment pages from your result.

## Step 5: tool output Vein parses (Review Focus 5, ruling B12)

Measured on a file with one finding, 0.0.23 against 0.0.25:

| Output | 0.0.25 | Vein |
|---|---|---|
| `blood check` error | Identical bytes: `[check] rejected type_mismatch: expected u64, found str (zzf.bad) at zzf/a.blood:13:5 (expr 0)`, then ` --> zzf/a.blood:13:5`, then `error: 1 definition(s) refused`; exit 1. `ok: check` when clean. | No change. |
| `blood lint` clean | `ok: 0 lint findings` (seen through `vein check`: "check: ok"). Exit 0. | `lint_clean` (`apps/vein/diagnostics.blood:189`) unchanged. |
| `blood lint` finding | **Changed.** 0.0.23: `zzf.idle: advice lint[unused_needs] (zzf.idle): ...`. 0.0.25: `zzf/a.blood:3:1: advice lint[unused_needs] (zzf.idle): ...`. Exit 0 with advice on both. | Add rows in the 0.0.25 form beside `apps/vein/check_cmd_tests.blood:91` and `:341`. A lint finding in a compiled view now starts `gen/views/<unit>.blood:<line>:<col>:`, which `rewrite_line` maps to the template: add one test of that ("a lint finding in a compiled view names the template line") and keep it if it passes; if the mapping misbehaves on that form, fix it test first. |
| `blood lint` on a file that does not check | Prints the `[check] rejected` lines; exit 1 on both (measured by Task 2; this row first said exit 0). | No change: nothing in Vein depends on it. |
| `blood --version` | `blood 0.0.25 (store vintage #e480e909)` | `version_word` test row. |
| `blood test --help` | Differs from 0.0.23 only by `--read-only-store` in the `global:` line. | `VALUE_FLAGS` unchanged; say so in your note. |
| `blood lint --help` | Now documents `blood-lint.json` (`allow`, `affine`, `lexicon`, `cache_keys`) and the exit codes: 0 clean or advice only, 1 warnings, 2 invalid config or usage. | None. |
| A pin below the minimum | The message of "Running `blood`" above, exit 2. `vein` 0.4.0 shows Blood's sentence (the child's standard error goes through) and then its own line: `vein test` the sentence, exit 2; `vein check` the sentence and "vein: `blood check <app>` ended with exit status 2", the same for lint, then "vein: check failed: blood check, blood lint", exit 1; `vein build` and `vein db migrate` the sentence and "vein: `blood build blog.main --release -o blog` ended with exit status 2", exit 1; `vein new` writes the files, then the sentence and "vein: `blood pkg lock` ended with exit status 2". | Nothing for old pins (B6): the message is already shown. No code. |

Run each for real again on your branch (the plan's Step 5) and record the output in your note.

## Checks no table covers (procedure step 6)

| Check | Task 1 found on 0.0.25 | You |
|---|---|---|
| `vein check`'s `ok: 0 lint findings` line and the diagnostic format | Above. | Step 5. |
| `VALUE_FLAGS` (`apps/vein/test_cmd.blood:4`) | No new value flag. | Confirm against `blood test --help`. |
| Who mints `html` types | `blood map '<pkg>.*' --sig \| grep 'html\.'`: `html` 86 lines, `http` 4, `md` 0, the same lines on 0.0.23 and 0.0.25. No other locked first-party package depends on `html` (`blood pkg info`: only `http` and `md`). | Nothing to add to the minting table of contracts 5; say so. |
| The scan's list (`apps/vein/audit.blood`, `markup_scan`) | No new minting item. | None. |
| The marker rule (`trusted_marker_at`, two copies) | No new string or comment form in 0.0.24's or 0.0.25's notes or guide diffs. | None. |
| The gate's record of bare upstream (`pkg/vein/html/upstream_tests.blood`) | 4 of 4 pass on 0.0.25 with `html` at `refs/tags/v0.0.25`: upstream's output is unchanged. | Runs in your gates; update its header comment's "(Blood 0.0.23)". |
| `pkg/vein/gen/graph.blood`'s first-party rows | `blood pkg info <name>` on 0.0.25 equals the row (name, deps, caps, `allow_ffi: false`) for `http`, `html`, `schedule`, `tls`, `tls.io`, `sql`, `sql.sqlite`, `bsqlite`, `sql.pg`, `pg`, `pool`, `config`, `toml`, `yaml`, `log`, `cache`, `regex`, `md`, `ansi`, `decimal`, `time`, `image`, `redis`. `ratelimit` is not in the workspace lock and was not compared. | Compare `ratelimit` (`blood pkg add ratelimit` in a scratch project on 0.0.25 prints its caps and grants), and update the comment at `graph.blood:25`. |
| Stores | The tools give every `blood` child a store in its temporary folder (U3, U11). | The cache count before and after gate 8. |

## Open upstream items (ruling B15)

Every item of `plans/upstream.md` is still open on 0.0.25; none is fixed, so the port deletes no
workaround. Two entries were already out of date on 0.0.23 (most tape-engine rows now run; a
failing capture-free callback to `sql.load_many_*` checks): they go to WP-43, not to you. Do not
build on them here.

## Gates (the plan's Step 8, on 0.0.25)

`blood check`; `blood lint pkg apps tools examples` (0 findings); `blood test` (all; on the
survey's copy everything passed but the three rows above); `blood run vein_check.main` (exit 0;
report `pending:`); `blood run vein_upstream.main -- probes` (Task 1 ran `--toolchain 0.0.25`:
27 probes, "every probe matches its fact", exit 0; the tool's test "the pinned toolchain's
baseline records every tracked symbol and every fact" reads `baseline-<pin>.json`, which for
0.0.25 is written at the exit: if it fails for that reason alone, record the baseline with
`blood run vein_upstream.main -- baseline` in this task and tell the lead, P48); fuzz 60 s over
every folder with a fuzz test; the scrubbed release run (wave 3's command; tape tests are still
refused under it); gate 8 (`blood run vein_accept.main`, 26 steps, Git source, 45-minute timeout);
the hand run of Step 6 (`vein new pgapp --database postgresql --vein-path <worktree>`, scaffold,
authentication, `vein ci`).

## Report

As `impl-common.md` says. Also name: every golden or digest you re-recorded and why; what Step 4's
tests showed; the output of each Step 5 run; whether gate 8 needed any generator change.

## Lead's checklist

- [x] Every finding of the survey is in the table above with a decision (B7, B8).
- [x] No finding is unrouted: the nine Convention findings need no code (B8).
- [x] No C-numbered ruling is needed (no flipped fact); no D-numbered or dependency-list question
      is open.
- [x] Step 4 of the procedure is merged with this brief: the tables and probes need no change and
      `probes --toolchain 0.0.25` exits 0 (B16).
- [ ] After merge, the survey's `Break` lines for `veincli`, `vein_accept` and `vein_check` no
      longer appear under 0.0.25.
- [ ] The signature breaks (`std.sys.Net`, `derive:std.Json`) are cleared by re-recording the
      baseline under 0.0.25 at the exit.
