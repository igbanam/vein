# WP-20a: `vein.record` relations and reads

Wave 2a, Task 2. Branch `w2/wp-20a-relations` from `wave-2a`. WP-20b (Task 3) builds models and
writes on top.

## Read

`AGENTS.md`, `plans/wp/briefs/COMMON.md`, `plans/wp/briefs/WP-20a-brief.md`, design 9.7 and 5,
contracts 11, 10 and 1, the task-2 brief of the wave plan.

## Scope

- `time.blood`: `Time` complete (conversions, `now`, `ToVal`, `FromVal`, `Param`).
- `relation.blood`: `all`, every builder except `lock` (WP-37), `to_query`.
- `render.blood`: the one place relation SQL text is assembled.
- `relation_reads.blood`: every terminal.
- Untouched: `model.blood`, `writes.blood`, `associations.blood` (WP-20b), `extras/` (WP-37),
  `schema/` (WP-21).

## Decisions taken

- Default select list is every column of `T` qualified by its table (`T.cols_as(table)`), and
  the primary key is always written qualified (`"posts"."id"`), so a relation with joins stays
  unambiguous. Columns passed to `pluck` and the aggregates are qualified by their own table
  (`Col.of(Col.table())`).
- `none()` writes `WHERE (1 = 0)` in place of the relation's conditions (their parameters are
  dropped with them).
- `exists` keeps a `limit(0)` as `LIMIT 0` (so it answers false) and otherwise writes `LIMIT 1`.
- `each_batch` runs two queries per batch: the next keys (`SELECT pk ... WHERE ... AND pk > last
  ORDER BY pk LIMIT size`), then the rows (`... AND pk > last AND pk <= high ORDER BY pk`).
  `T: sql.Table + sql.Row` gives no way to read a row's key, so the keys come first.
- Bulk writes check the shape before the `none()` short cut, so a refused shape is refused even
  when it matches nothing.

## Rulings

Ruling: `to_query` knows no dialect, so an offset with no limit is written `LIMIT 9223372036854775807 OFFSET m`, which SQLite and PostgreSQL both accept; terminals write `LIMIT -1 OFFSET m` (SQLite) and `OFFSET m` (PostgreSQL) — `to_query` takes no dialect and `sql.Query` has no dialect-conditional fragment — cost if wrong: one branch in `write_limit`.

Ruling: limit and offset are integers written as digits, not bound parameters, and values above `std.i64.MAX` are clamped to it — the property test fixes "as many parameters as the filters bound", and an integer cannot carry SQL — cost if wrong: two parameters per paged query.

Ruling: `sum`, `min`, `max` and `average` run over the relation as a subquery, `SELECT <agg>(vein_v) FROM (SELECT <col> AS vein_v FROM ... [ORDER BY] [LIMIT] [OFFSET]) AS vein_sub`, keeping order, limit and offset — so `limit(5).sum(...)` sums five rows, like `count` honours the limit — cost if wrong: one subquery per aggregate.

Ruling: `sum` is `CAST(COALESCE(SUM(vein_v), 0) AS BIGINT)` and `average` is `CAST(AVG(vein_v) AS DOUBLE PRECISION)` on both dialects — PostgreSQL's `SUM` and `AVG` over `BIGINT` answer `NUMERIC`, which does not decode as `i64` or `f64` — cost if wrong: two casts.

## Recorded SQL

Filled in at Step 3 from real runs (see `conformance/relation_sql_tests.blood`).
