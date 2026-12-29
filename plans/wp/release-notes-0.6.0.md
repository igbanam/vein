# Vein 0.6.0 — what's new, and upgrading from 0.5.0

## What's new

Version 0.6.0 is wave 4: inbound mail, rich text, documentation held to the code, PostgreSQL run
on real servers, clean-up and retention, a security audit with its fixes, benchmarks, and prebuilt
`vein` binaries. It stays on Blood 0.0.25: `vein new` writes an app pinned `toolchain: "0.0.25"`
that fetches Vein at `tag: "v0.6.0"`; `vein about` prints `vein 0.6.0` and `blood toolchain 0.0.25`.

- **Inbound mail** (`vein.mailbox`, contracts 28). A relay delivers each message as `POST
  /vein/mailbox/relay` (`Content-Type: message/rfc822`, `Authorization: Basic` with the relay's
  password); the message is stored once (de-duplicated by `Message-ID` and checksum), a job routes
  it by its envelope recipient (`X-Original-To` when present, else `To`/`Cc`) to a mailbox, and it
  is settled `delivered`, `unrouted` or `failed`. `vein generate mailbox NAME PATTERN` (full apps)
  writes the relay layer `MailRelay`, `route_mail`, the mailbox, the jobs `Inbound` and
  `MailboxSweep`, the migration, the settings `mailbox.max_bytes` (25 MiB, at most 100 MiB) and
  `mailbox.retention_days` (30), and seals a random `mailbox.ingress_password` in the credentials.
  The relay's answers: 403, 401, 411, 413, 415, 503, 422, 500, 204, none with a body.
- **Rich text** (`vein.richtext`, contracts 29). Markup sanitised when it is stored, per record and
  name in `vein_rich_texts`, files embedded by a signed reference, rendered through the markup
  gate, and `to_text`. The field kind `rich_text` for `vein generate model`, `resource` and
  `scaffold` makes no column: an accessor, a `<textarea>`, the write in `create` and `update`
  inside the row's transaction, the removal in `destroy`, the render in `show`; API apps take and
  answer the markup as a string (`body` and `body_html`) and keep no embed. No editor (Later).
- **Samples held to the code.** Every Blood and template sample on the site, in `README.md`, the
  package READMEs and the skill names its source and is checked against it by `blood test
  tools/vein-check` (slices of real files or of generated apps); the install recipes' tags are held
  to the version.
- **A README for every package and tool**, with each package's seams, exact guarantees, limits and
  (for the 14 that keep personal data) where it is kept and how it is deleted; and the agent skill
  `skills/vein/SKILL.md`, which a new app's `AGENTS.md` names at the app's Vein tag.
- **PostgreSQL run on real servers.** Every statement Vein renders for PostgreSQL is run by
  `tools/vein-pg` (50 checks) on PostgreSQL 19.0 and 15.20, and gate 8 (`vein_accept
  --postgres-url-file`) makes, migrates, rolls back, serves and works a full PostgreSQL app and an
  API app on both (79 of 79 steps). PostgreSQL 19 is recommended; Vein works from 15. The job claim
  was rebuilt (no limit passed under a race, at most one advisory lock a claim; L-claim-promise);
  grouped `count` and `each_batch` go through a subquery; job leases read `clock_timestamp()`. A
  PostgreSQL app's `database.url` is a secret, redacted until a pool opens (L-db-url), and its
  `serve --prepare` and `db` say why they cannot reach the database in words.
