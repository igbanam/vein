# STATE — Vein (resume map; rewritten when the shape of the run changes)

Read this first after a context reset, then the tail of `HANDOVER.md`.

## 1. Trunk

- Base branch `release` (versions are tags; no `main`). Released: `v0.1.0` (wave 2b, 0.0.22) and `v0.2.0` (wave 2c, Blood 0.0.23, merged at 82c39e2). Wave 0 merged into `release` at `5981ff9`; wave 1 at `f7da17c`.
- Toolchain: Blood 0.0.23 (pin exactly `0.0.23`). Trunk `wave-2d` (cut from `release` at 82c39e2; `vein` 0.3.0) is complete and verified green on 0.0.23 (2026-12-26): check ok, lint 0, 2867/2867 at the trunk verify (2871 after exit prep), pending 35, probes match, gate 8 17/17, no leaked `~/.cache/blood/v1/ws` entries. This machine's default `blood` is flipped by another session: verify with `~/.blood/toolchains/v0.0.23` first on PATH (U15).

## 2. Live work

Wave 2d (adopt Blood's first-party `html` behind the `vein.html` gate; owner 2026-12-25) is complete on trunk `wave-2d` (worktree `../vein.worktrees/wave-2d`) and waits for the owner checkpoint (section 6, item 11). Plan `docs/superpowers/plans/2026-12-25-vein-wave-2d-upstream-html.md`; rulings H1–H20 and W2D-1..6 in the ledger; the final review (two parts) and the exit fix wave are done. The wave 3 plan `docs/superpowers/plans/2026-12-26-vein-wave-3.md` is approved (section 7) and starts after wave 2 is fully done.

Wave 2c (released as `v0.2.0`) was the Blood 0.0.23 upgrade, between wave 2b and wave 3 (owner 2026-12-25): trunk `wave-2c`, plan `docs/superpowers/plans/2026-12-25-vein-wave-2c-blood-0.0.23.md` (untracked), three tasks (classify, port, exit), rulings U1–U15 in the ledger.

Wave 2b (released as `v0.1.0`) was completed on trunk `wave-2b` (2026-12-25) and passed its owner checkpoint (section 6, item 8): all ten tasks merged; the final whole-branch review (three parts, most capable model) returned "With fixes", 0 Critical; the exit fix wave (FX-A, FX-B, FX-C) is merged and its scoped re-review is clean; the exit gates are green (see HANDOVER). No task worktrees remain (`../vein.worktrees/verify` is the trunk verifier's detached checkout). The wave opened with trunk `wave-2b` cut from `release` at `68154de`, task branches `w2b/<slug>` in `../vein.worktrees/<slug>`. Task 1 (WP-2A-open, `w2b/wp-2a-open`) applied the seam rulings P84 to P95 and L1, L2 and wrote the briefs `plans/wp/briefs/WP-2A-routes-brief.md` to `WP-2A-blog-brief.md`. The plan is `docs/superpowers/plans/2026-12-25-vein-wave-2b.md` (untracked, gitignored); the SDD ledger is `.superpowers/sdd/2026-12-25-vein-wave-2b/`. Expected `vein_check` pending: 42 after Task 1, 35 at the wave exit.

Wave 2a is merged into `release` at `5646226` (2026-12-25) after the owner checkpoint; `wave-2a` is deleted. On `release`: check ok, lint 0, 1848/1848, `vein_check` pending 42, every probe matches. Wave 1 is merged into `release`. The wave plan is `docs/superpowers/plans/2026-12-25-vein-wave-2a.md` (untracked, gitignored); per-task briefs are `plans/wp/briefs/WP-20a-brief.md` to `WP-03b-brief.md`.

## 3. Briefs

`plans/wp/briefs/COMMON.md`, `plans/wp/briefs/UPGRADE.md`. Wave 1 briefs: `plans/wp/briefs/WP-10-brief.md` to `WP-1B-brief.md` (WP-14 is `WP-14a` and `WP-14b`). Wave 2b briefs: `plans/wp/briefs/WP-2A-<part>-brief.md` for `routes`, `app`, `api`, `model`, `scaffold`, `cli`, `build`, `accept`, `blog` (Tasks 2 to 10).

## 4. Order of work

Next: (1) the owner checkpoint of wave 2d (section 6, item 11: merge, tag `v0.3.0`, push, published acceptance, README build); (2) wave 3, plan `docs/superpowers/plans/2026-12-26-vein-wave-3.md` (approved by the owner 2026-12-26; starts after wave 2 is fully done). Done: the wave 2b checkpoint (`v0.1.0`) and the wave 2c checkpoint (`v0.2.0`, the 0.0.23 upgrade, W2B-12). Wave 2b (WP-2A, generators and acceptance) was built in nine tasks after an opening task, rulings P84 to P96, L1 to L6, L5a and W2B-1 to W2B-12 in the ledger. Hand-offs are on the STATUS rows.

## 5. Rules

`AGENTS.md`, `plans/wp/briefs/COMMON.md`. Lead rules added during wave 0:
- Lint gate is `blood lint pkg apps tools examples` (plain `blood lint` also reports advice inside fetched first-party packages).
- vein-check checks only workspace members (P20); checksums cover vendored scripts only (P21); `*_spec.blood` files are flagged (P28).
- git's conflict style here is zdiff3: resolving a conflict also removes the `|||||||` line and the base text up to `=======`.
- Upgrades follow `docs/upgrading-blood.md` at every wave end (D6).
- Wave 1 lessons (COMMON.md): private companions callable only in their own file; layers cannot call cross-file methods; tape tests refused under gate 5; linear builders over untrusted input. Implementers keep rulings in their WP note; the lead copies them to the ledger and STATUS at merge (P63).

## 6. Open for the owner (numbered; never renumber; mark DONE, don't delete)

1. O4 — DONE for both client scripts (owner, 2026-12-26): Vein writes original scripts for `vein.cable` (WebSocket client, `vein_cable.js`) and for `vein.storage` direct uploads (`vein_upload.js`), not the Rails ones; recorded in the wave 3 plan as W3-22 (with W3-27 to W3-31), which Task 1 of wave 3 writes into the ledger, design 5 and D3. The rich-text editor stays open below (WP-41). Original text: client scripts for WebSocket channels, direct uploads and a rich-text editor (decide when wave 3 reaches them). Owner (2026-12-25): the rich-text editor may be an existing JavaScript library, vendored like Turbo and Stimulus; when WP-41 starts, the lead proposes candidates with a recommendation for the owner to pick (adding it changes the approved list, design 5). (The WebSocket channel and direct-upload scripts were closed on 2026-12-26, above.)
2. DONE — O6: the owner named the repository, https://github.com/igbanam/vein (2026-12-25; design D9). The owner pushes `release` and tags; agents never push.
3. DONE — O7: no spend limit (owner, 2026-12-25). The concurrency cap of three strong agents (D10) still holds.
4. DONE — wave 0 checkpoint: go-ahead for wave 1 and the wave 0 design changes confirmed (2026-12-24).
5. DONE — wave 1 checkpoint: merged into `release` (2026-12-25); the owner confirmed W1-16 (`class` out of `Policy.basic()`), W1-21 (generators refuse names whose plural equals the singular), W1-22 (`sign`/`encrypt` fail above 1 MiB) and the zone symlink limit.
6. DONE — wave 2a plan approved and opened (2026-12-25): trunk `wave-2a`; rulings P65 to P83 are in the ledger.
7. DONE — wave 2a checkpoint (2026-12-25): the owner said "merge the wave"; W2-34 kept for now, its concerns recorded as a TODO in section 7.
8. DONE (2026-12-25, owner: "merge, tag, and release") — `wave-2b` merged into `release` at 7497266 on top of the website merge (owner chose to include it), `v0.1.0` tagged on it, `release` and the tag pushed; the README recipe built `vein` from GitHub at `v0.1.0`; the published acceptance passed 12 of 17 steps before Blood's default flipped to 0.0.23 (which refuses 0.0.22 pins; v0.1.0 users need `BLOOD_TOOLCHAIN=0.0.22`, checked at user level, 15/15). Original steps: merge `wave-2b` into `release` (`--no-ff`); tag `v0.1.0` ON THAT MERGE COMMIT; push `release` and the tag (agents never push); run `blood run vein_accept.main -- --published --vein-tag v0.1.0`; build `vein` once from the README recipe (design 9.16). Until the tag exists, `vein new --vein-rev <commit>` pins a commit.
9. Wave 2c (Blood 0.0.23), for the record; no action now (ledger, wave 2c owner items). (a) DONE (owner, 2026-12-25: "also adopt the first party html from Blood"). `html` joined the approved list (design 5), and wave 2d adopts it: `html.Html` is the markup type, and `vein.html` stays as a gate in front of it (ledger, wave 2d, H1 and H4). Original text: Blood 0.0.23 ships a first-party `html` package (entities and escaping). `vein.html` stays (C3); adopting upstream's is an owner decision on the dependency list. (b) Apps made by v0.1.0 pin 0.0.22, which a fresh Blood refuses unless `BLOOD_TOOLCHAIN=0.0.22` is set, until v0.2.0 is tagged. The owner chose no README note (U12); v0.2.0 fixes it.
10. DONE (2026-12-25, owner: "go ahead") — `wave-2c` merged into `release` at 82c39e2, `v0.2.0` tagged on it and pushed; published acceptance `--published --vein-tag v0.2.0` 17/17 from GitHub on 0.0.23; the README recipe built `vein 0.2.0`. Original steps: merge `wave-2c` into `release` (`--no-ff`); tag `v0.2.0` ON THAT MERGE COMMIT; push `release` and the tag; run `PATH=$HOME/.blood/toolchains/v0.0.23:$PATH blood run vein_accept.main -- --published --vein-tag v0.2.0` (0.0.23 first on PATH, U8/U15); build `vein` once from the README recipe. A generated v0.2.0 app was checked at user level with the default `blood` at 0.0.22 (the pin switched it to 0.0.23; 15/15 tests).
11. DONE (2026-12-26, owner: "Yes, release and start wave 3") — `wave-2d` merged into `release` at e0cd314, `v0.3.0` tagged on it and pushed; published acceptance `--published --vein-tag v0.3.0` 17/17 from GitHub on 0.0.23 (cache 42→42); the README recipe built `vein 0.3.0`. Original steps: Wave 2d checkpoint (D8), owner steps in this order: merge `wave-2d` into `release` (`--no-ff`); tag `v0.3.0` ON THAT MERGE COMMIT; push `release` and the tag; run `PATH=$HOME/.blood/toolchains/v0.0.23:$PATH blood run vein_accept.main -- --published --vein-tag v0.3.0`; build `vein` once from the README recipe.

## 7. Open items carried into later waves

- W2D-6 follow-up: `vein.mail` `Message.html: Option<str>` is not typed as `html.Html` (contracts 17); type it as `html.Html` or flag it in `vein check`, so an HTML mail part cannot be set from a raw `str` without the gate.
- Wave 3 plan APPROVED by the owner (2026-12-26): `docs/superpowers/plans/2026-12-26-vein-wave-3.md` (19 tasks, W3-1..32), delivered with subagent-driven-development and lead-orchestrated-delivery; begins only after wave 2 is done (the wave 2d checkpoint above).

- P41 (WP-23b): measure connection spread across `serve --workers N` processes on Linux before documenting it as the scaling path.
- P39 (WP-38): re-measure the dev loop on an idle machine.
- P32/P47 (WP-20a): `sql.Table` refuses `std.time.Timestamp`; `vein.record.Time` (contracts 11) is the column type and needs `@sql.Table(sql_type: "BIGINT")` (W2-34; the generator owns it).
- P35 (WP-40, WP-41): contracts sections for vein.mailbox and vein.richtext.
- Task 7a: `jobs retry` / `discard` take a job id through `vein.job.Id.parse` (P68, closed); recurring jobs are WP-35.
- First run of the real SMTP transport and `Wire.Tcp` has not happened: SMTP is not in gate 8 (WP-38 or WP-3A owns it); PostgreSQL statements never ran (WP-3A).
- Wave 2b deferred (exit review): Kamal `/up` exempt from the host and TLS guards (WP-39, WP-23b); JSON-field 422 validation (`Params` for JSON bodies); request log `route=""` (WP-23); `serve --workers` shows `pid=0` and "Unknown error: 0" after a worker stops (WP-23b); offline `vein new` (the lock step needs the network); an assets-free `before_routing` for API apps (WP-23b).
- WP-17: `credentials_save` writes its `.tmp` with `CreateNew` and mode 0600 (not owned by a todo row).
- WP-22: `Params` for `Time` (the drafts use i64 nanoseconds) and `vein.web.record.reply` honouring `json_errors`.
- LEAD: `tools/vein-check` cannot read `r#"…"#` strings.
- WP-11 brief: `MasterKey.from_secret` derivation (HKDF-SHA-256 planned, P54); `MasterKey` wipe-on-drop comment.
- WP-12 brief: `Builder.lit` is public and unescaped — add a `vein check` flag outside `gen/`, as for `raw_trusted`.
- WP-18 brief: `ValidateAttrs` `with:` (design 9.6 promises it; only a comment today).
- LEAD before wave 2: naming consistency (`vein.job.WorkerConfig` vs `Config`; three wrapped-error styles); keyed-crypto rule does not follow `use` aliases; vein-check and vein-upstream parsers duplicated (P51); baseline capture cannot record non-`pub` service operations.
- LEAD at the wave 1 upgrade: a rehearsal against an old toolchain shows "predates it; re-record" for symbols that toolchain never had; grant findings are Unrouted (LEAD routes them).
- Wave 2a parked minors (W2-40; wave 2b): `vein.assets.build` leaves a `.tmp` when `close` fails, and its doc says an existing file keeps its mode (rename replaces it with 0644); `finish_early` doc says a request id up to 200 characters (64); the out-of-order migration check runs before the migrator lock; the 413 measures only a buffered body. Other wave 2a deferred minors are in `plans/wp/ledger.md` per WP.
- TODO (owner, 2026-12-25; W2-34 revisit): `Time.from_val` reads a canonical decimal `.Text`, so a `Time` column created as TEXT (from `T.create_table_sql()` without `@sql.Table(sql_type: "BIGINT")`) stays readable — but text sorts lexically (18- vs 19-digit and negative values order wrongly) and SQLite compares the bound integer as text, so `ORDER BY`/range queries on such a column are silently wrong. Planned fix: make `from_val` strict again; add a Model-aware schema check that reports a timestamp column that is not integer-class; the WP-2A generator always emits the `BIGINT` attribute; file an upstream request for a way for a custom type to declare its SQL column type (`sql` has no hook; `sql.Val` has no timestamp variant, so native `timestamptz` also needs upstream work).
