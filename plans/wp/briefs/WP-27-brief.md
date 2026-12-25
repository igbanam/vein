# WP-27 brief: Task 12: `vein.job` queues and the worker (WP-27)

Branch `w2/wp-27-jobs`, worktree `../vein.worktrees/wp-27-jobs`, cut from `wave-2a` (trunk `wave-2a`, prefix `w2`). Merged into `wave-2a` with `--no-ff` by the lead.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2a conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.11, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 18; section 1 for the dependency graph and test dependencies.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 2a.
5. The hand-offs on your STATUS row in `plans/STATUS.md`:
   - WP-27: vein.job core. Depends on WP-02. Hand-off from P58: `vein.job.Id.parse` (P68, with `Id.to_i64`), and `perform_next` (P82). Ruling P66: `sql.sqlite` is a test dependency.
6. Your note `plans/wp/WP-27.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |
| P66 | `sql.sqlite` is a test dependency of `vein.record` and `vein.job`, with `test_caps: [.Clock, .Random, .Fs, .Stdio]` (job: `.Clock, .Process, .Fs, .Stdio`). `tools/vein-check` allows it there. | Lock-version races, unique violations and the one-statement claim are only proved against a real engine. Probed: it resolves and runs. `sql.sqlite` is already on the approved list. | Two manifests change back. |
| P68 | `vein.job.Id.parse(text: str) -> Id fails { Error }` and `Id.to_i64(id: Id) -> i64`. | P58 carries the job id as text; another package cannot read the private field (F18). | Two functions. |
| P82 | `vein.job` gains `pub fn perform_next<J: std.Json>(queues: [str], lease: std.time.Duration, run: (move J, mut Steps) -> () from { run } fails E) -> bool needs { Queue, std.sys.Clock, std.Log } fails { Error, E }`: claim one job and run it; `false` when there was none. A failure of `run` retries the job first, then passes through. `work` loops over it (catching `E`); `vein.testing.run_jobs` loops it until `false`. | `Steps` has private fields, so `vein.testing` could not build the value `run` takes (found in the pre-flight scan). | One function. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from request data; every parser of untrusted input has limits, a fuzz test and a large-input test; SQL values only as bound parameters; keyed cryptography only through `vein.crypto`; no secrets in errors or logs; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

### Task 12: `vein.job` queues and the worker (WP-27)

**Files:**
- Modify: `pkg/vein/job/queue.blood`, `worker.blood`, `envelope.blood`
- Create: `pkg/vein/job/db.blood` (`Queue.Db` and its statements per dialect), `memory.blood` (`Queue.Memory`), `backoff.blood`
- Test: `pkg/vein/job/db_tests.blood`, `memory_tests.blood`, `worker_tests.blood`, `claim_model_tests.blood`, `conformance/queue_sql_tests.blood`

**Interfaces:**
- Consumes: `sql` (`Query.returning_opt`, `exec`, `sql.Recorder`), `sql.sqlite.Memory` in tests; `std.json.encode`, `decode`; `std.sys.Clock`, `Signals`; `std.Log`; `verify` models.
- Produces: `Queue.Db`, `Queue.Memory`, `enqueue`, `perform_next`, `work`, `schema_sql`, `Id.parse`, `Id.to_i64`. `Steps`, `Cursor`, `schedule` and `Recurring` stay pending for WP-35; `perform_next` builds the `Steps` value it hands to `run` from the claim. Task 16 drains `Queue.Memory` through `perform_next` (P82).

**Decisions:**
- **One table**, `vein_jobs`: `id` key; `queue`; `priority`; `payload`; `run_at`; `attempts`; `max_attempts`; `dedup_key` nullable; `state` (`ready`, `claimed`, `failed`); `token` starting at 0; `lease_until` nullable; `cursor` nullable bytes; `last_error`; `created_at`; `failed_at` nullable. Times are nanoseconds. Indexes: `(queue, state, priority, id)`, and a unique index on `dedup_key` where it is not null.
- **The clock is the database's**, on every statement that compares or sets a time: `CAST(strftime('%s','now') AS INTEGER) * 1000000000` on SQLite, `(extract(epoch from now()) * 1000000000)::bigint` on PostgreSQL. No time crosses from the worker's clock into a lease.
- **`push`** is one `INSERT ... ON CONFLICT (dedup_key) DO NOTHING RETURNING id`; no row back is `None`. A job with no `run_at` is ready now. A finished job's row is deleted, so its key is free again.
- **`claim`** is the one statement spike S8 ran: `UPDATE vein_jobs SET state = 'claimed', token = token + 1, attempts = attempts + 1, lease_until = <now> + ? WHERE id = (SELECT id FROM vein_jobs WHERE queue IN (...) AND ((state = 'ready' AND run_at <= <now>) OR (state = 'claimed' AND lease_until < <now>)) ORDER BY priority, id LIMIT 1) RETURNING id, token, payload, attempts, cursor`, with `FOR UPDATE SKIP LOCKED` in the subselect on PostgreSQL. A smaller priority number runs first. A job claimed past `max_attempts` (its earlier holders all lost their leases) is moved to `failed` with the reason `lease expired`, and `claim` tries again.
- **Every write on a claim carries the fencing token:** `complete` is `DELETE ... WHERE id = ? AND token = ? AND state = 'claimed'`; `retry`, `discard`, `extend` and `checkpoint` are `UPDATE`s with the same condition. No row changed is `LeaseLost`.
- **`retry(claim, after, reason)`** makes the job ready at `<now> + after` while attempts remain, else `failed`. `discard` makes it `failed`. The reason is cut to 1,000 characters.
- **`Queue.Memory`** keeps jobs in a `let` step behind a mutex. Every job is ready at once (`run_at` is ignored), leases never expire, the token rules are the same, and a failed job is dropped. `pending()` lists ready envelopes; `clear()` empties it.
- **`enqueue(job, options)`** stores `std.json.encode(job)`; a payload over 1 MiB is `Error.Encoding`. It logs `vein.job.enqueue`.
- **`perform_next(queues, lease, run)`** (P82) claims one job and answers `false` when there is none; otherwise it decodes, runs, and completes or retries exactly as `work` does below, answering `true`, and after recording a retry it passes `run`'s failure on. **`work(config, run)`** loops until signalled, calling `perform_next` under `try` (a failure of `run` is already recorded as a retry, so the loop goes on): claim; decode the payload (a payload that does not decode is discarded with `undecodable payload`); run; then `complete`, or `retry` after a delay. A `LeaseLost` on the way out is logged at `Warn` and the loop goes on. With nothing to claim it sleeps `config.poll`. On a signal it stops claiming and returns after the job in hand. It logs `vein.job.perform` with `job`, `queue`, `id`, `attempt`, `duration_ms`, `outcome`; the job name is the payload's `job` field when it has one.
- **Back-off:** `min(2^attempt, 3600)` seconds plus a jitter of up to a quarter of that, taken from a hash of the job id and the attempt (the worker has no random source in its `needs`).
- A job that runs longer than its lease may be claimed again: this is the at-least-once guarantee, and the doc on `WorkerConfig.lease` says so. Extending a lease from inside a job arrives with `Steps` in WP-35.
- `Id.parse` accepts decimal digits for a positive 64-bit integer; anything else is `Error.Failed { message: "not a job id" }`.

- [ ] **Step 1: Write the failing queue tests on SQLite**

Under `provide { sql.sqlite.Memory, std.sys.Clock.Fixed }` with `schema_sql(.Sqlite)` applied; the tests move time by writing `run_at` and `lease_until` directly, since the queue reads the database's clock:

```blood
test "a pushed job is claimed once" {
    ... push; claim answers it with attempt 1 and token 1; a second claim answers .None ...
}
test "a job with a key already queued is not pushed again" { ... second push answers .None; after complete the key is free ... }
test "a smaller priority runs first, then the lower id" { ... }
test "a job due later is not claimed yet" { ... run_at an hour ahead → .None ... }
test "an expired lease lets another worker claim, and fences the first" {
    let first = Queue.claim(["default"], std.time.seconds(300))??
    ... set lease_until to the past ...
    let second = Queue.claim(["default"], std.time.seconds(300))??
    assert second.claim.token == first.claim.token + 1
    assert (try Queue.complete(first.claim)).err() is .Some(.LeaseLost)
    Queue.complete(second.claim)?
    assert (try Queue.complete(second.claim)).err() is .Some(.LeaseLost)
}
test "a retried job waits, and fails for good after its last attempt" { ... max_attempts 2 ... }
test "a job whose holders all vanished is failed, not run for ever" { ... attempts already at max with an expired lease → claim answers .None and the row's state is failed ... }
test "a checkpoint and an extension need the live token" { ... }
```

Run: `blood test pkg/vein/job/`. Expected: FAIL.

- [ ] **Step 2: Implement `db.blood`, `schema_sql`, `Id.parse`, `Id.to_i64`; run until Step 1 passes**

- [ ] **Step 3: Pin the statements for both dialects**

`conformance/queue_sql_tests.blood`: under `sql.Recorder(.Sqlite)` and `sql.Recorder(.Postgres)`, the recorded text of `push`, `claim`, `complete`, `retry`, `discard`, `extend` and `checkpoint`, recorded once and listed in the WP note. Fixed expectations: every claim-write contains `token = ` in its `WHERE`; the PostgreSQL claim contains `FOR UPDATE SKIP LOCKED`; no statement contains a time taken from the worker.

- [ ] **Step 4: Write the failing memory and worker tests, then implement**

```blood
test "the memory queue follows the same token rules" { ... the fencing test above against Queue.Memory, with the expiry replaced by a second claim after a retry ... }
test "the worker runs a job and completes it" { ... Queue.Memory, std.sys.Signals.Test raising after the first job, a recording Log: one vein.job.perform record with outcome "ok" ... }
test "a failing job is retried with a growing delay" { ... backoff(1) < backoff(5); backoff(30) <= 4500 seconds ... }
test "a payload that does not decode is discarded, not retried" { ... }
test "enqueue refuses a payload past a mebibyte" { ... .Some(.Encoding) ... }
```

- [ ] **Step 5: Model check and mutation checks (gate 7)**

- `claim_model_tests.blood`: a `verify` model of one job, two workers and a clock, with actions `claim(w)`, `complete(w)`, `retry(w)`, `expire`. Invariants: at most one worker's token is current; a `complete` with a stale token changes nothing; the job is completed at most once. Check it against `Queue.Memory`.
- Mutations: drop `AND token = ?` from `complete` (the fencing test and the model fail); drop the `state = 'claimed' AND lease_until < now` arm of the claim; drop the `max_attempts` check. Record each.

- [ ] **Step 6: Gates and commit**

Run gates 1, 2, 3, 6 and 7. Expected: all pass; no `// pending: WP-27` remains; the `// pending: WP-35` markers stay.

```sh
git add -- pkg/vein/job/queue.blood pkg/vein/job/worker.blood pkg/vein/job/envelope.blood pkg/vein/job/db.blood pkg/vein/job/memory.blood pkg/vein/job/backoff.blood pkg/vein/job/db_tests.blood pkg/vein/job/memory_tests.blood pkg/vein/job/worker_tests.blood pkg/vein/job/claim_model_tests.blood pkg/vein/job/conformance plans/wp/WP-27.md
git commit -m "feat(vein.job): database and memory queues, fenced claims and the worker (WP-27)"
```

---
