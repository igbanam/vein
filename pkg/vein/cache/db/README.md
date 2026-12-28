# vein.cache.db

## Purpose

The cache in the app's own database: one table, `vein_cache_entries`, behind `vein.cache.Store`.
For apps that want a cache shared by every worker process without running Redis. The contract is
section 14 of `docs/design/2026-12-24-vein-contracts.md`.

## Seams

- `pub layer vein.cache.db.Store: vein.cache.Store needs { sql.Db, std.sys.Clock, std.Log }` (no
  argument, no `Config`).
- `schema_sql(dialect)`: the table, for the app's migration.

## Guarantees

- Every row of `vein.cache.store_guarantees` (see `vein.cache`), including: no operation fails
  the caller (a database error is a miss, `increment` answers `by`).
- A value reads back until its `ttl` has passed and misses from that instant on; `None` never
  expires. `read` ignores an expired row and deletes it; `write` is one upsert; every 256th write
  first deletes up to 500 expired rows.
- `increment` reads, adds and writes in one write transaction (SQLite's write lock; on PostgreSQL
  `SELECT … FOR UPDATE`, with two first increments of one key made safe by
  `INSERT … ON CONFLICT DO NOTHING` and a locked re-read), so concurrent increments of one key
  never lose a step. On PostgreSQL 15 and 19 (`tools/vein-pg`) 16 connections making 10
  increments each of one missing key counted exactly 160. An existing count keeps its expiry.

## Limits

- Under contention that fails (a busy SQLite database, a PostgreSQL deadlock) `increment` fails
  open and answers `by`: a rate limiter on this store then permits.
- Expiry is the app's wall clock, not the database's: processes sharing the database should keep
  their clocks in step (a skewed clock expires values early or late by the skew).
- Keys are stored as given (no prefix): two apps sharing one database share keys. A key over
  1,024 bytes is a miss and a no-op, with no log line.
- Expired rows are removed only by reads and by the sweep every 256th write; a key written once
  and never read stays as a row until such a sweep reaches it.

## Personal data

Holds what the app caches (Vein's own: rate-limit counters keyed by client address or user id).
Retention: each value's `ttl`. Deletion path: an expired row is deleted when read and by the
sweep in every 256th write (up to 500 rows); `remove(key)` and `clear()` delete at once. Database
backups keep rows until the backups expire.
