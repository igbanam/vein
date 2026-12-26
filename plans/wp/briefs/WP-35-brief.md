# WP-35 brief: Task 6: `vein.job` recurring, steps, concurrency, failed set, outbox (WP-35)

Task 6 of `docs/superpowers/plans/2026-12-26-vein-wave-3.md` (the lead gives you the task text). Branch `w3/wp-35-jobs`, worktree `../vein.worktrees/wp-35-jobs`, cut from `wave-3` (prefix `w3`). Merged `--no-ff` by the lead. Slot 3, first of 6 → 5 → 4 → 10 → 11. Depends on Task 1 only.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 3 conventions").
2. This brief.
3. Your row in `plans/STATUS.md`: WP-35.
4. `plans/wp/ledger.md`: "Wave 2a" (the WP-27 rulings P63 to P83 on the queue), "Wave 2d", "Wave 3 (lead)" (W3-10, W3-25, PF-4, PF-13, PF-26, S13).
5. `docs/design/2026-12-24-vein-design.md`: 9.10, 10.3 (failed rows trimmed), 10.4.
6. `docs/design/2026-12-24-vein-contracts.md`: 18 (as Task 1 built it), 1 (`toml`, `schedule`), 24.
7. `docs/design/2026-12-24-vein-work-packages.md`: WP-35 row.
8. Your note `plans/wp/WP-35.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## Scope and paths

- Handed over from WP-27 (W3-2): `pkg/vein/job/queue.blood`, `db.blood`, `memory.blood`, `worker.blood`, `envelope.blood`, `errors.blood`, `job.blood`, their tests, `conformance/queue_sql_tests.blood`, `claim_model_tests.blood`. Nobody else touches them in wave 3.
- Modify: `pkg/vein/job/recurring/recurring.blood`, `steps/steps.blood`, `outbox/outbox.blood` (Task 1b created it).
- Create: `recurring/schedule.blood`, `recurring/toml.blood` (`recurring_from_toml`), `steps/cursor.blood`, tests beside each. Do not create a second outbox file unless a reason is in the note.
- Handed over from you: Task 14's generated `jobs schedule`, `jobs relay`, `jobs failed|retry|discard` arms call your functions (PF-7: its `retry`/`discard` keep `JobRef`'s `all`); Task 5 and Task 16 do not touch your files.

## Seams as built by Task 1b

- In `job.blood`/`queue.blood`: `Options.concurrency: Option<Concurrency> = .None`; `Concurrency { key, limit = 1 }`; `Failed { id, queue, job, attempts, reason, failed_at }`; `Queue` gains `failed`, `revive`, `remove`, `trim_failed`, **pending in `Queue.Null`, `Queue.Memory` and `Queue.Db`** (1b ruling 1: Blood requires every layer to implement every operation, so `Queue.Db` carries them too). `@derive(Copy) pub struct ScheduleConfig`; `schedule(tasks, config = ScheduleConfig {})` now `needs { Queue, sql.Db, std.sys.Clock, std.sys.Signals, std.Log }`.
- `recurring/recurring.blood`: `recurring_from_toml` pending. `outbox/outbox.blood`: `Outboxed`, `outbox_take`, `outbox_done` pending; `Queue.Outbox` is not declared (pending layer).
- `package.blood` has `toml`; the test dependency `sql.sqlite` was already there (P66).
- Pending markers you remove: 15 `// pending: WP-35` from Task 1b (`Queue.Null` ×4, `Queue.Memory` ×4, `Queue.Db` ×4, `recurring_from_toml`, `outbox_take`, `outbox_done`) plus WP-27's original ones in `steps/steps.blood` and `recurring/recurring.blood` (`Steps`, `Cursor`, `schedule`, `Recurring`). None may remain.

## Rulings that bind this task

- **W3-10**: concurrency limits (the claim's subselect, PostgreSQL `pg_advisory_xact_lock` over a 64-bit hash of every candidate key, recorded SQL only; the real PostgreSQL run is WP-3A's), the failed set (`failed` pages by id ascending, at most 100; `revive`, `remove`, `trim_failed`), `schedule` with `vein_recurring_runs (task, fire_at, PRIMARY KEY (task, fire_at))`, the outbox (`vein_job_outbox`), `vein_jobs` gains `concurrency_key` and `concurrency_limit`. A dedup `key` frees on completion, so it cannot remember a fire time; the run row does.
- **S13 passed** (task-1a-report): "an inner `provide { sql.sqlite.Memory }` shadows `sql.Db` for its block only; the outer database is untouched and invisible inside it. The outbox relay (W3-10) stays: the generated `jobs relay` arm reads the app's database and pushes into the queue's through a nested `provide`." So `Queue.Outbox` and the relay are in; the kept probe is `tools/vein-upstream/probes/nested_db/`.
- **PF-4**: new apps get your tables through `schema_sql`, which you extend (both dialects). The generated migration already runs it; Task 12 adds only the cable and storage steps. Apps made by v0.1.0 to v0.3.0 get the two `ALTER TABLE` lines in the release notes (Q6 (a), C17); no compatibility code.
- **PF-13**: `schedule`'s loop body is a private function (one pass at a given time) that tests call directly, including the two-scheduler case (two passes against one database); no `ScheduleConfig` change.
- **PF-26** (and Global): `recurring_from_toml` (1,000 tasks, 64 KiB; `[[task]] name, cron, job, args (inline table), queue, priority`) and the cursor JSON (64 KiB) are parsers of untrusted input: limits, a `fuzz:` test, one large-input test; cron text goes through `schedule.CronSchedule.parse`.
- **W3-25**: `toml` is your dependency (no capabilities); `recurring_from_toml` is pure.
- Details from the plan: `Queue.Memory` now keeps failed jobs and answers all four operations; `Queue.Null` answers `[]`, `false`, `false`, `0`. Missed fire times with no scheduler running are not back-filled (one push for the latest due time). Hourly `trim_failed(failed_retention)` and runs older than `runs_retention` deleted. Steps cursor JSON `{"step", "position": i64|null, "done": [str]}`; `Cursor.advance` checkpoints and extends the lease; a stale token is `LeaseLost` and ends the job. Outbox: `Queue.Outbox.push` inserts into `vein_job_outbox`; every other operation fails `Error.Failed { message: "the outbox only pushes" }`; the relay pushes with `Options.key = "vein.outbox:<id>"`; README states at-least-once.

## Named risks you pin (Review Focus 3)

Two workers claiming jobs that share a concurrency key with limit 1 (at most one claimed); two schedulers reaching the same fire time (one push); a relay that stops between `push` and `outbox_done` (at most one extra run, documented). Extend the claim model of `claim_model_tests.blood` with a concurrency key. Mutations to record: drop the concurrency condition (the two-claim test and the model fail); push before the run-row insert succeeds (the two-scheduler test fails). Every statement pinned for both dialects under `sql.Recorder`.

## STATUS hand-offs this task closes

WP-35 row: "the generated `jobs failed|retry|discard` arms answer 'not available' until the queue has the operations": the operations are yours; the arms are Task 14's. Also the work-packages row: recurring tasks, continuations, concurrency limits across processes, the outbox relay.

## Gates and report

Global Constraints of the wave plan apply: toolchain `0.0.23` first on `PATH`; no seam change; no trap on a stored payload, cursor or TOML; SQL values only as bound parameters; pending rule; commit by explicit paths, never push; name unlisted upstream symbols (P48; `schedule.CronSchedule.parse`, `next_after_utc`, `toml`). Gates 1 to 7. Report as in COMMON.md.
