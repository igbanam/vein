# Vein 0.4.0 — upgrading from 0.1.0–0.3.0

Other sections are added as wave 3 tasks merge.

## Jobs tables (WP-35)

Apps made by 0.1.0 to 0.3.0 have the old `vein_jobs` table. Add the columns and tables with a
migration (`vein generate migration`); new apps get them from `vein.job.schema_sql`. The text
below is what `schema_sql` creates (`pkg/vein/job/db.blood`).

SQLite:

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

PostgreSQL:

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

## Direct uploads (WP-31b)

New apps send files straight to storage. To enable it on a file field, give the input
`data-direct-upload-url` with the value `vein.storage.DIRECT_UPLOADS_PATH` (`/vein/files/direct_uploads`)
and import `vein/upload` (new apps pin it and import it in `assets/application.js`; an older app
adds `assets/vein/upload.js`, the `vein/upload` import-map pin and the import by hand, widens its
`Files` mount in `Site.Live` to `GET`, `HEAD`, `POST` and `PUT`, and gates the disk `PUT` in
`Site.Root.check_head` with `vein.storage.disk_upload_bytes`). The form then submits the blob's
signed id, and the server attaches it with `blob_from_signed`.

A generated app allows 60 upload targets per hour per client (429 with `Retry-After` past it;
`UPLOAD_TARGETS_PER_HOUR` in `app/site.blood`). Set `web.trusted_proxies` in production: without it
every client shares one counter, and the memory cache counts per process. Blobs from uploads never
finished or never attached stay until the clean-up of WP-43.

## Time columns (WP-37, W3-21)

`Time` reads integers only again. Rows whose `created_at` or `updated_at` are stored as TEXT (W2-34
let `Time` read a decimal text) are no longer readable: a read fails `Database(.Decode)`, and a
`create` on such a table writes the row and then fails on `RETURNING`. `<app> db check` reports
each such column (`check_times`). Convert them to integer nanoseconds before upgrading.

Each statement below is an example of the shape; adapt table and column names, and check what your
text holds (decimal digits only) before running it.

SQLite (a column's type cannot change in place; rebuild the table, or add a column):

```sql
ALTER TABLE articles ADD COLUMN created_at_ns INTEGER;
UPDATE articles SET created_at_ns = CAST(created_at AS INTEGER);
-- then rebuild the table with created_at INTEGER NOT NULL, copying created_at_ns into it
```

PostgreSQL:

```sql
ALTER TABLE articles ALTER COLUMN created_at TYPE BIGINT USING created_at::BIGINT;
```

## Adapter layer names (Task 20, owner decision F4)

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

`vein generate mailer` (new in 0.4.0) adds `vein.mail` and `vein.mail.smtp` to the app and
delivers production mail through `vein.mail.smtp.Delivery`: set `mail.smtp.host` (and
`mail.smtp.port`, `mail.smtp.username`) in `config/app.toml` and `mail.smtp.password` in the
credentials. Until `mail.smtp.host` is set, each production delivery is logged and fails, and the
job stays in `jobs failed`.
