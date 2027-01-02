---
name: vein
description: How to write and change a Vein app (a Rails-like web framework in Blood). Use when working in a folder made by `vein new`, or when asked to add models, controllers, views, jobs, mail, live updates, files or rich text to one. Covers the commands, where things live, what differs from Rails, and the traps.
---

# Writing a Vein app

Vein is a Rails-like framework written in Blood. An app is a Blood package: plain structs with
derives, services with layers, and effects named in signatures (`needs { … } fails { … }`). Read
the app's `AGENTS.md` first; this file is the general guide, and the package READMEs under
`pkg/vein/*/README.md` at the app's Vein tag hold each package's exact guarantees and limits.
Check any API you are unsure of with `blood show --sig <name>` or `blood map --sig '<pkg>.*'`
inside the app: never guess a signature.

## Commands

- `vein new NAME [--database sqlite|postgresql] [--api]`: a new app (an `--api` app answers JSON
  and has no views, channels or mailboxes).
- `vein generate KIND NAME [WORDS...]`, KIND one of `model`, `controller`, `resource`, `scaffold`,
  `migration`, `job`, `mailer`, `channel`, `mailbox`, `authentication` (no NAME), `editor` (no
  NAME). Fields are `name:type`, type one of `str i32 i64 bool f64 decimal time date bytes json
  references rich_text`, `?` for nullable (`bio:str?`). `mailbox` takes a pattern (`support@*`).
  An app's first `rich_text` field in a full app also writes the rich-text editor (Lexxy, its
  upload script, two import-map pins, the route `POST /vein/richtext/embeds` in `app/editor.blood`
  and `web.editor_images = true`); `generate editor` writes the same into an app made before
  0.7.0, whose forms you then swap by hand (the site's upgrading page).
- `vein dev` (serve and rebuild on change), `vein check`, `vein test`, `vein ci` (the steps of
  `config/ci.toml`; run it before you call a change done), `vein build`, `vein views build`,
  `vein routes`, `vein about`, `vein credentials show|edit`, `vein db
  create|migrate|rollback|seed|reset|check`.
- The app binary answers `serve [--prepare]`, `db …`, `jobs work|schedule|relay|failed|retry
  ID|discard ID`, `routes`, `credentials`, `version`. Nightly clean-ups and recurring tasks run only
  while `jobs work` and `jobs schedule` run.

## Where things live

- `main.blood`: settings (`Settings`), keys, logging, the admin commands and the app-lifetime
  `provide` (`// vein:layers`, `// vein:services`).
- `app/site.blood`: `Site` (every route), `Site.Web` (the request path), `Site.Root` (the process
  root: live-update streams, sockets, the upload route), `Site.Tick` (pumps broadcasts every
  100 ms).
- `app/controllers/`, `app/models/`, `app/views/*.html.vein` (compiled into `gen/`; never edit
  `gen/`), `app/jobs.blood` and `app/jobs/`, `app/mailers/`, `app/channels/`, `app/mailboxes/`,
  `app/storage_sweep.blood` (the nightly file clean-up).
- `db/migrate/` (one migration per file, listed in `db/migrations.blood`), `db/seeds.blood`.
- `config/app.toml` (settings per environment), `config/credentials.enc` (secrets; opened with
  `config/master.key` or `VEIN_MASTER_KEY`; never commit, print or log the key),
  `config/recurring.toml`, `config/importmap.toml`, `config/ci.toml`.
- `assets/` (your CSS and modules), `assets/vein/` and `assets/vendor/` (Vein's scripts and the
  vendored Turbo, Stimulus and, with rich text, Lexxy: do not edit), `app/editor.blood` (the
  editor's embed route, with rich text), `public/`, `storage/` and `tmp/` (not committed).

Generators edit files at `// vein:…` and `# vein:…` anchor comments: keep them. An app made before
0.6.0 lacks the newer anchors, and a generator prints a `skip` line with the text to add by hand;
an app made before 0.8.0 lacks `// vein:host-layers` (in `main`'s `provide`) and `// vein:run-needs`
(in `run`'s `needs`), where a mailer puts its TLS (the site's upgrading page adds them).

## What the code looks like

A model is a struct with derives; validation is attributes on the draft:

<!-- sample: repo:examples/blog/app/models/post.blood -->
```blood
/// A stored post. Its body is a rich text kept apart from the row (`Post.body`; changed by hand:
/// it was a `body` column until the migration `move_post_bodies_to_rich_text`).
@derive(sql.Table, vein.record.Model, vein.model.Named, vein.model.Fields, Eq, Show)
@sql.Table(name: "posts")
@vein.model.Named(singular: "post", plural: "posts")
pub struct Post {
    pub id: i64
    pub title: str
    // ...
}
// ...
@derive(vein.record.Draft, vein.model.Validate, vein.web.Params, vein.model.Named, vein.model.Fields)
@vein.model.Named(singular: "post", plural: "posts")
pub struct PostDraft {
    // ...
    @vein.model.Validate(presence: true, max: 10000)
    pub title: str
}
```

A controller is a service; its `.Live` layer names every effect it uses. An action turns a
record failure into the right status with `vein.web.record.reply` (404, 422, 409, else 500):

<!-- sample: repo:examples/blog/app/controllers/posts.blood -->
```blood
    fn show(id: i64) -> http.Response {
        vein.web.record.reply(try {
            let post = Post.require(id)?
            // ...
            let _page = vein.view.Page.current()
            let _body_text = Post.body(post) catch { _e => fail post_text_failure(_e, "body") }
            vein.web.html(200, views.layouts.application(_page, "Post", views.posts.show(_page, post, _body_text, cover_id, cable_token)))
        })
    }
```

A template declares its parameters first; `<%= … %>` holes are escaped by the markup gate:

<!-- sample: repo:examples/blog/app/views/posts/show.html.vein -->
```vein-template
<%@ params(_page: vein.view.Page, post: blog.Post, _body_text: Option<vein.richtext.Content>, cover_id: i64, cable_token: str) %>
<%@ needs { sql.Db, std.sys.Clock, vein.crypto.Keys } %>
<article id="<%= vein.view.dom_id<blog.Post>(post.id) %>">
<h1>Post</h1>
<%# ... %>
<dd class="title"><%= post.title %></dd>
```

A job runs in named steps, so an interrupted run resumes at the step it was in:

<!-- sample: repo:examples/blog/app/jobs/cleanup.blood -->
```blood
pub fn Cleanup.perform(job: Cleanup, mut steps: vein.job.Steps) needs { vein.job.Queue, std.Log } fails { vein.job.Error } {
    steps.run("perform") { mut _cursor =>
        std.Log.log(.Info, "blog.cleanup", "cleanup ran", [])
    }?
}
```

To keep a job with a record, enqueue it inside the record's transaction, with the queue provided
there:

<!-- sample: repo:examples/blog/app/jobs.blood -->
```blood
pub fn enqueue_in(t: sql.Tx, job: Jobs, options: vein.job.Options = vein.job.Options {}) -> Option<vein.job.Id>
    needs { sql.Db, std.Log }
    fails { vein.job.Error }
{
    provide { sql.InTx(t.id()), vein.job.Queue.Db } { vein.job.enqueue(job, options)? }
}
```

Tests are sentences in `*_tests.blood` beside the source, one `assert` per fact, each test with
its own `provide` list (copy `app/test_layers.blood`'s):

<!-- sample: repo:examples/blog/app/controllers/posts_tests.blood -->
```blood
test "an anonymous visitor asking for the new post form is sent to sign in" {
    provide {
        // ...
        Site.Web(test_config()),
    } {
        ready()?
        let _b = vein.testing.Browser.new()?
        assert _b.get("/posts/new").redirect() == .Some(SIGN_IN_PATH)
    }
}
```

## What differs from Rails

- **No reflection, no magic methods.** Fields, names, validation, params and table mapping are
  derives (`vein.model.Validate`, `vein.web.Params`, `sql.Table`, `vein.record.Model`). Model
  companions (`Post.create`, scopes, accessors) are ordinary generated source: read and edit them.
- **Effects are in the signature.** A function that touches the database, the clock, the log or a
  service says so in `needs`; a test provides each layer. A missing provider is a compile error,
  not a run-time one.
- **Every item is `pub` or `priv`.** Errors are values (`fails { … }`, `?`, `try`), not
  exceptions.
- **Markup is a type.** Views and helpers return `html.Html`, built with `vein.html"…"` or a
  `.html.vein` template; a hole in a position that could run code is a compile error.
- **Migrations run in version order**; one older than the newest applied is refused, not run:
  renumber an interleaved migration.
- **Settings lists replace.** A list set in a later layer (an environment's section, `.env`, a
  variable, the credentials) replaces the earlier list whole, and an empty list clears it;
  `<APP>_WEB__HOSTS=a,b` replaces the list, `<APP>_WEB__HOSTS__1` one item. An empty `web.hosts`
  accepts every host; an empty `web.trusted_proxies` believes no forwarded header.
- **Jobs run at least once.** Make them idempotent. A job enqueued outside the record's
  transaction can exist without the record, or the reverse.
- **No `db console`**: use the database's own client. On PostgreSQL create the database once
  (`createdb`); `serve --prepare` migrates but does not create it.
- **A page's live stream and a channel's stream never meet**, even under one name: feed pages
  with `vein.turbo.broadcast`, sockets with `vein.cable.publish_to_channel`.

## Traps

- **The content security policy.** The default allows scripts with the visit's nonce, Turbo's
  progress-bar style by hash, and nothing inline else. Never add a `csp-nonce` meta tag (Turbo
  would copy the nonce onto every script it inserts) and never add `'unsafe-inline'`. Your own
  inline `<style>` is refused: use a stylesheet. An app that sets its own
  `content_security_policy` must keep `vein.web.TURBO_PROGRESS_BAR_STYLE_SOURCE` in `style-src`.
  With the editor (`web.editor_images`), `img-src 'self' blob:` joins every page's policy, not
  only the editor's, and only when the policy names no `img-src`: one that does must add
  `blob:` itself (`vein.web.EDITOR_IMG_SOURCE`) or uploads show no preview; `serve` warns once.
  In WebKit the editor's inline styles give many `style-src-attr` reports; nothing is blocked.
  `form-action` is not set; add `form-action 'self'` if the app posts only to itself.
- **`vein check`'s code rules.** It flags `sql.unsafe_raw`; `sql.frag`, `sql.exec`,
  `sql.exec_script`, `sql.query_as/one/opt`, `sql.Db.exec`, `sql.Db.exec_script`, `sql.Db.run`'s
  text, a `sql.BatchOp`'s `sql:` and a builder's `.lit(` given anything but one plain string
  literal; `vein.crypto.Keys.Fixed` outside tests; a `vein.mail.Message`'s `html` set by hand (use
  `with_html`); and markup minted outside the gate (bare `html"…"`, `raw_trusted`, `html.build`,
  a custom `html.Render`). Fix the code; only after review add `// vein:trusted <reason>` at the
  end of that physical line (not possible for `Keys.Fixed`). Values reach SQL only as bound
  parameters: `sql"… WHERE id = ${id}"` binds `id`.
- **No trap from request data.** No `v[i]`, no unchecked `+ - *`, no `s[a..b]` on values from a
  request, a message or a row: use `get_cloned`, `saturating_*`, checked forms.
- **Keyed crypto only through `vein.crypto`.** Purposes are program constants
  (`priv const RESET_PURPOSE: str = "<app>.password_reset"`); secrets are `std.Redacted<str>`
  read through `vein.Secrets`; never put a secret, token, address or subject in a log field or an
  error.
- **Cached fragments** (`vein.view.cached`) are trusted as markup and shared between visitors:
  never cache a form, `button_to`, `csrf_meta_tags` or the import-map tags.
- **List the hosts in production.** `serve` warns of an empty `web.hosts` only when bound beyond
  loopback. `web.trusted_proxies` is not matched against the peer: only the proxy may reach the
  app's port.
- **Body limits.** A body is refused with 413 past the smaller of the route's limit (the
  server's 1 MiB unless the route's `http.RoutePolicy` raises `max_body`) and the parameter limit
  (8 MiB). A larger upload goes direct to storage; a test of the server's limit goes through
  `http.TestServer`, not `http.call`.
- **The session cookie.** Production names it `__Host-<app>_session` (`web.session_cookie`), which
  a browser keeps only over HTTPS: keep `web.force_tls = true` in production. Renaming it signs
  every user out once.
- **A hung PostgreSQL stalls every process that queries it.** Blood's `pg` (0.0.25, and still 0.0.30) has
  no read deadline: a server that stops answering (paused, packets dropped) stalls the serving worker
  reading from it, `/up` included, and `jobs work`, `jobs schedule`, `jobs relay`, `db migrate`
  and `serve --prepare`, until it answers. A stopped server only fails requests that need it; a
  connect timeout bounds only that case.
- **Lock waits.** On PostgreSQL a broadcast waits, with no time limit, while another transaction
  holds its topic's lock, and a second migrator waits for the first to finish.
- **Live updates.** `vein.cable.PubSub.Db` on PostgreSQL can skip a message (generated PostgreSQL
  apps use `vein.cable.pg.PubSub`); a broadcast inside a PostgreSQL transaction holds a lock until
  commit and can deadlock across topics: broadcast after the commit. A topic keeps its newest
  1,000 messages for `cable.retention_hours` (24).
- **Mail.** A mail sent through the job queue holds attachments up to about 250 KiB in all; send
  larger ones with `vein.mail.deliver` directly.
- **Inbound mail.** Routing reads the relay's `X-Original-To` only when the message has one; the
  relay must set it first and strip incoming ones, or a sender chooses the route. A `receive`
  must be idempotent. Let only the relay reach `/vein/mailbox/relay`; give it an `https://` URL.
- **Files and rich text.** A stored file nothing is attached to is deleted by the nightly sweep
  once older than `storage.sweep_grace_hours` (24) counted from its upload, not its detachment: an
  image uploaded for rich text must be saved within that time or its embed is dropped silently.
  The editor (`vein.view.rich_text_editor`) posts Lexxy's `<action-text-attachment sgid>`;
  `vein.richtext.write` translates it into `<vein-embed ref>` first, so code of yours that reads
  the form's text must take either, or call `vein.richtext.from_editor` first. An edit form opens
  a body with `vein.richtext.to_editor`, never the stored markup itself (the editor drops an embed
  it is given in the stored form). A caption typed on an embed is not kept. An
  app's own foreign key to `vein_blobs` with `ON DELETE CASCADE` or `SET NULL` lets the sweep
  delete or blank its rows. Make previews (`vein.storage.preview`, `analyze`) in a job, never in a
  request.
- **TLS and SQLite's randomness are services.** A connection that speaks TLS (SMTP, PostgreSQL,
  Redis) needs `tls.Tls`, and `sql.pg` also `crypto.Crypto`: `main` provides Blood's
  `tls.Unaudited` (and `crypto.Unaudited` for PostgreSQL) once, at the root, and functions name
  `tls.Tls` in their `needs`. Never provide `tls.Disabled` outside a test that never connects: it
  fails every handshake. `sql.sqlite.Memory` and `Open` need `std.sys.Random`: a test scope gives
  `std.sys.Random.Fixed` beside `sql.sqlite.Memory` (it answers the same bytes every time, so keep
  the scope's existing `std.sys.Random` layer where it has one).
- **PostgreSQL.** Every write transaction runs READ COMMITTED. Call `vein.job` claims, and
  `vein.mailbox.accept_then` and `sweep`, outside a transaction.
- **Never edit** `gen/`, `assets/vein/`, `assets/vendor/`, or the master key; do not print
  `config/master.key` or an `.env` file.

## Personal data

Every store that keeps personal data has a documented retention and deletion path (files,
inbound mail, live-update messages, `--api` sessions, failed jobs), and the clean-up jobs have
settings; the table is in each package README's "Personal data" section, and the settings are in
the app's `config/app.toml` retention block.
