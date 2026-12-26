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

Ruling: production delivery is `MailDelivery(production)`, a layer (`needs { vein.Secrets, … }`)
that delivers through `Delivery.Smtp(smtp_config())` in production and `Delivery.File("tmp/mail")`
otherwise; `smtp_config` reads `mail.smtp.host|port|username|password|implicit_tls` through
`vein.Secrets` at each delivery —
the `Settings` struct has no anchor; the brief asks for `Delivery.File("tmp/mail")` with
`Delivery.Smtp` from settings in production — cost if wrong: one layer of indirection per message.

Ruling (seam addition, contract text for the lead): `pub fn package_text(text: str, packages:
[str], source: Source) -> str fails { Error }` in `vein.gen`: the app's `package.blood` text with
a `Dep` line per package not yet a dependency (before `// vein:deps`, in `dep_line`'s form for
`source`) and, for `Git`/`Local`, the grants recomputed with `grants_for` (lines a new direct
dependency makes invalid removed, new ones added before `// vein:grants`). The `vein` tool calls
it for `generate mailer` (`vein.mail`, `vein.mail.smtp`). Why: `mailer(app, name, actions)` gets
no `Source`, so it cannot write a `Git`/`Local` `Dep` line, and every full app's
`Grant { via: ["vein.testing", "vein.mail"] }` must go once `vein.mail` is direct (a grant may not
end at a direct dependency), which an insert-only `Edit` cannot do. Cost if wrong: one more pure
function in contracts 22.

Ruling (seam addition, contract text for the lead): `controller` gains a trailing
`api_only: bool = false` (as P91 did for `resource` and `scaffold`); with `true` it writes a JSON
controller (`api_controller.blood`): actions answer an `@derive(std.Json)` struct, and a test per
action. The `vein` tool passes `!has_views` and no longer refuses (W2B-5 closed). Cost if wrong:
one parameter.

Ruling: `generate mailer` in an `--api` app is refused (exit 1): its templates need `html` and
`vein views build`, which an API app has neither of — cost if wrong: API apps write mail by hand
until a later version.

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
