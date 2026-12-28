# WP-43a-wire (wave 4 Task 7b): clean-up and retention wired into generated apps

Branch `w4/wp-43a-wire`, worktree `../vein.worktrees/w4-wp-43a-wire`, base 0061cdd (trunk
`wave-4`). Brief: `plans/wp/briefs/WP-43a-brief.md`, addenda 3 and 4 (the later wins); the plan's
Task 7 Step 8; ledger "Wave 4 (lead)", the entries of Tasks 8, 5 and 7.

## Read

`AGENTS.md`, `plans/wp/briefs/COMMON.md`, the brief and its four addenda, the ledger's Task 8,
Task 5 and Task 7 entries and the rulings they name (L-sweep-continue, L-sweep-lock,
L-sweep-cursor, L-grace-floor, L-pending-age, L-worker-store, L-job-arm, L-recurring-anchor,
L-setting-typo, L-cable-config, 43a-example-new-file), contracts 18 (`ScheduleConfig`), 19, 20,
22, 23, 24 and 28.

Seams checked with `blood show --sig` at 0.0.25 in this worktree before any call was written:
`vein.storage.sweep_unattached(older_than, limit = 500, after = 0) -> Swept`,
`vein.storage.Swept { removed, kept, failed, last, examined }`,
`vein.storage.sweep_disk_tmp(root, older_than) -> Swept`, `vein.mailbox.sweep(config) -> u64`,
`vein.mailbox.expire_pending(config) -> u64`, `vein.cable.PubSub.DbWith(config)`,
`vein.cable.Config { retention }`, `vein.cable.pg.Config { channel, retention }`,
`vein.cable.pg.PubSub(config, pool)`, `vein.job.ScheduleConfig { poll, failed_retention,
runs_retention }`, `vein.job.schedule(tasks, config)`, `vein.job.perform_next`. All as the brief
quotes them.

## How it was built

Each generated file was first written by hand in scratch apps outside the repository (`vein new
--vein-path <worktree>`, each app with its own `BLOOD_DB`), made to pass `vein check` (lint 0) and
`vein test`, mutation-checked there, then transcribed into the generators; the built `vein` then
regenerated the apps and they were proved again (`vein ci`, `blood build`, a real run). Scratch
deleted after.

## What a new app gets

- **Full apps (`vein new`)**: `app/storage_sweep.blood` (`StorageSweeps`, `StorageSweeps.Live(database,
  grace)`, `sweep_storage`, the walk `walk_unattached`) and `app/storage_sweep_tests.blood`; the job
  `Jobs.StorageSweep` and its arm; `StorageSweeps` at `AppServices` and its layer in the
  app-lifetime provide; the task `storage_sweep` (`0 4 * * *`) above `# vein:recurring`; the cable
  given `cable.retention_hours` (`PubSub.DbWith` on SQLite, `vein.cable.pg.Config { retention }` on
  PostgreSQL).
- **Every app**: `jobs.failed_retention_days` and `jobs.runs_retention_days` decoded in `Settings`
  and given to `vein.job.schedule` (`schedule_config`); `retention_issues` refuses an out-of-range
  value at start; the commented retention block in `[default]` of `config/app.toml`; the tests of
  those settings in `app/jobs_tests.blood`.
- **`--api` apps**: `config/recurring.toml` ends with `# vein:recurring`.
- **`vein generate authentication` in an `--api` app**: `app/session_trim.blood`
  (`ExpiredSessions`, `ExpiredSessions.Live(database)`, `trim_sessions`) and its tests; the job
  `Jobs.SessionTrim`, its arm, service and layer; the task `session_trim` (`15 4 * * *`) at
  `# vein:recurring` (optional: a `skip` line in an app made before 0.6.0); `sessions.created_at`
  indexed.
- **`vein generate mailbox`** (first mailbox): `sweep_mail` runs `expire_pending` then `sweep`,
  each caught and logged, and never fails its job.

Which keys went where (Addendum 4): `cable.retention_hours` → `Settings.cable_retention_hours` →
`vein.cable.Config.retention` / `vein.cable.pg.Config.retention`; `jobs.failed_retention_days` →
`Settings.failed_retention_days` → `vein.job.ScheduleConfig.failed_retention`;
`jobs.runs_retention_days` → `Settings.runs_retention_days` → `ScheduleConfig.runs_retention`;
`storage.sweep_grace_hours` → `Settings.sweep_grace_hours` → `StorageSweeps.Live(_, grace)`; all
four decoded through `Settings` (refused at start when not a number or out of range).
`mailbox.retention_days` stays the mailbox's (`vein.Secrets`, `mailbox_config()`, L-setting-typo):
only its commented line is added to the block.

