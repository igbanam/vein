# WP-2A-model: the model and migration generators (wave 2b, Task 5)

Branch `w2b/wp-2a-model`. Scope: `vein.gen.model` and `vein.gen.migration`.

## Read

Design 9.4–9.7, 9.16; contracts 10, 11, 22, 23; COMMON.md (wave 2b); the WP-2A-model brief
(P96); `examples/blog/app/models/post.blood` and `db/migrations.blood`; `plans/wp/WP-2A-app.md`.

## What was built

- `pkg/vein/gen/generators/kinds.blood`: the kind table (`KindRow { blood_type, draft_type,
  column }`), `kind_row(field)` (`BadField` for `decimal`, `date` and anything else),
  `field_text(field)` and `column_name(field)` (`<name>_id` for a reference).
- `pkg/vein/gen/generators/model.blood`: `ModelSpec`, `model_spec(app, name, fields, version)`
  (every refusal), `check_version`, `model_plan(spec)`, `model_file(spec)` and the model text.
- `pkg/vein/gen/generators/migration.blood`: `create_migration_file(spec)`,
  `migrations_edit(version)`, `blank_migration_plan(app, name, version)`.
- `scaffolding.blood`: `model` = `model_plan(model_spec(...)?)`; `migration` =
  `blank_migration_plan(...)?`.
- Tests: `generators/kinds_tests.blood`, `model_tests.blood` (golden model and migration for
  `Post title:str body:str? author:references` at `20261225120000`, the exact edit, refusals),
  `migration_tests.blood` (golden blank migration), `conformance/model_tests.blood` (a table of
  per-kind lines in the model and migration files; the P96 refusals).

## For Task 6 (`resource`, `scaffold`)

Call `model_spec(app, name, fields, version)?` once (it does every check, W1-21 included), then
`model_plan(spec)` for the model file, its create-table migration, the `// vein:migrations` edit
and the notes, and `plan_merge` your controller, routes and views into it. The pieces alone:
`model_file(spec)`, `create_migration_file(spec)`, `migrations_edit(spec.version)`. `spec.names`
is `names_of`'s `Names`. Each model has `T.create(move draft)`, `T.patch(row, move changes)`,
`T.destroy(row)` and `T.newest_first() -> vein.record.Relation<T>` (order by `created_at desc, id
desc` through `sql.desc(T.c().created_at)` and `sql.desc(T.pk())`; no `sql.frag`); `all` and
`require` are derived (P76). The draft is `TDraft` (`vein.web.Params`, `Named`/`Fields` as the
model, so `Form.new(page, draft, errors)` works); a `time` field's draft field is an `i64` of
nanoseconds (`vein.web.Params` decodes no `Time`), so a controller builds `vein.record.Time { ns }`
when it needs one. The patch is `TPatch` (`std.FieldPatch<T>` fields, default `.Unchanged`).

## Compile proof (Step 3)

A scratch tool `tools/zzgen` (deleted) wrote `vein.gen.app(AppSpec { name: "zzapp", database:
.Sqlite, api_only: false, vein_source: .Workspace })` into `examples/zzapp/`, then the plans of
`model` for `Author name:str`, `Post title:str body:str? author:references`, `Owner name:str`,
`Gadget` (sixteen fields: every kind, nullable and not, a nullable reference, two `time`s),
`Counter views:i64` (every field copies), one model per kind (`KStr`, `KI32`, `KF64`, `KTime`,
`KBlob`, `KJson`, `KBool`, `KCount`), and `migration AddNoteToPosts`. It applied every edit with
`apply_edit` twice (the file had each line once), wrote an empty `gen/assets.blood` (L5) and the
views compiled with `vein.template.compile`. `blood pkg lock` at the root (the app's `log`
dependency); `package.lock` restored afterwards.

- `blood check examples/zzapp/`: ok.
- `blood lint examples/zzapp/`: 0 findings, with the workspace's `blood-lint.json` and with an
  empty `allow` list.
- `blood test examples/zzapp/`: 9 passed, which are the app's 3 and 6 scratch ones. These apply
  `migrations()` on `sql.sqlite.Memory` (15 applied), create posts and read them back newest
  first, refuse a blank title on create and on patch, patch and destroy a post, store a gadget of
  every kind and read back an equal row, store an all-copy counter, and check that a `time`
  column is `BIGINT`.
- Findings along the way, each fixed with a test written first: an all-copy model drew
  `unmarked_copy` (now `Copy` is derived); a reference to a table that does not exist migrates
  but every insert fails `Database(Syntax)` (now a note per reference); an empty migration is
  refused by `migrate` (`Usage`) (the ruling below).
- With the scratch tests present, lint reports `unwired_export` on each companion a test calls
  (`create`, `patch`, `destroy`, `newest_first`), since no production code calls them yet; with
  the app as generated it reports 0. Task 6's controllers call them.
- `examples/zzapp/` and `tools/zzgen/` deleted before committing.

