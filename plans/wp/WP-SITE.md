# WP-SITE: the site for v0.4.0, part B (the new docs pages)

Branch `s04-new`, worktree `../vein.worktrees/s04-new`, cut from `release` at 2cb72d6 (v0.4.0's
code). Part A (progress data and every existing page) is the branch `s04-pages`; the lead merges
both into the trunk `site-0.4.0`.

## The owner's instruction (2026-12-27)

"yes, update the site for v0.4.0. the site is both marketing and documentation for Vein. always
keep this updated with what's in Vein."

Wave 3 (v0.4.0) shipped without touching `site/`. The brief is
`.superpowers/sdd/2026-12-26-vein-wave-3/site-brief.md` ("Rules for both parts", "Part B").

## What the site now covers

Seven new docs pages, each made as `docs/website.md` "Adding a docs page" says, listed in
`site/assets/data/docs-nav.js` and as matching cards in `site/docs/index.html`:

| Page | Group, place | Covers |
|---|---|---|
| `live-updates` | Concepts, after `views` | vendored Turbo and Stimulus and the import map; frames; Turbo Stream tags; `stream_from`; `broadcast` in the transaction; how it travels (SSE, signed names, the message table, catch-up); the four `PubSub` layers; limits |
| `channels` | Concepts, after `live-updates` | `vein generate channel`; what it writes; the answers a channel gives; deny by default; `vein_cable.js` in the page; the identity token; routing by the confirmed stream; caps and rates; the endpoint; limits |
| `files` | Concepts, after `mail` | blobs; `attach`/`attached`/`detach`/`purge`; `Form.file_field`; direct uploads and their events; who may upload; signed paths and what is inline; variants; previews and their tools; the disk and S3 stores; personal data; limits |
| `cache` | Concepts, after `files` | the `Store` service; `fetch`; counters; the memory, database and Redis stores; the guarantees table; `rate_limit`; what else uses the cache; limits |
| `authentication` | Concepts, before `security` | `vein generate authentication` (full and `--api`); users and the first user by `db seed`; sign-in and sign-out; `Authentication.require`; password reset through the job; rate limits; bearer tokens; guarantees and what is unaudited |
| `deployment` | Concepts, after `security` | the steps; the Dockerfile; `.dockerignore`; `config/deploy.yml`; the master key and `.kamal/secrets`; `serve --prepare`; `/up`; hosts, TLS and the proxy; workers; the job roles; stopping and the drain; preview tools; limits |
| `upgrading` | Reference, after `cli` | v0.1.0–v0.3.0 to v0.4.0 in the release notes' eight steps (same order and statements, the SQL exactly); features that need a fresh app's files; "Known limits in 0.4.0" in full; the earlier upgrades |

Also changed in `site/docs/index.html` (this part's file): the group counts (Concepts 15,
Reference 5), the two group blurbs (they now end at deployment and name upgrading), and the lede,
which said "Vein is unreleased: these pages follow the design" and now says "Vein is experimental:
these pages follow v0.4.0".

## Where each code sample came from

Scratch apps were generated outside the repository with a `vein` built from this worktree
(`vein new NAME --vein-path <worktree>`, a `BLOOD_DB` per app, Blood 0.0.23): `shop` (full,
SQLite), `pgshop` (`--database postgresql`), `apishop` (`--api`), `desk` (full, with
`vein generate authentication`). All were deleted afterwards.

- **live-updates.** `config/importmap.toml` and `assets/application.js`: generated `shop`, whole.
  The cover frame, the `cover` action, the posts index template, `broadcast_new` and the
  transaction: `examples/blog` (`app/views/posts/cover_frame.html.vein` with its comment trimmed,
  `app/controllers/posts.blood`, `app/views/posts/index.html.vein`, `app/models/post.blood`). The
  `Action`, `stream` and `respond` signatures: `pkg/vein/turbo`. The two PostgreSQL lines:
  generated `pgshop`'s `main.blood`.
