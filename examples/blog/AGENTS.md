# blog: agent guide

A Vein app (a Rails-like framework written in Blood). Read this first.
How to write a Vein app, its traps and what differs from Rails: https://github.com/igbanam/vein/blob/v0.8.0/skills/vein/SKILL.md

## Commands

- `vein dev`: serves the app on http://localhost:3000 and rebuilds it when a file changes.
- `vein check`: compiles any templates, then `blood check`, `blood lint` and Vein's own checks.
- `vein test`: compiles any templates, then the app's tests (`blood test`).
- `vein ci`: runs the steps of `config/ci.toml` in order (`vein check`, then `vein test`) and
  stops at the first that fails. Run it before you call a change done.
- `vein generate model|controller|resource|scaffold|migration NAME field:type ...`: writes source
  and edits the files at their `// vein:...` anchors. Keep the anchor comments.
- `vein generate job NAME` adds a job; `vein generate authentication` adds users, sign-in and
  sessions.
- `vein generate mailer NAME ACTION...` adds a mailer and its templates;
  `vein generate channel NAME` adds a WebSocket channel and its page module.
- `vein db migrate|seed|reset|check`, `vein routes`, `vein build`, `vein credentials edit`:
  migrate, load `db/seeds.blood`, list the routes, build the binary, edit the secrets.

## Where things live

- `main.blood`: the process entry: settings, keys, logging and the admin commands
  (`blog serve [--prepare]`, `blog db ...`,
  `blog jobs work|schedule|relay|failed|retry ID|all|discard ID|all`, `blog routes`,
  `blog credentials`). `serve --prepare` creates the database if it is missing and migrates it
  before serving; the deployed container runs it.
- `app/site.blood`: the root service `Site` (every route) and `Site.Web`, the request path.
  `Site.Root` is the process root: it answers the cable's event streams and WebSockets and the
  upload route, and hands every other request to `Site.Web`. `Site.Tick` runs every 100 ms and
  moves new broadcasts to the open streams and sockets.
- `app/controllers/`: one service and its `.Live` layer per controller.
- `app/models/`: records. `db/migrate/`: one migration per file, listed in `db/migrations.blood`.
  `db/seeds.blood`: what `db seed` loads.
- `app/views/`: `.html.vein` templates, compiled into `gen/` by `vein views build`.
- `app/jobs.blood`: the jobs, which `blog jobs work` runs; `config/recurring.toml`: the jobs
  `blog jobs schedule` pushes on a cron schedule. `jobs failed` lists the failed jobs, `jobs
  retry` and `jobs discard` act on them, and `jobs relay` moves the jobs the app put in its outbox
  when the queue has a database of its own (`queue.database`).
- `app/mailers/`: the mailers, and the mail previews `/vein/mail` shows in development.
- `app/channels.blood` and `app/channels/`: the WebSocket channels; `assets/channels/` holds
  their page modules.
- `assets/vein/`: Vein's own scripts (`cable.js`, `upload.js`), written by `vein new`; do not edit
  them.
- `storage/`: uploaded files (`vein.storage`); `tmp/`: where previews of videos and PDFs run.
  Neither is committed.
- `app/test_layers.blood`: the provide list every test copies.
- `config/app.toml`: settings per environment. `config/credentials.enc`: secrets, opened with
  `config/master.key` or `VEIN_MASTER_KEY`; never commit the key or print it.
- `public/`: error pages and static files. `assets/`: stylesheets and scripts.

Tests are sentences in `*_tests.blood` beside the source they test.

## This example

This app lives in the Vein repository as its example, so a few things differ from an app
`vein new` writes:

- `gen/` is committed here (a new app's `.gitignore` leaves it out); a test
  (`app/views_fresh_tests.blood`) fails when a template and its compiled view differ, so run
  `vein views build` after changing a template.
- `assets/vein/cable.js` and `assets/vein/upload.js` are copies of
  `pkg/vein/cable/js/vein_cable.js` and `pkg/vein/storage/js/vein_upload.js`; the repository's
  checks compare them byte for byte. Change the package's script, then copy it. The rich-text
  editor's files, which `vein generate editor` wrote (as the 0.6.0 upgrade notes run it), are
  copies too: `assets/vein/editor_upload.js`
  of `pkg/vein/richtext/js/vein_editor_upload.js`, `assets/vein/editor.css` of
  `pkg/vein/richtext/css/vein_editor.css`, and Lexxy under `assets/vendor/` of `vendor/lexxy/`;
  copy them again when their source changes.
- Who can write: anyone reads posts and stored files; only a signed-in reader gets the post
  forms, creates, updates or deletes a post, asks for an upload target or uploads
  (`Authentication.require()` in `app/controllers/posts.blood`, `upload_refusal` in
  `app/site.blood`). Keep a test for both sides of each (anonymous refused, signed-in works) when
  you add a write.
- The parts written by hand on top of the generators' output say "by hand" in their comments:
  the cover and the live index of the posts, the post's rich-text body with the cover embedded in
  it (`app/models/post.blood`), comments by mail (`Comments.receive` in
  `app/mailboxes/comments.blood`), the Comments channel and its page module
  (`assets/channels/comments.js`, which makes its own consumer so signed-out pages open no
  socket), the clean-up job, and the seeds, which store two readers in development only
  (`db/seeds.blood`; keep that guard).
