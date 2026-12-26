# WP-30b: generated full apps gain Hotwire, live updates and files (wave 3 Task 12)

Branch `w3/wp-30b`, cut from `wave-3` at 2a1f1ee (Tasks 2, 3, 5, 6, 8 and 9 merged). Brief
`plans/wp/briefs/WP-30b-brief.md`.

## Read

AGENTS.md; `plans/wp/briefs/COMMON.md` (Wave 3 conventions); the brief; STATUS row WP-30; ledger
"Wave 3 (lead)" (W3-3, W3-4, W3-15, W3-16, W3-27, PF-0, PF-4, PF-5, PF-6, Q4, Q9) and the Task 2,
3, 8 and 9 sections; the Task 12 plan text; design 7; contracts 19, 20, 22, 23; the generator
(`pkg/vein/gen/generators/app/`), `tools/vein-check` (`root.blood`, `owners.blood`, `js.blood`);
upstream `http.Exchange`, `http.RoutePolicy`, `http.BodyPlan`, `http.CompletedBody`,
`http.ExchangeHeadVerdict` and the server's body cap (`server/app_service.blood`) at 0.0.23.

## Scope

- New: `tools/vein-embed/` (`package.blood`, `main.blood`, `embed.blood`, tests);
  `pkg/vein/gen/generators/scripts/hotwire.blood` (written by `vein-embed`), `scripts/files.blood`
  (`script_files`) and its tests; `tools/vein-check/scripts_tests.blood`.
- Changed: `pkg/vein/gen/generators/app/` (`site.blood`, `main_file.blood`, `manifest.blood`,
  `config_files.blood`, `assets_files.blood`, `deploy_files.blood` for `.gitignore`, `api.blood`
  so `--api` output stays as it was), `generators/scaffolding.blood` (the file list) and the
  golden tests (`generators/app_tests.blood`, `conformance/app_files_tests.blood`).

## Rulings

- Ruling embed-args: `vein_embed.main` takes `<source> <namespace.CONST>` pairs, then `<out>`;
  W3-15's three-argument form is the one-pair case — `hotwire.blood` holds four constants (Turbo,
  Stimulus, both licences) and W3-15 says one file per script, so one run must write several —
  cost if wrong: none; the three-argument form Tasks 19 and 13 use is unchanged. Every constant
  of a run is in one namespace (`Usage` otherwise); names are `[A-Z][A-Z0-9_]*` and unique,
  namespaces `[a-z][a-z0-9_]*` parts; a path with a control byte or a backtick is `BadName`; a
  source over 4 MiB is `TooLarge`. Exit 2 for usage and names, 1 for I/O and size.
- Ruling embed-literal: each constant is `priv const NAME: [u8] = b"..."` written so the file reads
  like its source: a line feed stays a line feed; printable ASCII stays itself except `"`, `\` and
  `$`; a space before a line feed and every other byte (tabs, CR, DEL, 0x80 and up) are `\xNN` —
  the bytes must survive editors and `$` interpolation; `b"..."` keeps `\xNN` past ASCII
  (`plans/upstream.md`) — cost if wrong: a file an editor reflows breaks the checksum test, which
  is what it is for. Each constant's comment names its file, size and SHA-256. A round-trip test
  over all 256 bytes, a `fuzz:` round trip and a 1 MiB test pin it; regenerating
  `hotwire.blood` from `vendor/hotwire/` is byte-identical.
- Ruling script-files: the seam is `pub fn script_files(names: [str]) -> Vec<File> fails { Error }`
  (contracts 22 writes it without `fails`; the brief's `BadName` needs one). `"turbo"` and
  `"stimulus"` each answer the script and its licence (`assets/vendor/LICENSE-*`), since the MIT
  licence travels with the copy; a name given twice is `Conflict { path }`. Contents are text
  (`File.contents: str`), converted from the embedded bytes losslessly (all four are UTF-8; the
  checksum test would see a change) — cost if wrong: contracts 22 gains `fails { Error }`.
- Ruling check-head (PF-6, the body plan): at 0.0.23 `Exchange.check_head` answers only
  `Proceed`, `ProceedNoContinue` or `Reply` — a body plan is a route's `RoutePolicy`, chosen when the
  route is registered (`server/app_service.blood`: a route's `max_body` overrides
  `Config.max_body` upward; `Spool` arrives `Buffered` in `req`, `exchange.blood`). So
  `Site.Root.routes` registers `PUT /vein/files/disk/{token}` with `RoutePolicy { max_body:
  .Some(104_857_600), body_plan: .Spool { max_bytes: 104_857_600 } }`, and `check_head` is the
  pre-body gate: in this version it answers 404 for that route, so no request buffers 100 MiB
  while `disk_upload` is pending — PF-6's text cannot be followed literally and an open 100 MiB
  route before the token is checked would let anyone make the server hold 100 MiB per request —
  cost if wrong: Task 19 replaces the 404 with its token check (hand-off below). Generated tests
  pin the plan's cap, the refusal and that `GET /` goes on (`.Proceed`); mutations of each caught.
- Ruling files-reads-only: the generated `Site.Live.files` forwards only `GET` and `HEAD` to
  `vein.storage.Files.Http.handle`; any other method answers 404 — `Files.Live.direct_upload` and
  `disk_upload` are `assert false` until Task 19, and a CSRF-valid `POST` reached that trap in the
  compile proof (mutation) — cost if wrong: Task 19 widens the match.
- Ruling files-lifetime: `Files.Live`, `Blobs.Disk("storage")`, `Previewer.Tools`, `PubSub.Db`,
  `Listeners.Memory` and `SseHub.Memory` are provided once in `serve_site`'s outer `provide` (app
  lifetime; 31-serve's cap is per instance), before `// vein:layers`; `Site.Web` gains
  `vein.storage.Files` in its `needs` (the mount's layer is provided per request inside it). So
  every generated test that provides `Site.Web` also provides `vein.storage.Blobs.Memory,
  vein.storage.Files.Live`: the app's tests, `app/test_layers.blood`, and the scaffold's HTML
  tests (`generators/controller_tests_file.blood`'s `HTML_TEST_PROVIDE`, outside `app/`; its golden
  `scaffold_tests.blood` follows) — a scaffold in a new app must compile — cost if wrong: a scaffold
  generated into a v0.3.0 app provides two layers it does not need (no compatibility code, C17).
- Ruling hub-catch: `http.SseHub.Memory` fails `std.sys.IoError` (it seeds from the random source),
  so `serve_site`'s outer `catch` of a full app gains an arm "cannot start the event-stream hub"
  before the database arm (a catch-all over two error types is refused) — cost if wrong: none.
- Ruling migrations: the cable's and the files' tables are migrations 2
  (`create_vein_cable_messages`) and 3 (`create_vein_storage_tables`) in `db/migrations.blood`, after
  the job queue's 1 (PF-4: no duplicate `CREATE TABLE`); `down` drops `vein_cable_messages`, and
  `vein_variant_records`, `vein_attachments`, `vein_blobs` in that order. Separate versions keep
  rollback per package; model migrations are timestamps, so they sort after — cost if wrong: the
  model generator's golden expectation moved (`model_tests.blood`: Vein's migrations first).
