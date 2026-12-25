# STATE — Vein (resume map; rewritten when the shape of the run changes)

Read this first after a context reset, then the tail of `HANDOVER.md`.

## 1. Trunk

- Base branch `release` (versions are tags; no `main`). Wave 0 merged into `release` at `5981ff9`. Wave 1 merged into `release` at `f7da17c` (2026-12-25), last verified green there (2026-12-25): `blood check` ok, `blood lint pkg apps tools examples` 0 findings, `blood test` 983/983, `vein_check` exit 0 with pending 186, probes match; fuzz 60 s across the seven parser packages clean; gate 5 refuses tape tests (upstream limit).
- Toolchain: Blood 0.0.22; `blood update` at the wave 1 exit reported it current.

## 2. Live work

Wave 2b is open (2026-12-25): trunk `wave-2b` cut from `release` at `68154de`, task branches `w2b/<slug>` in `../vein.worktrees/<slug>`. Task 1 (WP-2A-open, `w2b/wp-2a-open`) applied the seam rulings P84 to P95 and L1, L2 and wrote the briefs `plans/wp/briefs/WP-2A-routes-brief.md` to `WP-2A-blog-brief.md`. The plan is `docs/superpowers/plans/2026-12-25-vein-wave-2b.md` (untracked, gitignored); the SDD ledger is `.superpowers/sdd/2026-12-25-vein-wave-2b/`. Expected `vein_check` pending: 42 after Task 1, 35 at the wave exit.

Wave 2a is merged into `release` at `5646226` (2026-12-25) after the owner checkpoint; `wave-2a` is deleted. On `release`: check ok, lint 0, 1848/1848, `vein_check` pending 42, every probe matches. Wave 1 is merged into `release`. The wave plan is `docs/superpowers/plans/2026-12-25-vein-wave-2a.md` (untracked, gitignored); per-task briefs are `plans/wp/briefs/WP-20a-brief.md` to `WP-03b-brief.md`.

## 3. Briefs

`plans/wp/briefs/COMMON.md`, `plans/wp/briefs/UPGRADE.md`. Wave 1 briefs: `plans/wp/briefs/WP-10-brief.md` to `WP-1B-brief.md` (WP-14 is `WP-14a` and `WP-14b`). Wave 2b briefs: `plans/wp/briefs/WP-2A-<part>-brief.md` for `routes`, `app`, `api`, `model`, `scaffold`, `cli`, `build`, `accept`, `blog` (Tasks 2 to 10).

## 4. Order of work

Now: wave 2b (WP-2A, generators and acceptance), rulings P84 to P95 and L1, L2 in the ledger. Schedule: Task 1 alone; then slot 1 Task 3 → 5 → 6, slot 2 Task 2 → 4 → 9, slot 3 Task 7 → 8; Task 10 after 2 to 9; Task 11 the wave exit (owner checkpoint with two owner steps: push `release` and the tag, then run the published acceptance, P95). Hand-offs are on the STATUS rows.

## 5. Rules

`AGENTS.md`, `plans/wp/briefs/COMMON.md`. Lead rules added during wave 0:
- Lint gate is `blood lint pkg apps tools examples` (plain `blood lint` also reports advice inside fetched first-party packages).
- vein-check checks only workspace members (P20); checksums cover vendored scripts only (P21); `*_spec.blood` files are flagged (P28).
- git's conflict style here is zdiff3: resolving a conflict also removes the `|||||||` line and the base text up to `=======`.
- Upgrades follow `docs/upgrading-blood.md` at every wave end (D6).
- Wave 1 lessons (COMMON.md): private companions callable only in their own file; layers cannot call cross-file methods; tape tests refused under gate 5; linear builders over untrusted input. Implementers keep rulings in their WP note; the lead copies them to the ledger and STATUS at merge (P63).

## 6. Open for the owner (numbered; never renumber; mark DONE, don't delete)

