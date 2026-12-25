# WP-2A-app brief: Task 3: the app generator, full app (WP-2A)

Branch `w2b/wp-2a-app`, worktree `../vein.worktrees/wp-2a-app`, cut from `wave-2b` (trunk `wave-2b`, prefix `w2b`). Merged into `wave-2b` with `--no-ff` by the lead. Starts after Task 2 (WP-2A-routes) has merged: the generated `main` calls `routes_text` and `routes_openapi`. Slot 1: Task 3 → Task 5 → Task 6.

The task text below is Task 3 of the plan `docs/superpowers/plans/2026-12-25-vein-wave-2b.md` (untracked; this brief carries what you need). Mechanics are in `plans/wp/briefs/COMMON.md` (the wave 2b conventions at the end).

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2b conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: sections 5 (D9, the approved list), 6.5 (layout of a generated app), 7 (the composition root), 8, 9.1, 9.16 (where an app finds Vein), 9.17 (deployment), 10.5.
3. `docs/design/2026-12-24-vein-contracts.md`: sections 1, 2, 12, 22 (sources and grants, P85/P87), 23 (anchors), 27 (template syntax).
4. The reference app: `examples/blog/` (WP-03b) and `plans/wp/WP-03b.md`; the generator must follow it and its hand-offs below.
5. `pkg/vein/gen/new_app.blood`, `graph.blood` (Task 1), `names.blood`, `plan.blood`.
6. Your note `plans/wp/WP-2A-app.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Scope

`pkg/vein/gen/generators/app/` (new folder), `pkg/vein/gen/generators/scaffolding.blood` (the `app` body: fill the pending `app_files`, or fold it back into `app` keeping `check_source` first), `pkg/vein/gen/generators/app_tests.blood`, `pkg/vein/gen/conformance/app_files_tests.blood`. `examples/zzapp/` only as a scratch compile proof, deleted before committing.

## Hand-offs this task owns (from the WP-2A row of `plans/STATUS.md`)

- WP-17: the generated `main` decodes `Settings`, moves the snapshot into `Secrets.Live`, wipes the master key, moves `key_ring(credentials)` into `Keys.Live`.
- P70: the generated `main` logs the environment when it starts, at `Warn` when it is `Development` and the address is not loopback.
- WP-27 / W2-15: `vein.job.work` returns the job's failure after recording its retry; the generated `jobs work` restarts `work` on the job's failure and on queue errors, with capped back-off for `Error.Database`.
- WP-03b (reference app): do not reproduce the private stderr logger (P89: use `log.Stderr`), the bare master key, duplicated error-page constants in tests (check a marker string read from the file), or collapsed `catch` blocks (one `priv fn describe(...)` per error type). HTML pages never 304 through `finish`'s body ETag; no `fresh` ETag on pages with a flash.
- Wave 2a final review: generate `public/409.html` (W2-23); the generated `Site.Web` calls `finish_early` for early replies (W2-32).
- WP-17/WP-39 (moved from WP-23): symlinked zone files are refused upstream; `vein.web` does not depend on `vein.zone`, so the generated deploy files are where zone data is installed (the Dockerfile installs `tzdata`).
- WP-1A: call `names_of`, `plan_empty`, `plan_merge` (do not rebuild them).

## Rulings that touch this task

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P85 | `Source { Workspace, Git { url, pin }, Local { dir, rev } }`, `Pin { Tag, Rev }`, `VEIN_REPOSITORY`, `VEIN_VERSION`. `Git` writes `Dep { name, source: .Git { url, tag \| rev, path: "pkg/vein/<x>" }, caps }` for every Vein package and the grants; `Workspace` writes name-only `Dep`s and no grants; `Local` writes `.Git { url: "file://<dir>", rev, path }` and the same grants. `app` checks the source first (done in Task 1). | Vein is fetched from GitHub (D9). | An unpublished tag fails `blood pkg lock`; `--vein-rev` covers it. |
| P86 | `BLOOD_PKG_ALLOW_LOCAL=1` only for a `Local` app; the generated `AGENTS.md` mentions it only for a `Local` source. | Upstream allows `file://` only under that variable. | A contributor sees a lock error. |
| P87 | Grants come from `grants_for(direct deps in manifest order)` (Task 1): one per indirectly reached package with capabilities; none ends at a direct dependency. | A pure generator cannot run `blood pkg lock`. | Two tables kept equal by a test. |
| P89 | Generated apps depend on `log` (`Dep { name: "log", source: .Blood, caps: [.Clock, .Env, .Fs, .Stdio] }`) and log through `log.Stderr(log.Stderr.Config { format: .Auto, min_level: ... })` over `std.Log.Null`. No kernel log layer. | `log` escapes control bytes (the WP-03b hand-off). | Upstream's format is what operators see. |
| P90 | `generate job/mailer/channel/authentication`, `dev`, `assets`, `credentials edit`, `ci` stay with WP-38/WP-39; no `vein.mail` dependency until the mailer generator. | Scope. | None. |
| P92 | No data folder: every generated file is text in `vein.gen`. No Turbo or Stimulus files (no `hello_controller.js`); `config/importmap.toml` pins only `application`. | A user with no checkout has no data folder. | WP-30 adds the embedding. |
| P84 | `routes [--openapi]` → `vein.Command.Routes(RoutesArgs)`; the generated `main` answers it with Task 2's `routes_text`/`routes_openapi` over `Site`'s contract. | Design 9.18. | One kernel type. |

