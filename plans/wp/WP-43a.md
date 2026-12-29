# WP-43a: routed fixes (wave 4 Task 7)

Branch `w4/wp-43a`, cut from `wave-4` at 5aea9d5. Brief `plans/wp/briefs/WP-43a-brief.md` (with
both addenda: Step 8 is Task 7b's). Report: `.superpowers/sdd/2026-12-27-vein-wave-4/task-7-report.md`.

## Rulings

### Fix round 1

- Ruling L-csp-hash (lead, replaces W4-36 and the rulings 43a-nonce-meta and 43a-style-src
  below): no `csp-nonce` meta (`csrf_meta_tags` is 0.5.0's again, byte for byte bar its doc
  comment); the default policy is `default-src 'self'; script-src 'self' 'nonce-{nonce}';
  style-src 'self' 'sha256-WAyOw4V+FqDc35lQPyRADLBWbuNK8ahvYEaQIYF1+Ps='; base-uri 'self'`. The
  hash is of `vein.web.TURBO_PROGRESS_BAR_CSS`, the text Turbo 8.0.23's `ProgressBar.defaultCSS`
  evaluates to (the `unindent` template, `animationDuration` 300, 300 / 2 = 150; 13 lines and a
  final newline). Derived by hand from the vendored file, then hashed with `openssl dgst -sha256
  -binary | base64` and by the test with `std.crypto.sha256`: both give the security reviewer's
  value. `tools/vein-check/scripts_tests.blood` evaluates the template from the vendored file and
  holds the constant's text (read from `config.blood`) to it. Why the nonce had to go: Turbo's
  `activateScriptElement` puts `getCspNonce()` on every `<script>` of markup it inserts.
- Ruling L-hosts-empty (lead): lists still follow Blood; `serve` writes one `Warn` on
  `vein.web.serve` at start, "web.hosts is empty: every Host header is accepted" with
  `setting=web.hosts`, when it runs in production and `config.hosts` is empty. `serve` did not
  know the environment, so `ServeOptions` gains `pub production: bool = false` (additive; the
  generated and the example's `serve` set `options.production = env == .Production`) — cost if
  wrong: an app built before 0.6.0 that does not set it gets no warning. The generated
  `config/app.toml` (and the example's) gains "# An empty list accepts every host (serve warns
  of it in production)." beside `web.hosts`.
- Ruling 43a-socket-token (M3): `logged_params` masks every `token` field on the cable socket
  path (`/vein/cable/socket`, compared as the stream path is: segments percent-decoded, empty
  and `.` segments skipped) whatever `filter_parameters` holds, as `s` is on the stream path.
  `is_stream_path` became `cable_path` (Stream, Socket, Other).
- M4: `MailRelay`'s comment says its record logs the query string, filtered. M1/M2: the comment
  on `upload_target_counted` says what is counted and that a signed-in user's count is separate
  from the same address's signed-out count. Task review 2: `vein.web` pins `rate_limit`'s key
  shape ("the limit counts under vein.web.rate, the key and the client address"), and the
  generated test "a signed-in user's upload targets are counted under the user's own key" pins
  the user's key beside it.
- The lead's browser check (not mine; recorded as the lead gave it), Chromium, a scratch app
  built from 1c097ae: the policy header as ruled; no `csp-nonce` meta; no violation and no
  console entry on a full load, a Turbo visit and Back; the progress bar's `<style>` accepted
  and the bar styled (fixed, 3px, rgb(0, 118, 255)); a script with no nonce in a turbo-frame
  response and in a turbo-stream template did not run; as a control, the same script ran once a
  `csp-nonce` meta holding the document's nonce was added by hand. The security re-review
  evaluated `ProgressBar.defaultCSS` three ways: 251 bytes, equal to the constant, same hash.

### Fix round 2

- Ruling L-hosts-signal (lead; replaces the `production` option of L-hosts-empty):
  `ServeOptions.production` is gone. `serve` warns "web.hosts is empty, so every Host header is
  accepted, and the server is reachable beyond loopback" (fields `setting=web.hosts`, `addr`)
  when `config.hosts.is_empty() && !is_loopback(options.addr)`, the `trusted_proxies` warning's
  signal. It misses a production server bound to loopback behind a proxy on the same host. An
  app made before 0.6.0 gets it with no change. The generated and the example's `main.blood`
  lose `options.production = …`; the `app.toml` comment says "(serve warns of it when bound
  beyond loopback)"; the 0.5.0 main-file digest test is back to setting aside the roots anchor
  only; API digests re-recorded. Two older `trusted_proxies` tests that bound `0.0.0.0` with no
  hosts now list one, so each still tests only its own warning.
- `TURBO_PROGRESS_BAR_STYLE_SOURCE` (`pub`, beside `TURBO_PROGRESS_BAR_CSS`): the ready
  `'sha256-…'` source; the policy's doc says an app's own policy must carry it.
- Ruling 43a-turbo-css-pub: `TURBO_PROGRESS_BAR_CSS` is `pub` in `vein.web` (contracts 12 text
  for the lead), so an app that writes its own policy can hash it too.

### Step 1 (W4-36, the policy header; replaced by L-csp-hash in fix round 1)

- Ruling 43a-nonce-meta: `csrf_meta_tags` writes the `csrf-param`/`csrf-token` pair when the page
  has a token and `<meta name="csp-nonce">` when it has a nonce, independently; a page with neither
  writes nothing — why: the nonce exists in a visit whether or not sessions are on, and Turbo needs
  it either way; `Page.new()` still writes nothing — cost if wrong: an app without sessions that
  calls `csrf_meta_tags` gets one meta line it did not get before.
- Ruling 43a-style-src: the default policy is `default-src 'self'; script-src 'self'
  'nonce-{nonce}'; style-src 'self' 'nonce-{nonce}'`; no `'unsafe-inline'`. An early reply gets
  `style-src 'self'` through the existing `without_nonce` (no new code) — why: W4-36 — cost if
  wrong: an inline `<style>` of the app's own needs `nonce="<%= page.nonce %>"` (it was refused
  before too, by `default-src 'self'`); a `style` attribute stays refused.
