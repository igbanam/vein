# Upgrading an app made by Vein 0.5.0 to 0.6.0 (the steps as run)

Wave 4, Task 13 part a (WP-4-read-app), 2026-12-28/29. This is the upgrade section of
`plans/wp/release-notes-0.6.0.md` and the source Task 13c turns into the site's "From v0.5.0 to
v0.6.0". Every step below was run, in this order, on two apps; a step that was not run is not
written here, and "What was run, and what was not" at the end says what was left out.

## The two apps

Both were made by the RELEASED `vein` 0.5.0, built from the README recipe at tag `v0.5.0` (the
host package naming `https://github.com/igbanam/vein.git`, `tag: "v0.5.0"`; `vein about` printed
`vein 0.5.0` and `blood toolchain 0.0.25`), each with a store of its own outside the repository:

```sh
vein new shop                                 # and: vein new pgshop --database postgresql
cd shop
vein generate scaffold Post title:str body:str
vein generate job Cleanup
vein generate mailer Notifications welcome
vein generate authentication
vein generate channel Chat
```

`vein generate channel` in 0.5.0 ends with two notes (pin the page module in
`config/importmap.toml`, import it in `assets/application.js`); both were followed by hand, as a
0.5.0 user would. Then, still on 0.5.0: `vein db migrate` (5 migrations applied; the PostgreSQL app
on PostgreSQL 19.0 in a container, its URL in `.env`), one post written into each database ("Before
the upgrade"), and `vein ci`: `ci: ok (2 steps)`, 118 of 118 tests passing, in each app.

The upgrade was then made against Vein at commit 0cab1dd (the wave-4 trunk with every build task
merged). Where a step below says `tag: "v0.6.0"`, the run used `url: "file://<this checkout>",
rev: "0cab1dd…"` in its place, as the 0.5.0 upgrade did before its tag existed; the release
closes that difference.

To see what an app made by 0.6.0 has that one made by 0.5.0 lacks, the same commands were also run
with the 0.6.0 `vein`, and each file compared. Everything listed under "Recommended" is that
comparison, file by file; nothing else differs (`db/migrations.blood` only by the migrations'
timestamps).

## Required: four steps

After these, `vein check` is clean and `vein test` passes, on both apps, with no change to the
app's code.

### 1. Rebuild `vein`

Build `vein` from the README recipe, which now names `tag: "v0.6.0"` (the toolchain stays
`0.0.25`; the grants are unchanged), and put it on your `PATH`. `vein about` prints `vein 0.6.0`.

### 2. Raise the pin in `package.blood`

Change `tag: "v0.5.0"` to `tag: "v0.6.0"` on every `vein*` dependency, the `vein.testing` line
under `test_deps` included (19 lines in these apps). Nothing else in the file changes: the
`toolchain: "0.0.25"` line, the dependencies, capabilities and grants are what 0.6.0 writes for the
same app, compared line by line. A PostgreSQL app still names no `pg` dependency, and builds.

### 3. Update the lock

```sh
blood pkg update
```

It moves every `vein*` package to the new commit (`~ vein.web (ed8787ef281c -> 0cab1dd56b0c)` and
so on) and rewrites `package.lock`. (With a `file://` source, `BLOOD_PKG_ALLOW_LOCAL=1` is needed
for a `blood` command you type yourself; `vein` sets it for its own.)

### 4. Check and test

```sh
vein check
vein test
```

On both apps: `check: ok` (`ok: 0 lint findings`, `the schema is up to date`), and `vein test`
`passed=118 failed=0`. There is no migration in this release: the upgraded binary served the
database the 0.5.0 one had migrated (`/up`, `/posts`, `/session/new` 200; the post written before
the upgrade on the index). The new Content-Security-Policy arrives with no change to the app:
`default-src 'self'; script-src 'self' 'nonce-…'; style-src 'self'
'sha256-WAyOw4V+FqDc35lQPyRADLBWbuNK8ahvYEaQIYF1+Ps='; base-uri 'self'`. `/favicon.svg` is 404 until
step 6.

What changed without an edit, and may need one:

- **Settings lists replace.** A list set in a later layer (an environment's section, `.env`, a
  variable, the credentials) now replaces the earlier list whole, and an empty list clears it
  (0.5.0 laid it over item by item). Seen on the upgraded SQLite app with `web.hosts = ["127.0.0.1",
  "b.example"]` in `[default]` and `web.hosts = ["127.0.0.1"]` in `[development]`: a request with
  `Host: 127.0.0.1` 200, `Host: b.example` 403. Check each environment's section, any
  `<APP>_WEB__HOSTS` variable and the credentials for a list that relied on the old rule, and in
  particular for an EMPTY `web.hosts`, which now accepts every host (`serve` warns at start when the
  server is bound beyond loopback).
- **The request log** no longer has the `route` field.

## Recommended (each run on both apps, in this order)

Copy each from an app made by 0.6.0 with the same generators; they are what such an app has. Steps 7
and 8 matter before running a generator, step 11's `work_beside` before `vein build` in some apps.

### 5. `.gitignore`

Add the line `.env*`.

### 6. The icon

Copy `public/favicon.svg` from a new app, and add `<link rel="icon" href="/favicon.svg">` to the
`<head>` of `app/views/layouts/application.html.vein` and of `public/404.html`, `409.html`,
`422.html` and `500.html`. After it `/favicon.svg` is 200.

### 7. The generators' anchors

- `config/importmap.toml`: the line `# vein:pins` at the end of `[imports]`.
- `assets/application.js`: a line `// vein:imports` (a generator adds its `import` above it).
- `config/recurring.toml`: the line `# vein:recurring` as the file's last line.
- `main.blood`, in `serve_site`: write the provide of the three roots one per line, ending with the
  anchor:

  ```
  provide {
      Site.Web(web),
      Site.Root(web),
      Site.Tick,
      // vein:roots
  } {
  ```

Without them, generators write what they can and print a `skip` line with the text to add. On the
upgraded apps before this step (both alike):

```
$ vein generate channel Room
  skip    config/importmap.toml has no line '# vein:pins', so this was not added; add it there by hand: "channels/room" = "channels/room.js"
  skip    assets/application.js has no line '// vein:imports', so this was not added; add it there by hand: import "channels/room"
$ vein generate mailbox Support support@*
  skip    main.blood has no line '// vein:roots', so this was not added; add these lines there by hand:
          // The mail relay wraps the root: after Site.Root(web) in serve_site's provide.
          MailRelay(web),
  skip    config/recurring.toml has no line '# vein:recurring', so this was not added; add these lines there by hand:
          [[task]]
          name = "mailbox_sweep"
          cron = "30 3 * * *"
          job = "MailboxSweep"
```

The mailbox's two `skip` lines were changed after this run, by ruling L-fw-skip-lines (wave 4's
final-review fix wave): the run printed each insert joined on one line (`add it there by hand: //
The mail relay wraps the root: … MailRelay(web),` and `[[task]] name = "mailbox_sweep" …`), which
pasted as printed mounts nothing or is not TOML. They are shown above as v0.6.0 prints them,
from a run of the fix branch's `vein` on a new app with both anchors removed; the channel's two
lines (single-line inserts) are unchanged.