## Rulings

- Ruling: the reserved-word refusal is pinned with `match`, not `class` as the plan wrote. `class` is not a word Blood 0.0.22 reserves (WP-1A's measured table in `reserved.blood`), so `Class`/`class` is a legal model name. Cost if wrong: one test name, if a later pin reserves `class`.
- Ruling: a `time` field is `vein.record.Time` (with `@sql.Table(sql_type: "BIGINT")`) in the model and patch, but an `i64` of nanoseconds in the draft, because `vein.web.Params` has no impl for `Time` and a draft with one would not compile. `vein.record.Draft` writes the `i64` into the BIGINT column, so it reads back equal. Cost if wrong: a later `Params` impl for `Time` (WP-22's owner) lets the draft use `Time`, which changes generated drafts.
- Ruling: `presence: true` goes on every field that is not nullable and holds text (`str` and `json`). A field that holds no text has no blank state. Cost if wrong: one predicate.
- Ruling: the patch derives `vein.model.Validate` when no field has a rule, and has a hand-written `impl vein.model.Validate` repeating the draft's presence rules for `.Set` values when one does (the WP-18/WP-20b hand-off: the deriver does not look through `std.FieldPatch`). Cost if wrong: the impl text.
- Ruling: the model, draft and patch derive `Copy` when no field is `str`, `json` or `bytes`, because lint flags such a struct (`unmarked_copy`), measured on 0.0.22. Cost if wrong: a model gaining a text field via a later migration means the user must drop `Copy` by hand.
- Ruling: `T.create` calls `vein.model.Normalize.normalize(mut draft)` before `vein.record.create`. Each model file declares `impl vein.model.Normalize for TDraft {}` (the trait's default is a no-op, spike S7), so `normalize` resolves and the user overrides it in place. Cost if wrong: one empty impl per model.
- Ruling: the model file also writes `T.patch`, `T.destroy` and `T.newest_first`, the generator-written companions contracts 11 lists, so Task 6's controllers call them. `newest_first` orders by `created_at desc, id desc` through the relation API (WP-03b hand-off). Cost if wrong: unused companions in a model-only app (lint is 0 until a test calls them; see the compile proof).
- Ruling: `model_spec` checks the app name (`app_name`), the version (above 1: version 1 is the job queue's migration, Task 3), the name (`names_of`; plural equal to singular is `BadName`, W1-21), then the fields. No fields is `BadField { text: "" }`. Each field must read back the same through `Field.parse` (so a hand-built `Field` cannot bypass its rules, including `id` and reserved words). It needs a kind in the table (P96), a reference name whose plural singularises back to it (`Table.references` names the column from the singular; `data` gives `datum_id`), and a column no earlier field uses (`author:references` with `author_id:i64` is refused). Each refusal is `BadField { text: field_text(field) }`, and nothing is planned. Cost if wrong: a refused reference name such as `data` needs a rename.
- Ruling: a version of 1 or less is `BadName { name: "<version>" }`, since `vein.gen.Error` has no variant for numbers (contracts 22 fixes it). Cost if wrong: the tool's message names the version as a name.
- Ruling: the blank migration is `Migration.new(version, "<snake>")` with no operations, as the brief says. `vein.record.migrate` refuses it (`Database(.Usage)`, upstream) until it is filled in, so the app's `db migrate` and tests fail until then, and the plan's note says so. A no-op placeholder would apply and be checksummed, and filling it in later would fail `MigrationMismatch`, which is worse. Cost if wrong: an app with a blank migration does not pass its tests at the moment of generation (the Global Constraint); the alternative is a placeholder `execute`. (Superseded by R18, 2027-01-02: `vein.record.migrate` now skips a migration with no operations, so it is neither applied nor checksummed and stays pending. The app's tests pass right after generating, and filling it in later applies it with no `MigrationMismatch`; `plans/wp/ledger.md`, "Empty migrations (ruling R18)".)
- Ruling: a plan for a model with references carries a note per reference naming the table it needs. A pure generator cannot see the app's tables, and an insert with a reference to a missing table fails `Database(Syntax { at: 0 })` on SQLite (probed). Cost if wrong: notes only.
- Ruling: the migration names each column through `t.column(name, .<Column>, ColumnOptions { null })`, and references through `t.references("<plural>", ReferenceOptions { null })`, so one form covers every kind. Cost if wrong: style only.

## Hand-offs

- Task 6: see "For Task 6". `unwired_export` appears once a test calls a companion no
  controller reaches.
- Task 7 (`vein generate migration`): the blank migration's note says it must be filled in
  before `db migrate`; `describe_record` in the generated `main` shows `Usage` without saying
  why.
- Task 7: `vein generate model` passes `Field.parse` results through; `model` re-checks them.
- Upstream: `decimal` and `date` remain refused (P96; `plans/upstream.md`, "`sql` encodes no
  decimal or date type", already recorded).
