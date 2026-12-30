# vein.cable

## Purpose

Live updates for Vein apps: a publish/subscribe service between processes (`PubSub`), server-sent
event streams that pages follow (Turbo stream sources, through `vein.turbo`), and WebSocket
channels with Vein's own protocol (`vein-cable-v1`) and script (`js/vein_cable.js`). The stream and
socket routes are answered in the app's process root (`Site.Root`) and pumped by its tick
(`Site.Tick`). Adapters: `vein.cable.pg`, `vein.cable.redis`. The contract is section 20 of
`docs/design/2026-12-24-vein-contracts.md`.

## Seams

- The service `PubSub` (`publish`, `poll`, `head`) with `PubSub.Memory`, `PubSub.MemoryWith(config)`,
  `PubSub.Db`, `PubSub.DbWith(config)`; `Polled { id, payload }`; `Config { retention = 24 hours
  }`; `schema_sql` (`vein_cable_messages`); `store_message`, `read_polled`, `read_messages`,
  `newest_message_id` (shared with `vein.cable.pg`).
- Topics: `CHANNEL_TOPIC_PREFIX` (`vein.channel:`), `publish_to_channel(stream, data)`.
- Streams: `STREAM_PATH` (`/vein/cable/stream`), `routes`, `answer`, `forget`, `signed_stream`,
  `stream_path`, `pump(cursors)`, `Cursors`; the service `Listeners` with
  `Listeners.Memory(limits)`, `ListenerLimits { max_topics = 10,000, max_topics_per_conn = 32 }`.
- Sockets: `SOCKET_PATH` (`/vein/cable/socket`), `upgrade`, `adopt`, `pump_sockets(cursors,
  receive)`, `signed_identity`, `SocketLimits`, `Incoming`, `Received`, `Outgoing`, the service
  `Sockets` with `Sockets.Memory(limits)`.
- `Error`: `Closed`, `Backend`, `TooLarge`, `Signature(vein.crypto.Error)`, `Refused`.

## Guarantees

- **Delivery is best-effort fan-out.** A follower that reconnects with `Last-Event-ID` resumes
  right after the last message it received, within the retention window and the topic's newest
  1,000 messages; otherwise it starts from now. Nothing is promised to a disconnected client
  beyond that, and a stream whose queue is full misses live frames.
- **"Now" is the first tick after the stream opened** (a known limit): a stream opened without
  `Last-Event-ID` starts at the topic's `PubSub.head` as `pump` reads it on its next tick, not
  when its response head is written. A message stored in between (up to one tick, plus the first
  `LISTEN` connect with `vein.cable.pg.PubSub`) never reaches that stream, so a broadcast published
  just after a page rendered can miss it. Open the stream with `Last-Event-ID` at a head read
  before, or reload the page.
- Every frame carries its own message's cursor, so a client that drops anywhere in a batch resumes
  exactly there. `SseHub` writes every CR, LF and CRLF of a payload as a new `data:` line, so a
  payload cannot inject a field.
- **Streams are signed.** A page follows `STREAM_PATH?s=<signed_stream(name)>` (an HMAC under
  `vein.cable.stream`, checked in constant time with rotation); a forged, truncated or foreign
  token, or one over 4 KiB, answers 404 and subscribes nothing.
- **A channel's stream and a page's stream never meet.** Sockets follow and publish the topic
  `vein.channel:` + stream; an event stream reads the topic of its own name and refuses a name with
  the prefix (404). Nothing a socket's `Broadcast` publishes reaches a page, and nothing
  `vein.turbo.broadcast` sends reaches a socket. Server code reaches a channel's followers with
  `publish_to_channel(stream, data)` (`data` one JSON object). A channel stream is 1 to 499 bytes.
- **Sockets.** `upgrade` answers 403 for an `Origin` that is not the request's own host (or in
  `allowed_origins`), 400 for a bad handshake, 403 for an identity token `signed_identity` did not
  make in the last 12 hours, 503 with no room. `SocketLimits`: 1,024 sockets, 64 KiB a message, 32
  subscriptions a socket, 256 KiB queued, 60 s idle, 8 per identity, 256 anonymous. Each socket
  hands the app at most 64 messages and 64 KiB of message bytes a second; past that it is not read
  until its second ends (no close, no other socket stalled). A subscription's stream comes from the
  server's record, never from the client; a generated channel denies a subscription by default.
