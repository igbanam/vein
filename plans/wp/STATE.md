# STATE — Vein (resume map; rewritten when the shape of the run changes)

Read this first after a context reset, then the tail of `HANDOVER.md`.

## 1. Trunk

- Base branch `release` (versions are tags; no `main`). Released: `v0.1.0` (wave 2b, 0.0.22) and `v0.2.0` (wave 2c, Blood 0.0.23, merged at 82c39e2). Wave 0 merged into `release` at `5981ff9`; wave 1 at `f7da17c`.
- Released `v0.3.0` (wave 2d) on `release` at e0cd314 (2026-12-26).
- Trunk `wave-3` (cut from `release` at e0cd314; worktree `../vein.worktrees/wave-3`; `vein` 0.4.0, W3-1; task prefix `w3`, task worktrees `../vein.worktrees/<slug>`). Task 1a merged at 866fb5a, Task 1b at 91af453: check ok, lint 0, 3003/3003, `vein_check` pending 63, probes match, gate 8 17/17.
- Toolchain: Blood 0.0.23 (pin exactly `0.0.23`). This machine's default `blood` is flipped by another session: verify with `~/.blood/toolchains/v0.0.23` first on PATH (U15).

## 2. Live work

Wave 3 (the rest of the default stack; plan `docs/superpowers/plans/2026-12-26-vein-wave-3.md`, approved by the owner 2026-12-26, untracked; SDD ledger `.superpowers/sdd/2026-12-26-vein-wave-3/`) is open on trunk `wave-3`. Task 1 (open the wave) is cut into 1a, 1b, 1c (T1-split): 1a (spikes S12 and S13, both PASS) and 1b (seams as pending stubs, `vein-check` wave 3 rules) are merged; 1c (documents and briefs) is the last part. Rulings W3-1..32 (W3-17 and W3-28 applied by Task 13; W3-31 not applied), PF-0..28, S12, S13, W3-19a, T1-split are in the ledger (`## Wave 3 (lead)`). Next: Tasks 2 to 19 per the plan's schedule, at most three strong sessions at once; STATUS rows WP-30a to WP-03c carry the hand-offs.

