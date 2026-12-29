# Vein 0.4.0 — what's new, and upgrading from 0.1.0–0.3.0

## What's new

Version 0.4.0 is the rest of the default stack (wave 3). New apps get all of it; older apps take
the steps below by hand.

- **Live updates.** Turbo (frames, streams, drive) and Stimulus are vendored and served by every full
  app. `vein.turbo` writes frames and stream tags and broadcasts a change to every page that
  listens; pages receive it over server-sent events from the app's own process (`vein.cable`,
  signed stream names, a database-backed message table, catch-up after a reconnect where every
  event carries its own id).
- **Files.** `vein.storage` stores uploads on disk (or in S3 through `vein.storage.s3.Blobs`), serves
  them by signed path with the right headers, makes image variants, and previews video and PDF
  through `ffmpeg` and `pdftoppm` when they are installed. Direct uploads (`vein_upload.js`) send
  files of up to 100 MiB straight to storage with progress events.
- **Jobs.** Recurring jobs from `config/recurring.toml` (two schedulers never fire the same job
  twice), resumable steps, concurrency limits, a transactional outbox, and `jobs schedule`,
  `relay`, `failed`, `retry` and `discard`.
- **Cache.** Database and Redis stores (`vein.cache.db.Store`, `vein.cache.redis.Store`) behind the
  same guarantees as the memory store.
- **Record.** Enums, sealed (encrypted) columns, signed ids, `insert_all` and `upsert_all`,
  `has_many_through` and `has_many_as`, a deprecated-accessor warning in `vein check`, and
  `check_times` in `db check`.
- **Authentication.** `vein generate authentication` writes sessions, sign-in, password reset (a
  job, no secret in a queue row), rate limits and API tokens for `--api` apps; `db seed` can
  register the first user.
- **Channels.** WebSocket channels (`vein generate channel`, `vein_cable.js`) with deny-by-default
  subscriptions, identity tokens, origin checks, and a confirmed stream on every message (a channel
  routes by the stream the server confirmed, never by client data).
- **Deploy.** `vein generate` writes a Dockerfile, `.dockerignore`, Kamal config and README;
  `serve --prepare` migrates before serving; `/up` answers Kamal's probe; the cable's own routes
  follow `web.hosts` and `force_tls`; `serve --workers` logs a crashed worker.
