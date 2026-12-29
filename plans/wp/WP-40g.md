# WP-40g (wave 4 Task 5): generators for inbound mail and rich text

Branch `w4/wp-40g` from `wave-4` at 6ca50aa. Brief `plans/wp/briefs/WP-40g-brief.md` (with both
addenda); task text `.superpowers/sdd/2026-12-27-vein-wave-4/task-5-brief.md`.

Read: `impl-common.md`, the task brief, the WP brief and its addenda, `AGENTS.md`, `COMMON.md`
("Wave 4 conventions"), contracts 22, 23, 28 and 29, the ledger's "Wave 4 (lead)", and the
generators `job`, `mailer`, `channel`, `authentication`, `kinds`, `model`, `scaffold`,
`scaffolding`, `templates`, `resource`, `api_controller`, `app/site.blood`, `app/main_file.blood`,
`app/config_files.blood`, `app/api.blood`, and `apps/vein` (`cli`, `generate_cmd`, `planner`,
`apply`, `secrets`, `credentials_cmd`).

## History

The first session stopped (BLOCKED, commit 5098011): W4-17's three anchors inside `Site.Root`
cannot work, because the relay's password must reach the root and every `provide` of `Site.Root`
in the app's own tests (24 of them, no anchor) would then lack it. The lead accepted the block and
ruled L-relay-root (the relay is its own process root wrapping `Site.Root`, one anchor
`// vein:roots` in `serve_site`'s provide), L-recurring-anchor, L-first-only, L-route-mail,
L-worker-store, L-richtext-api and L-pattern-source (ledger, at merge). This branch builds them.

## How it was built

Each generated file was first written by hand in scratch apps outside the repository (from
`vein new --vein-path <worktree>`, a Local source at a committed head, each with its own
`BLOOD_DB`), made to pass `vein check` (lint 0) and `vein test`, mutation-checked there, and then
transcribed into the generators. The built `vein` then regenerated the apps and the output was
compared with the hand copies (only the line breaks of four provide lists, a blank line at the end
of the relay tests and the migration versions differed). Scratch
apps: a full SQLite app (mailbox, then a second mailbox, then a rich text scaffold and resource),
a full PostgreSQL app with a mailbox (`vein check` only: no server), an app with the two 0.6.0
anchors removed (the `skip` lines, its tests still pass), and an `--api` app with a rich text
scaffold.

## Rulings

Ruling: the relay's route is `POST vein.mailbox.RELAY_PATH` with its own route id (`0x3A11`) and a
body cap of 2^62 bytes on the route itself, not `mailbox.max_bytes` — with the route capped at
`max_bytes` the server answered 413 to an announced length over it *before* `check_head` ran, so a
caller without the password learned the limit (addendum 2, requirement 1, "nothing about size is
told to an unauthenticated caller"); `check_head` instead requires a `Content-Length` (411
without, chunked refused) of at most `max_bytes` (413) after the password, the server reads no
more than the announced length, and `take_mail` checks the body's length again — cost if wrong: a
relay route whose cap is the configured limit (one constant). Superseded in fix round 1 by the
lead's L-relay-cap: the route's cap is `MOST_MAIL_BYTES` (100 MiB, a public constant), the
configured limit is still judged only after the password.

Ruling: the host guard runs first on the relay's route, before the password: a request the guard
would refuse or redirect is 403 with no `Location` (requirement 4 said where the guard would
redirect; this puts the host check there too) — a relay that follows a redirect would send the
password again, and a wrong host should learn nothing more — cost if wrong: one order swap.

Ruling: two `Authorization` header lines are counted with `http.header_in` and `http.line_end_of`
over the head (the scan `http.RequestMeta.from_request` uses for `traceparent`), never a parser of
the generated app's own — cost if wrong: a third-party relay that splits the header in two is
refused.

Ruling: the relay re-runs its head checks in `handle` (`take_mail`) — the root's `check_head` is
the server's to call; checking again costs nothing and covers a path that skips it — cost if
wrong: a second `op=refused` line for a request that reached `handle` without `check_head`.

Ruling: the relay's slots are given back in `handle`, `on_send` and `on_close`, and a slot older
than two minutes is taken back by the next message (as the upload slots) — requirement 3 — cost
if wrong: none.

Ruling: the settings are read through `vein.Secrets` (`mailbox_config()`): `mailbox.max_bytes`
(clamped to 1..100 MiB, `vein.storage.store`'s limit; `limits.max_bytes` follows it, so a message
the relay takes in is one `Inbound.entity` parses) and `mailbox.retention_days` (at most 3,650); a
value that is not a whole number is read as its default — `Settings` has no anchor, and
`smtp_config` reads its settings the same way — cost if wrong: a typo in a setting is silent
(documented in the generated comment).

Ruling: the routing job is enqueued with `vein.job.Queue.Db` inside `sql.InTx(tx)`; an app with
`queue.database` must switch it to `Queue.Outbox` (a plan note says so, as the reset job's does) —
the queue's own database is not in reach of the root — cost if wrong: routing jobs wait in the
app's database until the note is followed.

Ruling: `deliver_inbound` (named `deliver_mail` until fix round 1) answers a message that is no longer stored (swept, or never there) by
doing nothing; Malformed → `failed`; `Unrouted` → `unrouted`; a mailbox's failure, a store or
database failure fail the job (retried); every settled state is logged with `op`, the row's `id`
and the state only — requirement 6 — cost if wrong: none.

Ruling: `MailboxSweep` logs `count` and `pending` (messages `pending` for more than an hour), at
`Warn` when `pending > 0`; the count is one `COUNT(*)` statement in the generated app (SQLite
exercised by the generated test; its PostgreSQL run is WP-3A-b's) — requirement 8 — cost if wrong:
one statement.

Ruling: the generated relay tests use a `RelayKeys` test layer (`Keys.Fixed` with a fresh
`random` per call), as `vein.mailbox`'s own tests do — under `Keys.Fixed` two stores draw one
blob key and the second delivery of a message failed `UniqueViolation` (500), so "three
deliveries, one row, one job" could not be shown otherwise — cost if wrong: none (test-only).

Ruling: a mailbox's `receive` needs `{ sql.Db, vein.storage.Blobs, std.sys.Clock, std.Log }` and
fails `{ vein.job.Error }`; `route_mail` fails `{ vein.job.Error, vein.mailbox.Error }` and ends
`fail .Unrouted` — what the worker's layer provides; a failure retries the job — cost if wrong: a
mailbox that needs keys or mail adds them to the layer.

Ruling: a mailbox name may not be a type the app or `app/mailboxes.blood` declares (`MailRelay`,
`Mailboxes`, `MailTask`, `Waiting`, `MessageId`, `RelayKeys`, `RelayLog`, `RelayLines`) — cost if
wrong: none.

Ruling: the mailbox's test file sends an address made from the pattern (`*` in the local part →
`someone`; a domain `*` → `example.com`; a first label `*` → `mail`); the "unrouted" test sends
`X-Original-To: (none)`, which gives no address, so it stays true whatever mailboxes an app adds
(a catch-all `*@*` included) — cost if wrong: none.

Ruling: a second mailbox writes its file and its test file (two files) and one arm — "one file"
in L-first-only read as "no shared file"; the test file is the mailbox's own proof that it is
reached — cost if wrong: one file fewer.

Ruling: `vein generate mailbox` is refused in an `--api` app (exit 1): it has no `Site.Root` to
wrap — cost if wrong: none.

Ruling: `model` gains `api_only: bool = false` before `rich_text_table` (an API app's first rich
text migration also creates the storage tables, and `model` could not tell otherwise), and
`rich_text_table` is `RichTextTable = .Absent` (`Absent | Present`), not a `bool` — `blood lint`
refuses a public function with two `bool` parameters (`bool_param_flag`), and gate 2 is 0
findings — cost if wrong: one enum in contracts 22.

Ruling: a `rich_text` field may not be optional (`?`), may not be named after a companion the
model has (`create`, `patch`, `destroy`, `require`, `find`, `c`, `pk` and the rest of
`rich_text_taken_names`), and may not meet a column named `<field>_html` — its accessor
`<Type>.<field>` and the API's `<field>_html` would clash — cost if wrong: none.

Ruling: the form sends the rich text as `<Type>Text` under the model's own key (`post[body]`),
read with a second `vein.web.params_at`; the draft keeps its columns only (`vein.record.Draft`
inserts every field it has) — cost if wrong: the form is parsed twice per request (documented by
`params`).

Ruling: the row and its rich text are written in one transaction by model companions
(`<Type>.create_with`, `<Type>.patch_with`, and `destroy` with `vein.richtext.remove`), which the
HTML and JSON controllers call — W4-25's "in `create` and `update` inside the row's transaction";
companions let both controllers share it — cost if wrong: none.

Ruling: markup over `vein.richtext`'s limits is `Invalid` on its field (`errors.invalid`), so the
form shows it again with 422; a store failure is `Database(Internal)` — cost if wrong: none.

Ruling: a full app's JSON resource with rich text uses the app's own store (`vein.storage.Blobs`
in its layer's needs); only an API app gives `write` a `Blobs.Memory` of its own — a full app has
a store, and its embeds are its files — cost if wrong: none.

## Fix round 1 (after the task and security reviews)

Lead rulings built: L-relay-cap, L-relay-http, L-setting-typo, and security finding 7. Routed to
other tasks, not built here: L-pending-age (Task 8, wired by Task 7b) and L-gate8-early (Task 6b).
Until gate 8 runs a generated mailbox app, the proof of the generated tests is the scratch runs
recorded in the task report: `vein ci` on a full app with a mailbox and a rich text scaffold, 138
of 138 at d28e7f9's generator, lint 0.

Ruling: the mailbox's `deliver_mail` is renamed `deliver_inbound` — the mailer's file
(`app/mailers/mail.blood`) declares a `deliver_mail` of its own, and the authentication generator
calls it, so an app with a mailer (or authentication) and a mailbox did not load
(`duplicate_definition`, found in a scratch app in this round) — cost if wrong: none.

Ruling: the worker test of a mailbox (T1) claims the message's `Jobs.Inbound` with
`vein.job.perform_next` and runs `Mailboxes.deliver(id)` under `Mailboxes.Live(<file>)`, on a
SQLite file and `Blobs.Disk("storage")` in the test's `std.sys.MemFs()` under `std.sys.Host` (so
nothing reaches the disk and nothing is left to remove); it does not call the app's `run_job`.
`run_job` needs every service `AppServices` names, and `vein generate mailer` and `vein generate
authentication` add `vein.mail.Delivery` and `PasswordResets` to it after the mailbox's test is
written: a test that provides `AppServices` stops compiling when they run (a generator would break
an app that passed). The arm in `app/jobs.blood` is held by a golden only; swapping it is a
surviving mutation (report). The lead decides whether to add an anchor through which later
generators keep such a test's provide list current — cost if wrong: one arm's line unproved by
behaviour.

Ruling: "the sweep runs outside a transaction" is held by behaviour: a `SweepBlobs` test layer
fails the second blob removal, and the test checks that the rows the sweep deleted before stay
deleted (one transaction around the sweep brings them back with their bytes gone) — a text golden
could not tell a nested transaction from none, and the mutation that wraps the sweep in `tx_write`
passed the earlier test — cost if wrong: none.

Ruling: the number settings are checked when `MailRelay` and `Mailboxes.Live` are provided (a
`let` of each layer), not in `mailbox_config()`, which runs on every request and every job; one
`Warn` record per bad key, naming the key only — cost if wrong: none.

The lead ruled on the stop (L-job-arm): no anchor and no `jobs work --once`; the arm in
`app/jobs.blood` is held by gate 8, which a later task makes post a relay message to a generated
app and run its worker until the message is delivered.

## Fix round 2

Ruling: the worker tests through `Mailboxes.Live` (routed, stored bytes gone, and now the sweep
job) are written for SQLite apps only; a PostgreSQL app's mailbox test file ends with one comment
line saying the worker's path through `Mailboxes.Live` needs the app's server and is proved by
running the app — the lead's resolution of the re-review's Important 1 — cost if wrong: none.

Ruling: a mailbox name is refused when any name its own files declare (its type, and its test
file's `<NAME>_MESSAGE` and `<NAME>_MESSAGE_ELSEWHERE`) equals a name the shared files declare;
those names are read from the shared files' texts (`mailbox_shared_names`), so a name added to
them later is guarded with no list to keep. The second constant was `<NAME>_ELSEWHERE_MESSAGE`;
with it, the mailboxes `Support` and `SupportElsewhere` would have declared the same constant —
cost if wrong: none.

## Upstream symbols named and not in `tools/vein-upstream/symbols.blood`

`http.header_in`, `http.line_end_of`, `http.PullStep`, the ops `http.Exchange.pull`,
`pipe_chunk`, `on_upgrade`, `on_send`, `on_close` (the service is listed), the field
`http.Request.rx`, and the test layer `std.sys.Env.Test` (in `apps/vein` tests); from fix round 1, `std.sys.Fs.exists` and
`std.sys.Fs.remove_tree` in the generated mailbox tests, and `std.text.into_bytes` and
`std.bytes.Bytes.zeroize` in `apps/vein/ingress.blood`. Users: the
generated `app/mailboxes.blood` (written by `vein.gen`) and `apps/vein`.
