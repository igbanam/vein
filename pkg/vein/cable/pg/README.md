# vein.cable.pg

## Purpose

`vein.cable.PubSub` on PostgreSQL with `LISTEN`/`NOTIFY`: live updates and channel broadcasts
shared by every worker process and host of a PostgreSQL app, in the table `PubSub.Db` uses
(`vein_cable_messages`), without the skipped messages `PubSub.Db` can have on PostgreSQL.
Generated PostgreSQL full apps provide it. The contract is section 20 of
`docs/design/2026-12-24-vein-contracts.md`.

## Seams

- `pub layer vein.cable.pg.PubSub(config: vein.cable.pg.Config, pool: sql.pg.Pool):
  vein.cable.PubSub`, needing `sql.Db`, `sql.pg.Pg`, `std.sys.Net`, `std.sys.Dns`, `std.sys.Poll`,
  `std.sys.Clock`, `std.sys.Random`, `std.sys.TlsRoots` and `std.Log`. The `pool` is where its one
  listening connection is leased from, for the layer's life.
- `Config { channel = "vein_cable", retention = 24 hours }`.

## Guarantees

- **No skipped message within a topic.** A publish stores the message (`vein.cable.store_message`)
  in a transaction holding the topic's `pg_advisory_xact_lock`, so a topic's ids commit in order;
  the `NOTIFY` goes after the commit. A failed `NOTIFY` logs `Warn` (`op: "notify"`) and the
  message stays.
- A lost notification delays a message by about a second, never loses it: `poll` reads a topic
  when it was notified, is new, was asked for from behind, filled a page, or was last read a
  second or more ago. The first `poll` or `head` of each pump pass takes, without waiting, at most
  1,000 notifications.
- After each insert the topic's rows behind its newest 1,000 are deleted, inside the publish's own
  transaction: a failed cap logs `Warn` (`op: "cap"`), the commit fails, and the publish fails
  `Backend` with nothing stored. Every 100th publish also trims rows older than
  `Config.retention` (run on PostgreSQL 15 and 19, `vein-pg cable.retention`).
- A failed attempt to listen logs `Warn` (`op: "listen"`) and is retried 5 s after it returned,
  doubling to 60 s, reset once listening works; with no free connection in the pool no attempt is
  made. Measured on PostgreSQL 15 and 19: a restarted server refused connects at once and listening
  resumed within one back-off window of the server answering; a notification took 0 to 15 ms.
- A topic in a log line is its first 64 bytes, every byte outside printable ASCII written `?`.

## Limits

- **A PostgreSQL server that stops answering stalls every process that reads from it** (rulings
  L-db-hang-limit and L-db-hang-scope). When the server is paused, or a network drops its
  packets, a query waits until the server answers: Blood 0.0.25's `pg` has no read deadline. The
  serving worker that runs the query answers nothing meanwhile, so every request that worker would
  answer waits, `/up` and the mail relay's route included. `jobs work` (inbound mail's routing
  jobs with it), `jobs schedule`, `jobs relay`, `db migrate` and `serve --prepare` stop where they
  are too. While a page follows a live update the cable's pump reads the database on every tick,
  so the server's stall begins at once; otherwise it begins with the first request that reads the
  database. It ends the moment the server answers again. A server that refuses or drops
  connections (stopped) is not affected: `/up` stays fast and a request that needs the database
  fails once the connect fails. Filed upstream as https://github.com/anomalyco/blood/issues/10933.
- Measured on PostgreSQL 15.20 with one worker: under `docker pause` `/up` timed out with a stream
  open, and also with none once a request read the database; it answered in under a millisecond
  after the unpause. Under `docker stop` (96 s) `/up` answered 200 every time (slowest 11 ms),
  `/posts` failed 500 at once, and the cable wrote 6 `poll` warnings (`failures` 1, 50, 100, 200,
  400, then 205 at recovery; `vein.cable`'s rate limit) and 6 `listen` warnings (the back-off
  below).
- While PostgreSQL cannot be reached, one attempt to listen per back-off window waits inside the
  server tick until the pool's connect timeout (10 s with `sql.pg`'s default): give the cable a
  small pool of its own (`max_size: 1`, a short `connect_timeout`), not the app's request pool.
  Generated apps give it one connection and a 5 s connect timeout. That bound was measured for a
  server that refuses or closes connections; one that accepts the connection and then does not
  answer (paused) may stall the connect past it (not measured; the limit above).
- **Inside a caller's transaction** (`sql.InTx`) a publish is a savepoint and the topic's lock is
  held until the caller commits: other publishers on the topic wait, two transactions publishing on
  two topics in opposite orders can deadlock, and the `NOTIFY` goes before the caller's commit, so
  the message reaches readers about a second later, by the sweep. Publish after the commit.
- **A publish waits for its topic's lock with no time limit** (ruling L-lock-wait): while another
  transaction holds the topic's lock, a publish waits until it commits or rolls back. No
  `lock_timeout` is set, because inside a caller's transaction `SET LOCAL` would change the
  caller's own. A publisher on a request path can wait on a long transaction that published on
  the same topic.
- The 100th publish's retry without the trim follows any failure, so a commit whose reply was lost
  stores the message twice (not reproduced).
- Catch-up from `Last-Event-ID` reaches at most a topic's newest 1,000 messages.
- Fan-out is best-effort, as for every `PubSub` (see `vein.cable`).

## Personal data

Live-update messages and channel broadcasts (rendered markup, a channel's JSON) are rows of
`vein_cable_messages`. Retention: `Config.retention` (24 hours; a generated app's
`cable.retention_hours`, 1 to 87,600) and the newest 1,000 a topic. Deletion path: the trim on
every 100th publish (rows older than the retention, in batches of 500) and the cap on every publish
(`store_message`). Database backups keep rows until the backups expire.
