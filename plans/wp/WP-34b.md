# WP-34b: WebSocket endpoint, channels and the client script (wave 3, Task 13)

Branch `w3/wp-34b`, cut from `wave-3` at 4d982ec. Brief `plans/wp/briefs/WP-34b-brief.md`; plan
text `task-13-brief.md` (W3-17, W3-27, W3-28, W3-30, PF-0, PF-5, PF-20, PF-21, PF-26).

## Read

AGENTS.md; COMMON.md (wave 3 conventions); the brief; STATUS WP-34 and WP-38 rows; ledger
"Wave 2d" and "Wave 3 (lead)" (S12, W3-5, W3-17, W3-22, W3-27, W3-28, W3-30, PF-5, PF-20,
PF-21, PF-26; Task 2's 34a-catchup and Task 11's 34c-relisten for the tick budget); design 9.13;
contracts 20 (with "WebSocket endpoint", "Cable wire protocol v1", "Vein-authored scripts"), 22,
23; spike S12 (`tools/vein-upstream/spikes/websocket/`); Task 19's `vein_upload.js` and its
`README.md` as the model for the second script.

## What was built

- `pkg/vein/cable/`: `sockets.blood` (`SOCKET_PATH`, `SocketLimits`, `Incoming`, `Received`,
  `Outgoing`, `Socket`, `Sockets`, `Sockets.Memory`, `adopt`, the pump's body `pump_wire`),
  `wire.blood` (the private descriptor service `Wire`, `Wire.Live`, and `pump_sockets`),
  `upgrade.blood` (`upgrade`), `identity.blood` (`signed_identity`, the `t` reader),
  `frames.blood` (the RFC 6455 reader and the server frame writers), `protocol.blood` (W3-28);
  tests `wire_tests.blood` (`Wire.Script`), `frames_tests`, `protocol_tests`, `identity_tests`,
  `upgrade_tests`, `sockets_tests`, `transcript_tests`, `sockets_fuzz_tests`,
  `conformance/protocol_tests.blood`; `js/vein_cable.js` (5,321 bytes), `js/SHA256SUMS`,
  `js/README.md`.
- `pkg/vein/gen/`: `generators/scripts/vein_cable.blood` (by `tools/vein-embed`), `"vein_cable"`
  in `script_files`; `generators/channel.blood` (`vein.gen.channel`), the `channel` arm of
  `features.blood`; full apps get `app/channels.blood`, `assets/vein/cable.js`,
  `assets/channels/consumer.js`, the `vein/cable` and `channels/consumer` pins, the socket route,
  `upgrade` and `on_upgrade` in `Site.Root`, `pump_sockets` in `Site.Tick`, and
  `vein.cable.Sockets.Memory` in `main.blood`; the app's own tests gain three socket and channel
  tests.
- `apps/vein`: `generate channel NAME` (the `channel` arm of `generate_cmd.blood`; see 34b-planner).
- `tools/vein-check/scripts_tests.blood`: the cable script's checksum cases (PF-5).
- Contracts 20, "WebSocket endpoint": the as-built seam.

## Rulings

- Ruling 34b-upgrade-needs: `upgrade(meta: http.RequestMeta, req: http.Request, allowed_origins: [str]) -> Option<http.Outcome> needs { Sockets, vein.crypto.Keys, std.sys.Clock }` — W3-17 wrote no `needs`, but the brief has `upgrade` check the identity token (`vein.crypto.verify` needs `Keys` and `Clock`) and the verified identity must reach the socket `on_upgrade` adopts, which sees only the detached connection — cost if wrong: `Site.Root` needs `vein.cable.Sockets` (it already had `Keys` and `Clock`).
- Ruling 34b-sockets-ops: `Sockets`'s operations are `limits`, `expect`, `room`, `adopt`, `take`, `put`, `refused`, `count` (W3-17's comment said "adopt, read, write, close") — descriptor reads and writes live in the private `Wire` service so the package tests script them in process (PF-21); `Sockets` is the registry the root and the tick share — cost if wrong: contracts wording only.
- Ruling 34b-identity: `upgrade` holds the verified identity by `ConnId` (`Sockets.expect`) and `adopt` takes it by `DetachedConn.id`; at most `max_sockets` wait, oldest dropped; a socket whose upgrade left none is anonymous. A `t` that does not verify answers 403 (never anonymous); an empty or absent `t` is anonymous; `signed_identity` of `""` or over 1,024 bytes answers `""` — no cookie is ever read (W3-17) — cost if wrong: an identity lingers until `max_sockets` more upgrades if a `101` never detaches.
- Ruling 34b-refusal: `adopt` has no `std.sys.Net`, so a connection past `max_sockets` is filed (at most 64) for the next pump to send close 1013 and close; past 64, `adopt` hands it back to the server (closed without a frame); `upgrade` answers 503 while neither has room — cost if wrong: a flood past 1,088 sockets sees bare closes.
- Ruling 34b-origin: `Origin` is required: `http://` or `https://` followed by exactly the request's `Host` (case-insensitive, port included), or equal (case-insensitive) to an entry of `allowed_origins`; missing, `null`, other schemes, other ports, paths and over 2 KiB answer 403. The scheme is not compared with the request's (unknown behind a proxy). The origin is checked first, so a foreign page gets 403 even with a broken handshake — Review Focus 6, cross-site WebSocket hijacking — cost if wrong: a proxy that rewrites `Host` must forward the original (Kamal's proxy does) or the app lists its origin in `SOCKET_ORIGINS`; `https://host:443` against `Host: host` is refused.
- Ruling 34b-route: the app registers `GET SOCKET_PATH` (`RoutePolicy { route_kind: .Upgrade }`, generated `SOCKET_ROUTE = 0x50CE`) and `upgrade` matches the path itself — `routes` (Task 2's `streams.blood`) registers only the stream route — cost if wrong: one generated line.
- Ruling 34b-tick-budget: per tick each socket is read once (64 KiB), 1 MiB across sockets (the unread go first next tick); 32 messages per socket and 1,024 in all reach `receive` (a socket with a backlog in its reader is not read meanwhile); 64 streams polled round-robin; one write per socket — the 34a-catchup standard: bounded work per tick — cost if wrong: latency for many busy sockets.
- Ruling 34b-receive-failure: `receive` runs while no socket is taken out of `Sockets`; a failure fails the pump at once (Blood 0.0.23 cannot catch an open callback failure row: "forward it with `?`", probed), so the tick's later messages are dropped and broadcasts wait a tick; every socket stays — cost if wrong: messages lost on an app error (a generated app's `receive` cannot fail).
- Ruling 34b-pipelined: a `message` or `unsubscribe` sent right behind its own `subscribe` in one tick is applied after that subscribe is answered, in order (found by the conformance table) — cost if wrong: none.
- Ruling 34b-queue: a frame that would take a socket's queue past `max_queue_bytes` is not queued and the socket closes 1008 at once, so a burst of more than 256 KiB to one socket in one tick closes even a client that reads (the tick writes once per socket) — memory bounded per socket — cost if wrong: an app broadcasting that much per tick raises the limit.
- Ruling 34b-json-only: a socket subscription receives only stream payloads that are one JSON object within 64 KiB; anything else on the topic (a Turbo Stream for SSE) is skipped; app answers that are not JSON objects, frames over 64 KiB and streams outside 1–512 bytes are dropped with `Warn` (`op: "answer"`) — the server never emits a frame the protocol does not allow — cost if wrong: a topic shared by both sides carries for each only what it reads.
- Ruling 34b-codes: close 1002 protocol (unmasked, fragments out of order, malformed), 1003 binary or unknown `op`, 1007 invalid frame or text not UTF-8, 1008 queue, 1009 too big, 1001 idle, 1013 refused, 1000 a client's close or the app's `Close`; a closing socket is closed when its queue is written or after 1 s — RFC 6455 7.4.1 and W3-28 — cost if wrong: none.
- Ruling 34b-no-enum: Blood 0.0.23 refuses an enum with no variants (probed), so `app/channels.blood` holds `@derive(Copy) pub struct Channels {}` with `Channels.names()` (anchor `// vein:channels`, a list of names) and `Channels.receive` (a `match` on the channel name, anchor `// vein:channel-arms`; unknown names rejected); design 9.13's "enum `Channels`" becomes this name match — cost if wrong: the design wording; the anchors are as contracts 23 has them.
- Ruling 34b-consumer: full apps get `assets/channels/consumer.js` (one shared consumer) and the pins `vein/cable` and `channels/consumer`; `application.js` imports neither, so a page opens a socket only when it imports a channel module — cost if wrong: one more file and pin per app.
- Ruling 34b-js-wiring: the channel generator's notes give the import-map pin and the import line; neither file has an anchor and adding one changes contracts 23 — cost if wrong: two hand-written lines per channel (a candidate anchor for the lead below).
- Ruling 34b-planner: `apps/vein/planner.blood` gains `Kind.Channel` and its arm (and `planner_tests.blood`'s `kind_word`), and `generate_cmd.blood` changes the `channel` arm plus the three lines the arm needs (`kind_of`, the NAME-only group, the `--api` refusal, exit 1, "an --api app has no pages, sockets or channels") — the arm cannot reach a generator without a `Kind` — cost if wrong: none.
- Ruling 34b-private-layers: `Wire.Script` is `pub layer` in `wire_tests.blood` and `pump_sockets` lives in `wire.blood`, because a `priv` layer can be provided only in its own file (0.0.23 "file-private companion") — cost if wrong: none (test files are not built).
- Ruling 34b-derive: `Received` and `Outgoing` derive `Eq, Show` (generated channel tests compare answers); `Incoming` derives neither, so an identity is not printed by accident — cost if wrong: none.
- Ruling 34b-fuzz-file: the new parsers' fuzz tests are in `sockets_fuzz_tests.blood`, leaving Task 2's `fuzz_tests.blood` untouched; the frame reader is fuzzed with a 1 KiB message limit to stay under the VM's 64 MiB cap (the 64 KiB paths are the large-input tests in `frames_tests.blood`) — cost if wrong: none.
- Ruling 34b-client: `vein_cable.js`: `send` answers `false` until the subscription is confirmed; `params` and `data` must be plain objects (`TypeError`), a frame over 64 KiB throws `RangeError` (the server would close 1007/1009); a `reject` drops the subscription; `disconnected` runs only for confirmed ones; the 10 s staleness watch starts at `open`, so a socket that is never welcomed is replaced too; `unsubscribe` is sent whenever the socket is welcomed (the server ignores an unknown id) — cost if wrong: browser behaviour checked by hand at the checkpoint (W3-30 (4)).

## TDD order

Each module's tests were written and run first (refused for the missing names, or failing on the
pending `channel` body), then the code. `upgrade_tests.blood` and `transcript_tests.blood` were
written in the same step as their code and are covered by the mutations below.

## Mutations (each caught; restored)

1. Skip the origin check → 10 upgrade tests fail. 2. Accept unmasked client frames → 2 tests.
3. Rename `op: "pong"` in the script → `JsProtocol` (and `Checksum`) report it. 4. Double the
message limit → 2 tests (1009). 5. Drop both queue checks → the never-reading-client test; the
enqueue check alone was masked by the after-write check, so "a burst queued in one tick past the
limit closes the socket even when it reads" was added and fails without it. 6. Ignore
`max_sockets` → 5 tests (1013, room, 503). 7. Treat a forged identity as anonymous → 4 tests.
8. Drop the subprotocol check → 2 tests. 9. Drop the read-time subscription limit → masked by
the confirm-time check, so "a subscription past the limit never reaches the channel" was added
and fails without it. 10. Drop the idle close → 1 test. 11. Ignore an unknown `op` → 2 tests and
the conformance table. 12. Ignore a pipelined unsubscribe → the conformance table. 13. Drop the
`Host` comparison → 5 origin tests.

## Integration run (recorded; loopback; PF-21)

Spike S12's program shape re-run against the real code: a scratch workspace member (deleted
after) with a root exchange calling `vein.cable.upgrade`/`adopt`, a 50 ms tick calling
`pump_sockets` (`Sockets.Memory`, `PubSub.Memory`, `Keys.Fixed`), and an `http.WsConn` client on
127.0.0.1 in the same process. Eight runs, all identical in what the client saw (machine load
average 145–189):

