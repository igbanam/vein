# WP-34c: `vein.cable.pg` and `vein.cable.redis` (wave 3 Task 11)

Branch `w3/wp-34c`, cut from `wave-3` at 3b33617. Brief `plans/wp/briefs/WP-34c-brief.md`.

## Read

`AGENTS.md`; `plans/wp/briefs/COMMON.md` (Wave 3 conventions); the brief; STATUS row WP-34;
ledger "Wave 2d", "Wave 3 (lead)" (W3-6, PF-10, PF-11, PF-12, PF-21, PF-26, Task 2 and Task 4
records, 34a-cost, 36-pool); design 9.13, 10.4; contracts 1 (`vein.cable.pg`,
`vein.cable.redis` rows), 20, 25; `pkg/vein/cable/db.blood` (the PF-11 functions);
`pkg/vein/cache/redis/wire.blood` and `store.blood` (the `Wire` shape, PF-10). Upstream read
with `blood show` at 0.0.23: `sql.pg.Pg`, `sql.pg.Pool`, `sql.pg.Lease`, `pg.Conn.listen`,
`poll_notification`, `dropped_notifications`, `sql.tx_write`, `sql.InTx`, `sql.Recorder`,
`redis.Client`, `redis.Value`, `redis.Config`, `redis.Limits`.

## Scope

- `pkg/vein/cable/pg/`: `pubsub.blood` (`PubSub.Pg`), `wire.blood` (private `Wire`: the
  listening lease and `NOTIFY`), tests, `fuzz_tests.blood` for the notification reader.
- `pkg/vein/cable/redis/`: `pubsub.blood` (`PubSub.Redis`), `wire.blood` (private `Wire`, the
  shape of `vein.cache.redis`'s), tests, `fuzz_tests.blood` for the reply readers.
- Not touched: `pkg/vein/cable` core (Task 2), `vein.cache.redis` (Task 4).

## Rulings

(Filled in as the work proceeds; each is `Ruling: what — why — cost if wrong`.)
