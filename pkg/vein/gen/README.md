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
- `model`, `resource`, `scaffold` (with `api_only`, `rich_text_table` and `editor_files`),
  `controller`, `migration`, `job`, `mailer`, `channel`, `authentication`, `mailbox`,
  `editor(app, api_only, editor)` with `EditorFiles` (`Absent`, `Present`: whether the app has
  `assets/vendor/lexxy.js`, wave 5); `Field.parse` (kinds `str
  i32 i64 bool f64 decimal time date bytes json references rich_text`, `?` for nullable).
- `package_text(text, packages, source)`, `mailer_packages()`, `mailbox_packages()`,
  `rich_text_packages(api_only)`, `package_graph()`, `script_files(names)`.
- Constants: `VEIN_REPOSITORY`, `VEIN_VERSION` (`0.8.0`), `VEIN_TOOLCHAIN` (`0.0.30`),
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
  <line>` note (an insert of more lines: `add these lines there by hand:`, then each line on its
  own line, indented, so they paste as printed); the 0.6.0 anchors are optional (`// vein:roots`, `# vein:recurring`, `# vein:pins`,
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
  that write or remove the rich text in the row's transaction, the editor in the form
  (`vein.view.rich_text_editor`, the templates needing `vein.assets.Manifest`; the edit form opens
  the body through `vein.richtext.to_editor`), and `render` in `show`; an `--api` app answers it
  as stored and as `<field>_html`, and keeps no embed.
- The rich-text editor (wave 5): in a full app whose `EditorFiles` is `Absent`, `model`, `resource`
  and `scaffold` with a `rich_text` field also apply the editor's plan, which `editor` applies
  alone (`vein generate editor`; an `--api` app is refused, and an app that has the editor gets a
  note and nothing written): `script_files(["lexxy", "vein_editor_upload"])` (Lexxy's script,
  four stylesheets, licence and notices under `assets/vendor/`, `assets/vein/editor.css` and
  `assets/vein/editor_upload.js`), `app/editor.blood` (the embed route's reply: 1 KiB body,
  60 an hour per signed-in user else per client, 200/404/413/422/429/500) and its 15 tests, the
  pins `"lexxy" = "vendor/lexxy.js"` and `"@rails/activestorage" = "vein/editor_upload.js"` at
  `# vein:pins`, the route at `// vein:mounts`, `// vein:site-needs` and `// vein:mount-impls`,
  `web.editor_images = true` before `[development]` in `config/app.toml`, and the setting in
  `main.blood`'s `Settings` and `web_config`. Every edit is `optional`, so an app missing an
  anchor gets a `skip` line with the text to add. It does not rewrite existing forms.
- PostgreSQL apps read `database.url` and `queue.database.url` through `vein.Secrets` as
  `std.Redacted<str>`, exposed only where a pool is opened; the cable gets a pool of its own (one
  connection, 5 s connect timeout). `serve --prepare` and `db` say on PostgreSQL whether the
  database is missing, the user or password refused, or the server unreachable.
- The generated `Dockerfile` runs Blood's installer only when its SHA-256 is
  `BLOOD_INSTALLER_SHA256` (the sum covers the installer script, not what it downloads).
- `serve --prepare`, as the generated `main.blood` and `AGENTS.md` say (ruling
  L-prepare-sentence): on SQLite it creates the database if it is missing (its folder is made, and
  opening it makes the file); on PostgreSQL it creates nothing: the database must exist already
  (`createdb` it once). Then it applies the pending migrations under the migrator lock.
- A new app's `AGENTS.md` names the Vein skill of the version that wrote it:
  `https://github.com/igbanam/vein/blob/v0.8.0/skills/vein/SKILL.md` (`VEIN_REPOSITORY` at
  `v${VEIN_VERSION}`, whatever source the app fetches Vein from).
- **The session cookie** (ruling L-host-cookie): every app's `Settings` reads
  `web.session_cookie` (`_session` unless set) into `vein.web.Config.session_cookie`; a new full
  app's `config/app.toml` sets `web.session_cookie = "__Host-<app>_session"` under
  `[production]`, with the comment to keep `web.force_tls` on with it (a browser drops a
  `__Host-` cookie sent over plain HTTP); an `--api` app sets none. `run` refuses to start when the
  name is empty, over 256 bytes, or has a byte an HTTP token does not allow: `the settings are not
  valid: web.session_cookie: a cookie name of 1 to 256 letters, digits and the marks an HTTP token
  allows` (the key, never the value; `cookie_name_issues`, `is_token_byte`).
- A new app's `.gitignore` lists `.env*`.
- The mail previews' HTML part (`/vein/mail/<mailer>/<action>/html_part`, development only) is
  answered with `Content-Security-Policy: sandbox`; each mailer's tests hold it, one test per
  action.
- `vein generate authentication`: the reset form shown again after a refused new password (422)
  carries `Referrer-Policy: no-referrer` and `Cache-Control: no-store`, as the reset page does;
  the reset job logs `Info` on `<app>.passwords`, `reset mail sent` with `to_count` only, after the
  mail is handed to delivery.
- The process root's body limits are stated in `app/site.blood` (`body_limit`'s doc, ruling
  L-params-limit-2): a body is refused past the smaller of the route's limit (1 MiB unless the
  route's policy raises it) and `vein.web`'s parameter limit (8 MiB); the app's tests hold that a
  form of 2 MiB is refused with 413 by the server (through `http.TestServer` and `Site.Root`).
- The relay's message slot (`vein generate mailbox`) is held for twice the server's idle time
  (`http.ServerConfig {}.config.idle_ms`, 60 s, so two minutes), as the upload slot is.
- A scaffold's generated tests bind values in their statements (`sql"UPDATE … WHERE id =
  ${_older.id}".exec()`); none builds a statement by interpolation into `exec_script`.
- A generated channel's comment says that its `Broadcast` never reaches a page and that server
  code reaches the channel's followers with `vein.cable.publish_to_channel(stream, data)`.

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