Wave 2d (adopt Blood's first-party `html` behind the `vein.html` gate; owner 2026-12-25) is released as `v0.3.0` (section 6, item 11). Plan `docs/superpowers/plans/2026-12-25-vein-wave-2d-upstream-html.md`; rulings H1–H20 and W2D-1..6 in the ledger.

Wave 2c (released as `v0.2.0`) was the Blood 0.0.23 upgrade, between wave 2b and wave 3 (owner 2026-12-25): trunk `wave-2c`, plan `docs/superpowers/plans/2026-12-25-vein-wave-2c-blood-0.0.23.md` (untracked), three tasks (classify, port, exit), rulings U1–U15 in the ledger.

Wave 2b (released as `v0.1.0`) was completed on trunk `wave-2b` (2026-12-25) and passed its owner checkpoint (section 6, item 8): all ten tasks merged; the final whole-branch review (three parts, most capable model) returned "With fixes", 0 Critical; the exit fix wave (FX-A, FX-B, FX-C) is merged and its scoped re-review is clean; the exit gates are green (see HANDOVER). No task worktrees remain (`../vein.worktrees/verify` is the trunk verifier's detached checkout). The wave opened with trunk `wave-2b` cut from `release` at `68154de`, task branches `w2b/<slug>` in `../vein.worktrees/<slug>`. Task 1 (WP-2A-open, `w2b/wp-2a-open`) applied the seam rulings P84 to P95 and L1, L2 and wrote the briefs `plans/wp/briefs/WP-2A-routes-brief.md` to `WP-2A-blog-brief.md`. The plan is `docs/superpowers/plans/2026-12-25-vein-wave-2b.md` (untracked, gitignored); the SDD ledger is `.superpowers/sdd/2026-12-25-vein-wave-2b/`. Expected `vein_check` pending: 42 after Task 1, 35 at the wave exit.

Wave 2a is merged into `release` at `5646226` (2026-12-25) after the owner checkpoint; `wave-2a` is deleted. On `release`: check ok, lint 0, 1848/1848, `vein_check` pending 42, every probe matches. Wave 1 is merged into `release`. The wave plan is `docs/superpowers/plans/2026-12-25-vein-wave-2a.md` (untracked, gitignored); per-task briefs are `plans/wp/briefs/WP-20a-brief.md` to `WP-03b-brief.md`.

## 3. Briefs

`plans/wp/briefs/COMMON.md` (with "Wave 3 conventions"), `plans/wp/briefs/UPGRADE.md`. Wave 3 briefs: `plans/wp/briefs/WP-30a-brief.md`, `WP-30b`, `WP-31`, `WP-31b`, `WP-32`, `WP-33`, `WP-34a`, `WP-34b`, `WP-34c`, `WP-35`, `WP-36`, `WP-37`, `WP-38a`, `WP-38b`, `WP-38c`, `WP-39`, `WP-03c` (Task 17). Wave 1 briefs: `plans/wp/briefs/WP-10-brief.md` to `WP-1B-brief.md` (WP-14 is `WP-14a` and `WP-14b`). Wave 2b briefs: `plans/wp/briefs/WP-2A-<part>-brief.md` for `routes`, `app`, `api`, `model`, `scaffold`, `cli`, `build`, `accept`, `blog` (Tasks 2 to 10).

## 4. Order of work

Next: wave 3, plan `docs/superpowers/plans/2026-12-26-vein-wave-3.md`. Task 1: 1a and 1b merged; 1c (these documents and the briefs) merges next, then Tasks 2 to 19 fan out per the plan's schedule (PF-3 dependencies; work-packages 7): slot 1 Task 2 (WP-34a) → 8 (WP-30a) → 12 (WP-30b) → 14 (WP-38b) → 15 (WP-38c) → 16 (WP-39); slot 2 Task 3 (WP-31) → 9 (WP-32) → 7 (WP-33) → 19 (WP-31b) → 13 (WP-34b); slot 3 Task 6 (WP-35) → 5 (WP-37) → 4 (WP-36) → 10 (WP-38a) → 11 (WP-34c); then Task 17 (WP-03c, the example app and the manual browser check) and Task 18 (the wave exit, `v0.4.0`). Done: the wave 2d checkpoint (`v0.3.0`), the wave 2b checkpoint (`v0.1.0`) and the wave 2c checkpoint (`v0.2.0`, the 0.0.23 upgrade, W2B-12). Wave 2b (WP-2A, generators and acceptance) was built in nine tasks after an opening task, rulings P84 to P96, L1 to L6, L5a and W2B-1 to W2B-12 in the ledger. Hand-offs are on the STATUS rows.

## 5. Rules

`AGENTS.md`, `plans/wp/briefs/COMMON.md`. Lead rules added during wave 0:
- Lint gate is `blood lint pkg apps tools examples` (plain `blood lint` also reports advice inside fetched first-party packages).
- vein-check checks only workspace members (P20); checksums cover vendored scripts only (P21); `*_spec.blood` files are flagged (P28).
- git's conflict style here is zdiff3: resolving a conflict also removes the `|||||||` line and the base text up to `=======`.
- Upgrades follow `docs/upgrading-blood.md` at every wave end (D6).
- Wave 1 lessons (COMMON.md): private companions callable only in their own file; layers cannot call cross-file methods; tape tests refused under gate 5; linear builders over untrusted input. Implementers keep rulings in their WP note; the lead copies them to the ledger and STATUS at merge (P63).

## 6. Open for the owner (numbered; never renumber; mark DONE, don't delete)

1. O4 — DONE for both client scripts by owner decision (2026-12-26; Q1, Q2): Vein writes original scripts for `vein.cable` (WebSocket client, `vein_cable.js`) and for `vein.storage` direct uploads (`vein_upload.js`), not the Rails ones; W3-22 (with W3-27 to W3-30) is in the ledger, design 5 (the "Vein-authored JavaScript" row), D3, design 14 and parity rows "Direct uploads" and "Client library" (now 3), written by wave 3 Task 1c. OPEN for the rich-text editor (WP-41), below. Original text: client scripts for WebSocket channels, direct uploads and a rich-text editor (decide when wave 3 reaches them). Owner (2026-12-25): the rich-text editor may be an existing JavaScript library, vendored like Turbo and Stimulus; when WP-41 starts, the lead proposes candidates with a recommendation for the owner to pick (adding it changes the approved list, design 5). (The WebSocket channel and direct-upload scripts were closed on 2026-12-26, above.)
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
12. OPEN (2026-12-26, wave 3 Task 7) — MinIO real run for `vein.storage.s3` (WP-33): `minio/minio` is no longer on Docker Hub; owner Q7 covered Docker Hub only. Allow `quay.io/minio/minio` for a loopback-only recorded run, or keep it recorded as blocked for v0.4.0.
13. OPEN (2026-12-26, wave 3 Task 10) — Manual checkpoint checks for wave 3 (from `plans/wp/WP-38a.md` "Manual checks"; an agent cannot drive a terminal): (a) `EDITOR=vi vein credentials edit` — `vi` opens `credentials.toml`, add a line, `:wq`, `vein credentials show` shows it, no `vein-credentials-*` left in `$TMPDIR`; (b) `EDITOR="vim -n" vein credentials edit` — delete `secret_key_base`, `:wq`: "the credentials were not saved: secret_key_base is missing", vim reopens, `:q` unchanged exits 1 and `config/credentials.enc` is unchanged; (c) Ctrl-C against `vein` (`kill -INT <pid>`) while `vi` is open — the plain file stays (documented) until a later `edit` more than a day on; (d) Ctrl-C typed inside the editor — expected: `vein` ends, `vi` stays, nothing saved, plain folder left; record what happens; (e) Ctrl-C during `vein test` — does the `blood` child stop (`pgrep -fl "blood test"`)? record only. Task 17 adds the browser checks (W3-30) to this same item.

## 7. Open items carried into later waves

Routed by wave 3 Task 1 (the plan's "Open items routed"; each item below keeps its original text further down until its task closes it):

| Item | Goes to |
|---|---|
| WP-31 31-residual: whole-file `Files` replies are counted only while built; bytes still being written to slow clients are bounded only by the server's connection limit (`http.Response` cannot stream at 0.0.23) | an upstream streaming body (plans/upstream.md, Task 18 to file) or wave 4 (WP-42) |
| P41: connection spread of `serve --workers` on Linux | Task 16 (in a Linux container, if Q8 allows) |
| P39: re-measure the dev loop on an idle machine | Task 10 |
| P32/P47, W2-34 TODO: `Time` columns | Task 5 (W3-21) and Task 14 (`db check` calls `check_times`) |
| P35: contracts for mailbox and richtext | wave 4 (W3-24) |
| Task 7a / STATUS WP-35: `jobs failed\|retry\|discard` | Task 6 (operations) and Task 14 (the generated arms) |
| First run of the real SMTP transport and `Wire.Tcp` | Task 14 if Q7 allows a local SMTP sink container (`mailpit`), else recorded blocked; WP-3A keeps PostgreSQL |
| Kamal `/up` exempt from the host and TLS guards | Task 16 (hand-over of `before*.blood`) |
| `serve --workers` shows `pid=0` and "Unknown error: 0" | Task 16 (hand-over of `serve.blood`) |
| Offline `vein new` | Task 10 (`blood pkg lock --offline` when the package cache has every package; the message says so otherwise) |
| JSON-field 422, request-log `route`, assets-free `before_routing`, 413 for unbuffered bodies, `Params` for `Time` | wave 4 (W3-24) |
| `vein.web.record.reply` honouring `json_errors` | Task 15 (hand-over of `pkg/vein/web/record/`) |
| WP-17: `credentials_save` `.tmp` with `CreateNew` and mode 0600 | Task 10 (hand-over) |
| LEAD: `vein-check` cannot read `r#"…"#` | Task 1 (W3-20) — DONE in Task 1b |
| WP-11 brief: `MasterKey.from_secret`, wipe-on-drop comment | wave 4, WP-43 (W3-24) |
| WP-12 brief: `Builder.lit` flagged outside `gen/` | CLOSED (wave 3 exit): wave 2d H13 put `.lit(` in the `vein check` markup scan (`apps/vein/check_cmd_tests.blood`: "calls `.lit(`; only generated views (gen/) may write literal markup (ruling P61)"), confirmed on the trunk |
| WP-18 brief: `ValidateAttrs` `with:` | wave 4, WP-43 (W3-24) |
| LEAD items, taken at the wave 3 exit (step 4); each is below under "LEAD items at the wave 3 exit": rehearsal wording FIXED; `WorkerConfig` name RESOLVED; wrapped-error style, `use` aliases, duplicated parsers and the baseline of non-`pub` operations RE-RECORDED | wave 4 (WP-43), reasons below |
| W2-40 parked minors: `vein.assets.build` `.tmp` and mode doc | Task 10 (hand-over of `build.blood`) |
| W2-40: `finish_early` doc (200 vs 64 characters) | Task 16 (with the `vein.web` hand-over) |
| W2-40: out-of-order migration check before the migrator lock | Task 5 (hand-over of `schema/`) |
| STATUS WP-32: scrub `*_MASTER_KEY` from children | Task 9 (`Previewer.Tools`, W3-19) and Task 10 (`blood test`, `blood pkg lock`, the app binary) |
| STATUS WP-38: `// vein:layers`, `Jobs` `Copy`, P90 commands, JSON controller for API apps, SMTP | Tasks 10 and 14 (W3-18) |
| STATUS WP-39: `VEIN_ENV=production`; zone data | Task 16 |

PF-0: "`before*.blood`" in the table means `pkg/vein/web/pipeline/early.blood` and `pipeline.blood` (no `before*.blood` exists but `before_tests.blood`).

Not in wave 3 (W3-24), with the reason: JSON-field 422 validation and `Params` for `Time` — no wave 3 task owns `vein.web.params`; request-log `route=""` — needs upstream route names (WP-23); an assets-free `before_routing` for API apps; the 413 for unbuffered bodies; `MasterKey.from_secret` derivation and the `ValidateAttrs` `with:` option — wave 4, WP-43 security and parity audit; P35 — wave 4. Each needs a package no wave 3 task owns, or is wave 4 work; they stay open one more wave.

- DONE (wave 3 Task 20, owner decision F4) — Adapter layers in a foreign namespace are refused in fetched packages (Blood 0.0.23): the six are `vein.cache.db.Store`, `vein.cache.redis.Store`, `vein.mail.smtp.Delivery`, `vein.storage.s3.Blobs`, `vein.cable.pg.PubSub`, `vein.cable.redis.PubSub`; generated mailers deliver production mail through `vein.mail.smtp.Delivery`; `vein check` has `ForeignNamespace` and gate 8 fetches the six adapters (`plans/wp/WP-LAYERS.md`).
- W2D-6 follow-up: `vein.mail` `Message.html: Option<str>` is not typed as `html.Html` (contracts 17); type it as `html.Html` or flag it in `vein check`, so an HTML mail part cannot be set from a raw `str` without the gate. (Not routed to a wave 3 task.)
- Wave 3 plan APPROVED by the owner (2026-12-26): `docs/superpowers/plans/2026-12-26-vein-wave-3.md` (19 tasks, W3-1..32), delivered with subagent-driven-development and lead-orchestrated-delivery; opened 2026-12-26 on trunk `wave-3` (sections 1, 2).

- P41 (WP-23b): measure connection spread across `serve --workers N` processes on Linux before documenting it as the scaling path.
- P39 (WP-38): re-measure the dev loop on an idle machine.
- P32/P47 (WP-20a): `sql.Table` refuses `std.time.Timestamp`; `vein.record.Time` (contracts 11) is the column type and needs `@sql.Table(sql_type: "BIGINT")` (W2-34; the generator owns it).
- P35 (WP-40, WP-41): contracts sections for vein.mailbox and vein.richtext.
- Task 7a: `jobs retry` / `discard` take a job id through `vein.job.Id.parse` (P68, closed); recurring jobs are WP-35.
- First run of the real SMTP transport and `Wire.Tcp` has not happened: SMTP is not in gate 8 (WP-38 or WP-3A owns it); PostgreSQL statements never ran (WP-3A).
- Wave 2b deferred (exit review): Kamal `/up` exempt from the host and TLS guards (WP-39, WP-23b); JSON-field 422 validation (`Params` for JSON bodies); request log `route=""` (WP-23); `serve --workers` shows `pid=0` and "Unknown error: 0" after a worker stops (WP-23b); offline `vein new` (the lock step needs the network); an assets-free `before_routing` for API apps (WP-23b).
- WP-17: `credentials_save` writes its `.tmp` with `CreateNew` and mode 0600 (not owned by a todo row).
- WP-22: `Params` for `Time` (the drafts use i64 nanoseconds) and `vein.web.record.reply` honouring `json_errors`.
- DONE (wave 3 Task 1b, W3-20) — LEAD: `tools/vein-check` cannot read `r#"…"#` strings.
- WP-11 brief: `MasterKey.from_secret` derivation (HKDF-SHA-256 planned, P54); `MasterKey` wipe-on-drop comment.
- DONE (wave 2d H13, confirmed at the wave 3 exit) — WP-12 brief: `Builder.lit` is public and unescaped; `vein check` flags `.lit(` outside `gen/`, as for `raw_trusted`.
- WP-18 brief: `ValidateAttrs` `with:` (design 9.6 promises it; only a comment today).
- LEAD items at the wave 3 exit (2026-12-26, Task 18 step 4). Origin: "LEAD before wave 2: naming consistency (`vein.job.WorkerConfig` vs `Config`; three wrapped-error styles); keyed-crypto rule does not follow `use` aliases; vein-check and vein-upstream parsers duplicated (P51); baseline capture cannot record non-`pub` service operations" and "LEAD at the wave 1 upgrade: a rehearsal against an old toolchain shows 'predates it; re-record' for symbols that toolchain never had; grant findings are Unrouted (LEAD routes them)".
  - FIXED — rehearsal wording: `tools/vein-upstream/survey.blood` (`unrecorded`) now says the older baseline "was recorded before it was tracked or by a toolchain that lacks it; nothing to compare" and that re-recording is needed only if the comparison matters (the tests still find "re-record"). Unrouted grant findings are by design: the lead routes them (`main.blood`, "Unrouted … LEAD"); nothing to change.
  - RESOLVED — `vein.job.WorkerConfig`: the package has two configurations (`WorkerConfig`, `ScheduleConfig`), so the bare name `Config` would be ambiguous; the other packages with one configuration use `Config` (`vein.cache`, `vein.web`, `vein.mail.smtp`). Kept as is; no rename.
  - RE-RECORDED — wrapped-error style: the packages wrap a foreign error as a tuple variant (`Database(sql.Error)`, `Signature(vein.crypto.Error)`, `Storage(..)`, `Markup(..)`, `Io(..)`); the odd one out is `vein.Error.Settings { issues: config.Error }`. Reason: the rename touches `pkg/vein/errors.blood` and every `.Settings` raise in `credentials.blood` and `settings.blood` (code the exit's code part owns) and changes a public variant of the `vein` package. Wave 4, WP-43 (the parity and security audit).
  - RE-RECORDED — keyed-crypto rule and `use` aliases: no `.blood` file in `pkg`, `apps`, `tools` or `examples` has a `use` line today, so no alias evades `check_source` yet. Reason: the fix is a change to `tools/vein-check`, owned by the exit's code part, with no case to pin it. Wave 4, WP-43: read `use` lines and follow aliases, with a fixture.
  - RE-RECORDED — duplicated parsers (P51): `tools/vein-check` and `tools/vein-upstream` each hold a token reader (`tokens`, `code_of`). Reason: sharing one needs a new tools package, which needs a `plans/wp_map.yml` owner and an owner decision (the tools are standalone on purpose). Wave 4, WP-43.
  - Toolchain check (Task 18 step 4, D6): `blood update --check` (0.0.23) reported `blood 0.0.23 -> 0.0.24` (release notes https://github.com/anomalyco/blood/releases/tag/v0.0.24), exit 1 = an update is available. Nothing was installed and neither the default toolchain nor the pin moved (the pin stays 0.0.23). The survey and port of `docs/upgrading-blood.md` (steps 2 on) are the owner's call: wave 4, or a port wave before v0.4.0.
  - RE-RECORDED — baseline of non-`pub` service operations: `blood show --sig` prints a service's operations without `pub` and `parse_signatures` keeps only `pub` lines, so the pinned baseline cannot hold their signatures. Reason: the inventory calls every such operation (contracts 25, "service operations" rows, including the wave 3 exit row), so a removal or a re-signing fails to compile; only a drift report in the baseline diff is lost. Wave 4, WP-43 (or with the first toolchain move: `blood update --check` at the wave 3 exit reports 0.0.24 and the pin stays 0.0.23).
- Wave 2a parked minors (W2-40; wave 2b): `vein.assets.build` leaves a `.tmp` when `close` fails, and its doc says an existing file keeps its mode (rename replaces it with 0644); `finish_early` doc says a request id up to 200 characters (64); the out-of-order migration check runs before the migrator lock; the 413 measures only a buffered body. Other wave 2a deferred minors are in `plans/wp/ledger.md` per WP.
- TODO (owner, 2026-12-25; W2-34 revisit): `Time.from_val` reads a canonical decimal `.Text`, so a `Time` column created as TEXT (from `T.create_table_sql()` without `@sql.Table(sql_type: "BIGINT")`) stays readable — but text sorts lexically (18- vs 19-digit and negative values order wrongly) and SQLite compares the bound integer as text, so `ORDER BY`/range queries on such a column are silently wrong. Planned fix: make `from_val` strict again; add a Model-aware schema check that reports a timestamp column that is not integer-class; the WP-2A generator always emits the `BIGINT` attribute; file an upstream request for a way for a custom type to declare its SQL column type (`sql` has no hook; `sql.Val` has no timestamp variant, so native `timestamptz` also needs upstream work).