`vein generate model`, `controller`, `resource`, `scaffold` (with a `rich_text` field), `migration`,
`job` and `mailer` printed no `skip` line. After the step, the same `channel`, `mailbox`, `scaffold
Article title:str body:rich_text` and `mailer Weekly summary` printed none, and `vein ci` passed
(260 of 260 tests on the SQLite app, 256 of 256 on the PostgreSQL app), `vein build` too.

### 8. The mail preview's sandbox (before `vein generate mailer`)

In `app/mailers/previews.blood`, add `.with_header("Content-Security-Policy", "sandbox")` to the
`html_part` reply (a new app puts the comment "A mail's HTML is shown as the mail carries it, so it
runs nothing and submits nothing here: `sandbox` puts it in an origin of its own, with no script
and no forms." above it). A mailer generated after the upgrade comes with a test for it, which
fails without this line: on the upgraded SQLite app `vein generate mailer Weekly summary` then
`vein test` gave `assert failed in shop:shop.the summary mail's preview shows its html part under
a sandbox policy (app/mailers/weekly_tests.blood:27)`, 207 of 208; with the line, 208 of 208. A new
app's `app/mailers/<name>_tests.blood` has that test for each action; copy it for the mailers you
have (here `notifications_tests.blood`).

### 9. The password reset page

In `app/controllers/passwords.blood` (apps with authentication):

- add the function `reset_page(move reply: http.Response) -> http.Response` (the two headers
  `Referrer-Policy: no-referrer` and `Cache-Control: no-store`), call it in `edit` for the reply it
  wraps today, and wrap `update`'s 422 reply in it: the form shown again after a refused password
  then carries both headers;
- after `deliver_mail(...)?` in `send_reset_mail`, the log line `std.Log.log(.Info,
  "<app>.passwords", "reset mail sent", [.Uint("to_count", 1)])`.

A new app's `app/controllers/authentication_tests.blood` has two tests for the 422's headers ("a
reset form shown again after a refused password is kept in no cache", "… is sent with no
referrer"); copy them.

### 10. The session cookie's name

In `main.blood`: the setting `@config.Config(key: "web.session_cookie") pub session_cookie: str =
"_session"` in `Settings`; `session_cookie: settings.session_cookie.clone(),` in `web_config`;
the functions `cookie_name_issues` and `is_token_byte`, and in `run`, beside the other settings
checks, `let refused_cookie = cookie_name_issues(settings.session_cookie)` and `if
!refused_cookie.is_empty() { return failed("the settings are not valid", refused_cookie) }`. In
`config/app.toml`, under `[production]`, `web.session_cookie = "__Host-<app>_session"` with its
comment. Changing the name signs every user out once; keep `web.force_tls = true` in production
(a browser drops a `__Host-` cookie sent over plain HTTP). Development keeps `_session` (seen:
`Set-Cookie: _session=…`). A new app's `app/app_tests.blood` has four tests of the check.

### 11. Clean-up and retention

- Copy `app/storage_sweep.blood` and `app/storage_sweep_tests.blood` from a new app (same app name,
  same database engine).
- `app/jobs.blood`: the variant `StorageSweep` (with its doc line) in `Jobs`, and the arm
  `.StorageSweep => StorageSweeps.sweep(),`.
- `main.blood`:
  - the constants `MOST_DAYS_KEPT`, `MOST_HOURS_KEPT`, `LEAST_SWEEP_GRACE_HOURS`;
  - in `Settings`, `failed_retention_days` (`jobs.failed_retention_days`, 30),
    `runs_retention_days` (`jobs.runs_retention_days`, 7), `sweep_grace_hours`
    (`storage.sweep_grace_hours`, 24), `cable_retention_hours` (`cable.retention_hours`, 24);
  - the functions `retention_issues`, `setting_in_range`, `days_kept`, `schedule_config`,
    `hours_kept`, and in `run` `let refused = retention_issues(settings)` with its `failed(…)`;
  - `StorageSweeps,` at `// vein:services`, and at `// vein:layers`
    `StorageSweeps.Live(settings.database.clone(), hours_kept(settings.sweep_grace_hours)),`
    (SQLite) or `StorageSweeps.Live(hours_kept(settings.sweep_grace_hours)),` (PostgreSQL, after
    step 12);
  - the cable's retention: `vein.cable.PubSub.DbWith(vein.cable.Config { retention:
    hours_kept(settings.cable_retention_hours) })` for `vein.cable.PubSub.Db` (SQLite), or
    `vein.cable.pg.Config { retention: hours_kept(settings.cable_retention_hours) }` for
    `vein.cable.pg.Config {}` (PostgreSQL);
  - `vein.job.schedule(tasks, schedule_config(settings))` for `vein.job.schedule(tasks)`;
  - the function `work_beside`, called from `work_jobs` for the `provide` that runs the worker on
    the app's own database when the queue has one of its own. Without it, an app with a mailer,
    authentication, a mailbox and `StorageSweeps` is refused by `vein build` (seen:
    `[lower] unsupported ownership: BIR ownership rule UseUninit: reading from an uninitialized or
    already-moved slot (shop:shop.work_jobs) at main.blood:506:79`; `check` and `test` pass).
- `config/recurring.toml`: the `storage_sweep` task (`cron = "0 4 * * *"`, `job = "StorageSweep"`)
  and its comment, above `# vein:recurring`. `jobs schedule` then starts with it (`scheduling
  env=development tasks=1`).
- `config/app.toml`: the commented block of retention settings in `[default]` (each at its
  default).
- A new app's `app/jobs_tests.blood` has nine tests of the retention settings; copy them.

### 12. PostgreSQL apps: the database URL as a secret

The app keeps working without this step, but `vein generate mailbox` and `vein generate
authentication --api` write code that calls `database_url()`. Without it, after `vein generate
mailbox` on the pin-only PostgreSQL app, `vein check` stops with `[load] rejected unbound_name:
database_url (app/mailboxes.blood) at app/mailboxes.blood:275:22`. On the PostgreSQL app it was
run right after step 4, before steps 5 to 11 and 13 to 14, in this order (1 to 5, then 7, then 6):

1. In `main.blood`'s `Settings`, delete the `database` field (`database.url`) and the
   `queue_database` field (`queue.database.url`) with its two doc lines. `config/app.toml`, the
   credentials, `.env` and `<APP>_DATABASE__URL` keep their `database.url`.
2. Replace the function `queue_database(settings)` with a new app's `DEFAULT_DATABASE_URL`,
   `database_url()`, `queue_apart()`, `queue_database_url()` and `describe_reached`.
3. Write `sql.pg.Pool.open_url(database_url().expose())?` for each
   `sql.pg.Pool.open_url(settings.database)?`; `sql.pg.Pool.open_url(queue_database_url().expose())?`
   for each pair `let queue = queue_database(settings)` / `sql.pg.Pool.open_url(queue)?` (six in
   these apps), deleting the `let queue` line; and `!queue_apart()` for each
   `settings.queue_database.is_empty()`.
4. Add `vein.Secrets` to the `needs` of every function whose `needs` lists `std.sys.TlsRoots`:
   `prepare`, `database`, `seed_database`, `work_jobs`, `schedule_jobs`, `relay_jobs`,
   `relay_once`, `relay_batch`, `failed_jobs`, `act_on_failed` (ten in an app made by 0.5.0;
   `work_beside`, from step 11, is the eleventh).
5. With authentication: in `app/controllers/passwords.blood`, `pub layer PasswordResetMail:
   PasswordResets needs { HostServices, std.Log, vein.mail.Delivery, vein.Secrets }` calling
   `send_with_database(email, database_url())`; that function's parameter `database:
   std.Redacted<str>` and its open `sql.pg.Pool.open_url(database.expose())`; in `main.blood`
   `PasswordResetMail,` for `PasswordResetMail(settings.database.clone()),`.
6. For the new messages of `serve --prepare` and `db`, change the three
   `describe_record(e)` in the `migrate`/`run_database`/`seed` failures of `prepare`, `database` and
   `seed_database` to `describe_reached(e, pool)`. (Copying `describe_reached` alone changes
   nothing: the upgraded app still said `serve --prepare cannot migrate: database error
   Error.Internal` for a missing database.) After it: `serve --prepare cannot migrate: the database
   database.url names does not exist: create it once (createdb, or CREATE DATABASE as a user allowed
   to), then start again`, exit 1; against the real database `prepared migrations=0` and `/up` 200.
7. Optional, a full app's cable pool: copy `CABLE_CONNECT_TIMEOUT_MS` and `cable_pool_config` and
   write `let cable_pool = sql.pg.Pool.open(cable_pool_config(database_url())?)?` for `let
   cable_pool = sql.pg.Pool.open_url(settings.database)?` (one connection, a 5 s connect timeout).
   `pg` needs no line in `package.blood` for it.

After 1 to 5: `vein check` `check: ok`; after 7, `vein test` 118 of 118. Neither the server's
password nor the URL appeared in any output.

### 13. The process root (`app/site.blood`)

From a new app: `vein.web.Session` in `Site.Live`'s needs and `upload_target_counted`,
`is_user_id` and `SIGNED_IN_KEY` (upload targets counted per signed-in user; the `.Post` arm of the
target route calls `upload_target_counted()`); `upload_slot_ns()` for `UPLOAD_SLOT_NS`; in the
root, every reply of its own through `vein.web.finish_early(req, reply, config)` (the upload's 404,
422 and 503, the new 411 for a `PUT` with no `Content-Length`, and the cable's refusals through
`root_outcome`), so each writes one request record with its token masked; the doc comments with
them. A new app's `app/app_tests.blood` has the tests (the 411, the records, the per-user counts,
the slot, the 413 for a 2 MiB form and the large upload without a CSRF token); copy them.

### 14. Smaller copies

- `Dockerfile`: the installer's checksum check (the two lines after the `curl`, and the comment
  above it), and below the build line the comment "Another blood command (check, test) goes in that
  RUN with &&: in a later RUN it fails, errno 18." Keep `RUN blood pkg fetch`.
- `config/app.toml`: the header's sentence about lists ("A list set in a later layer replaces the
  earlier list whole.") and, above `web.hosts`, "An empty list accepts every host (serve warns of it
  when bound beyond loopback)."
- `app/channels/<name>.blood`: the channel's doc comment (where a `Broadcast` goes, what is kept,
  the 64 KiB a second; `publish_to_channel` and `vein.turbo.broadcast` for server code); the page
  module's first comment in `assets/channels/<name>.js`.
- `app/controllers/posts_tests.blood` (scaffold tests): `let _ = sql"UPDATE posts SET created_at =
  created_at + 3600000000000 WHERE id = ${_older.id}".exec()?` for the `sql.exec_script("…
  ${_older.id}")?` line.
