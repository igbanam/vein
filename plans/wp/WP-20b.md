# WP-20b: `vein.record` models, writes and associations

Wave 2a, Task 3. Branch `w2/wp-20b-models` from `wave-2a` at 16bc412. Builds on WP-20a (relations
and reads) and WP-21 (schema).

## Read

`AGENTS.md`, `plans/wp/briefs/COMMON.md`, `plans/wp/briefs/WP-20b-brief.md`, the task-3 brief of
the wave plan, the WP-20b STATUS row (hand-off from WP-20a: `Time` fields need
`@sql.Table(sql_type: "BIGINT")`), `plans/wp/WP-20a.md`, contracts 11 and 10, design 9.7, the wave 1
derivers in `pkg/vein/model/` and `sql.derive_table` at 0.0.22.

## Scope

- `model.blood`: `derive_model`, `derive_draft`.
- `writes.blood`: `create`, `patch`, `destroy`, `require`, `touch`, `increment`.
- `associations.blood`: `belongs_to`, `has_many`, `has_one`, `preload`.
- `contract_tests.blood`: the hand-written `Model`, `Draft`, `Named` and `Validate` impls became
  derives (`Post` is `@vein.record.Model(timestamps: false, lock: true)`).
- Tests: `model_tests.blood`, `writes_tests.blood`, `associations_tests.blood`.
- Untouched: `schema/` (WP-21, merged), `extras/` (WP-37).

## Probe (P76)

Done in place rather than in a scratch package: `derive_model` returned
`std.meta.DerivePlan.Items` with the `Model` impl plus two `std.meta.Item.Fn`s named
`<Type>.all` (no parameters, return `vein.record.Relation<T>` built as
`TyNode.Named { def: Relation, args: [T] }`, body `vein.record.all::<T>()`) and `<Type>.require`
(parameter `id: i64`, `needs: [sql.Db]`, body `vein.record.require::<T>(id)?`, `fails` inferred).
A scratch test (`ProbeRow.all()`, `ProbeRow.require(1)`) passed and `blood check` passed.
**Result: accepted.** Both stay in `outputs`; contracts 11 needs no amendment. As with
`sql.Table`'s `T.c()`, the derived `T.all`/`T.require` of a `priv` struct are callable only from
the file that declares it.

## Decisions taken

- `create` builds `INSERT INTO "t" (...) VALUES (?, ...) RETURNING <T.cols()>` with
  `sql.begin`/`push_ident`/`push_val` (no draft columns: `DEFAULT VALUES`). One statement; pinned
  on both dialects in `writes_tests.blood` ("create sends one insert with every value bound").
- `patch` applies the `sql.Patch` to a `sql.Update` (identifier validation and duplicate-column
  checks are `sql`'s), adds `updated_at`, the lock and `WHERE`, and runs `returning_opt` (default
  `RETURNING <T.columns()>`). Emptiness is `Update.set_count() == 0` before anything is added.
- `destroy`, `touch` and `increment` are one statement each and read the affected-row count.
- `require` is `all<T>().filter("t"."pk" = ?).first()`, reusing WP-20a's terminal.
- `has_many` is `all<C>().filter(sql.eq(fk, id))`; `has_one` its `first` (lowest id, P75).
- `preload` uses `sql.load_many_chunked_with_key` with `max_binds` 1,000 (the plan's "at most
  1,000 ids per statement"; `load_many_with_key` has no bind cap parameter).
- Rows are keyed by the primary key column `sql.Table.pk_column<T>()`, with the value
  `Model.id(row)` (the `id` field the deriver requires).

## Rulings

Ruling: the P76 outputs `fn {T}.all` and `fn {T}.require` stay deriver outputs — the probe passed on 0.0.22 (above) — cost if wrong: none; the generator would write two one-line functions.

Ruling: `@derive(vein.record.Model)` does not refuse a `Time` field that lacks `@sql.Table(sql_type: "BIGINT")` — a deriver sees only its own trait's field attributes on 0.0.22 (`std.meta.Field.attrs` are "the arguments of its attribute for the trait being derived"), and migrations (`Table.timestamps()`) already create `BIGINT` columns, so reads and writes work either way; only `T.create_table_sql` and `check_schema` disagree without it, and `check_schema` reports that — cost if wrong: an app model without the attribute shows a `check_schema` mismatch until the generator (WP-2A) writes it.

Ruling: P74's "declared unique indexes" are found by listing the table's unique indexes from the database on the violation path (SQLite `sqlite_master` rows whose `sql` starts `CREATE UNIQUE INDEX`; PostgreSQL `pg_indexes`) and asking `Model.unique_field` of each — the `Model` seam has `unique_field(index)` but no list of its entries, and `sql.sqlite` refuses `pragma_index_list` (`Usage`) — cost if wrong: one extra query on a failed write; SQLite indexes from inline `UNIQUE` constraints (unnamed autoindexes) are never "declared".

Ruling: when the index listing or a per-field lookup fails (for example inside a PostgreSQL transaction the violation aborted), the answer is `Database(.UniqueViolation)` rather than the lookup's error — the caller's real problem is the violation — cost if wrong: a lookup failure is reported as the violation.

Ruling: with several declared indexes, `create` looks up each declared field in the draft's column order, so the `Taken` issues follow the draft's field order — deterministic and matches form order — cost if wrong: issue order only.

Ruling: `patch` writes `lock_version = ?` bound to the row's version plus one, under `WHERE id = ? AND lock_version = ?` (the row's version), instead of the text `lock_version = lock_version + 1` — `sql.Update` has no expression `SET`, and with the version guard in `WHERE` the two are the same compare-and-set; a row at version `std.i64.MAX` is `Database(.Constraint)` (checked add, no trap) — cost if wrong: one rendering change.

