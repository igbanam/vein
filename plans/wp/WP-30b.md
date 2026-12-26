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
- Found: `Previewer.Tools needs { .., std.sys.Env, .. }` (32-needs) while `vein.storage`'s ceiling
  (contracts 1) has no `.Env`: inside the workspace everything compiled, but gate 8's app (a Local
  source) failed `blood build` (run 1) and, with `Previewer.None` (25e4e8b, reverted), `blood check`
  of `vein.storage`'s own code (run 2). A throwaway commit adding `.Env` to the ceiling passed 17/17
  (reset). Reported; the lead ruled W3-19b instead.
- Ruling W3-19b (lead): do not widen `vein.storage`'s ceiling — `.Env` would let the storage
  package read every environment variable, `VEIN_MASTER_KEY` included. `Previewer.Tools` no longer
  calls `std.sys.temp_dir()`: it is `pub layer Previewer.Tools(work_root: str): Previewer needs {
  std.sys.Process, std.sys.Fs, std.sys.Clock, std.Log }` (lead-approved edit to merged WP-32 code,
  `pkg/vein/storage/media/tools.blood` and its tests). The work root is refused (`Io`, no tool
  runs) when empty, starting with `-`, or holding anything outside `[A-Za-z0-9/._-]`; it is
  resolved through `std.sys.Fs.resolve` (0.0.23: against the working directory, links expanded,
  `.`/`..` folded — the system file system answers an absolute path); a result that is still
  relative (an in-memory file system answers `tmp` for `tmp`) is prefixed `./`, so no path a tool
  sees can start with `-`; the result must pass `is_plain_dir` (`/` or `./` start, same alphabet)
  and is made if missing (`make_dir_all`); run folders stay `vein-media-*` `0700`, input `0600`
  `CreateNew`, removal on every path; `fresh_dir` keeps its own check — cost if wrong: an app
  whose working directory is not its root puts `tmp/` elsewhere (as `storage/` and `db/`).
- Ruling w3-19b-default: a layer argument cannot have a default at 0.0.23 ("default parameter
  values are only allowed on `fn` and `trait` declarations"), so the layer takes `work_root: str`
  and the generated app writes `vein.storage.Previewer.Tools("tmp")`; a full app's `.gitignore`
  gains `/tmp/` (an API app has no previewer and is unchanged) — cost if wrong: none.
- Lead rulings accepted (2026-12-26): PF-6 as built (the upload route's 100 MiB plan in
  `Site.Root.routes`, `check_head` 404 until Task 19 checks the token); the `Files` mount forwards
  only `GET`/`HEAD` until Task 19; `script_files` `fails { Error }` (contracts 22 at merge); the
  edits to `controller_tests_file.blood`, `model_tests.blood`, `scaffold_tests.blood` (Task 14
  inherits them).

## Hand-offs

- Task 19 (WP-31b): replace `Site.Root.check_head`'s 404 for `DISK_UPLOAD_ROUTE` with the disk
  token check (before the body is buffered), and forward `POST`/`PUT` in `Site.Live.files`
  (`FILES_IMPL_TEXT`, `SITE_ROOT_TEXT` in `generators/app/site.blood`); the generated tests "the
  upload route is refused before its body is read" and "a write to the stored files is not found in
  this version" change with them. Also (lead, 2026-12-26): the root's own 404s (no or bad stream
  token, the refused upload route) carry no security headers and write no `vein.web.request` line;
  give them both.
- Task 16 (WP-39): `Blobs.Disk("storage")` writes under the working directory: the Dockerfile and
  `config/deploy.yml` need a volume for `/app/storage` (as for `/app/db`), and `/app/tmp` must be
  writable by the app's user (`Previewer.Tools("tmp")`).
- Task 14 (WP-38b): `HTML_TEST_PROVIDE` (scaffold tests) now lists the two storage layers; W3-18
  moves `// vein:layers` — the live layers sit just above it in `serve_site` today.
- Task 17: a browser check of Turbo and Stimulus in a generated app (W3-30 (4)); the generated
  `assets/application.js` imports both and starts Stimulus.