- Ruling 43a-example-count: the generated home-page test gains 4 lines (the nonce check), so
  `tools/vein-check`'s listed count for `app/app_tests.blood` moves 10 → 14 with the reason —
  why: `examples/blog/app/app_tests.blood` is the lead's — cost if wrong: none.

### Step 2 (the favicon)

- Ruling 43a-favicon: full apps get `public/favicon.svg`, a 32×32 rounded square in `#e60026`
  with a white "V" branching like a vein, drawn for this task (no script, no link, no `url(`;
  under 1 KiB). API apps get none (they serve no HTML). The layout links it on its own line
  after `<title>`; each error page carries the link inside its one-line `<head>` — why: one
  changed line per error page — cost if wrong: none; an app replaces the file.
- Ruling 43a-example-new-file: `tools/vein-check`'s example test lets a generated file that
  `examples/blog` does not have yet stand when it is listed with every one of its non-blank
  lines missing (`public/favicon.svg`, 1); any other count, or no listing, is still a fault (a
  test holds both) — why: the example is the lead's and a new generated file could otherwise not
  be listed at all — cost if wrong: one branch in the checker; the lead copies the file in
  Task 13 and takes the entry off.
- The layout (1 line) and the four error pages (1 line each) are listed as not yet copied.

### Step 3 (a PNG over 16 MiB, W4-41)

- Ruling 43a-png: a source whose bytes start with the PNG signature and are over 16,777,216
  bytes fails `TooLarge` in `variant_bytes`, after the 50 MiB check and before `image.decode`;
  exactly 16,777,216 bytes is decoded; a source that is not a PNG is not held to it — why: W4-41
  — cost if wrong: a PNG over 16 MiB that `image` could decode gets no variant.
- Measured on 0.0.25 (evidence for the upstream entry, which stays open): a noise PNG that
  `image.png_encode` writes at 2,111×2,111 RGBA (17,828,823 bytes) and at 2,048² (16,780,612
  bytes) DOES decode, while the browser pass's `ffmpeg` PNGs over about 16 MiB (4,096-byte IDAT
  chunks) do not. So the upstream limit is not the file size alone; W4-41's check is
  conservative (it refuses some PNGs that would decode). A PNG followed by any trailing zero
  bytes never decodes (100 bytes to 16 MiB tried). The tests use those facts: the 17 MiB one
  would decode, so its `TooLarge` proves the check runs first.