- **Clean-up and retention.** In the integrity review's words: Vein removes a stored file only
  when nothing is attached to it or to any of its variants, and only once it is older than the
  grace period counted from when it was uploaded: 24 hours in generated apps, at the next nightly
  run. It removes a file's variants with it. It removes temporary files that a crashed disk write
  left behind. It removes an inbound message 30 days after it was settled, or at most 60 days
  after receipt if nobody processed it. A file attached to a record, embedded in saved rich text,
  or copied from a message onto a record of the app's is never removed by these jobs. Not
  promised: that a file detached today is kept for a further day; that an image uploaded into an
  editor survives if the text is saved more than a day later (it is dropped without an error);
  that bytes left by a failed write are always found (bytes with no row are not); that clean-up is
  prompt during a storage outage; that a reference the app keeps to a blob outside
  `vein_attachments` protects it. New full apps run it nightly (`StorageSweep`, 04:00 UTC); API
  apps with authentication trim expired sessions nightly (`SessionTrim`). The retention settings
  `storage.sweep_grace_hours`, `cable.retention_hours`, `jobs.failed_retention_days` and
  `jobs.runs_retention_days` are checked at start.
- **The security audit and its fixes** (design 10.1; Critical 0, Important 4 plus the measured
  database-hang stall): forwarded headers read line by line (a client behind an appending proxy can
  no longer choose its address or claim HTTPS); a channel's stream and a page's stream never meet;
  each socket's 64 KiB a second budget and the cable's 1,000 messages a topic; `vein.dom`'s node
  and attribute limits; a `__Host-` session cookie in new apps' production; `send_file` and the
  mail preview under `sandbox`; `.env*` ignored; `vein check`'s code rules for built SQL, fixed
  keys and hand-set mail HTML; no subject in the mail log; the credentials' plain text never in a
  shared temporary folder; Blood's installer checked before it runs.
- **The policy header allows Turbo's progress bar** by the hash of its style, with `base-uri
  'self'`; the console's policy error is gone (checked in Chromium). New apps get an icon.
- **Benchmarks** (`examples/blog/bench.blood`: a plain route, a database-backed page, a 50-row
  index, a job round trip), compared with `blood bench --compare` at the release verify.
- **Prebuilt `vein`** for macOS arm64, Linux arm64 and Linux x86-64 (glibc; x86-64 proved under
  emulation only), built by `tools/vein-release` and stamped (`vein about` prints a fourth line,
  `build <commit> <target>`), uploaded to the tag's release on the owner's word. Building from the
  host package stays possible ("Build from source").
- **The example app** (`examples/blog`) is regenerated at 0.6.0, its post's body is rich text with
  the cover embedded at its head (a new cover takes the place of the embed at the body's very head,
  so a hand-placed first embed there is swapped too; embeds further on stay), a post needs a
  body, and readers can comment by mail (`comments+<post id>@…`).

## What changed for an existing app

An app made by 0.5.0 keeps working after the pin moves: on two such apps (SQLite and PostgreSQL)
the pin, `blood pkg update`, then `vein check` and `vein test` were enough, with no change to the
app's code and no migration. What it notices, and what it may copy (each step is below):

- **Settings lists replace.** A list set in a later layer replaces the earlier list whole and an
  empty list clears it (0.5.0 laid it over item by item; owner's answer OQ-2). An empty
  `web.hosts` accepts every host, and `serve` warns of it when bound beyond loopback.
- **The policy header** is `default-src 'self'; script-src 'self' 'nonce-…'; style-src 'self'
  'sha256-WAyOw4V+FqDc35lQPyRADLBWbuNK8ahvYEaQIYF1+Ps='; base-uri 'self'` for every app that did
  not set its own; an app with its own `content_security_policy` adds
  `vein.web.TURBO_PROGRESS_BAR_STYLE_SOURCE` to its `style-src`.
- **The request log** has no `route` field; the process root's own replies write a record each
  once the app copies the root's `finish_early` calls.
- **The icon**, `.env*`, the `__Host-` cookie, the reset page's headers, the preview's sandbox, the
  clean-up job and the retention settings are new apps' and are copied by hand.
- **Reserved words**: `try` and `provide` are now accepted as names by the generators.
- **The generators' new anchors** (`# vein:pins`, `// vein:imports`, `// vein:roots`,
  `# vein:recurring`): without them a generator writes what it can and prints a `skip` line with
  the text to add.
