# WP-03b: the example app on the real packages

Wave 2a, Task 17 (ruling P73). Branch `w2/wp-03b-blog`, cut from `wave-2a` at bb238b8. Owns
`examples/blog/`. WP-2A regenerates the app in wave 2b.

## Read

`AGENTS.md`, `plans/wp/briefs/COMMON.md`, `plans/wp/briefs/WP-03b-brief.md`, the task-17 brief,
design 7 and 9.15, contracts 1, 12 and 23, the WP notes of WP-20a to WP-2C and their hand-offs
(Time fields need `@sql.Table(sql_type: "BIGINT")`; `Form.open` writes the token only for
same-site actions; `finish` fills 404/409/422/500 from `public/`; `run_jobs` needs Clock and Log;
`serve` binds IPv4 or `localhost` only; P81).

## What the app is now

- `app/models/post.blood`: `Post` derives `sql.Table`, `vein.record.Model`, `vein.model.Named`,
  `vein.model.Fields`; `created_at` and `updated_at` are `vein.record.Time` with
  `@sql.Table(sql_type: "BIGINT")`. `PostDraft` derives `vein.record.Draft`, `vein.model.Validate`
  (title present, at most 120 characters), `vein.web.Params`, plus `Named` and `Fields` (below).
  `Post.all` and `Post.require` are the `Model` deriver's outputs; `Post.create` calls
  `vein.record.create`.
- `db/migrations.blood`: one `vein.record.Migration` (`create_table("posts")`: `title`, `body`,
  `timestamps()`), with `// vein:migrations`.
- `app/site.blood`: `Site.Web(config)` is design 7's layer as written (`before_routing`,
  `Visit.open`, the refusal check, the five `.Live` request layers, `Locale.Fixed`,
  `sql.QueryBudget`, `http.dispatch`, `finish`), with the four anchors of contracts 23.
- `app/controllers/posts.blood`: `index`, `new`, `show`, `create`. `create` reads
  `params_at<PostDraft>(req, "post")`; `Ok` sets the flash and `vein.web.redirect`s; `Invalid`
  re-renders the form with 422; every other failure goes through `vein.web.record.reply`.
- Views: hand-written functions marked `// stand-in: WP-2A` (layout with `csrf_meta_tags` and the
  flash, index, show, the `vein.view.Form` form).
- `main.blood`: `vein.Command.parse`; `serve` (over `http.Exchange.FromApp`, `http.Ticker.None`,
  `http.SseHub.None`, P81 worker fields), `db migrate`, `db rollback`, `version`; anything else
  prints the usage and exits 2. `// vein:layers` anchor.
- `app/test_layers.blood`: the documented `provide` list (design 9.15).
- `public/404.html`, `409.html`, `422.html`, `500.html`. `standins.blood` is gone.

## Rulings

Ruling: `PostDraft` also derives `vein.model.Named` (with `singular: "post"`) and `vein.model.Fields` — `vein.view.Form.new` needs `Fields + Named`, and the form shown again after `Invalid` must hold what was typed, under the `post[...]` names `params_at(req, "post")` reads — cost if wrong: two derives move to whatever type WP-2A's form takes.

Ruling: `index` answers its own validator through `vein.web.fresh`: ETag `posts-<count>-<max id>`, checked before rendering and sent on the 200 — `finish`'s body ETag never matches on a page that carries `csrf_meta_tags`, because every response has a fresh masked token and CSP nonce under `Random.Live` (the 304 test runs under `Random.Live` and fails when the `fresh` line is removed) — cost if wrong: once posts can be edited, the ETag must also carry the newest `updated_at`, or an edit answers 304.

Ruling: the binary seals and signs with the master key itself, `vein.crypto.Keys.Live([vein.master_key(".")])` (`VEIN_MASTER_KEY` or `config/master.key`), with no credentials file — reading `config/app.toml` and credentials is the generator's work (brief: "settings stay the constants they are"); a missing or malformed key exits 1 with a hint — cost if wrong: WP-2A switches to `key_ring(credentials_open(...))`, which invalidates sessions sealed under the bare master key.

