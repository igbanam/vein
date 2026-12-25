# WP-2A-scaffold: the controller, resource and scaffold generators (wave 2b, Task 6)

Branch `w2b/wp-2a-scaffold`. Scope: `vein.gen.controller`, `resource`, `scaffold` (with P91
`api_only`), and (lead hand-off, P88) the full app's view freshness tests.

## Read

Design 7, 8, 9.4, 9.6, 9.16, 9.18; contracts 1, 12 (with `vein.web.record`), 13, 21, 22, 23, 27;
COMMON.md (wave 2b); the WP-2A-scaffold brief; `examples/blog/` and `plans/wp/WP-03b.md`;
`plans/wp/WP-2A-app.md`, `WP-2A-model.md`, `WP-2A-api.md`, `WP-2A-build.md`.

## What was built

- `pkg/vein/gen/generators/controller.blood`: `controller_plan`, `site_edits` (the four
  `app/site.blood` edits every controller makes), the plain controller and action template,
  `app_type_names`, `derived_operation_names`, `INTERPOLATION_OPEN`.
- `scaffold.blood`: `scaffold_spec` (`model_spec` plus the name refusals below), `scaffold_plan`,
  the HTML controller, and the field helpers shared with the JSON controller (`label_field`,
  `draft_of_row`, `draft_of_input`, `patch_of`, `blank_draft`, `sample_value`, ...).
- `resource.blood`: `resource_plan`, `json_controller_plan` (the JSON controller and
  `app/controllers/problems.blood`).
- `templates.blood`: `scaffold_templates` (`index`, `show`, `new`, `edit`, `form`).
- `controller_tests_file.blood`: the generated tests, HTML (`html_tests_file`) and JSON
  (`json_tests_file`).
- `app/views_fresh_file.blood`: `app/views_fresh_tests.blood` of a full app; one line in Task 3's
  `app_area_files` (`app/site.blood`) and one path in Task 3's file-list test.
- `scaffolding.blood`: `controller`, `resource`, `scaffold` are no longer pending.
- Tests: `generators/scaffold_tests.blood` (golden plan of `scaffold("blog", "Post",
  [title:str, body:str], v)`: file list, controller, its actions, five templates, generated tests,
  five edits; the hole check; refusals; per-kind lines), `resource_tests.blood` (golden JSON
  controller, 422 answer and JSON tests), `controller_tests.blood`, `app/views_fresh_tests.blood`,
  and `apps/vein/scaffold_views_tests.blood` (the `vein.html.audit` and `vein.template.compile`
  tests; see the ruling).

## Compile proof (Step 3)

A scratch tool `tools/zzgen` (deleted) wrote `vein.gen.app(AppSpec { name, database: .Sqlite,
api_only, vein_source: .Workspace })` and applied plans (every edit applied twice; the second
application left each file unchanged). Templates were compiled by the real tool: `blood build
veincli.main -o <scratch>/vein`, then `vein views build` in the scratch app (writes `gen/views/*`,
`digests.blood`, `gen/assets.blood`). `blood pkg lock` at the root for the app's `log`;
`package.lock` restored afterwards; `examples/zz*` and `tools/zzgen` deleted.

- `zzapp` (full): `scaffold Post title:str body:str`, `scaffold Gadget` with twelve fields (every
  kind, four nullable), `resource Widget name:str rank:i32?`, `controller Pages index about`.
  `vein views build`: 14 templates. `blood check`: ok. `blood test`: 21 passed (app 3, freshness 2,
  posts 8, gadgets 8). `blood lint`: one finding, `unwired_export` on `zzapp.views.template_digests`
  (Task 8's `pub fn`, reached only by the freshness test); with that function `priv` (a scratch
  edit of `gen/views/digests.blood`) 0 findings, with the workspace's `blood-lint.json` and with
  an empty `allow` list. See the hand-off.
- `zzapi` (`--api`, after merging Task 4): `scaffold Post ... true`, `scaffold Gadget ... true`,
  `resource Widget ... true`. `vein views build`: no app/views, nothing written. check ok, lint 0
  (both configs), test 21 passed (app 7, posts 7, gadgets 7), including "an invalid post answers
  422 with its errors by field" (`status`, `code`, `message`, `errors.title == ["errors.blank"]`).
- Extra, full and API: `scaffold Counter views:i64` (no label field, all-copy model), `model
  Author name:str`, `scaffold Book title:str author:references`. Full: check ok, test 19 passed,
  lint as above (Task 8 only). API: check ok, lint 0, test 20 passed. Two defects found here and
  fixed with tests written first: the reference scaffold's tests failed on foreign keys (ruling
  below), and an all-copy model's `<T>Json`/`<T>Input` drew `unmarked_copy`.
- Freshness: editing `app/views/posts/show.html.vein` without `vein views build` failed "every
  template matches its compiled view"; adding a template failed "no template is missing from the
  compiled views"; both from the workspace root (`blood test examples/zzapp/`) and from the app's
  folder.
