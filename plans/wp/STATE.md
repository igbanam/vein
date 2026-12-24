# STATE — Vein (resume map; rewritten when the shape of the run changes)

Read this first after a context reset, then the tail of `HANDOVER.md`.

## 1. Trunk

- `wave-0` head `ecdd299`; last verified green `ecdd299` (2026-12-24): `blood check` ok, `blood lint pkg apps tools examples` 0 findings, `blood test` 172/172, `vein_check` exit 0 with pending 278, `vein_upstream probes` exit 0 (every probe matches its fact).
- Toolchain: Blood 0.0.22; `blood update` at wave 0 exit reported it current.

## 2. Live work

None. Wave 0 (WP-00 to WP-05) is complete and waiting for the owner's go-ahead (decision D8).

## 3. Briefs

`plans/wp/briefs/COMMON.md`, `plans/wp/briefs/UPGRADE.md`. Wave 1 briefs are written after the owner's go-ahead.

## 4. Order of work

Next: wave 1 — WP-10 to WP-19 in parallel; WP-18 (the Named deriver) and WP-1A after WP-10; WP-1B after WP-12. See section 7 of `docs/design/2026-12-24-vein-work-packages.md`.

## 5. Rules

`AGENTS.md`, `plans/wp/briefs/COMMON.md`. Lead rules added during wave 0:
- Lint gate is `blood lint pkg apps tools examples` (plain `blood lint` also reports advice inside fetched first-party packages).
- vein-check checks only workspace members (P20); checksums cover vendored scripts only (P21); `*_spec.blood` files are flagged (P28).
- git's conflict style here is zdiff3: resolving a conflict also removes the `|||||||` line and the base text up to `=======`.
- Upgrades follow `docs/upgrading-blood.md` at every wave end (D6).

## 6. Open for the owner (numbered; never renumber; mark DONE, don't delete)

1. O4 — client scripts for WebSocket channels, direct uploads and a rich-text editor (decide when wave 3 reaches them).
2. O6 — the Git remote and tag for Vein (owner will say when the repository exists).
3. O7 — spend or time limit (none assumed).
4. Wave 0 checkpoint — go-ahead for wave 1, and confirmation of the design changes wave 0 made (Exchange root, per-service request layers, timestamp column type for WP-20).

## 7. Open items carried into later waves

- P41 (WP-23): measure connection spread across `serve --workers N` processes on Linux before documenting it as the scaling path.
- P39 (WP-38): re-measure the dev loop on an idle machine.
- P32 (WP-20): `sql.Table` refuses `std.time.Timestamp`; Vein owns a timestamp column type.
- P35 (WP-40, WP-41): contracts sections for vein.mailbox and vein.richtext.
- Task 7a: `jobs retry` / `discard` take no job id (WP-17 / WP-35).
