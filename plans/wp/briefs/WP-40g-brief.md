# WP-40g brief: Task 5: generators and generated apps (WP-40 and WP-41, the app side)

Task 5 of wave 4 (`docs/superpowers/plans/2026-12-27-vein-wave-4.md`; its text is below). Branch `w4/wp-40g`, worktree `../vein.worktrees/wp-40g`, cut from `wave-4` (prefix `w4`). Merged `--no-ff` by the lead. Group B, after Tasks 2 and 3 have merged. Pending markers in generated-app code use the map's ids (none is expected: you build on real functions).

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 4 conventions").
2. This brief.
3. Your rows in `plans/STATUS.md`: WP-40g, and the notes Tasks 2 and 3 left on WP-40 and WP-41.
4. `plans/wp/ledger.md`: "Wave 4 (lead)": W4-5, W4-9, W4-12, W4-17, W4-25, PF-4, T1-anchors; the notes of Tasks 2 and 3 (`plans/wp/WP-40.md`, `WP-41.md`).
5. `docs/design/2026-12-24-vein-contracts.md`: 28, 29, 22 (`vein.gen`), 23 (the anchors; four new rows), 19 (the upload route on `Site.Root`, your pattern), 2 (`vein.Command`).
6. `docs/design/2026-12-24-vein-design.md`: 7 (the composition root), 9.11, 9.14, 9.16, 6.5.
7. Your note `plans/wp/WP-40g.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## The task (the plan's text, with PF-4 folded in)

**Files:** `pkg/vein/gen/generators/mailbox.blood` (new), `kinds.blood`, `model.blood`, `scaffold.blood`, `scaffolding.blood`, `templates.blood`, `resource.blood`, `api_controller.blood`, `app/site.blood` (the three root anchors only), `app/config_files.blood`, their tests and goldens, `apps/vein/cli.blood`, `generate_cmd.blood`, `plans/wp/WP-40g.md`.

**Interfaces:** Consumes Tasks 2 and 3. Produces `pub fn vein.gen.mailbox(name: str, pattern: str, app: AppFacts) -> Plan` (spelled as the other generators are) and the kind `rich_text`, for Tasks 6b and 13.

- **Step 1:** the root anchors in a new app's `Site.Root` (`// vein:root-routes`, `// vein:root-heads`, `// vein:root-handlers`), with a test that an app generated today still equals its golden but for those three lines.
- **Step 2 (`vein generate mailbox Support "support@*"`, tests first):** each file and edit of W4-17, one test each; a second mailbox adds one arm and no second route; an app without the root anchors gets the files and three `skip` lines carrying the text to add; an invalid name or pattern (W4-14's limits) is a usage error. The generated root code: the password and `Content-Length` are judged in `check_head` (401, 413), a third body at once answers 503, the handler answers W4-9's table.
- **Step 3 (a generated app end to end, Review Focus 1):** in the generator's app test (in memory, no port): a relay request stores a message and enqueues one `Inbound` job; the worker's arm routes it to `Support.receive`; the same request again enqueues nothing; a message for another address settles `unrouted`; a request with a session cookie and no password is 401; **a relay request with the right password and no CSRF token is answered 204 by the root** (PF-4: this replaces the plan's clause "a request through `Site.Web`'s CSRF path is not needed (the route never reaches it)", which asserted nothing).
- **Step 4 (`rich_text`, tests first):** `vein generate scaffold Post title:str body:rich_text`: W4-25's edits, one test each; the generated controller test writes a body with a `<script>` and reads it back without one; `destroy` removes the content; `--api` answers the stored markup.
- **Step 5:** `vein generate` help and the CLI's parse of the two additions; gates 1 to 7 on `pkg/vein/gen` and `apps/vein`. Commit.

## Where things are today

- The process root in a generated app: `pkg/vein/gen/generators/app/site.blood` — `Site.Root`'s `routes` at line 331, `check_head` at 346 (the disk-upload route's pre-body gate, your pattern for the relay route), the upload constants at 294 to 300 (`UPLOAD_TARGETS_PER_HOUR`, `MOST_UPLOADS_AT_ONCE`). You get that file for the three anchors only; Task 7 holds the rest of it after you (the root's log record, `UPLOAD_SLOT_NS`, the quota).
- The relay's "at most two message bodies at once" follows the upload slots' shape (contracts 19: a slot per request id, given back in `on_send` and `on_close`, an old slot taken back).
- Generators hand-over order (the plan's schedule): every file under `pkg/vein/gen/` and `apps/vein/` is held by one task at a time: you, then Task 7, then Task 6b. Task 12 holds only `apps/vein/main.blood`, `about.blood` and their tests, beside you.
- `vein.gen`'s copy of the dependency table already has the two packages with `vein.crypto` (`pkg/vein/gen/graph.blood:79`), so the grants a generated manifest needs are derivable now.
- An app's routing job arm: `app/jobs.blood`, anchors `// vein:jobs` and `// vein:job-arms` (contracts 23); the nightly task goes into `config/recurring.toml` (`pkg/vein/gen/generators/app/config_files.blood:10`).
- The reply for a failure is `vein.mailbox.refusal(error)`; 415 and 503 are written by your generated root code (contracts 28, "Answers").
- The refused-password record (`Warn`, `op=refused` only, W4-16) is written where a `std.Log` is in reach: `vein.mailbox.authorized` has none in its seam. Read Task 2's note for where it settled; if it is the root's to write, it is yours.

## Rulings that bind this task (quoted)

- **W4-17**: In an app (Task 5): `vein generate mailbox <Name> <pattern>` adds the package, the migration, `app/mailboxes.blood` (`pub fn route_mail(inbound: vein.mailbox.Inbound)` with the anchor `// vein:mailbox-arms`, ending `fail .Unrouted`), `app/mailboxes/<snake>.blood` (`pub fn <Name>.receive(inbound: vein.mailbox.Inbound, entity: vein.mime.Entity)`), the `Jobs` variants `Inbound { id: i64 }` and `MailboxSweep`, a nightly task in `config/recurring.toml`, the settings `mailbox.max_bytes` and `mailbox.retention_days`, the credential `mailbox.ingress_password`, and the relay route on `Site.Root` at three new anchors: `// vein:root-routes`, `// vein:root-heads`, `// vein:root-handlers` (contracts 23). The root checks the password and the announced length in `check_head`, before the body is read, and takes in at most two message bodies at once. An app made before 0.6.0 has no such anchors: the generator writes what it can and prints a `skip` line with the text to add, as it does for older anchors. Not added by `vein new`.
- **W4-25**: In an app (Task 5): a field kind `rich_text` for `vein generate model`, `scaffold` and `resource`. It makes no column; it adds the package and its migration once, a one-line accessor `<Model>.<field>(row) -> Option<vein.richtext.Content>`, a `<textarea>` in the form, `vein.richtext.write` in `create` and `update` inside the row's transaction, `vein.richtext.remove` in `destroy`, and `<%= vein.richtext.render(...) %>` in `show`. API apps accept and answer the markup as a string field.
- **W4-9** (the root's half): Answers, fixed in `pub fn refusal(error: Error) -> http.Response` and the generated root code: 204 stored (also for a message already stored); 401 with `WWW-Authenticate: Basic realm="vein.mailbox"`; 413 over `Config.max_bytes`; 415 for another content type; 422 `Malformed`; 500 `Storage` or `Database`; 503 with `Retry-After: 1` when two message bodies are already being taken in.
- **W4-12** (the app's half): The app enqueues its routing job only for `New`, in the same transaction as the row (the generated code provides `sql.InTx`).
- **W4-14** (the usage error): at most two `*` and 320 bytes in a pattern.
- **W4-5**: Their generators (`pkg/vein/gen/generators/`, `apps/vein/`) are Task 5's.
- **PF-4**: Task 5 Step 3's last clause becomes a test: "a relay request with the right password and no CSRF token is answered 204 by the root".

## Named risks you pin (Review Focus 1, the root's half; Review Focus 3 feeds on your `skip` lines)

**A hostile or broken message.** A header block of 300 KiB, a `To` of 10,000 addresses, nesting 50 deep, a bad transfer encoding, no `Message-ID`, the same message delivered three times, a password one byte short. Expected: 4xx or 204 as W4-9 says, one row and one job for the three deliveries, bounded memory, no trap, nothing from the message in a log line. Pinned in Task 2 (package) and here (the root's `check_head`).

Also: the password and the announced length are judged before the body is read (a 26 MiB body with a wrong password is never taken in); a missing `Content-Length` on the relay route gets a decided answer (say which, and pin it); the relay route never reaches `Site.Web` (no session, no CSRF), and no other route gains that exemption; the generated code writes its own literal purpose constants and never logs the password or the `Authorization` header (the request log masks it if the root logs at all, Task 7); a generated `rich_text` form writes user markup only through `vein.richtext.write`, and the view shows it only through `render`.

## STATUS items routed to this task

None of the WP-3A or WP-43 rows' items is yours. From this wave's rulings: contracts 23 has the four anchor rows already (T1-anchors); if your anchors' exact places differ from the table's words, put the corrected rows under "Contract text for the lead".

## Review

A second, security-focused reviewer reads the generated root code (the relay route).

## Gates and report

Global Constraints as in COMMON.md "Wave 4 conventions". Gates 1 to 7 on `pkg/vein/gen` and `apps/vein`. Report as `impl-common.md` says, with "What users see": the command, every file and edit it makes, the settings, the credential, the `skip` lines' text, the `rich_text` kind.

## Addendum (lead, 2026-12-28)

- Ruling L-refused-log: where the generated root code refuses a relay request because `vein.mailbox.authorized` answered false, it calls `vein.mailbox.note_refused()` before answering 401.

## Addendum 2 (lead, 2026-12-28; overrides the text above where they differ)

Tasks 2 and 3 have merged (trunk 27f8781). Contracts 28 and 29 now hold what they built; read them, not the plan's wording, and read the ledger's entries for Task 2 and Task 3 (rulings L-count to L-domain-literal and L-embed-cap to L-ref-attr).

**The relay, the generated app's side.** Task 2's security reviewer set these requirements for the generated app; each is yours, and each gets a test:

1. `check_head` judges, in this order, before the body is read: method and path → `authorized` (401, and `note_refused()`) → `Content-Length` present and at most `max_bytes` (411 when it is missing, 413 when it is over) → the content type `message/rfc822` (415) → the two-body limit (503, `Retry-After: 1`). Nothing about size or type is told to an unauthenticated caller.
2. More than one `Authorization` header is 401.
3. The body is read capped at `max_bytes`, whatever length was announced; the body slot is released on every exit.
4. The relay path is never redirected to HTTPS: where the guard would redirect, refuse (403) with no redirect. The docs say the relay URL is `https://` or loopback.
5. `accept_then` with the enqueue inside it; `Known` answers 204.
6. The job: `load`; a message already `Delivered` → stop; `Malformed` from `entity` → settle `failed`; `.Unrouted` → settle `unrouted`; otherwise `receive`, then `settle(.Delivered)`. The generated comments say a mailbox must be idempotent.
7. Routing on `routing_recipients`. The generated comments say recipients and sender are the sender's text; patterns are written `*@example.com` or `*@*.example.com`, never `*example.com`.
8. The sweep job runs outside a transaction, and a count of messages stuck `pending` is visible (the job logs it).
9. The generated password is 32 random bytes.
10. No message id or address is ever echoed in a response or a job log.

- **Taking a message in (L-accept-then, L-commit-unknown).** The generated root calls `vein.mailbox.accept_then(raw, config) { tx, inbound => … }` and enqueues `Jobs.Inbound` inside `then`. `then` is given the transaction's id (`u64`), not a `sql.Tx` (Blood 0.0.25 refused the ruled shape; contracts 28 "Spellings"), so the enqueue goes through a helper that takes the id: `provide { sql.InTx(tx), vein.job.Queue.Db } { … }`. A write in `then` made without `provide { sql.InTx(tx) }` is outside the transaction. `then` must never commit or roll back the transaction itself, and `accept_then` must not be called inside a transaction. This replaces W4-12's "the generated code provides `sql.InTx`" around `accept`.
- **Routing (L-routing, L-routing-closed).** `route_mail`'s arms ask `vein.mailbox.is_for(vein.mailbox.routing_recipients(entity), pattern)`, never `recipients`. With any `X-Original-To` in the message, routing is the relay's envelope recipient or nothing; an unreadable stamp routes nowhere and the message settles `unrouted`.
- **Settling (L-settle-bool).** `vein.mailbox.settle` answers `bool`: `true` when the row was written, `false` when the message was already `delivered` (a retried job can tell).
- **The sweep's count (L-count).** `vein.mailbox.sweep` writes no log record; it answers its count, and the generated `MailboxSweep` job logs it.

**Rich text, the generated app's side.**

- **A file is embedded once (ruling L-embed-owner).** `vein.richtext.write` keeps an embed only when its blob is attached to nothing, or already to this same content. A file that is a record's attachment, a mailbox message, or another content's embed is dropped on write, silently. A reference copied out of one body embeds nothing in another.
- **The caps (ruling L-embed-cap).** At most 64 files and 256 embed elements a content; a body with more than 256 elements fails the write with `Markup(.TooLarge)` and stores nothing.
- **`to_text`'s needs (ruling L-to-text).** `vein.richtext.to_text` needs `{ sql.Db, std.sys.Clock, vein.crypto.Keys }`, as `render` does.
- **API apps (amends W4-25 and Step 4).** An API app answers the rendered markup as well as the stored one: the stored markup carries references, which are inert elsewhere under L-embed-owner but should not be all a reader gets. Step 4's `--api` test holds both.

**Site samples (ruling L-sample-owner).** A task whose change breaks a `repo:` or `generated:` sample on the site re-copies that sample's text on the page in its own branch (the sample text only, nothing else on the page). `blood test tools/vein-check` is a gate on your branch: the generator changes you make will move `generated:` samples.
