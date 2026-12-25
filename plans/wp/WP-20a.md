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

Ruling W2-6 (lead) applied: `limit` and `offset` are bound parameters (`LIMIT ?` / `OFFSET ?`, `$n` on PostgreSQL), clamped to `std.i64.MAX`; the plan's "no Vein package formats a value into SQL text" wins over the property test's old wording, which now counts `filters + limit + offset`. Only the compile-time texts `LIMIT -1` and `LIMIT 9223372036854775807` are written. `first` and `exists` bind their `1` too.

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
- WP-3A: a grouped relation's `count` and `each_batch` select the primary key under `GROUP BY`, which PostgreSQL rejects (SQLite answers arbitrary rows); count or batch a grouped relation through a subquery.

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
  S: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" LIMIT ? OFFSET ? [5, 10]
  P: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" LIMIT $1 OFFSET $2 [5, 10]
OffsetLoad
  S: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" LIMIT -1 OFFSET ? [10]
  P: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" OFFSET $1 [10]
DistinctColumnsLoad
  S: SELECT DISTINCT "title" FROM "posts"
  P: SELECT DISTINCT "title" FROM "posts"
JoinsGroupLoad
  S: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" JOIN tags ON tags.post_id = posts.id GROUP BY "title"
  P: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" JOIN tags ON tags.post_id = posts.id GROUP BY "title"
First
  S: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" ORDER BY "posts"."id" ASC LIMIT ? [1]
  P: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" ORDER BY "posts"."id" ASC LIMIT $1 [1]
OrderedFirst
  S: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" ORDER BY "title" ASC NULLS LAST LIMIT ? [1]
  P: SELECT "posts"."id", "posts"."title", "posts"."views", "posts"."lock_version" FROM "posts" ORDER BY "title" ASC NULLS LAST LIMIT $1 [1]
Count
  S: SELECT COUNT(*) FROM (SELECT "posts"."id" FROM "posts") AS vein_sub
  P: SELECT COUNT(*) FROM (SELECT "posts"."id" FROM "posts") AS vein_sub
LimitedCount
  S: SELECT COUNT(*) FROM (SELECT "posts"."id" FROM "posts" LIMIT ?) AS vein_sub [5]
  P: SELECT COUNT(*) FROM (SELECT "posts"."id" FROM "posts" LIMIT $1) AS vein_sub [5]
GroupCount
  S: SELECT COUNT(*) FROM (SELECT "posts"."id" FROM "posts" GROUP BY "title") AS vein_sub
  P: SELECT COUNT(*) FROM (SELECT "posts"."id" FROM "posts" GROUP BY "title") AS vein_sub
Exists
  S: SELECT 1 FROM "posts" LIMIT ? [1]
  P: SELECT 1 FROM "posts" LIMIT $1 [1]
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
EachBatch (size 2, first batch)
  S: SELECT "posts"."id" FROM "posts" ORDER BY "posts"."id" ASC LIMIT ? [2]
  S: <columns> FROM "posts" WHERE ("posts"."id" <= ?) ORDER BY "posts"."id" ASC [2]
  P: the same with $1
```

## Final review fixes

- W2-34: `Time.from_val` also reads a canonical decimal `.Text`, so a TEXT `Time` column stays readable (test: create and `require` on a TEXT table); `Time` docs prefer `sql_type: "BIGINT"` (TEXT sorts lexically).
- Docs: `distinct().sum(col)` sums distinct values; `select_columns(x).distinct().count()` counts distinct primary keys; `each_batch` is two queries per batch without a snapshot (a batch may exceed `size`; no row skipped or repeated).
- WP-3A items: PG int4 results into i64 (`SELECT 1`, `0 AS primary_key`); grouped `count` on PostgreSQL.
