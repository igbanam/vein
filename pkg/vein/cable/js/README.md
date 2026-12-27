# `vein_cable.js`

Vein's own WebSocket client (owner decision O4, rulings W3-22 and W3-27). It is not
`@rails/actioncable`: it speaks Vein's cable wire protocol v1.

## Purpose

`createConsumer(url = "/vein/cable/socket")` opens one WebSocket to the app (`ws:` or `wss:` from
the page's own scheme) with the subprotocol `vein-cable-v1`. When the page carries
`<meta name="vein-cable-token" content="...">` (the app writes `vein.cable.signed_identity(id)`
there), the token goes along as the `token` query parameter (so the app's log filter masks it), and
the app's channels see that identity verified; without it the socket is anonymous. The tag is read
again at every connect and reconnect, so after a Turbo visit (which replaces the head's tags) the
next socket carries the token of the page now shown, not the first page's. The consumer remembers
the token it connected with; on every `subscribe` and every `turbo:load` it compares it with the
page's tag, and when they differ (another user signed in, or the tag is gone after sign-out) it
closes the socket and opens a new one at once, so an open socket never keeps the previous user's
identity across a Turbo visit (lead ruling L4). A token is good for 12 hours: a socket that
reconnects with an older one is refused (403) until a page with a fresh token is shown. The server
cannot end a socket when its user signs out elsewhere (another tab, another device): that socket
keeps its identity until it closes.

`consumer.subscribe(channel, params, { connected, received, rejected, disconnected })` answers
`{ send(data), unsubscribe() }`. Subscriptions get the ids `s1`, `s2`, ... in order. `params` and
`data` must be plain objects (else `TypeError`); a frame over 64 KiB throws `RangeError`, from
`subscribe` before anything is stored, so one bad subscription cannot stop the others. `send`
answers `false` until the subscription is confirmed. `connected` runs on each `confirm`,
`received(data)` on each `message`, `rejected(reason)` on a `reject` (the subscription is then
gone), `disconnected` when a confirmed subscription's socket closes.

After a close or an error the consumer reconnects after 0.5 s, doubling to 30 s, each wait varied
by up to 20 % either way; only 10 s connected resets the wait (a `welcome` or a `confirm` does
not, so a server that confirms and drops cannot be hammered); a `welcome` re-sends every live
subscription. A
socket that sees no `ping` (the server sends one every 3 s) for 10 s is treated as dead and
replaced. A server `close` with `reconnect: false` stops it. Frames that are not JSON objects, and
ops it does not know, are ignored. It never writes to the page.

Generated full apps carry it as `assets/vein/cable.js`, pinned `vein/cable` in
`config/importmap.toml`; `vein generate channel NAME` writes `assets/channels/<name>.js`, which
imports it.

## Protocol

Contracts 20, "Cable wire protocol v1" (W3-28). The server side is `pkg/vein/cable/sockets.blood`,
`upgrade.blood` and `protocol.blood`.

## Budget

At most 8,192 bytes as committed (W3-27). One ES2017 module, no dependencies, no build step, not
minified.

## How it is checked

No JavaScript tool is allowed, so `tools/vein-check` checks it in Blood (`blood run
vein_check.main`):

- `ScriptPlace`: this is one of the two places JavaScript may live.
- `JsStyle`: ASCII, LF endings, a final newline, no tab, no trailing space, two-space indentation,
  at most 100 columns, the size budget, and none of the forbidden tokens of W3-27.
- `JsProtocol`: every op the script writes or compares is in the protocol's lists, every client
  op (`subscribe`, `unsubscribe`, `message`, `pong`) is sent, and `vein-cable-v1` and
  `vein-cable-token` are named. Ops are read after `op:`, `op ===` and `case`, so the script's only
  `switch` is on `op`.
- `Checksum`: `SHA256SUMS` lists this file; the copy embedded in `vein.gen`
  (`pkg/vein/gen/generators/scripts/vein_cable.blood`, written by `tools/vein-embed`) has that
  digest (`tools/vein-check/scripts_tests.blood`).

Behaviour is replayed in Blood by `pkg/vein/cable/transcript_tests.blood` (the script's exact
frames against the real server) and checked in a browser by hand at the wave checkpoint
(W3-30 (4)).

After editing the script: update `SHA256SUMS` (`shasum -a 256 vein_cable.js`), then run
`blood run vein_embed.main -- pkg/vein/cable/js/vein_cable.js vein.gen.VEIN_CABLE_JS
pkg/vein/gen/generators/scripts/vein_cable.blood`.