Ruling: `patch` refuses a patch that writes `id`, `created_at`, `updated_at` or `lock_version` with `Database(.Usage)`, the same four `create` refuses in a draft — otherwise a patch could move a primary key or forge a version; checked by applying the patch to a probe `sql.Update` that already sets those four, so `sql`'s duplicate-column check refuses — cost if wrong: an app that wants to rewrite one of those columns uses `update_all`.

Ruling: `increment` refuses a column of another table, the primary key and the managed columns with `Database(.Usage)` — "changes neither `updated_at` nor `lock_version`" must hold whatever column is passed — cost if wrong: none known.

Ruling: `preload` reads each child's foreign key through a private `Keyed<C>` row (`impl sql.Row`: `C`'s columns, plus the decoded values in that order) — `C: sql.Table + sql.Row` gives no way to read a field, and `load_many_*_with_key` needs `key_of: |C| -> i64`. A foreign key that is not a column of `C`, or of another table, is `Database(.Usage)`. `key_of` cannot fail (0.0.22 refuses a failing callback into the inlined loader: "a block that uses failures ... is passed to a function whose body cannot be expanded here"), so a non-integer key files the child under `std.i64.MIN`, dropped unless that id was asked for — cost if wrong: one column-value copy per preloaded child.

Ruling: `preload` answers no entry for a parent with no children (what `load_many_*` gives) — cost if wrong: callers use `get_view(id) ?? []`-style reads.

## Seam change for the lead

None. (P76 probe accepted.)

## Deriver refusals

Proved with scratch files (deleted), texts as `blood test` printed them:

