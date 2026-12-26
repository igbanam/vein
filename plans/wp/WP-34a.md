# WP-34a: `vein.cable` core, SSE and signed streams (wave 3 Task 2)

Branch `w3/wp-34a`, cut from `wave-3` at b04ff8d. Brief `plans/wp/briefs/WP-34a-brief.md`.

## Read

AGENTS.md; `plans/wp/briefs/COMMON.md` (Wave 3 conventions); the brief; STATUS row WP-34; ledger
"Wave 2d" and "Wave 3 (lead)" (W3-1..W3-32, PF-0..PF-28, S12, S13, W3-19a); design 9.13, 7, 10.4;
contracts 20, 1, 4, 24; the Task 2 plan text; upstream `http.SseHub` (`server/sse_hub.blood`),
`http.Outcome`, `http.RequestMeta`, `http.Request`, `sql`, `vein.crypto.Keys` at 0.0.23.

## Scope

`pkg/vein/cable/`: `listeners.blood` (`Listeners.Memory`), `memory.blood` (`PubSub.Memory`),
`db.blood` (`PubSub.Db`, `schema_sql`, the PF-11 functions), `signed.blood` (`signed_stream`,
`stream_path`, the token reader), `streams.blood` (`routes`, `answer`, `forget`, `pump`), tests
beside each, `conformance/pubsub_sql_tests.blood`, `fuzz_tests.blood`.

## Rulings

- Ruling PF-11 functions: `PubSub.Db`'s steps are three `pub fn`s in `db.blood`, not two:
  `store_message(topic: str, payload: [u8], publishes: u64) -> u64 needs { sql.Db, std.sys.Clock } fails { Error }`
  (checks the limits, trims first on every 100th `publishes`, inserts, answers the new id),
  `read_messages(topic: str, cursor: u64, mut out: Vec<Vec<u8>>) -> u64 needs { sql.Db } fails { Error }`
  (at most 100 rows after `cursor`) and `newest_message_id(topic: str) -> u64 needs { sql.Db } fails { Error }`
  (the head) — `PubSub.Pg` keeps its rows in the same table, so it needs the head from it too, and
  folding the head into the read step would need a mode flag — cost if wrong: one more public
  function than PF-11 counted.
- Ruling event ids: in a batch read by one `poll`, the last frame's `id` is the batch's new cursor
  and earlier frames carry the cursor the batch started from — `PubSub.poll` answers only the
  last cursor, not one per message, so exact ids are not knowable through the seam; a client that
  drops mid-batch resumes before the batch (a duplicate, never a gap) — cost if wrong: a
  duplicate message after a mid-batch reconnect (Turbo stream actions with ids are idempotent).
- Ruling backlog: a stream in `Listeners.backlog` is taken out of the hub (`SseHub.unsubscribe`)
  for the tick, the topic's live batch is published to the others, then the stream gets at most 100
  messages after its own cursor with `push_to` and rejoins the hub (`subscribe`) once it reached the
  live cursor (or nothing more could be read); otherwise `pump` puts it back in the backlog at its
  new cursor with `Listeners.watch(conn, topic, .Some(end))` and it stays out of the hub — keeps
  order and avoids sending a live message twice; safe because `http`'s server runs `on_tick` in the
  reactor loop that runs `handle` and `on_close` (`server/app_service.blood`), so `forget` never
  interleaves with `pump` — cost if wrong: a stream more than 100 behind catches up over several
  ticks; under a publisher in another process a message published between the two polls of one
  tick can reach a resuming stream twice.
- Ruling `Listeners.watch` semantics: watching a topic the connection already watches is accepted
  and counts once; with a cursor it replaces that connection's backlog entry for the topic (the
  requeue above relies on it); a refused watch adds no backlog — the seam's doc leaves repeats open
  — cost if wrong: none outside this package.
- Ruling trim order: on every 100th publish the trim runs before the insert (superseded for
  failures by 34a-trim below: a failed trim no longer fails the publish).