- **Topics**: a channel's `Broadcast` no longer reaches a Turbo page of the same stream name;
  server code reaches a channel's followers with `vein.cable.publish_to_channel`.
- **PostgreSQL apps**: the database URL as a secret (step 12 below) is needed before `vein
  generate mailbox` or `vein generate authentication --api`.

## Upgrading an app made by 0.5.0

The steps below are the ones that were run, in this order, on two apps made by the RELEASED `vein`
0.5.0 (built from the README recipe at tag `v0.5.0`; `vein about` printed `vein 0.5.0`): `shop`
(SQLite) and `pgshop` (`--database postgresql`, on PostgreSQL 19.0), each with `vein generate
scaffold Post title:str body:str`, `generate job Cleanup`, `generate mailer Notifications welcome`,
`generate authentication` and `generate channel Chat` (the channel's two 0.5.0 notes followed by
hand), 118 of 118 tests passing and a post stored before the upgrade. The full record, with every
output quoted, is `plans/wp/upgrade-0.5.0-to-0.6.0.md`; the site's upgrading page is written from
it. The run named Vein by `rev:` on a local Git source of the wave-4 trunk (0cab1dd) where the
steps say `tag: "v0.6.0"`, as 0.5.0's upgrade did before its tag existed.

### Required

1. **Rebuild `vein`** from the README recipe (`tag: "v0.6.0"`; toolchain and grants unchanged);
   `vein about` prints `vein 0.6.0`.
2. **Raise the pin**: `tag: "v0.5.0"` → `tag: "v0.6.0"` on every `vein*` dependency of
   `package.blood`, `vein.testing` included (19 lines here). Nothing else in the file changes; a
   PostgreSQL app still names no `pg` dependency.
3. **`blood pkg update`.**
4. **`vein check` and `vein test`**: `check: ok` and 118 of 118 on both apps. The upgraded binaries
   served the old databases (`/up`, `/posts` with the old post, `/session/new`: 200) with the new
   policy header. Then check every environment section, `<APP>_WEB__HOSTS` and the credentials for
   a list that relied on the old merge rule, above all an empty `web.hosts` (seen: `[default]`
   `["127.0.0.1", "b.example"]` under `[development]` `["127.0.0.1"]` now refuses `Host: b.example`
   with 403).

### Recommended (each run on both apps; copy from an app made by 0.6.0 with the same generators)

5. `.gitignore`: `.env*`.
6. The icon: `public/favicon.svg` and `<link rel="icon" href="/favicon.svg">` in the layout and the
   four error pages.
7. The anchors: `# vein:pins` (end of `[imports]` in `config/importmap.toml`), `// vein:imports`
   (`assets/application.js`), `# vein:recurring` (last line of `config/recurring.toml`), and in
   `serve_site` the roots' `provide` one per line ending with `// vein:roots`. Before this step,
   `vein generate channel Room` printed `skip    config/importmap.toml has no line '# vein:pins',
   so this was not added; add it there by hand: "channels/room" = "channels/room.js"` and `skip
   assets/application.js has no line '// vein:imports', so this was not added; add it there by
   hand: import "channels/room"`; `vein generate mailbox Support support@*` printed `skip
   main.blood has no line '// vein:roots', …` and `skip    config/recurring.toml has no line '#
   vein:recurring', …`, each followed by the lines to add, one per line and indented, so they
   paste as printed (the run printed them joined on one line; changed after it, ruling
   L-fw-skip-lines); model, controller, resource, scaffold (with `rich_text`), migration, job and
   mailer printed none. After it none printed any, and `vein ci` passed with all four added (260 of
   260 SQLite, 256 of 256 PostgreSQL), `vein build` too.