- **channels.** The generator's output, `app/channels/comments.blood` (doc comments trimmed), one
  test of `comments_tests.blood` and `assets/channels/comments.js` (header comment trimmed):
  `vein generate channel Comments` in `shop`. The identity token line, the meta tag, and the
  example's `subscribed` and `received`: `examples/blog` (`app/controllers/posts.blood`,
  `app/views/posts/show.html.vein`, `app/channels/comments.blood`).
- **files.** `store`'s signature and the S3 `Config`: `pkg/vein/storage`,
  `pkg/vein/storage/s3/config.blood`. Everything else: `examples/blog` (`app/models/post.blood`,
  `app/views/posts/form.html.vein`, `app/controllers/posts.blood`, `app/site.blood`); the
  `sent_cover` sample is that function's body without its header.
- **cache.** The `Store` service: `pkg/vein/cache/services.blood`. The `fetch` lines:
  `pkg/vein/cache/typed_tests.blood` (inside the package, so unqualified). The rate-limit lines:
  `app/controllers/sessions.blood` generated in `desk`. **Written for the page and checked:** the
  `vein.cache.db` migration line and the `vein.cache.db.Store` provide line were put into `shop`
  (with the `vein.cache.db` dependency added to its `package.blood`), then `vein check` (ok, 0
  lint findings) and `vein test` (66 passed, among them the test that rolls every migration back
  and migrates again).
- **authentication.** The generator's file lists (full and `--api`), `User.register`, `create`
  and the `Authentication` service: generated in `desk` and `apishop`; the routes: `vein routes`
  in `desk`. The guarded `new` action: `examples/blog`. **Written for the page and checked:** the
  `seed()` sample was put into `desk`'s `db/seeds.blood`, then `vein check` (ok), `vein db
  migrate` ("4 migrations applied"), `vein db seed` twice ("the seeds are loaded" both times) and
  `vein test` (102 passed). `apishop` with authentication: `vein check` ok, `vein test` 35 passed.
- **deployment.** The Dockerfile's last lines, `config/deploy.yml` (comments trimmed, marked
  "trimmed"), `.kamal/secrets` (two comment lines trimmed) and the `[production]` settings
  (comments trimmed): generated `shop`. The steps list is the generated `README.md`'s.
- **upgrading.** Every SQL block and Blood fragment is `plans/wp/release-notes-0.4.0.md`'s,
  unchanged. The v0.2.0→v0.3.0 list is `git show v0.3.0:README.md`.

## Left out, and why

- **A wiring sample for `vein.cable.redis.PubSub`, `vein.cache.redis.Store` and
  `vein.storage.s3.Blobs`.** No generated app provides them and none was wired in a scratch app,
  so the pages name the layer, its `Config` fields and its package, with no `provide` sample.
  (Gate 8's fetch smoke test checks a `provide` of each adapter; the pages do not copy it.)
- **Storing an ordinary (multipart) file field.** The `files` page says how the form and the
  `vein.web.Upload` field work, from the doc comments, but shows no action that stores one: the
  example app uses direct uploads only.
- **Publishing to a channel's stream from server code** (outside a channel's answer). The code
  suggests `PubSub.publish` of a JSON object reaches sockets; no sample or test of an app doing it
  was found, so the page does not say it.
- **A sign-out button sample.** The example app has no such view; the page names `DELETE /session`.
- **Cost parameters of the password hash.** The page says Argon2id and no more.
- **`http.SseHubConfig` limits** (the event-stream hub is Blood's): not read, not stated.
- **A source-level list for v0.1.0 → v0.2.0.** None was published (ruling U12); the page says the
  toolchain pin moved from 0.0.22 to 0.0.23 and to compare with a fresh app.
- **Performance figures** (the P41 worker measurement in `serve.blood`'s doc comment): copy rule.
- Work-package ids (WP-43, WP-3A) in the known limits: dropped from the public page; the
  statements are unchanged.

## Where sources disagree

- `vendor/hotwire/README.md` says `@hotwired/stimulus` 3.2.2; the vendored file's own banner says
  "Stimulus 3.2.1" (upstream's 3.2.2 package ships a file whose banner was not bumped). The page
  says 3.2.2, the package version.
- The brief says "`jobs schedule` on one host"; the release notes say two schedulers never fire
  the same job twice. Both are true (the generated `deploy.yml` says "on one host only"; a fire
  time is pushed once across schedulers). The page says one host, as the generated file does.
- The brief's limit "no real `kamal setup` has been run": true, and the page says so. The ledger
  (Task 16) records real Docker builds and runs of the generated image (`serve --prepare`, `/up`,
  uid 1000) and `kamal config` accepting the files; the page says the image was built and run
  with Docker.

## Checks

- A script outside the repository parsed the seven pages and the docs index: tags balanced, one
  `h1` each, every `h2`/`h3` in the article has an `id`, no duplicate ids, every relative link
  resolves to a file, every `#fragment` exists in its target, each page has its `data-doc`, the
  two canonical URLs, the preview callout, the three navs and the view-transition style;
  `docs-nav.js` (24 pages) equals the index cards word for word, in order.
