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
