# WP-3A-a brief: Task 6a: PostgreSQL on a real server, the packages (WP-3A)

Task 6a of wave 4 (`docs/superpowers/plans/2026-12-27-vein-wave-4.md`; its text is below). Branch `w4/wp-3a-a`, worktree `../vein.worktrees/wp-3a-a`, cut from `wave-4` (prefix `w4`). Merged `--no-ff` by the lead. Group B, after Tasks 2 and 3 have merged; Tasks 8 and 6b wait for you.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 4 conventions": real services, SQL).
2. This brief.
3. Your rows in `plans/STATUS.md`: WP-3A-a, and the design row WP-3A (its items are numbered below).
4. `plans/wp/ledger.md`: "Wave 4 (lead)": W4-6, W4-31 to W4-35; "Wave 3 (lead)", "Final review and fix wave": D4, D5, D45, L7, rr-park-2; "Task 6" (WP-35) and "Task 11" (WP-34c): 34c-order, 34c-notify, 34c-sweep, 34c-relisten.
5. `docs/design/2026-12-24-vein-contracts.md`: 11 (`vein.record`), 18 (`vein.job`), 20 (`vein.cable`, the `PubSub.Db` and `vein.cable.pg.PubSub` paragraphs, both ending "WP-3A"), 14 (`vein.cache.db`), 19, 28, 29, 25.
6. `docs/design/2026-12-24-vein-design.md`: 9.7, 9.10 (the D45 sentence, line 1066), 10.2, 10.4.
7. `plans/upstream.md` (its form; you add entries).
8. Your note `plans/wp/WP-3A.md` (shared with Task 6b: you create it; rulings as `Ruling: what — why — cost if wrong`). Do not edit the ledger, STATUS or STATE.

## The task (the plan's text)

**Files:** `tools/vein-pg/**` (new), `pkg/vein/record/**`, `pkg/vein/job/db.blood` and its conformance tests, `pkg/vein/cable/pg/**`, `pkg/vein/cable/db.blood`, `pkg/vein/cache/db/**`, `pkg/vein/storage/schema.blood`, `pkg/vein/mailbox/schema.blood` and `pkg/vein/richtext/schema.blood` (statements only), `plans/wp/WP-3A.md`, `plans/upstream.md`.

**Interfaces:** Produces `blood run vein_pg.main -- --url <url> [-k <name>]` for Task 6b, the verifier and Task 14.

- **Step 1:** `tools/vein-pg` with its first checks ("the server answers `SELECT 1` into an `i64`", and one that prints the server's version and refuses a major below 15); without `--url` it prints `blocked: no server` and exits 2. Start both servers (W4-6); from here every step is run against 19 and against 15.
- **Step 2 (every statement runs):** one check per group, each creating what it needs in its own schema: record reads and writes (every row of the conformance tables), the migration DSL and the migrator (two migrators at once: one waits), `structure()`, `check_schema` and `check_times`, `lock()`, `upsert_all`, unique-index discovery, the job queue's statements, the failed set, recurring runs, the outbox, the cable's tables, the cache's, storage's, the mailbox's and rich text's. A statement the server refuses is fixed in the package with its recorder test changed first (W4-32 for int4 reads).
- **Step 3 (rulings W4-33 and W4-35, tests first):** the recorded lease statement uses `clock_timestamp()`; grouped `count` and `each_batch` render a subquery on both dialects and return the right counts on SQLite and on the server.
- **Step 4 (the claim, W4-34, Review Focus 4):** the check "two workers never run two jobs of one key at limit 1" (200 jobs, two connections), "a claim holds at most one advisory lock" (read from `pg_locks`), "a key that appears during a claim is not over-claimed". Then restructure `claim_sql` and `lock_keys_sql` until they pass; the recorder tests change with it; design 9.10's D45 sentence and the job README's are rewritten by Task 11 from this task's note.
- **Step 5 (the cable on the server):** `PubSub.Pg`: publish and poll in order; four publishers on one topic lose nothing; `LISTEN`/`NOTIFY` delivers within the tick; publishing inside a caller's transaction (the lock is held to commit, the notification arrives after it, the 100th publish's trim retries without a double store); the server stopped and started while listening (re-listen inside the documented back-off; the stall of one attempt is measured and written down). `PubSub.Db` on PostgreSQL: the documented out-of-order case is reproduced or shown not to occur, and its doc says which.
- **Step 6:** `vein.cache.db`'s concurrent create under READ COMMITTED (16 connections incrementing one missing key: the count is exact); the release notes' `ALTER TABLE` statements for 0.4.0 run on the server.
- **Step 7:** stop and remove the containers; every check listed in the note with its result on each server; anything upstream refuses goes to `plans/upstream.md` in that file's form. Gates 1 to 7 on the touched packages. Commit.