Ruling: `main.blood` carries a private `Lines.Log` (one `level target message key=value` line per record at `Info` and above on standard error) — neither `std` (only `std.Log.Null`) nor `vein` has a `std.Log` layer at 0.0.22, so `serve` and the request log would print nothing — cost if wrong: replaced by the kernel's logger when one exists (design 10.5: readable lines in development, JSON in production). Values are printed as given; the request record's values are already filtered by `finish`.

Ruling: the tests write `public/404.html` and `public/422.html` into `std.sys.MemFs()` from constants equal to the files — `blood test` runs in the directory it was typed in (probed: `public/x` resolves against the caller's directory, not the package), so the tests cannot read the repository's files reliably — cost if wrong: the constants can drift from the files; checked equal at commit.

Ruling: `site_config()` lists the hosts `localhost` and `127.0.0.1`; `test_config()` (in `blog_tests.blood`) allows any host, keeps `force_tls` off and sets a query budget of 100 — the test browser sends no `Host`, and a `Secure` cookie never comes back over `http://localhost` — cost if wrong: none; the binary refuses other hosts with 403 (seen in Step 3).

Ruling: `package.blood` carries `// vein:deps` and `// vein:grants` (contracts 23), and `vein.testing` is a `test_deps` entry — the anchors are the generator's insertion points — cost if wrong: two comments.

## Hand-offs

- WP-2A / kernel: no `std.Log` layer exists besides `Null`; the generated `main` needs a real one (see `Lines.Log`).
- WP-2A: `vein.job.work` returns after a failing job (W2-15); this app has no job command, so the generated `main` restarts it, not this one.
- WP-2A: a page with `csrf_meta_tags` (every page of this layout) starts a session, so the first `GET /posts` sets `_session` (as `Page.current` documents). The generator's `index` should answer `fresh` as this one does.
- Lead (plan text): `blood build examples/blog` writes `./blog` in the current directory, not `examples/blog/blog`; Step 3 below used `-o`.
- Upstream: `Params` derive from another namespace (`blog.PostDraft`) works; nothing it emits failed to resolve.

## Step 3: the binary by hand

Built with `blood build --db=<store> examples/blog -o <scratch>/run/blog`, run from that scratch
folder with a copy of `public/` and `VEIN_MASTER_KEY=$(openssl rand -hex 32)`. Loopback only.

```text
$ ./blog version
blog 0.1.0                                   (exit 0)
$ ./blog db migrate
1 migration applied                          (exit 0)
$ ./blog db migrate
0 migrations applied                         (exit 0)
$ ./blog db rollback        (later, after the serve runs)
1 migration rolled back                      (exit 0)
$ ./blog db rollback
0 migrations rolled back                     (exit 0)
$ ./blog nope
usage: blog serve [--addr A] [--port P] [--workers N] | blog db migrate | blog db rollback | blog version   (exit 2)

$ ./blog serve --port 4100 &
$ curl -si http://127.0.0.1:4100/posts | head -20
HTTP/1.1 200 OK
Date: Fri, 25 Dec 2026 03:51:11 GMT
Content-Type: text/html; charset=utf-8
ETag: "posts-0-0"
Set-Cookie: _session=v1.Af8U...; Path=/; Max-Age=1209600; SameSite=Lax; HttpOnly
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
X-Frame-Options: SAMEORIGIN
X-Request-Id: daa3a98c7aaad001a168e7899026c5e7
Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-84IRBPGnnk_rBWIvnJ3H4g'
Content-Length: 358

<!doctype html>
<html>
<head><meta charset="utf-8"><title>Posts</title><meta name="csrf-param" content="authenticity_token">
<meta name="csrf-token" content="_Bwf..."></head>
<body>
<h1>Posts</h1>
<p><a href="/posts/new">New post</a></p>
<ul class="posts"></ul>
$ curl -si http://127.0.0.1:4100/nope | head -5
HTTP/1.1 404 Not Found
Date: Fri, 25 Dec 2026 03:51:11 GMT
Content-Type: text/html; charset=utf-8
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
$ kill -TERM %1
exit 0 after 0s
server log:
info vein.web.serve listening addr=127.0.0.1 port=4100 worker=0
info vein.web.request request method=GET path=/posts route= status=200 duration_ms=0 request_id=daa3... params=
info vein.web.request request method=GET path=/nope route= status=404 duration_ms=2 request_id=d0d4... params=
info vein.web.request request method=GET path=/up route= status=200 duration_ms=0 request_id=a07d... params=
```

A second run walked the form with `curl` and a cookie jar: the 404 body is `public/404.html`;
a post without the token 422; with it 303 `Location: /posts/1`; the next page shows
`<p class="flash" data-kind="notice">Post created.</p><h1>Hello &lt;b&gt;</h1>` and a reload
shows no flash; an empty title answers 422 with `Title can&#39;t be blank` and the body kept in
the textarea; `If-None-Match: "posts-1-1"` answers 304; `Host: evil.example` answers 403.
`SIGTERM`: exit 0; port 4100 free afterwards.

`--workers 2` (P81, the worker parent's first run):

```text
$ ./blog serve --port 4101 --workers 2 &
processes:
  40097 ppid 40095 pgid 40095  ./blog serve --port 4101 --workers 2
  40099 ppid 40097 pgid 40099  <run>/blog serve --addr 127.0.0.1 --port 4101 --worker 1
  40100 ppid 40097 pgid 40100  <run>/blog serve --addr 127.0.0.1 --port 4101 --worker 2
lsof: 40099 and 40100 each LISTEN on 127.0.0.1:4101
$ curl -si http://127.0.0.1:4101/posts | head -1
HTTP/1.1 200 OK
$ curl -si http://127.0.0.1:4101/up | head -1
HTTP/1.1 200 OK
$ kill -TERM 40097
parent exit 0; after 1 s no `blog serve` process remains; port 4101 free
log:
info vein.web.serve workers started workers=2
info vein.web.serve listening addr=127.0.0.1 port=4101 worker=1
info vein.web.serve listening addr=127.0.0.1 port=4101 worker=2
info vein.web.request request method=GET path=/posts route= status=200 ...
info vein.web.request request method=GET path=/up route= status=200 ...
```

## Mutation checks

Each removed alone, `blood test examples/blog/`, then restored (files compared equal).

| Mutant | Failing test |
|---|---|
| M1 the `vein.web.fresh` line in `index` | "an unchanged index answers not modified" |
| M2 `Flash.set` in `create` | "creating a post through the form redirects to it and flashes once" |
| M3 the `visit.refusal()` check in `Site.Web` | "a post without the token is refused before the action runs" |
| M4 the newest-first order in `index` | "the index lists the posts, newest first" |

## Final review fixes

- `Site.Web` finishes `before_routing` replies with `finish_early` (W2-32); test "a refused host gets the security headers and is logged once" (fails without it).
- CSRF test gets `/posts/new` first (a session exists), so the 422 is for the missing token; new "a post with another visitor's token is refused" (`Random.Live`: `Random.Fixed` would give both browsers one secret); fails with the token comparison dropped.
- Newest-first test uses `Clock.Test` and gives the lower id the later `created_at`; asserts `FirstSecond`.
- "a wrong method answers 405": `_method=delete` with a valid token on `/posts`.
- `test_config` keeps `site_config().hosts` (the browser and `http.call` send `Host: localhost`); stale "sends no host" comments fixed. `serve_site`'s last catch arm says "cannot serve", not "cannot open blog.db".
