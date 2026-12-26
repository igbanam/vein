# WP-38b (wave 3 Task 14): generators for jobs, mailers and API controllers; the generated `main`

Branch `w3/wp-38b` from `wave-3` at 4f8582b. Brief `plans/wp/briefs/WP-38b-brief.md`; plan text
Task 14. Read: AGENTS.md, COMMON.md (wave 3 conventions), the brief, STATUS WP-38, ledger wave 2b,
2d and "Wave 3 (lead)" (W3-10, W3-11, W3-16, W3-18, W3-21, PF-0, PF-4, PF-7, S13, Tasks 5, 6, 10,
12), design 9.10, 9.11, 9.16, 9.18, contracts 2, 17, 18, 22, 23.

## Probes (scratch package in the session scratchpad, own `BLOOD_DB`, deleted)

- A `bundle` of services may sit in a `needs` row, may hold a comment line (an anchor), may
  overlap services named beside it, and is not reported by `unused_needs` when the body uses
  none of it; a named `fn` with `needs` passes where a closure parameter is expected.
- `unused_needs` and `unused_fails` report a plain `needs`/`fails` entry the body does not reach.

## Rulings

Ruling: the app-lifetime `provide` is the one in `run` around the whole command `match`: the log,
`vein.Secrets` and `// vein:layers` — 0.0.23 refuses a `provide` with no layer ("expected a
provided item", probed), so a second level holding only the anchor cannot be written; a layer
added there reads settings through `vein.Secrets` at run time (the mailer's does) — cost if
wrong: none.

Ruling: the database stays opened per command (serve, db, each jobs command), not in the
app-lifetime `provide` — `jobs work` and `jobs schedule` reopen it with back-off after a database
failure (W2-15), and `credentials show` must not create `db/<app>.db` — cost if wrong: W3-18's
"commands that need no database still see the database layer" does not happen; nothing else
changes.

Ruling: new bundle `pub bundle AppServices = { std.Log, vein.Secrets, // vein:services }` in
`main.blood`; every command function that runs app code under the app-lifetime `provide`
(`work_jobs`) and `run_job` name it in `needs`; a generator that adds a layer at `// vein:layers`
adds its service at `// vein:services` — Blood needs every service named on every function
between the `provide` and its use; a bundle keeps that to one anchor and is not reported by
`unused_needs` (probe) — cost if wrong: one more anchor (contracts 23).

Ruling: `run` names one bundle, `pub bundle HostServices = { std.sys.Fs, Env, Clock, Random, Net,
Dns, Poll, TlsRoots, Signals, Process, Stdio }`, instead of its list — a layer at
`// vein:layers` (the mailer's SMTP delivery) needs `Dns` and `TlsRoots`, which a SQLite app's
`run` did not name, and a plain `needs` entry `run` does not reach is an `unused_needs` finding,
a bundle entry is not (probe) — cost if wrong: none (`main` provides `std.sys.Host`).

Ruling: new anchor `// vein:models` in `main.blood`, inside `db check`; `model`, `resource` and
`scaffold` insert `vein.record.check_times<T>()?` there (W3-21) — `db check` needs a call per model
and no anchor existed; `run_database` already needs `sql.Db` and fails `vein.record.Error`, so a
new app lints clean — cost if wrong: one more anchor (contracts 23) and one more edit per model.

Ruling: the queue's database is the setting `queue.database` (`path` or `url` by engine), empty by
default meaning the app's own database. `jobs relay` reads the outbox from the app's database
(outer `provide`) and pushes through `Queue.Db` over the queue's database (nested `provide`, S13);
with no separate queue database it refuses ("enqueue with `Queue.Db` inside the transaction").
`jobs work` provides the queue's database with `Queue.Db` and, only when it is separate, the
app's database inside for the jobs; `schedule`, `failed`, `retry`, `discard` open the queue's
database only — design 9.10: the outbox exists for a separate queue database; one SQLite file is
never opened twice in one process — cost if wrong: two code paths in `jobs work`.

Ruling: the relay keeps a job's own `Options.key` when set, else `vein.outbox:<id>` (35-relay-key),
takes 100 rows at a time and sleeps 1 s when the outbox is empty; it stops on `SIGTERM`/`SIGINT`
between batches — S13, Task 6 hand-off — cost if wrong: none.

Ruling: `run_job` is `needs { vein.job.Queue, AppServices } fails { vein.job.Error }`; `Ping` runs
one step (`steps.run("ping")`) so the row is used in a new app; a generated job's `perform` is
`needs { vein.job.Queue } fails { vein.job.Error }` with one step, and its test enqueues the job's
own struct and runs `perform` through `vein.testing.run_jobs` — a test through `run_job` would
have to provide every app-lifetime service a later generator adds — cost if wrong: the job test
does not cover the `Jobs` arm (the compile proof and `vein check` do).

Ruling: `Jobs.Mail` delivers through `vein.mail.deliver` and maps a delivery failure to
`vein.job.Error.Failed { message: "the mail was not delivered" }` (no address, no SMTP text;
contracts 24), so the worker retries it — `run_job`'s `fails` row has no anchor — cost if wrong:
the failure kind is not in the job's error.

Ruling: generated apps get a transactional enqueue helper `enqueue_in(t, job)` in
`app/jobs.blood` (`provide { sql.InTx(t.id()), vein.job.Queue.Db }`), and `enqueue_outboxed_in`
with `Queue.Outbox` for a separate queue database, with a generated test that a rolled-back
transaction keeps no job — Task 6 hand-off; a layer binds the database where it is provided —
cost if wrong: none.

Ruling: `mailer` writes `app/mailers/<snake>.blood` (`pub struct <Type>Mailer {}` with one
companion per action), the two templates per action under `app/views/<snake>_mailer/`, the
shared `app/mailers/mail.blood` (the same text for every mailer of an app, so a second mailer
finds it identical: `MAIL_FROM`, `preview_of`, `smtp_config`, `MailDelivery`), a preview line per
action at `// vein:previews`, `Mail(vein.mail.Message)` at `// vein:jobs` and its arm at
`// vein:job-arms` (edits apply once), `vein.mail.Delivery` at `// vein:services` and
`MailDelivery(...)` at `// vein:layers`. `app/mailers/previews.blood` (the `MailPreview` table
with `// vein:previews`) and the `/vein/mail` controller (`MailPreviews`, 404 unless
`Current.diagnostics()`) are written by `vein new` for every full app — a file the first mailer
wrote would conflict with the second once edited, and they name no `vein.mail` symbol — cost if
wrong: a new app carries an empty preview page.

Ruling (stop-and-report finding, for the lead): Blood 0.0.23 refuses, in a package an app
fetches (a `Git` or `Local` source), any item declared in another package's namespace:
"external package 'vein.mail.smtp' cannot declare anything in namespace 'vein.mail.Delivery'
(must be 'vein.mail.smtp' or 'vein.mail.smtp.*')" (seen in the Local-source flow outside the
workspace, `blood check`). Inside the workspace it builds, so no gate saw it. Six adapter layers
are declared that way: `vein.mail.Delivery.Smtp` (vein.mail.smtp), `vein.storage.Blobs.S3`
(vein.storage.s3), `vein.cache.Store.Db` (vein.cache.db), `vein.cache.Store.Redis`
(vein.cache.redis), `vein.cable.PubSub.Pg` (vein.cable.pg), `vein.cable.PubSub.Redis`
(vein.cable.redis); no generated app can use any of them. Fixing it renames six layers (seams in
contracts 14, 17, 19, 20; packages this task does not own), so it is not done here.

Ruling: production delivery is `MailDelivery(production)`: `.eml` files under `tmp/mail` outside
production; in production each delivery logs at `Error` ("mail is not sent: this version of Vein
has no delivery an app can use in production") and fails `Transport`, so the job stays in
`jobs failed` to retry once mail can go; the mailer's notes say so. `mailer_packages()` is
`["vein.mail"]` alone — the brief's `Delivery.Smtp` from settings would name `vein.mail.smtp`,
and a generated app that names it does not build (finding above) — cost if wrong: generated apps
send no mail in production until the layer is renamed; then `MailDelivery` gains the SMTP branch
(`provide { vein.mail.smtp.<Layer>(config) } { deliver }`, settings read through `vein.Secrets`)
and `mailer_packages` gains `vein.mail.smtp`.

Ruling (seam addition, contract text for the lead): `pub fn package_text(text: str, packages:
[str], source: Source) -> str fails { Error }` and `pub fn mailer_packages() -> Vec<str>` in
`vein.gen`: the app's `package.blood` text with a `Dep` line per package not yet a dependency
(before `// vein:deps`, in `dep_line`'s form for `source`) and, for `Git`/`Local`, the grants
recomputed with `grants_for` (lines a new direct dependency makes invalid removed, new ones added
before `// vein:grants`, the developer's own kept). The `vein` tool calls it for `generate
mailer`. Why: `mailer(app, name, actions)` gets no `Source`, so it cannot write a `Git`/`Local`
`Dep` line, and every full app's `Grant { via: ["vein.testing", "vein.mail"] }` must go once
`vein.mail` is direct (a grant may not end at a direct dependency), which an insert-only `Edit`
cannot do. Cost if wrong: two more pure functions in contracts 22.

Ruling: after `package.blood` changes (a first mailer), `vein generate` runs `blood pkg lock` in
a non-workspace app, as `vein new` does (P94; no master key, `BLOOD_PKG_ALLOW_LOCAL=1` for
`Local`); a failed lock leaves the files and exits 1 with the command to finish — without it
`blood check` refuses ("`vein.mail` ... marked test_only in package.lock but declared in deps") —
cost if wrong: one `blood` child per first mailer.

Ruling: `std.Json` writes a tuple variant's value under `"0"` (`Jobs.Cleanup(Cleanup {})` is
`{"Cleanup":{"0":{}}}`, probed), while `recurring_from_toml` writes `{"<job>":<args>}`; the
generated `jobs schedule` reads each payload as written, else as `{"<job>":{"0":<args>}}`
(`wrapped_payload`), and refuses a task neither reads — a generated job keeps its own struct
(design 9.10) and Task 6's format is a seam — cost if wrong: one string rewrite of a payload
`recurring_from_toml` produced; contracts 18's "`{"<job>": <args>}`" sentence needs the tuple
form named (contract text for the lead).

Ruling: new non-workspace apps get `blood-lint.json` `{"affine": ["<app>.Jobs"]}` — a new app's
`Jobs` (only `Ping`) copies, and `unmarked_copy` asks for `Copy`, which W3-18 drops on purpose; a
workspace member's lint reads the workspace's file, so `examples/blog` needs `"blog.Jobs"` there
(hand-off to Task 17) — cost if wrong: one generated file.

Ruling: a generated job derives `Copy` (`@derive(Copy, std.Json) pub struct <Name> {}`; its doc
says to drop it when a field holds text) — the brief writes `@derive(std.Json)`, but an empty
struct copies and `unmarked_copy` would be a finding in every generated app — cost if wrong: a
developer adding a `str` field removes `Copy`.

Ruling: the storage migration's `down` becomes one `execute` per table (`DROP TABLE vein_blobs`,
then `vein_attachments`, then `vein_variant_records`, undone newest first) — `rollback` runs each
`down` as one statement ("An `execute` whose `down` text holds several statements fails when it
runs", migrator doc), so Task 12's multi-statement `down` could not roll back; a generated test
rolls back to the job queue's migration and migrates again — cost if wrong: two empty `up`
statements in the migration's script (run on SQLite in the tests; PostgreSQL unrun, WP-3A).

Ruling: `/vein/mail`'s HTML part is `/vein/mail/{mailer}/{action}/html_part`, not `.../html` —
`vein check`'s literal-markup scan reads `/html"` as upstream's `html"` (a false positive) — cost
if wrong: none.

Ruling: `config/recurring.toml`'s generated text (`config_files.blood`) is rewritten to the
`[[task]]` shape `recurring_from_toml` reads, and `config/ci.toml` drops "not available" — `jobs
schedule` now reads the file, and the old text said it was not read and used a shape it refuses;
only those two constants change, before Tasks 19 and 13 take the file — cost if wrong: none.

Ruling (seam addition, contract text for the lead): `controller` gains a trailing
`api_only: bool = false` (as P91 did for `resource` and `scaffold`); with `true` it writes a JSON
controller (`api_controller.blood`): actions answer an `@derive(std.Json)` struct, and a test per
action. The `vein` tool passes `!has_views` and no longer refuses (W2B-5 closed). Cost if wrong:
one parameter.

Ruling: `generate mailer` in an `--api` app is refused (exit 1): its templates need `html` and
`vein views build`, which an API app has neither of — cost if wrong: API apps write mail by hand
until a later version.

Ruling: `vein generate` prints the plan's notes (`  note    ...`) after what it wrote — the
model's "run `vein db migrate`" and the mailer's notes were never shown — cost if wrong: none.

Ruling: the transactional-enqueue tests write the `provide` that `enqueue_in` holds rather than
call it — a tested `pub fn` no production code reaches is a lint finding (`unwired_export`) —
cost if wrong: `enqueue_in` itself is checked by `blood check`, not by a test.

## Real SMTP transport's first run (Q7 (a); routed from WP-2A)

`mailpit` v1.35.1 (`axllent/mailpit`) on loopback, `Delivery.Smtp` from a scratch workspace member
(deleted; a fetched `vein.mail.smtp` does not build, see above), one message per run:

| mailpit | host | outcome |
|---|---|---|
| no TLS | `127.0.0.1` | delivered (in mailpit: headers, quoted-printable text part, `Message-ID` at the From domain) |
| no TLS | `localhost` | delivered |
| no TLS | `mail.localtest.me` (not loopback, TLS required) | `Transport`: STARTTLS not offered, nothing sent |
| STARTTLS offered, self-signed | `127.0.0.1` | delivered, not upgraded (the loopback rule) |
| STARTTLS offered, self-signed | `localhost` | delivered, not upgraded |
| STARTTLS offered, self-signed | `mail.localtest.me` | `Transport`: the certificate is not trusted |

Blocked: a STARTTLS upgrade that succeeds (no certificate the system roots trust can be served on
loopback here).

## Smoke run of the built app (scratch app, SQLite, job + mailer + scaffold)

`serve --prepare` made `db/zzapp.db` and applied 4 migrations, then served `/up` 200, `/vein/mail`
200 (diagnostics on in development) listing `notifications/welcome`, the preview 200 and its HTML
part `text/html`; `SIGTERM` exit 0. `jobs failed` printed the header, then a row with the reason's
line feed written `?` and cut at 80 bytes; `retry 5` "no failed job 5" exit 1; `retry abc` exit 2;
`retry all` "0 failed jobs retried"; `discard 1` then again exit 1. `jobs relay` without
`queue.database` refused, exit 1; with it, one outbox row moved to the queue database with key
`vein.outbox:1`, outbox emptied, `SIGTERM` exit 0. `jobs schedule` refused a task naming no job,
exit 1; with `Cleanup` it started and stopped on `SIGTERM`, exit 0. `jobs work` ran a `Jobs.Mail`
(an `.eml` written under `tmp/mail`) and a `Cleanup`, both `outcome=ok`.

The Local-source flow outside the workspace (as gate 8 runs it): `vein new`, `generate job`,
`generate mailer` (locked), `generate scaffold`, `vein check` (lint 0 findings, no allow list) and
`vein test` 32/32.

Ruling: `job` refuses (`BadName { name }`) `Mail` and `Ping` (variants the app has), the app's type
names, a name `names_of` refuses and a reserved word; a plural equal to its singular is accepted
(`News`). `mailer` refuses the same plus a name whose `<Type>Mailer` the app already declares,
and actions as `controller` does — named risks in the brief — cost if wrong: none.

Ruling: `serve --prepare` makes the SQLite file's folder, opens the database (SQLite creates the
file; on PostgreSQL the database must exist, the message says so) and runs `vein.record.migrate`,
which takes the migrator lock (SQLite's write transaction; `pg_advisory_xact_lock` on
PostgreSQL), in the parent before any worker starts; a failure exits 1 before serving — W3-11 —
cost if wrong: none.

Ruling: `jobs failed` prints one header and one line per failed job (id, queue, job, attempts,
failed at in UTC `YYYY-MM-DD hh:mm:ss`, the first 80 bytes of the reason cut at a character
boundary, control bytes written `?`), paging 100 at a time; `retry|discard all` page with `after`
so a job another process revives meanwhile cannot loop them — PF-7 — cost if wrong: none.