## Where a job body runs (never inside a transaction)

`vein.job.work` → `perform_one` (`pkg/vein/job/worker.blood`): `Queue.claim` runs `claim_row` in its
own `sql.tx_write` (`pkg/vein/job/db.blood:187`), which commits before `claim` returns; `run(move
job, mut steps)` is then called with no transaction open, and `Queue.complete`/`retry` each run
their own. The generated `run_job` arm calls `StorageSweeps.sweep()` / `ExpiredSessions.trim()` /
`Mailboxes.sweep()`, whose layers open the app's database themselves (`sql.sqlite.Open` or
`sql.pg.Pooled`), so the sweeps run on a connection with no transaction; no generated text wraps
them in `tx_write` or `InTx` (generator tests hold it). The runner does not wrap `perform`.

## One night's order across two jobs

`mailbox_sweep` at 03:30 UTC (`expire_pending`, then `sweep`, inside `sweep_mail`), then
`storage_sweep` at 04:00 UTC (`sweep_unattached` walked, then `sweep_disk_tmp`). The order across
the two jobs is kept by their cron times and, with one worker, by the claim order (priority, then
id: the mailbox's job is pushed first). Two workers, or a mailbox sweep that runs late, can run
them the other way round or together. That is harmless: every purge checks "nothing refers to it"
inside its own deleting statement (L-sweep-shared, 43b-condition), so neither job can delete what
the other still holds; a blob the mailbox sweep releases after the storage sweep ran is purged by
the mailbox sweep itself, or, if that purge failed, waits for the next night; and the 24-hour grace
counted from upload keeps every young blob either way.

## Rulings

Ruling 43aw-trim-home: the API-session trim is `vein generate authentication`'s text (`--api`), not
`vein new --api`'s — why: an `--api` app has no `sessions` table until that generator runs, and a
new app's trim would query a table that does not exist — cost if wrong: none.

Ruling 43aw-api-anchor: `vein new --api` ends `config/recurring.toml` with `# vein:recurring`, as
full apps do from 0.6.0 (contracts 23's row widens) — why: the session trim's task needs an
anchor; without one every new API app's authentication would print a `skip` line — cost if
wrong: one comment line in every new API app; the API digests are re-recorded.

Ruling 43aw-walk-cap: the walk calls `sweep_unattached(grace, 500, after)` with `after = last`
while `examined == 500`, at most 20 calls a night (`MOST_SWEEP_ROUNDS`): at most 10,000
candidates looked at, and so at most 10,000 files removed, a night; the record says `more=true`
when the cap stopped it with a full batch — why: L-sweep-cursor asks for a cap; one call can take
about 40 minutes in the worst case (contracts 19), so 20 calls bound a night — cost if wrong: an
app that orphans more than 10,000 files a day falls behind (it shows as `more=true` every night).
**Starvation, ruled by the lead (L-walk-limit):** no cursor is kept between nights this wave; a
stated limit: a night looks at 10,000 candidates from the lowest id; an app holding more than
10,000 files by its own references to `vein_blobs` (not through attachments) that are older than
its orphans reaches no orphan until it raises `MOST_SWEEP_ROUNDS` (a constant in its own generated
`app/storage_sweep.blood`) or attaches through `vein.storage`; the night's record shows it (`kept`
near `examined`, `more=true`) — why: Vein's own attachments go through `vein_attachments`, never
held this way, and a stored cursor needs a table or a durable store the worker does not have —
cost if wrong: such an app's orphaned files stay until its developer reads the log line. The
generated comment on `MOST_SWEEP_ROUNDS` and the doc of `walk_unattached` say so (fix round 1).

Ruling 43aw-more-on-stop (fix round 1, from the task review): a walk whose last call examined
fewer than `batch` reports `more=true` when that call's `failed` is at least 3 (a stop on three
failures in a row: later files were never looked at), else `more=false` — why: the record must not
say "done" when it stopped early — cost if wrong: a short final batch with three non-consecutive
failures also says `more=true` (harmless: the next night looks again).

