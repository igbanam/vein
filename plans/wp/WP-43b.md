# WP-43b: clean-up and retention in the packages (wave 4, Task 8)

Branch `w4/wp-43b` from `wave-4` 8dbe3c6. Brief: `plans/wp/briefs/WP-43b-brief.md` with both addenda;
the lead's dispatch added L-pending-age (`vein.mailbox.expire_pending`), rich text onto
`vein.storage.find`, and every new or changed PostgreSQL statement run by `tools/vein-pg` on
PostgreSQL 19 and 15.

## Rulings

- Ruling 43b-condition: "nothing refers to a blob" is one condition, written the same way in
  `sweep_unattached`'s select and in `purge_if_unattached`'s delete: no attachment names the blob
  or one of its variants, and no variant record makes it another blob's variant (its own
  failed-preview record, `variant_id` = itself, does not count) — why: a blob whose variant is
  attached (a thumbnail attached on its own) must not lose that variant with it, and a variant
  of a kept blob must stay; a select broader than the delete would let stuck candidates fill the
  limit — cost if wrong: a blob held only through a variant's attachment is kept until that
  attachment goes.
- Ruling 43b-lock: on PostgreSQL `purge_if_unattached` locks the blob's row and its variants'
  rows (`SELECT ... FOR UPDATE`) before the guarded delete, in the same write transaction (READ
  COMMITTED) — why: an attachment insert holds a key-share lock on the blob row; without the lock
  the guarded delete reads its snapshot (no attachment yet), waits for that lock, then deletes,
  and `vein_attachments`' `ON DELETE CASCADE` takes the new attachment with it; with the lock the
  delete is a new statement after the attacher committed and sees its row, or the attacher waits
  and its insert fails on the foreign key. Held on the real servers by `vein-pg`
  (`storage.sweep_race`) — cost if wrong: one more statement per purged blob on PostgreSQL.