- Generated tests bite: removing `Flash.set` from the generated `create` failed "creating a post
  through the form redirects to it and flashes once".

## Mutation (Step 4)

`show_template` emitting `<h1 title=<%= post.id %>>` (a hole in an unquoted attribute): failed
"the hole audit reports no issue over any scaffold or controller template's chunks" and "every
scaffold and controller template compiles" (`apps/vein`), "no scaffold template has a hole in a
tag outside a quoted value or in a url attribute" and "the show template is the golden text"
(`vein.gen`). Restored; all pass.

## Rulings

- Ruling: `resource` writes the JSON controller in a full app and an API app alike (`api_only` changes nothing) — contracts 22 says "model + routes, no views", and without views an action can only answer JSON; it names no view, flash or CSRF, so it compiles in both — cost if wrong: in a full app a non-GET JSON request needs the CSRF token (`X-CSRF-Token` header, as a same-origin script sends from the meta tag) because sessions are on; a full-app resource meant for other clients needs `csrf_exempt_prefixes`.
- Ruling: a JSON controller answers `Invalid` with its own 422 (`invalid_json` in `app/controllers/problems.blood`: `{"status":422,"code":"invalid","message":"The record is invalid.","errors":{"<field>":["<kind key>"]}}`), not through `vein.web.record.reply` — `reply` writes `errors` only when `Current.format()` is `Json` (an `Accept: application/json` header or a `.json` path), and a client that sends neither gets `finish`'s `json_errors` problem without `errors`, which breaks design 9.18; every JSON controller writes the same file, so two resources merge (`plan_merge`) and the tool finds it identical — cost if wrong: a later Vein that changes this text makes the next `generate` report `Conflict` on `problems.blood`; if `reply` learns `json_errors`, the file can go.
- Ruling: JSON bodies are `<T>Json` (out) and `<T>Input` (in), `@derive(std.Json)` (and `Copy` when every field copies), with the draft's field types (a time as `i64` nanoseconds) — the model derives no `std.Json` and `vein.record.Time` has no `std.Json` impl — cost if wrong: one struct each per controller.
- Ruling: the JSON `update` is `PUT /{id}` replacing every field from a whole `<T>Input` — a partial `PATCH` would need `std.Json` to decode a missing field as "unchanged", which this task did not rely on — cost if wrong: a client must send every field.
- Ruling: `resource` and `scaffold` refuse (`BadName { name }`, after `model_spec`'s checks) a model whose type or controller name the app declares (`Site`, `Home`, `Jobs`, `Settings`, `About`, `Problem`) or whose singular or plural is a name the generated code gives a value or a package (`page`, `draft`, `errors`, `id`, `b`, `views`, `reply`, ...; `generated_value_names`) — the views name the request context `page`, the view functions bind `b`, and the tests name their replies — cost if wrong: such a model (`Page`, `Reply`) can be generated with `model` but not scaffolded.
- Ruling: `controller` uses the name as given (W1-21): service `<Name>`, file and view folder `<snake>`, mounted at `/<snake>` through the root operation `<snake>`; `index` is `GET /`, any other action `GET /<action>`. It refuses the app's type names and `up` (the health route's operation); `admin/posts` is refused by `names_of`, so no view folder can clash with a view function (the WP-1A hand-off). Actions: none at all is `BadName { name: "" }`; one that is not `[a-z][a-z0-9_]*` (63 bytes), a reserved word, `handle`, `contract`, `of` (names `@derive(http.Api)` gives the service) or a repeat is `BadName { name: <action> }` — cost if wrong: a singular controller name next to a model of the same name (`controller Post`, `model Post`) declares `Post` twice; the user picks the plural, as Rails does.
- Ruling: scaffold templates show every field in a `<dl>` (`<dd class="<column>">`); a time as its nanoseconds, bytes as a byte count; the form uses `text_field` (text, numbers, times, references), `text_area` (`json`), `check_box` (`bool`) and no control for `bytes` (the draft then decodes `[]`, and an HTML `update` leaves bytes unchanged); a new record's `json` starts as `"{}"` — `vein.view` 0.1 has no date or file helpers for these kinds — cost if wrong: per-kind lines in `templates.blood`.
- Ruling: the label of a record (index link text, the escaping and blank-field tests) is its first non-nullable `str` field; a model with none links `"<Human> <id>"` and its generated tests leave out the label tests — cost if wrong: fewer generated tests for such a model.
- Ruling: the HTML `update` reads the parameters before looking the record up, as `create` does — a missing id with malformed parameters answers 400, not 404 — cost if wrong: two lines swap.
- Ruling: the tests of a scaffold whose model has a reference run `sql.exec_script("PRAGMA foreign_keys = OFF")?` after `ready()?`, with a comment naming the referenced tables — they store rows whose referenced rows do not exist and the generator cannot build those (probed: every test that stores a book with `author_id: 1` failed `Database`); this is what Rails fixtures do; every app's tests run on SQLite — cost if wrong: the tests do not catch a broken reference; a user who wants that creates the referenced row and removes the line.
- Ruling: the generated tests reuse `ready`, `test_config` and `NOT_FOUND_MARKER` (or `Problem` in an API app) from `app/app_tests.blood`; the token test checks 422 and that nothing was written, not a copy of `public/422.html` — WP-03b hand-off (no duplicated error-page constants) — cost if wrong: none.
- Ruling: the `vein.html.audit` and `vein.template.compile` tests of the scaffold's templates live in `apps/vein/scaffold_views_tests.blood`, outside this task's file list — `vein.gen` may depend only on `vein.inflect` (contracts 1, test dependencies `verify` only), and `veincli` is the one package that sees `vein.gen`, `vein.template` and `vein.html`; `vein.gen` keeps its own pure hole check (`sc_unsafe_holes`) beside the goldens — cost if wrong: one test file to move.
- Ruling W2B-4 (lead, binding): `gen/views/digests.blood` declares `priv fn template_digests()`; the freshness tests read it from `<app>.views` — a `pub` one drew `unwired_export` in every full app — cost if wrong: nothing outside `<app>.views` can read the table.
- Ruling W2B-5 (lead, binding): `vein generate controller` in an API app is refused before any generator runs (exit 1, pointing to `generate resource`) — `controller` writes views — cost if wrong: an API app gets no plain controller generator until a JSON variant exists.
- Ruling (P88 hand-off): the freshness tests are `app/views_fresh_tests.blood` in `namespace <app>.views` (beside `template_digests`), written by Task 3's `app_area_files` for full apps only; they find the views at `.` or `examples/<app>` (the working directory is the app under `vein test`, the workspace root under `blood test examples/<app>/`; Task 3's ruling on the working directory); the digest is `std.enc.hex_32(std.crypto.sha256(bytes))`, `vein.template.digest`'s formula, since an app does not depend on `vein.template`; they provide `std.sys.SystemFs`; template paths are relative to `app/views`, as Task 8 writes them — cost if wrong: an app outside both places fails "root != \"\"" when its tests run from elsewhere; a change to `vein.template.digest` must change this text too.