Global Constraints of the wave plan apply (see COMMON.md, wave 2b): generated code passes `blood check`, `blood lint` (0 findings) and its own tests the moment it is generated; `vein.gen` is pure and every file it writes is pinned by a test; no secret in any generated file other than `config/master.key`/`config/credentials.enc` (which the tool writes, not the plan); `Time` fields carry `@sql.Table(sql_type: "BIGINT")`.

## Named risks

1. Grants in a `Git`/`Local` manifest: they must equal `grants_for` of the direct dependencies in manifest order; the grants needed by `test_deps` (`vein.testing` reaches `sql.sqlite`, `vein.job`, `vein.mail`) were not probed in Task 1 — your compile proof uses `Workspace` and cannot see them; name the open question in your report so Task 9's `Local` acceptance run checks it.
2. A manifest value (tag, rev, dir) written unquoted or unescaped: only values that passed `check_source` reach the text; assert the exact lines.
3. Anchors of contracts 23: each exactly once in its file (Tasks 5, 6 edit through them; a duplicate makes `apply_edit` ambiguous).
4. Generated `main`: no collapsed `catch`, the master key wiped, nothing secret logged; `describe` per error type.
5. Lint advice in generated code (unused needs, unmarked copy): the compile proof must show 0 findings.

---

## The task

### Task 3: The app generator, full app (WP-2A-app)

**Files:** `pkg/vein/gen/generators/app/` (new folder: one file per area — `manifest.blood`, `main_file.blood`, `site.blood`, `config_files.blood`, `public_files.blood`, `assets_files.blood`, `deploy_files.blood`), `pkg/vein/gen/generators/scaffolding.blood` (`app` body), `pkg/vein/gen/generators/app_tests.blood`, `pkg/vein/gen/conformance/app_files_tests.blood`.

**Interfaces:**
- Consumes: P85 `Source`/`Pin`, P87 `grants_for`, `names_of`/`app_name`, P89 (`log`), P84 `RoutesArgs`, Task 2 `routes_text`/`routes_openapi`.
- Produces: `app(spec)` for `api_only: false`; the anchors of contracts 23 in the files that carry them. Tasks 5 and 6 edit these files through the anchors; Task 7 writes the plan.

