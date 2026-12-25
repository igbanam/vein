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

## Hand-offs

- WP-20b (Task 3), WP-21 (Task 4), WP-2A: `@derive(sql.Table)` types a field of a custom
  `ToVal`/`FromVal` type such as `Time` as `TEXT` unless the field carries
  `@sql.Table(sql_type: "BIGINT")`. Under `TEXT` affinity SQLite stores the integer as text and
  `Time.from_val` then answers `sql.Error.Decode`; on PostgreSQL an integer parameter into a
  `TEXT` column is a type error. Models with `created_at`/`updated_at` need the attribute (or
  migrations that create `BIGINT`, with `check_schema` comparing against `column_defs`, which
  will say `TEXT` without it). The test-only `Note` in `contract_tests.blood` lacks it;
  `reads_tests.blood` creates its table by hand.

## Recorded SQL

Recorded from real runs under `sql.Recorder(.Sqlite)` (S) and `sql.Recorder(.Postgres)` (P);
each is asserted in `pkg/vein/record/conformance/relation_sql_tests.blood`.

```text
Load
  S: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts"
  P: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts"
FilterLoad
  S: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" WHERE ("title" = ?)
  P: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" WHERE ("title" = $1)
TwoFiltersLoad
  S: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" WHERE ("title" = ?) AND ("views" > ?)
  P: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" WHERE ("title" = $1) AND ("views" > $2)
TwoOrdersLoad
  S: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" ORDER BY "title" ASC NULLS LAST, "id" DESC NULLS LAST
  P: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" ORDER BY "title" ASC NULLS LAST, "id" DESC NULLS LAST
LimitOffsetLoad
  S: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" LIMIT 5 OFFSET 10
  P: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" LIMIT 5 OFFSET 10
OffsetLoad
  S: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" LIMIT -1 OFFSET 10
  P: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" OFFSET 10
DistinctColumnsLoad
  S: SELECT DISTINCT "title" FROM "posts"
  P: SELECT DISTINCT "title" FROM "posts"
JoinsGroupLoad
  S: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" JOIN tags ON tags.post_id = posts.id GROUP BY "title"
  P: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" JOIN tags ON tags.post_id = posts.id GROUP BY "title"
First
  S: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" ORDER BY "posts"."id" ASC LIMIT 1
  P: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" ORDER BY "posts"."id" ASC LIMIT 1
OrderedFirst
  S: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" ORDER BY "title" ASC NULLS LAST LIMIT 1
  P: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" ORDER BY "title" ASC NULLS LAST LIMIT 1
Count
  S: SELECT COUNT(*) FROM (SELECT "posts"."id" FROM "posts") AS vein_sub
  P: SELECT COUNT(*) FROM (SELECT "posts"."id" FROM "posts") AS vein_sub
LimitedCount
  S: SELECT COUNT(*) FROM (SELECT "posts"."id" FROM "posts" LIMIT 5) AS vein_sub
  P: SELECT COUNT(*) FROM (SELECT "posts"."id" FROM "posts" LIMIT 5) AS vein_sub
Exists
  S: SELECT 1 FROM "posts" LIMIT 1
  P: SELECT 1 FROM "posts" LIMIT 1
Pluck
  S: SELECT "posts"."title" FROM "posts"
  P: SELECT "posts"."title" FROM "posts"
Sum
  S: SELECT CAST(COALESCE(SUM(vein_v), 0) AS BIGINT) FROM (SELECT "posts"."views" AS vein_v FROM "posts") AS vein_sub
  P: SELECT CAST(COALESCE(SUM(vein_v), 0) AS BIGINT) FROM (SELECT "posts"."views" AS vein_v FROM "posts") AS vein_sub
Min
  S: SELECT MIN(vein_v) FROM (SELECT "posts"."views" AS vein_v FROM "posts") AS vein_sub
  P: SELECT MIN(vein_v) FROM (SELECT "posts"."views" AS vein_v FROM "posts") AS vein_sub
Max
  S: SELECT MAX(vein_v) FROM (SELECT "posts"."views" AS vein_v FROM "posts") AS vein_sub
  P: SELECT MAX(vein_v) FROM (SELECT "posts"."views" AS vein_v FROM "posts") AS vein_sub
Average
  S: SELECT CAST(AVG(vein_v) AS DOUBLE PRECISION) FROM (SELECT "posts"."views" AS vein_v FROM "posts") AS vein_sub
  P: SELECT CAST(AVG(vein_v) AS DOUBLE PRECISION) FROM (SELECT "posts"."views" AS vein_v FROM "posts") AS vein_sub
UpdateAll
  S: UPDATE "posts" SET views = views + 1 WHERE ("title" = ?)
  P: UPDATE "posts" SET views = views + 1 WHERE ("title" = $1)
DeleteAll
  S: DELETE FROM "posts" WHERE ("title" = ?)
  P: DELETE FROM "posts" WHERE ("title" = $1)
```
