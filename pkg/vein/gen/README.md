# vein.gen

## Purpose

The generators of the `vein` command, as pure functions: a spec in, a `Plan` out (files to write and
anchored edits to make). `vein new` and every `vein generate …` are a call here; the `vein` tool
does all file I/O. Because it is pure, every generator is pinned by golden tests. The contract is
section 22 of `docs/design/2026-12-24-vein-contracts.md` (section 23 lists the anchors); design
9.16.

## Seams

- `Plan { files, edits, notes }`, `File`, `Edit { path, anchor, insert, optional }`,
  `apply_edit(text, edit)`.
- `app(AppSpec { name, database, api_only, vein_source })`; `Database` (`Sqlite`, `Postgresql`);
  `Source` (`Workspace`, `Git { url, pin }`, `Local { dir, rev }`), `Source.default()` (the
  repository at tag `v${VEIN_VERSION}`).
- `model`, `resource`, `scaffold` (with `api_only` and `rich_text_table`), `controller`,
  `migration`, `job`, `mailer`, `channel`, `authentication`, `mailbox`; `Field.parse` (kinds `str
  i32 i64 bool f64 decimal time date bytes json references rich_text`, `?` for nullable).
- `package_text(text, packages, source)`, `mailer_packages()`, `mailbox_packages()`,
  `rich_text_packages(api_only)`, `package_graph()`, `script_files(names)`.
- Constants: `VEIN_REPOSITORY`, `VEIN_VERSION` (`0.6.0`), `VEIN_TOOLCHAIN` (`0.0.25`),
  `BLOOD_INSTALLER_SHA256`.
- `Error`: `BadName { name }`, `BadField { text }`, `AnchorMissing { path, anchor }`,
  `Conflict { path }`.

## Guarantees