### Step 4 (the request record's `route`)

- Evidence (`blood show http.RequestMeta`, 0.0.25): `RequestMeta` carries `route_id: u32`, not
  a pattern; `http.Request.route_pattern(req) -> Option<view str>` exists, and `http.dispatch`
  writes `req.pattern` when it matches. But a Vein app's root router registers only
  `catch_all` (`/` and `/*path`); the app's own routes are matched by `http.dispatch(router,
  mut req)` inside the generated `Site.Web`, after `Visit.open_within` has read the request,
  and `finish(visit, reply, config)` takes no request. So the matched pattern never reaches
  `finish`, and early replies have none.
- Ruling 43a-route: the `route` field leaves `vein.web.request` records (both `finish` and
  `finish_early`); the fields are `method`, `path`, `status`, `duration_ms`, `request_id`,
  `params` — why: the brief's "else the field is dropped"; carrying the pattern needs a new seam
  (for example `Visit.matched(req)` called after `http.dispatch` in the generated `Site.Web`, or
  `finish` taking the pattern), which no ruling grants — cost if wrong: a log reader that keyed on
  `route` (always `""`) loses an empty field; adding the seam later puts it back with a value.
  `vein.error`'s `route` (the logged path, `vein.web.record`) is unchanged.

### Step 5 (settings lists, OQ-2)

- Ruling 43a-lists: `vein.settings` gathers its five sources as layers and lays each over the
  ones below before the loader merges them: a TOML array (an empty one too) is recorded as a list
  at its dotted key, and a later layer's list removes every pair at or under that key from the
  layers below; a later layer that sets a key where a layer below had a list (a variable
  `BLOG_WEB__HOSTS=x,y`) removes that list too. Tables still merge key by key, and a variable
  naming one item (`BLOG_WEB__HOSTS__1`) still replaces that item alone — why: OQ-2, "a list set
  in a later layer replaces the earlier one", for the sources Vein flattens itself — cost if
  wrong: an app that set a list in `[default]` and part of it in an environment's section now
  gets the later list whole (named under "What users see").
- Ruling 43a-list-setting: `list_setting` (generated `main.blood`, `examples/blog/main.blood`) is
  unchanged: once the layers replace lists whole, reading the text at the key first and then the
  items `key.0`, `key.1` … gives the four answers the rewritten tests ask for — why: no behaviour
  of the reader is wrong; its text is held byte for byte to the example's — cost if wrong: none.
- The generated `config/app.toml` comment (and `examples/blog/config/app.toml`, which equals it)
  says "A list set in a later layer replaces the earlier list whole." The API apps' three plan
  digests are re-recorded for that line (the tests are renamed "the ones last recorded").

### Step 6 (small items)

- Ruling 43a-reserved: `provide` and `try` leave `reserved_words` (W4-37). Checked on 0.0.25 in a
  scratch package outside the repository, then pinned in `names_tests.blood` (which compiles in
  gate 1): a struct field and its reads, a parameter, a `let` and its reads, a method and its
  call, a service operation and its call inside `provide`, a variant's field, and (scratch only)
  a namespace segment `kwprobe.try`/`kwprobe.provide`. `is` stays (reading it is still refused).
  The comment in `reserved.blood` is rewritten: the old one said the words were found as
  `syntax_error` on 0.0.22 and 0.0.23 in both positions, which was not true of `is` on 0.0.23.
  — cost if wrong: a generator accepts a name that does not compile; the scratch apps' `vein ci`
  with a scaffold field `try` and `provide` is the end-to-end proof (report).
- Ruling 43a-import-anchors: `config/importmap.toml` ends with `# vein:pins` (after
  `"channels/consumer"`), and `assets/application.js` has `// vein:imports` right after `import
  "vein/upload"`. `vein generate channel` adds the pin and the import there as optional edits,
  so an app made before 0.6.0 gets two `skip` lines naming the exact lines to add; its notes now
  say only that the module is imported on every page. The page module's header comment says
  where it was pinned and imported — why: STATUS WP-43 H10 — cost if wrong: every page of an app
  with a channel loads the channel's module (it did once the developer followed the old notes).
  The example's two files are listed as not having the anchors yet (missing 1 each).