- no `id`: `id: vein.record.Model needs an \`id: i64\` field`
- `id: str`: the same text.
- `timestamps: true` (also the default) without `created_at`: `created_at: vein.record.Model with \`timestamps: true\` needs \`created_at: vein.record.Time\` and \`updated_at: vein.record.Time\`; add them or set \`timestamps: false\``
- `updated_at: i64`: the same text with `updated_at:` first.
- `lock: true` without `lock_version`, or with `lock_version: u32`: `lock_version: vein.record.Model with \`lock: true\` needs a \`lock_version: i64\` field`
- `unique: "index_on_title"`, `"idx:title:x"`, `"idx:title,"`: `vein.record.Model \`unique\` entry \`<entry>\` is not \`index:field\``
- `unique: "idx:slug"` on a type without `slug`: `slug: vein.record.Model \`unique\` entry \`idx:slug\` names \`slug\`, which the type does not have`
- `@derive(vein.record.Draft)` on an enum: `vein.record.Draft needs a struct`
- `vein.model.Validate(presence: true)` on a `std.FieldPatch<str>` field (WP-18's deriver):
  `title: vein.model.Validate cannot check this field's type; it checks \`str\`, integer types and \`Option\` of those`

## Mutation checks (gate 7)

Each guard removed alone; the named test failed; restored.

| # | Guard removed | Test that failed |
|---|---|---|
| M1 | `AND lock_version = ?` in `patch` | "a second patch from the same version is stale and writes nothing" (also "patch sends one update guarded by the row's version") |
| M2 | `validated(draft)` in `create` | "an invalid draft writes nothing" |
| M3 | the `UniqueViolation` mapping in `create` | "a taken slug is an invalid slug, not a database error" (and both several-index tests) |
| M4 | the lock clause in `destroy` | "destroy honours the version" (and "destroy sends one delete guarded by the row's version") |
| M5 | the managed-column refusal in `create` | "a draft that lists a managed column is a usage error and writes nothing" |
| M6 | `refuse_managed_patch` in `patch` | "a patch that writes a managed column is a usage error and writes nothing" — survived at first (on a locked model `sql.Update` refuses a second `lock_version` anyway); an `id` patch case was added, then it failed |
| M7 | `validated(changes)` in `patch` | "an invalid patch writes nothing" |
| M8 | the column guard in `increment` | "increment refuses a column of another table or a managed column" |
| M9 | the table check in `preload` | "preload refuses a key of another table or one the child lacks" |

## Hand-offs

- WP-18 (`vein.model`): `@derive(vein.model.Validate)` refuses an attributed `std.FieldPatch<T>`
  field, so a `sql.Patch` struct cannot derive its rules; the test `ArticlePatch` writes its
  `Validate` by hand. Looking through `FieldPatch` (check `.Set(v)`, skip `.Unchanged`) would let
  generated patch structs derive it.
- WP-2A (generators): write `@sql.Table(sql_type: "BIGINT")` on every `Time` field; the generated
  `T.create` calls `normalize` before `vein.record.create`; `T.all` and `T.require` are derived,
  so the generator does not write them.
- WP-2C (Task 15): `Error` values the lifecycle answers: `Invalid(errors)` (validation and P74
  `Taken`), `Stale` (lock), `NotFound`, `Database(.Usage)` (managed columns, foreign columns,
  `touch` without timestamps), `Database(.ForeignKeyViolation)` (destroy refused),
  `Database(.UniqueViolation)` (undeclared index), `Database(.Constraint)` (version overflow).
- Lead (`tools/vein-check`): gate 3 reports `KeyedCrypto` for `std.crypto.SipKey.random` in
  `preload`. The plan's Decisions require a fresh `SipKey` from `std.sys.Random` and design 9.7
  requires a random key; `SipKey.from_bytes` is flagged the same way and `vein.crypto` offers no
  SipHash key. A hash-flooding seed protects a map, never data; adding `SipKey.random` to the
  allowed list (or a `vein.crypto` helper) clears it. Left for the lead's ruling.

## Fix round 1

Lead rulings (binding):

- **W2-18:** `tools/vein-check` allows exactly `std.crypto.SipKey.random` outside
  `pkg/vein/crypto/`: it seeds a HashDoS-safe map and protects no data. `SipKey.from_bytes` and
  every other keyed symbol stay flagged.
- **W2-19:** a unique violation is attributed only when a lookup confirms it, for one declared
  field or several; none confirmed is `Database(.UniqueViolation)`. `patch` uses the columns and
  values the patch sets. Best-effort: the lookups run after the failed statement.
- **W2-20:** `increment` never stores an out-of-range value: `AND "col" <= ?` (`>= ?` for a
  negative `by`) bound to the extreme, then one existence probe decides `Constraint` or
  `NotFound`; `by == i64.MIN` is `Constraint` without a statement. Both dialects behave alike.

Changes:

1. `tools/vein-check/rules.blood`: the `SipKey.random` exception, with a doc line and two tests.
2. `writes.blood` `taken`: always confirms with `value_exists`; `patch` reads its set columns and
   values from `Update.build(.Sqlite)` of the patch alone (`patched_taken`) and excludes its own row.
3. `writes.blood` `increment`/`render_increment`: bound guard, `render_row_exists` probe, docs.
4. Test: `patch` at `lock_version == i64.MAX` is `Database(.Constraint)`.
5. `associations.blood` `preload`: reserves at most `min(parent_ids.len(), 1000)` entries.
6. `taken`: `values[at]` and `at + 1` replaced by checked `get_view` over `0..len`.
7. Doc: an empty patch on a locked model answers `require(id)` with no version check (test added).
8. Re-recorded the `increment` conformance rows (SQL text, parameters, probe) on both dialects.

## Final review fixes

- W2-36: `Table.lock_version` is `BIGINT` on PostgreSQL (SQLite stays `INTEGER`); the PostgreSQL conformance row for the posts migration re-recorded; `Column.Integer` unchanged.
- WP-3A items for the lead: PG int4 results into i64 (`SELECT 1`, `0 AS primary_key`); `now()` vs `clock_timestamp()` where a model stamps time in SQL; grouped count.