- Ruling api-unchanged: an `--api` app's files are pinned by three SHA-256 digests (SQLite at a
  tag, PostgreSQL in the workspace, SQLite at a local source) recorded from the generator before
  this task changed it; the shared texts get fill tokens that an API app fills with nothing, and
  `fill_line` now leaves an empty line of a fill unindented (no trailing blanks) — the digests prove
  no API byte moved — cost if wrong: none.
- Ruling root-404s: the cable's 404s (no or bad token) and the upload route's pre-body 404 are
  answered by `Site.Root`, not `Site.Web`, so they carry no security headers and write no
  `vein.web.request` line (the server smoke test shows it) — they reveal nothing and carry no
  body — cost if wrong: a log reader misses refused stream attempts.
- Previewer (blocked, for the lead): generated apps provide `vein.storage.Previewer.Tools` as the
  brief says, but `Previewer.Tools needs { .., std.sys.Env, .. }` (32-needs) while `vein.storage`'s
  ceiling in contracts 1 is the http set, without `.Env`. Inside the workspace everything compiles;
  an app with a Git or Local source does not: gate 8 run 1 failed `blood build` ("
  `vein.storage.Previewer.Tools` needs `std.sys.Env` (`.Env`), which its external package was not
  granted"); with `Previewer.None` provided instead (run 2, 25e4e8b, reverted), `blood build`
  passed but `vein check`'s `blood check` refused the same code inside `vein.storage`
  (`Previewer.Tools`, `tool_still`, `tool_analyze`, `run_job`), so no full app outside the workspace
  passes `vein check` whatever it provides. The fix is a ceiling change (contracts 1,
  `tools/vein-check/table.blood`, `vein.gen.package_graph`'s `vein.storage` row,
  `pkg/vein/storage/package.blood`, and the `Dep` caps the generator writes) or `Previewer.Tools`
  without `Env` — the lead's call.

## Hand-offs

- Task 19 (WP-31b): replace `Site.Root.check_head`'s 404 for `DISK_UPLOAD_ROUTE` with the disk
  token check (before the body is buffered), and forward `POST`/`PUT` in `Site.Live.files`
  (`FILES_IMPL_TEXT`, `SITE_ROOT_TEXT` in `generators/app/site.blood`); the generated tests "the
  upload route is refused before its body is read" and "a write to the stored files is not found in
  this version" change with them.
- Task 16 (WP-39): `Blobs.Disk("storage")` writes under the working directory: the Dockerfile and
  `config/deploy.yml` need a volume for `/app/storage` (as for `/app/db`).
- Task 14 (WP-38b): `HTML_TEST_PROVIDE` (scaffold tests) now lists the two storage layers; W3-18
  moves `// vein:layers` — the live layers sit just above it in `serve_site` today.
- Task 17: a browser check of Turbo and Stimulus in a generated app (W3-30 (4)); the generated
  `assets/application.js` imports both and starts Stimulus.
