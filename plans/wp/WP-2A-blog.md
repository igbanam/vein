# WP-2A-blog: the example app regenerated (wave 2b, Task 10)

Branch `w2b/wp-2a-blog`, cut from `wave-2b` at `2c75b82`. Scope: `examples/blog/` (replaced by
generator output, plus `blog_extra_tests.blood`) and this note; one generator fix (below).

## Read

The Task 10 brief, `plans/wp/briefs/WP-2A-blog-brief.md`, `AGENTS.md`, `plans/wp/briefs/COMMON.md`,
`plans/wp/WP-03b.md`, and the notes `WP-2A-cli.md`, `WP-2A-build.md`, `WP-2A-app.md`,
`WP-2A-scaffold.md`, `WP-2A-accept.md`.

Root `.gitignore` already carried `!/examples/blog/gen/` (P88), checked before starting.

## How the app was made

The tool, built from this worktree: `blood build --db <worktree>/.blood/store veincli.main -o
<scratch>/vein`. Then, with no file in `examples/blog` edited by hand:

```text
examples$       vein new blog --vein-path <worktree> --force     (exit 0; Workspace source)
examples/blog$  vein generate scaffold Post title:str body:str   (exit 0)
examples/blog$  vein views build                                 (7 templates, 8 files written)
```

`vein new --force` reported `force` for `package.blood`, `main.blood`, `app/site.blood`,
`app/test_layers.blood`, `db/migrations.blood`, `same` for the four error pages, and `create` for the
rest. On the first run it created `config/master.key` (0600) and `config/credentials.enc`; the app
was then regenerated once more from a clean tree with the fixed tool (below), and that run said
`keep` for both (L1): the key's SHA-256 was the same before and after. Neither file is committed.

`vein generate scaffold` first refused (`app/models/post.blood exists with other contents`): the
hand-written model, controller, views and tests are removed first (below), not overwritten.

Root `package.lock`: `blood pkg lock` at the root adds `log` (the app's P89 dependency; Task 3's
hand-off). Committed.

## Files removed (git rm), replaced by generator output

- `examples/blog/app/controllers/posts.blood`, `app/models/post.blood`: removed before the
  scaffold, which wrote its own at the same paths (git shows them as modified)
- `examples/blog/app/views/layouts/application.blood`, `app/views/posts/form.blood`,
  `index.blood`, `show.blood` (hand-written view functions; now `.html.vein` templates compiled into
  `gen/views/`)
- `examples/blog/blog_tests.blood` (the WP-03b acceptance tests; see below)

`standins.blood` was already gone (WP-03b). No other `.blood` file is left from the old app: every
file outside `gen/` is generator output except `blog_extra_tests.blood`.

## Kept: `blog_extra_tests.blood`

The WP-03b facts the generated tests (`app/app_tests.blood`, `app/controllers/posts_tests.blood`,
`app/views_fresh_tests.blood`) do not cover. It reuses `test_config` and `ready` from
`app/app_tests.blood` and copies no error page.

- "a page carries its security headers" (CSP with a nonce, `X-Frame-Options`, `nosniff`)
- "a static file gets the security headers and is logged once" (`/robots.txt` through
  `before_routing` → `finish_early`: `X-Request-Id` echoed, `X-Frame-Options`, `Referrer-Policy`,
  one `vein.web.request` record)
- "a refused host gets the security headers and is logged once" (the WP-03b `finish_early` test)
- "one request is logged once"
- "a wrong method answers 405"

Mutation: `Site.Web` returning the early reply without `finish_early` (temporary, reverted) failed
the static-file and refused-host tests (16 passed, 2 failed).

WP-03b tests not carried over, because the generated app behaves differently, not because they
were dropped by accident: "an unchanged index answers not modified" (the generated `index` answers
no `vein.web.fresh` ETag: WP-03b's hand-off to the generator is still open, see Hand-offs), "the
index lists the posts, newest first" (the generated test lists one post; `index` uses
`Post.newest_first()`), "a post with another visitor's token is refused" (the generated token test
covers a missing token only). Each could come back as an extra test; the brief keeps four facts.

## The freshness proof (P88, L6)

`app/views/posts/show.html.vein`: `<h1>Post</h1>` changed to `<h1>Post (edited)</h1>` without
`vein views build`:

```text
$ blood test examples/blog/                    (workspace root)
  fail ... blog.views.every template matches its compiled view (examples/blog/app/views_fresh_tests.blood:50)
listed=0 picked=18 executed=18 passed=17 failed=1
$ (cd examples/blog && blood test .)           (the app's folder)
  fail ... blog.views.every template matches its compiled view (examples/blog/app/views_fresh_tests.blood:50)
listed=0 picked=18 executed=18 passed=17 failed=1
```

Reverted; `vein views build`: `0 files written, 7 unchanged`; `blood test examples/blog/`: 18 passed.

## The hand run (WP-03b Step 3)

`vein check` (ok: check, 0 lint findings, check: ok) then `vein build` (`assets: 2 files` into
`public/assets`, `build: wrote blog`) in `examples/blog`, run there (it reads
`config/master.key`). Loopback only.