- Ruling 43a-411: the generated `Site.Root.check_head` answers 411 to an upload-route request with
  a verified token and no `Content-Length` (a chunked `PUT`), before its body; the token is
  checked first (a forged one is still 404, so a 411 says nothing about a bad token) — why:
  STATUS WP-43 H14 — cost if wrong: an uploader that streams with chunked encoding must send the
  length (the upload script and every browser `fetch` of a `Blob` send it). Generated test "a
  chunked upload with no length is answered 411 before its body".
- Not done, H23 (`vein dev` waits for the server's drain on Ctrl-C). Evidence: `vein dev` does not
  catch `SIGINT` today; both it and the server (same process group) get it, and `vein dev` dies
  at once. Catching it needs `std.sys.Signals` (`blood show --sig std.sys.Signals`: `open`,
  `try_recv`; the layer `Signals.Live` needs `std.sys.Process`) in `dev_command`'s `needs`,
  which means the same in `in_app` and `dispatch` and a provide in `run_stamped`, all in
  `apps/vein/main.blood`, which this task does not hold. Waiting for the server needs more: it is
  detached (`std.sys.IoChild.detach`), so nothing can reap it, and `std.sys.Process` has only
  `run_status`, `self_path`, `pid`, `kill`, `ignore_sigpipe`, `exit` (no wait on a pid; `kill(pid,
  0)` cannot see a zombie exit). A way that needs no wait: after `Servers.stop(pid)`, read
  `server.log` until the server's `stopped` record (it writes one, WP-DRAIN), within the drain
  budget plus a margin. Left for the holder of `main.blood`.
- Not done, H9 (a distinct close for an expired cable identity token). Evidence: the browser's
  `WebSocket` does not expose a refused handshake's status, so the reason can only travel as a
  frame `{"op":"close","reason":"expired","reconnect":false}` on an accepted socket.
  `vein.crypto.verify` does tell `Expired` from `BadSignature` (signature checked first, so an
  expired token is authentic), so `identity_in_query` could answer `Expired`; but the upgrade can
  only hand the connection to `Sockets` (`expect(conn, identity) -> bool`, `adopt`), and a socket
  that must be sent a close op at once needs a new `Sockets` operation or an `expect` that takes
  that state, in `pkg/vein/cable/sockets.blood` (Task 8's file, PF-2/PF-3) and contracts 20 (a
  seam no ruling grants). `vein_cable.js` already stops on `reconnect: false`; telling the page
  (an event a layout can turn into "reload") would be its only change. Left with this evidence.
- Ruling 43a-docker-line: the generated `Dockerfile` gains, right after the build line, "# Another
  blood command (check, test) goes in that RUN with &&: in a later RUN it fails, errno 18." — why:
  ruling 39-linux-second-command, the lead's call made in the brief — cost if wrong: one line.
  The API apps' digests are re-recorded for it; the example's `Dockerfile` is listed missing 2.

### Step 7 (the process root, uploads, the installer)

- Ruling 43a-root-records: every reply the generated root answers itself goes through
  `vein.web.finish_early` (no new seam): `check_head`'s upload refusals (404, 411, 422, 503), the
  cable's refusals (`root_outcome`: a `.Reply` from `vein.cable.upgrade` or `vein.cable.answer`),
  and every `MailRelay` answer (its `check_head` refusals and its `handle` reply, 204 included).
  Each gets one `Info` record on `vein.web.request` and the security headers. Masks: the upload
  token by `logged_path`, the stream's `s` by `logged_params`, the socket's `token` by the
  default `filter_parameters` ("token"); headers are never logged, so the relay's
  `Authorization` is not; nothing of a message is. An accepted upgrade (101) or stream writes no
  record (it would be written before it ends). `MailRelay` gains `std.sys.Random` in its `needs`
  (`finish_early` draws a request id when the client sends none) — why: STATUS WP-43 H22,
  contracts 24 — cost if wrong: one record per refused probe of these paths, like any page.
- Ruling 43a-slot: `UPLOAD_SLOT_NS` becomes `upload_slot_ns()`, twice
  `http.ServerConfig {}.config.idle_ms` in nanoseconds (the server settings `vein.web.serve` binds
  with; two minutes today) — why: H20; a const cannot read a struct default — cost if wrong:
  none. `RELAY_SLOT_NS` (mailbox, Task 5) keeps its literal two minutes: not routed here.
- Ruling 43a-quota: upload targets are counted for the signed-in user when the session's
  `user_id` (written by `vein generate authentication`) is 1 to 20 decimal digits, under the key
  `vein.web.rate:vein.storage.direct_uploads:user:<id>`, in the same `vein.cache.Store` and hour;
  otherwise per client through `vein.web.rate_limit` as before. 429 with `Retry-After: 3600` —
  why: H15; the session is signed, and `user:` keeps the two counters apart (an address never
  starts with it) — cost if wrong: an app whose sign-in keeps another session key counts per
  client, as before.
- Ruling 43a-installer: `vein.gen.BLOOD_INSTALLER_SHA256` (beside `VEIN_TOOLCHAIN`) is
  `274a4dcb8b763c0f565110f77aa764f26b1d46dd071cbed569ecf195ede8adb3`, the SHA-256 of
  `https://raw.githubusercontent.com/anomalyco/blood/v0.0.25/tools/install/install.sh` (28,821
  bytes, fetched 2026-12-28, twice, same sum). The generated `Dockerfile` runs `sha256sum -c
  --status` on the downloaded script before `sh` runs it; a mismatch prints "error: Blood's
  installer at v0.0.25 is not the script vein 0.6.0 checked; read the new one before you change
  the SHA-256 above" and fails the build (both branches run with `sh` here). The pin-move list
  of `docs/upgrading-blood.md` step 6 names the constant. The deploy files' key-shape guard now
  ignores that one sum. The script still downloads the toolchain itself (its own checks are
  upstream's) — cost if wrong: a re-tagged installer stops every image build until the sum
  moves.

### Step 9 (W3-24's leftovers)

- Evidence for "JSON-field 422" (a scratch API app, `POST /posts` with `{"title":5,...}`): the
  derived `http.Api` handler already answers 422, but with upstream's own problem,
  `application/problem+json` `{"title":"Unprocessable Content","status":422,"detail":"invalid JSON
  at byte 9 in field `title`: expected str, found number","at":9,"field":"title",...}`; a body
  cut short gets the same without `field`. Design 9.18 promises one stable 422 shape (`status`,
  `code`, `message`, `errors` by field), which the generated `invalid_json` writes.
- Ruling 43a-json-422: `finish` (step 3, before the error pages) turns upstream's 422
  `application/problem+json` into `{"status":422,"code":"invalid","message":"The record is
  invalid.","errors":{"<field>":["errors.invalid"]}}` when it names a field, else
  `{"status":422,"code":"invalid_json","message":"The request body is not valid
  JSON.","errors":{}}`, `application/json`. It reads at most 4 KiB of the problem, decodes only
  `field`, and echoes a field only when it is 1 to 128 bytes of ASCII letters, digits, `_`, `.`,
  `[`, `]`; `detail`, the offset and the types seen are dropped. An app's own 422
  (`application/json`) and other statuses are untouched. A fuzz test and two mutations hold it —
  why: "in the shape a form's errors have" (the brief) and design 9.18 — cost if wrong: a client
  that read upstream's `detail` loses it.
- Not done, `Params` for `vein.record.Time`. Evidence: Blood refuses an impl unless its package
  owns the trait or the type (the orphan rule; ledger WP-24: "an app impl for a std type would be
  an orphan anyway"). `Params` is `vein.web`'s and `Time` is `vein.record`'s; contracts 1 gives
  neither package the other as a dependency (`vein.web` lists `vein.crypto`, `vein.mime`,
  `vein.i18n`, `vein.cache`, `vein.html`, `vein.assets`, `http`, `html`), and the bridge
  `vein.web.record` owns neither. Doing it needs a dependency-graph change (the lead's, contracts
  1) or a `Time` of `vein.web`'s own. Generated drafts keep a time as `i64` nanoseconds, as today.
- Ruling 43a-no-assets: `pub fn vein.web.before_routing_without_assets(mut req, config) ->
  Option<http.Response> needs { std.sys.Fs, std.sys.Clock }`: `before_routing`'s steps with step 4
  looking only under `public_dir`. The generated API `Site.Web` calls it, so its site names no
  `vein.assets` (it provided `Manifest.Embedded([])` before) — why: STATE 7, W3-24 ("an
  assets-free `before_routing` for API apps"); a new function, `before_routing` itself unchanged
  — cost if wrong: one function in contracts 12 (text for the lead). API digests re-recorded.
- Ruling 43a-unbuffered-413: the visit's 413 takes the larger of the buffered body and the head's
  `Content-Length` (`req.head.content_length`), so an unsafe request whose body the server did not
  buffer (a streamed or spooled route) is still refused when it announces more than the limit;
  safe methods are not judged. A chunked body announces no length and is judged by what was
  buffered, as before. The change is one line in `pkg/vein/web/visit.blood` (`open_state`; the
  brief routes this item to `visit/state.blood`'s `too_large`); the tests are in
  `pipeline/finish_tests.blood` — cost if wrong: none for buffered routes (the server never
  buffers more than it was told).

### L-lint-json (the generated `blood-lint.json`'s app-wide allowances)

- Closed, not narrowed. Evidence: `blood lint -h` on 0.0.25: `blood-lint.json` holds `allow`
  (rule codes to disable), `affine`, `lexicon`, `cache_keys`, for the whole manifest root; there
  is no per-file or per-item scope and no item attribute (none in the toolchain's sources). With
  the two allowances removed, `blood lint` in the scratch full app (scaffold, authentication,
  channel, mailbox) and the scratch API app (scaffold, authentication) reports only advice-level
  findings, all on generated stubs whose declared `needs`/`fails` are the contract for code the
  developer writes: `seed()` in `db/seeds.blood` (`sql.Db`, `std.sys.Clock`, `vein.crypto.Keys`,
  `vein.record.Error`; both apps), `<Mailbox>.receive` in `app/mailboxes/<name>.blood`
  (`sql.Db`, `std.sys.Clock`, `vein.storage.Blobs`, `vein.job.Error`) and the mailbox test helper
  `queued_messages` (`std.sys.Clock`, `std.Log`). Dropping those rows would make the stubs say
  less than the code meant to go in them needs. Ruling 43a-lint-json: the allowances stay
  app-wide until Blood can scope them — cost if wrong: an app's own function with an unused
  `needs` row goes unflagged.

### Step 10 (Task 21's two tests; PF-3)

- Ruling 43a-csrf-put: the generated app test "an upload of 8,388,609 bytes without the csrf token
  is refused 422 and the token still works": the upload route's 100 MiB limit does not lift the
  visit's CSRF check, and the refused upload leaves its token usable.
- Ruling 43a-variants: "encoded variants at 8 MiB" is read as the brief's pointer gives it
  (`variant.blood`): a noise PNG of 1,450² pixels (over 8,388,608 bytes, past the parameter limit,
  so it came through the upload route) makes its 64×64 variant as PNG, JPEG and WebP. The other
  reading, an upload path written with escapes (`%64isk`, `//`, a trailing `/`) at 8 MiB + 1, is
  already pinned by three generated tests ("an upload to a percent-encoded upload path keeps the
  parameter limit" and its two siblings), so both readings are now held.
- Ruling 43a-pf3: PF-3 is closed by a text-level test in `tools/vein-check/js_tests.blood`: the
  real `vein_cable.js` holds the reopen path in order (the `turbo:load` listener and `subscribe`
  call `refresh()`; `refresh()` returns when stopped or when `pageToken() === this.token`, else
  detaches, closes the old socket and calls `open()`; `open()` reads `this.token = pageToken()`
  before it makes the new `WebSocket`). It is not behavioural (no JavaScript runs, D3, W3-22): a
  changed condition inside one of those lines that keeps its text would pass. The script is
  unchanged, so its `SHA256SUMS`, embedded and example copies are unchanged.
