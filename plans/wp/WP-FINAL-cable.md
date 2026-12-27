# WP-FINAL-cable: wave 3 final-review fixes, cable part (FW-cable)

Branch `w3/fw-cable` from `wave-3` at 7129930. Brief: `fixwave-brief.md`, section "FW-cable"
(rulings L1 to L6 and the minors). Report:
`.superpowers/sdd/2026-12-26-vein-wave-3/fixwave-cable-report.md`.

Files: `pkg/vein/cable/**` (with `pg/`, `redis/`, `js/`), `pkg/vein/gen/generators/channel.blood`,
`pkg/vein/gen/generators/scripts/vein_cable.blood`, `examples/blog/app/channels/**`, their tests.

## Lead rulings

- Ruling L1: per-message cursors: `PubSub.poll` answers each message with its own id; every SSE
  frame carries its own id; a refused push or a queue close resumes after the last delivered id
  (seam change, contracts 20). (lead)
- Ruling L2: catch-up turns rotate their starting topic every tick; a stream whose push was
  refused skips a turn; fairness test with 16 stuck streams. (lead)
- Ruling L3: `catch_up` confirms with `PubSub.head` when nothing came back and `after < live`;
  it stays in the backlog when the head fails (Redis back-off window). (lead)
- Ruling L4: `vein_cable.js` remembers the token it connected with; on `subscribe` and
  `turbo:load`, a different meta token closes and reopens the socket. (lead)
- Ruling L5: `Incoming` for `Message` and `Unsubscribe` carries the confirmed stream (seam
  change, contracts 20); the channel template and the blog's comments channel route by it;
  `subscribed` validates its params before building a stream name. (lead)
- Ruling L6: `pump` gets a round-robin per-tick topic budget; `PubSub.head` calls are capped per
  tick and backed off while they fail; a per-socket message rate beside the per-tick budget.
  (lead)
- Minors as the brief lists them. (lead)

## Rulings

- Ruling polled-type: `PubSub.poll` appends `vein.cable.Polled { id: u64, payload: Vec<u8> }`
  (new `pub struct` in `pubsub.blood`) and still returns the new cursor. — A named struct reads
  better at call sites than a tuple and leaves room for more fields before release. — Cost if
  wrong: one more rename of an unreleased seam.
- Ruling read-polled: `vein.cable.read_polled(topic, cursor, mut Vec<Polled>) -> u64` is the
  shared read step (`PubSub.Db`, `vein.cable.pg.PubSub`); `read_messages` keeps its signature as a
  payloads-only wrapper. — `examples/blog/app/models/post_tests.blood` (FW-examples' file) calls
  `read_messages`; keeping it avoids editing a file outside this part. — Cost if wrong: two public
  read functions where one would do; `read_messages` can go once nothing calls it.
- Ruling turbo-test: the two `PubSub.poll` calls in `pkg/vein/turbo/streams_tests.blood` were
  updated to `Vec<vein.cable.Polled>`. — The seam change breaks them at compile time and no part
  of the fix wave owns `pkg/vein/turbo`; the edit is two test lines, no behaviour. — Cost if
  wrong: the lead reassigns two test lines (reported as a concern).
- Ruling topic-budget: `pump` reads at most 64 topics per tick (`TOPICS_PER_TICK`, as
  `pump_sockets`' `STREAMS_PER_TICK`): new topics first while the tick's 16 heads last, then the
  read topics in queue order; the read ones go to the back, and when all were read the queue still
  moves on by one, so the catch-up turns start at another topic every tick (L2). — One queue gives
  both the budget and the rotation. — Cost if wrong: with more than 64 listened topics a topic
  waits `ceil(topics/64)` ticks (6.4 s at 4,096 topics) for live messages; raise the constant.
- Ruling head-backoff: heads are capped at 16 per tick (`HEADS_PER_TICK`) for the SSE pump and
  the socket pump alike (each has its own `Cursors`), and a topic or stream whose head failed waits
  2 ticks, doubling to 64 (`HEAD_BACKOFF_MAX`), counted in ticks, not time. — Counting ticks keeps
  `pump`'s `needs` unchanged (no `std.sys.Clock`); per topic, so one broken key does not delay the
  others. — Cost if wrong: a 6.4 s ceiling (at 100 ms ticks) on retries while a store is down.
- Ruling resting: a stream whose `push_to` was refused skips exactly its next turn (kept in
  `Cursors.resting`, at most 16 entries a tick). — Together with the rotation it gives the turn to
  others without starving the refused stream. — Cost if wrong: a refused stream waits one more tick.
- Ruling catch-up-head: the head that confirms an empty catch-up (L3) is not counted against the
  16 heads and its failure is not logged. — At most 16 catch-ups a tick bound it; the store logs
  its own failures (Redis once per back-off window), so logging here would repeat a `Warn` per
  stream per tick. — Cost if wrong: a quiet failure that the store's own log already names.
- Ruling socket-rate: at most 64 messages per socket per second (`TEXTS_PER_SOCKET_SECOND`, a
  one-second window starting at the first message read after the last window ended); a socket at
  its limit is not read until the window ends (backpressure, not a close). — The per-tick limit
  (32) allowed 320 a second at 100 ms ticks; 64 is ample for chat and keeps the per-tick tests.
  — Cost if wrong: a chatty legitimate page waits up to a second; raise the constant.
- Ruling confirmed-stream: `Received.Message { data, stream: Option<str> }` and
  `Received.Unsubscribe { stream: Option<str> }` (not a field on `Incoming`). — The stream exists
  only for those two; a `Subscribe` has none. — Cost if wrong: channels match `{ data, .. }`.
- Ruling blog-comments: the blog's comments channel ignores the `post` the page sends and echoes
  to the stream the subscription was confirmed with, only if it starts with `comments:`;
  `CommentSent` holds only `text` (the decoder ignores the page's extra `post`). The page module is
  unchanged. — Routing by the confirmed stream is the fix; the prefix check keeps the channel from
  writing anywhere else. — Cost if wrong: none found.
- Ruling shared-namespace: SSE topics and socket streams keep sharing one `PubSub` namespace;
  documented (`pump`, `Outgoing.Confirm`) instead of prefixing socket streams. — A prefix would
  change every existing stream name and the blog's tests for no safety gain: sockets already skip
  payloads that are not JSON objects, and the app names both. — Cost if wrong: an app that reuses
  a name sees the other kind's messages (documented).
- Ruling script-url: `vein_cable.js` keeps `socketUrl(this.path)` (it reads the tag itself) and
  `open()` stores `this.token = pageToken()` just before; both read the same tag synchronously. —
  `pkg/vein/gen/generators/scripts/files_tests.blood` (FW-web's file) pins that line. — Cost if
  wrong: none; the reads cannot differ.
- Ruling close-1006, redis-seq, pg-in-tx, pg-double-store, unrevocable-names: documented in
  `wire.blood`, `redis/pubsub.blood`, `pg/pubsub.blood` and `signed.blood` as the brief lists. —
  Docs only.