- **The cap.** After each insert `PubSub.Db`, `PubSub.DbWith` and `vein.cable.pg.PubSub` delete a
  topic's rows behind its newest 1,000 (`PubSub.Memory` and Redis keep 1,000 as well). What a
  failed cap does depends on the layer and the database:
  - `PubSub.Db` and `PubSub.DbWith` on SQLite, and on PostgreSQL outside a caller's transaction:
    it logs `Warn` (`op: "cap"`, `topic`) and the message is still stored.
  - `PubSub.Db` and `PubSub.DbWith` inside a caller's PostgreSQL transaction (`sql.InTx`): the
    `Warn` is logged and the failed `DELETE` aborts the transaction, so the caller's commit fails
    and the message goes with the rest of its work.
  - `vein.cable.pg.PubSub` stores each message in a transaction of its own, so a failed cap logs
    the `Warn`, that transaction's commit fails, and the publish fails `Backend` with nothing
    stored (the 100th publish's retry runs the cap again, and fails the same way).
- **Store failures are logged sparingly** (ruling L-cable-warn-rate). A `PubSub` failure of the
  pump (`poll`, `head`, a socket's `publish`) is logged `Warn` on `vein.cable` (`pub/sub failed`,
  fields `op`, `topic`, `failures`) at most once per window per operation and topic: the first at
  once, then once per window of 50 ticks, doubling after each record up to 600 ticks (5 to 60
  seconds at the 100 ms tick), each with `failures`, the failures since the last record, that one
  included. A success writes the failures still held and ends the count, so the next failure is
  written at once. At most 1,000 pairs of operation and topic are counted; past them every
  failure is written. The window is counted in ticks, not by the clock.
- `pump` reads at most 64 topics a tick round-robin and at most 16 heads; `pump_sockets` queues at
  most 1 MiB of broadcast frames a tick, deferring the rest in order.

## Limits

- **`PubSub.Db` on PostgreSQL can skip a message**: concurrent publishers may commit ids out of
  order (reproduced on PostgreSQL 15 and 19). Use `vein.cable.pg.PubSub` there (generated
  PostgreSQL apps do).
- **`PubSub.Db` inside a PostgreSQL transaction** (`sql.InTx`): the cap's `DELETE` row-locks a
  topic's oldest rows until commit, so two transactions broadcasting on one topic wait on each
  other, and two on two topics in opposite orders can deadlock. Publish after the commit.
- `PubSub.Db` and `PubSub.Memory` keep their fixed 24 hours; `cable.retention_hours` reaches
  `PubSub.DbWith` and `MemoryWith` only. `PubSub.Memory` is per process: it carries nothing between
  worker processes.
- A signed stream name and an identity token cannot be revoked before key rotation (a token lasts
  12 hours; a stream name until the key leaves the ring). A sign-out in another tab does not reach
  an open socket.
- Per-client limits are the reverse proxy's: the server gives the app no peer address.
- After upgrading to 0.6.0, rows stored under the old shared names stay until trimmed by age: an
  `EventSource` reconnecting with `Last-Event-ID` can replay channel JSON stored before the
  deploy for up to the retention period. An app that had a channel and an event stream of one name
  runs `DELETE FROM vein_cable_messages` at deploy, or accepts that window. Server code that fed
  socket followers with `PubSub.publish(stream, …)` calls `publish_to_channel(stream, data)`.
- An expired identity token gets no distinct close reason (H9, a known limit).
- A topic read more than 64 topics a tick apart is read every `ceil(topics / 64)` ticks.

## Personal data

Messages are rendered markup (live updates) or a channel's JSON, which can hold personal data.

| Store | Setting (default) | Deletion path |
|---|---|---|
| `vein_cable_messages` (`PubSub.Db`, `PubSub.DbWith`) | `cable.retention_hours` (24, 1–87,600; `Config.retention`) and the newest 1,000 a topic | the trim on every 100th publish (rows older than the retention, 500 at a time) and the cap on every publish (`store_message`) |
| `PubSub.Memory` | none by age; the newest 1,000 a topic | the process's end; `PubSub.MemoryWith` drops a topic whose newest message is older than the retention |

A relayed channel message is stored for the retention period. Database backups keep rows until the
backups expire.