- `python3 -m http.server 8100` on 127.0.0.1: the seven pages, the index and `docs-nav.js`
  answered 200; the server was stopped. `docs-nav.js` imports in Node and `flatPages()` gives the
  24 slugs in the order the brief fixes.
- `blood run vein_check.main`: `pending: 0`.
- Not done here (the lead's browser pass): themes, phone width, the console, the search crawl.

## For the other part and the lead

- Links from Part A's pages to these use `../live-updates/`, `../channels/`, `../files/`,
  `../cache/`, `../authentication/`, `../deployment/`, `../upgrading/`. Useful anchors:
  `upgrading/#known-limits`, `upgrading/#step-2`, `deployment/#stopping`, `deployment/#hosts-tls`,
  `files/#who-may-upload`, `channels/#identity`, `cache/#rate-limits`,
  `authentication/#guarantees`.
- These pages link to existing pages by slug only (`../jobs/`, `../security/`, `../views/`,
  `../the-app/`, `../mail/`, `../testing/`, `../installation/`), never to an anchor inside them,
  so Part A may rename headings freely.
- The callout on the seven pages and on `site/docs/index.html` is the one of lead ruling
  site-callout ("Experimental: Vein is early. This page describes the current release unless a
  part is marked Planned; names may change between versions."); Part A does the same on the
  existing pages and updates the guide.

## Fix round after the two accuracy reviews

Each item was checked in the code before it was written.

- **files**: nosniff, `ETag` and ranges are said of replies that carry a file; a refusal is a
  fixed text with `nosniff` and `no-store` (`serve.blood` `refused`: the reviewer's "bare 404" is
  not bare, it carries `nosniff`). The 302 to a presigned URL (300 s) is the second route,
  `/vein/files/redirect/{token}/{filename}`, not the path `signed_path` gives, which the app
  always answers itself (`files.blood`, `serve.blood` `redirect_reply`). The 422 check is the disk
  route's; with S3 the bucket enforces the pinned length, type and checksum. `Unavailable` is not
  recorded; a recorded timeout lapses after an hour.
- **channels**: the test figure is marked an excerpt and the other two tests are named; the
  queue row says 1008 for the socket's own replies and `close` "slow", `reconnect: true`, 1013
  for broadcasts.
- **live-updates**: the `vein.cable.pg.PubSub` row says it has not been run against a server.
- **cache**: the `Dep` capabilities (`[.Clock]` for `vein.cache.db`, `[.Clock, .Fs, .Net,
  .Random]` for `vein.cache.redis`, from their `package.blood`), the Redis grant as
  `tools/vein-accept/steps.blood` records it, the next free migration number, and that
  `web.trusted_proxies` is not matched against the peer.
- **authentication**: the compile claim is restated as Blood's `needs` check and was proven in a
  scratch app (`vein new desk`, `vein generate authentication`, one line `let _who = try
  Authentication.user()` in `Home.Live.index` without the service in `needs`): `vein check`
  failed with `[check] rejected service_wiring: index (desk.Home.Live) at
  app/controllers/home.blood:13:24` and the hint "add `needs { desk.Authentication }`"; with
  `Authentication` added to the layer's `needs`, `check: ok`.
- **deployment**: what was run is from `plans/wp/WP-39.md` "Real runs" (a full SQLite app, the
  generated Dockerfile with Vein from a local source, `kamal config`); never run: the Git fetch
  in the image, a PostgreSQL image, an `--api` image, `kamal setup`/`deploy`. The master key is
  read from the variable in every environment. Trusted-proxy entries are exact text
  (`origin.blood` `has_text`).
- **upgrading**: the `html` mapping follows ledger rulings H7 and H8. The `BLOOD_TOOLCHAIN=0.0.22`
  sentence is kept, because the repository records it (ledger, wave 2c owner items;
  `plans/upstream.md`: a v0.1.0 app ran end to end with the variable exported), and now says
  "Blood 0.0.23" and what the record shows. The Channels item has the release notes' full text.

## Second fix round (items 18 to 20, from Part A)

- `vein generate authentication` takes no `--api` flag (`apps/vein/generate_cmd.blood`: `api_only`
  comes from the app's manifest). No page showed the flag as a command; the authentication page's
  API section now says the same command writes tokens in an app made with `vein new --api`.
- The channels page shows the generator's refusal in an API app as the tool words it
  (`generate_cmd.blood:123`).
- The upgrading page names the mailer generator with an action (`vein generate mailer NAME
  ACTION…`; `pkg/vein/gen/generators/mailer.blood` refuses no actions).

## The promise round (owner, 2026-12-27)

The owner: "this is a marketing site as well. inasmuch as we want to share what's currently
obtainable in vein, we also want to let people know what's possible, and how they could use vein.
… correct incorrect stuff, but also ensure that the market site sells the promise of what Vein
would be built to be". Each of the six feature pages gained two things; the upgrading page
neither. `site/docs/index.html` and `docs-nav.js` were not touched in this round.

**An opening, "What you can build with it"**, one paragraph before the first how-to section,
true of v0.4.0: what the feature is for in a reader's own app.

**A closing section, `What is coming`** (`h2 id="what-is-coming"`), after "Before you rely on
it", in the future tense, each item marked Planned or Later as the jobs page marks its lists.
Sources, and nothing else: `plans/STATUS.md` rows WP-40 to WP-44 and WP-3A; the work-package
table of `docs/design/2026-12-24-vein-work-packages.md`; design 9.3, 9.12, 9.17, D2, R3 and the
parity matrix (section 12).

| Page | Item | Source |
|---|---|---|
| live-updates | `vein.cable.pg` run against a real server | STATUS WP-3A ("From WP-34c", "From the wave 3 final review") |
| | revoke signed stream names before key rotation | STATUS WP-43 (wave 3 final review) |
| | raise the 64-streams-per-tick limit if delivery slows | STATUS WP-43 (`TOPICS_PER_TICK`) |
| | access log for the root's own replies | STATUS WP-43 |
| | Redis `:seq` counters, `PubSub.Memory` topics never dropped | STATUS WP-43 (named as open; no fix stated, and the page says so) |
| | Later: bundlers and Tailwind | design 12, Assets row, status X |
| channels | import-map anchors so `generate channel` wires itself | STATUS WP-43 (Task 13) |
| | revoke cable tokens | STATUS WP-43 |
| | a distinct close for an expired token ("optionally") | STATUS WP-43 (Task 13) |
| | access log for the root's replies | STATUS WP-43 |
| | `vein.cable.pg` against a real server | STATUS WP-3A |
| files | clean-up of unattached blobs and stale `.tmp` files | STATUS WP-43 (Task 19) |
| | body spooling when upstream builds `BodyPlan.Spool` | STATUS WP-43 |
| | per-user upload-target quota | STATUS WP-43 |
| | 411 for a chunked `PUT`; `UPLOAD_SLOT_NS` tied to `idle_ms` | STATUS WP-43 |
| | `vein.richtext` (embeds by signed id) | STATUS WP-41; work-packages WP-41; design 12 |
| | `vein.mailbox` (raw storage) | STATUS WP-40; work-packages WP-40; design 12 |
| | storage migration on PostgreSQL | STATUS WP-3A ("From Task 14") |
| | Later: mirroring to a second backend | design 9.12 ("not in version 1"); design 12, status X |
| cache | `trusted_proxies` as CIDR against the peer | STATUS WP-43 (Task 16); design 9.17 |
| | the PostgreSQL pass | work-packages WP-3A (the cache store is not named; the page says so) |
| authentication | security review against design 10.1 | work-packages WP-43 |
| | `trusted_proxies` as CIDR | STATUS WP-43 |
| | revoke cable tokens | STATUS WP-43 |
| | the reset job's PostgreSQL path | STATUS WP-3A ("From Task 15") |
| | the guide's security chapter; `vein.crypto`'s README | work-packages WP-42; design 9.3 |
| | Later: an audited crypto backend through the one seam | design D2, 9.3, R3 (no date or backend chosen; the page says so) |
| deployment | `trusted_proxies` as CIDR, the start-up `Warn` dropped | STATUS WP-43 (Task 16); design 9.17 |
| | the Blood installer pinned by checksum | STATUS WP-43 (Task 16) |
| | a generated PostgreSQL app against a real server | STATUS WP-3A |
| | the guide's deployment chapter | work-packages WP-42 |
| | a packaged `vein` binary for macOS arm64 and Linux | work-packages WP-44 |

Where the sources were silent, nothing was written:

- **cache**: no new cache feature is planned anywhere; the section says so and lists only the two
  planned changes that affect what is built on it.
- **authentication**: no new feature (sign-up, second factor, outside sign-in) is planned; the
  section says so.
- **A real S3 run against AWS**: recorded as unverified (STATUS WP-33, STATE item 12, the release
  notes), but routed to no work package, so the files page does not promise it.
- **A real `kamal setup`**: a manual check for the owner (`plans/wp/manual-checks-0.4.0.md` 12),
  not a work package; not promised.
- **A step-boundary stop for job workers**: ledger ruling 35-stop says "no step-boundary stop in
  version 1" and routes it nowhere; it belongs to the jobs page (Part A) in any case.
- **MySQL** (design 12, Later adapter): none of the six pages is its place.
- `vein dev` waiting for the drain (WP-43, from WP-STOP): the cli page's, not deployment's.

## Promise pass (2026-12-27)

The owner, on seeing the first pass: "this is a marketing site as well. inasmuch as we want to
share what's currently obtainable in vein, we also want to let people know what's possible, and
how they could use vein … ensure that the market site sells the promise of what Vein would be
built to be". The first pass made the site accurate; this pass makes it sell again without
undoing a correction. `docs/website.md` now opens with what the site is for, so the next wave
does not repeat the miss.

### What changed

- **Landing page** (`site/index.html`, its styles and scripts):
  - hero: "Get started" (to `docs/installation/`) and "View on GitHub"; builder's call S1
    changed because v0.4.0 installs from a tag. The chip names the version, one sentence says
    what a new app has, one line says what it builds with. The stage lines and the log line of
    the circulation follow a generated app's `Site.Web.handle` and its real log record;
  - First Pulse: the terminal is a real run of v0.4.0 (new app, scaffold, authentication,
    migrate, test, dev), shortened. The brand brief's greeting from `vein new` is shown apart,
    labelled "An intention, not a plan" (the design is silent on it);
  - One binary: six commands with their real output (`serve` with the live-update delivery,
    `db migrate`, `jobs work`, `jobs schedule`, `jobs relay`, `routes`);
  - demos: eleven. The four new ones are a page that updates itself, an upload that goes
    straight to storage, a channel that denies by default, and sign-in from one command;
  - "What you can build": six kinds of app, each with Today, Know first and Coming;
  - "What is coming": wave 4 as `plans/STATUS.md` and the work packages have it, each with why
    it matters; what waits on Blood; the Later rows of the parity map; and the brief's API
    reference and showcase as intentions, not plans;
  - Vital signs still has no numbers; Experimental gains "Built is not the same as proven".
- **Parity map** (`site/assets/data/progress.js`): "Multiple databases, replicas" is two rows
  (a second database; read replicas, with "Never tried" in its note); the associations row says
  there is no counter-cache helper; the console's Vein form is scripts or the database's own
  client.
- **Docs**: First Pulse ends at a live page behind sign-in; the introduction gains "Who it is
  for", "What you could build" and "What it is being built to be"; the status page says what
  wave 4 will add and why each part matters; the docs index and the changelog say what is next.
- **README.md**: the headline and descriptor from the brief, "What you get", "A first example"
  (it follows First Pulse), "What is coming", and a link to the site.
- **docs/website.md**: what the site is for and where its sources live; the landing page, First
  Pulse and the README in "Recording progress when a wave lands"; the shape of a feature page
  ("What you can build with it", "What is built", "What is coming"); "Adding a demo"; more copy
  rules; that S1 changed.

### Where each sample and output came from

Blood 0.0.23, `vein` built from this branch, scratch apps outside the repository (deleted).

- The terminal: `vein new hello`, `vein generate scaffold Post title:str body:str`,
  `vein generate authentication`, `vein db migrate` (5 migrations applied), `vein test`
  (112 passed) and `vein dev`, in that order in a fresh app. Lines that start with `…` are
  summaries; their counts are from the real lists (46, 9 and 14 files; 6 edits).
- One binary: `hello serve`, `hello db migrate` and `db check`, `hello jobs work`,
  `hello jobs schedule` (the sample task of `config/recurring.toml`, set to every minute so one
  firing could be shown), `hello jobs relay` (its real refusal in an app with no
  `queue.database`), `hello routes` (7 of its 23 rows). Timestamps, `duration_ms`, `request_id`
  and `params` are left out; the port shown is 3000 (the runs used 8111 and 8112).
- The demos' code: `examples/blog` (`app/views/posts/index.html.vein`, `app/models/post.blood`,
  `app/views/posts/form.html.vein` shortened, `app/channels/comments.blood`), `pkg/vein/storage`
  (`uploads.blood`: `DIRECT_UPLOADS_PATH`, `blob_from_signed`, doc comments shortened), and a
  generated app's `app/controllers/sessions.blood` and `authentication.blood`.
- What the demos simulate was checked against the code and, where it can be run, a running
  app: the event (`id: 1`, a `turbo-stream` that prepends the list item) and the catch-up with
  `Last-Event-ID` with `curl` against `vein dev`; a forged stream name answers 404; an unknown
  address and a wrong password both answer 303 to `/session/new` with "Try another email
  address or password."; the upload's statuses (200, 204, 422, the script's own 413) and events
  from `uploads.blood` and `vein_upload.js`; the channel's frames from contracts 20 and
  `vein_cable.js`; the limit of 10 in 180 seconds and `Retry-After` from the generated
  `sessions.blood` and `vein.web.rate_limit`.
- First Pulse's new steps were run as written in a fresh app named `blog`, with each code block
  taken from the page: six scaffold tests fail once the writes ask for sign-in, all 112 pass
  after the helper and again after the live step, `vein check` ends `check: ok`, and under
  `vein dev` an anonymous `GET /posts/new` is redirected to `/session/new`, a signed-in post
  answers 303 and the event arrives on the stream.

### Left out, and why

- A request in the hero's picker that shows a live stream or an upload: both are answered by
  `Site.Root` before `Site.Web`, so neither passes the ten stages the drawing shows. The demos
  show them instead.
- A fifth demo for shipping one binary: "One binary" and the last "What you can build" card
  carry it, and a simulation of a deploy the project has never run would promise too much.
- Promises no source holds: a run against AWS S3, a real `kamal setup`, a step-boundary stop
  for workers, a second Ctrl-C that shortens the drain, sign-up, a second factor, outside
  sign-in, an outside audit.
- The move to Blood 0.0.24 is worded as planned next and agreed by the owner: its source is
  `plans/wp/STATE.md` ("the owner agreed, 2026-12-27"), and no work package carries it.

### Fix round (2026-12-27, after the two accuracy reviews)

"What you can build" moved above the demos; one link to `docs/upgrading/#known-limits` in its
intro and in Experimental; demos 08 to 11 captioned as real code (01 to 07 keep "Illustrates the
design": none of their code is the example's or the generator's as it stands); demo 06 says the
budget is a test-time one (100 in a generated app, 20 in the demo); the introduction shows the
scaffold's model as generated; sign-in's limit and what signing out does not end are said on the
demo and the cards; promises reworded to their sources (Blood 0.0.24, the PostgreSQL pass, the
security review, baselines); the wave 2d merge id in the changelog.

### For the lead

- A v0.4.0 app logs `route=""` in every `vein.web.request` record (seen under `vein dev` and
  `serve`), while `vein.error` records carry the path as `route`. The site no longer shows a
  `route=` field.
- "Read replicas" is shown as Built with the note "Never tried", because design section 12
  gives the whole row one status. Whether it should carry another word is an owner decision.
- `site/assets/data/docs-nav.js` and the matching card in `site/docs/index.html` still summarise
  First Pulse as "A preview of the tutorial: a small blog, from new app to first request." The
  tutorial now ends at a live page behind sign-in; the two must change together, and
  `docs-nav.js` is not this pass's file.
- The landing page links to `docs/<slug>/#what-is-coming` for mail, views, the-app, models,
  security and cli. Those sections are on the trunk, not on this branch.

## Wave 3b: v0.5.0, Blood 0.0.25 (2026-12-27, WP-UP25-docs)

The site and the README for v0.5.0, by "Recording progress when a wave lands". The runs behind
every claim are in `plans/wp/WP-UP25-docs.md`.

### New elements (for the browser pass)

- `site/docs/installation/`: the note under "Requirements" is new (`<aside class="note"
  id="from-vein-0-4" style="flex-direction: column">`: a paragraph, a `pre data-copy` with `unset
  BLOOD_TOOLCHAIN`, a paragraph). It replaces the stop-gap note `#newer-blood` and has the same
  shape and the same inline style, so it stacks under a cached stylesheet too.
- `site/docs/upgrading/`: a list of three links after the opening paragraph; a new first section
  `#from-0-4-0` with a plain `pre` holding Blood's one long refusal line (it scrolls sideways, like
  the recipe's `Dep` line), seven `h3` steps `#v5-step-1` to `#v5-step-7` (four `pre data-copy`,
  one `figure.code-block` for the Dockerfile lines), `#v5-notice` and `#v5-proof`; "Before you
  start" is now an `h3` under `#to-0-4-0` (same id); a paragraph under `#known-limits`. Only
  existing classes; nothing here needs the new stylesheet.
- `site/docs/the-app/`: `<h3 id="lists">` under "Configuration" (two paragraphs, a list of four,
  a paragraph), and a "Built (wave 3b, v0.5.0)" item in "What is built".
- `site/docs/deployment/`: one paragraph, `<p id="lists">`, after the list under "Hosts, TLS and
  the proxy".
- `site/docs/status/`: the wave "3b · Blood 0.0.25" in the static list; `<h3 id="wave-3b">` with
  six items under "What works today"; `#building-now` now reads "Next: wave 4".
- `site/changelog/`: a new first entry, `<li class="report" id="wave-3b">`, chip "Built",
  reference "v0.5.0" (no merge id yet: add it as "v0.5.0, merge <id>" once the wave merges, as
  wave 3's entry has).
- `site/index.html`: the wave "3b" in the static roadmap list (nine waves now); the "Next"
  paragraph of "What is coming"; the version in the hero chip, the hero's last line, the strip,
  First Pulse's note, "One binary", "What you can build", the four real-code demo captions and
  "Read this before you try it".
- `site/assets/data/progress.js`: `WAVES` gains `{ id: '3b', title: 'Blood 0.0.25', … }`, so the
  rendered roadmap and status lists show nine waves.

### Text only

The version on every page that means "the current version" (`None of this is in v0.5.0` on 15
feature pages; introduction, the-app, first-pulse, cli, routing, pipeline, rails-to-vein, the docs
index and its Upgrading card with `docs-nav.js`); `0.0.25` where a page names the toolchain
(installation, status, deployment, files, upgrading's limits). Mentions that date a feature
("Built (wave 3, v0.4.0)", "since v0.4.0") stay.

### Not changed, and why

- The terminal transcript, the "One binary" panels and First Pulse's quoted output: run again on
  0.5.0 and equal, apart from a migration's timestamp.
- "What is coming" on every page and the landing page's `coming` section: wave 4 is as it was;
  only the sentence that the toolchain move was under way is gone.
- The parity map: no row moved.

## Wave 4: v0.6.0 (2026-12-29, WP-4-read-site and WP-4-read-land)

Task 13 wrote the site for v0.6.0 in three parts (ruling T13-split): 13a moved the example and
wrote the release notes and the upgrade runs (`plans/wp/upgrade-0.5.0-to-0.6.0.md`), 13b the
feature pages, the two new pages and the README (`plans/wp/WP-4-read-site.md`), 13c the landing
steps of `docs/website.md` (`plans/wp/WP-4-read-land.md`). Why: the site is the documentation,
so a wave is not recorded until the site says what is in it.

### 13b: the feature pages (see `WP-4-read-site.md` for each page)

- Two new pages, `site/docs/inbound-mail/` and `site/docs/rich-text/`, each with the feature-page
  shape, in `docs-nav.js` and the docs index beside Mail and Views.
- Every feature page's "What is built" gained a `Built (wave 4, v0.6.0)` item, and what wave 4
  built left its "What is coming"; what is left is `Later` (ruling 4rs-later: no wave holds it).
- Installation leads with the prebuilt download and keeps the build from source (ruling
  4rs-not-yet-released: the commands are written true at the tag).
- The views page's three hand-written samples were replaced by real code; cache, models,
  testing, rails-to-vein, introduction and the docs lede were moved on too (4rs-unnamed-pages).

### 13c: the landing steps

- Upgrading: a first section `#from-0-5-0` copied from the upgrade runs (14 steps, the three
  findings the runs made, not applicable, run and not run); "Known limits in 0.6.0"
  (`#known-limits`, grouped by area, the hung-PostgreSQL limit with the upstream issue, then
  `#limits-lifted`); the Upgrading entry in `docs-nav.js` and the docs index names v0.6.0.
- Status: the list of versions, wave 4 built (Done 29 Dec 2026, to be corrected at the
  checkpoint if the merge is later), "What works today" for wave 4, "Not yet exercised" from the
  runs (PostgreSQL left it; x86-64 under emulation, the Git fetch in an image, `kamal setup`,
  SMTP's TLS, Safari and Firefox stayed), "Next: after wave 4" with each Later item and why.
- `progress.js`: wave 4 built; the PARITY rows audited against design 12: Mailbox, rich text,
  storage's clean-up and the generators built in wave 4; notes added where a row covers more than
  was tried (SMTP's TLS, the Docker row, structured events as `std.Log` records, the Console).
- Changelog: a wave 4 entry (chip Built, `report__ref` "v0.6.0" alone: the merge id goes in at
  the checkpoint), "What comes after wave 4".
- Landing, top to bottom: the hero (chip, sentence, the Blood line, the view stage as a rich-text
  scaffold's `show` writes it); the strip; First Pulse's terminal re-run on 0.6.0 with
  `body:rich_text` (static transcript and `FIRST_PULSE` equal); "One binary" re-run; "What you
  can build" for v0.6.0 with a seventh card, an app that takes mail in; demos 03, 04 and 07 moved
  to `examples/blog` code (their captions "Code from `examples/blog`, as in v0.6.0"), demo 03
  reads `post[title]` with `PostDraft` and `post[body]` with `PostText` (a post needs a body);
  the demo count stays eleven (no new demo: an inbound-mail demo would show a relay and a job, and
  none could act out more than the page's own text); the roadmap; "What is coming" after the
  last wave (every item Later, the same items as the status page); vital signs names the four
  benchmarks and quotes no number (their baselines are PROVISIONAL); experimental and the footer.
- First Pulse re-run end to end on 0.6.0 with a rich-text body; the `pulse` script of
  `tools/vein-check/docs_tests.blood` scaffolds `body:rich_text` so its samples are held.
- Prose 13a's example change made stale (files, routing, a post needs a body) and the inbound
  mail page's second-mailbox output; the known limits of the release notes on the inbound-mail
  and rich-text pages; the rails-to-vein PostgreSQL line.
- `SITE_UNCHECKED_CEILING` 32 → 25 (demos 03, 04 and 07 gained a source).
- `docs/website.md`: the steps as run (see the note).
