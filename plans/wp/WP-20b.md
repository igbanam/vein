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
- `contract_tests.blood`: the hand-written `Model`, `Draft`, `Named` and `Validate` impls become
  derives.
- Untouched: `schema/` (WP-21, merged), `extras/` (WP-37).

## Probe (P76)

(filled in by Step 1)

## Decisions taken

## Rulings

## Deriver refusals

## Mutation checks (gate 7)

## Hand-offs
