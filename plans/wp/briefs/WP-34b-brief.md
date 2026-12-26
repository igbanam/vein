# WP-34b brief: Task 13: WebSocket endpoint, channels and the client script (WP-34b)

Task 13 of `docs/superpowers/plans/2026-12-26-vein-wave-3.md` (the lead gives you the task text). Branch `w3/wp-34b`, worktree `../vein.worktrees/wp-34b`, cut from `wave-3` (prefix `w3`). Merged `--no-ff` by the lead. Slot 2, last of the chain; after Tasks 2, 14 **and 19** (shared generator files).

**S12 passed (22/22 recorded runs; `tools/vein-upstream/spikes/websocket/README.md`), so this task runs, W3-31 is not applied, and W3-17 and W3-28 are applied here** (ledger: "W3-17 / W3-28 — applied in Task 13; S12 passed"). Contracts 20 already holds W3-17 (the endpoint) and W3-28 ("Cable wire protocol v1"), and contracts 23 the `app/channels.blood` text, all marked "applied by Task 13". The WebSocket seams are not in code yet: you apply W3-17 and W3-28 in code (pending seams first, then bodies), update contracts 20 for the typed `upgrade` parameters, and report any place where the code and the contracts differ (the `tools/vein-check` `JsProtocol` table is the reference for the protocol lists).

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 3 conventions", with the `JsStyle`/`JsProtocol` conventions).
2. This brief.
3. Your row in `plans/STATUS.md`: WP-34.
4. `plans/wp/ledger.md`: "Wave 2d" and "Wave 3 (lead)" (S12, W3-5, W3-17, W3-22, W3-27, W3-28, W3-30, PF-5, PF-20, PF-21, PF-26).
5. `docs/design/2026-12-24-vein-design.md`: 9.13 (channels in version 1 on the same root), 7, 5 ("Vein-authored JavaScript"), 10.1.
6. `docs/design/2026-12-24-vein-contracts.md`: 20 (including "Cable wire protocol v1"), 23 (anchors), 22, 1.
7. `docs/design/2026-12-24-vein-work-packages.md`: WP-34 row.
8. Your note `plans/wp/WP-34b.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## Scope and paths

- Create in `pkg/vein/cable/`: `sockets.blood`, `frames.blood` (frame reader and writer over the detached descriptor), `protocol.blood` (W3-28), `identity.blood`; tests, `conformance/protocol_tests.blood`, `transcript_tests.blood`, `fuzz_tests.blood`; `js/vein_cable.js`, `js/SHA256SUMS`, `js/README.md`.
- `pkg/vein/gen/generators/scripts/vein_cable.blood` (constants, written by `tools/vein-embed`), and `scripts/files.blood` plus `tools/vein-check/scripts_tests.blood` (add `"vein_cable"` and its checksum case; PF-5).
- Hand-over after Task 14: `pkg/vein/gen/generators/channel.blood` (`vein.gen.channel`; it does not exist, PF-0; the `channel` arm is a pending body in `features.blood`, replace it), `app/site.blood` (the socket route in `Site.Root`), `app/config_files.blood` and `app/assets_files.blood` (the `vein/cable` pin, `assets/vein/cable.js`; Task 19 edited them before you). `apps/vein/generate_cmd.blood`'s `channel` arm answers "arrives later" until you change it: change only that arm and say so in the note.
- Not yours: `streams.blood`, `pubsub.blood`, `listeners.blood` (Task 2); `pg`, `redis` (Task 11).

## Seams to add (W3-17), then implement

`pub const SOCKET_PATH = "/vein/cable/socket"`; `pub service Sockets` (adopt, read, write, close; `Sockets.Memory(limits: SocketLimits)`); `pub fn upgrade(meta, req, allowed_origins: [str]) -> Option<http.Outcome>`; `pub fn adopt(move detached: http.DetachedConn) -> Option<http.DetachedConn> needs { Sockets }`; `pub fn pump_sockets(mut cursors: Cursors, receive: (Incoming) -> Vec<Outgoing> from { receive } fails E) needs { Sockets, PubSub, std.sys.Net, std.sys.Clock, std.Log } fails { E }`; `pub fn signed_identity(id: str) -> str needs { vein.crypto.Keys }`; `SocketLimits { max_sockets 1_024, max_message_bytes 65_536, max_subscriptions 32, max_queue_bytes 262_144, idle_ms 60_000 }`. New pending markers carry `// pending: WP-34`; all go by the end. Contracts 23 gains `app/channels.blood` with anchors `// vein:channels` and `// vein:channel-arms`.

## Rulings that bind this task