- Pure: no capabilities. Every file it writes and every edit it makes is pinned by a test; secrets
  never appear in a plan (the master key and credentials are the tool's).
- Generated code passes `blood check` and `blood lint` with 0 findings and its own tests the
  moment it is generated; gate 8 (`tools/vein-accept`) proves it on real apps, SQLite and
  PostgreSQL, full and `--api`.
- An edit inserts before its anchor line, once. An `optional` edit whose file or anchor is missing
  is skipped by `vein generate` with a `skip <path> has no line '<anchor>' … add it there by hand:
  <line>` note; the 0.6.0 anchors are optional (`// vein:roots`, `# vein:recurring`, `# vein:pins`,
  `// vein:imports`), so an app made before 0.6.0 gets `skip` lines, not a refused plan.
- A source is refused before anything else when its tag, rev, dir or URL breaks the character
  rules. A mailbox pattern is refused outside `[A-Za-z0-9._+*@-]` (so it can never end or escape
  its string literal) or with a domain-side `*` other than the whole domain or a whole first label.
- Reserved names: Blood's keywords but `provide` and `try` (accepted from 0.6.0), the job names
  `StorageSweep` and `SessionTrim`, and the type names `StorageSweeps`, `Walked`,
  `ExpiredSessions`, `SweepTestKeys`, `SweepTestBlobs`, `SweepTestStuckBlobs`, `SweepTestLines`,
  `SweepTestLog`, `TrimTestKeys`, `TrimTestLines`, `TrimTestLog`, among others the generators
  declare.
- What a new full app gets from 0.6.0: the nightly `StorageSweep` (`app/storage_sweep.blood`, task
  `storage_sweep` at 04:00 UTC: the `sweep_unattached` walk, at most 20 calls of 500, then
  `sweep_disk_tmp`; logged on `<app>.storage`; never fails its job); the retention settings
  `storage.sweep_grace_hours` (24, 2–87,600), `cable.retention_hours` (24, 1–87,600),
  `jobs.failed_retention_days` (30, 1–3,650), `jobs.runs_retention_days` (7, 1–3,650), commented
  in `config/app.toml`, refused at start out of range (`the settings are not valid: <key>: from …
  to …`); the cable given its retention (`PubSub.DbWith` on SQLite, `vein.cable.pg.PubSub` with
  `retention` on PostgreSQL); `public/favicon.svg`; the anchors above. `--api` apps with
  `vein generate authentication` get the nightly `SessionTrim` (`app/session_trim.blood`, 04:15
  UTC, sessions past their 30 days, 1,000 a statement, at most 100,000 a night, logged on
  `<app>.sessions`) and an index on `sessions.created_at`.
- `vein generate mailbox <Name> <pattern>` (full apps only): the relay as its own process root
  `MailRelay` at `// vein:roots`, `route_mail` with `// vein:mailbox-arms`, the jobs `Inbound { id
  }` and `MailboxSweep` (nightly 03:30 UTC: `expire_pending`, then `sweep`, never failing), the
  migration, the credential `mailbox.ingress_password` (32 random bytes the tool seals), the settings
  `mailbox.max_bytes` (25 MiB, at most 100 MiB) and `mailbox.retention_days` (30, at most 3,650; a
  non-number warns at start and uses the default), and the tests. The relay judges, before the
  body: the host guard (403), the password (401), a `Content-Length` (411 without one) of at most
  `mailbox.max_bytes` (413), the type (415), two bodies at once (503); with `web.force_tls` on a
  non-HTTPS relay request is refused 403, even from the same machine.
- A `rich_text` field makes no column: an accessor, `create_with`, `patch_with` and a `destroy`
  that write or remove the rich text in the row's transaction, a `<textarea>`, and `render` in
  `show`; an `--api` app answers it as stored and as `<field>_html`, and keeps no embed.
- PostgreSQL apps read `database.url` and `queue.database.url` through `vein.Secrets` as
  `std.Redacted<str>`, exposed only where a pool is opened; the cable gets a pool of its own (one
  connection, 5 s connect timeout). `serve --prepare` and `db` say on PostgreSQL whether the
  database is missing, the user or password refused, or the server unreachable.
- The generated `Dockerfile` runs Blood's installer only when its SHA-256 is
  `BLOOD_INSTALLER_SHA256` (the sum covers the installer script, not what it downloads).

## Limits

- **The nightly clean-up walk is capped** at 10,000 candidates from the lowest id with no place
  kept between nights (L-walk-limit): an app holding more than 10,000 files by its own references
  to `vein_blobs`, older than its orphans, reaches no orphan until it raises `MOST_SWEEP_ROUNDS` in
  its `app/storage_sweep.blood`.
- An app made before 0.6.0 is not regenerated: its upgrade is by hand (the site's upgrade page
  lists the lines).
- The jobs' arm line for an inbound message is held by gate 8, not by a generated test (L-job-arm).
- An app on another store than disk changes `Blobs.Disk("storage")` in two places (the worker's
  `Mailboxes.Live` and `serve_site`) and leaves the temporary files' sweep out.
- `blood build` (0.0.25) refuses a nested `provide` around `vein.job.work` once an app has one
  app-lifetime service more than mailer, authentication and mailbox; generated apps call
  `work_beside` for that reason (`plans/upstream.md`).

## Personal data

`vein.gen` stores nothing; it writes the app code that keeps personal data and the jobs that delete
it.

| Store (in a generated app) | Setting (default) | Deletion path |
|---|---|---|
| `users` (email, password hash) | none | the app's own `destroy` |
| `--api` sessions (token digest) | the token's 30 days (`TOKEN_SECONDS`) | the nightly `SessionTrim`, 1,000 a statement, at most 100,000 a night |
| stored files nothing is attached to | `storage.sweep_grace_hours` (24) | the nightly `StorageSweep` |
| inbound mail | `mailbox.retention_days` (30) | the nightly `MailboxSweep` |
| live-update messages | `cable.retention_hours` (24) | the cable's trim and cap |
| failed jobs, recurring runs | `jobs.failed_retention_days` (30), `jobs.runs_retention_days` (7) | `jobs schedule` |

The nightly jobs need `jobs work` and `jobs schedule` running.