8. **The mail preview's sandbox, before `vein generate mailer`**: `.with_header(
   "Content-Security-Policy", "sandbox")` on `html_part`'s reply in `app/mailers/previews.blood`. A
   mailer generated without it brings a test that fails (`… the summary mail's preview shows its
   html part under a sandbox policy`; 207 of 208).
9. The reset page: `reset_page` for `edit` and `update`'s 422, the log line `reset mail sent
   to_count=1`, and the two tests.
10. The session cookie: the `web.session_cookie` setting, its `web_config` line,
    `cookie_name_issues` and `is_token_byte` with their check in `run`, and
    `web.session_cookie = "__Host-<app>_session"` under `[production]` (signs every user out
    once; keep `web.force_tls` on).
11. Clean-up and retention: `app/storage_sweep.blood` and its tests; `StorageSweep` and its arm in
    `app/jobs.blood`; in `main.blood` the retention constants, settings, `retention_issues` and
    its check, `days_kept`, `hours_kept`, `schedule_config` (given to `vein.job.schedule`),
    `StorageSweeps` at `// vein:services` and `// vein:layers`, the cable's retention
    (`PubSub.DbWith` on SQLite, `vein.cable.pg.Config { retention: … }` on PostgreSQL) and
    `work_beside`; the `storage_sweep` task; the commented settings block. Without `work_beside`, an
    app with a mailer, authentication, a mailbox and `StorageSweeps` is refused by `vein build`
    (`[lower] … UseUninit … (shop:shop.work_jobs)`).
12. **PostgreSQL apps: the database URL as a secret** (needed before `vein generate mailbox` or
    `generate authentication --api`; without it `vein check` stops with `[load] rejected
    unbound_name: database_url (app/mailboxes.blood)`): delete the `database` and `queue_database`
    fields of `Settings`; replace `queue_database(settings)` with `DEFAULT_DATABASE_URL`,
    `database_url()`, `queue_apart()`, `queue_database_url()` and `describe_reached`; open every pool
    with `database_url().expose()` / `queue_database_url().expose()` and write `!queue_apart()` for
    `settings.queue_database.is_empty()`; add `vein.Secrets` to the `needs` of the ten functions
    that list `std.sys.TlsRoots` (`work_beside` is the eleventh); `PasswordResetMail` needing
    `vein.Secrets` with a `std.Redacted<str>`; change the three `describe_record(e)` of `prepare`,
    `database` and `seed_database` to `describe_reached(e, pool)` (without it a missing database
    still says `database error Error.Internal`); optionally the cable's pool by
    `cable_pool_config(database_url())`.
