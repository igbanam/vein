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
- Ruling 34b-tick-budget (replaced by 34b-fanout (lead), below): per tick each socket is read once (64 KiB), 1 MiB across sockets (the unread go first next tick); 32 messages and 32 KiB per socket and 1,024 messages in all reach `receive` (a socket with a backlog in its reader is not read meanwhile); 64 streams polled round-robin; 1 MiB of fan-out frames across sockets; one write per socket — the 34a-catchup standard — cost if wrong: latency for many busy sockets.
- Ruling 34b-receive-failure (amended by 34b-asked (lead), below): `receive` runs while no socket is taken out of `Sockets`; a failure fails the pump at once (Blood 0.0.23 cannot catch an open callback failure row, probed), so the tick's later messages are dropped and broadcasts wait a tick; every socket stays, and the subscriptions left unanswered are rejected next tick — cost if wrong: messages lost on an app error (a generated app's `receive` cannot fail).
- Ruling 34b-pipelined: a `message` or `unsubscribe` sent right behind its own `subscribe` in one tick is applied after that subscribe is answered, in order (found by the conformance table) — cost if wrong: none.
- Ruling 34b-queue (amended by 34b-fanout (lead)): a frame that would take a socket's queue past `max_queue_bytes` is not queued; on the socket's own replies it closes 1008, on broadcasts it gets `close` "slow" with `reconnect: true` and 1013 — memory bounded per socket — cost if wrong: an app broadcasting more than 256 KiB per tick to one socket raises the limit.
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

## Fix round 1 (task review 1 Important, security review 4 Important)

Merged `wave-3` first (e14c80d; Task 16; the `app_tests.blood` conflict resolved by union).

- Ruling 34b-asked (lead): a failed `receive` must not leave subscriptions stuck waiting; at the start of each tick's read every socket's leftover waiting subscriptions are rejected `refused`, freeing the id (`reject_unanswered`) — task review Imp 1 — cost if wrong: none.
- Ruling 34b-fanout (lead): each socket hands the app at most 32 messages and 32 KiB per tick (`TEXT_BYTES_PER_SOCKET`, the message reaching it included); broadcasts queue at most 1 MiB of frames per tick across all sockets (`FANOUT_BYTES_PER_TICK`, a payload counted once per subscription; the first payload of a tick always goes), the rest kept in order by `Sockets.hold`/`held` and sent first next tick (a stream with payloads kept is not polled meanwhile; payloads of streams no one follows any more are dropped); a subscriber whose queue the broadcasts overflow gets `{"op":"close","reason":"slow","reconnect":true}` and close 1013, not a permanent 1008 (own replies still 1008). The CPU bound (payloads × sockets × subscriptions) is documented on `pump_sockets` — security Imp 1 — cost if wrong: up to a tick of extra latency per MiB of fan-out; kept payloads are bounded by one poll batch per stream.
- Ruling 34b-deny-default (lead): the generated channel's `subscribed` rejects (`"sign in first"`) when the identity is `None`; the generated `received` answers nothing, with a comment showing the broadcast — security Imp 2 — cost if wrong: a developer opens a channel to anonymous pages on purpose.
- Ruling 34b-caps (lead): `SocketLimits.max_per_identity = 8` and `max_anonymous = 256` (`max_sockets / 4`), checked at `adopt` with the verified identity; over → 1013. Per-address limits are the reverse proxy's: the server gives no peer address (P78) — security Imp 3 — cost if wrong: a user with more than 8 tabs gets 1013 on the ninth.
- Ruling 34b-token (lead): `signed_identity(id) -> str needs { vein.crypto.Keys, std.sys.Clock }` signs with `SignOptions { expires_at: wall + 12 h }`; an expired token → 403; the socket URL's parameter is `token` (was `t`; W3-28 amended before release) so `vein.web`'s `filter_parameters` masks it; the reader matches the exact name — security Imp 4 + Minor 5 — cost if wrong: a page open more than 12 hours reconnects refused until reloaded. Not tested: a token signed under the purpose with no expiry (only `signed_identity` signs under the reserved purpose, always with one; `verify` does not expose the expiry).
- Minors (lead): control frames must be final with at most 125 bytes, else 1002 (tests; the guard is a second check, `ws_decode_frame` already answers `Malformed` for them, so its mutation is masked); the script resets its back-off only on a `confirm` or after 10 s connected, `subscribe` throws `RangeError` before storing a subscription whose frame passes 64 KiB, and the welcome loop rejects a subscription that fails to send without stopping the others (5,795 bytes).

