# WP-2A-app: the app generator, full app (wave 2b, Task 3)

Branch `w2b/wp-2a-app`. Scope: `vein.gen.app` for `api_only: false`.

## Read

Design 5, 6.5, 7, 8, 9.1, 9.4, 9.15–9.17; contracts 1, 2, 12, 22, 23, 27; COMMON.md (wave 2b);
the WP-2A-app brief and its hand-offs; `examples/blog/` and `plans/wp/WP-03b.md`.

## What was built

- `pkg/vein/gen/generators/scaffolding.blood`: `app_files` (no longer pending) checks the name
  with `app_name`, then assembles the plan from one function per area; `api_only` goes to
  `api_app_files`, pending for Task 4 (`// pending: WP-2A`).
- `pkg/vein/gen/generators/app/`: `manifest.blood` (`package.blood`, P85/P87), `main_file.blood`
  (`main.blood` and the text helpers `fill_line`, `with_app_name`, `env_prefix`), `site.blood`
  (`app/`, `db/`), `config_files.blood`, `public_files.blood`, `assets_files.blood`,
  `deploy_files.blood` (`Dockerfile`, `config/deploy.yml`, `AGENTS.md`, `.gitignore`).
- Tests: `pkg/vein/gen/generators/app_tests.blood` (file list, manifests per source incl. the
  golden workspace manifest, grants, anchors, forbidden texts, PostgreSQL variant, helpers) and
  `pkg/vein/gen/conformance/app_files_tests.blood` (a table of per-file must-contain lines).

## Compile proof (Step 3)

A scratch tool `tools/zzgen` (deleted) wrote `vein.gen.app(AppSpec { name: "zzapp", database:
.Sqlite, api_only: false, vein_source: .Workspace })` into `examples/zzapp/` and compiled its
templates with `vein.template.compile` into `gen/views/`. Adding the app's `log` dependency
needs `blood pkg lock` at the workspace root (the lock was restored afterwards). Results:

- `blood check examples/zzapp/`: ok.
- `blood lint examples/zzapp/`: 0 findings, with the workspace's `blood-lint.json` and also with
  an empty one (a generated app outside the workspace has no `allow` list).
- `blood test examples/zzapp/`: 3 passed (`/up` 200; `/` 200 with one `csrf-token` meta tag;
  `/nowhere` 404 with the not-found sentence).
- The same three for `database: .Postgresql`: ok, 0 and 0 findings, 3 passed.
- Smoke run of the built binary in a scratch folder: `routes`, `routes --openapi`, `version`,
  `db migrate|check|reset|rollback`, usage error (exit 2); with scratch credentials and
  `VEIN_MASTER_KEY`, `serve` answered `/up` 200, `/` 200 with the CSRF meta tag, `/nowhere` 404,
  and stopped on `SIGTERM`.
- `examples/zzapp/` and `tools/zzgen/` deleted before committing.
- Fix round 1 (L5): the proof also wrote `gen/assets.blood` with an empty `embedded()`, as
  `vein views build` will. SQLite and PostgreSQL: check ok, lint 0 findings (both configs),
  3 tests passed. The built binary with `VEIN_ENV=production` and no `public/assets` answered
  "cannot read the built assets: public/assets/.manifest.json is missing or not valid: run vein
  build", exit 1.

## Rulings