- Ruling `PubSub.Memory` poll limit: `poll` answers at most 100 messages, as `PubSub.Db` — the
  pump's work per topic per tick is bounded the same on both layers — cost if wrong: none (the
  rest is read next tick).
- Ruling token reading: the `s` value is read as is (no percent-decoding; a token is base64url and
  hex and needs none); a token is refused unless it is at most 4 KiB, all bytes are base64url, the
  last 66 bytes are `--` and 64 lowercase hex digits, and the name decodes (strict, unpadded) to 1
  to 512 bytes of UTF-8; only then is `Keys.mac_matches` asked. An empty name is refused, so
  `stream_path("")` yields a 404 link; a name past 512 bytes is still signed by `signed_stream` and
  refused by `answer` — the seam cannot fail — cost if wrong: a dead link for an empty or overlong
  name, documented on `signed_stream`.
- Ruling replies: a refused stream answers a bodiless `Response.empty(404)` (any bad token) or
  `Response.empty(503)` (a registry or hub limit), saying nothing about why — W3-5 — cost if wrong:
  none.
- Ruling maps: `Listeners.Memory` and `PubSub.Memory` use plain `Map`s — topic names reach them
  only from signed names or app code and `ConnId`s from the server, so no request picks keys, and
  `Listeners.Memory(limits)` has no `std.sys.Random` to seed a `SecureMap` — cost if wrong: an app
  that signs attacker-chosen names could degrade lookups (bounded by 10,000 topics).
- Ruling `created_at`: nanoseconds since the Unix epoch from `std.sys.Clock.wall()`, used only for
  retention; the cursor is the id (DS-3) — cost if wrong: none.
