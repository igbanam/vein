# vein.job

Background jobs for Vein apps: queues with fenced claims, a worker, resumable steps, concurrency
limits, a failed set, recurring tasks and a transactional outbox. Contracts section 18 is the
seam; design 9.10 the behaviour. This file states the guarantees exactly.

## Delivery

- **At least once.** A job runs at least once and may run more than once: a worker whose lease
  runs out while its job is still running loses the job to another worker. Jobs must be
  idempotent.
- **One live claim.** A job runs under at most one valid claim at a time. Every write on a
  claim names its fencing token; a stale holder gets `LeaseLost` and changes nothing.
- **Ordering.** Ready jobs on one queue are claimed by priority, then id. Nothing else is
  ordered.
- **Transactions.** A job enqueued inside a transaction on the queue's own database is visible
  if and only if that transaction commits, when the `Queue` layer is provided inside the
  transaction (`provide { sql.InTx(t.id()), vein.job.Queue.Db }`): a layer uses the database of
  the place it is provided.

A stopping worker (`SIGTERM`, `SIGINT`) finishes the job in hand; there is no step-boundary stop
in version 1, and `WorkerConfig.shutdown` is reserved. A killed worker's lease lapses and its job
resumes from its saved cursor.

## Concurrency limits

`Options.concurrency = .Some(Concurrency { key, limit })` lets at most `limit` jobs sharing `key`
hold a live claim (claimed, lease not run out) at once; the others wait. A limit of 0 is stored
as 1. On SQLite the claim is one statement under the database's write lock. On PostgreSQL the
claim runs in a transaction that first takes `pg_advisory_xact_lock` on a 64-bit hash of every
open key (recorded SQL; untested on a real server, which is WP-3A's). Known limits (ruling
D45): a key whose first job appears between the lock statement and the claim statement is not
serialised, so two claims can both take a limit-1 key; and every distinct open key is locked
on every claim, so many open keys mean many locks per claim. WP-3A restructures the claim.

## The failed set

A job that exhausts its attempts, or is discarded, stays in `vein_jobs` with state `failed` and
its reason, and frees its de-duplication key. `Queue.failed` lists at most 100 per call in id
order; `revive` makes one ready now with its attempts at 0 and keeps its saved cursor; `remove` deletes one (never a ready
or running job); `trim_failed` deletes those that failed longer ago than a retention. The
scheduler trims failed jobs older than `ScheduleConfig.failed_retention` (30 days) on its first
pass and hourly (design 10.3). `Queue.Memory` has no clock: its `failed_at` is the Unix epoch
and its `trim_failed` removes every failed job for a retention of zero or less, none otherwise.

## Resumable steps

`Steps.run(name, body)` skips a step the job already finished and starts the step in progress at
the position `Cursor.advance` last saved. The cursor is JSON in the job's row
(`{"step", "position", "done"}`, at most 64 KiB). `advance` saves and extends the lease by the
worker's lease; on a stale claim it fails `LeaseLost` and saves nothing. A step that fails is
not marked done and runs again.

## Recurring tasks

`schedule(tasks)` (the app's `jobs schedule`) pushes each task's job when its cron time comes,
in UTC. A fire time is recorded in `vein_recurring_runs (task, fire_at)` before the push, so any
number of schedulers on one database push it **at most once**, with one exception: a push
that fails after it committed (an unknown outcome) is treated as failed and pushed again, so
that fire time can run twice. The run row is committed first. A push (or run row) that fails is logged at `Warn` on `vein.job` (task and fire
time, never the payload), the row is removed again, and the loop goes on: the same scheduler
retries that fire time on its next poll while it is still the latest due one (a later due time
replaces it). A failed pass never ends `schedule`; only `SIGTERM` or `SIGINT` does. A scheduler
that stops between the row and the push loses that one fire time. Fire times at or before a scheduler started, and fire times missed while no
scheduler ran, are not back-filled: a scheduler pushes the latest due fire time once. Run rows
older than `ScheduleConfig.runs_retention` (7 days) are trimmed.

`recurring_from_toml` reads `config/recurring.toml`: `[[task]]` tables with `name`, `cron`, `job`,
`args` (an inline table), `queue` and `priority`; at most 1,000 tasks and 64 KiB. The payload is
the job as the app's `std.Json` job enum encodes it, `{"<job>": <args>}`.

## The outbox

When the queue lives in another database than the app's records, provide `Queue.Outbox` inside
the app's transaction: `push` writes the job to `vein_job_outbox` in the app's database, so it
is kept if and only if the transaction commits. The relay (`jobs relay`) reads rows with
`outbox_take`, pushes each into the queue's database, then deletes them with `outbox_done`. The
relay keeps the job's own de-duplication key when it has one, else uses
`Options.key = "vein.outbox:<id>"`. Run one relay per outbox: two take the same rows.

Delivery through the outbox is **at least once**. A relay that stops between the push and
`outbox_done` pushes those jobs again when it restarts: the key drops the copy while the first
is still queued or running, but once the first has finished the job runs one more time.

## Schema

`schema_sql(dialect)` creates `vein_jobs` (with `concurrency_key` and `concurrency_limit`),
`vein_recurring_runs` and `vein_job_outbox` for SQLite and PostgreSQL. Apps made by Vein 0.1.0 to
0.3.0 run the statements for the two columns and two tables once, by hand, against their
existing databases before starting the new worker (the 0.4.0 release notes give them); it is
not a migration the app ships.