- **S12** (quote, `task-1a-report.md`): "the tick reads each adopted socket with one `std.sys.Net.recv_upto(fd, mut buf, n)` on a descriptor made non-blocking with `std.sys.Net.set_nonblocking(fd, true)`; `WouldBlock` is matched as `std.sys.IoError { kind: .WouldBlock, .. }`. `std.sys.Net.send` on a non-blocking socket can fail `WouldBlock` after a partial write without saying how much went out: write with `std.sys.Net.send_from(fd, tx, from) -> u64` and keep a per-socket outgoing queue." "A message waits up to one tick before it is read; generated apps tick every 100 ms (W3-16)." "The spike holds the raw descriptor (`std.os.into_raw`) in the `Shared<Mutex<Vec<…>>>` and rebuilds an `std.os.Fd` per tick (`std.os.from_raw`); whether a linear `std.os.Fd` can sit in the `Mutex` directly was not tried." "Not measured: many sockets, large or fragmented frames, a client that never reads" (your tests do). The spike's `Sockets.Live` and `Live.Root` are the starting point (`tools/vein-upstream/spikes/websocket/`). Negative control: a blocking read in the tick stops the whole reactor.
- **W3-28** (the wire): subprotocol `vein-cable-v1`; each frame one UTF-8 JSON object of at most 64 KiB with an `op`; client ops `subscribe`, `unsubscribe`, `message`, `pong`; server ops `welcome`, `confirm`, `reject`, `message`, `ping` (every 3 s), `close` (`reason`, `reconnect`); unknown `op` from the client: server closes 1003, the client ignores it; ids `[A-Za-z0-9_-]{1,64}`; channel `[A-Za-z][A-Za-z0-9_]{0,63}`; at most 32 subscriptions per socket; identity token as `t` query parameter read from `<meta name="vein-cable-token">`; client reconnect back-off 0.5 s doubling to 30 s, ±20 % jitter, reset after `welcome`; dead after 10 s without `ping`; resubscribe after `welcome`; `reconnect: false` stops it.
- **PF-20** (overrides the plan's prose): the subscribe frame carries **no stream token**; a subscription is authorised by the identity token (`t`) and the channel's own `subscribed` function. W3-5's token is for SSE streams.
- **W3-27** (`vein_cable.js`): original, one ES2017 module, no dependencies, no build, not minified, exports `createConsumer(url = "/vein/cable/socket")` only; at most **8,192 bytes**; `consumer.subscribe(channel, params, { connected, received, rejected, disconnected })` returns `{ send(data), unsubscribe() }`; one socket per consumer; ids `s1`, `s2`, …; JSON parsing in `try`; no DOM writes at all. The generated channel module is app code (Q9).
- **W3-30**: protocol is data (conformance table over the real server code), the `JsProtocol` agreement check, the transcript test in Blood, the manual browser check in Task 17.
- **PF-21**: frame and transcript tests run over an in-process connection service with a scripted layer; the loopback `http.WsConn` run (and S12's) is a recorded integration run, not a package test.
- **PF-26**: the frame reader and the channel-message parser each get a `fuzz:` test and an explicit large-input test. **PF-5**: `script_files` registry as above.
- **W3-5/W3-4** stay Task 2's; reuse `Listeners` unchanged.

## How `tools/vein-check` reads `vein_cable.js` (1b)

Tables (`tools/vein-check/js.blood`): `CABLE_CLIENT_OPS = ["subscribe", "unsubscribe", "message", "pong"]`; `CABLE_SERVER_OPS = ["welcome", "confirm", "reject", "message", "ping", "close"]`; `CABLE_KEYS = ["op", "id", "channel", "params", "data", "reason", "reconnect"]`; `CABLE_TEXTS = ["vein-cable-v1", "vein-cable-token"]`; budget 8,192 bytes. Conventions: an op is the string after `op:`, `"op":`, `'op':`, `op ===`, `op !==`, `op ==`, `op !=` or `case`, so `switch` only on `op`; every client op must appear as a **write** form; `vein-cable-v1` and `vein-cable-token` must appear; comment lines are skipped; style as in `JsStyle` (ASCII, LF, final newline, no tab, no trailing space, two-space indentation, at most 100 columns, none of the forbidden tokens). Rules: `ScriptPlace`, `JsStyle`, `JsProtocol`, `ScriptOwner`, `Checksum` (a line in `js/SHA256SUMS`). The `ScriptOwner` table makes `vein_cable.blood` WP-34's.

## Named risks you pin (Review Focus 6)

A foreign `Origin` (403, no upgrade; `upgrade` answers `101` only for `SOCKET_PATH` with `Upgrade: websocket`, `Sec-WebSocket-Version: 13`, a 24-byte base64 key, the `vein-cable-v1` subprotocol and an `Origin` whose scheme and host match `Host` or appear in `allowed_origins`, else 403 or 400); a frame over the limit (close 1009); unmasked client frames (close 1002); a client that never reads (socket closed at `max_queue_bytes`, 1008); a socket past `max_sockets` (close 1013). Mutations: skip the origin check; accept unmasked client frames; rename an `op` in the script (`JsProtocol` fails). Re-run spike S12's program against the real code as the integration check (loopback, recorded).

## STATUS hand-offs this task closes

WP-34 row: "the WebSocket endpoint and channels" half of the work-packages row (WP-34 "if S4 allows"; S4 and S12 allowed it). The channel generator closes the WP-38 row's "channel" generator.

## Review

A second, security-focused reviewer reads this task (origin, frames, identity, the client script).

## Gates and report

Global Constraints of the wave plan apply: toolchain `0.0.23` first on `PATH`; no trap on a frame or channel message (no `v[i]`, unchecked arithmetic, `s[a..b]`); no JavaScript other than `vein_cable.js`; pending rule (no `// pending: WP-34` remains); commit by explicit paths, never push; name unlisted upstream symbols under "Upstream symbols" (P48; 1a listed `std.sys.Net.recv_upto`, `set_nonblocking`, `send`, `send_from`, `http.DetachedConn.into_fd`, `http.websocket_accept_key`, `http.WS_OPCODE_*`, `std.os.from_raw`, `std.os.into_raw`, `http.WsConn.connect`; add those `tools/vein-upstream/symbols.blood` still lacks). Gates 1 to 8; the manual browser check is Task 17's. Report as in COMMON.md.