- Ruling files: `signed_stream` and `stream_path` move from `streams.blood` to `signed.blood` with
  the token reader (the plan's file list) — cost if wrong: none.
- Ruling logs: one `Debug` record on `vein.cable` per topic that got messages in a tick (`op:
  "deliver"`, `topic`, `count` = messages published plus backlog messages pushed); a `PubSub`
  failure logs `Warn` on `vein.cable` with `op` (`head` or `poll`) and `topic`; on a head failure
  the topic gets no cursor and its backlog stays queued, so it is tried next tick — cost if wrong:
  none.
- Ruling README: no package README (WP-42 writes them); the best-effort guarantee and the
  PostgreSQL caveat are in the `///` docs of `PubSub.Db` and `pubsub.blood` — cost if wrong: WP-42
  copies them.

## Fix round 1 (lead rulings)

- Ruling 34a-refused (lead): `catch_up` stops a connection's batch at the first `push_to` that
  answers `false` and leaves it in the backlog at the batch's starting cursor, out of the hub, for
  that tick (re-delivers, never loses); live `publish` refusals are best-effort, left to the hub's
  overflow handling, and documented on `pump`.
- Ruling 34a-catchup (lead): at most 16 catch-up connections per tick across all topics,
  round-robin. Implemented: every waiting stream of a topic leaves the hub (so no live message
  overtakes its backlog); those past the tick's 16 go back into the backlog first (`watch`), so
  they lead next tick.
- Ruling 34a-cost (lead): the per-topic `poll` seam stays; `pump`'s and `PubSub.Db`'s docs say each
  listened topic costs one indexed query per tick with `PubSub.Db`, topics are bounded by the
  signed names the app hands out, and `PubSub.Pg`/`PubSub.Redis` are the scale path.
- Ruling 34a-trim (lead): a failed trim logs `Warn` on `vein.cable` (`op: "trim"`, `topic`) and the
  message is published anyway. Seam change this needs, recorded here: `pub layer PubSub.Db: PubSub
  needs { sql.Db, std.sys.Clock, std.Log }` (was `{ sql.Db, std.sys.Clock }`) and
  `pub fn store_message(topic: str, payload: [u8], publishes: u64) -> u64 needs { sql.Db, std.sys.Clock, std.Log } fails { Error }`.
  Task 12's generated apps already provide `log.Stderr` for `std.Log`.
- Ruling 34a-index (lead): the cable table gets `CREATE INDEX vein_cable_messages_created_at ON
  vein_cable_messages (created_at)` in both dialects.
- Ruling W3-32a (lead): `_` is allowed in stream paths; pinned by "a stream path stays within the
  URL-safe bytes" with a name whose token holds `_` (`\u{ffff}` → `77-_`). Task 8 pins it through the
  gate.
- Finding `\r`: `http.sse_event` (`sse_writer.blood`, `sse_data`) ends a `data:` line at each CRLF,
  CR or LF, so a payload `a\rid: 9\r\nevent: x` is written as three `data:` lines and no `\r`; no
  field can be injected. `text_of` is unchanged; pinned by "a carriage return in a payload cannot
  write an SSE field" (the client reads CR and CRLF back as LF).
- Finding deferred close: `http`'s exchange loop (`server/exchange.blood`, the serve loop) calls
  `Ticker.on_tick` between `flush_sse_hub_sockets`/`deliver_exchange_sockets` passes, and
  `SseHub.push_to`/`publish` only enqueue (`sse_hub_enqueue`); overflow closes and `on_close` run
  in the flush after the tick returns. So `forget` never runs inside `pump`, and no "still known"
  check is needed before `catch_up` re-watches.

## Mutations (gate 7)

Fix round 1: ignoring a refused `push_to` → "a stream whose queue refuses a backlog message stays
in the backlog at its cursor", "… does not rejoin the hub"; no catch-up cap → "at most 16 streams
catch up per tick", "the streams left over catch up at the next tick", "a stream waiting for its
turn gets no live message before its backlog"; no trim warning → "a failed trim logs a warning on
vein.cable"; a failed trim failing the publish → "a failed trim still stores the message".


Each guard removed, the named tests failed, the guard restored:

- `Keys.mac_matches` skipped (`stream_name_of`): "a forged stream token answers 404", "... lists
  nothing in the registry", "... subscribes nothing in the hub", "... gets no frame from the
  pump", "a tampered tag is refused", "a token for another name is refused", "a token signed under
  another purpose is refused" (Review Focus 1).
- Per-connection limit dropped (`registry_watch`): "a stream past its topic limit is refused", "a
  stream listens to at most 32 topics by default", "a refused watch lists nothing new", "a refused
  watch adds no backlog".
- Registry topic limit dropped: "the registry past its topic limit refuses a new topic".
- 4 KiB `s` limit dropped (`token_in_query`): "an s past 4 KiB is not read".
- Lowercase-hex tag check dropped: "an uppercase tag is refused".
- Name length: the encoded-length check and the decoded-length check each mask the other (683
  base64url bytes decode to at most 512); both dropped: "a name past 512 bytes is refused even when
  signed". `token_parts`' own 4 KiB check is masked the same way (a cost bound before the scan).
- Payload limit dropped (`check_message`): "a payload past 64 KiB is refused", "a database payload
  past 64 KiB is refused", "a refused database payload stores nothing"; topic limit dropped: "a
  topic name past 512 bytes is refused".
- Trim dropped: "messages past the retention window are trimmed", "a failed trim fails the publish
  before the insert" and the recorded-statement tests.
- `PubSub.Memory` poll limit dropped: "a poll answers at most 100 messages and resumes after the
  last".
- `unwatch_all` after a hub refusal dropped: "a stream the hub refuses is not left in the
  registry".
- Backlog streams left in the hub: "a stream that resumes does not get the same message twice",
  "a long backlog goes on at the next tick in order".
- `forget` without `Listeners.unwatch_all`: "a closed stream forgets its topics", "a topic the
  registry no longer lists is dropped from the cursors".
- Backlog requeue dropped: "a long backlog goes on at the next tick in order".