- Ruling: the app's not-found test checks a sentence of `public/404.html` (`NOT_FOUND_SENTENCE`, one constant in `vein.gen` used for the page and the test), and `ready()` writes a page holding that sentence into the in-memory file system — a test cannot read the app's own file (the working directory is wherever `blood test` was typed; probed) and Blood 0.0.22 has no file embedding — cost if wrong: the test proves `finish` answers `public/404.html`, not the shipped page's whole text.
- Ruling: `jobs failed`, `jobs retry` and `jobs discard` answer "not available in this version of Vein" and exit 1 — `vein.job` has no failed-set API (WP-35 owns it) — cost if wrong: WP-35 edits the three arms in `main.blood`.
- Ruling: `app/jobs.blood` declares `@derive(Copy, std.Json) pub enum Jobs { Ping // vein:jobs }` and the free `pub fn run_job(move job: Jobs, mut steps: vein.job.Steps)` with a `.Ping => {}` arm before `// vein:job-arms` — Blood refuses an enum without variants and an empty `match`; lint flags an all-copy enum without `Copy`; a free function passes as `vein.job.work`'s callback — cost if wrong: the job generator (WP-38) drops `Copy` when a job holds text, may drop `Ping`, and adds `needs`/`fails` to `run_job`.
- Ruling: `db/migrations.blood` is `pub fn migrations() -> Vec<vein.record.Migration> needs { sql.Db }`, whose first entry is `Migration.new(1, "create_vein_jobs").execute(vein.job.schema_sql(sql.Db.dialect()), "DROP TABLE vein_jobs")` — `jobs work` needs the queue table, and a PostgreSQL app's tests run on SQLite, so the dialect is the open database's — cost if wrong: a later change to `schema_sql`'s text changes this migration's checksum (`MigrationMismatch` on upgrade); generated model migrations (timestamps) sort after version 1.
- Ruling: `db/seeds.blood` is `pub fn seed() {}` and `main` calls `seed()` without `?` — with `needs`/`fails` and an empty body a generated app outside the workspace (no `blood-lint.json`) has `unused_needs`/`unused_fails` findings — cost if wrong: a user who seeds records adds the rows and `?` (the file's comment says so).
- Ruling: `Settings` (`@derive(config.Config)`) holds scalars only; `web_config(settings, snapshot)` reads `web.hosts` and `web.trusted_proxies` from the snapshot as `key.0`, `key.1`, … (a TOML array, at most 256) or as one comma-separated text (what an environment variable can say) — `config` 0.0.22 decodes `str`, `bool`, `u16`, `u64`, `i64`, `Redacted<str>` and `Option`, not lists — cost if wrong: one function. `config/app.toml` sets each list in one section only, because flattened lists merge item by item.
- Ruling L5 (lead, binding; replaces this task's first "`Manifest.Dev` everywhere"): every `vein` command that compiles the app first runs `vein views build`, which always writes `gen/assets.blood` in the app's namespace declaring `pub fn embedded() -> Vec<vein.assets.Embedded>` (empty unless `vein build --embed` fills it through `vein.assets.embed_source`; Task 8's side). The generated `serve` of a full app provides `Manifest.Dev(".")` in development; otherwise `Manifest.Embedded(embedded())` when it is not empty; otherwise `Manifest.Live(vein.assets.Table.load("public")?)`, a failure described by `describe_assets` with "run vein build" and exit 1. The three branches wrap one `serve_site`. `--api` apps (Task 4) have no `vein.assets` dependency and no `gen/assets.blood`, so only the full app's `main_text` emits this.
- Ruling: `jobs work` sleeps 1 s (`RESTART_SECONDS`) before every restart that is not a database failure, which keeps its capped doubling — a job that fails at once must not spin the worker — cost if wrong: one constant.
- Ruling: `describe_sql` and `describe_routes` keep `"$e"` — `sql.Error` (0.0.22, `@derive(Copy, Eq, Show)`) has no text payload (only `Syntax { at: u64 }` and `MigrationMismatch { version: i64 }`), so it cannot carry a connection string or password; `http.RouteConflict` carries route patterns and indexes, which are not secret — cost if wrong: a later `sql.Error` with text would need describing by variant.
- Ruling: `.gitignore` also lists `*.db-wal` and `*.db-shm` (SQLite's write-ahead files beside `db/<app>.db`).
- Ruling: one `priv fn describe_<type>` per error type (`describe_vein`, `describe_config`, `describe_crypto`, `describe_record`, `describe_job`, `describe_sql`, `describe_io`, `describe_routes`, `describe_i18n`); catches are nested so each `catch` handles one error type — Blood has no overloading, and a `catch` arm cannot bind a whole value of one of several error types — cost if wrong: spelling only.
- Ruling: a PostgreSQL app opens `sql.pg.Pool.open_url(settings.database)` with a deferred `sql.pg.Pool.close`, provides `sql.pg.Pooled(pool)`, and lists `sql.sqlite` in `test_deps` (its tests use `sql.sqlite.Memory`); `database.url` defaults to `postgres://postgres@localhost/<app>` and the comment says the real URL belongs in the credentials or `<APP>_DATABASE__URL` — `sql.pg.Open` needs a `pg.Config`, and `pg` is not a dependency — cost if wrong: two lines of `main.blood`.
- Ruling: the SQLite file is `db/<app>.db` (`db/<app>_test.db` in `[test]`) so the brief's `.gitignore` line `*.db` covers it — cost if wrong: none.
- Ruling: the "`Keys.Fixed` outside tests" fact exempts `app/test_layers.blood` as well as `*_tests.blood`: it documents the test provide list (as `examples/blog`'s does) — cost if wrong: one comment.
- Ruling: messages in generated files say "not available in this version of Vein" rather than naming work packages (`recurring.toml`, `ci.toml`, `jobs failed`) — users do not know WP numbers — cost if wrong: wording.
- Ruling: `credentials fetch KEY` answers through `vein.Secrets.get` (the settings snapshot moved into `Secrets.Live`; credentials win over every other source) and `credentials show` prints the decrypted text to standard output, by request — design 9.1 — cost if wrong: one arm each.
- Ruling: `grants_for` is called with the dependencies in manifest order followed by the test dependencies (`vein.testing`, and `sql.sqlite` for PostgreSQL) — `blood` resolves test dependencies' graphs too — cost if wrong: unprobed (see concerns).
- Ruling: the Dockerfile copies named files only (never `config/` as a whole, so never `config/master.key`), expects `gen/` to be built before `docker build`, installs Blood with its installer then `blood toolchain install 0.0.22`, and runs `blood pkg fetch` for a `Git` source; for `Local`/`Workspace` it says the image needs a Git source — design 9.17 — cost if wrong: not built in any test (no Docker here).

## Hand-offs

- Task 10 / lead: an app inside the workspace that depends on `log` (every generated app,
  P89) needs `blood pkg lock` at the workspace root; regenerating `examples/blog` changes
  `package.lock`.
- `tools/vein-check` (owner of `check_key_use`): it reads `"""` and `r"..."` strings as text but
  not `r#"..."#`; `vein.gen` keeps texts naming `Keys.Fixed` in `"""` strings for that reason.
- WP-38: see the `Jobs` ruling. Also: `// vein:layers` is only in `serve`'s provide list
  (`serve_site`); `db` and `jobs work` have no layer extension point yet, so a generator that adds
  an app-lifetime service those commands need must add one.
- Task 8 (L5): `vein views build` always writes `gen/assets.blood` with `pub fn embedded() ->
  Vec<vein.assets.Embedded>` in the app's namespace; a full app does not compile without it.
- WP-35: `jobs failed|retry|discard`.
- Task 9 (`Local` acceptance): confirm the grants needed by `test_deps` (`vein.testing` reaches
  `vein.job`, `vein.mail`, `sql.sqlite`) are what `blood pkg lock` asks for.
