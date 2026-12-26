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

## Known limits

Adapter layers in a foreign namespace are refused in fetched packages (Blood 0.0.23) → Task 20 (lead) renames them per spike S14; until then generated apps send no mail in production. (Remove this section if Task 20 lands before the release.)