- **Dev loop.** `vein dev` watches and rebuilds with a running server kept alive, `vein ci` runs
  the steps of `config/ci.toml` (a generated app's are `vein check` and `vein test`), `vein
  credentials edit` opens your editor on the decrypted file, and `vein new` can run offline when
  the packages are cached.

- **Stopping.** A server, the worker parent, `jobs work`, `jobs schedule` and `jobs relay` each log
  `stopping` with the signal (`signal=SIGINT` or `SIGTERM`) when Ctrl-C or `SIGTERM` stops them: the
  server says `stopping: finishing open requests for up to 5 s` (1 s in a new app's development),
  the worker parent `stopping the
  workers`. When `serve` returns cleanly it logs `stopped` with `drain_ms`, how long the stop took (a
  run that fails passes its error on without it).

- **The drain is a setting.** `web.drain_ms` is how long a stopping server finishes the requests in
  flight, in milliseconds (default 5000; 0 is no wait; at most ten minutes). A new app sets
  `web.drain_ms = 1000` in `[development]` of `config/app.toml`, so a stop with a browser open takes
  about a second (the server says `stopping: finishing open requests for up to 1 s`). Production
  keeps 5 s; an app that changes it there changes `drain_timeout` in `config/deploy.yml` to match.
  An older app adds the setting by hand (upgrade step 8).

## Upgrading an app made by 0.1.0–0.3.0

Do the steps in order; after step 1 the old app compiles and passes its tests, and each later step
adds one feature. Compare any file with a freshly generated app: run `vein new NAME` (same
`--database` and `--api` choice) in an empty folder, with its own `BLOOD_DB` if you like, and
delete it afterwards.

### 1. Repin and rebuild

In `package.blood` set every `vein*` dependency to `v0.4.0` (or the commit you take), run `blood pkg
lock`, and rebuild the `vein` tool from the README recipe. The old app then compiles and its tests
pass. (Adapter layers were renamed; see step 7.)

### 2. Jobs tables (WP-35)

Apps made by 0.1.0 to 0.3.0 have the old `vein_jobs` table in every database that already ran
migration 1. Migration 1 calls `vein.job.schema_sql`, so any database created after the upgrade (a
new deployment, a CI or test database) already gets the new columns and tables from it. So do
**not** add the statements below as a migration: it would fail on those fresh databases. Run them
**once, by hand**, against each database that existed before the upgrade (each production and
staging database), **before you start the 0.4.0 worker**: a worker that finds no `vein_recurring_runs`
or `vein_job_outbox` loops on `database error Error.NotFound`. Vein ships no compatibility code
for this (owner decision Q6). The text below is what `schema_sql` creates
(`pkg/vein/job/db.blood`).

SQLite (run on Blood 0.0.23's `sql.sqlite` against the v0.3.0 `vein_jobs` shape with a row in it,
and accepted):

```sql
ALTER TABLE vein_jobs ADD COLUMN concurrency_key TEXT;
ALTER TABLE vein_jobs ADD COLUMN concurrency_limit INTEGER;
CREATE INDEX vein_jobs_concurrency ON vein_jobs (concurrency_key, state) WHERE concurrency_key IS NOT NULL;
CREATE TABLE vein_recurring_runs (
    task TEXT NOT NULL,
    fire_at INTEGER NOT NULL,
    PRIMARY KEY (task, fire_at)
);
CREATE INDEX vein_recurring_runs_fire_at ON vein_recurring_runs (fire_at);
CREATE TABLE vein_job_outbox (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    payload TEXT NOT NULL,
    options TEXT NOT NULL,
    created_at INTEGER NOT NULL
);
```

PostgreSQL (run on PostgreSQL 15 and 19 against the v0.3.0 `vein_jobs` shape with a row in it, and accepted; WP-3A, wave 4):

```sql
ALTER TABLE vein_jobs ADD COLUMN concurrency_key TEXT;
ALTER TABLE vein_jobs ADD COLUMN concurrency_limit INTEGER;
CREATE INDEX vein_jobs_concurrency ON vein_jobs (concurrency_key, state) WHERE concurrency_key IS NOT NULL;
CREATE TABLE vein_recurring_runs (
    task TEXT NOT NULL,
    fire_at BIGINT NOT NULL,
    PRIMARY KEY (task, fire_at)
);
CREATE INDEX vein_recurring_runs_fire_at ON vein_recurring_runs (fire_at);
CREATE TABLE vein_job_outbox (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    payload TEXT NOT NULL,
    options TEXT NOT NULL,
    created_at BIGINT NOT NULL
);
```

Existing jobs have no concurrency key and run unchanged (a keyed row with a NULL limit counts as
limit 1).

**Migration 1's `down`.** Migration 1 (`create_vein_jobs`, `db/migrations.blood`) creates all three
tables from `vein.job.schema_sql`, but its `down` of 0.1.0–0.3.0 drops only `vein_jobs`, so `db
reset` (roll back, migrate again) fails with a unique violation. Give it one statement per table:

```blood
Migration.new(1, "create_vein_jobs")
    .execute(vein.job.schema_sql(dialect), "DROP TABLE vein_jobs")
    .execute("", "DROP TABLE vein_job_outbox")
    .execute("", "DROP TABLE vein_recurring_runs")
```

A freshly generated app's `app/app_tests.blood` has a test that rolls every migration back and
migrates again; copy it.

### 3. Wire the new job commands

The job commands of 0.4.0 live in the app's `main.blood` and `app/jobs.blood`, which an old app
does not have in this shape. Copy these from a freshly generated app's `main.blood`:

- the `jobs` arms of the command `match`: `.Jobs(.Work(args))`, `.Jobs(.Schedule)` (with
  `recurring_tasks()` and `schedule_jobs`), `.Jobs(.Relay)` (`relay_jobs`, `relay_once`,
  `relay_batch`), `.Jobs(.Failed)`, `.Jobs(.Retry(job))`, `.Jobs(.Discard(job))` and the functions
  they call (the relay's `stopping` record comes with the fresh `relay_jobs` and its `stop_signal`
  helper); `config/recurring.toml` (a sample, `nightly_ping`, is generated);
- in `app/jobs.blood`: `run_job` is now
  `pub fn run_job(move job: Jobs, mut steps: vein.job.Steps) needs { vein.job.Queue, AppServices } fails { vein.job.Error }`,
  and the `Jobs` enum is `@derive(std.Json)` only, without `Copy` (a job may hold text);
- to enqueue with the outbox (a queue database of its own, `queue.database`), write
  `enqueue_outboxed_in` and run `jobs relay` (one relay per outbox).

`vein generate job` in an older app writes code against the 0.4.0 `run_job` signature; do this step
first or it will not compile. It refuses with the real cause (a reserved word, a type the app
declares, `Mail`, `Ping`) when the name is not usable.

### 4. Generators in an older app

`vein generate` edits by anchors: comment lines it finds in your files. An app made before 0.4.0
has only some of them.

- Work as they are: `controller`, `migration`, and `model` and `scaffold` — their one edit at
  `// vein:models` (the model's `check_times` line in `db check`) is optional now and is skipped
  with a note naming the line to add by hand. The `// vein:jobs` and `// vein:job-arms` anchors in
  `app/jobs.blood` are already in apps made by 0.1.0 to 0.3.0; `vein generate job` still needs the
  new `run_job` signature of step 3 to compile.
- Need an anchor, each on its own line, indented as the list around it:
  - `// vein:services` in `main.blood`'s `AppServices` bundle (the services a generator adds:
    `vein.mail.Delivery`, `PasswordResets`);
  - `// vein:models` in the `.Check` arm of `run_database` (`vein.record.check_times<T>()?`, see
    step 6);
  - `// vein:previews` in `app/mailers/previews.blood`, after the previews list (a mailer adds its
    previews there);
  - `// vein:channels` and `// vein:channel-arms` in `app/channels.blood` (the channel names, and
    the `match` arms that route a message to a channel).
