# WP-FINAL-examples: final-review fix wave, the example app (wave 3)

Branch `w3/fw-examples`, worktree `../vein.worktrees/w3-fw-examples`, cut from `wave-3` at e143514
(FW-cable, FW-storage, FW-data and FW-web merged).

## Read

`AGENTS.md`; `.superpowers/sdd/2026-12-26-vein-wave-3/impl-common.md`;
`fixwave-examples-brief.md`; `fixwave-brief.md` ("After the code parts: FW-examples");
the four part reports (`fixwave-cable-report.md`, `fixwave-storage-report.md`,
`fixwave-web-report.md`, `fixwave-data-report.md`); `plans/wp/WP-FINAL-web.md`; `plans/wp/WP-03c.md`
(the example's Task 17 note and its rulings); a freshly generated app (`vein new`, then
`vein generate authentication` and `vein generate channel Comments`, in a scratch folder with its
own `BLOOD_DB`, deleted afterwards), compared file by file with `examples/blog`.

## Scope

`examples/blog/**` and this note. No framework file is edited.

## Lead rulings (binding)

Ruling W1 (lead): the example's `Site.Root` takes the site's config and calls
`vein.web.guard(req, config)` before the cable's stream and socket routes, as the generator writes
it.
Ruling S1 (lead): `Site.Root.check_head` caps concurrent disk-upload bodies per process, as
generated.
Ruling W2 (lead): `Posts.new`, `create`, `edit`, `update` and `destroy` require a signed-in reader
(`Authentication.require()`); the `Files` mount forwards an upload `POST`/`PUT` only for a
signed-in reader; reads stay public. This replaces WP-03c's ruling "the posts' create, update and
destroy actions are intentionally open to anonymous callers": that ruling no longer holds.
Ruling G1 (lead): `config/ci.toml` uses the array form; `vein ci` passes on the example.
Ruling G2 (lead): `config/deploy.yml` sets `builder.context: .`, with a README line.
Ruling W3 (lead): `AGENTS.md` is the new generated text plus the example's own additions.
Ruling G5 (lead): `db/seeds.blood` and `main.blood` follow the generated shape for seeding with
the key ring.

## Rulings (this part)

Ruling fwx-lazy-consumer: `assets/channels/comments.js` keeps its own consumer, made on the first
post page of a signed-in reader, and does not import `channels/consumer` — `createConsumer` opens
its socket in its constructor, and the shared consumer is made at import on every page, so it
would still open a socket on signed-out pages; the new script's token check (L4) closes and
reopens on a token change but does not wait for a token — cost if wrong: none (one extra consumer
object; the generated `channels/consumer.js` stays for channels made later).

Ruling fwx-message-text-only: the page's comment message is `{ text }`; it no longer names its
post — the channel routes by the confirmed stream (L5) and ignores a named post, so sending it
only suggested it mattered — cost if wrong: none (the server never read it after FW-cable).

Ruling fwx-upload-403: an anonymous upload (`POST /vein/files/direct_uploads`,
`PUT /vein/files/disk/{token}`) is answered 403 by `Site.Live.files` (`upload_refusal`), not the
sign-in redirect `Authentication.require()` answers — the caller is the upload script's `fetch`,
which would follow a redirect to a page it cannot use; 401 would need a `WWW-Authenticate` scheme
the app does not have — cost if wrong: a hand-written client sees 403 where a page sees a
redirect.

Ruling fwx-upload-order: for an upload the order is CSRF (the visit, 422), then sign-in (403),
then the rate limit (`POST` only, 429), then the files — an anonymous caller spends none of the
60 upload targets an hour the clients share when no proxy is trusted, and records no blob row —
cost if wrong: none.

Ruling fwx-put-after-body: the sign-in check on the upload `PUT` runs in the mount, after the
body is read; `Site.Root.check_head` cannot run it (no session is open before the body). What
bounds an anonymous body is unchanged: a verified disk-upload token of the announced length
(only a signed-in reader is given one now) and the four upload slots — cost if wrong: a signed-out
holder of a token a signed-in reader got can make the server read one body of that token's size
before the 403; nothing is stored.

Ruling fwx-any-reader: any signed-in reader may change any post; there are no authors or roles —
the lead ruling asks for a signed-in reader, the example has no ownership column, and adding one
is a feature, not a fix; the README says so under "Who can write" — cost if wrong: a deployment
that lets strangers have accounts lets them edit each other's posts.

Ruling fwx-links-stay: the posts' pages still show "New post", "Edit" and "Delete" to an
anonymous visitor; each answers the sign-in redirect — hiding them needs a signed-in flag in three
templates and their compiled views, and the guard is the server's — cost if wrong: an anonymous
visitor clicks a link and lands on the sign-in page.

Ruling fwx-seed-env: `seed(env: vein.Env)` keeps its parameter, and `seed_database` and
`run_seeds` in `main.blood` carry `env` to it; everything else in the seeding path is the
generated text (the key ring opened inside `seed_database`, `run_seeds`' result pair) — WP-03c's
lead ruling keeps the development guard, and the generated `needs` row has no `std.sys.Env` for
`seed` to read the environment itself — cost if wrong: three signatures differ from a generated
app's by one parameter.

Ruling fwx-generated-sync: three generator changes FW-web made that the brief does not list are
applied too, because the example is "what the generators write plus its own features": the relay's
`push_outboxed` acks its pushed prefix (D7) with the generated tests; the reset page answers
`Cache-Control: no-store` with the generated test; `queue_reset`'s doc names `enqueue_outboxed_in`
— cost if wrong: none (each is the generated text).

Ruling fwx-agents-gen: the example's `AGENTS.md` is the generated text with one phrase changed
("compiled into `gen/`", without "(not committed)": the example commits `gen/`) and a section
"This example" after it — cost if wrong: none.

Ruling fwx-deploy-comment: the `builder.context` comment in `config/deploy.yml` and the README step
name `public/assets/` as well as `gen/`: here `gen/` is committed and it is `public/assets/` that
a Git clone would lack — cost if wrong: none.

## Changed

- `assets/vein/cable.js`, `assets/vein/upload.js`: byte copies of the packages' scripts.
- `assets/channels/comments.js`: header comment; the message is `{ text }`.
- `app/site.blood`: `Site.Root(config)` with `vein.web.guard`, the upload slots; `Site.Live.files`
  and `upload_refusal`.
- `app/controllers/posts.blood`: `Authentication.require()` in `new`, `create`, `edit`, `update`,
  `destroy`; the note beside `signed_identity`.
- `main.blood`: `Site.Root(web)`; seeding and the relay as generated.
- `db/seeds.blood`, `app/controllers/passwords.blood`, `app/mailers/passwords.blood`,
  `app/channels/comments.blood` (one doc sentence), `app/test_layers.blood`: comments, and the
  reset page's `no-store`.
- `config/ci.toml`, `config/deploy.yml`, `config/recurring.toml`, `AGENTS.md`, `README.md`.
- Tests: `app/app_tests.blood`, `app/controllers/posts_tests.blood`,
  `app/controllers/posts_live_tests.blood`, `app/controllers/authentication_tests.blood`,
  `app/jobs_tests.blood`, `blog_extra_tests.blood`.

## Left out, and why

- The generator's own `app/mailers/passwords.blood` template still says "`Passwords.create`
  enqueues it as `Jobs.Mail(message)`" (`pkg/vein/gen`, not this part's): the example's copy is
  corrected, the generator's is reported.
- `plans/wp/manual-checks-0.4.0.md` (FW-notes'): the two new manual steps are in the report.
- No JavaScript runner: the page module's change is read, not run; the manual check covers it.