- `AGENTS.md`: the skill's line after the first paragraph ("How to write a Vein app, its traps and
  what differs from Rails: https://github.com/igbanam/vein/blob/v0.6.0/skills/vein/SKILL.md"); in a
  PostgreSQL app the `serve --prepare` sentence becomes "`serve --prepare` opens the database
  (which must exist already: `createdb` it once) and migrates it before serving".

### After every step

| | SQLite app | PostgreSQL app |
|---|---|---|
| `vein check` | `check: ok` | `check: ok` |
| `vein test` | 171 of 171 | 170 of 170 |
| served | `/up`, `/posts` (the old post), `/session/new`, `/favicon.svg` 200 | `/up`, `/posts` (the old post), `/favicon.svg` 200 |
| `jobs schedule` | `scheduling env=development tasks=1` | the same |
| a copy, after `generate channel`, `mailbox`, `scaffold … body:rich_text`, `mailer`: `vein ci` | 260 of 260, no `skip` line | 256 of 256, no `skip` line |
| that copy's `vein build` | ok | ok |

The app is then what 0.6.0 writes for the same commands: `diff` against such an app shows only the
migrations' timestamps (and, here, the `file://` source).

## Not applicable to these apps, so not run

- An app with its own `content_security_policy`: add `vein.web.TURBO_PROGRESS_BAR_STYLE_SOURCE` to
  its `style-src` (and `base-uri 'self'` if wanted).
