# WP-34c brief: Task 11: `vein.cable.pg` and `vein.cable.redis` (WP-34c)

Task 11 of `docs/superpowers/plans/2026-12-26-vein-wave-3.md` (the lead gives you the task text). Branch `w3/wp-34c-adapters`, worktree `../vein.worktrees/wp-34c-adapters`, cut from `wave-3` (prefix `w3`). Merged `--no-ff` by the lead. Slot 3, last of 6 → 5 → 4 → 10 → 11; also after Task 2.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 3 conventions").
2. This brief.
3. Your row in `plans/STATUS.md`: WP-34.
4. `plans/wp/ledger.md`: "Wave 2d" and "Wave 3 (lead)".
5. `docs/design/2026-12-24-vein-design.md`: 9.13, 10.4.
6. `docs/design/2026-12-24-vein-contracts.md`: 20 (incl. the two public functions Task 2 added, PF-11), 1 (the `vein.cable.pg`, `vein.cable.redis` rows), 25 (`redis`, `sql.pg`).
7. `docs/design/2026-12-24-vein-work-packages.md`: WP-34 row.
8. Your note `plans/wp/WP-34c.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## Scope and paths

- Create: `pkg/vein/cable/pg/pubsub.blood`, `pg/wire.blood`; `pkg/vein/cable/redis/pubsub.blood`, `redis/wire.blood`; tests and conformance beside each, including `fuzz_tests.blood` for the notification reader and the Redis reply reader.
- Not yours: `pkg/vein/cable` core (Task 2), the WebSocket files (Task 13), `vein.cache.redis` (Task 4; its `Wire` is separate, PF-10).
- `PubSub.Pg` and `PubSub.Redis` are undeclared pending layers on the trunk; you declare them.

## Dependencies

After Task 2 (`PubSub.Db`'s two public functions, the `vein_cable_messages` table, `PubSub`'s service). Task 4 sets the `Wire.Live`/`Wire.Script` shape you follow (PF-10), so read it if it has merged; otherwise follow the shape in the plan's Task 4 and say so in the note.

## Rulings that bind this task

- **PF-10**: `vein.cable.redis` keeps its own private `Wire` (`Wire.Live(config)` over `redis.Client`, `Wire.Script` for tests); contracts 1 has no edge between the cache and cable Redis packages, and a shared package would be a new seam.
- **PF-11**: `PubSub.Pg` calls Task 2's two public functions for its store and read steps; it copies no SQL.
- **PF-12**: you give `PubSub.Pg` the `needs` it really uses (for example `sql.pg.Pool` for the listening lease), and update contracts 20's comment line (list it in the note for the lead). The plan's needs line cannot compile as written.
- **PF-26**: the notification reader and the Redis reply reader get a `fuzz:` test and an explicit large-input test.
- **PF-21**: tests go through each private `Wire` with scripted replies; recorded statements and commands; no port. The real runs follow Q7: Redis in a local container bound to loopback (`redis:7`), recorded or blocked; PostgreSQL stays with WP-3A.
- **W3-6** is the contract for the table and the cursor; a lost NOTIFY delays but never loses a message (notifications only mark topics dirty). `PubSub.Pg.publish` stores as `PubSub.Db` does (same table) then `sql.pg.Pg.notify(config.channel, <topic>)`; a topic over 7,000 bytes is `TooLarge`. `PubSub.Redis`: per topic one sorted set `<prefix><topic>` and one counter `<prefix><topic>:seq`; `publish` is one `EVAL` (INCR, ZADD with the new sequence as score, ZREMRANGEBYRANK keeping 1,000, PEXPIRE 24 h); `poll` is `ZRANGEBYSCORE <key> (<cursor> +inf LIMIT 0 100 WITHSCORES`; `head` is `GET …:seq`.
- Global: the Redis URL and password never appear in a log or error; read with `std.Redacted.expose` only to build `redis.Config`.

## Facts verified before planning (use, do not re-derive)

`sql.pg.Pool.acquire() -> Lease` with `pub conn: pg.Conn`; `pg.Conn.listen`, `unlisten`, `poll_notification() -> Option<Notification>`, `drain_notifications`; a package that depends on `sql.pg` but not on `pg` compiled `lease.conn.listen("vein_cable")` and `lease.conn.poll_notification()`, so no new dependency is needed. `redis.Client` is a struct (no service, no in-memory double): `connect`, `get`, `eval(script, keys, args) -> Value`, RESP `encode_*` and `decode_one` are public. `redis-server` is not installed on this machine.

## Named risks you pin

Order per topic; `head`; trimming; a lost notification still delivered on the next poll; `TooLarge`; a Redis reply of the wrong type or a hostile length never traps; the sequence and insert are atomic in the script, so readers never skip.

## STATUS hand-offs this task closes

None are on the WP-34 row beyond its dependencies. It completes the work-packages row's last clause ("then `vein.cable.pg` and `vein.cable.redis`").

## Gates and report

Global Constraints of the wave plan apply: toolchain `0.0.23` first on `PATH`; no seam change other than PF-12; no trap on a notification or a Redis reply; pending rule (no `// pending: WP-34` is left in these folders); commit by explicit paths, never push; name unlisted upstream symbols (P48; `redis` and `sql.pg` names go in the report). Gates 1 to 7. Report as in COMMON.md.
