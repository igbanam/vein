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
  listening lease and `NOTIFY`), `pubsub_tests.blood`, `fuzz_tests.blood` (the notification
  reader).
- `pkg/vein/cable/redis/`: `pubsub.blood` (`PubSub.Redis`), `wire.blood` (private `Wire`, the
  shape of `vein.cache.redis`'s), `pubsub_tests.blood`, `fuzz_tests.blood` (the reply readers).
- Not touched: `pkg/vein/cable` core (Task 2), `vein.cache.redis` (Task 4). The two `// WP-34
  adds …` comment lines in `pg/config.blood` and `redis/config.blood` are gone (the layers are
  declared); `pkg/vein/cable/pubsub.blood`'s comment line is Task 2's and stays.

## Seams

- `pub layer vein.cable.PubSub.Pg(config: vein.cable.pg.Config, pool: sql.pg.Pool): vein.cable.PubSub needs { sql.Db, sql.pg.Pg, std.sys.Net, std.sys.Dns, std.sys.Poll, std.sys.Clock, std.sys.Random, std.sys.TlsRoots, std.Log }`
- `pub layer vein.cable.PubSub.Redis(config: vein.cable.redis.Config): vein.cable.PubSub needs { std.sys.Net, std.sys.Dns, std.sys.Poll, std.sys.Clock, std.sys.Random, std.sys.TlsRoots, std.Log }`

## Rulings

- Ruling 34c-pool (seam, under PF-12): `PubSub.Pg` takes the pool as a second layer argument, `PubSub.Pg(config, pool: sql.pg.Pool)` — `sql.pg.Pool` is a struct, not a service (`blood show sql.pg.Pool`), so it cannot be a `needs` entry, and `sql.Db`/`sql.pg.Pg` offer no way to lease a dedicated connection; `Config` stays `{ channel }`. An app writes `let pool = sql.pg.Pool.open_url(...)?` and `provide { sql.pg.Pooled(pool), vein.cable.PubSub.Pg(vein.cable.pg.Config {}, pool) }` — cost if wrong: a layer signature the lead must record in contracts 20; one more argument in a PostgreSQL app's `provide`.
- Ruling 34c-order: `PubSub.Pg.publish` runs `store_message` inside `sql.tx_write` under `provide { sql.InTx(t.id()) }`, after `SELECT pg_advisory_xact_lock($key)` with a per-topic key (the ASCII `vein` in the high 32 bits, the topic's 32-bit FNV-1a hash in the low ones) — per topic the ids then commit in id order, which closes the gap W3-6 documents for `PubSub.Db` on PostgreSQL ("use `PubSub.Pg` there"); a cursor of ids alone, as the brief describes it, would have the same gap. The SQL is new (a lock), not a copy of the PF-11 statements; it is pinned under both `sql.Recorder` dialects — cost if wrong: publishes to one topic serialize on the lock (one short transaction each); two topics with one hash share a lock; a real-server check is WP-3A's.
- Ruling 34c-trim: on the 100th publish the trim runs inside that transaction; PostgreSQL aborts a transaction at a failed statement, so `store_message`'s log-and-continue (34a-trim) cannot hold inside it. When the 100th publish's transaction fails, the message is stored once more without the trim (`publishes = 0`); any other failed publish fails `Backend` and is not retried — keeps 34a-trim's promise (a failed trim never fails a broadcast) — cost if wrong: a commit whose outcome was lost could store the message twice (duplicates are tolerated, 34a-refused).
- Ruling 34c-precheck: `PubSub.Pg` and `PubSub.Redis` check the 512-byte topic and 64 KiB payload limits themselves (`check_message` is private to `vein.cable`), before the transaction or the command. W3-6's 7,000-byte `NOTIFY` rule is held by the 512-byte limit (a 7,001-byte topic is `TooLarge`, pinned) and has no code of its own — without the precheck an oversize message would fail inside the transaction as `Backend` — cost if wrong: the limits are written in three places (contracts 20 states them).
- Ruling 34c-notify: a failed `NOTIFY` logs `Warn` (`op: "notify"`) and the publish succeeds — the message is stored, and the sweep delivers it — cost if wrong: a delay of up to one second for that message.
- Ruling 34c-sweep (34a-cost): `PubSub.Pg.poll` reads the table only when the topic is new to the layer, was notified, is asked for from behind the highest id the layer read, filled a page last time, was last read a second or more ago, or nothing listens; otherwise it answers the cursor with no query. So a quiet topic costs one indexed query a second instead of one per 100 ms tick, and a lost notification delays a message by at most about a second, never loses it (W3-6). The brief's "a lost notification still delivered on the next poll" is pinned as "… on the next poll after the sweep" — cost if wrong: one second of latency on a lost `NOTIFY`.
- Ruling 34c-relisten (lead; replaces 34c-listen): the `pump` tick must not stall in a loop. The listening lease is opened lazily by the first `poll` or `head`. After a failed attempt, `tried_at` is stamped when the attempt returns (a fresh `Clock.now`), and the next attempt waits 5 s, doubling after each further failure to a 60 s cap, reset once listening works (a lost connection is retried at once). Before acquiring, `Pool.stats` is read: with no idle connection and `in_use >= max_size` the attempt is skipped and counts as failed (`acquire` would wait out `DEFAULT_ACQUIRE_TIMEOUT_MS`, 5,000 ms). `PubSub.Pg`'s doc tells apps to pass it its own small pool (`max_size: 1`, a short connect timeout). Known limit for WP-3A to measure: when PostgreSQL is down, one attempt per back-off window still waits for the connect to fail inside that tick. Unchanged: a lost connection, more than 1,000 notifications waiting in one poll, or a rise in `dropped_notifications` makes every topic be read again; notifications only mark topics already read; the board keeps at most 10,000 topics — cost if wrong: one connect-timeout stall per back-off window while PostgreSQL is down.
- Ruling 34c-redis-backoff (lead): after a failed Redis call (connection, protocol or server error), `PubSub.Redis` sends nothing for a window of 1 s, doubling after each failure that follows a window to a 30 s cap, reset by a success; inside it `publish`/`head` fail `Backend` at once and `poll` answers its cursor with nothing new (no stall per topic); one `Warn` per window. A reply of the wrong shape opens no window (the call itself worked) — cost if wrong: up to 30 s of silence after Redis recovers.
- Ruling 34c-hashtag (lead minor): a topic's keys are `{<prefix><topic>}` and `{<prefix><topic>}:seq`, a Redis Cluster hash tag, so the one-script publish touches one slot. Cluster hashes the text between the first `{` and the first `}` after it; the counter key begins with the set key, so both hash the same text whatever braces the prefix or topic hold — cost if wrong: keys written by the first version of this branch (never released) are not read.
- Ruling 34c-poller (lead minor): notifications are read by one caller at a time (`pump`); `lease_next` answers "busy" (`.None`, no notification now) when the slot is empty, since a failed `listen` leaves the layer not listening and `next_note` is called only while it listens — an empty slot then means another caller has the lease out, never a lost connection — cost if wrong: a concurrent caller takes no notification that time; the next poll does.
- Ruling 34c-logtopic (lead minor): a log line names a topic by its first 64 bytes, every byte outside printable ASCII (0x20–0x7E) written `?` — cost if wrong: none.
- Ruling 34c-member: `PubSub.Redis` stores each message as `<sequence>:<payload>` (a sorted set keeps one copy of equal members, so two equal payloads would collapse) and reads the cursor from that prefix, never from the floating-point score; the score (requested `WITHSCORES` as the brief fixes) is only checked to be a number. RESP3 (`[member, score]` pairs, the client's default) and RESP2 (flat) replies are both read — cost if wrong: none.
- Ruling 34c-counter: `PEXPIRE` 24 h applies to the sorted set only; the `:seq` counter never expires — an expired counter would restart the topic's sequence at 1, and a reader (or `pump`'s cursor) past it would miss messages until the sequence caught up — cost if wrong: one small key per topic ever published; eviction or `FLUSHDB` still resets it (documented).
- Ruling 34c-redis-cost (34a-cost): `PubSub.Redis.poll` stays one `ZRANGEBYSCORE` round trip per call (in memory, no SQL); there is no pub/sub dirty path, because `redis.Client` 0.0.23 has no read of pushed messages that never waits (`next_push` waits up to its read timeout, `pop_push` reads no socket) — cost if wrong: one round trip per listened topic per tick.
- Ruling 34c-reply: a Redis reply of the wrong shape (no sequence prefix, a sequence at or below the cursor or out of order, more than 100 members, a non-numeric score, a counter that is not a decimal `u64`, a publish answered with 0 or non-integer) fails `Backend` with a `Warn` naming a fixed kind; replies are decoded under depth 4, 256 elements, 65,600-byte strings, 8 MiB frames — cost if wrong: none.
- Ruling 34c-tdd: implementation for each layer was written before its tests (as Task 4 did for `Store.Redis`); every guard was then watched failing by mutation (below) — cost if wrong: none found.

## Mutations (guard removed → test failed → restored)

| Mutation | Failing tests |
|---|---|
| Pg: no advisory lock | "publish stores … first takes the topic's lock", "publish locks the key of its topic", "a failed lock …", "a failed insert rolls …", "the 100th publish trims …", "when the 100th publish's transaction fails …", "a failed publish that is not a trim publish …" |
| Pg: no sweep | "a lost notification still delivers the message on the next poll after the sweep" |
| Pg: no `cursor < known` | "a poll from behind what was read reads the table" |
| Pg: no `dirty` | "a notification for the topic makes …", "a notification is taken once", "a poll that fills a page …" |
| Pg: no `!listening` read | "while listening fails every poll reads the table" |
| Pg: no `dropped` reset | "notifications the connection dropped make every topic read again" |
| Pg: no channel check | "a notification on another channel changes nothing" |
| Pg: no retry without trim | "when the 100th publish's transaction fails it stores once more without the trim" |
| Pg: relisten at once | "a refused listen is tried again only after five seconds", "while listening fails …" |
| Pg: lost keeps listening | "a lost listening connection makes the next poll read and listens again" |
| Pg: no flood reset | "a thousand waiting notifications …", "a flood forgets every topic …" |
| Pg: no topic cap | "the board remembers at most ten thousand topics" |
| Redis: no size check | the three `TooLarge` tests |
| Redis: no order check | "a member at or below the cursor …", "members out of order …" |
| Redis: no 100 cap | "a range of 101 messages fails backend" |
| Redis: no score check (RESP3 / RESP2) | "a score that is not a number …" / "a resp2 score that is not a number …" |
| Redis: no overflow check in `decimal` | trap in `decimal` ("head of a counter past the largest u64") |
| Redis: sequence 0 accepted | "a publish answered with sequence zero fails backend" |

Fix round 1:

| Mutation | Failing tests |
|---|---|
| Pg: `tried_at` stamped before the attempt | "a failed listen allows no new attempt until five seconds after it finished" |
| Pg: no `Pool.stats` check | "an exhausted pool is not acquired from", "an exhausted pool waits out the back-off …" |
| Pg: topic logged whole and raw | "a topic in a log line is cut to 64 bytes with unprintable bytes as question marks" |
| Pg: no doubling, no reset to 5 s | "the listen back-off doubles from five seconds to a sixty-second cap", "a successful listen resets the back-off to five seconds" |
| Redis: calls inside the window sent | "for one second after a failed call nothing is sent …", "a failure logs one warning for its whole window" |
| Redis: poll inside the window not answered empty | "a poll inside the window answers the cursor and nothing without sending" |
| Redis: server error opens no window | "a server error reply opens a window" |
| Redis: no doubling | "the window doubles from one second to a thirty-second cap" |
| Redis: no reset on success | "a successful call resets the window to one second" |
| Redis: no hash tag | "a topic's set and counter share one hash tag" and the three command-pinning tests |

A separate success-reset line in the Pg listen path was redundant (the first failure after a
success sets the wait to 5 s) and was removed.

A redundant odd-length check in the RESP2 reader survived its mutation (the missing-score
lookup refuses the same reply) and was removed.

## Real runs (owner Q7)

### Redis: recorded 2026-12-26

`docker run -d --rm --name vein-wp34c-redis -p 127.0.0.1:6392:6379 redis:7` (Redis 7.4.12, loopback),
`FLUSHALL` typed once before the run, the runner below:

```
head posts: 5
poll posts from 0: [m1,m2,m3,m4,m5] next 5
poll posts from 3: [m4,m5] next 5
poll posts from 5: 0 messages, next 5
head of a topic never published: 0
binary payload round trip: true
trim page 1: 100 messages, first t6, next 105
trim page 2: 100 messages, first t106, next 205
head trim: 1005
topic of 513 bytes: true
LOG Level.Warn vein.cable cable backend failed op=head store=redis error=protocol
first after kill: err Backend                    (redis-cli CLIENT KILL TYPE normal in between)
second after kill: 5                             (reconnected once)
two publishers: 100 messages read, last 100      (two connections alternating, 50 rounds)
LOG Level.Warn vein.cable cable backend failed op=head store=redis error=io
with no server head answers err Backend          (port 6399, nothing listening; URL with a password)
```

Afterwards: `ZCARD vein:cable:trim` = 1000; `PTTL vein:cable:trim` = 86395633 (24 h);
`PTTL vein:cable:trim:seq` = -1 (the counter never expires); `GET vein:cable:trim:seq` = 1005;
`ZRANGE vein:cable:trim 0 0 WITHSCORES` = `6:t6`, `6`; `ZCARD vein:cable:two` = 100 and its
counter 100. `INFO commandstats`: `eval` 1111 calls, `zrangebyscore` 9, `get` 4, `flushall` 1
(typed by hand), no `del`, no failed calls. No log line holds any part of a URL.

### Redis: re-run after fix round 1 (hash-tagged keys, back-off), 2026-12-26

Same container and runner (step 5 now also polls and heads inside the window, sleeps 1.1 s,
and heads again). Every line as above, except:

```
first after kill: err Backend
poll inside the window: 2, 0 messages            (cursor answered, nothing sent)
head inside the window: err Backend              (nothing sent)
head after the window: 5                         (reconnected once)
```

`ZCARD {vein:cable:trim}` = 1000; `PTTL {vein:cable:trim}` = 86398808; `PTTL
{vein:cable:trim}:seq` = -1; `GET {vein:cable:trim}:seq` = 1005; `ZRANGE {vein:cable:trim} 0 0
WITHSCORES` = `6:t6`, `6`; `ZCARD {vein:cable:two}` = 100; `KEYS vein:cable:*` empty (no
untagged key). `commandstats`: `eval` 1111, `zrangebyscore` 9, `get` 5 (the two inside-window
calls never reached the server), no `del`, no failed calls. `CLUSTER KEYSLOT` is refused by a
non-cluster server; the slot sharing follows from the tag rule.

### PostgreSQL: blocked

Stays with WP-3A (owner Q7; brief). Not run: the advisory lock, `NOTIFY`/`LISTEN` through
`sql.pg`, the lease's `poll_notification` against a server, `Query.exec` of a `SELECT` on
`sql.pg` (the lock statement), and the trim-in-transaction retry.

### The real-Redis runner (repeatable, by hand)

```sh
export PATH=$HOME/.blood/toolchains/v0.0.23:$PATH
T=$(mktemp -d)                                    # outside the checkout
mkdir -p $T/ws/pkg/vein $T/ws/app $T/stores
cp -R pkg/vein/cable pkg/vein/crypto $T/ws/pkg/vein/   # from the checkout root
rm -rf $T/ws/pkg/vein/cable/pg $T/ws/pkg/vein/cable/conformance
find $T/ws -name '*_tests.blood' -delete
# write $T/ws/workspace.blood, $T/ws/app/package.blood, $T/ws/app/main.blood from below
docker run -d --rm --name vein-wp34c-redis -p 127.0.0.1:6392:6379 redis:7
export BLOOD_DB=$T/stores/r
cd $T/ws && blood pkg lock && blood build cablerun.main -o $T/cablerun
docker exec vein-wp34c-redis redis-cli FLUSHALL
$T/cablerun                                       # expect the lines above
docker exec vein-wp34c-redis redis-cli ZCARD '{vein:cable:trim}'        # 1000
docker exec vein-wp34c-redis redis-cli PTTL '{vein:cable:trim}:seq'     # -1
docker stop vein-wp34c-redis; rm -rf $T
```

`workspace.blood`:

```blood
Workspace {
    members: ["pkg/**", "app"]
    toolchain: "0.0.23"
    grants: [
        Grant { via: ["redis", "tls"], caps: [.Fs] }
        Grant { via: ["redis", "tls.io"], caps: [.Fs, .Net] }
        Grant { via: ["sql.sqlite", "bsqlite"], caps: [.Clock, .Fs, .Stdio] }
        Grant { via: ["http", "schedule"], caps: [.Clock] }
    ]
}
```

`app/package.blood`:

```blood
Package {
    name: "cablerun"
    version: "0.1.0"
    entry: "cablerun.main"
    src: "."
    caps: [.Clock, .Fs, .Net, .Random, .Stdio, .Process, .Scheduler]
    deps: [
        Dep { name: "vein.cable", caps: [.Clock, .Fs, .Net, .Process, .Random, .Scheduler] }
        Dep { name: "vein.cable.redis", caps: [.Clock, .Fs, .Net, .Process, .Random, .Scheduler] }
    ]
}
```

`app/main.blood`:

```blood
namespace cablerun

priv const URL: str = "redis://127.0.0.1:6392"

priv fn say(line: str) needs { std.sys.Stdio } {
    let _ = try std.sys.Stdio.write_out("$line\n")
}

/// A log that prints every record.
priv layer Print.Log: std.Log needs { std.sys.Stdio } {
    fn enabled(level: std.log.Level, target: str) -> bool { true }
    fn emit(level: std.log.Level, target: str, ctx: Option<std.log.SpanContext>, msg: str, fields: [std.log.Field]) {
        let line = "LOG ${std.text.show(level)} $target $msg"
        for f in fields {
            match f {
                .Str(k, v) => line.push(" $k=$v")
                _ => {}
            }
        }
        say(line)
    }
    fn begin_span(level: std.log.Level, target: str, parent: Option<std.log.SpanContext>, name: str, fields: [std.log.Field]) -> Option<std.log.SpanOpen> { .None }
    fn end_span(move open: std.log.SpanOpen, status: std.log.SpanStatus, fields: [std.log.Field]) { let _ = open.into_parts() }
}

priv fn cli(args: [str]) needs { std.sys.Process } {
    let argv: Vec<str> = ["exec", "vein-wp34c-redis", "redis-cli"]
    for a in args { argv.push(a.clone()) }
    let _: Option<std.sys.Output> = try std.sys.Process.run(std.sys.Command { program: "/usr/local/bin/docker", args: argv, cwd: "", stdout: .Null, stderr: .Null, timeout_ns: 10_000_000_000 })
}

priv fn texts(out: [Vec<u8>]) -> str {
    let s = ""
    for b in out {
        if !s.is_empty() { s.push(",") }
        s.push(std.text.from_utf8_lossy(b))
    }
    s
}

priv fn shown(r: Result<u64, vein.cable.Error>) -> str {
    match r {
        .Ok(n) => "$n",
        .Err(.Backend) => "err Backend",
        .Err(.TooLarge) => "err TooLarge",
        .Err(_) => "err other",
    }
}

pub fn main() {
    provide { std.sys.Host, Print.Log } {
        provide { vein.cable.PubSub.Redis(vein.cable.redis.Config { url: std.Redacted.new(URL.clone()) }) } {
            // 1. Order and head.
            for i in 1u64..6 {
                if (try vein.cable.PubSub.publish("posts", std.bytes.of_str("m$i"))).is_err() { say("publish failed") }
            }
            say("head posts: ${shown(try vein.cable.PubSub.head("posts"))}")
            let out: Vec<Vec<u8>> = []
            let next = shown(try vein.cable.PubSub.poll("posts", 0, mut out))
            say("poll posts from 0: [${texts(out)}] next $next")
            let tail: Vec<Vec<u8>> = []
            let next3 = shown(try vein.cable.PubSub.poll("posts", 3, mut tail))
            say("poll posts from 3: [${texts(tail)}] next $next3")
            let none: Vec<Vec<u8>> = []
            let at_head = shown(try vein.cable.PubSub.poll("posts", 5, mut none))
            say("poll posts from 5: ${none.len()} messages, next $at_head")
            say("head of a topic never published: ${shown(try vein.cable.PubSub.head("never"))}")

            // 2. Every byte of a payload.
            let payload: Vec<u8> = [0u8, 255, 13, 10, ':', '7', ':']
            let _ = try vein.cable.PubSub.publish("bytes", payload)
            let got: Vec<Vec<u8>> = []
            let _ = try vein.cable.PubSub.poll("bytes", 0, mut got)
            say("binary payload round trip: ${got == [payload]}")

            // 3. Trimming to 1,000 and paging by 100.
            for i in 1u64..1_006 {
                let _ = try vein.cable.PubSub.publish("trim", std.bytes.of_str("t$i"))
            }
            let page: Vec<Vec<u8>> = []
            let after = (try vein.cable.PubSub.poll("trim", 0, mut page)).ok() ?? 0
            let first = match page.get_cloned(0) { .Some(b) => std.text.from_utf8_lossy(b), .None => "<none>" }
            say("trim page 1: ${page.len()} messages, first $first, next $after")
            let page2: Vec<Vec<u8>> = []
            let after2 = (try vein.cable.PubSub.poll("trim", after, mut page2)).ok() ?? 0
            let first2 = match page2.get_cloned(0) { .Some(b) => std.text.from_utf8_lossy(b), .None => "<none>" }
            say("trim page 2: ${page2.len()} messages, first $first2, next $after2")
            say("head trim: ${shown(try vein.cable.PubSub.head("trim"))}")

            // 4. Too large.
            let long = ""
            for _ in 0..513 { long.push("x") }
            say("topic of 513 bytes: ${(try vein.cable.PubSub.publish(long, std.bytes.of_str("x"))) is .Err(.TooLarge)}")

            // 5. A dropped connection: one failure, then reconnected.
            cli(["CLIENT", "KILL", "TYPE", "normal"])
            say("first after kill: ${shown(try vein.cable.PubSub.head("posts"))}")
            let quiet: Vec<Vec<u8>> = []
            say("poll inside the window: ${shown(try vein.cable.PubSub.poll("posts", 2, mut quiet))}, ${quiet.len()} messages")
            say("head inside the window: ${shown(try vein.cable.PubSub.head("posts"))}")
            std.sys.Clock.sleep(std.time.Duration { ns: 1_100_000_000 })
            say("head after the window: ${shown(try vein.cable.PubSub.head("posts"))}")
        }

        // 6. Two layers (two connections) publishing to one topic interleave without a gap.
        for round in 0u64..50 {
            provide { vein.cable.PubSub.Redis(vein.cable.redis.Config { url: std.Redacted.new(URL.clone()) }) } {
                let _ = try vein.cable.PubSub.publish("two", std.bytes.of_str("a$round"))
            }
            provide { vein.cable.PubSub.Redis(vein.cable.redis.Config { url: std.Redacted.new(URL.clone()) }) } {
                let _ = try vein.cable.PubSub.publish("two", std.bytes.of_str("b$round"))
            }
        }
        let seen = provide { vein.cable.PubSub.Redis(vein.cable.redis.Config { url: std.Redacted.new(URL.clone()) }) } {
            let all: Vec<Vec<u8>> = []
            let c: u64 = 0
            for _ in 0..3 { c = (try vein.cable.PubSub.poll("two", c, mut all)).ok() ?? c }
            (all.len(), c)
        }
        say("two publishers: ${seen.0} messages read, last ${seen.1}")

        // 7. Nothing listens: Backend and a warning.
        let down = provide { vein.cable.PubSub.Redis(vein.cable.redis.Config { url: std.Redacted.new("redis://:hunter2@127.0.0.1:6399") }) } {
            shown(try vein.cable.PubSub.head("posts"))
        }
        say("with no server head answers $down")
    }
}
```

## Contract text for the lead (contracts 20)

Replace the comment line
`// vein.cable.pg / vein.cable.redis add PubSub.Pg(config: vein.cable.pg.Config) and PubSub.Redis(config: vein.cable.redis.Config)`
with:

```blood
// vein.cable.pg (34c-pool, PF-12):
//   pub layer vein.cable.PubSub.Pg(config: vein.cable.pg.Config, pool: sql.pg.Pool): vein.cable.PubSub
//     needs { sql.Db, sql.pg.Pg, std.sys.Net, std.sys.Dns, std.sys.Poll, std.sys.Clock, std.sys.Random, std.sys.TlsRoots, std.Log }
// vein.cable.redis:
//   pub layer vein.cable.PubSub.Redis(config: vein.cable.redis.Config): vein.cable.PubSub
//     needs { std.sys.Net, std.sys.Dns, std.sys.Poll, std.sys.Clock, std.sys.Random, std.sys.TlsRoots, std.Log }
```

and in the prose after the `PubSub.Db` paragraph, replace "Task 11 gives `PubSub.Pg` the `needs` it
really uses … (PF-12)." with: "`PubSub.Pg` (WP-34c) stores with `store_message` inside a
transaction holding a per-topic `pg_advisory_xact_lock`, so per topic ids commit in order (no
skipped message), then `NOTIFY`s the topic; notifications only mark topics dirty, and a topic
with none is re-read every second, so a lost notification delays a message by about a second.
Its listening connection is leased from the `pool` argument for the layer's lifetime; give it a
small pool of its own (`max_size: 1`, a short connect timeout), not the app's request pool. A
failed attempt to listen is retried 5 s after it returned, doubling to 60 s, reset once listening
works; with no free connection in the pool (`Pool.stats`) no attempt is made. Known limit
(WP-3A measures it): while PostgreSQL is down, one attempt per back-off window waits for the
connect to fail inside the tick (34c-relisten).
`PubSub.Redis` keeps one sorted set `{<prefix><topic>}` and one never-expiring counter
`{<prefix><topic>}:seq` per topic (a Redis Cluster hash tag: one slot per topic); `publish` is
one `EVAL` (INCR, ZADD, trim to 1,000, PEXPIRE 24 h on the set); `poll` is `ZRANGEBYSCORE … LIMIT
0 100 WITHSCORES`; `head` is `GET {<prefix><topic>}:seq`. After a failed call it sends nothing
for a window of 1 s doubling to 30 s (reset by a success): `publish`/`head` fail `Backend` at
once and `poll` answers nothing new; one `Warn` per window (34c-redis-backoff)."
