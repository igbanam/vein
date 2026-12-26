# WP-03c: the example app grows (wave 3, Task 17)

Branch `w3/wp-03c`, cut from `wave-3` at `9e49e7a` (Tasks 1–12, 14, 15, 16, 19, 20 merged). Scope:
`examples/blog/` (lead-owned; this task holds it), `tools/vein-accept/steps.blood`, `serve.blood`,
`main.blood` and their tests (W3-23), the workspace `blood-lint.json` (Task 14 hand-off),
`plans/wp/manual-checks-0.4.0.md` and this note.

## Read

`AGENTS.md`, `plans/wp/briefs/COMMON.md` (wave 3 conventions), `plans/wp/briefs/WP-03c-brief.md`,
the Task 17 plan text, the WP-03c STATUS row (hand-offs from Tasks 12, 14, 16 and 20), the ledger's
"Wave 3 (lead)" section (W3-1 to W3-32, PF-0 to PF-28, the per-task records), `plans/wp/WP-2A-blog.md`
(how the example was regenerated in wave 2b), `plans/wp/WP-HTML-gate.md` (W2D-3: the `&` joint and
URL lists), `pkg/vein/storage/js/vein_upload.js`, STATE §6 item 13.

## Order

Task 13 (WebSocket channels) is in a fix round and merges while this task works. Everything that
does not need channels is done first; the `Comments` channel follows the lead's merge of `wave-3`.

## How the app was regenerated

`vein` built from this worktree (`blood build veincli.main -o <scratch>/vein`), then with
`BLOOD_DB` the worktree's store:

```text
examples$       vein new blog --vein-path <worktree> --force
examples/blog$  vein generate scaffold Post title:str body:str      (after moving the old migration aside)
examples/blog$  vein generate job Cleanup
examples/blog$  vein generate authentication
examples/blog$  vein views build
```

The scaffold's model, controller, views and tests were removed first (`git rm`), as in wave 2b.
`vein new --force` reported `force` for the files it owns and `create` for the wave 3 ones
(`.dockerignore`, `.kamal/secrets`, `README.md`, `assets/vendor/*`, `assets/vein/upload.js`, the
mailer previews, `app/jobs_tests.blood`); it kept `config/master.key` and `config/credentials.enc`
out of the plan, and neither is committed (W2B-8). The scaffold's new `create_posts` migration was
identical to `20261225161522_create_posts.blood` but for its version, so the old file was kept and
`db/migrations.blood` names it (before the users migration, by version). Then the hand edits below.

Hand-offs closed by the regeneration: the Dockerfile (Debian 13, `lld`), `config/deploy.yml`,
`.dockerignore`, `.kamal/secrets`, `README.md`, `/storage/` in `.gitignore` and the `[production]`
text of `config/app.toml` (Task 16); the `// vein:services` and `// vein:models` anchors, the
`jobs schedule`, `jobs relay` and `serve --prepare` arms (no "not available in this version" arm is
left in `main.blood`) and the storage migration's `down` split per table (Task 14); Task 20's
adapter names (`vein.mail.smtp` in the manifest). Task 14's `blog.Jobs` under `"affine"`:
the workspace `blood-lint.json` now reads `{"lexicon": true, "allow": [...], "affine": ["blog.Jobs"]}`.

## By hand

- `Post.create(draft, cover = .None)` normalises and checks the draft, then in one
  `sql.tx_write` (with `sql.InTx` and `vein.cable.PubSub.Db` provided inside it) inserts the post,
  links the cover and broadcasts `vein.turbo.stream(.Prepend, "posts", views.posts.post(post))` on
  `"posts"`. `Post.patch(row, changes, cover = .None)` does the same for a new cover (no broadcast).
  `Post.cover(post)`.
- `views.posts.index` writes `vein.turbo.stream_from(blog.POSTS_STREAM)` and `<ul id="posts">`
  of `views.posts.post(p)`.
- The form has a cover field: `<input type="file" name="post[cover]" ... data-direct-upload-url=
  vein.storage.DIRECT_UPLOADS_PATH>`; the controller reads `post[cover]` (`CoverParams`) and
  resolves it with `vein.storage.blob_from_signed` before anything is written.
