# vein.mailbox

## Purpose

Inbound mail for Vein apps. A mail relay (Postfix, a provider's webhook bridge) posts each raw
message to the app; the package checks the relay's password, stores the message once, reads its
headers and body, matches recipient patterns, settles it, and deletes it after its retention. It
gives functions, one table and a log target; the app owns the route, the job and the routing
(`vein generate mailbox <Name> <pattern>` writes them). The contract is section 28 of
`docs/design/2026-12-24-vein-contracts.md`; design 9.11.

## Seams

- `RELAY_PATH` (`/vein/mailbox/relay`), `authorized(authorization, config) -> bool`,
  `note_refused()`, `refusal(error) -> http.Response`.
- `Config { ingress_password: std.Redacted<str> = "", max_bytes = 25 MiB, limits = { max_bytes
  25 MiB, max_parts 256, max_depth 8, max_header_bytes 256 KiB }, retention = 30 days }`.
- `schema_sql(dialect)`: the table `vein_inbound_messages` (`UNIQUE (message_id, checksum)`).
- `accept(raw, config) -> Accepted` and `accept_then(raw, config, then)`; `Accepted { New(Inbound),
  Known(Inbound) }`.
- `State` (`Pending`, `Delivered`, `Unrouted`, `Failed`), `Inbound { id, message_id, state,
  received_at }`, `load(id)`, `Inbound.entity`, `Inbound.raw`, `settle(id, state) -> bool`.
- Readers over a parsed entity: `sender`, `recipients`, `envelope_recipient`,
  `routing_recipients`, `subject`, `text_body`; `is_for(recipients, pattern)`.
- `sweep(config) -> u64`, `expire_pending(config) -> u64`.
- `Error`: `Malformed(vein.mime.Error)`, `Storage(vein.storage.Error)`, `Database(sql.Error)`,
  `Unrouted`, `Unauthorized`, `TooLarge`, `NotFound`. No variant carries anything from a message.

## Guarantees

- **The password.** The relay sends `Authorization: Basic` with the user `relay` and
  `Config.ingress_password`. `authorized` compares the user and the password as SHA-256 digests
  through `vein.crypto.secure_eq`, both always, so neither the place of a wrong byte nor the
  password's length shows in the time taken. It is false for no header, another scheme or user,
  bad base64, a header over 1,024 bytes, and always when the configured password is empty. It is
  pure; the generated root calls `note_refused()`, one `Warn` with `op=refused` and nothing else.
- **The answers** (the generated root's order): 401 (`WWW-Authenticate: Basic
  realm="vein.mailbox"`) for a refused password, judged before the body is read; 413 over
  `max_bytes`; 415 for another type than `message/rfc822`; 503 with `Retry-After: 1` when two
  bodies are already being taken in; 422 for a header block that does not parse; 500 for a storage
  or database failure; 204 for a message stored now or before. A 4xx tells a relay to bounce, a
  5xx to try again.
- **Taken in once.** A message is its `Message-ID` (1 to 998 bytes, no control byte; else its
  checksum) and the SHA-256 of its bytes. A redelivery of the same bytes answers `Known` and the
  spare copy is purged: three deliveries are one row and, with `accept_then`, one routing job.
- **Kept together.** `accept_then` runs `then(tx, inbound)` (the app's enqueue, through
  `provide { sql.InTx(tx) }`) inside the write transaction that inserts the row and its
  attachment: the row, the attachment and what `then` wrote are all kept or none is; no stored
  bytes outlive a call that is known to have kept nothing; and bytes a committed row may name are
  never removed (a failed commit is followed by a read of the row).
- Only the header block is judged at intake; a body `vein.mime` refuses is stored (204) and fails
  `Malformed` in the job.
- **Routing** reads `routing_recipients`: when the message has any `X-Original-To` header, the
  first address of the first one alone (an empty list when it gives none); `To` and `Cc` only when
  there is no `X-Original-To` at all. `is_for` is `local@domain`, ASCII case-insensitive, `*`
  matching any run within its side; more than two `*`, over 320 bytes or not exactly one `@`
  matches nothing. No regular expressions; linear.
- The address splitter handles quoted strings, nested comments (8 deep), domain literals and
  groups; an encoded word is decoded only after the address is split, so it cannot add an address.
  Every parser of what a message carries has limits, a `fuzz:` test and a large-input test; no
  trap is reachable from a received message.
- `settle` answers whether the row was written; a `delivered` message stays `delivered` (a retried
  job does nothing, and can tell).
- **Log** (target `vein.mailbox`): `op` (`accept`, `known`, `too_large`, `malformed`, `undone`,
  `unknown`, `purge`, `refused`), `id`, `state`, `bytes`; nothing from the message: no address,
  subject or message id.

## Limits

- **An address is a name, not a credential.** Every header is the sender's unless the relay sets
  `X-Original-To` itself, before every other header, and removes any that arrived. With a relay
  that does not stamp it, a sender-written `X-Original-To` is the only routing recipient, so the
  message routes on the sender's choice, or nowhere when that header gives no address. A relay
  that writes a malformed `X-Original-To` routes nothing (the message settles `unrouted`).
  `sender` is forgeable.
- The relay's retries must be byte-stable: the same `Message-ID` on different bytes is a second
  message.
- **No rate limit of its own.** Let only the relay reach `RELAY_PATH`; put size and rate limits on
  the relay. The password is a long random secret (the generator makes 32 random bytes).
- A configured password over 756 bytes refuses every request (its header passes 1,024 bytes).
- **A message costs about three times its size in memory.** While the generated root takes a body
  in, the process holds up to about three times `max_bytes` for it at the peak, and it takes in at
  most two at once: about 150 MiB with the default 25 MiB, about 600 MiB at the 100 MiB most
  (ruling L-fw-relay-memory).
- In a generated app the relay cannot see a request's peer: with `web.force_tls` on, a relay
  request that did not arrive as HTTPS is refused 403, even from the same machine; with it off,
  plain HTTP is taken in. Give the relay an `https://` address.
- Never call `accept_then` or `sweep` inside a transaction. `accept` inside a caller's transaction
  that later fails leaves bytes no row names, which no sweep finds: use `accept_then`.
- On PostgreSQL, under REPEATABLE READ a second delivery of one message at the same moment is a 500
  the relay retries (`accept_then` runs READ COMMITTED).
- Messages settled `unrouted` stay in `vein_inbound_messages` (state `unrouted`) with their bytes
  until the sweep; an operator finds them there and reads one with `load` and `Inbound.raw`.
- A message whose job died stays `pending` until `expire_pending` settles it `failed`.
- The SQLite write lock is held while a swept message's bytes are removed (see `vein.storage`).

## Personal data

A stored message is personal data: its bytes are a blob (`vein.storage`), its row names the blob.

| Store | Setting (default) | Deletion path |
|---|---|---|
| inbound mail, settled | `mailbox.retention_days` (30, at least 1; `Config.retention`) | the nightly `MailboxSweep`: `vein.mailbox.sweep`, at most 500 a call, the row and its attachment in one transaction, then the blob through `purge_if_unattached` |
| inbound mail, never processed | the same | `expire_pending` settles it `failed` after the retention, then `sweep` a retention later: kept at most twice the retention (60 days by default) |

A retention below one day is read as one day. A blob the app attached to a record of its own (a
copied attachment) stays with that record. A blob left unattached by a failure is removed by
`vein.storage.sweep_unattached`. The relay's request record (`vein.web.request`) holds the
filtered query string and no header. Database and storage backups keep messages until the backups
expire.