Ruling 43aw-never-fails: `StorageSweeps.sweep()`, `ExpiredSessions.trim()` and `sweep_mail` never
fail the job: each step is caught, a failure is logged at `Warn` with its kind, and the next night
is the retry — why: the worker retries a failed job after `2^attempt` seconds (`backoff`), which
is the immediate retry L-sweep-lock forbids (a SQLite purge can hold the write lock 90 s with a
failing remote store) — cost if wrong: a failing clean-up shows in the log only, not in `jobs
failed`. `Mailboxes.sweep()` still fails its job when the database cannot be opened (no lock is
held then; Task 5's shape).

Ruling 43aw-grace-setting: the grace period is a setting, `storage.sweep_grace_hours` (24 unless
set), decoded through `Settings` and refused at start below 2 hours (Addendum 3: refused, not
raised; the package's floor is a last guard) — cost if wrong: one setting more.

Ruling 43aw-ranges: each retention setting has a range and a value outside it stops the app at
start with `the settings are not valid: <key>: from <least> to <most> <unit>` (the key, never the
value): `jobs.failed_retention_days` and `jobs.runs_retention_days` 1 to 3,650,
`cable.retention_hours` 1 to 87,600, `storage.sweep_grace_hours` 2 to 87,600 — why: a zero
run-record retention deletes the row that lets two schedulers push a fire time once (W3-10); a zero
failed-job retention deletes failed jobs before anyone can read them; the upper bounds keep the
nanosecond arithmetic far from overflow — cost if wrong: an operator who wants 0 cannot have it.

Ruling 43aw-tmp-grace: `sweep_disk_tmp` takes the same grace period as the blobs — why: one
setting; a temporary file older than a day is from a crashed write — cost if wrong: none.

Ruling 43aw-trim: the trim deletes `created_at <= now - TOKEN_SECONDS` (what `bearer_session`
already refuses: `wall >= created + TOKEN_SECONDS`), oldest id first, 1,000 a statement, each
statement a write of its own outside any transaction, until one deletes fewer than 1,000, at most
100 statements a night (100,000 sessions; `more=true` when the cap stopped it); `sessions.created_at`
is indexed in the generated migration — why: a session row is made at every sign-in, so the table
can be large, and one `DELETE` over it would hold SQLite's write lock while sign-ins wait — cost if
wrong: an app with more than 100,000 expired sessions a day takes several nights; an app made
before 0.6.0 has no index (the statement still works, scanning).

Ruling 43aw-work-beside: `work_jobs`'s branch for a queue with its own database calls a function
of its own, `work_beside(settings)` — why: Blood 0.0.25's `blood build` refuses `work_jobs` with
`[lower] unsupported ownership: BIR ownership rule UseUninit` at the `vein.job.work` call inside
that nested `provide` as soon as an app has one app-lifetime service more than a new app with a
mailer, authentication and a mailbox (reproduced on the trunk's own generator output by adding one
dummy service; `blood check` and `vein test` pass; the function moved out builds); `StorageSweeps`
is that one more service — cost if wrong: one more function in `main.blood`. Upstream finding for
the lead to record in `plans/upstream.md`. No repository gate builds a generated app in release
(`vein ci` runs `check` and `test`): only `blood build` shows it.

Ruling 43aw-names: the generators refuse `StorageSweep` and `SessionTrim` as job names and
`StorageSweeps`, `Walked`, `ExpiredSessions` and the test layers' names (`SweepTestKeys`,
`SweepTestBlobs`, `SweepTestLines`, `SweepTestLog`, `TrimTestKeys`, `TrimTestLines`,
`TrimTestLog`) as type names (`app_type_names`, `taken_job_names`); the main file's helpers are
`days_kept`, `hours_kept`, `setting_in_range` and the constants `MOST_DAYS_KEPT`,
`MOST_HOURS_KEPT`, `LEAST_SWEEP_GRACE_HOURS` — why: `MOST_RETENTION_DAYS` was already the
mailbox's (a `duplicate_definition` found in a scratch app), and short names (`days`, `hours`)
invite the next clash — cost if wrong: a few names an app cannot use.

Ruling 43aw-mailbox-order: `sweep_mail` calls `expire_pending` before `sweep`; a message expired
tonight is swept a retention period later (it is settled now) — L-pending-age as built.

## Tests and proofs

Generator tests (pkg/vein/gen): 1,035 (930 + Task 7's 21 + 84 here). Generated tests added per
app: a full SQLite app 23 in `app/storage_sweep_tests.blood` (22 in a PostgreSQL app, whose worker
test is a comment line), 9 in `app/jobs_tests.blood`, 4 net in `app/mailboxes_tests.blood` with a
mailbox; an `--api` app 9 in `app/jobs_tests.blood` and, with authentication, 9 in
`app/session_trim_tests.blood` (8 in a PostgreSQL app).

The example (`examples/blog`, the lead's) lacks the new lines: `tools/vein-check/docs_tests.blood`
lists them with their counts (43a-example-new-file). Site samples re-copied (L-sample-owner): the
jobs page's `generated:job:app/jobs.blood`, the-app's and live-updates' `generated:new*:main.blood`.