Mutations, fix round: drop the waiting-subscription reject (2 tests), the per-socket byte budget (1), the fan-out budget (1), the identity and anonymous caps (2), mark broadcast overflow 1008 instead of slow (1), sign without expiry (2): each caught; the control-frame guard is masked by upstream (see above).

Loopback re-run (once, `token=`): as before through step 11; step 12 now ends `{"op":"close","reason":"slow","reconnect":true}` then `<close 1013>`; worst tick gap 53 ms; `/up` answered 31,588 times while the slow reader lagged.

### Contract text for the lead (fix round 1)

- Contracts 20, "WebSocket endpoint" (this branch's as-built block): `signed_identity(id: str) -> str needs { vein.crypto.Keys, std.sys.Clock }`; `SocketLimits` gains `pub max_per_identity: u64 = 8 // one more for one identity is closed 1013` and `pub max_anonymous: u64 = 256 // a quarter of max_sockets; one more anonymous socket is closed 1013`; `Sockets` gains `fn hold(stream: str, payloads: Vec<Vec<u8>>)` and `fn held() -> Vec<(str, Vec<Vec<u8>>)>`. In the prose: every "`t`" becomes "`token`"; "`signed_identity` is `vein.crypto.sign` under `vein.cable.identity` with no expiry" → "… expiring 12 hours after the wall clock (an expired token answers 403)"; after "hands at most 32 messages per socket" add "(and 32 KiB)"; after "rejects a reused id or one past `max_subscriptions` without asking the app" add "; a subscription a failed `receive` left unanswered is rejected `refused` at the start of the next tick"; replace "polls at most 64 subscribed streams round-robin (…skipped);" with "sends the broadcasts deferred last tick, then polls at most 64 subscribed streams round-robin (…skipped), queueing at most 1 MiB of broadcast frames per tick across all sockets (a payload counted once per subscription; the rest deferred in order; CPU grows with payloads × sockets × subscriptions);"; replace "a queue that would pass `max_queue_bytes` closes the socket 1008 at once (so a burst over the limit in one tick closes even a reading client)" with "a queue its own replies would take past `max_queue_bytes` closes the socket 1008; one broadcasts would take past it gets `{"op":"close","reason":"slow","reconnect":true}` and close 1013"; add "Control frames that are not final or carry more than 125 bytes close 1002."
- Contracts 20, "Cable wire protocol v1": "The identity token (`signed_identity`) travels as the `t` query parameter" → "… as the `token` query parameter (so `vein.web.Config.filter_parameters` masks it in logs; valid 12 hours)"; "reconnect … with back-off 0.5 s doubling to 30 s with ±20 % jitter, reset after `welcome`" → "…, reset after a `confirm` or 10 s connected"; add "A frame with no `op`, or an `op` that is not a string, closes 1007." The `JsProtocol` tables are unchanged (they list the meta name `vein-cable-token`, not the parameter).
- Contracts 22 (the channel paragraph proposed earlier): "every page may subscribe and follows the stream `<snake>`, a message is broadcast on it" → "a page with an identity may subscribe and follows the stream `<snake>` (one without is rejected, `\"sign in first\"`); a message does nothing until the app says (deny by default, 34b-deny-default)".
- Deploy README (Task 16's, `pkg/vein/gen/generators/deploy/`): add "A reverse proxy other than kamal-proxy must forward the original `Host` header and WebSocket upgrades (`Upgrade`, `Connection`) to the app: the cable's socket upgrade compares `Origin` with `Host` and answers 403 otherwise. kamal-proxy does both. Per-client connection limits belong in the proxy: the app sees no client address."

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