- Server code that fed a channel's followers with `vein.cable.PubSub.publish(stream, …)` calls
  `vein.cable.publish_to_channel(stream, data)`; a Turbo page fed from a channel's `Broadcast` is
  fed with `vein.turbo.broadcast` from server code; an app with a channel and an event stream of one
  name clears `vein_cable_messages` at deploy (`DELETE FROM vein_cable_messages`) or accepts that
  window (up to the retention period). Neither app had such code.
- `--api` apps (`# vein:recurring` at the end of `config/recurring.toml`; `app/session_trim.blood`
  or `vein generate authentication --api`; the `sessions.created_at` index; API apps' calls of
  `vein.web.before_routing_without_assets`): no API app was upgraded.
- An app with a mailbox (`sweep_mail`): mailboxes are new in 0.6.0.

## What was run, and what was not

Run, on both apps: steps 1 to 14 (step 12 on the PostgreSQL app only), each `vein check` and `vein
test` above, the servers and `jobs schedule`, the generators on copies before and after step 7; on
the PostgreSQL app the database was PostgreSQL 19.0 in a container on loopback (`postgres:19`).
Also run: what an app that skips step 12 sees; the mailer test without step 8; `vein build`
without `work_beside`.

Not run: the tag (the run used `rev:` on a local Git source, see above); building the image from
an edited `Dockerfile`, and a deploy; PostgreSQL 15 for the upgraded app (gate 8 runs a NEW
PostgreSQL app on 15 and 19); a relay message, a storage sweep or a password reset through the
worker of an upgraded app (their tests ran, and gate 8 runs them on new apps); `vein dev`; Safari
or Firefox; the settings-lists change on 0.5.0 itself (0.5.0's notes say how it read lists); an
app made by 0.4.0 or earlier taken straight to 0.6.0.
