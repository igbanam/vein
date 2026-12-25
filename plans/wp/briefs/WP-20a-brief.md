# WP-20a brief: Task 2: `vein.record` relations and reads (WP-20a)

Branch `w2/wp-20a-relations`, worktree `../vein.worktrees/wp-20a-relations`, cut from `wave-2a` (trunk `wave-2a`, prefix `w2`). Merged into `wave-2a` with `--no-ff` by the lead.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2a conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.7, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 11, 10; section 1 for the dependency graph and test dependencies.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 2a.
5. The hand-offs on your STATUS row in `plans/STATUS.md`:
   - WP-20a: vein.record relations. Depends on WP-02, WP-10, WP-11, WP-18. Built in two parts (P72); `plans/wp_map.yml` keeps one `WP-20` entry for WP-20a and WP-20b.
6. Your note `plans/wp/WP-20a.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |
| P66 | `sql.sqlite` is a test dependency of `vein.record` and `vein.job`, with `test_caps: [.Clock, .Random, .Fs, .Stdio]` (job: `.Clock, .Process, .Fs, .Stdio`). `tools/vein-check` allows it there. | Lock-version races, unique violations and the one-statement claim are only proved against a real engine. Probed: it resolves and runs. `sql.sqlite` is already on the approved list. | Two manifests change back. |
| P75 | `Relation.first` with no order orders by the primary key ascending. Design 9.7's "refused in debug builds, logged in release" is removed. | Blood 0.0.22 gives code no way to read the build mode (wave 1, P57). | None; this is the deterministic Rails default. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from request data; every parser of untrusted input has limits, a fuzz test and a large-input test; SQL values only as bound parameters; keyed cryptography only through `vein.crypto`; no secrets in errors or logs; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

### Task 2: `vein.record` relations and reads (WP-20a)

**Files:**
- Modify: `pkg/vein/record/time.blood`, `relation.blood`, `relation_reads.blood`
- Create: `pkg/vein/record/render.blood` (a relation into `sql.Query`, the one place SQL text is assembled)
- Test: `pkg/vein/record/time_tests.blood`, `relation_tests.blood`, `reads_tests.blood`, `conformance/relation_sql_tests.blood`

**Interfaces:**
- Consumes: `sql.Table` (`table_name`, `pk_column`, `cols`), `sql.Query` and its helpers, `sql.ident`, `Query.query_as`, `query_opt`, `scalar`, `scalar_opt`, `exec`; `sql.Recorder(dialect)` with `RecorderCtrl.calls()`; `sql.sqlite.Memory` in tests.
- Produces: `Time` complete; `all<T>()`; every `Relation` builder except `lock` (WP-37); `to_query`; every terminal. Task 3 calls `all`, `filter`, `first`, `to_query`; `contract_tests.blood` keeps its test-only `Post`, `PostDraft` and `PostPatch`, which this task's tests reuse (do not declare a second `Post`).

**Decisions:**
- `Time` copies the `ns` field both ways; `now()` is `std.sys.Clock.wall()`. As a value it is a 64-bit integer; `from_val` of anything else is `sql.Error.Decode`.
- A relation is rendered in exactly this clause order: `SELECT [DISTINCT] <columns> FROM <table> <joins> [WHERE (c1) AND (c2)] [GROUP BY g1, g2] [ORDER BY o1, o2] [LIMIT n] [OFFSET m]`. Each condition is wrapped in parentheses. Builders append in call order; the last `limit`, `offset` and `select_columns` win. An offset with no limit is `LIMIT -1 OFFSET m` on SQLite and `OFFSET m` on PostgreSQL. A dialect other than those two is `Error.Database(sql.Error.Usage)`.
- `none()` renders `WHERE (1 = 0)` and every terminal answers its empty value without calling the database.
- `first` adds `LIMIT 1`; with no order it orders by the primary key ascending (P75).
- `count` is `SELECT COUNT(*) FROM (<the relation with its order removed and its columns replaced by the primary key>) AS vein_sub`; `exists` is the relation with its order removed and `LIMIT 1`, selecting `1`. One shape for every case (distinct, group, limit).
- `ids` is `pluck` of the primary key. `pluck` keeps order and limit. `sum` is `COALESCE(SUM(col), 0)`; `min`, `max` and `average` answer `None` on no rows; `average` is a float on both dialects.
- `each_batch(size, each)` pages by primary key: `WHERE pk > last ORDER BY pk LIMIT size`, stopping at a short batch. The relation's own order, limit and offset are ignored, and the doc says so. A size of 0 is 1.
- `update_all` and `delete_all` refuse a relation with joins, group, limit, offset or distinct: `Error.Database(sql.Error.Usage)`. They do not touch `updated_at`; the doc says so.
- Every `sql.Error` becomes `Error.Database(e)`.

- [ ] **Step 1: Write the failing `Time` and builder tests**

```blood
test "a time round-trips through a timestamp" {
    let t = std.time.Timestamp { ns: 1_766_620_800_000_000_000 }
    assert Time.from_timestamp(t).to_timestamp() == t
}
test "now is the clock's wall time" { provide { std.sys.Clock.Fixed } { assert Time.now().ns == std.sys.Clock.wall().ns } }
test "a relation that matches nothing never reaches the database" {
    provide { sql.Recorder(.Sqlite) } {
        assert all<Post>().none().load()?.is_empty()
        assert all<Post>().none().count()? == 0
        assert all<Post>().none().exists()? == false
        assert all<Post>().none().update_all(sql"title = ${"x"}")? == 0
        assert sql.RecorderCtrl.call_count() == 0
    }
}
test "a write over a joined or limited relation is refused" { ... .Some(.Database(.Usage)) for joins, limit, offset, group, distinct ... }
```

Run: `blood test pkg/vein/record/`. Expected: FAIL (pending bodies trap).

- [ ] **Step 2: Implement `time.blood`, the builders and `render.blood`; run until Step 1 passes**

- [ ] **Step 3: Write the SQL table**

`conformance/relation_sql_tests.blood`: for each row below, run the terminal under `sql.Recorder(.Sqlite)` and under `sql.Recorder(.Postgres)` and assert the recorded SQL text and the bound parameters. Record each text once from a real run with a wrong expected string, copy it into the test, and list every text for both dialects in the WP note so the reviewer reads them against the clause order above.

```text
all().load                                   filter(title = "a").load            (params ["a"])
filter(a).filter(b).load                     order(title asc).order(id desc).load
limit(5).offset(10).load                     offset(10).load                     (LIMIT -1 on SQLite only)
distinct().select_columns(title).load        joins(clause).group(col).load
first (no order)                             order(title).first
count                                        limit(5).count
exists                                       pluck(title)
sum(views), min(views), max(views), average(views)
update_all(views = views + 1) over a filter  delete_all over a filter
```

- [ ] **Step 4: Write the failing behaviour tests on SQLite**

Under `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }` with the table created from `Post.create_table_sql(.Sqlite)` and five rows:

```blood
test "first without an order answers the lowest id" { ... }
test "count ignores the order and honours the limit" { ... all().count() == 5; all().limit(2).count() == 2 ... }
test "aggregates over no rows answer zero or nothing" { ... sum == 0; min is .None; average is .None ... }
test "batches visit every row once, in id order" { ... size 2 over 5 rows: batches of 2, 2, 1 ... }
test "a value with a quote in it is a parameter, not sql" {
    ... filter(sql.eq(Post.title_col, "x' OR '1'='1")).count()? == 0 and the table still has 5 rows ...
}
test "update_all and delete_all answer the rows they changed" { ... }
```

- [ ] **Step 5: Implement `relation_reads.blood`; run until every test passes**

- [ ] **Step 6: Property test**

`verify.property(seed: 20, trials: 300)`: for any sequence of up to eight builder calls drawn from `filter`, `order`, `limit`, `offset`, `distinct`, the rendered SQL has its clauses in the fixed order and exactly as many parameters as the filters bound.

- [ ] **Step 7: Gates and commit**

Run gates 1, 2, 3 and 6. Expected: all pass. `Relation.lock` keeps `// pending: WP-37`; the Task 3 bodies keep `// pending: WP-20`.

```sh
git add -- pkg/vein/record/time.blood pkg/vein/record/relation.blood pkg/vein/record/relation_reads.blood pkg/vein/record/render.blood pkg/vein/record/time_tests.blood pkg/vein/record/relation_tests.blood pkg/vein/record/reads_tests.blood pkg/vein/record/conformance plans/wp/WP-20a.md
git commit -m "feat(vein.record): time, relations and reads (WP-20a)"
```

---