**Decisions:**
- The file list is design 6.5 minus what P90 and P92 leave out and minus `gen/` and `db/migrate/` (empty until a model): `package.blood`, `main.blood`, `app/site.blood`, `app/jobs.blood`, `app/test_layers.blood`, `app/app_tests.blood`, `app/views/layouts/application.html.vein`, `app/views/home/index.html.vein`, `app/controllers/home.blood`, `config/app.toml`, `config/locales/en.yaml`, `config/importmap.toml`, `config/recurring.toml`, `config/ci.toml`, `db/migrations.blood`, `db/seeds.blood`, `assets/application.css`, `assets/application.js`, `public/404.html`, `public/409.html`, `public/422.html`, `public/500.html`, `public/robots.txt`, `Dockerfile`, `config/deploy.yml`, `AGENTS.md`, `.gitignore`. `config/master.key` and `config/credentials.enc` are written by the tool (Task 7), not the plan; the plan's `notes` say so.
- `package.blood`: name and entry `<app>.main`; deps from the full app's package set (the `examples/blog` list plus `vein.job`, `vein.zone`, `config` and `log`; no `vein.mail` until the mailer generator, WP-38); `sql.sqlite` or `sql.pg` by `database`; `test_deps: [vein.testing]`; Vein sources per P85 (`tag:` for `Pin.Tag`, `rev:` for `Pin.Rev` and `Local`); `grants` per P87 for `Git` and `Local`, none for `Workspace`; a `toolchain: "0.0.22"` line for `Git` and `Local` (no workspace above the app); anchors `// vein:deps` and `// vein:grants`.
- `main.blood`: `vein.Command.parse`; `Settings` (`@derive(config.Config)`) read with `vein.settings(env, ".", "<APP>_")`, then `Secrets.Live` from the snapshot; the master key from `vein.master_key(".")`, credentials opened with `credentials_open`, `Keys.Live(key_ring(credentials)?)`, the master key wiped; logging through `log.Stderr` (P89) at `Info` (`Debug` in development); logs the environment at start (`Warn` when `Development` and the address is not loopback, P70); answers `serve` (P81 worker args), `db create|migrate|rollback|seed|reset|check|console` (console: refused with a message), `jobs work` (restarts `work` on the job's failure and on queue errors with capped back-off, W2-15), `jobs failed|retry|discard`, `routes [--openapi]` (Task 2 helpers over `Site`'s contract), `credentials show|fetch`, `version`; `// vein:layers`. Every failure is described by one `priv fn describe(...)` per error type (no collapsed `catch`).
- `app/site.blood`: design 7 as written, with `finish_early` (W2-32), the four anchors of contracts 23, the `/up` health route (200 `ok`, no session), and `home` mounted at `/`.
- Views are `.html.vein` templates (contracts 27 syntax); the layout writes `csrf_meta_tags`, `stylesheet_link_tag("application.css")`, `javascript_importmap_tags`, the flash, and `content`. `config/importmap.toml` pins only `application` (P92).
- `config/app.toml` has `[default]`, `[development]`, `[test]`, `[production]`; production sets `force_tls = true` and `trusted_proxies` with a comment that they must be the proxy's addresses (W2-31, D2).
- `Dockerfile` is multi-stage (design 9.17); it fetches Vein from GitHub for a `Git` source; for a `Local` or `Workspace` source it carries a comment that the image build needs a `Git` source (`vein new --vein-tag` or `--vein-rev`).
- `AGENTS.md` (the app's): the commands (`vein check`, `vein test`, `vein generate`), where things live, and for a `Local` source only, `BLOOD_PKG_ALLOW_LOCAL=1` (P86).
- `app_tests.blood`: `/up` answers 200; `/` answers 200 with the layout's CSRF meta tag; a missing path answers the `public/404.html` page (checked by a marker string from the file, not a copied constant).
- `.gitignore`: `gen/`, `config/master.key`, `*.db`, `/blood-out`.

- [ ] **Step 1: Failing tests:** the plan's file paths equal the list above, sorted; `package.blood` for `Source.Workspace` has no `source:` on Vein deps, no `grants` and no `toolchain`; for `Source.Git { url: VEIN_REPOSITORY, pin: Tag { name: "v0.1.0" } }` every Vein dep is `.Git { url: "https://github.com/igbanam/vein.git", tag: "v0.1.0", path: "pkg/vein/<x>" }` and the grants equal `grants_for` of the direct deps; for `Pin.Rev` the line says `rev:`; for `Source.Local { dir: "/v", rev: <40 hex> }` the url is `file:///v`; every contracts 23 anchor appears exactly once in its file; `site.blood` calls `finish_early`; `public/409.html` exists; no file contains `sql.frag`, `Keys.Fixed` outside tests, `hello_controller`, or the text `master` followed by `key=`. Per-file must-contain lines for `main.blood` (each command arm, `log.Stderr`), `config/app.toml` (four sections), the layout (`csrf_meta_tags`).
- [ ] **Step 2: Implement; run until green.**
- [ ] **Step 3: Compile proof (required).** Write the plan for `AppSpec { name: "zzapp", database: .Sqlite, api_only: false, vein_source: .Workspace }` into `examples/zzapp/` inside the worktree (a workspace member), compile its templates with `vein.template.compile` through a small test or a scratch `blood run` of a helper, then `blood check examples/zzapp/`, `blood lint examples/zzapp/` (0 findings) and `blood test examples/zzapp/` (all pass). Record the commands and results in the WP note; delete `examples/zzapp/` before committing.
- [ ] **Step 4: Gates 1, 2, 3, 6; commit.**

```sh
git add -- pkg/vein/gen/generators pkg/vein/gen/conformance/app_files_tests.blood plans/wp/WP-2A-app.md
git commit -m "feat(vein.gen): the full app generator (WP-2A)"
```