1. O4 — client scripts for WebSocket channels, direct uploads and a rich-text editor (decide when wave 3 reaches them). Owner (2026-12-25): the rich-text editor may be an existing JavaScript library, vendored like Turbo and Stimulus; when WP-41 starts, the lead proposes candidates with a recommendation for the owner to pick (adding it changes the approved list, design 5). WebSocket channel and direct-upload scripts remain open.
2. DONE — O6: the owner named the repository, https://github.com/igbanam/vein (2026-12-25; design D9). The owner pushes `release` and tags; agents never push.
3. DONE — O7: no spend limit (owner, 2026-12-25). The concurrency cap of three strong agents (D10) still holds.
4. DONE — wave 0 checkpoint: go-ahead for wave 1 and the wave 0 design changes confirmed (2026-12-24).
5. DONE — wave 1 checkpoint: merged into `release` (2026-12-25); the owner confirmed W1-16 (`class` out of `Policy.basic()`), W1-21 (generators refuse names whose plural equals the singular), W1-22 (`sign`/`encrypt` fail above 1 MiB) and the zone symlink limit.
6. DONE — wave 2a plan approved and opened (2026-12-25): trunk `wave-2a`; rulings P65 to P83 are in the ledger.
7. DONE — wave 2a checkpoint (2026-12-25): the owner said "merge the wave"; W2-34 kept for now, its concerns recorded as a TODO in section 7.
8. Push the tag `v0.1.0` (or name a commit) and run the published acceptance (`blood run vein_accept.main -- --published --vein-tag v0.1.0`) at the wave 2b checkpoint (P95).

## 7. Open items carried into later waves

- P41 (WP-23b): measure connection spread across `serve --workers N` processes on Linux before documenting it as the scaling path.
- P39 (WP-38): re-measure the dev loop on an idle machine.
- P32/P47 (WP-20a): `sql.Table` refuses `std.time.Timestamp`; `vein.record.Time` (contracts 11) is the column type and needs `@sql.Table(sql_type: "BIGINT")` (W2-34; the generator owns it).
- P35 (WP-40, WP-41): contracts sections for vein.mailbox and vein.richtext.
- Task 7a: `jobs retry` / `discard` take a job id through `vein.job.Id.parse` (P68, closed); recurring jobs are WP-35.
- Wave 2b acceptance (WP-2A): first run of the real SMTP transport and `Wire.Tcp`; PostgreSQL statements never ran (WP-3A).
- WP-11 brief: `MasterKey.from_secret` derivation (HKDF-SHA-256 planned, P54); `MasterKey` wipe-on-drop comment.
- WP-12 brief: `Builder.lit` is public and unescaped — add a `vein check` flag outside `gen/`, as for `raw_trusted`.
- WP-18 brief: `ValidateAttrs` `with:` (design 9.6 promises it; only a comment today).
- LEAD before wave 2: naming consistency (`vein.job.WorkerConfig` vs `Config`; three wrapped-error styles); keyed-crypto rule does not follow `use` aliases; vein-check and vein-upstream parsers duplicated (P51); baseline capture cannot record non-`pub` service operations.
- LEAD at the wave 1 upgrade: a rehearsal against an old toolchain shows "predates it; re-record" for symbols that toolchain never had; grant findings are Unrouted (LEAD routes them).
- Wave 2a parked minors (W2-40; wave 2b): `vein.assets.build` leaves a `.tmp` when `close` fails, and its doc says an existing file keeps its mode (rename replaces it with 0644); `finish_early` doc says a request id up to 200 characters (64); the out-of-order migration check runs before the migrator lock; the 413 measures only a buffered body. Other wave 2a deferred minors are in `plans/wp/ledger.md` per WP.
- TODO (owner, 2026-12-25; W2-34 revisit): `Time.from_val` reads a canonical decimal `.Text`, so a `Time` column created as TEXT (from `T.create_table_sql()` without `@sql.Table(sql_type: "BIGINT")`) stays readable — but text sorts lexically (18- vs 19-digit and negative values order wrongly) and SQLite compares the bound integer as text, so `ORDER BY`/range queries on such a column are silently wrong. Planned fix: make `from_val` strict again; add a Model-aware schema check that reports a timestamp column that is not integer-class; the WP-2A generator always emits the `BIGINT` attribute; file an upstream request for a way for a custom type to declare its SQL column type (`sql` has no hook; `sql.Val` has no timestamp variant, so native `timestamptz` also needs upstream work).
