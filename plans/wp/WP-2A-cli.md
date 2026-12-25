# WP-2A-cli — wave 2b Task 7: the `vein` command, core

Branch `w2b/wp-2a-cli`, cut from `wave-2b` (870f5ea). Brief: `plans/wp/briefs/WP-2A-cli-brief.md`; lead rulings P84 to P95, L1.

## Read

`AGENTS.md`; `plans/wp/briefs/COMMON.md` (wave 2b); design 5 (D9), 9.1, 9.16; contracts 2, 22, 23; `apps/vein` (Task 1); `pkg/vein/gen` (`new_app.blood`, `plan.blood`, `names.blood`, `generators/`); `pkg/vein/credentials.blood`; `pkg/vein/crypto/master_key.blood`; upstream at 0.0.22: `cli` (`parse`, `report`, `@cli.Command` keys), `std.sys.Fs` (`open_mode_os`, `stat`), `std.sys.MemFs`, `std.sys.Process.run`, `std.sys.Command`, `std.sys.Env.vars_bytes`, `std.time.utc`.

## Probes (0.0.22)

- `std.sys.MemFs`: `open_mode_os(.., .CreateNew, 0o600)` works; `stat(..).mode` is `0`; `resolve(".")` answers `"."`. On a real temporary folder the same call gives mode `0o600`. So the master-key mode test runs on a `std.test.TempDir`; every other test runs under `MemFs`.

## What this task does

(Filled in as the work lands; see the report.)

## Rulings

(Below, as they are made.)