## What is where today

- `tools/vein-pg` does not exist; `plans/wp_map.yml` gives it to WP-3A. It needs a `package.blood` (package `vein_pg`, entry `vein_pg.main`), a row in `workspace.blood`'s members and in `tools/vein-check/table.blood` if the checker asks for one: both files are the lead's or WP-00's, so name the lines you need under "Contract text for the lead" unless the dispatch gives them to you. Its dependencies must stay inside design 5's approved list (`sql`, `sql.pg`; the Vein packages it checks). A need beyond that stops for the lead.
- The mailbox's and rich text's `schema_sql` are built by Tasks 2 and 3 (merged before you start); you may change their statements only.
- `pkg/vein/cable/db.blood` and `pkg/vein/cable/pg/` are yours now and Task 8's after you (the retention): leave `RETENTION_NS` and `vein.cable.Config` alone (ruling T1-cable-config is the lead's to settle).
- Design 9.10's D45 sentence (`docs/design/2026-12-24-vein-design.md:1066`) and `pkg/vein/job/README.md:32` are not yours to edit: write what you measured in your note, in words Task 11 can copy.

## Rulings that bind this task (quoted)

- **W4-6**: Real services (OQ-1): two servers, `docker run -d --rm --name vein-w4-pg19 -p 127.0.0.1:5449:5432 -e POSTGRES_PASSWORD=<generated> postgres:19` and the same as `vein-w4-pg15` on port 5445 with `postgres:15`. Every run of `tools/vein-pg` and of the acceptance tool's PostgreSQL steps is made against both, and a record names the server version it ran on (`SHOW server_version`). A statement or behaviour that 15 refuses is changed to one both accept; a difference that cannot be removed stops for the lead. The passwords are generated per run and never written to a file in the repository; the containers are removed when the run ends. The owner's Homebrew server is never used.
- **W4-31**: `tools/vein-pg` (package `vein_pg`, entry `vein_pg.main`): `blood run vein_pg.main -- --url <postgres url>` runs named checks against a real server, each in a schema it creates and drops, prints `ok`/`FAIL` per check and exits 0, 1, or 2 with `blocked: no server` when `--url` is absent. Every PostgreSQL statement Vein renders is run by a check.
- **W4-32**: `Column.Integer` stays `INTEGER` (int4) on PostgreSQL. Where Vein reads an int4 result into `i64` and the server run shows `sql.pg` refuses it, the statement casts (`::bigint`); rendered DDL does not change.
- **W4-33**: Job leases on PostgreSQL use `clock_timestamp()`, not `now()`.
- **W4-34**: The claim (D45): a keyed job is claimed only under `pg_try_advisory_xact_lock` on its own key, taken for the candidate alone, with the running count for that key read after the lock; a candidate whose lock is not granted is skipped in this claim. Held to a test on the real server: two workers, one key, limit 1, 200 jobs, never two running at once, and never more than one advisory lock held per claim.
- **W4-35**: Grouped `count` and `each_batch` wrap the grouped relation in a subquery on both dialects.
- **W4-38** (what is not yours): read replicas are never tried; a successful STARTTLS upgrade and implicit TLS for SMTP stay never run.

The URL you pass to `--url` carries a password: it is a `std.Redacted<str>` inside the tool, never printed, never in a check's name or output; the tool's children (none are expected) take argument arrays.

## Named risks you pin (Review Focus 4)

**PostgreSQL under concurrency and failure.** Two workers on one concurrency key; four publishers on one topic; the server restarted while an app listens; a migration run twice at once. Expected: W4-34's bound, no lost or duplicated broadcast within one process, re-listen within the documented back-off, one migrator. Pinned here by `tools/vein-pg` and in Task 6b by the generated-app run.

Also: a renderer change must not move rendered DDL (applied migrations would fail `MigrationMismatch`, W4-32); every statement changed has its recorder test changed first, for both dialects; a check leaves no schema behind on a failed run; nothing works on 19 only.

## STATUS items routed to this task (row WP-3A; numbered as the report's table numbers them)