```
foreign origin connects: false
1 {"op":"welcome"}
2 {"op":"confirm","id":"s1"}
3 {"op":"message","id":"s1","data":{"text":"hello"}}
up while open: true
4 {"op":"message","id":"s1","data":{"who":"user-7"}}
5 {"op":"close","reason":"restarting","reconnect":true}
6 <close 1000>
7 {"op":"welcome"}
8 {"op":"confirm","id":"s1"}
9 {"op":"message","id":"s1","data":{"text":"back"}}
10 ping within 3.5 s: {"op":"ping"}
11 oversized frame: <close 1009>
12 slow reader: messages read before the end=0 of 40, end=<close 1008>, up answered while it lagged=6062
server_ok=true ticks=175 max_tick_gap_ms=64
```

Worst tick gap per run: 64, 59, 57, 61, 61 ms (runs 1–5; S12's criterion ≤ 100 ms at a 50 ms
tick); `/up` answered 3,453–8,695 times while the slow reader lagged. Step 12 shows ruling
34b-queue: 40 broadcasts of 60 KiB in one tick pass 256 KiB at enqueue, so the socket closes 1008
before any is written.

## Compile proof

A scratch full app (`examples/zzapp`, Workspace source; deleted) from the branch's `vein`: `vein
new`, `generate channel Chat`, `generate channel RoomChat`, `views build`, then `blood check` ok,
`blood test` 38/38, `blood lint` one advice (`zzapp.Jobs` unmarked copy, the existing hand-off to
the workspace's `blood-lint.json`). Gate 8 (21 steps) builds and serves a generated full app with
the sockets in its root and tick.
