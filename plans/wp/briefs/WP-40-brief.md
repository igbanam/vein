# WP-40 brief: Task 2: `vein.mailbox` (WP-40)

Task 2 of wave 4 (`docs/superpowers/plans/2026-12-27-vein-wave-4.md`; its text is below, so you do not need the plan). Branch `w4/wp-40`, worktree `../vein.worktrees/wp-40`, cut from `wave-4` (prefix `w4`). Merged `--no-ff` by the lead. Group A, beside Tasks 3 and 4; needs only Task 1.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 4 conventions").
2. This brief.
3. Your row in `plans/STATUS.md`: WP-40.
4. `plans/wp/ledger.md`: "Wave 4 (lead)": W4-4, W4-7 to W4-17, and Task 1's rulings T1-needs, T1-duration, T1-derives, T1-refusal, T1-log-ops, T1-files.
5. `docs/design/2026-12-24-vein-contracts.md`: 28 (your package), 6 (`vein.mime`), 17 (`vein.mail.Address`), 19 (`vein.storage`: `store`, `attach`, `purge`, `sweep_unattached`), 24 (the `vein.mailbox` target), 1.
6. `docs/design/2026-12-24-vein-design.md`: 9.11, 10.1, 10.2, 10.3.
7. Your note `plans/wp/WP-40.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## The task (the plan's text)

**Files:** `pkg/vein/mailbox/**` (`accept.blood`, `inbound.blood`, `headers.blood`, `routing.blood`, `relay.blood`, `schema.blood`, `sweep.blood`, their `_tests.blood`, `conformance/`), `plans/wp/WP-40.md`. No README (Task 11).

**Interfaces:** Consumes contracts 28. Produces every function of W4-8 to W4-16 for Task 5.

- **Step 1 (schema):** tests "the mailbox table's SQLite statements are the recorded ones", "… PostgreSQL …", and on `sql.sqlite.Memory` "a second row with the same message id and checksum is refused". Implement `schema_sql`.
- **Step 2 (`authorized`):** tests, one fact each: the right password passes; a wrong one, a short one, another user, a scheme other than Basic, bad base64, no header and a 1,025-byte header are refused; an empty configured password refuses the empty password. `fuzz: any Authorization header is judged without a trap`. Mutation check: replace `secure_eq` with `==` and name the test that still must pass and the review note that covers timing.
- **Step 3 (headers):** `sender`, `recipients`, `subject`, `text_body` over a table of messages in `conformance/messages_tests.blood`: folded headers, encoded words, `X-Original-To` before `To`, a group address, 101 recipients (100 kept), a multipart/alternative body (the text part), an HTML-only message (`.None`). `fuzz: any header block reads without a trap`; a large-input test at `max_header_bytes`.
- **Step 4 (`is_for`):** a table: `support@example.com`, `SUPPORT@Example.COM`, `reply+*@example.com`, `*@support.example.com`, `*@*`, three `*` (no match), 321 bytes (no match), a pattern with no `@` (no match). `fuzz: any pattern and address are matched in time linear in their length`.
- **Step 5 (`accept`, test first, Review Focus 1):** on `sql.sqlite.Memory`, `Blobs.Memory`, `Keys.Fixed`, a fixed clock: a message is stored once (`New`), the same bytes again answer `Known` with the same id and leave one blob; a message with no `Message-ID` is keyed by its checksum; `max_bytes + 1` fails `TooLarge` and stores nothing; a header block over the limit fails `Malformed` and stores nothing; a storage failure after the blob leaves no row.
- **Step 6:** `load`, `Inbound.entity`, `Inbound.raw`, `settle` (a `delivered` message stays `delivered`), `sweep` (settled and older than `retention` goes with its blob; `pending` stays; 501 old messages take two calls), `refusal` (W4-9's table, one assert a status).
- **Step 7:** the log lines (a test reads `std.Log`'s memory layer and asserts no line holds an address, the subject or the message id of the fixture). Gates 1 to 7. Commit.

## Seams as built by Task 1

Every signature of contracts 28 is declared in `pkg/vein/mailbox/` and checks. The 14 functions are pending stubs (`// pending: WP-40`, `assert false`): `authorized`, `refusal` (`relay.blood`); `schema_sql` (`schema.blood`); `load`, `Inbound.entity`, `Inbound.raw`, `settle` (`inbound.blood`); `accept` (`accept.blood`); `sender`, `recipients`, `subject`, `text_body` (`headers.blood`); `is_for` (`routing.blood`); `sweep` (`sweep.blood`). Real already: `Error`, `Config`, `State`, `Inbound`, `Accepted`, `RELAY_PATH`, and `contract_tests.blood` (10 tests; extend or replace as your tests take over). The manifest has `vein.crypto` and `sql.sqlite` as a test dependency (W4-4). Remove each marker as you build its function: the count for `WP-40` ends at 0.

Spellings fixed by Task 1 (do not change them without a stop-and-report): `retention` defaults to `std.time.seconds(2_592_000)`; `load` has `needs { sql.Db } fails { Error }`; `Inbound.entity` and `Inbound.raw` have `needs { vein.storage.Blobs, sql.Db } fails { Error }`; `State` derives `Copy, Eq, Show`; `refusal(.Unrouted)` and `refusal(.NotFound)` answer 500 (T1-refusal). The `op` values of the log target other than `refused` are yours to name: list them under "Contract text for the lead" (T1-log-ops).

## Rulings that bind this task (quoted)

- **W4-7**: Shape: the package gives functions, a table and a log target; the app owns the route, the job and the routing. No `http.Api` service. `pub const RELAY_PATH: str = "/vein/mailbox/relay"`.
- **W4-8**: The relay request: `POST RELAY_PATH`, `Content-Type: message/rfc822`, body the raw message, `Authorization: Basic` with user `relay` and the password `Config.ingress_password`. `pub fn authorized(authorization: Option<str>, config: Config) -> bool` (constant time through `vein.crypto.secure_eq`; an empty configured password refuses every request; a header over 1,024 bytes is refused).
- **W4-9**: Answers, fixed in `pub fn refusal(error: Error) -> http.Response` and the generated root code: 204 stored (also for a message already stored); 401 with `WWW-Authenticate: Basic realm="vein.mailbox"`; 413 over `Config.max_bytes`; 415 for another content type; 422 `Malformed`; 500 `Storage` or `Database`; 503 with `Retry-After: 1` when two message bodies are already being taken in.
- **W4-10**: `Error` becomes `{ Malformed(vein.mime.Error), Storage(vein.storage.Error), Database(sql.Error), Unrouted, Unauthorized, TooLarge, NotFound }`: `Unrouted` loses its `recipient` field. `Config` becomes `{ ingress_password: std.Redacted<str> = "", max_bytes: u64 = 26_214_400, limits: vein.mime.Limits = Limits { max_bytes: 26_214_400, max_parts: 256, max_depth: 8, max_header_bytes: 262_144 }, retention: std.time.Duration = 30 days }`. (Done by Task 1.)
- **W4-11**: The record: table `vein_inbound_messages (id <key>, message_id TEXT NOT NULL, checksum TEXT NOT NULL, blob_id BIGINT NOT NULL REFERENCES vein_blobs (id), state TEXT NOT NULL, received_at BIGINT NOT NULL, settled_at BIGINT NULL, UNIQUE (message_id, checksum))`; `pub fn schema_sql(dialect: sql.Dialect) -> str`. States: `pending`, `delivered`, `unrouted`, `failed`. `checksum` is the blob's SHA-256; a message with no `Message-ID` header is stored with `message_id` equal to its checksum.
- **W4-12**: Taking a message in: `pub fn accept(raw: [u8], config: Config = Config {}) -> Accepted needs { vein.storage.Blobs, sql.Db, std.sys.Clock, vein.crypto.Keys, std.Log } fails { Error }` with `pub enum Accepted { New(Inbound), Known(Inbound) }`. It refuses over `max_bytes` (`TooLarge`), parses the header block with `config.limits` (`Malformed`), stores the bytes with `vein.storage.store("message.eml", "application/octet-stream", raw)`, inserts the row (`pending`) and attaches the blob as `("vein.mailbox", id, "raw")`. On the unique key it answers `Known` and purges the blob it just stored. The app enqueues its routing job only for `New`, in the same transaction as the row (the generated code provides `sql.InTx`).
- **W4-13**: Reading a message: `pub enum State { Pending, Delivered, Unrouted, Failed }`; `pub struct Inbound { pub id: i64, pub message_id: str, pub state: State, pub received_at: i64 }`; `pub fn load(id: i64) -> Inbound`; `pub fn Inbound.entity(m: Inbound, config: Config = Config {}) -> vein.mime.Entity`; `pub fn Inbound.raw(m: Inbound) -> Vec<u8>`; and over a parsed entity: `pub fn sender(e: vein.mime.Entity) -> Option<vein.mail.Address>`, `pub fn recipients(e: vein.mime.Entity) -> Vec<vein.mail.Address>`, `pub fn subject(e: vein.mime.Entity) -> str`, `pub fn text_body(e: vein.mime.Entity) -> Option<str>`. `recipients` reads `X-Original-To` first, then `To` and `Cc`, at most 100 addresses, skipping what `vein.mail.Address.parse` refuses; encoded words are decoded.
- **W4-14**: Routing: `pub fn is_for(recipients: [vein.mail.Address], pattern: str) -> bool`. A pattern is `local@domain`, ASCII case-insensitive, where `*` matches any run of characters within its side; at most two `*` and 320 bytes, else it matches nothing. No regular expressions. The app's routing is generated source (W4-17).
- **W4-15**: Settling: `pub fn settle(id: i64, state: State) needs { sql.Db, std.sys.Clock } fails { Error }`; a message already `delivered` stays so (a retried job does nothing). `pub fn sweep(config: Config = Config {}) -> u64 needs { vein.storage.Blobs, sql.Db, std.sys.Clock } fails { Error }` deletes every settled message older than `config.retention` with its blob, at most 500 a call, and answers the count. `pending` messages are never swept.
- **W4-16**: Log target `vein.mailbox`, fields `op`, `id`, `state`, `bytes`, `count`; nothing from the message. A refused password is logged at `Warn` with `op=refused` only. The endpoint has no rate limit of its own (the package cannot reach `vein.web`): the docs say to let only the relay reach it.

W4-17 (the generator) is Task 5's; it names what your package must give it: `route_mail(inbound)` fails `.Unrouted`, and `<Name>.receive(inbound, entity)`.

## Named risks you pin (Review Focus 1)

**A hostile or broken message.** A header block of 300 KiB, a `To` of 10,000 addresses, nesting 50 deep, a bad transfer encoding, no `Message-ID`, the same message delivered three times, a password one byte short. Expected: 4xx or 204 as W4-9 says, one row and one job for the three deliveries, bounded memory, no trap, nothing from the message in a log line. Pinned here (the package) and in Task 5 (the root's `check_head`).

Also: `authorized` and `settle` log nothing they must not (`authorized` has no `std.Log` in its seam: the refused-password record is written by the caller that has one, or by `accept`'s neighbours; say in your note where it is written, and stop if the seam cannot carry it); `sweep` never touches a `pending` row; the purge on `Known` removes only the blob this call stored.

## STATUS items routed to this task

1. **From WP-13 (STATUS row WP-40):** "inbound mail needs a larger `max_header_bytes`". Closed by W4-10 in Task 1: `pkg/vein/mailbox/config.blood:11` (`limits.max_header_bytes: 262_144`; `vein.mime`'s default is 8,192, `pkg/vein/mime/limits.blood`). Yours: the large-input test at `max_header_bytes` (Step 3) and the 300 KiB refusal (Review Focus 1).
2. **STATE 7, P35** ("contracts sections for vein.mailbox and vein.richtext"): closed by contracts 28 (Task 1). Yours: anything the section has wrong goes under "Contract text for the lead".

## Review

A second, security-focused reviewer reads this task.

## Gates and report

Global Constraints as in COMMON.md "Wave 4 conventions". Gates 1 to 7 on `pkg/vein/mailbox`; report the `pending:` count (27 less the 14 of `WP-40` when you are done, if no other task has merged). Report as `impl-common.md` says, with "What users see" (the relay request, the status codes, the defaults) and "Contract text for the lead".

## Addendum (lead, 2026-12-28)

- Ruling L-refused-log: `authorized` stays pure and constant-time. Add `pub fn note_refused() needs { std.Log }`: it writes one `Warn` record on the target `vein.mailbox` with `op=refused` and no other field. The generated root code (Task 5) calls it when `authorized` answers false. Test it (the record's target, level and fields), and give the contracts 28 line under "Contract text for the lead".
- Ruling L-refusal: `refusal(.Unrouted)` and `refusal(.NotFound)` answer 500, as contracts 28 has it.
