# WP-36 brief: Task 4: `vein.cache.db` and `vein.cache.redis` (WP-36)

Task 4 of `docs/superpowers/plans/2026-12-26-vein-wave-3.md` (the lead gives you the task text). Branch `w3/wp-36-cache`, worktree `../vein.worktrees/wp-36-cache`, cut from `wave-3` (prefix `w3`). Merged `--no-ff` by the lead. Slot 3, third of 6 → 5 → 4 → 10 → 11. Depends on Task 1 only.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 3 conventions", the scripted-service rule).
2. This brief.
3. Your row in `plans/STATUS.md`: WP-36.
4. `plans/wp/ledger.md`: "Wave 2a" (the WP-19 rulings on `Store.Memory`), "Wave 2d", "Wave 3 (lead)" (W3-13, W3-25, PF-8, PF-9, PF-10, PF-21, PF-26).
5. `docs/design/2026-12-24-vein-design.md`: 9.8 (rate limiting over `Store.increment`), 10.4, 10.2.
6. `docs/design/2026-12-24-vein-contracts.md`: 14, 1 (`vein.cache.db` and `vein.cache.redis` rows), 25 (`redis`).
7. `docs/design/2026-12-24-vein-work-packages.md`: WP-36 row.
8. Your note `plans/wp/WP-36.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## Scope and paths

- Create: `pkg/vein/cache/db/store.blood`, `db/store_tests.blood`, `db/conformance/cache_sql_tests.blood`; `pkg/vein/cache/redis/store.blood`, `redis/wire.blood` (private `Wire`: `Wire.Live(config)` over `redis.Client`, `Wire.Script`), `redis/store_tests.blood`, `redis/fuzz_tests.blood`; `pkg/vein/cache/conformance/guarantees.blood` (PF-9).
- Modify: `pkg/vein/cache/db/schema.blood`; contracts 14's `Store.Redis` `needs` line (list the edit in the note for the lead).
- `Store.Db` and `Store.Redis` are undeclared pending layers on the trunk (one pending WP-36 marker); you declare them and remove it.
- Not yours: `pkg/vein/cache` core and `Store.Memory` (WP-19, done).

## Seams as built

`vein.cache.db` and `vein.cache.redis` are manifest members; `vein.cache.db` has `sql.sqlite` as a test dependency with test caps `.Clock, .Fs, .Stdio` (W3-25, `tools/vein-check/table.blood`).

## Rulings that bind this task

- **W3-13** (the seam-level guarantees; counts are ASCII decimal bytes; `increment` on a missing key creates it at `by` with `ttl`; on a non-numeric value counts it as 0 and overwrites; arithmetic saturates at `i64` bounds; `ttl` ≤ 0 stores nothing and removes the key (write and increment-create alike); no operation fails the caller: a backend error is logged at `Warn` on `vein.cache` and reads as a miss, `increment` answers `by`; `Store.Redis` implements `increment` with one `EVAL` script).
- **PF-8**: "every key is stored under the layer's prefix" applies only to layers that have a prefix (`Store.Memory`'s `key_prefix`, `Store.Redis`'s `prefix`). `Store.Db` takes no argument and stores keys as given (contracts 14, WP-02 ruling); the conformance table's prefix rows run only where a prefix exists. A `Store.Db` shared by two apps in one database shares keys (document it).
- **PF-9**: the W3-13 table is data in one place: a `pub` function in `vein.cache` at `pkg/vein/cache/conformance/guarantees.blood`, documented as conformance data for store layers, called by both adapters' tests. If Blood refuses it, record why in the note and keep one copy per adapter generated from the same rows.
- **PF-10**: `vein.cache.redis` keeps its own private `Wire`; `vein.cable.redis` (Task 11) has another; Task 11 follows your `Wire.Live`/`Wire.Script` shape.
- **PF-21**: the two-scope increment test uses a SQLite **file** in the test's own fresh temporary folder, not a shared database; no port in package tests; `Store.Redis` runs over `Wire.Script`, asserting the exact RESP-decoded commands. **PF-26**: the Redis reply reader gets a `fuzz:` test and an explicit large-input test.
- Details from the plan: `Store.Db` table `vein_cache_entries (key TEXT PRIMARY KEY, value BYTES NOT NULL, expires_at BIGINT NULL, byte_size BIGINT NOT NULL)`; `read` ignores and deletes an expired row; `increment` in `sql.tx_write` (`SELECT … FOR UPDATE` on PostgreSQL); every 256th write deletes up to 500 expired rows; keys over 1,024 bytes are a miss and a no-op. `Store.Redis`: lazily connected client in a `Shared<Mutex<Option<…>>>`, reconnects once; `write` uses `SET key value PX`; `clear` uses `SCAN MATCH <escaped prefix>*` plus `DEL` in batches of 500, never `FLUSHDB`; the URL read with `std.Redacted.expose` only to build `redis.Config`, never in a log.
- Real Redis run per Q7 (a): an optional recorded run against a local `redis:7` container on loopback; else "blocked" in the report (no `redis-server` is installed).

## Named risks you pin (Review Focus 4)

`increment` on a non-numeric value, at `i64::MAX`, with `ttl` zero, and concurrently from two callers on `Store.Db`: the W3-13 table, identical across the three layers; no lost count. Mutations to record: take the `Store.Db` increment out of the transaction (the interleaving test fails); remove the prefix from `clear`'s pattern. Also: expiry at the boundary with `Clock.Test`; `clear` never sends `FLUSHDB`; a dropped connection reconnects once.

## STATUS hand-offs this task closes

WP-36 row (from WP-19): match `Store.Memory`'s rulings (ttl ≤ 0 stores nothing and drops old values; increment-create with ttl ≤ 0 stores nothing; read the clock under the lock; pin the prefix) and decide which guarantees are seam-level (non-numeric counts as 0, saturation) while Redis `INCRBY` differs: decided by W3-13 and PF-8; record that in the note.

## Gates and report

Global Constraints of the wave plan apply: toolchain `0.0.23` first on `PATH`; no seam change; no trap on a Redis reply; SQL values only as bound parameters, statements pinned for both dialects; no secrets in logs; pending rule; commit by explicit paths, never push; name unlisted upstream symbols (P48). Gates 1 to 7. Report as in COMMON.md.
