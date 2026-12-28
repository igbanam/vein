# vein.cache.redis

## Purpose

The cache in a Redis server, behind `vein.cache.Store`. For apps with several hosts or many
worker processes that want one shared, server-expired cache. The contract is section 14 of
`docs/design/2026-12-24-vein-contracts.md`.

## Seams

- `pub layer vein.cache.redis.Store(config: vein.cache.redis.Config): vein.cache.Store`, needing
  `std.sys.Net`, `std.sys.Dns`, `std.sys.Poll`, `std.sys.Clock`, `std.sys.Random`,
  `std.sys.TlsRoots` and `std.Log`.
- `Config { url: std.Redacted<str> = "redis://127.0.0.1:6379", prefix: str = "vein:cache:" }`.

## Guarantees

- Every row of `vein.cache.store_guarantees` (see `vein.cache`): pinned against a scripted wire in
  the package tests, and checked against a real `redis:7` in a recorded run.
- Every key is stored as `prefix` followed by the key. `write` is one `SET` (`PX` rounded up to
  whole milliseconds); expiry is the server's.
- `increment` is one `EVAL` of a fixed script, atomic on the server.
- An operation is never retried: a failed call drops the connection and the next call connects
  again, so an increment whose reply was lost is not counted twice. Connect, read and write each
  wait at most one second.
- No operation fails the caller: an error is logged at `Warn` on `vein.cache` with a fixed error
  kind, never the URL, the password, a key or a value, and reads as a miss.
- `clear` deletes only keys that start with the prefix (`SCAN MATCH`, glob characters escaped,
  `DEL`s of at most 500), and never sends `FLUSHDB` or `FLUSHALL`.

## Limits

- **An empty prefix makes `clear` delete every key of the database.**
- No pooling: one kept connection; under contention each caller that finds it in use opens its
  own, so a burst costs one connection per concurrent request.
- Replies are read under limits (depth 8, 65,536 elements per aggregate, frames up to 64 MiB).
- A URL that does not parse makes every operation a miss.

## Personal data

Holds what the app caches (Vein's own: rate-limit counters keyed by client address or user id).
Retention: each value's `ttl`, expired by the server; a value written with no `ttl` stays until
removed or evicted by the server's own memory policy. Deletion path: `remove(key)`, `clear()`
(the prefix's keys), or the server's expiry.
