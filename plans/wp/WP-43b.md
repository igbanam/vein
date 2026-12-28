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