- Live updates, files, channels and authentication also change `main.blood` and `app/site.blood`
  (the `Site.Web`, `Site.Root` and `Site.Tick` layers, the `Files` mount, the cable, the
  `Previewer` and `Blobs` providers): take both files from a freshly generated app and move your
  own routes and layers into them, rather than patching the old ones.
- A full app's `Site.Web` needs `vein.storage.Blobs, vein.storage.Previewer`, and every `provide`
  list in your tests that names `Site.Web` provides `vein.storage.Previewer.None` after
  `vein.storage.Blobs.Memory`. `Site.Root` takes the site's `vein.web.Config` (`Site.Root(web)`)
  and calls `vein.web.guard(req, config)` first, so the cable's routes obey `web.hosts` and
  `force_tls`.
- `Form.file_field(f, "cover", [("data-direct-upload-url", vein.storage.DIRECT_UPLOADS_PATH)])`
  takes attributes (the default is none, so existing calls compile).

### 5. Deploy files

A `Dockerfile` generated by 0.1.0 to 0.3.0 cannot build: it uses `debian:bookworm-slim` (Debian 12),
whose Clang 14 is too old (`blood build` stops with "found Clang 14, but Blood requires Clang
16+"). In an empty folder run `vein new NAME` with the same name, `--database` and `--api` choice
as your app and the same Vein pin (`--vein-tag TAG` or `--vein-rev SHA`), then copy `Dockerfile`,
`.dockerignore`, `config/deploy.yml`, `.kamal/secrets` and `README.md` into your app and set the
hosts, registry and `proxy.host` in `config/deploy.yml` again. (`vein new NAME --force` inside your
app would also replace every other generated file that differs from the template, including ones
you edited.) Then:

- **`serve --prepare` needs your `main.blood`.** The new Dockerfile starts `serve --prepare`,
  which an old `main.blood` ignores, so the container would start without migrating. Either add
  the `prepare` function and its call at the top of `serve` (`if args.prepare { let prepared =
  prepare(settings); if prepared != 0 { return prepared } }`) from a freshly generated
  `main.blood` (step 4 recommends the whole file), or keep running `db migrate` yourself before
  each start.
- **`builder: { context: . }`** in `config/deploy.yml` is generated now: without it `kamal setup`
  builds from a Git clone, which lacks the git-ignored `gen/` and `public/assets/`. If you hand
  edit, add it. Run `vein build` before every deploy.
- Debian 13: if you edit by hand, both `FROM debian:bookworm-slim` lines become
  `FROM debian:trixie-slim`, and the build stage's `apt-get install` adds `lld` beside `clang`.
- The new Dockerfile runs as the non-root user `app` (it owns only `db/`, `storage/` and `tmp/`),
  copies `config/credentials.enc` as `root:app` mode 0640 (`vein` writes the file 0600, which `app`
  cannot read: the container would exit with "config/credentials.enc could not be read: Permission
  denied"), and copies `config/recurring.toml`. `config/deploy.yml` no longer overrides the
  command, mounts a `<app>_storage` volume for uploaded files, sets `drain_timeout: 5`, reads the
  master key from `.kamal/secrets` (references only) and has a commented `schedule` role for
  `jobs schedule`. The README adds the `SITE_URL` and `MAIL_FROM` step.
- A generated `.dockerignore` keeps `config/master.key`, `.env` files, `.kamal/`, local databases,
  uploads and Blood's store out of the build context. Kamal's health probe `/up` is answered over
  plain HTTP for the container's address (exact path only).
- `config/ci.toml`: `vein ci` reads `run = ["vein", "check"]` arrays. An app generated before
  0.4.0 has `run = "vein check"` strings, which `vein ci` refuses; change them to arrays.
- A PostgreSQL app that uses the cable with `vein.cable.PubSub.Db` can skip events when
  they arrive out of order; switch to `vein.cable.pg.PubSub(vein.cable.pg.Config {}, cable_pool)`
  over a pool of its own, as a freshly generated PostgreSQL app does.
- `db seed` of an older app keeps its old `seed()` (no key ring) until you change it: the new
  shape is `seed() needs { sql.Db, std.sys.Clock, vein.crypto.Keys } fails { vein.record.Error }`,
  with `db seed` and `db reset` providing the key ring; that is what lets `User.register` run
  from `db/seeds.blood`.

### 6. Time columns (WP-37, W3-21)

`Time` reads integers only again. Rows whose `created_at` or `updated_at` are stored as TEXT (W2-34
let `Time` read a decimal text) are no longer readable: a read fails `Database(.Decode)`, and a
`create` on such a table writes the row and then fails on `RETURNING`.

Apps from 0.1.0–0.3.0 have no `check_times` in `db check`. Add one line per model to the `.Check`
arm of `run_database` in `main.blood`, before the `("the schema is up to date", true)` line,
after the `// vein:models` anchor you add there:

```blood
vein.record.check_times<Post>()?
// vein:models
```

or give one SQL check per dialect instead (SQLite: `SELECT count(*) FROM articles WHERE
typeof(created_at) != 'integer'`; PostgreSQL: look at `information_schema.columns.data_type`).
`check_times` covers `created_at` and `updated_at` **only**. Any other `Time` field stored in a
TEXT column is not reported by it and fails on read; check those columns yourself.

Convert each reported column to integer nanoseconds before you take the upgrade. Adapt names, and
check first that the text holds decimal digits only. SQLite cannot change a column's type in
place; add a column, copy, drop and rename. Checked on Blood 0.0.23's `sql.sqlite` (the engine
Vein's SQLite apps run on): a scratch test created a table with a decimal-text `created_at`, ran
these four statements in this order with `sql.exec`, and read back `typeof(created_at) =
'integer'` and the same value; the `typeof` check above and the jobs statements of step 2 (on
the v0.3.0 `vein_jobs` shape, with a row in it) were run the same way, and none was refused. Run
them against a copy of your database first:

```sql
ALTER TABLE articles ADD COLUMN created_at_ns INTEGER;
UPDATE articles SET created_at_ns = CAST(created_at AS INTEGER);
ALTER TABLE articles DROP COLUMN created_at;
ALTER TABLE articles RENAME COLUMN created_at_ns TO created_at;
```

(A `NOT NULL` constraint is lost this way; rebuild the table if you need it back.) PostgreSQL
(this statement and the PostgreSQL jobs statements of step 2 are recorded, not run: no
PostgreSQL server was available, WP-3A):

```sql
ALTER TABLE articles ALTER COLUMN created_at TYPE BIGINT USING created_at::BIGINT;
```

### 7. Adapter layer names (Task 20, owner decision F4)

Blood 0.0.23 refuses a declaration outside a fetched package's own name, so no app could use
Vein's adapter layers. Each is now named after the service it provides, in its adapter's own
namespace:

| 0.1.0–0.3.0 | 0.4.0 |
|---|---|
| `vein.mail.Delivery.Smtp(config)` | `vein.mail.smtp.Delivery(config)` |
| `vein.storage.Blobs.S3(config)` | `vein.storage.s3.Blobs(config)` |
| `vein.cache.Store.Db` | `vein.cache.db.Store` |
| `vein.cache.Store.Redis(config)` | `vein.cache.redis.Store(config)` |
| `vein.cable.PubSub.Pg(config, pool)` | `vein.cable.pg.PubSub(config, pool)` |
| `vein.cable.PubSub.Redis(config)` | `vein.cable.redis.PubSub(config)` |

An app made by 0.1.0 to 0.3.0 that named `vein.mail.Delivery.Smtp` writes
`vein.mail.smtp.Delivery`; arguments and behaviour are unchanged. Only `Delivery.Smtp` existed in
those versions (and, fetched, did not build); the other five are new in 0.4.0.

`vein generate mailer` adds `vein.mail` and `vein.mail.smtp` to the app and delivers production
mail through `vein.mail.smtp.Delivery`: set `mail.smtp.host` (and `mail.smtp.port`,
`mail.smtp.username`) in `config/app.toml` and `mail.smtp.password` in the credentials. Until
`mail.smtp.host` is set, each production delivery is logged and fails, and the job stays in `jobs
failed`.

### 8. The drain setting (optional, WP-DRAIN)

A fresh app reads how long a stopping server finishes the requests in flight from the setting
`web.drain_ms`, and its development section sets it to one second. To get the setting, in
`main.blood` add to `Settings`

```
@config.Config(key: "web.drain_ms")
pub drain_ms: u64 = 5000
```

and to the `vein.web.Config { … }` of `web_config` the line

```
drain: std.time.nanos(std.num.min(settings.drain_ms, 600_000) * 1_000_000),
```

(a fresh app writes the same thing as `drain: drain_time(settings.drain_ms),` with a small
`drain_time` function and a `MOST_DRAIN_MS` constant). Then in `config/app.toml`, under
`[development]`, add `web.drain_ms = 1000`. Without these an app keeps the 5 s drain everywhere. An
app that sets `web.drain_ms` in `[production]` also changes `drain_timeout` in `config/deploy.yml`
to match.

## Features that need a fresh app's files

- **Direct uploads (WP-31b).** New apps send files straight to storage. It needs the `Files`
  mount of a fresh app's `app/site.blood` (it forwards `GET`, `HEAD`, `POST` and `PUT`, opens the
  visit with `Visit.open_within(req, config, body_limit(req, config))` so a `PUT
  /vein/files/disk/{token}` may carry 100 MiB while every other request keeps the 8 MiB limit, and
  gates the disk `PUT` in `Site.Root.check_head` with `vein.storage.disk_upload_bytes`) and the
  `vein/upload` script (`assets/vein/upload.js`, the import-map pin and the import in
  `assets/application.js`). Then give a file input `data-direct-upload-url` with the value
  `vein.storage.DIRECT_UPLOADS_PATH` (`/vein/files/direct_uploads`); the form submits the blob's
  signed id and the server attaches it with `blob_from_signed`. A generated app allows 60 upload
  targets per hour per client (429 with `Retry-After` past it; `UPLOAD_TARGETS_PER_HOUR` in
  `app/site.blood`), and `Site.Root` takes at most 4 upload bodies at once per process (a fifth is
  503 with `Retry-After: 1`). Set `web.trusted_proxies` in production: without it every client
  shares one counter, and the memory cache counts per process.
- **Channels (WP-34b).** `vein generate channel NAME` (full apps; refused in `--api` apps) writes
  `app/channels/<name>.blood`, its test and a page module `assets/channels/<name>.js`, and registers
  the channel in `app/channels.blood`. It needs the WebSocket endpoint (`/vein/cable/socket`, wire
  protocol `vein-cable-v1`) and `vein_cable.js`, which come with a fresh app's `main.blood` and
  `app/site.blood`; the generator prints the import-map pin and import line for the page module,
  which you add by hand. Pages with a signed identity token connect; a page open for more than 12
  hours must reload, because the token expires then. `vein_cable.js` reads the identity token from
  `<meta name="vein-cable-token">` and, on every `subscribe` and `turbo:load`, reopens the socket at
  once when the page's token differs (another user, or none after sign-out). Channels are deny by
  default: a generated channel rejects a subscription without an identity (`"sign in first"`), and
  a message does nothing until you write what it does; a message reaches `received` with the
  stream its subscription was confirmed with, and a channel routes by that, never by client data. A
  socket upgrade from another origin is refused (403); one identity may hold 8 sockets and
  anonymous pages a quarter of `max_sockets` (past them: close 1013). A reverse proxy other than
  kamal-proxy must forward the original `Host` header and WebSocket upgrades, or every upgrade is
  refused. Limits per client address belong in the proxy: the app sees no client address.
- **Authentication.** Needs the `main.blood` and `app/site.blood` of a fresh app. The first user:
  `db seed` provides the key ring, so `User.register` works in `db/seeds.blood`.

## Known limits in 0.4.0

- Stopping can take the whole drain. With a browser open, a stop waits the whole drain: upstream
  counts a browser's spare sockets as open requests. That is 1 s in development in a new app
  (`web.drain_ms = 1000`) and 5 s elsewhere, or in an app that has not added the setting. In
  development a request that takes more than a second is cut when the server stops. A second
  Ctrl-C does not shorten the drain (upstream reads no signal while draining; `plans/upstream.md`).
  `jobs work` says `stopping` only when the job in hand ends (it reads signals between jobs).
  `vein dev` exits at once on Ctrl-C while its server drains in the background (up to the drain
  time), still holding the port, and its `stopping` and `stopped` records are not shown.
- Upload bodies are held in memory before the handler runs (0.0.23 has no body spooling); the bound
  is the per-process cap of 4 concurrent disk-upload bodies in `Site.Root`, up to 100 MiB each.
- `web.trusted_proxies` is not matched against the peer (upstream gives the app no address): with
  any entry the app trusts `X-Forwarded-For` and `X-Forwarded-Proto` from every peer. Publish no
  port of the container (Kamal publishes none for a proxied role); CIDR matching is planned.
- Unattached blobs and stale `.tmp` files are not cleaned (WP-43); an upload target can be
  requested 60 times an hour per client, each up to 100 MiB (6 GB an hour per client) until then.
- Replies the process root answers itself (`Site.Root`: the cable's stream and socket replies, and
  the disk-upload route's refusals before the body: 404, 422, 503) write no access log; only a
  guard refusal is logged (through `finish_early`, masked). Requests for an upload target go
  through `Site.Web` and are logged.
- One holder of a valid upload token can occupy all 4 upload slots with slow or aborted uploads for
  up to two minutes at a time (a target stays valid for an hour); require sign-in for upload
  targets, as the example app does.
- The cable: past 64 listened topics the SSE pump reads each topic only every few ticks, so live
  latency grows; SSE topics and socket streams share one `PubSub` namespace; a close frame after a
  partial write can arrive as 1006; `vein.cable.pg` publishing inside your own transaction holds
  its per-topic lock until you commit; a retried 100th publish can store a message twice.
- A generated PostgreSQL app opens the cable's pool with default size and timeouts; while
  PostgreSQL is down, one listen attempt per back-off window (5 s doubling to 60 s) can wait inside
  the server tick for the connect timeout (WP-3A sets a pool of one with a short timeout).
- `db seed` and `db reset` now open the key ring, so they need `config/master.key` (or
  `VEIN_MASTER_KEY`) and the credentials file, also in CI.
- The PostgreSQL job claim can exceed a concurrency limit in a narrow race (a key appearing between
  the lock statement and the claim) and locks every open key (WP-3A, lead ruling D45).
- A recurring job is pushed at most once per fire time, except after a push with an unknown outcome
  (it failed after committing), which is retried and may run twice.
- Signed stream names and 12-hour cable tokens cannot be revoked short of rotating the key; a
  sign-out elsewhere does not close an open socket. Redis cable counters never expire: run Redis
  with `maxmemory-policy noeviction`.
- A recorded `Integrity` or `TooLarge` failed still is cleared only by `purge`; a `Timeout` is
  retried after an hour. Tool children (`ffmpeg`, `pdftoppm`) have no memory limit of their own.
- Previews, analysis and S3 retries block the single-threaded server for every other request of
  the worker: make previews in a job and answer only recorded previews from a request.
- Rate limits count per worker process.
- PostgreSQL behaviour (the claim, `vein.cable.pg`, locks) is recorded SQL, not yet run against a
  server (WP-3A).
- `vein.storage.s3` has been run against one real S3 server, not against AWS S3 itself: MinIO
  built from source (commit `7aac2a2c5b7c`, 2026-02-12; its images are no longer public), on
  loopback, path style over HTTP. Stores, reads, ranged reads, `exists`, `remove`, the error
  mapping (missing key, missing bucket, wrong credentials), presigned downloads (signed type and
  disposition, refused when changed or expired), presigned direct uploads (length, type and
  checksum pinned) and the retry on refused connections behaved as documented; no defect was
  found. Not yet checked: virtual-hosted addressing with TLS, a region other than `us-east-1`,
  policies other than the root user's, bucket CORS with a real browser's direct upload, and the
  retry on 5xx replies and timeouts. The run is repeatable by hand (`plans/wp/WP-33.md`).
