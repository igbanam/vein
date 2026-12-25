# WP-2A-api: the app generator, `--api` (wave 2b, Task 4)

Branch `w2b/wp-2a-api`. Scope: `vein.gen.app` for `api_only: true` (`api_app_files`, no longer
pending).

## Read

Design 9.18, 9.16, 6.5, 7; contracts 12, 22, 23; COMMON.md (wave 2b); the WP-2A-api brief;
Task 3's generator and its note `plans/wp/WP-2A-app.md` (its rulings bind this task).

## What was built

- `pkg/vein/gen/generators/app/api.blood`: `api_app_deps` (the full app's list less `vein.view`
  and `vein.assets`), `api_files`, `api_main_text`, `api_app_area_files`,
  `api_config_area_files`, and the texts only an API app has: `API_TOML_DEFAULT`,
  `API_SETTINGS`, `API_WEB_CONFIG`, `API_SITE_WEB_TEXT`, `API_HOME_TEXT`,
  `API_TEST_LAYERS_TEXT`, `API_APP_TESTS_TEXT`.
- Task 3's texts gained tokens instead of being copied: `MAIN_TEXT` (`__SETTINGS_API__`,
  `__WEB_API__`, `__SERVE_DOC__`, `__SERVE_SITE__`, `__SITE_DOC__`, `__SITE_PARAM__`,
  `__SITE_NEEDS__`, `__SITE_ARGS__`, `__DESCRIBE_ASSETS__`; the full app's L5 asset block moved
  into `FULL_SERVE_SITE`), `APP_TOML_TEXT` (`__API_DEFAULT__`, via `app_toml_text`),
  `DOCKERFILE_TEXT` (`__COPY_NOTE__`, `__COPY_GEN__`, `__COPY_ASSETS__`, `__COPY_CONFIG__`),
  `AGENTS_TEXT` (`__WHERE_VIEWS__`, `__WHERE_PUBLIC__`; via `deploy_files_of`), and
  `SITE_TEXT` split into the shared `Site`/`Site.Live`/`site_router` part and `SITE_WEB_TEXT`.
  The full app's generated text is unchanged except two lines of the Dockerfile's opening
  comment and "compiles any templates" in `AGENTS.md`.
- `scaffolding.blood`: `api_app_files` checks the name and calls `api_files`.
- Fix round 1: the generated `Site.Web` comments why it names `vein.assets`; the app's tests
  gained "the health route and the home set no cookie" (7 tests); two generator tests pin both.
- Tests: `pkg/vein/gen/generators/app/api_tests.blood` (53 after fix round 1: file list, manifest without
  `vein.view`/`vein.assets`, grants from `grants_for`, `sessions = false`, `json_errors = true`,
  `[default.cors]` with commented origins and no `"*"`, `/openapi.json` behind the development
  flag, the anchors, no placeholder left in either variant, forbidden texts, Dockerfile and
  `AGENTS.md` variants).

## Compile proof (Step 3)

A scratch tool `tools/zzgen` (deleted) wrote `vein.gen.app(AppSpec { name: "zzapi", database,
api_only: true, vein_source: .Workspace })` into `examples/zzapi/` (deleted); `blood pkg lock` at
the workspace root for the app's `log` (the lock was restored afterwards).

- SQLite and PostgreSQL: `blood check examples/zzapi/` ok; `blood lint examples/zzapi/` 0
  findings with the workspace's `blood-lint.json` and with an empty one; `blood test
  examples/zzapi/` 6 passed (`/up` 200; `/` decodes as `About` with name `zzapi`; `/nowhere`
  404; its body decodes as `{status: 404, code: "not_found", message}`; `/openapi.json` 404 with
  the flag off; with it on, the document's `info.title` is `zzapi`).
- Built binary (SQLite, scratch master key and credentials inside the scratch app): `version`,
  `routes`, `routes --openapi`, `db migrate` ("1 migration applied"). `serve` in development:
  `/up` 200 `ok`; `/` 200 `application/json` `{"name":"zzapi"}`; `/nowhere` 404
  `application/json` `{"status":404,"code":"not_found","message":"Not Found"}`;
  `/openapi.json` 200 with the document; a preflight from an unlisted origin 204 with no
  `Access-Control-Allow-*` header; stopped on `SIGTERM`. `serve` with `VEIN_ENV=production`
  (hosts and TLS overridden by variables): `/openapi.json` 404 JSON, `/` 200.
- Probe (outside any workspace, `file://` source at this branch's base commit, `vein.web` the
  only Vein dependency): a package naming `vein.assets.Manifest.Embedded([])` around
  `vein.web.before_routing` locks with the grants `blood pkg add` prints, checks, and lints with
  no finding in the package.

## Rulings

- Ruling: the `--api` variant reuses Task 3's texts through tokens filled per variant
  (`fill_line`/`replace`), and writes its own text only for what 9.18 changes (`Site.Web`, the
  home controller, the test list and tests, the `[default]` additions) — the brief asks not to
  duplicate whole files — cost if wrong: a change to a shared text must keep both fillings in
  mind; the "no placeholder left" tests catch a token one variant forgets.
