# vein.turbo

## Purpose

Hotwire Turbo for Vein apps without writing JavaScript: frames, stream actions, stream responses,
and live updates broadcast to pages over server-sent events through `vein.cable`. The vendored
Turbo 8.0.23 build runs in the browser. The contract is section 16 of
`docs/design/2026-12-24-vein-contracts.md`.

## Seams

- `Action` (`Append`, `Prepend`, `Replace`, `Update`, `Remove`, `Before`, `After`, `Refresh`).
- `frame(id, body, attrs)`, `stream(action, target, body)`, `respond(streams) -> http.Response`.
- `stream_from(name) -> html.Html`: the `<turbo-stream-source>` tag for the signed stream path.
- `broadcast(name, stream)`: publishes a stream to every page following `name`.
- `is_frame_request()`: the `Turbo-Frame` header's frame id, when present.

## Guarantees

- Markup goes through the gate: `frame` and `stream` take `html.Html`, and the ids, targets and
  attributes are escaped as in every `vein.html` template. `stream_from`'s path is base64url and
  hex and still goes through a URL hole.
- A stream name is signed (`vein.cable.signed_stream`, purpose `vein.cable.stream`): a page can
  follow only the names the server wrote into it.
- `broadcast` reaches pages that wrote `stream_from(name)`, never a WebSocket channel's
  subscribers (they are on other topics). A name that begins with `vein.channel:`
  (`vein.cable.CHANNEL_TOPIC_PREFIX`) fails `Refused` and publishes nothing, and `stream_from`
  writes nothing for it.
- With `vein.cable.PubSub.Db` on the app's own database, a broadcast made inside `sql.InTx` is a
  row of that transaction: it is delivered only if the transaction commits, so a record and its
  broadcast are never written apart.

## Limits

- Delivery is best-effort fan-out (see `vein.cable`): a page that was away longer than the
  retention, or missed more than a topic's newest 1,000 messages, misses what was trimmed.
- A signed stream name has no expiry: a leaked page keeps its subscription until the key is
  rotated; a name cannot be revoked otherwise.
- Inside a PostgreSQL transaction, `PubSub.Db`'s per-topic cap makes two transactions broadcasting
  on one topic wait on each other, and two on two topics in opposite orders can deadlock; publish
  after the commit, or use `vein.cable.pg.PubSub`.
- Turbo keeps the first page's `<head>` across visits; the policy allows its progress bar's style
  by hash (see `vein.web`).
