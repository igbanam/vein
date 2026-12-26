# WP-38a brief: Task 10: the `vein` command: dev loop, assets, credentials, CI (WP-38a)

Task 10 of `docs/superpowers/plans/2026-12-26-vein-wave-3.md` (the lead gives you the task text). Branch `w3/wp-38a-cli`, worktree `../vein.worktrees/wp-38a-cli`, cut from `wave-3` (prefix `w3`). Merged `--no-ff` by the lead. Slot 3, fourth of 6 → 5 → 4 → 10 → 11. Depends on Task 1 only; Task 14 depends on you.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 3 conventions": `vein.template.tags` for template scans, scrubbed child environments).
2. This brief.
3. Your row in `plans/STATUS.md`: WP-38 (38a, 38b, 38c share it).
4. `plans/wp/ledger.md`: "Wave 2b" (P84 to P96, L1 to L6, W2B-1 to W2B-13), "Wave 2d" (H20, W2D-5), "Wave 3 (lead)" (W3-12, W3-24, PF-0, PF-18, PF-19).
5. `docs/design/2026-12-24-vein-design.md`: 9.16, 10.4, 10.8, 7.
6. `docs/design/2026-12-24-vein-contracts.md`: 2, 22, 27 (`vein.template`, `tags`), 15 (`vein.assets`), 1.
7. `docs/design/2026-12-24-vein-work-packages.md`: WP-38 row, and S9 / P39 in 3.
8. Your note `plans/wp/WP-38a.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## Scope and paths

- `apps/vein/`: new `dev_cmd.blood`, `watch.blood`, `assets_cmd.blood`, `credentials_cmd.blood`, `ci_cmd.blood`; **modify** the existing `audit.blood` (the W3-12 deprecation warning), `blood_child.blood` (environment scrub), `new_cmd.blood` (offline lock) and `check_cmd.blood` (PF-0: these exist; in scope), tests beside each.
- Handed over (W3-2): `pkg/vein/credentials*.blood` (WP-17's) and `pkg/vein/assets/build.blood` (WP-26's); nobody else touches them in wave 3.
- Not yours: `apps/vein/generate_cmd.blood` (Tasks 14, 13, 15), `pkg/vein/gen/generators/` (Tasks 12 and on), `pkg/vein/web/` (Tasks 15, 16).

## Dependencies

Task 1 only. If Task 5 has merged, `check_times` exists; the generated `db check` call is Task 14's, not yours.

## Rulings that bind this task

- **PF-0**: any scan of templates (the deprecation warning, any `.vein` read) goes through `vein.template.tags`, the compiler's tokenizer (W2D-5); do not hand-roll one. The shipped `vein` already has `JobsCommand`'s `Failed`, `Retry`, `Discard`.
- **W3-12**: `vein check` lists `path:line: warning: <accessor> is deprecated: <reason>` for each call (outside `gen/`) of a function marked `// vein:deprecated <reason>` (a line comment directly above an accessor `fn`); warnings never change the exit status.
- **PF-18**: "no `*_MASTER_KEY` in a child environment" binds tool children (`blood build|check|lint|test|pkg lock`, `$EDITOR`). The app binary that `vein dev`, `db` and `routes` run is the key's consumer: it receives `VEIN_MASTER_KEY` only when `config/master.key` is absent (the variable is then the only key source). Test through the recording runner.
- **PF-19**: `config/ci.toml` (`[[step]] name = str, run = [str]`, at most 50 steps, 16 KiB) gets a `fuzz:` test and an explicit large-input test. P39 is measured with the machine load recorded beside the numbers (a fully idle machine is not available while other slots run).
- Dev loop (design 9.16, P81): poll (500 ms) mtime and size of every file under `app/`, `db/`, `config/`, `assets/` and `main.blood` with `std.sys.Fs` (no FFI, C16); on change `views build`, `vein.assets.build` when `assets/` changed, `blood build --dev`; start the new binary with `serve --port N --worker 1` (`SO_REUSEPORT`), wait for its `listening` record (30 s), then `SIGTERM` the old; on a build failure the old keeps serving and the mapped diagnostics print.
- `vein credentials edit`: fresh folder under `std.sys.temp_dir()` with mode 0600, `$EDITOR` split on spaces into an argument array (no shell; default `vi`), re-encrypt with `credentials_save`, overwrite the plain file with zeros and remove the folder (also on failure, `defer`). **Hand-off WP-17**: `credentials_save` writes its `.tmp` with `OpenHow.CreateNew` and mode 0600. **Hand-off W2-40**: `vein.assets.build` removes its `.tmp` when `close` fails, and its doc states the final mode (0644 after rename).
- Offline `vein new`: when `blood pkg lock` fails and `--offline` was given, retry `blood pkg lock --offline`; print which one locked.
- Edit files with the edit tool; no Python, `sed` or `perl`.

## Named risks you pin

A changed file triggers one rebuild; a failed build leaves the old process (no `SIGTERM` recorded); restart order (start new, wait, stop old); scrubbed environments; credentials `edit` leaves no plain file on success or failure (real temporary folder, mode test as W2-39); `ci` stops at the first failure and exits 1. Mutation to record: keep `VEIN_MASTER_KEY` in a `blood test` child.

## STATUS hand-offs this task closes

WP-38 row (the 38a share): STATE 7 items routed here: P39 (re-measure the dev loop against the 3 s target), offline `vein new`, WP-17's `credentials_save` `.tmp`, W2-40's `build` `.tmp` and mode doc, the `*_MASTER_KEY` scrub for `blood test`, `blood pkg lock` and the app binary (the preview-tool half is Task 9's), and the W3-12 deprecation warning. The other WP-38 hand-offs (anchor `// vein:layers`, `Jobs` without `Copy`, P90 commands, API controller, SMTP) are Task 14's.

## Gates and report

Global Constraints of the wave plan apply: toolchain `0.0.23` first on `PATH` (U15); no seam change; no secrets in an error, log or printed line; pending rule; commit by explicit paths, never push; name unlisted upstream symbols (P48). Gates 1 to 8 (gate 8: `blood run vein_accept.main`); P39 numbers in your note. Report as in COMMON.md.
