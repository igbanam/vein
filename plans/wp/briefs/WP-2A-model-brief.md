# WP-2A-model brief: Task 5: the model and migration generators (WP-2A)

Branch `w2b/wp-2a-model`, worktree `../vein.worktrees/wp-2a-model`, cut from `wave-2b` (trunk `wave-2b`, prefix `w2b`). Merged into `wave-2b` with `--no-ff` by the lead. Starts after Task 3 (WP-2A-app) has merged: the migration edit targets Task 3's `db/migrations.blood`. Slot 1: Task 3 → Task 5 → Task 6.

The task text below is Task 5 of the plan `docs/superpowers/plans/2026-12-25-vein-wave-2b.md` (untracked; this brief carries what you need). Mechanics are in `plans/wp/briefs/COMMON.md` (the wave 2b conventions at the end).

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2b conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: sections 9.6 (`vein.model`), 9.7 (`vein.record`), 9.16.
3. `docs/design/2026-12-24-vein-contracts.md`: sections 10, 11 (`Model`, `Draft`, `Time`, migrations), 22, 23.
4. The reference model and migration in `examples/blog/` (WP-03b) and `plans/wp/WP-03b.md`; `plans/wp/WP-20a.md`, `WP-20b.md`, `WP-21.md`.
5. `plans/wp/WP-2A-open.md` (Task 1's probe of `sql` field kinds).
6. Your note `plans/wp/WP-2A-model.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Scope

`pkg/vein/gen/generators/model.blood`, `migration.blood`, `kinds.blood`, tests beside them, `pkg/vein/gen/conformance/model_tests.blood`. `examples/zzapp/` only as a scratch compile proof, deleted before committing.

## Hand-offs this task owns (from the WP-2A row of `plans/STATUS.md`)

- W2-34 / WP-20a: `Time` fields need `@sql.Table(sql_type: "BIGINT")` and the `Model` deriver does not refuse a missing one, so the generator always writes it (owner TODO, STATE section 7).
- WP-18 / WP-20b: patch structs with `FieldPatch` fields need a hand-written `Validate`.
- Wave 2a final review: emit `Named`/`Fields` on drafts deliberately; P76 passed (`all` and `require` are derived — do not generate them).
- WP-03b: do not reproduce the `sql.frag` order string; order by `created_at desc, id desc` through the relation API.
- W1-21: a name whose plural equals its singular is refused (`model` too, per the plan); the name is used as given.
- WP-1A: call `names_of`, `plan_empty`, `plan_merge`.

## Rulings that touch this task

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| T1-a | From Task 1's probe (`plans/wp/WP-2A-open.md`): `sql` 0.0.22 has `ToVal`/`FromVal` only for `bool`, integers, floats, `str`, `Vec<u8>`, `Val`, `Option`. The kinds `decimal` and `date` are refused with `BadField { text }` by `model` (and so by `resource`/`scaffold`); `Field.parse` keeps accepting them. | A struct with a `decimal.Decimal` or `std.time.Date` field cannot `@derive(sql.Table)`. | Two kinds wait for a Vein value type or upstream support (`plans/upstream.md`). |
| P90 | WP-2A is cut in nine tasks; this is `model`. | Scope. | None. |

Global Constraints of the wave plan apply (COMMON.md, wave 2b).

## Named risks

1. Review focus 1: a name or field the generator must refuse — `Posts` (plural = singular), a reserved word (`class`), `id`, a kind outside the list, `../x`, an empty name, a duplicate field. Expected `BadName`/`BadField` and no plan.
2. A `Time` field without the `BIGINT` attribute (silently TEXT; wrong ordering).
3. `references` fields: the `<name>_id` field and `references("<plural>")` in the migration; a nullable reference.
4. The `db/migrations.blood` edit applied twice (must be once; `apply_edit` inserts before the anchor).
5. Generated model code that fails lint (unused imports, unmarked copy).

---

## The task

### Task 5: The model and migration generators (WP-2A-model)

**Files:** `pkg/vein/gen/generators/model.blood`, `migration.blood`, `kinds.blood` (kind → Blood type, `Column`, decoder notes), tests, `conformance/model_tests.blood`.

**Interfaces:** `model(app, name, fields, version)`, `migration(app, name, version)`; produces the model file, the migration file and the `db/migrations.blood` edit that Task 6's `resource` and `scaffold` reuse.

**Decisions:**
- Kind table (Task 1's probe replaced two rows with `BadField`, ruling T1-a): `str` → `str`/`Text`; `i32` → `i32`/`Integer`; `i64` → `i64`/`BigInt`; `bool` → `bool`/`Boolean`; `f64` → `f64`/`Real`; `decimal` → `BadField`; `time` → `vein.record.Time` with `@sql.Table(sql_type: "BIGINT")`/`Timestamp`; `date` → `BadField`; `bytes` → `Vec<u8>`/`Bytes`; `json` → `str`/`Json`; `references` → `i64` field `<name>_id`, `references("<plural of name>")` in the migration. `?` makes the field `Option<T>` and the column nullable.
- Model file `app/models/<singular>.blood` in `namespace <app>`: `@derive(sql.Table, vein.record.Model, vein.model.Named, vein.model.Fields, Eq, Show)` with `id`, the fields, `created_at`, `updated_at` (`Time`, BIGINT attribute); a `<Type>Draft` with `@derive(vein.record.Draft, vein.model.Validate, vein.web.Params, vein.model.Named, vein.model.Fields)` (`presence: true` on non-nullable `str` fields); a `<Type>Patch` with `@derive(sql.Patch)` and a hand-written `Validate` (FieldPatch fields cannot derive it); `pub fn <Type>.create(draft)` calling `normalize` then `vein.record.create`; ordering by `created_at desc, id desc` through the relation API, never `sql.frag`.
- Migration file `db/migrate/<version>_create_<plural>.blood` with `pub fn migration_<version>() -> vein.record.Migration` (`create_table` with the fields, `timestamps()`); `migration(app, name, version)` writes an empty `Migration.new(version, name)` to fill in. Both add one line at `// vein:migrations`.
- A model name whose singular equals its plural is refused for `model` too (it cannot be routed later); a field set with a duplicate name is `BadField`.

- [ ] **Step 1: Failing tests:** golden full text for `model("blog", "Post", [title:str, body:str?, author:references], 20261225120000)` model and migration files and the exact edit; `time` fields carry the BIGINT attribute; `body:str?` gives `Option<str>` and a nullable column; `Posts` (plural = singular), `class` (reserved), `title:str,title:str` (duplicate) are refused; `price:decimal` and `born:date` are refused (T1-a); applying the edit to Task 3's `db/migrations.blood` with `apply_edit` gives a file with the new line once.
- [ ] **Step 2: Implement; run until green. Step 3: compile proof: Task 3's scratch app plus this model, `blood check/lint/test`, migration applied in a test against `sql.sqlite.Memory`. Step 4: gates; commit.**

```sh
git add -- pkg/vein/gen/generators pkg/vein/gen/conformance/model_tests.blood plans/wp/WP-2A-model.md
git commit -m "feat(vein.gen): the model and migration generators (WP-2A)"
```