```text
$ ./blog version
blog 0.1.0                                                     (exit 0)
$ ./blog db migrate
2 migrations applied                                           (exit 0)
$ ./blog nope
usage: blog serve [--addr A] [--port P] [--workers N] | blog db create|migrate|rollback|seed|reset|check|console | blog jobs work|failed|retry ID|discard ID | blog routes [--openapi] | blog credentials show|fetch KEY | blog version   (exit 2)

$ ./blog serve --addr 127.0.0.1 --port 65386 &
$ curl -si http://127.0.0.1:65386/up
HTTP/1.1 200 OK
Content-Type: text/plain
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
X-Frame-Options: SAMEORIGIN
X-Request-Id: b0fde0214229a475cf21546139cc9c80
Cache-Control: private, no-cache
ETag: W/"dc51b8c96c2d745d"
Content-Length: 3

ok
$ curl -si http://127.0.0.1:65386/posts
HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8
Set-Cookie: _session=v1.…; Path=/; Max-Age=1209600; SameSite=Lax; HttpOnly
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
X-Frame-Options: SAMEORIGIN
X-Request-Id: ff298873d8cdf3e64e4b32461ee19af5
Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-…'
Cache-Control: private, no-cache
ETag: W/"7439aa72a30e1153"
Content-Length: 745

<!doctype html> … <title>Posts</title> … <meta name="csrf-token" content="…"> …
<h1>Posts</h1>
<p><a href="/posts/new">New post</a></p>
<ul class="posts">
</ul>
$ curl -si http://127.0.0.1:65386/nope
HTTP/1.1 404 Not Found
Content-Type: text/html; charset=utf-8
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
X-Frame-Options: SAMEORIGIN
X-Request-Id: ab46956a694464747f8480a9d490e768
$ kill -TERM %1
serve exit 0; port 65386 free
log:
INFO  blog: starting env=development addr=127.0.0.1 port=65386
INFO  vein.web.serve: listening addr=127.0.0.1 port=65386 worker=0
INFO  vein.web.request: request method=GET path=/up route="" status=200 duration_ms=0 request_id=b0fd… params=""
INFO  vein.web.request: request method=GET path=/posts route="" status=200 duration_ms=0 request_id=ff29… params=""
INFO  vein.web.request: request method=GET path=/nope route="" status=404 duration_ms=0 request_id=ab46… params=""
```

`--workers 2` (P41):

```text
$ ./blog serve --addr 127.0.0.1 --port 65451 --workers 2 &
processes:
  23958 ppid 23937 pgid 23937  ./blog serve --addr 127.0.0.1 --port 65451 --workers 2
  23960 ppid 23958 pgid 23960  <blog>/blog serve --addr 127.0.0.1 --port 65451 --worker 1
  23961 ppid 23958 pgid 23961  <blog>/blog serve --addr 127.0.0.1 --port 65451 --worker 2
lsof: 23960 and 23961 each LISTEN on 127.0.0.1:65451
6 × GET /posts and 6 × GET /up: 200 each
$ kill -TERM 23958
parent exit 0; after 1 s no `blog serve` process remains; port 65451 free
log:
INFO  blog: starting env=development addr=127.0.0.1 port=65451
INFO  vein.web.serve: workers started workers=2
INFO  vein.web.serve: listening addr=127.0.0.1 port=65451 worker=1
INFO  vein.web.serve: listening addr=127.0.0.1 port=65451 worker=2
INFO  vein.web.request: request method=GET path=/posts route="" status=200 …   (12 records)
```

Which child served: with 12 connections held open at once (`nc`), `lsof` showed all 12 accepted
by one worker (the second, 0 on the first); macOS gives `SO_REUSEPORT` connections to one socket,
so the spread is measured on Linux later (P41, open). Stopping that worker alone with `SIGTERM`
made the parent stop the other and exit 1, logging:

```text
DEBUG vein.web.serve: a worker could not be signalled pid=0
ERROR vein.web.serve: a worker exited by itself; the others were stopped exit="code 0"
blog: cannot serve on 127.0.0.1:49197: Unknown error: 0
```

That is the stop-all design. The `pid=0` line and the "Unknown error: 0" text are handed off below.

Build outputs removed before committing: `blog`, `db/blog.db`, `public/assets/`, `examples/blog/.blood/`
(568 MB, the app's own store from `vein build`).

## Rulings

Ruling: a `Workspace` app's generated `.gitignore` leaves out `gen/` (`gitignore_text(source)` in
`pkg/vein/gen/generators/app/deploy_files.blood`); `Git` and `Local` apps keep it first — the
generated `gen/` line in `examples/blog/.gitignore` overrode the root's `!/examples/blog/gen/`, so
P88's committed `gen/` was invisible to git; a workspace member lives under the root ignore file,
which ignores `/examples/*/gen/` and allows only the blog's. Test first: "the ignore file of a
workspace app leaves the generated folder to the workspace" failed on the old text, passes now;
"the ignore file of a local app lists the generated folder" and the tag-source golden pin the rest
— cost if wrong: a future workspace member outside `examples/` would see its `gen/` untracked
rather than ignored.

Ruling: `config/credentials.enc` is not committed, like `config/master.key` — it is sealed under a
key that stays on this machine, so a committed file would be unreadable everywhere else, and `vein
new --force` refuses credentials without their key ("exists without config/master.key") — a fresh
checkout gets both from `vein new blog --vein-path <workspace> --force` — cost if wrong: if the
example app should carry credentials, the lead commits a file sealed under a key shared another
way.

## Hand-offs

- WP-2A generator (`scaffold`): WP-03b's hand-off "the generator's `index` should answer `fresh`"
  is still open; the generated index has no `vein.web.fresh` ETag (its body ETag differs on every
  page carrying `csrf_meta_tags`), so "an unchanged index answers not modified" was not carried over.
- WP-2A generator (`app`): the generated `.gitignore` does not list `public/assets/`, which `vein
  build` writes (digested files and `.manifest.json`); a user would commit build output.
- `vein.web` serve owner: when one worker exits by itself, the parent logs `a worker could not be
  signalled pid=0` and ends with `cannot serve on …: Unknown error: 0` (a zero errno shown as an
  error). Not reachable from request data; seen in the hand run above.
- Observation (also in WP-2A-accept): `vein.web.request` records log `route=""` for every request.