- Ruling 43b-bytes-in-tx: `purge_if_unattached` removes the bytes inside its write transaction,
  after the rows are deleted and before the commit; a failed removal rolls the rows back — why:
  rows without bytes are found again by the next sweep, bytes without a row are not (no store
  lists its keys); an S3 outage during the nightly sweep would otherwise leave every swept
  blob's bytes behind with no deletion path (DE-2) — cost if wrong: on SQLite the database's write
  lock is held while `Blobs` removes the bytes (with S3, up to its retries' 90 s per blob); a
  commit that fails after the bytes went leaves a byte-less unattached row (removed by the next
  sweep; if another transaction attaches it in that window, that attachment points at no bytes,
  the same outcome as a direct upload never finished).
- Ruling 43b-sqlite-forms: the statements use only forms `sql.sqlite` 0.0.25 runs. A correlated
  subquery that joins (`... JOIN vein_attachments va ON ... WHERE r.blob_id = b.id`) or compares
  an outer column with `<>` (`p.blob_id <> b.id`) fails there with `sql.Error.Usage` (probed;
  `p.blob_id <> p.variant_id` and `r.variant_id IN (SELECT va.blob_id FROM vein_attachments va)`
  run) — why: the package's tests run on `sql.sqlite` — cost if wrong: the `IN` reads
  `vein_attachments` whole per candidate; PostgreSQL plans it as a hashed subplan. Upstream
  finding for `plans/upstream.md` (the lead's).
- Ruling 43b-tmp-names: `sweep_disk_tmp` enters only folders the listing calls folders whose
  name is two of `[a-z0-9]`, two levels deep, and removes only regular files (by the listing and
  by `lstat`) named `<28-character key>.<1 to 20 digits>.tmp` — exactly what `Blobs.Disk.put`
  writes — why: L-tmp ("any file not ending `.tmp` stays; a path that leaves the root is never
  followed"); a stricter name also keeps a user's own `notes.tmp` — cost if wrong: a `.tmp` file
  of another shape is never removed.
- Ruling 43b-tmp-fails-nothing: `sweep_disk_tmp` has no `fails` (the seam L-tmp gave); a folder or
  file it cannot read, stat or remove is skipped and not counted — cost if wrong: a permission
  problem is silent; the generated job logs the count, and a count stuck at 0 is the only sign.
- Ruling 43b-orphan-bytes: bytes with no row (a `store` whose insert failed and whose best-effort
  removal failed too, a commit of `purge` whose byte removal then failed) are not found by any
  sweep: no `Blobs` operation lists keys, and L-tmp keeps the service as it is — why: a listing
  operation is a seam change on every layer, S3 included — cost if wrong: such bytes stay; each
  path that can make them reports its failure. `purge_if_unattached` itself never makes them.
- Ruling 43b-expire: `vein.mailbox.expire_pending` is one `UPDATE ... SET state = failed,
  settled_at = now WHERE state = pending AND id IN (SELECT id ... WHERE state = pending AND
  received_at < cutoff ORDER BY received_at, id LIMIT 500)`; the outer `state = pending` is what
  PostgreSQL re-reads on a row a job settled while the update waited for it (held by `vein-pg`
  `mailbox.expire_pending`; removing it there makes the job's `delivered` become `failed`), the
  inner one keeps settled rows from taking the 500 places — why: L-pending-age, without a lost
  update (DS-2) — cost if wrong: none known; `received_at` has no index, so the select reads the
  pending rows in full once a night.
- Ruling 43b-store-message: `vein.cable.store_message` gains a last parameter `config: Config =
  Config {}`; existing calls compile unchanged and keep 24 hours — why: L-cable-config's "additive",
  and the shared step stays one function (PF-11) — cost if wrong: one more parameter on a public
  function.
- Ruling 43b-memory-with: `PubSub.MemoryWith(config)` needs `std.sys.Clock` and drops stale topics
  before every 100th publish (as `PubSub.Db` trims), keeping one wall time per topic; `PubSub.Memory`
  is unchanged and still never drops a topic (H16 is closed for apps that switch to `MemoryWith`) —
  why: L-cable-config keeps `PubSub.Memory` exactly as it is, and it has no clock — cost if wrong:
  one pass over the topics every 100th publish.
- Ruling 43b-pg-pass: "once per `poll`, not per topic" (H18) is read as once per pump pass: the
  first `poll` or `head` of a pass reads the listening connection, and a topic asked again starts
  the next pass (`pump` asks each topic once a tick), at most `TRACKED_MAX` topics a pass — why: the
  `PubSub` seam has no tick, and a clock-based throttle would change what tests with a fixed clock
  see — cost if wrong: a notification that arrives during a pass marks its topic one pass later; a
  caller polling one topic repeatedly still reads the connection each time. One test's expectation
  changed with it (`pkg/vein/cable/pg/pubsub_tests.blood`, "a thousand waiting notifications …":
  1,000 taken in the pass, not 1,500).
- Ruling 43b-redis-seq (H17): the publish script starts a missing counter one above the set's
  highest score (a counter lost alone never restarts the sequence while messages are kept); the
  poll is one `EVAL` (`POLL_SCRIPT`) that reads the counter and the range together and, when the
  counter is below the reader's cursor (both keys lost), answers `{1, range}` with the messages at
  or below the counter, all published since the restart: the reader receives them, oldest first,
  and its cursor moves into the new sequence; it skips none and reads none twice; one `Warn`
  (`op=poll error=restart`) per reader that moves. `head` stays one `GET` — why: "reset when head <
  cursor" without the counter going back for readers behind it (a write in the poll would) —
  cost if wrong: the scripts are pinned by text and the replies by the scripted wire; they were
  NOT run on a real Redis (this task's real-service run is PostgreSQL only): an open concern.
- Ruling 43b-redis-retention: the Redis adapter's retention travels in its private `Gate` state,
  set by `publish` from `config.retention` (whole milliseconds, at least 1), because Blood 0.0.25's
  test engine refuses (`layer_step`) a layer whose state is computed from its configuration —
  measured: `pubsub.redis with an unusable url …` was refused when the gate was built from the
  config — cost if wrong: one mutex step per publish. `redis/wire.blood` is unchanged.
- Ruling 43b-pop-push (H33): the adapter does not use `redis.Client.pop_push`; the comment is
  corrected: `pop_push` (0.0.23 and 0.0.25) pops without I/O, but frames reach its queue only while
  the client reads another reply on a connection that has subscribed — a notification path would
  need a subscribed RESP3 connection, a `PUBLISH` in the publish script and one command per pump
  pass — cost if wrong: one round trip per topic per poll stays (34a-cost).
- Ruling 43b-catch-up-head (parked minor a): `catch_up`'s `PubSub.head` is one of the tick's 16
  (`HEADS_PER_TICK`); with none left the stream waits in the backlog at its cursor for a later tick
  — why: the parked line; a tick now asks at most 16 heads in all — cost if wrong: a resuming
  stream on a busy tick rejoins one tick later.
- Ruling 43b-socket-rate (parked minor b, closed with a reason): a socket past its 64 messages a
  second is not read until its second ends, so its pings and close frames wait up to a second;
  kept — why: the wait is bounded at one second, the ping interval is 3 s and `idle_ms` 60 s, so no
  live socket is closed by it, and reading control frames alone would need a frame-level reader
  split from the message budget (L6) — cost if wrong: a close from a flooding client is seen up
  to a second late.
- Ruling 43b-lint-json (parked minor c): not this task's (L-lint-json: Task 7 holds the generators).
- Parked minor d: the cache store's line over 100 columns is wrapped (`pkg/vein/cache/db/store.blood`).
- Ruling 43b-failed-still: `failed_still` selects `AND digest LIKE $pattern` with `pattern =
  "preview:still:failed:%"` (bound; the prefix holds no `_` or `%`), so a record of a blob as its
  own variant means a failed still only by its digest (rr-park-1 made explicit) — cost if wrong:
  none; the forgetting `DELETE` is unchanged.
- S3 signing keys: the comment in `pkg/vein/storage/s3/sigv4.blood` now says nothing is wiped (the
  secret's copies behind `AWS4`, the four derived keys) and why (`std.crypto` is `vein.crypto`'s
  alone, and `vein.crypto` wipes only a `MasterKey`).
- Rich text: `pkg/vein/richtext` reads blobs through `vein.storage.find`; its `select_blob_sql`
  is gone; behaviour and its recorded statements are unchanged (the text is the same).

## Fix round 1 (lead rulings L-sweep-continue, L-grace-floor, L-sweep-lock)

- `sweep_unattached` answers `Swept { removed, kept, failed }` and goes on past a blob it cannot
  remove; three failures in a row stop the call; it fails only when the batch cannot be read.
  `sweep_disk_tmp` answers the same shape (a folder it cannot list or a file it cannot stat or
  remove is `failed`; a too-young `.tmp` file is `kept`; a missing root is nothing to do).
- Ruling 43b-held: a purge refused by a foreign key means a reference holds the blob: `kept`. That
  is `ForeignKeyViolation`, and also `Constraint`: `sql.pg` reads PostgreSQL 18's and 19's refusal
  by an `ON DELETE RESTRICT` key (SQLSTATE 23001; the default of Vein's migrations) as
  `Constraint` (`plans/upstream.md`, ruling 3A-restrict), and a `DELETE` from `vein_blobs` meets no
  check or unique constraint — why: without it every RESTRICT-held blob would be `failed` on
  PostgreSQL 19 nightly (measured: `storage.held_by_foreign_key` answered `{1, 1, 1}` on 19 with the
  arm removed) — cost if wrong: a real constraint failure on that delete would be read as held.
- Ruling 43b-held-limit: withdrawn; replaced by the lead's ruling L-sweep-cursor (fix round 2):
  `sweep_unattached(older_than, limit = 500, after = 0)` examines at most `limit` candidates with
  `id > after` and answers `last` (the highest id examined, or `after`) and `examined`; a caller
  walks the table with `after = last` while `examined == limit`, so held blobs are walked past.
- Fix round 2: a foreign key refusing at the commit (a `DEFERRABLE INITIALLY DEFERRED` key, after
  the bytes were removed) makes `purge_if_unattached` fail `Database(Transaction)`, counted
  `failed` by the sweep, not `kept`; the doc says the row comes back without its bytes.
- Grace floors: `sweep_unattached` reads `older_than` below two hours as two hours
  (`MIN_GRACE_NS`, held to at least twice `uploads.blood`'s `UPLOAD_SECONDS` by a test);
  `vein.mailbox.sweep` and `expire_pending` read a retention below one day as one day
  (`MIN_RETENTION_NS`). `tools/vein-pg` checks date their rows back instead of waiting.
- `purge_if_unattached` on PostgreSQL: `SET LOCAL lock_timeout = '5s'`, then `SELECT id FROM
  vein_blobs WHERE id = $1 FOR UPDATE`, then the variants' rows `… WHERE id IN (SELECT variant_id
  …) ORDER BY id FOR UPDATE` (a variant recorded while the first lock waited is seen). `sql.pg`
  runs `SET LOCAL` as a plain statement inside the write transaction (no API of its own; pinned
  as text). A writer holding its transaction past 5 s makes that blob `failed` (measured: the
  sweep answered after about 5 s; with the `SET LOCAL` removed it waited 6.9 s and answered
  `kept`). Not mutation-checked: the split of the two lock statements (no deterministic race for
  a variant recorded during the wait).
- Not changed: the costs of L-sweep-lock are stated in the doc comments.

### The real-Redis runner (repeatable, by hand; fix round 1, 2026-12-28)

Run on Redis 7.4.12 (`redis:7`, Docker Hub), loopback, removed afterwards. The client speaks
RESP3 (`CLIENT LIST`: `resp=3`, one `HELLO`); inside the scripts `redis.call` answers are RESP2
tables, which the adapter reads.

```sh
export PATH=$HOME/.blood/toolchains/v0.0.25:$PATH
T=<a scratch folder outside the checkout>
mkdir -p $T/ws/pkg/vein $T/ws/app $T/stores
cp -R pkg/vein/cable pkg/vein/crypto $T/ws/pkg/vein/       # from the worktree root
rm -rf $T/ws/pkg/vein/cable/pg $T/ws/pkg/vein/cable/conformance $T/ws/pkg/vein/cable/js
find $T/ws -name '*_tests.blood' -delete
# write $T/ws/workspace.blood, $T/ws/app/package.blood, $T/ws/app/main.blood from below
export BLOOD_DB=$T/stores/r
cd $T/ws && blood pkg lock && blood build --db $BLOOD_DB cablerun.main -o $T/cablerun
docker run -d --rm --name vein-w4-redis -p 127.0.0.1:6392:6379 redis:7
docker exec vein-w4-redis redis-cli FLUSHALL
$T/cablerun
docker stop vein-w4-redis; rm -rf $T
```

`workspace.blood`:

```blood
Workspace {
    members: ["pkg/**", "app"]
    toolchain: "0.0.25"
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
priv const CONTAINER: str = "vein-w4-redis"

priv fn say(line: str) needs { std.sys.Stdio } {
    let _ = try std.sys.Stdio.write_out("$line\n")
}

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

priv fn cli(args: [str]) -> str needs { std.sys.Process } {
    let argv: Vec<str> = ["exec", CONTAINER.clone(), "redis-cli"]
    for a in args { argv.push(a.clone()) }
    let ran: Option<std.sys.Output> = try std.sys.Process.run(std.sys.Command { program: "/usr/local/bin/docker", args: argv, cwd: "", stdout: .Capture, stderr: .Null, timeout_ns: 10_000_000_000 })
    match ran {
        .Some(o) => std.text.trim(o.stdout).replace("\n", " | "),
        .None => "<cli failed>",
    }
}

priv fn polled(topic: str, cursor: u64) -> str needs { vein.cable.PubSub } {
    let out: Vec<vein.cable.Polled> = []
    let next = match try vein.cable.PubSub.poll(topic, cursor, mut out) {
        .Ok(n) => "$n",
        .Err(_) => "err",
    }
    let items = ""
    for p in out {
        if !items.is_empty() { items.push(",") }
        items.push("${p.id}:${std.text.from_utf8_lossy(p.payload)}")
    }
    "[$items] next $next"
}

priv fn head(topic: str) -> str needs { vein.cable.PubSub } {
    match try vein.cable.PubSub.head(topic) {
        .Ok(n) => "$n",
        .Err(_) => "err",
    }
}

priv fn publish(topic: str, text: str) needs { vein.cable.PubSub, std.sys.Stdio } {
    if (try vein.cable.PubSub.publish(topic, std.bytes.of_str(text))).is_err() { say("publish $text failed") }
}

pub fn main() {
    provide { std.sys.Host, Print.Log } {
        provide { vein.cable.redis.PubSub(vein.cable.redis.Config { url: std.Redacted.new(URL.clone()), retention: std.time.seconds(3_600) }) } {
            for i in 1u64..6 { publish("posts", "m$i") }
            say("1 head posts: ${head("posts")}")
            say("1 poll posts from 0: ${polled("posts", 0)}")
            say("1 poll posts from 3: ${polled("posts", 3)}")
            say("1 client protocol: ${cli(["CLIENT", "LIST"])}")
            say("1 PTTL set (retention 1 h): ${cli(["PTTL", "{vein:cable:posts}"])}")
            say("1 PTTL counter: ${cli(["PTTL", "{vein:cable:posts}:seq"])}")
            say("2 DEL counter: ${cli(["DEL", "{vein:cable:posts}:seq"])}")
            publish("posts", "m6")
            say("2 GET counter: ${cli(["GET", "{vein:cable:posts}:seq"])}")
            say("2 poll posts from 5: ${polled("posts", 5)}")
            say("2 head posts: ${head("posts")}")
            say("3 DEL both: ${cli(["DEL", "{vein:cable:posts}", "{vein:cable:posts}:seq"])}")
            say("3 poll posts from 6 (nothing published yet): ${polled("posts", 6)}")
            publish("posts", "r1")
            publish("posts", "r2")
            say("3 head posts: ${head("posts")}")
            say("3 poll posts from 6 (ahead of the counter): ${polled("posts", 6)}")
            say("3 poll posts from 2: ${polled("posts", 2)}")
            publish("posts", "r3")
            say("3 poll posts from 2 after r3: ${polled("posts", 2)}")
            say("4 poll posts from 999999: ${polled("posts", 999_999)}")
            say("4 commandstats: ${cli(["INFO", "commandstats"])}")
        }
    }
}
```

Recorded output (2026-12-28; `CLIENT LIST` shortened to the protocol field):

```
1 head posts: 5
1 poll posts from 0: [1:m1,2:m2,3:m3,4:m4,5:m5] next 5
1 poll posts from 3: [4:m4,5:m5] next 5
1 client protocol: … cmd=eval … resp=3   (the adapter's connection; redis-cli's own is resp=2)
1 PTTL set (retention 1 h): 3599939
1 PTTL counter: -1
2 DEL counter: 1
2 GET counter: 6                          (reseeded one above the set's highest, 5)
2 poll posts from 5: [6:m6] next 6
2 head posts: 6
3 DEL both: 2
3 poll posts from 6 (nothing published yet): [] next 6
3 head posts: 2
LOG Level.Warn vein.cable cable backend failed op=poll store=redis error=restart
3 poll posts from 6 (ahead of the counter): [1:r1,2:r2] next 2
3 poll posts from 2: [] next 2
3 poll posts from 2 after r3: [3:r3] next 3
LOG Level.Warn vein.cable cable backend failed op=poll store=redis error=restart
4 poll posts from 999999: [1:r1,2:r2,3:r3] next 3     (a forged cursor: the retained messages, once)
```

`commandstats`: `eval` 17, `exists` 9, `incr` 6, `zrange` 3 (one reseed each time the counter
was missing: the first publish, after `DEL counter`, after `DEL both`), `set` 3, `zadd` 9,
`zremrangebyrank` 9, `pexpire` 9, `zrangebyscore` 8, `get` 12, `del` 2 and `flushall` 1 (typed),
no failed or rejected call.
