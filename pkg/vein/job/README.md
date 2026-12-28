# vein.job

## Purpose

Background jobs for Vein apps: queues with fenced claims, a worker, resumable steps, concurrency
limits, a failed set, recurring tasks and a transactional outbox, on the app's SQLite or
PostgreSQL database. Contracts section 18 is the seam; design 9.10 the behaviour. This file states
the guarantees exactly.

## Seams

- The service `Queue` (`push`, `claim`, `complete`, `retry`, `discard`, `extend`, `checkpoint`,
  `failed`, `revive`, `remove`, `trim_failed`) with the layers `Queue.Db` (needs `sql.Db`),
  `Queue.Outbox` (push only, into the app's own database), `Queue.Memory` with
  `Queue.MemoryControl`, and `Queue.Null`.
- `enqueue(job, options)`; `Options { queue, priority, run_at, key, max_attempts = 5,
  concurrency }`, `Concurrency { key, limit = 1 }`; `Envelope`, `Claim`, `Claimed`, `Failed`, `Id`
  (`Id.parse`, `Id.to_i64`).
- `work(config, run)` and `perform_next(queues, lease, run)`; `WorkerConfig { queues, lease = 300
  s, poll = 1 s, shutdown = 25 s }`.
- `Steps.run(name, body)`, `Cursor.position`, `Cursor.advance(position)`.
- `schedule(tasks, config)`, `recurring_from_toml(text)`, `Recurring`, `ScheduleConfig { poll,
  failed_retention = 30 days, runs_retention = 7 days }`.
- `outbox_take(limit)`, `outbox_done(ids)`, `Outboxed`; `schema_sql(dialect)` (`vein_jobs`,
  `vein_recurring_runs`, `vein_job_outbox`).
- `Error`: `Database(sql.Error)`, `Encoding`, `LeaseLost`, `Timeout`, `Failed { message }`.

## Guarantees

### Delivery

- **At least once.** A job runs at least once and may run more than once: a worker whose lease
  runs out while its job is still running loses the job to another worker. Jobs must be
  idempotent.
- **One live claim.** A job runs under at most one valid claim at a time. Every write on a claim
  names its fencing token; a holder whose job another worker has claimed gets `LeaseLost` and
  changes nothing.
- **Ordering.** Ready jobs on one queue are claimed by priority, then id. Nothing else is ordered.
- **Transactions.** A job enqueued inside a transaction on the queue's own database is visible if
  and only if that transaction commits, when the `Queue` layer is provided inside the transaction
  (`provide { sql.InTx(t.id()), vein.job.Queue.Db }`): a layer uses the database of the place it
  is provided.

A stopping worker (`SIGTERM`, `SIGINT`) finishes the job in hand; there is no step-boundary stop
in version 1, and `WorkerConfig.shutdown` is reserved. A killed worker's lease lapses and its job
resumes from its saved cursor.

### Concurrency limits

`Options.concurrency = .Some(Concurrency { key, limit })` holds jobs back instead of dropping
them. A limit of 0 is stored as 1. On SQLite the claim is one statement under the database's
write lock.

On PostgreSQL a claim is one READ COMMITTED transaction that never waits on another claim and
holds at most one advisory lock. A job with a concurrency key is taken only while that key's live
claims (claimed, lease not run out by the database's clock) are below the job's limit, counted
under the key's lock, however jobs and keys appear meanwhile. Every later write on a claim is
fenced by its token. `extend` refuses a lease that has run out (`LeaseLost`); an `extend`
evaluated just before the lease runs out and committed after another claim's count can still
leave both live.

Not promised: that at most `limit` jobs of a key are executing (a worker that outlives its lease
runs beside its successor); that a claimable job is claimed on the first poll, or that an empty
claim means an empty queue (workers contending for one key at a limit above 1 take it one claim
at a time; a keyed job whose key's lock another worker holds is skipped for that poll); anything
for a `claim` called inside a caller's transaction (call it outside one); anything for limits
that differ between jobs of one key.

Measured on PostgreSQL 19.0 and 15.20 by `tools/vein-pg`: two workers, one key, limit 1, 200
jobs, never two live at once (`job.claim_two_workers`); the checks `job.claim_one_lock`,
`job.claim_held_key`, `job.claim_full_key`, `job.claim_limit_two` and `job.extend_lapsed` also
pass. Every PostgreSQL time a job statement sets or compares is `clock_timestamp()`. The claim
before wave 4 (ruling D45) could let two claims take a limit-1 key when the key's first job
appeared between its lock statement and its claim, and locked every open key on every claim; that
was shown on both servers by replaying its two statements in two sessions, and the restructured
claim removes both by construction.

### Resumable steps

`Steps.run(name, body)` skips a step the job already finished and starts the step in progress at
the position `Cursor.advance` last saved. The cursor is JSON in the job's row (`{"step",
"position", "done"}`, at most 64 KiB). `advance` saves, then extends the lease by the worker's
lease. On a claim another worker has taken over it fails `LeaseLost` and saves nothing. On a lease
that ran out with no successor it saves the position first (the save is fenced by the token
only), then `extend` refuses (`LeaseLost`): the job's `run` fails, the worker retries the job
after its back-off, and it resumes from the saved position with one more attempt counted. A step
whose work between two `advance` calls outlasts the lease fails at each `advance` that way, keeps
its progress, burns an attempt each time and can reach `max_attempts`. A step that fails is not
marked done and runs again.

### The failed set

A job that exhausts its attempts, or is discarded, stays in `vein_jobs` with state `failed` and
its reason, and frees its de-duplication key. `Queue.failed` lists at most 100 per call in id
order; `revive` makes one ready now with its attempts at 0 and keeps its saved cursor; `remove`
deletes one (never a ready or running job); `trim_failed` deletes those that failed longer ago
than a retention. `Queue.Memory` has no clock: its `failed_at` is the Unix epoch and its
`trim_failed` removes every failed job for a retention of zero or less, none otherwise.

### Recurring tasks

`schedule(tasks)` (the app's `jobs schedule`) pushes each task's job when its cron time comes, in
UTC. A fire time is recorded in `vein_recurring_runs (task, fire_at)` before the push, so any
number of schedulers on one database push it **at most once**, with one exception: a push that
fails after it committed (an unknown outcome) is treated as failed and pushed again, so that fire
time can run twice. A push (or run row) that fails is logged at `Warn` on `vein.job` (task and
fire time, never the payload), the row is removed again, and the loop goes on: the same scheduler
retries that fire time on its next poll while it is still the latest due one. A failed pass never
ends `schedule`; only `SIGTERM` or `SIGINT` does. A scheduler that stops between the row and the
push loses that one fire time. Fire times missed while no scheduler ran are not back-filled.

`recurring_from_toml` reads `config/recurring.toml`: `[[task]]` tables with `name`, `cron`, `job`,
`args` (an inline table), `queue` and `priority`; at most 1,000 tasks and 64 KiB.

### The outbox

When the queue lives in another database than the app's records, provide `Queue.Outbox` inside
the app's transaction: `push` writes the job to `vein_job_outbox` in the app's database, so it is
kept if and only if the transaction commits. The relay (`jobs relay`) reads rows with
`outbox_take`, pushes each into the queue's database, then deletes them with `outbox_done`. The
relay keeps the job's own de-duplication key when it has one, else uses `vein.outbox:<id>`.
Delivery through the outbox is **at least once**: a relay that stops between the push and
`outbox_done` pushes those jobs again when it restarts; the key drops the copy while the first is
still queued or running, but once the first has finished the job runs one more time.
`outbox_take` reads a stored `max_attempts` and limit clamped to `i32::MAX`.

## Limits

- Run one relay per outbox: two take the same rows.
- `enqueue` refuses a payload over one mebibyte (`Encoding`).
- A job that outlives its lease without `Cursor.advance` can run twice (at least once).
- `claim` inside a caller's transaction is outside every guarantee above.
- Apps made by Vein 0.1.0 to 0.3.0 run the statements for the two concurrency columns and the
  two tables once, by hand, against their existing databases before starting the new worker (the
  0.4.0 release notes give them); it is not a migration the app ships.
- `blood build` (0.0.25) refuses an app's `work_jobs` with `UseUninit` once the app has more
  app-lifetime services than mailer, authentication and mailbox; generated apps call it through
  `work_beside` (`plans/upstream.md`).

## Personal data

A job's payload is the app's job value as JSON (a queued mail holds its addresses and body).

| Store | Setting (default) | Deletion path |
|---|---|---|
| a finished job | none | `complete` deletes its row |
| failed jobs | `jobs.failed_retention_days` (30, 1–3,650) | `jobs schedule` trims on its first pass and hourly after (`ScheduleConfig.failed_retention`); `jobs discard ID` or `all` at once |
| recurring run rows (task and fire time only) | `jobs.runs_retention_days` (7, 1–3,650) | `jobs schedule`, with the same trim (`ScheduleConfig.runs_retention`) |
| the outbox | none | `outbox_done` after the relay's push |

Nothing is trimmed while no `jobs schedule` runs. A ready job waiting for its `run_at` stays
until it runs. Database backups keep rows until the
backups expire.