13. The process root (`app/site.blood`): upload targets counted per signed-in user
    (`vein.web.Session` in `Site.Live`'s needs, `upload_target_counted`), `upload_slot_ns()`, every
    reply of the root's own through `vein.web.finish_early` (with the new 411 and `root_outcome`),
    and their tests.
14. Smaller copies: the Dockerfile's installer check and its errno-18 comment; `config/app.toml`'s
    two comment lines; the channel's comment; the scaffold test's bound id; `AGENTS.md`'s skill line
    (and, on PostgreSQL, its `serve --prepare` sentence).

After every step: `check: ok`; `vein test` 171 of 171 (SQLite) and 170 of 170 (PostgreSQL); both
served the old post with `/favicon.svg` 200; `jobs schedule` started with the new task; the app
equals what 0.6.0 writes for the same commands but for the migrations' timestamps.

Not applicable to these apps, so not run: an app with its own policy; server code publishing to a
channel with `PubSub.publish` or a Turbo page fed from a channel (then `publish_to_channel`,
`vein.turbo.broadcast`, and `DELETE FROM vein_cable_messages` at deploy or accept up to the
retention period); `--api` apps (`# vein:recurring`, the session trim, the `sessions.created_at`
index, `before_routing_without_assets`).

Not run: the tag itself (the owner's acceptance run against `v0.6.0` closes it); an image built
from the edited Dockerfile, and a deploy; the upgraded PostgreSQL app on PostgreSQL 15 (gate 8 runs
new apps on 15 and 19); a relay message, a storage sweep or a reset mail through an upgraded app's
worker (their tests ran; gate 8 runs them on new apps); `vein dev`; an app made by 0.4.0 or earlier
taken straight to 0.6.0 (`release-notes-0.5.0.md` and `-0.4.0.md` describe those steps).

## Known limits in 0.6.0

Each limit of 0.5.0, lifted or kept:

- **Lifted**: Turbo's progress-bar style refused by the policy (L-csp-hash; the lead's browser
  check in Chromium, 0 policy violations, a frame's or stream's script without a nonce still
  refused), and the `/favicon.ico` 404 (new apps' icon).
- **Lifted**: unattached blobs and stale `.tmp` files not cleaned (`StorageSweep`; run on PostgreSQL
  19.0 and 15.20 by gate 8: the two-day-old orphan removed, the new one kept). Upload targets are
  now counted per signed-in user.
- **Lifted**: the root's own replies wrote no access log (`finish_early`, Task 7).
- **Lifted**: SSE topics and socket streams sharing one namespace (L-topic-split).
- **Lifted**: a PostgreSQL app's cable pool with default size and timeouts (one connection, 5 s
  connect timeout); see the database-hang limit below, which replaces that item.
- **Lifted**: the PostgreSQL job claim passing a concurrency limit in a race and locking every open
  key (W4-34, L-claim-keys; `vein_pg` on both servers). What is still not promised is
  L-claim-promise's list below.
- **Lifted**: PostgreSQL behaviour recorded but not run against a server (`vein_pg` 50 of 50 and gate
  8 79 of 79 on PostgreSQL 19.0 and 15.20).
- **Changed, kept**: a PNG file over 16 MiB has no variants; it now fails `TooLarge` before it is
  decoded (was `Integrity`), the honest answer; Blood's decoder is unchanged (W4-38).
- **Kept**: a second `blood` command in a later image layer fails (errno 18); the generated
  Dockerfile now says so beside its build line.
- **Kept**: stopping waits the whole drain with a browser open; a second Ctrl-C does not shorten it;
  `jobs work` stops between jobs; `vein dev` exits at once on Ctrl-C while its server drains
  (H23, L-not-done-7).
- **Kept**: upload bodies held in memory (no body spooling in Blood 0.0.25), capped by the 4 slots
  of 100 MiB; one holder of a valid upload token can occupy the 4 slots for up to two minutes at a
  time (twice the server's whole-request time). The 4 slots are one pool for the whole process,
  shared by every user: upload targets, not slots, are counted per signed-in user; require sign-in
  for upload targets, as the example does.
- **Kept**: `web.trusted_proxies` is not matched against the peer (no peer address upstream; CIDR
  not built): with any entry the app believes the forwarded headers of every peer. Every
  `X-Forwarded-For` line is now read in order and the scheme is the last value of the last
  `X-Forwarded-Proto` line (L-proxy-lines).
- **Kept**: past 64 listened topics the pump reads each topic every few ticks (`TOPICS_PER_TICK`
  not raised); a close frame after a partial write can arrive as 1006; `vein.cable.pg` publishing
  inside your own transaction holds its per-topic lock until you commit; a retried 100th publish
  can store a message twice.
- **Kept**: `db seed` and `db reset` open the key ring (the master key and the credentials, also in
  CI); a recurring job pushed with an unknown outcome is retried and may run twice; a recorded
  `Integrity` or `TooLarge` failed still is cleared only by `purge`, a `Timeout` is retried after
  an hour, and tool children have no memory limit of their own; previews, analysis and S3 retries
  block the single-threaded server; rate limits count per worker process.
- **Kept**: signed stream names and 12-hour cable tokens cannot be revoked short of rotating the key
  (a design of its own, W4-38); an expired cable token gets no distinct close (H9). Redis counters
  never expire: run Redis with `maxmemory-policy noeviction`.
- **Kept**: `vein.storage.s3` has not been run against AWS S3 itself (MinIO only, on 0.0.23).

New in 0.6.0, or found by its runs:

- **A hung PostgreSQL server stalls every process that queries it** (L-db-hang-limit,
  L-db-hang-scope; https://github.com/anomalyco/blood/issues/10933). A PostgreSQL server that
  stops answering without refusing connections (a hung server, a network partition) stalls every
  process that queries it: Blood 0.0.25's `pg` has no read deadline, so a query waits until the
  database answers. In the app's server the worker that runs the query answers nothing meanwhile,
  its health check `/up` and the mail relay's route included; `jobs work` (and with it inbound
  mail's routing jobs), `jobs schedule`, `jobs relay`, `db migrate` and `serve --prepare` stop
  where they are. While a page follows a live update the cable's pump queries every second, so the
  server's stall begins at once; otherwise it begins with the first request that reads the
  database. It ends the moment the database answers again. A database that refuses or drops
  connections does not stall the server: requests that need it fail once the connect fails (500;
  at once when it is refused), `/up` keeps answering, and while a page follows a live update the
  cable logs its store's failures at most once per 5 to 60 seconds per stream. A connect timeout
  bounds only that case: a server that accepts the connection and then does not answer may stall
  the connect too (not measured).
- **Lock waits have no time limit** (L-lock-wait): a `vein.cable.pg` publish waits for as long as
  another transaction holds its topic's lock (no `lock_timeout` is set: inside the caller's
  transaction `SET LOCAL` would change the caller's own), and on PostgreSQL a second migrator
  (`db migrate`, `serve --prepare`) waits for the first to finish.
- **The Linux archives need glibc 2.34 or newer** (L-fw-glibc): they are built on Debian 13 and
  need glibc 2.34 or newer (for example Debian 12, Ubuntu 22.04 or RHEL 9 and later); measured on
  the release candidate's binaries. On an older distribution, build from source.
- **Inbound mail checks nothing about who sent a message.** Every header and part `vein.mailbox`
  reads (`sender`, `subject`, `text_body`, `recipients`) is what the message's sender wrote; Vein
  checks no SPF, DKIM or DMARC. Routing reads `X-Original-To` alone when it is present, so the relay
  must set it to the envelope recipient before every other header and remove any that arrived.
  Code that acts on `sender` (as the example's comments by mail do) must have the relay take in only
  mail that passes the domain's SPF, DKIM and DMARC checks, or anyone can write as anyone. A
  mailbox's `receive` can be handed the same message twice when its job is retried (the message is
  settled after `receive` returns): make what it writes idempotent. A message costs about three
  times its size in memory while it is taken in, and a process takes in two at once: about 150 MiB
  with the default `mailbox.max_bytes` of 25 MiB, about 600 MiB at the 100 MiB most
  (L-fw-relay-memory).
- **The example's comments by mail trust `From`.** `Comments.receive` takes a message as a reader's
  comment when its `From` is a reader's address, and `From` is the sender's word: let the relay
  accept only mail that passes your domain's SPF, DKIM and DMARC checks, or anyone can comment as a
  reader. A retried job can send a comment twice: the message is settled after `receive` returns,
  and the comment is not stored to be checked against.
- **Not built, waiting on Blood or by decision (W4-38)**: `trusted_proxies` as CIDR, body spooling,
  the drain's limits, a PNG over 16 MiB, revoking stream names and cable tokens, read replicas,
  raising `TOPICS_PER_TICK`; never run: `kamal setup` on a host, AWS S3, a successful STARTTLS
  upgrade and implicit TLS for SMTP. Not built in this wave (L-not-done-7): H9 (a distinct close
  for an expired cable token), H23 (`vein dev` waiting on Ctrl-C), `Params` for `vein.record.Time`.
- **PostgreSQL (Task 6a)**: `load` of whole rows grouped by a non-key column is refused by the
  server (42803); every Vein write transaction is READ COMMITTED whatever the server's default;
  `vein.cable.PubSub.Db` on PostgreSQL can skip a message (use `vein.cable.pg.PubSub`, as generated
  apps do); the cable's listener stalls one poll for its pool's connect timeout once per back-off
  window when the server refuses or closes connections (a hung one: the first item); a message published inside a caller's transaction
  reaches readers about a second later (publish after the commit); under REPEATABLE READ a second
  delivery of one message at the same moment is a 500 the relay retries (`accept_then` runs READ
  COMMITTED); `PubSub.Db` inside a caller's PostgreSQL transaction can make broadcasts on one topic
  wait, and deadlock across topics taken in opposite orders (contracts 20).
- **The job claim, not promised (L-claim-promise)**: that at most `limit` jobs of a key are
  executing (a worker that outlives its lease runs beside its successor); that a claimable job is
  claimed on the first poll, or that an empty claim means an empty queue; anything for `claim`
  inside a caller's transaction; anything for limits that differ between jobs of one key.
- **The nightly clean-up (L-walk-limit, L-sweep-lock)**: a night looks at 10,000 candidates from
  the lowest id, so an app holding more than 10,000 files by its own references to `vein_blobs`
  (not through attachments) older than its orphans reaches no orphan until it raises
  `MOST_SWEEP_ROUNDS` in its `app/storage_sweep.blood` (the night's record shows `kept` near
  `examined` and `more=true`); on SQLite the write lock is held while a file's bytes are removed,
  so writers wait during a storage outage's sweep (a PostgreSQL purge waits at most 5 s for a row
  lock). An app's own foreign key to `vein_blobs` keeps a file; one declared `ON DELETE CASCADE` or
  `SET NULL` lets the sweep delete or blank the app's rows.
- **Rich text (L-embed-owner, L-embed-cap)**: a text keeps at most 64 different files and 256 embed
  elements (`Markup(TooLarge)` past 256); a content rewritten without an embed frees the file until
  the sweep; two writers who embed the same new file at the same moment may both attach it; a
  rendered page must not be cached longer than `embed_ttl` (an hour). A file uploaded directly is
  recorded `application/octet-stream` until its bytes arrive and are sniffed (found by this task's
  example tests), so an embed made before its upload completes renders as a link. An embedded
  image is the original file, never a variant, drawn at its own size (L-fw-embed-width): a new
  app's stylesheet and the example's hold it to the page with
  `figure.embed img { max-width: 100%; height: auto; }`, and an app made before 0.6.0 adds that
  rule itself; a PNG over 16 MiB is shown whole in a body, though a cover frame cannot make a
  variant of it.
- **A signed-out tab keeps an idle socket** (L-fw-cable-anon): after a sign-out under Turbo,
  `vein_cable.js` opens a new socket without a token, as its header says; the server answers
  `welcome` and subscribes nothing on it, and it counts against the 256 anonymous sockets until
  the tab signs in again or closes.
- **Keys and mail**: `vein.crypto.Keys.Live`'s derived keys are not wiped when the layer ends; a
  mail queued through the jobs holds attachments up to about 250 KiB in all (send larger ones with
  `deliver`); `vein credentials edit` must run as yourself, never under `sudo -E`.
- **The `__Host-` session cookie** needs `web.force_tls` on in production (a browser drops it over
  plain HTTP); renaming the cookie signs every user out once.
- **`send_file` under `sandbox`**: Chromium does not show a PDF inline under the sandbox policy
  (reasoned, not run): send PDFs as downloads or store them with `vein.storage`.
- **The example's in-transaction publish** (`Post.create` in `examples/blog`) provides
  `vein.cable.PubSub.Db`, which keeps a fixed 24 hours whatever `cable.retention_hours` says; the
  server's own layer follows the setting.