- Ruling: `/openapi.json` is answered by `Site.Web` itself, before dispatch, when its second
  parameter `openapi` is true; `serve` passes `env == .Development`; it is not a route of
  `Site` — an `@http.get` route would be in the contract and production, and a route cannot see
  the environment; the document is `vein.web.routes_openapi(Site.contract(), NAME, VERSION)`,
  the same text `routes --openapi` prints — cost if wrong: the document does not list itself
  (it should not), and a test-provide list writes `Site.Web(test_config(), false)`.
- Ruling: an API app has no `vein.assets` dependency, but `vein.web.before_routing` needs
  `vein.assets.Manifest`; `Site.Web.handle` provides `vein.assets.Manifest.Embedded([])` around
  that one call — a package may name a package its dependencies reach (probed outside the
  workspace with a `file://` source: lock, check and lint pass; `vein.web→vein.assets [.Fs]` is
  among `grants_for`'s grants), and 9.18 says `vein.assets` is not a dependency; `main` never
  names `vein.assets` (no `embedded()`, no `describe_assets`, no `gen/assets.blood`) — cost if
  wrong: if a later toolchain refuses naming a transitive package, the API manifest adds
  `vein.assets` (the `vein` tool's API test, the absence of `vein.view`, is unaffected).
- Ruling: cross-origin rules are always `.Some(http.CorsConfig { .. })` in an API app, with
  `allow_origins` from the list setting `cors.allow_origins` (read by `list_setting`, as
  `web.hosts`) and `allow_methods`, `allow_headers`, `allow_credentials` as `Settings` scalars
  (`cors.*`); `config/app.toml` has `[default.cors]` with `allow_origins` commented out — an
  empty origin list is upstream's fail-closed default (no cross-origin access until one is
  listed), which satisfies "commented allowed origins, not `*`"; `config` decodes no lists
  (Task 3's ruling) — cost if wrong: one function's fields.
- Ruling: `web.sessions = false` and `web.json_errors = true` are settings (`Settings.sessions`,
  `Settings.json_errors`, defaults false and true) read into `vein.web.Config` — the brief's
  "`app.toml` sets" them; an operator can see and change them — cost if wrong: turning sessions
  on in an API app also needs `Session.Live`, `Flash.Live`, `Csrf.Live` in `Site.Web`.
- Ruling: the API `Site.Web` provides `Cookies.Live` and `Current.Live` per request but not
  `Session.Live`, `Flash.Live` or `Csrf.Live` (9.18: "the request layer still provides
  `Current` and `Cookies`"); it still needs `vein.web.SessionStore` (`Visit.open` and `finish`
  need one; with `sessions` false it stores nothing), so `serve` keeps `SessionStore.Cookie` —
  cost if wrong: a controller that names `Csrf`/`Flash`/`Session` does not compile in an API app
  (Task 6 writes JSON actions without them).
- Ruling: `public/` keeps `robots.txt` only (no error pages: every error is JSON); the app's own
  tests check the not-found answer by decoding it into a `Problem { status, code, message }`, and
  `ready()` only migrates — design 9.18 and the brief — cost if wrong: none.
- Ruling: an API app's `Dockerfile` copies no `gen/`, `assets/` or import map, and its
  `AGENTS.md` says there are no views and where the cross-origin rules and the OpenAPI document
  are — those files do not exist — cost if wrong: wording.
- Ruling: an API app's test dependencies and the order of its grants follow Task 3's
  (`vein.testing`, plus `sql.sqlite` for PostgreSQL; `grants_for(deps ++ test_deps)`) — P85, P87
  — cost if wrong: as Task 3's.

## Hand-offs

- Task 6 (`resource`/`scaffold` with `api_only`): the API `Site.Web` has the same four anchors
  as the full one (`// vein:controllers` in its provide list); controllers there have
  `Cookies`/`Current` but no `Csrf`, `Flash` or `Session`, and no `vein.view`; errors with an
  empty body become JSON problems by `finish`.
- Task 6: the API scaffold's generated tests must exercise the 422 JSON shape (`status`, `code`,
  `message`, and `errors` by field, design 9.18).
- `vein.web`'s owner: an assets-free `before_routing` for API apps (or one that takes no
  `vein.assets.Manifest`) would remove the API `Site.Web`'s reference to `vein.assets`, which it
  names only through the `vein.web → vein.assets` grant (fix round 1 comments it in the
  generated file).
- Task 7/8 (`vein views build`, `vein check`, `vein build`): an API app has no `app/views/` and
  no `vein.assets` dependency; do not write `gen/assets.blood` for it (its `main` does not call
  `embedded()`), and `vein build` has no assets to digest.
- Task 9 (acceptance): `vein new --api` serves `/openapi.json` only in development; a smoke step
  can check `/` answers `{"name": "<app>"}`.