## Fix round 1

- `controller` also refuses (`BadName { name }`) a name whose singular or plural is in
  `generated_value_names` (`Views`, `View`, `Http`, `Vein`, `Std`, `Sql`, ...), which would shadow
  the `views` namespace or a package in the generated code.
- The generated HTML create, update and token tests send a valid value for every non-nullable
  field with a form control (`form_sample`: text, `{}` for `json`, `1` for whole numbers and
  references, `1.5`, `0` for a time, `1` for a checked box; `bytes` has no control); nullable
  fields stay as the form has them. The update test now sends the same set with the label
  `After` (golden updated).
- Lead ruling W2B-4 (applied): `apps/vein/views_cmd.blood`'s `digests_source` writes `priv fn
  template_digests()` (its one caller is `app/views_fresh_tests.blood`, in `<app>.views`); its test
  updated, a test pins that it is not `pub`.
- Lead ruling W2B-5 (applied): `vein generate controller` in an app whose `package.blood` has no
  `vein.view` fails before any generator runs, exit 1, "generate controller writes views; an --api
  app has none: use generate resource", nothing written (three tests in
  `apps/vein/generate_cmd_tests.blood`).
- Audit tests: an unquoted `href` hole is flagged; a quoted `href` hole is not (the audit sees only
  literal text; the URL scheme rule runs in the builder), so a test pins that no scaffold or
  controller template has a hole in `href`/`src`/`action`/`formaction`; the audit reports nothing
  over the templates of an every-kind model.
- Proof with the real tool only (`vein new <app> [--api] --vein-path <worktree>` in `examples/`,
  `Workspace` source; `vein generate scaffold Post title:str body:str`, `scaffold Author name:str`,
  `scaffold Gadget name:str note:str? count:i64 small:i32 ok:bool ratio:f64 at:time meta:json
  blob:bytes author:references`, `resource Widget name:str rank:i32?`, `controller Pages index
  about`; `vein views build`; `blood pkg lock` at the root). Full: 19 templates; check ok; lint 0
  (workspace and empty allow lists); test 29 passed. API: `controller` exit 1 and no file;
  `problems.blood` reported `same` by the second and third JSON controllers; check ok; lint 0
  (both); test 28 passed. `vein test` from `examples/zzapp` passed every app test; it runs the
  whole workspace there, where four `vein_upstream` tests fail on the working directory (not
  this task's; a note for Task 8/10). Scratch apps deleted, `package.lock` restored.

## Hand-offs

- Task 10 (`examples/blog`): the regenerated app gets `app/views_fresh_tests.blood` reading from
  `examples/blog`; `gen/views/digests.blood` must be committed with `gen/` (P88).
- `vein.web.record`'s owner: `reply` writes `errors` by field only for a `Json` format; if it also
  honoured `Config.json_errors`, the JSON controllers' `problems.blood` could go.
