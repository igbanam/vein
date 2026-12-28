# vein.cable.redis

## Purpose

`vein.cable.PubSub` in a Redis server: live updates and channel broadcasts shared by every worker
process and host, without the app's database. The contract is section 20 of
`docs/design/2026-12-24-vein-contracts.md`.

## Seams

- `pub layer vein.cable.redis.PubSub(config: vein.cable.redis.Config): vein.cable.PubSub`, needing
  `std.sys.Net`, `std.sys.Dns`, `std.sys.Poll`, `std.sys.Clock`, `std.sys.Random`,
  `std.sys.TlsRoots` and `std.Log`.
- `Config { url: std.Redacted<str> = "redis://127.0.0.1:6379", prefix = "vein:cable:", retention =
  24 hours }`. The URL may hold a password; it is never logged.

## Guarantees

- Per topic, one sorted set `{<prefix><topic>}` and one counter `{<prefix><topic>}:seq` (a Redis
  Cluster hash tag: one slot per topic). `publish` is one atomic `EVAL` (`INCR`, `ZADD`, trim to the
  newest 1,000, `PEXPIRE` of `retention` on the set only) and is never retried, so a message is
  stored at most once per call. `poll` is one `EVAL` that reads the counter and the range together;
  `head` is the counter.
- Because `publish` is one script, a topic's sequence number and its message enter the set
  together: unlike `PubSub.Db` on PostgreSQL, no publisher can commit a later number before an
  earlier one.
- **A restarted counter is served without skipping.** A counter lost alone (an `allkeys-*`
  eviction) starts again one above the set's highest sequence. When both keys are lost (`FLUSHDB`,
  a failover before replication, the set's expiry together with the counter's eviction), the
  sequence restarts at 1, and a reader whose cursor is above the counter is served, by the same
  `poll`, the messages published since the restart, oldest first: none skipped, none read twice.
  One `Warn` (`op: "poll"`, `error: "restart"`) is logged each time a reader moves.
- After a failed call it sends nothing for a window of 1 s doubling to 30 s (reset by a success):
  `publish` and `head` fail `Backend` at once and `poll` answers nothing new; one `Warn` per
  window. Replies of the wrong shape fail `Backend` with a `Warn` naming a fixed kind.
- Run against Redis 7.4.12: every script behaved as its tests say.

## Limits

- **Run Redis with `maxmemory-policy noeviction`.** One counter per topic ever published stays
  for good (the counters never expire).
- A `Last-Event-ID` forged above the counter takes the restart branch on purpose: it replays at
  most 100 of the topic's retained messages to that client (messages its stream token already lets
  it read) and logs one `Warn` per such reconnect.
- There is no notification path: readers poll on the server's tick.
- An empty hash tag (an empty prefix and a topic that is empty or starts with `}`) gives
  `CROSSSLOT` on a cluster.
- Fan-out is best-effort, as for every `PubSub` (see `vein.cable`).

## Personal data

Live-update messages and channel broadcasts can hold personal data (rendered markup, a channel's
JSON). Retention: `retention` (24 hours; a generated app's `cable.retention_hours`, 1 to 87,600) as
the set's `PEXPIRE`, refreshed on every publish, and the newest 1,000 a topic. Deletion path: the
server's expiry of the set and the trim on every publish. The `:seq` counters hold no message
content and never expire.