1. **A3, from WP-20a:** "grouped `count` and `each_batch` select the key under `GROUP BY`, which PostgreSQL rejects." Where: `pkg/vein/record/relation.blood:88`, `relation_reads.blood:37` and `:122`, `render.blood:105`. Step 3 (W4-35).
2. **A4:** "the PostgreSQL statements of WP-20a, WP-20b, WP-21 and WP-27 never ran against an engine." Where: `pkg/vein/record/` (relations, models and writes, `schema/`), `pkg/vein/job/db.blood`; pinned only under `sql.Recorder(.Postgres)`. Step 2.
3. **A5:** "`structure()` is not loadable on PostgreSQL." Where: `pkg/vein/record/schema/migrator.blood:86`. Step 2: run it, load what it prints into a fresh schema, and fix it or say exactly what does not load.
4. **A6:** "int4 results are read into `i64` (`SELECT 1`, `0 AS primary_key`, attempts) and the `Column.Integer` width needs a decision (W2-36 made only `lock_version` BIGINT)." Where: `pkg/vein/record/writes.blood:294` and `:394` (`SELECT 1`), `schema/inspect.blood:122` (`0 AS primary_key`), `pkg/vein/job/db.blood:114` (`attempts`), `schema/dialect.blood:54` (`.Integer => "INTEGER"`). The decision is W4-32: the width stays; cast where the server run shows a refused read.
5. **A7:** "`now()` against `clock_timestamp()` for job leases." Where: `pkg/vein/job/db.blood:279`. Step 3 (W4-33).
6. **A9, from WP-35:** "run the PostgreSQL concurrency claim against a real server — READ COMMITTED needed after the advisory-lock wait, `max_locks_per_transaction` with many keys." Where: `pkg/vein/job/db.blood:311` (`claim_sql`), `:335` (`lock_keys_sql`). Step 4.
7. **A11, from the wave 3 final review (D4/D5, ruling D45):** "restructure the PostgreSQL job claim with a real server: the advisory locks cover only the keys present when the lock statement runs (a key that appears before the claim statement is unserialised, so a concurrency limit can be exceeded in a narrow race) and every distinct open key is locked per claim (lock-table use)." Where: the same two functions. Step 4 (W4-34).
8. **A10, from WP-34c:** "run `PubSub.Pg` against a real server — the per-topic `pg_advisory_xact_lock` through `Query.exec` of a `SELECT`, `LISTEN`/`NOTIFY` through `sql.pg` (the lease's `poll_notification`, `lease_next` via `Wire.Live`), the trim-in-transaction retry, and the connect-time stall of one re-listen attempt per back-off window while PostgreSQL is down." Where: `pkg/vein/cable/pg/pubsub.blood:64` (the layer), `:273` (`refresh`), `pkg/vein/cable/pg/wire.blood:36` (`Wire.Live`). Step 5; contracts 20's "Known limit (WP-3A measures it)" is this stall.
9. **A12, D45's second half:** "also run `vein.cable.pg` inside a caller's transaction (advisory lock held to commit, `NOTIFY` before commit, double store on the 100th publish's retry)." Where: `pkg/vein/cable/pg/pubsub.blood:9` to `:23` (the doc that states it), contracts 20's "(Unconfirmed on a real server; WP-3A.)". Step 5: confirm or correct each of the three, and give the corrected sentence under "Contract text for the lead".
10. **`PubSub.Db` on PostgreSQL (contracts 20, W3-6):** "on PostgreSQL concurrent publishers may commit ids out of order, so a reader may miss a message." Where: `pkg/vein/cable/db.blood:22`. Step 5: reproduce it or show it does not occur; the doc says which.
11. **`vein.cache.db` (Step 6):** concurrent create of one missing key. Where: `pkg/vein/cache/db/store.blood:12`.
12. **The 0.4.0 release notes' `ALTER TABLE` statements (Step 6):** `plans/wp/release-notes-0.4.0.md:82`, `:83`, `:102`; never run on PostgreSQL.

Routed elsewhere, for your information: A1, A2 and A13 (the reset job, the storage migration, the generated app's cable pool) are Task 6b's; A8 (`Wire.Tcp`) was a stale record, corrected by Task 1: it ran against `mailpit`, and what is left (a successful STARTTLS upgrade, implicit TLS) is W4-38's "never run".

## Review

A second, security-focused reviewer reads the claim restructure (Step 4).

## Gates and report

Global Constraints as in COMMON.md "Wave 4 conventions". Gates 1 to 7 on every touched package and `tools/vein-pg`. Report as `impl-common.md` says, with: every check and its result on PostgreSQL 19 and on 15 (the versions as `SHOW server_version` printed them); every statement changed, before and after; the measured stall; "What users see" (PostgreSQL versions supported, any changed behaviour); "Contract text for the lead" (contracts 11, 18, 20; design 9.10); upstream symbols (P48: `sql.pg` symbols the tool names); that no container is left (`docker ps -a --filter name=vein-w4`).

## Addendum 2 (lead, 2026-12-28; overrides the text above where they differ)

- Ruling L-sample-owner: a task whose change breaks a `repo:` or `generated:` sample on the site re-copies that sample's text on the page in its own branch (the sample text only, nothing else on the page) — why: the sample test is a gate on every branch — cost if wrong: site edits outside the lead's hands, limited to quoted code. `blood test tools/vein-check` is a gate on your branch.
