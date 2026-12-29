# WP-3A: PostgreSQL on a real server (wave 4)

Shared by Task 6a (WP-3A-a: the packages and `tools/vein-pg`) and Task 6b (WP-3A-b: generated
PostgreSQL apps). Task 6a's part comes first; Task 6b's is at the end ("Task 6b (WP-3A-b)").

## Task 6a (WP-3A-a)

Branch `w4/wp-3a-a`, worktree `../vein.worktrees/w4-wp-3a-a`, cut from `wave-4` at 201b7a8;
`wave-4` merged in at 6ca50aa (`vein.mailbox`), `--no-ff`.

### Read

`AGENTS.md`; `plans/wp/briefs/COMMON.md` ("Wave 4 conventions"); `plans/wp/briefs/WP-3A-a-brief.md`
(and its Addendum 2); the Task 6a brief; ledger "Wave 4 (lead)" (W4-6, W4-31 to W4-35); contracts
11, 14, 18, 19, 20, 28, 29; design 9.7, 9.10; `plans/wp/WP-39.md`, `WP-34c.md` (how real-service
runs are recorded); `plans/upstream.md`.

### The tool

`blood run vein_pg.main -- --url <postgres url> [-k <text>]... [--container <name>] [--list]`
(package `vein_pg`, `tools/vein-pg`). Each check runs in a schema of its own, `vein_pg_<name>`
(the URL's `options` sets `search_path`), dropped before and after it, passed or failed. One line
per check: `ok   <name>` (with `: <what it measured>`), `FAIL <name>: <why>` or `skip <name>: <why>`,
then `N of M checks passed [(K skipped)] on PostgreSQL <server_version>`. Exit 0 when every check
that ran passed, 1 when one failed (or none matched `-k`), 2 with `blocked: no server` when
`--url` is absent, and 2 for a usage error. The URL is a `std.Redacted<str>`; every message has
the URL's password (as written and percent-decoded) replaced by `<password>` before it is printed.
`--container` is only for `cable.pg_server_restart`, which runs `docker restart` on it (a child
with an argument array, a 2-minute budget, and no `*_MASTER_KEY` in its environment); without it
that check is skipped and not counted.

### Rulings

Ruling 3A-restrict: `vein.record.destroy` and `Relation.delete_all` read `sql.Error.Constraint` from
their `DELETE` as `ForeignKeyViolation` — PostgreSQL 18 and later refuse a delete under `ON DELETE
RESTRICT` with SQLSTATE 23001, which `sql.pg` maps to `Constraint`, where 15 to 17 send 23503
(`ForeignKeyViolation`); contracts 11 promises `ForeignKeyViolation`, Vein's migrations write
`RESTRICT` by default, and a `DELETE` meets no check or unique constraint — cost if wrong: a
constraint trigger that raises a `23xxx` code of its own on a delete is reported as a foreign key
refusal. Upstream entry in `plans/upstream.md`.

Ruling 3A-structure: on PostgreSQL `structure()` is rebuilt from the catalog so that it loads into an
empty schema (A5): columns from `pg_attribute` with `format_type` (type parameters kept) and
identity (`GENERATED ALWAYS|BY DEFAULT AS IDENTITY`), key, unique and check constraints inline
(`pg_get_constraintdef`; `contype` `n`, PostgreSQL 18's NOT NULL constraints, left out), foreign
keys as `ALTER TABLE ... ADD CONSTRAINT` after every table, and every index that backs no
constraint with `ON schema.` taken out of `pg_indexes.indexdef` — the old text named the original
schema in every index (loading it failed `42P07`) and had no keys, identity or foreign keys;
`structure()` is not part of a migration's checksum, so no applied migration changes — cost if
wrong: views, triggers, functions and `serial` sequences are still left out (the doc says so).

Ruling 3A-grouped (W4-35 as built): a grouped relation stands for one row per group, the one with
the smallest key. `count` is `SELECT COUNT(*) FROM (SELECT MIN(pk) AS vein_id ... GROUP BY ...)
AS vein_sub` (the number of groups; a limit limits groups); `each_batch` pages over that subquery
(`SELECT vein_sub.vein_id FROM (...) AS vein_sub WHERE vein_id > $last ORDER BY vein_id LIMIT $n`)
and reads the rows by `pk IN (<the subquery>)` without the relation's joins, groups or distinct —
both dialects accept it and answer the same rows, where the old text selected the key under
`GROUP BY` (PostgreSQL `42803`; SQLite arbitrary rows); ungrouped relations send what they sent —
cost if wrong: a caller who wanted every row of a grouped relation batched gets one per group.
`Relation.group`'s doc also says now that `load` of whole rows grouped by another column than the
key is refused on PostgreSQL (`42803`), a rule of PostgreSQL's.

Ruling 3A-claim (W4-34 as built): the PostgreSQL claim is one write transaction: read the next open
candidate (the old claim's order and its hold-back of keys at their limit, `FOR UPDATE OF j SKIP
LOCKED`, leaving out candidates skipped in this claim); an unkeyed candidate is taken at once
(no advisory lock); for a keyed one `SELECT pg_try_advisory_xact_lock(hashtextextended($key, 0))`;
not granted: skip it and read the next, up to 8 candidates; granted: `SELECT COUNT(*) ... WHERE
concurrency_key = $key AND state = 'claimed' AND lease_until >= <clock>` (a new snapshot, READ
COMMITTED), and take it (`UPDATE ... WHERE id = $id RETURNING ...`) while that is under the limit,
else end the claim with none (no second lock is tried) — W4-34's text; "skip a full key after its
lock" would take a second lock — cost if wrong: a job whose key filled in the instant between the
pre-filter and the lock waits one poll; a queue whose first 8 open candidates all have keys locked
elsewhere answers none for that poll. SQLite's one-statement claim is unchanged (its `FOR UPDATE`
branch, PostgreSQL-only, is gone from `claim_sql`).

Ruling 3A-clock (W4-33 as built): every statement `vein.job` sends to PostgreSQL reads
`clock_timestamp()` (one function, `now_sql`): the lease, the open test, push's `run_at` and
`created_at`, retry, discard, revive, trim, the outbox's `created_at` — a lease set under one
clock and tested under another would disagree by a transaction's age; W4-33 named the lease alone
("one recorded statement changes"); ten recorded PostgreSQL texts changed, SQLite's none — cost if
wrong: none known (`clock_timestamp()` is volatile, so the planner cannot fold it; the claim's
statements are row lookups by index).

Ruling 3A-int4 (W4-32): no statement needed a cast. `sql.pg` reads an int4 result into `i64` on both
servers: `SELECT 1` (`exists`, the `Taken` lookups), `0 AS primary_key` and the `CASE ... 1 ELSE 0`
of `check_schema`, `attempts` and `max_attempts` of the claim, `concurrency_limit`, and `views`
(an `INTEGER` column) through every relation terminal — `record.relations`, `record.writes`,
`record.schema`, `job.queue` — cost if wrong: none; DDL unchanged.

Ruling 3A-tool-deps: `tools/vein-pg` depends on `sql`, `sql.pg`, `http` (direct uploads through
`Files.Http.App`) and the Vein packages it checks; not on `pg`: a direct `pg` dependency is
refused while `workspace.blood` grants `sql.pg → pg` ("a direct dependency's authority stays on its
Dep edge, not a grant"), so the schema reaches the session through the URL's `options` and the
pool is `sql.pg.Pool.open_url`'s (10 connections) — cost if wrong: a check that wants more
connections opens more pools (the 16-connection cache check opens 16).

Ruling 3A-tool-caps: `vein_pg` declares `.Env` (provided by `std.sys.Host`; read for the `docker`
child's environment) and provides `std.sys.Signals.Test` in `main`: its only reader is
`job.recurring`'s scheduler, which the check stops by injecting `SIGTERM` (as
`schedule_tests.blood` does) — cost if wrong: a real `SIGTERM` still ends the process.

Ruling 3A-container: the server-restart check needs `--container` and is skipped without it, so a
run by Task 6b, the verifier or Task 14 without Docker control still exits 0 — cost if wrong: a
run that should include it must name the container.

### Facts the runs showed (for the contracts and the site)

- `sql.pg` begins every write transaction `BEGIN ISOLATION LEVEL READ COMMITTED` (`sql.Db.begin(
  .Immediate)`, so `sql.tx_write` and `vein.mailbox.accept_then`), whatever the server's or the
  session's `default_transaction_isolation` (`mailbox.write_isolation`: session default
  `repeatable read`, write transaction `read committed`). Every Vein write transaction on
  PostgreSQL is READ COMMITTED.
- Two deliveries of one message at once (`accept_then`, two connections, each holding its
  transaction 300 ms): one row, one `New`, one `Known` (`mailbox.same_moment`). Under REPEATABLE
  READ (`accept` in a caller's transaction that sets it first): the second is refused with SQLSTATE
  40001 (`sql.Error.Busy`, so `Database`: the relay gets a 500 and retries) and one row stays; the
  retry answers `Known` (`mailbox.same_moment_repeatable_read`). The spare bytes the refused one
  stored stay behind as an unattached blob, as `accept`'s doc says of a caller's transaction.
- `PubSub.Db` on PostgreSQL: the documented gap reproduced (`cable.db_out_of_order`).
- `vein.cache.db`: 16 connections, ten increments each of one missing key: 160, exact
  (`cache.concurrent_create`).
- The 0.4.0 release notes' PostgreSQL statements run on a 0.3.0 queue holding a job; the old job
  is claimed and completed, a keyed job with no limit counts as limit 1, and the upgraded tables
  equal `schema_sql`'s but for column order (`release_notes.v0_4_0`).

### Measured

| What | PostgreSQL 19.0 | PostgreSQL 15.20 |
|---|---|---|
| A claim's advisory locks, the old claim, one key's lock held elsewhere (20 keys) | 19 at once | 19 at once |
| The same, the new claim | at most 1 | at most 1 |
| Old claim's statements replayed with a pause between them, two jobs of a new key committed in the pause (`race.sh`, two sessions) | 2 live claims at limit 1 | 2 live claims at limit 1 |
| Two workers, one key at limit 1, 200 jobs, new claim | 0 breaches, 200 done | 0 breaches, 200 done |
| The same with the try-lock ignored (mutation) | 52 breaches | — |
| The same with the count after the lock removed (mutation) | 59 breaches | — |
| Lease left when a claim returned after waiting 2 s on a held key, old claim (`now()`) | 2,112 ms of 4,000 | 2,098 ms of 4,000 |
| The same, new claim (`clock_timestamp()`, the held key's job skipped and taken after) | ≥ 3,500 ms (passes) | ≥ 3,500 ms (passes) |
| `LISTEN`/`NOTIFY`: publish to read | 0–15 ms | 0–15 ms |
| Publish inside a caller's transaction held 600 ms: a second publisher's wait | 610–618 ms | 608–619 ms |
| The same: a reader read the message after the commit | 397–419 ms (1,010–1,024 ms after the publish) | 403–408 ms (1,013 ms) |
| A listening session ended by the server: listening again | 34–40 ms | 18–36 ms |
| `docker restart`: longest single poll | 8–26 ms | 6–16 ms |
| `docker restart`: listening again after the server answered | 4,500–4,888 ms (an attempt had failed during the restart: one 5 s window) | 34–4,862 ms |
| Listening pool at an address no packet reaches, `sql.pg`'s default connect timeout: first poll / inside the 5 s window / first poll after it | 10,003 / 0 / 10,003–10,006 ms | 10,002–10,004 / 0 / 10,002–10,003 ms |

The stall of one re-listen attempt (contracts 20's known limit) is the pool's connect timeout:
10 s with `sql.pg.Pool.open_url`'s default, once per back-off window (5 s, doubling to 60 s);
when the server is down but its host answers (a restart), the connect is refused at once.

### For Task 11 (design 9.10's D45 sentence, `pkg/vein/job/README.md:31-34`)

Superseded by fix round 1: use the guarantee under "Fix round 1" below.

### Checks (39) and their results

Both servers, 2026-12-28, `--container` given: 39 of 39 passed on PostgreSQL 19.0 (Debian
19.0-2.pgdg13+1) and on 15.20 (Debian 15.20-1.pgdg13+1), exit 0. The list, per group: `server.*`
(2), `record.*` (7), `job.*` (8), `storage.*` (4), `richtext.content`, `mailbox.*` (4), `cache.*`
(2), `release_notes.v0_4_0`, `cable.*` (10). The table with each check is in the Task 6a report
(`.superpowers/sdd/2026-12-27-vein-wave-4/task-6a-report.md`).

### Fix round 1 (after the task review and the claim's integrity review)

Rulings applied as the lead gave them, each with its tests first:

- L-claim-keys (I1, M5): a key whose lock is refused is left out by key for the rest of the claim
  (`AND (j.concurrency_key IS NULL OR j.concurrency_key NOT IN (…bound…))` on the next candidate
  read), so eight reads span eight keys and reach jobs without a key. A key found at its limit
  after its lock is left out too, and the claim goes on reading only jobs without a key
  (`AND j.concurrency_key IS NULL`); a keyed row read then (it cannot be, by the filter) ends the
  claim with none. A claim still holds at most one advisory lock. SQLite's statement is unchanged.
- M2: the job lock is the two-integer form `pg_try_advisory_xact_lock(1986686818,
  hashtext(<key>))` (`1986686818` is `vjob` in ASCII, `JOB_LOCK_CLASS`, written as text since a
  bound value would travel as `int8`); its key space is apart from the migrator's single-`bigint`
  `8342001` and the cable's per-topic keys. Two keys with one `hashtext` share a lock, which only
  makes a claim skip one needlessly: the live claims are counted by the key's text.
- L-extend-live (I2): `extend`, on both dialects, also needs `lease_until >= <now>` by the
  database's clock; a holder whose lease ran out gets `LeaseLost` and its lease stays as it was.
  Not closed: an `extend` evaluated just before the lease runs out and committed after another
  claim counted the key's live claims leaves both live (said in `db.blood`).
  What a job's author sees when `Cursor.advance`'s extension is refused: `advance` fails
  `LeaseLost` (its `checkpoint` runs first, so the position is saved when the token was still
  current), the job's `run` fails with it, and the worker's `errdefer` retries the claim: with no
  successor yet the retry takes (the job is ready again after its back-off and resumes from the
  saved position, an attempt counted), with a successor it is `LeaseLost` and logged `lease lost`
  at `Warn` while the successor runs. Either way the job runs again: at least once.
- T2: `job.lease_clock` is dropped: with a claim that never waits, `now()` would pass it too.
  W4-33 is held by the recorder test "every PostgreSQL statement reads the clock when it runs,
  never when its transaction began" (and the recorded texts).
- T3: deterministic server checks of the new claim that the old shapes fail:
  `job.claim_held_key` (nine jobs of K ahead of an unkeyed U, K's job lock held by another session:
  one claim takes U while the lock is held; the old blocking claim would wait and take K's job, an
  id-based skip would answer none), `job.claim_full_key` (K at limit 1 live-claimed elsewhere, a
  second job of K open, then U: the claim takes U and K keeps one live claim), `job.claim_limit_two`
  (limit 2, one running and two open, two workers claiming at the same moment, 20 rounds: exactly
  two live after each), `job.extend_lapsed` (above). `job.claim_new_keys` stays, described as a
  stress check: it passed on the old claim too.

The guarantee (the review's wording; in `pkg/vein/job/db.blood` and for contracts 18, design
9.10 and the job README): "On PostgreSQL a claim is one READ COMMITTED transaction that never
waits on another claim and holds at most one advisory lock. A job with a concurrency key is taken
only while that key's live claims (claimed, lease not run out by the database's clock) are below
the job's limit, counted under the key's lock, however jobs and keys appear meanwhile. Every later
write on a claim is fenced by its token." Not promised: that at most `limit` jobs of a key are
executing (a worker that outlives its lease runs beside its successor); that a claimable job is
claimed on the first poll, or that an empty claim means an empty queue (known limit: workers
contending for one key at a limit above 1 take it one claim at a time, since a refused worker
skips that key for its claim); anything for a `claim` called inside a caller's transaction (it
inherits the caller's isolation level and holds its locks to the caller's commit: call `claim`
outside one); anything for limits that differ between jobs of one key.

Recorded evidence of D45's first fault (T3a): the old claim's two statements, replayed by hand on
2026-12-28 against PostgreSQL 19.0 and 15.20 (`docker exec -i <container> psql -U postgres`; no
URL, no password), in a schema `race` holding `vein_jobs` as `schema_sql(.Postgres)` made it before
this task:

1. Lock statement, as recorded (`now` is `(extract(epoch from now()) * 1000000000)::bigint`):
   `SELECT pg_advisory_xact_lock(hashtextextended(k, 0)) FROM (SELECT DISTINCT j.concurrency_key
   AS k FROM race.vein_jobs j WHERE j.queue IN ('default') AND j.concurrency_key IS NOT NULL AND
   ((j.state = 'ready' AND j.run_at <= now) OR (j.state = 'claimed' AND j.lease_until < now)))
   keys ORDER BY hashtextextended(k, 0);`
2. Claim statement, as recorded: `UPDATE race.vein_jobs SET state = 'claimed', token = token + 1,
   attempts = attempts + 1, lease_until = now + 300000000000 WHERE id = (SELECT j.id FROM
   race.vein_jobs j LEFT JOIN (SELECT c.concurrency_key AS busy_key, COUNT(*) AS busy FROM
   race.vein_jobs c WHERE c.concurrency_key IS NOT NULL AND c.state = 'claimed' AND c.lease_until
   >= now GROUP BY c.concurrency_key) b ON b.busy_key = j.concurrency_key WHERE j.queue IN
   ('default') AND <open> AND (j.concurrency_key IS NULL OR COALESCE(b.busy, 0) <
   COALESCE(j.concurrency_limit, 1)) ORDER BY j.priority, j.id LIMIT 1 FOR UPDATE OF j SKIP
   LOCKED) RETURNING id;`
3. Steps in order: sessions A and B start together, each `BEGIN; <lock statement>; SELECT
   pg_sleep(2); <claim statement>; COMMIT;` (the queue is empty, so each lock statement locks
   nothing); 0.7 s later a third session commits two jobs of a new key `K` at limit 1; after the
   pauses A's claim takes the first (`busy` 0) and B's, not seeing A's uncommitted claim, skips
   that row and takes the second; both commit.
4. Seen: `SELECT count(*) FROM race.vein_jobs WHERE concurrency_key = 'K' AND state = 'claimed'`
   answered **2** on PostgreSQL 19.0 and **2** on 15.20: two live claims at limit 1.

Fix round 1 runs: 42 of 42 checks passed on PostgreSQL 19.0 and on 15.20 (exit 0, `--container`
given; `job.lease_clock` gone, four checks added).

## Task 6b (WP-3A-b)

Branch `w4/wp-3a-b`, worktree `../vein.worktrees/w4-wp-3a-b`, cut from `wave-4` at 15e4345 (after
Task 7b). Brief `plans/wp/briefs/WP-3A-b-brief.md` with addenda 2 and 3 and the lead's dispatch
(L-gate8-early, L-job-arm, L-db-url, the relay password, the Task 7b statements, the build after
every generator).

### Read

`AGENTS.md`; `COMMON.md` ("Wave 4 conventions"); the brief and its addenda; ledger "Wave 4
(lead)" (W4-6, W4-17, W4-25, W4-31; the entries of Tasks 6a, 5, 8, 7; L-gate8-early, L-job-arm,
L-relay-http, rr-park-2); contracts 18, 19, 20, 22, 23, 28; `plans/wp/WP-43a-wire.md` (Task 7b:
43aw-work-beside, 43aw-trim); `plans/wp/WP-39.md`. Signatures checked with `blood show --sig` at
0.0.25 in the worktree: `vein.Secrets.get(key) -> Option<std.Redacted<str>>`, `config.Value for
std.Redacted<str>`, `sql.pg.Pool.open_url(url: str)`, `sql.pg.Pool.open(config: PoolConfig)`,
`sql.pg.PoolConfig { pg, max_size, … }`, `pg.Config.from_url(url) -> Config fails { Error }`
(`connect_timeout_ms` defaults to 10,000), `sql.pg.Pool.last_server_error(p) ->
Option<pg.ServerError>` (`code`), `std.enc.base64_str(bytes, .Standard)`, `sql.Error` (`Copy`, no
text: a failure names no part of the URL).

### What changed in generated apps

1. **L-db-url (the database URL is a secret).** In a PostgreSQL app `Settings` has no field for
   `database.url` or `queue.database.url`. `main.blood` reads them through `vein.Secrets`:
   `database_url() -> std.Redacted<str>` (else `DEFAULT_DATABASE_URL`,
   `postgres://postgres@localhost/<app>`, the old field's default), `queue_apart() -> bool`
   (`queue.database.url` set and not empty) and `queue_database_url() -> std.Redacted<str>`. Every
   pool is opened with `sql.pg.Pool.open_url(<redacted>.expose())`, the only place a URL is a
   `str`. The worker layers (`StorageSweeps.Live(grace)`, `PasswordResetMail`,
   `ExpiredSessions.Live`, `Mailboxes.Live`) take no URL: each reads `database_url()` when a job
   runs and hands it on as `database: std.Redacted<str>`. The functions with the database's
   services (`__DB_NEEDS__`) need `vein.Secrets` too; every caller already runs inside the
   app-lifetime `provide` that holds it. SQLite apps are byte for byte as before (the doc comment
   of `queue_database` moved into the SQLite token's text, so the output is unchanged; the SQLite
   digests did not move, only the API PostgreSQL one).
2. **rr-park-2 (the cable's own pool).** A full PostgreSQL app opens the cable's pool with
   `sql.pg.Pool.open(cable_pool_config(database_url())?)`: `pg.Config.from_url(url.expose())`,
   `connect_timeout_ms = CABLE_CONNECT_TIMEOUT_MS` (5,000), `sql.pg.PoolConfig { pg: config,
   max_size: 1 }`.
3. **What `serve --prepare` and the `db` commands say on PostgreSQL** (Step 2):
   `describe_reached(e, pool)` reads the server's SQLSTATE from the pool:
   - 3D000: `the database database.url names does not exist: create it once (createdb, or CREATE
     DATABASE as a user allowed to), then start again` (was `database error Error.Internal`);
   - 28P01 or 28000: `the server refused the user or the password database.url gives` (was
     `database error Error.Connection`);
   - a connection failure with no server answer: `cannot reach the PostgreSQL server database.url
     names: is it running, and are its host and port right?` (was `database error
     Error.Connection`);
   - anything else: the old text and ` (SQLSTATE <code>)`.
4. **The mailbox's `settled` record** writes `state=delivered` (and `pending`, `unrouted`,
   `failed`); it wrote `state=state.delivered` (seen on the first real worker run).

### The acceptance tool (gate 8)

`blood run vein_accept.main [-- --postgres-url URL | --postgres-url-file PATH]` (plus the old
options). 79 steps: the 26 as before (`plan` is unchanged, so its titles are byte for byte the
old ones; only the `N/M` total moved from 26 to 79), 7 SQLite steps after them, 46 PostgreSQL
steps. Without a server each PostgreSQL step prints `blocked  N/79  <title>  (no --postgres-url)`,
is not performed and does not fail the run; the run ends `vein_accept: 46 steps blocked (no
--postgres-url), not run and not passed` and `every step that ran passed; the PostgreSQL steps are
blocked (give --postgres-url to run them)`. `--plan` marks them `(blocked: no --postgres-url)`.

- The URL: a `std.Redacted<str>`; never printed, never in a title, never an argument of a child.
  `--postgres-url-file` reads it from a file's first line, so it is not in `ps` either (used for
  every run here). A usage error never repeats an argument that names `postgres` or holds `://` or
  `@`. It reaches `sql.pg` in the tool (the run's databases, rows and the broadcast) and the apps
  through `<app>/.env`, written with mode 0600 (`DATABASE__URL=…`; development reads `.env`).
- The relay password: `<app> credentials fetch mailbox.ingress_password`, run by the tool with its
  output captured into memory (never kept in a step's output), sent only in the request's
  `Authorization: Basic` header over loopback; `web.force_tls` is the development default (off), so
  plain HTTP is taken in (L-relay-http).
- Each run makes its own databases, `vein_accept_<pid>_<clock>_pgblog` and `…_pgblogapi`
  (`DROP DATABASE IF EXISTS … WITH (FORCE)` then `CREATE DATABASE`), and drops them at the end,
  passed or failed (kept with `--keep`).
- New dependencies of the tool (not a package; no row of contracts 1): `sql`, `sql.pg`,
  `vein.cable`, `vein.cable.pg` (as `tools/vein-pg` has); capabilities `.Random`, `.Scheduler`
  added.

### Rulings

Ruling 6b-layers-read-the-url: on PostgreSQL the worker layers take no URL argument and read
`database_url()` themselves — why: a layer's arguments are evaluated where it is provided, in
`run`'s app-lifetime `provide`, and `vein.Secrets` is provided in that same list, so an argument
cannot call it; reading it in the layer keeps the URL `Redacted` with no second reader of the
settings — cost if wrong: the layers' signatures differ by engine, and an app made before 0.6.0
must add `database_url()` (upgrade step below) before `vein generate mailbox` or `vein generate
authentication` works in it on PostgreSQL. (A `Settings` field typed `std.Redacted<str>` would
also have worked, `config.Value` is implemented for it; the ruling names `vein.Secrets`.)

Ruling 6b-cable-pg-config: the cable pool's config is built with `pg.Config.from_url`, `pg` being
`sql.pg`'s own dependency, named without a direct dependency (Blood 0.0.25 resolves it in an app
that has `sql.pg`; `vein check` and `vein build` pass) — why: `sql.pg` has no way to give a pool a
size from a URL, and `max_size: 1` is the ruling — cost if wrong: a Blood that stops resolving a
dependency's dependency needs `pg` in the generated manifest (a change to design 5's list, the
owner's), or `open_url` with `connect_timeout=5` in the URL and the default size.

Ruling 6b-describe-reached: `serve --prepare` and `db` on PostgreSQL say the SQLSTATE's reason
in words (3D000, 28P01/28000, no answer) — why: Step 2's "a message a user can act on"; `sql.Error`
is `Internal` for a missing database — cost if wrong: a stale `last_server_error` from an earlier
call on the same pool could be named (each command opens a fresh pool).

Ruling 6b-broadcast-publisher: gate 8's broadcast is published by the tool through
`vein.cable.pg.PubSub` on the app's database, a second process, while the app's server holds the
signed stream open — why: a generated controller cannot publish (`Site.Web`'s needs have no
`vein.cable.PubSub`, and adding it breaks the app's own tests); a second process is what a worker
would be — cost if wrong: publishing from inside a request is not exercised (the same layer).

Ruling 6b-schedule-every-minute: the clean-ups are run by `jobs schedule` with their task's cron
edited to every minute, and `jobs work` — why: it runs the real task names of
`config/recurring.toml` through the scheduler, with no copy of the app's `Jobs` in the tool — cost
if wrong: up to a minute's wait per clean-up step.

Ruling 6b-blocked-passes: blocked steps are not failures; the exit status stays 0 and the count is
said — why: "reported `blocked`" (the brief) on a machine with no server, while the 33 that can
run still gate — cost if wrong: a reader of the exit status alone does not see that 46 did not run.

Ruling 6b-env-file: the apps get the run's database URL from `.env` (mode 0600), not an
environment entry — why: a process's environment can be listed by its user; the file is the app's
own setting — cost if wrong: none; production apps read it from the credentials or the variable.

### Steps on the servers, and their results

Gate 8 at 9163eac (the code; the last commit changes only the no-server run's final line and
these notes), each run alone, the tool from the worktree store:

- PostgreSQL 19.0 (Debian 19.0-2.pgdg13+1), `vein-w4-pg19` on 127.0.0.1:5449: 79 of 79 `ok`, exit
  0, both databases dropped, the temporary folder removed.
- PostgreSQL 15.20 (Debian 15.20-1.pgdg13+1), `vein-w4-pg15` on 127.0.0.1:5445: 79 of 79 `ok`,
  exit 0.
- No server: 33 `ok`, 46 `blocked`, exit 0.
- The logs of both server runs hold neither the server's password nor the relay's (`grep -F`: 0).

What the PostgreSQL steps proved, on both servers: `vein new --database postgresql`, scaffold, job,
mailer, authentication, mailbox and a `rich_text` scaffold generated into one app; `db migrate` (8
migrations: the storage and job migrations' multi-statement `up`), `db rollback` until `0
migrations rolled back` (each split `down`, routed item A2), `db migrate` again, `db seed` (a user
registered); `vein ci` and `vein build` after every generator (no `UseUninit`, 43aw-work-beside
holds); the server: `/up`, the cable stream without a token 404, `/posts`, the signed stream
opened and a broadcast published through `vein.cable.pg` arriving on it (routed item A13), a relay
message 204, a password-reset form 3xx, a post 3xx, a rich-text article 3xx; `jobs work` until
`pgblog.mailbox: settled op=settle state=delivered` (the `Jobs.Inbound` arm through
`Mailboxes.Live`, L-job-arm) and `job performed job=PasswordReset … outcome=ok` (the reset job
opening its own pool in the worker, routed item A1); `StorageSweep` and the session trim (below);
`serve --prepare` on a database that does not exist (exit 1, the message above) and on the one that
exists (`prepared migrations=0`, `/up`). The `--api` app: new, scaffold, authentication, migrate,
rollback to none, migrate, check, test, build, `/up`.

Task 7b's statements, run on both servers: two stored files nothing is attached to (`created_at`
two days ago and now), `storage_sweep` at every minute, `jobs schedule` and `jobs work` until
`pgblog.storage: swept op=sweep_unattached removed=1 … failed=0`; then the old file's row is gone
(count 0) and the young one's is kept (count 1). In the `--api` app a user with two sessions
(`created_at` 31 days ago and now), `session_trim` at every minute, until `pgblogapi.sessions:
trimmed op=trim count=1`; the old session is gone, the live one kept. The trim's `DELETE … LIMIT
$batch` with `batch` an `i64` bound parameter is accepted by PostgreSQL 19.0 and 15.20.

The server lines in full (pasted by Task 13a from Task 7b's report, its scratch SQLite apps; gate 8
waits for the words of the same lines on PostgreSQL and prints only those): the clean-up,

```
INFO  blog: working env=development
INFO  blog.storage: swept op=sweep_unattached removed=1 kept=0 failed=0 examined=1 rounds=1 more=false
INFO  blog.storage: swept op=sweep_disk_tmp removed=0 kept=0 failed=0 examined=0
INFO  vein.job.perform: job performed job=StorageSweep queue=default id=1 attempt=1 duration_ms=2 outcome=ok
INFO  vein.job.work: stopping signal=SIGTERM
```

and the session trim, `INFO blogapi.sessions: trimmed op=trim count=1 batches=1 more=false`. On
the servers (gate 8, Task 13a's runs on PostgreSQL 19.0 and 15.20) the steps passed on
`pgblog.storage: swept op=sweep_unattached removed=1 failed=0` and `pgblogapi.sessions: trimmed
op=trim count=1`.

`tools/vein-pg` at this branch's head (the packages are those of the trunk): 50 of 50 on
PostgreSQL 19.0 and on 15.20 (`--container` given).

### A finding for the lead (packages, not this task's): a database that stops answering stalls the server

Measured by hand on PostgreSQL 15.20 with a scratch full PostgreSQL app (this branch's generated
text, the cable pool of item 2), `docker pause vein-w4-pg15` to make the server stop answering
without refusing connections:

1. A signed stream open (the cable listening), then the pause: every `GET /up` timed out at 20 s
   for the whole 13 minutes of the pause; no `vein.cable` record was written; `/up` answered in
   0.5 ms the moment the server was unpaused.
2. The pause first, then a stream opened: `WARN vein.cable: cable backend failed op=listen
   store=pg` 5 s after it (the 5 s connect timeout of item 2 works), yet every `GET /up` still
   timed out at 15 s for the 7 minutes measured; at once after the unpause.
3. No stream open: the pause made no difference (`/up` under 1 ms throughout).

So while PostgreSQL does not answer (a network partition, a hung server, not a refused
connection), a server with a listened stream answers nothing, `/up` included, though the cable's
own connect is bounded. Something on the tick's path waits without a bound: in 1, the listening
connection already open; in 2, apparently the stream's reads through the app's request pool (whose
connect timeout is `sql.pg`'s 10 s, retried every tick). It is in `vein.cable.pg`/`vein.cable` or
upstream (`pg` has no read timeout), not in generated text; not fixed here. Task 6a's measurement
(a stalled poll once per back-off window) holds for a server that refuses connections; this case
was not measured before.

### Upgrade note (an app made before 0.6.0 on PostgreSQL)

The app keeps working as it is; these hand steps make its URL a secret, and are needed before
`vein generate mailbox` or `vein generate authentication --api` is run in it (their files call
`database_url()`):

1. In `main.blood`'s `Settings`, delete the `database` field (`@config.Config(key:
   "database.url")`) and the `queue_database` field (`@config.Config(key: "queue.database.url")`)
   with its two doc lines. `config/app.toml`, the credentials and `<APP>_DATABASE__URL` keep
   their `database.url`.
2. Replace the function `queue_database(settings)` with the four items of a new app's
   `main.blood`: `DEFAULT_DATABASE_URL`, `database_url()`, `queue_apart()`,
   `queue_database_url()` (and `describe_reached` for the new messages).
3. Write `sql.pg.Pool.open_url(database_url().expose())?` for each
   `sql.pg.Pool.open_url(settings.database)?`; `let queue_pool =
   sql.pg.Pool.open_url(queue_database_url().expose())?` for the two lines `let queue =
   queue_database(settings)` and `let queue_pool = sql.pg.Pool.open_url(queue)?`; and
   `!queue_apart()` for each `settings.queue_database.is_empty()`.
4. Add `vein.Secrets` to the `needs` of every function whose `needs` lists `std.sys.TlsRoots`
   (`prepare`, `database`, `seed_database`, `work_jobs`, `work_beside`, `schedule_jobs`,
   `relay_jobs`, `relay_once`, `relay_batch`, `failed_jobs`, `act_on_failed`).
5. With authentication: in `app/controllers/passwords.blood` make the layer `pub layer
   PasswordResetMail: PasswordResets needs { HostServices, std.Log, vein.mail.Delivery,
   vein.Secrets }` calling `send_with_database(email, database_url())`, make that function's
   parameter `database: std.Redacted<str>` and its open `sql.pg.Pool.open_url(database.expose())`;
   in `main.blood` write `PasswordResetMail,` for `PasswordResetMail(settings.database.clone()),`.
6. Optional, a full app's cable pool (rr-park-2): write `let cable_pool =
   sql.pg.Pool.open(cable_pool_config(database_url())?)?` for `let cable_pool =
   sql.pg.Pool.open_url(settings.database)?` and copy `CABLE_CONNECT_TIMEOUT_MS` and
   `cable_pool_config` from a new app.

Then `vein check`. Not run on a real 0.5.0 app here (Task 13's upgrade pass).