- The show page writes `views.posts.cover_frame` (a lazy `<turbo-frame id="cover">`) when there is a
  cover; `GET /posts/{id}/cover` answers the frame with `views.posts.cover(src, srcset)`: the
  `Limit 400x300` variant as `src` and `"<400 path> 400w, <800 path> 800w"` (the 400×300 and
  800×600 `Limit` variants' signed paths, one hour) as `srcset`, in a template hole (PF-27). A video
  or PDF cover uses `vein.storage.preview` (the real tools in the built app).
- `config/recurring.toml` runs `Cleanup` at `0 * * * *`; `Cleanup` logs `cleanup ran`.

## Rulings

Ruling: kept `20261225161522_create_posts.blood` instead of the scaffold's new copy — it is the
same migration but for its version, and wave 2b kept it the same way — cost if wrong: none.

Ruling: the cover field is written with `vein.view.void_tag("input", [... ("data-direct-upload-url",
vein.storage.DIRECT_UPLOADS_PATH)])`, not `Form.file_field` — `Form.file_field(f, field)` takes no
attributes at 0.4.0, so the brief's "the form's file field with `("data-direct-upload-url", …)`"
cannot be written through it — cost if wrong: an app copies a hand-written field until
`Form.file_field` gains `attrs` (hand-off below; a `vein.view` seam, not this task's).

Ruling: `Site.Web` needs `vein.storage.Blobs` and `vein.storage.Previewer` (a commented line in
`app/site.blood`), and every test that provides `Site.Web` adds `vein.storage.Previewer.None` (58
provide lists, and `app/test_layers.blood`) — the cover action makes variants and previews inside
the request layers, which see only `Site.Web`'s needs; `main.blood` already provides both,
app-lifetime — cost if wrong: a regenerated app loses the edit (hand-off below: a generated
`Site.Web` could need both, so a controller can show a variant without editing it).

Ruling: `Post.create` checks the draft before the transaction and runs a body that fails only with
`sql.Error`; a cover that cannot be linked or a broadcast that cannot be stored rolls the whole
create back and is `Database(.Internal)` — `sql.tx_write` rolls back only on a failure, and the
record's `Invalid` errors must still reach the form; a broadcast inside the transaction is the
no-dual-write rule (IM-1, W3-6) — cost if wrong: a post whose list item is over the cable's 64 KiB
message limit (a title of about 64 KiB) cannot be created (500); pinned by "a post whose broadcast
cannot be sent is not stored".

Ruling: a post form with a `post[cover]` that `blob_from_signed` refuses answers 422 with `cover`
invalid and writes nothing (no post, no link) — Review Focus 9: "the record is refused
(`blob_from_signed` fails, nothing attached)"; an empty `post[cover]` (no file chosen) is no cover
— cost if wrong: a user whose upload took more than an hour must choose the file again.

Ruling: the cover is shown in a lazy `<turbo-frame id="cover" src="/posts/{id}/cover?frame=cover&v=
<blob id>">` answered by its own action, not on the show page itself — making a variant or a preview
can take seconds (the preview tools have a 30 s budget) and should not hold the show page; the `v`
query changes with the cover, so a browser cache never shows an old one; the action ignores the
query — cost if wrong: one more request per post page with a cover.

Ruling: the `&` joint of W3-32/PF-16 is pinned in `app/views/posts/cover_frame.html.vein`,
`src="<%= path %>&<%= version %>"`: a hole that follows a literal `&` — with `path` empty and
`version = "#106;avascript:alert(1)"` the decoded joint opens `javascript:` and the gate removes it;
with the real path the value renders as written — cost if wrong: none.

Ruling: gate 8's generated `blog` gets its signed stream by two exact-text `Edit` steps (the posts
index gains `<%@ needs { vein.crypto.Keys } %>` and `<%= vein.turbo.stream_from("posts") %>`;
`Posts.Live` gains `vein.crypto.Keys`) — the scaffold writes no stream source, and the accept tool
cannot mint a token (it would need the app's credentials); an edit whose text is missing or found
twice fails the step and names it, so a generator change is seen, not skipped — cost if wrong: the
two texts follow the scaffold generator's output.

Ruling: the full app's probes are `/up`, `/vein/cable/stream` (404), `/posts`, then the `src` of the
`/posts` response's `<turbo-stream-source` (200 with `Content-Type: text/event-stream`, head only,
the connection closed after the head) — the stream never ends; following the page's own `src` tests
the token the app hands out — cost if wrong: none.

Ruling: `Cleanup` logs `cleanup ran` at `Info` and does no other work — a recurring job's run must be
visible in the worker's log for the two-scheduler check, and the real clean-up of unattached files
is WP-43's (31b hand-off) — cost if wrong: none.

## Automated parts (run by Task 17, 2026-12-26)

The built example (`blood build blog.main --release`, development settings, a fresh
`db/blog.db`: `5 migrations applied`), served on `127.0.0.1:3100`, driven with `curl` and a cookie
jar the way the two scripts drive it. macOS 27.2.1, Blood 0.0.23, `ffmpeg` 9.1 and `pdftoppm` 26.12.0
in `/opt/homebrew/bin`.

| Check | Result |
|---|---|
| `GET /vein/cable/stream` (no token) | 404 |
| `GET` the `src` of `/posts`'s `<turbo-stream-source>` (94 bytes) | 200, `Content-Type: text/event-stream`, `Cache-Control: no-cache`, `nosniff`, `X-Frame-Options` |
| `POST /posts` "Live one" while that stream is open | 303; within the tick the stream carried `id: 1` and `data: <turbo-stream action="prepend" target="posts"><template><li id="post_1"><a href="/posts/1">Live one</a></li>` (two `data:` lines) |
| Direct upload, 7,865,622-byte PNG (1400×1400): target, `PUT`, `POST /posts` with `post[cover]` | 200, 204, 303 |
| `GET /posts/3/cover` | 200 in 35 ms (first request, both variants made): `<img src=<400 path> srcset="<400 path> 400w, <800 path> 800w">` |
| `GET` the `src`, then the `800w` path | `image/png`, `Content-Disposition: inline; filename="cover-7m.png"…`, `nosniff`; PNG 300×300, then 600×600 (`Limit` keeps the square) |
| Checksum of zeros, real bytes `PUT` | 422 |
| `POST /posts` with `post[cover]=forged--signature` | 422; no post stored |
| Video cover (3 s 640×480 MP4, 23,642 bytes) → `GET /posts/4/cover` | 200 in 71 ms the first time (`Previewer.Tools("tmp")`: `ffprobe`/`ffmpeg` in the app's `tmp/`); stills 400×300 and 640×480 |
| PDF cover (one page 144×72 pt) → `GET /posts/5/cover` | 200 in 279 ms the first time (`pdftoppm`); stills 400×200 and 800×400 |
| `examples/blog/tmp/` after the previews | exists, empty (no `vein-media-*` left): W3-19b's `Fs.resolve("tmp")` on the real file system (Task 12 hand-off) |
| Two `./blog jobs schedule` with `cleanup` at `* * * * *`, 20:55:32 to 20:57:37 UTC, then SIGTERM | both exit 0; `vein_jobs` holds exactly 2 `Cleanup` rows (20:56:00, 20:57:00); per minute one scheduler logged `outcome=pushed`, the other `outcome="already pushed"`; `vein_recurring_runs` 2 rows. Cron put back to `0 * * * *` (`git diff` empty) |
| `./blog jobs work` for 6 s | both `Cleanup` jobs performed, two `blog.cleanup: cleanup ran` records; exit 0 on SIGTERM |
| Server log | no line for the stream requests (the root writes none), so no token; one `Warn blog.posts: cover not shown blob=1 kind=not_found` from F1's refused upload (below) |

Not run by an agent: everything in a browser (`plans/wp/manual-checks-0.4.0.md` sections 1 to 6;
Chrome 159.0.8154.113 is installed here, Firefox is not) and the terminal checks of STATE §6 item 13.

## Findings

F1 (Important; not this task's code): in every generated full app a direct disk upload over 8 MiB
answers 413. `PUT /vein/files/disk/{token}` goes through `Site.Web` (PF-6), and
`vein.web.Visit.refusal` answers a bare 413 for any unsafe request whose body is over
`config.params.max_bytes` (8,388,608 by default, `ParamLimits`) before `vein.storage.Files` sees it;
the root's route policy (100 MiB `Spool`) and `check_head` let it through. Measured on the built
example: 8,388,608 bytes → 204; 8,388,609, 16,777,216 and 20,000,000 → 413 (the request log line
is `vein.web.request … status=413`). Contracts 19 (W3-29, PF-28) promise up to 100 MiB; the manual
20 MiB check cannot pass. Task 19's large-body test covered only the forged-token 404. A fix
belongs to the generator (`pkg/vein/gen/generators/app/site.blood`, `Site.Web.handle`: open the
visit for the upload route with `params.max_bytes` raised to `MOST_UPLOAD_BYTES`, the root having
checked the token and the length already) or to `vein.web` (a per-route body limit); either needs
a test with a body over 8 MiB. Not patched in `examples/blog` by this task: the example must show
what the generator writes, and a hidden local fix would let the manual check pass over the bug.

F2 (minor, known as 31b-from-signed): a signed id whose bytes never arrived is still attachable; the
cover frame then says "The cover cannot be shown." and logs `Warn … kind=not_found` (seen above).

F3 (minor, fixed here): a recurring task named with a space is logged with the space written `?`
(`task=hourly?cleanup`); the example's task is named `cleanup`.

F4 (Important; not this task's code): `db reset` fails in every generated full app made by this
wave's generator. The generated migration 1 is
`Migration.new(1, "create_vein_jobs").execute(vein.job.schema_sql(dialect), "DROP TABLE vein_jobs")`,
but `vein.job.schema_sql` now also creates `vein_job_outbox` and `vein_recurring_runs` (W3-10,
PF-4), which the `down` leaves; rolling every migration back keeps them, and applying migration 1
again fails (`database error Error.UniqueViolation`; `.tables` after the failed reset:
`schema_migrations vein_job_outbox vein_recurring_runs`). Seen on the built example. The fix
belongs to the generator (`db/migrations.blood`: drop all three tables, as Task 14 split the
storage migration's `down`), with a rollback-everything test; the example is not patched here
(the same reason as F1).

## The channel part (after Task 13 merged; `wave-3` at fd0973c merged into this branch)

Task 13's generator output was taken from a scratch app made the same way with the new `vein`
(`app/site.blood`, `main.blood`, `config/importmap.toml`, `app/test_layers.blood`,
`app/app_tests.blood`, the new `app/channels.blood`, `assets/vein/cable.js`,
`assets/channels/consumer.js`), and this task's edits put back on top (the `Site.Web` needs line,
`Previewer.None` in the test lists). Then `vein generate channel Comments`, grown by hand:

- `CommentsChannel.subscribed` keeps the generated deny-by-default (`"sign in first"` without an
  identity) and follows `comments:<post>` for `{"post": <id>}` (a positive id), else `"no post"`.
- `CommentsChannel.received` echoes a comment `{"post", "text"}` from a signed-in reader (text 1 to
  500 bytes; any message over 2 KiB dropped before parsing) to every subscriber of that post as
  `{"by": "user <id>", "text"}`, encoded with `std.json.encode`. Comments are not stored.
- The post page carries `vein.view.meta_tag("vein-cable-token", vein.cable.signed_identity(user
  id))` and the comments section for a signed-in reader, and "Sign in to comment." otherwise.
- `assets/channels/comments.js` (the app's own module, pinned and imported on every page) opens
  its socket on the first post page with a comments section and follows the page across Turbo
  visits; comments are written with `textContent`.
- `db/seeds.blood` stores two development readers (`db seed`; never outside development), since the
  app has no sign-up page; `main.blood` opens the key ring for `db seed` and `db reset` only.

Ruling: the comments section's token is written with `vein.view.meta_tag`, not a template hole —
the gate refuses a hole in `meta content` (a refresh can redirect; W1-11) — cost if wrong: none.

Ruling: `comments.js` creates its consumer on the first post page instead of importing
`channels/consumer` — the generated consumer reads `<meta name="vein-cable-token">` when the
module is first imported, which with Turbo Drive is the first page of the visit (often the index,
which has no token), so the socket would stay anonymous — cost if wrong: a reader who signs in as
someone else in the same tab keeps the first identity until a reload (said in the module and the
manual check). Hand-off below: the generated consumer could read the token per connection.

Ruling: development seeds with public passwords, guarded to `.Development` and mutation-checked
("the production seeds store no reader") — the manual channel check needs two signed-in readers
and the app has no sign-up — cost if wrong: none outside development.

Ruling: `db seed` and `db reset` open the key ring through their own path (`seed_database`); the
other `db` commands still run without the master key — `vein.crypto.Keys.Live` with an empty ring
traps in `vein.crypto.key_ring` (found by the hand run: `db migrate` trapped with the first
version) — cost if wrong: none.

### The channel, run (2026-12-26)

The built example, `db migrate`, `db seed`, served on `127.0.0.1:3100`; `ada` (user 1) and `grace`
(user 2) signed in with `curl`; post 1 created; each reader's token read from the post page (81
bytes; the anonymous page has none and shows the sign-in link). A stdlib-only client
(`python3 -I`, a scratch file outside the repository, not kept) did the handshake and frames:

| Check | Result |
|---|---|
| Two sockets with the readers' tokens, `Origin` the app's own | 101, `{"op":"welcome"}` each |
| `subscribe` `Comments` `{"post":1}` on both | `{"op":"confirm","id":"s1"}` each |
| A sends `{"post":1,"text":"hello from A <b>"}` | both receive `{"op":"message","id":"s1","data":{"by":"user 1","text":"hello from A <b>"}}` |
| B sends `and back from B` | both receive it, `"by":"user 2"` |
| A socket with no token, then `subscribe` | 101, `welcome`, `{"op":"reject","id":"s1","reason":"sign in first"}` |
| A reader's token, `Origin: http://evil.example` | 403 |
| A tampered token (last 4 characters replaced) | 403 |
| Server log | no `Warn`, no `Error`, no `token=` anywhere |

Not run here: the client script's reconnect after a restart, its resubscription and ping/pong in a
browser (manual check section 6).

## Fix round 1 (review: Changes needed, 1 Important)

Ruling 17-firefox (lead): `plans/wp/manual-checks-0.4.0.md` says how to get Firefox (`brew install
--cask firefox`) and that Chrome plus Safari is an accepted alternative if the owner prefers — the
check needs two engines and Firefox is absent here — cost if wrong: none.

Ruling 17-length (lead): a post whose broadcast would pass the cable's 64 KiB limit is refused with
422, not a 500 from the rolled-back transaction. As built, the rule is on `PostDraft.title`
(`max: 10000`, `MOST_TITLE_BYTES`; `PostPatch` checks the same with `errors.length`), not on `body`
as the review wrote: the broadcast is the list item `views.posts.post`, which holds the title and
not the body, so a body rule would not bound it. Margin: escaping at most sextuples a byte, so
10,000 bytes stay under 65,536 with the stream markup; pinned by titles of 10,000 `"` and 10,000
`&` being stored and broadcast, 10,001 bytes refused as `Invalid` (create and patch) and as 422
through the form. The rollback tests now drive the transaction body directly
(`create_unchecked`), since the check refuses such a draft before it — cost if wrong: a 10,001-byte
title is refused.

Ruling 17-previews (lead): the example's Dockerfile installs `ffmpeg` and `poppler-utils` in the
runtime stage (Debian puts them in `/usr/bin`, one of `Previewer.Tools`' four folders), with a
line in `examples/blog/README.md` saying why; the generated README for other apps is the exit
sweep's — cost if wrong: a larger image.

Ruling (lead): `db/seeds.blood` says the development guard must stay if the file is copied into a
real app; its test stays.

Ruling (lead): the posts' create, update and destroy actions are intentionally open to anonymous
callers — the example stays simple; authentication protects the comments, through the channel's
`subscribed` (deny by default) and the identity token only a signed-in reader's page carries —
cost if wrong: anyone can write posts in the example (never deployed as is).

Ruling (lead): F1, F4 and the three framework hand-offs below are fixed by Task 21 in the
framework; this task does not work around them further.

## Hand-offs opened

- `vein.view` (WP-25's seam, wave 4): `Form.file_field(f, field, attrs: Vec<(str, str)> = [])`, so a
  direct-upload field needs no hand-written `void_tag`.
- `vein.gen` (WP-34b's channel generator): the generated `assets/channels/consumer.js` reads the
  identity token once, at import; with Turbo Drive that is the visit's first page. Reading the
  meta tag per connection (or a documented "create it where the token is") would let a page signed
  in later use its token.
- `vein.gen` (WP-30b/WP-38b's generators, wave 4): a generated `Site.Web` could need
  `vein.storage.Blobs` and `vein.storage.Previewer` (and the generated test lists provide
  `Previewer.None`), so a controller can show a variant or a preview without editing the site.
