# vein.cache

## Purpose

A byte cache for Vein apps, behind one service with an in-memory layer here and two adapters
(`vein.cache.db`, `vein.cache.redis`). Rate limits, fragment caching and `fetch` build on it. The
contract is section 14 of `docs/design/2026-12-24-vein-contracts.md`.

## Seams

- The service `Store`: `read`, `write(key, value, ttl)`, `remove`, `increment(key, by, ttl)`,
  `clear`. Layers: `Store.Memory(config)` (`Config { max_entries = 10,000, key_prefix = "" }`)
  and `Store.Null` (stores nothing).
- `fetch(key, ttl, compute)`, `read_as`, `write_as` (values packed with `bind.Pack`).
- Conformance data for store layers: `Guarantee`, `GuaranteeStep`, `store_guarantees()`,
  `check_guarantee(g)`; every layer's tests run every row.

## Guarantees

These hold for every layer (`Store.Memory`, `vein.cache.db.Store`, `vein.cache.redis.Store`),
held by one conformance table of 16 rows:

- **No operation fails the caller.** A backend error is logged at `Warn` on `vein.cache` and reads
  as a miss; `increment` then answers `by`. So a rate limiter built on a failing store permits
  the request (it fails open).
- `increment` on a missing key creates it at `by` with `ttl`; a non-numeric value counts as 0 and
  is overwritten; the sum saturates at the `i64` limits; counts are ASCII decimal (`+007` reads
  as 7).
- A `ttl` of zero or less stores nothing and removes the key.
- Every key is stored under the layer's prefix, where the layer has one (`Store.Memory`'s
  `key_prefix`, `vein.cache.redis`'s `prefix`).
- `Store.Memory`'s `increment` is atomic within the process.

## Limits

- `Store.Memory` is per process: each worker process of `serve --workers N` has its own, so a
  count in it is per process, not per app. It keeps at most `max_entries` values.
- A cache is not a store of record: any layer may lose a value (eviction, restart, a backend
  error read as a miss).

## Personal data

A cache value is whatever the app writes; Vein's own uses write rate-limit counters keyed by the
client's address or the signed-in user's id. Retention: each value's `ttl` (a value written with
no `ttl` stays until removed, evicted or cleared). Deletion path: `remove(key)` or `clear()`;
`Store.Memory` loses everything when the process ends. See `vein.cache.db` and `vein.cache.redis`
for theirs.
