# WP-20b brief: Task 3: `vein.record` models and writes (WP-20b)

Branch `w2/wp-20b-models`, worktree `../vein.worktrees/wp-20b-models`, cut from `wave-2a` (trunk `wave-2a`, prefix `w2`). Merged into `wave-2a` with `--no-ff` by the lead. Starts after Task 2 (WP-20a) has merged into `wave-2a`.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2a conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.7, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 11, 10; section 1 for the dependency graph and test dependencies.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 2a.
5. The hand-offs on your STATUS row in `plans/STATUS.md`:
   - WP-20b: vein.record models and writes. Depends on WP-20a. Rulings P66 (`sql.sqlite` test dependency), P74 (unique violation), P75 (`first` orders by the primary key), P76 (probe the `Model` outputs first). `plans/wp_map.yml` keeps one `WP-20` entry for WP-20a and WP-20b.
6. Your note `plans/wp/WP-20b.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |
| P66 | `sql.sqlite` is a test dependency of `vein.record` and `vein.job`, with `test_caps: [.Clock, .Random, .Fs, .Stdio]` (job: `.Clock, .Process, .Fs, .Stdio`). `tools/vein-check` allows it there. | Lock-version races, unique violations and the one-statement claim are only proved against a real engine. Probed: it resolves and runs. `sql.sqlite` is already on the approved list. | Two manifests change back. |
| P74 | A unique violation becomes `Invalid` with `Taken`: with one declared unique index, on its field; with several, on each declared field whose value already exists (one indexed lookup per field); with none found, `Database(.UniqueViolation)`. | `sql.Error.UniqueViolation` names no index. | A composite index blames only its named field. |
| P75 | `Relation.first` with no order orders by the primary key ascending. Design 9.7's "refused in debug builds, logged in release" is removed. | Blood 0.0.22 gives code no way to read the build mode (wave 1, P57). | None; this is the deterministic Rails default. |
| P76 | The `Model` deriver's outputs `fn {T}.all` and `fn {T}.require` are probed first (S5c left parameters, `fails` and generic returns unverified). If refused, they leave `outputs`, the generator writes them, and contracts 11 says so. | Design call C8's stated fallback. | Two one-line functions are generated instead of derived. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from request data; every parser of untrusted input has limits, a fuzz test and a large-input test; SQL values only as bound parameters; keyed cryptography only through `vein.crypto`; no secrets in errors or logs; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

### Task 3: `vein.record` models and writes (WP-20b)

Starts after Task 2 has merged.

**Files:**
- Modify: `pkg/vein/record/model.blood`, `writes.blood`, `associations.blood`, `contract_tests.blood` (the hand-written `Model`, `Draft`, `Named` and `Validate` impls are replaced by derives)
- Test: `pkg/vein/record/model_tests.blood`, `writes_tests.blood`, `associations_tests.blood`

**Interfaces:**
- Consumes: Task 2's relations; `vein.model.check`, `Errors`, `Kind`; `sql.Patch.apply(patch, mut up: sql.Update)`; `Query.returning_one`, `returning_opt`, `exec`; `sql.load_many_with_key`; `std.sys.Random.bytes`; `std.meta` as `vein.model`'s derivers use it.
- Produces: contracts 11 lifecycle and associations complete. Task 15 matches on `Error`; Task 17 derives `Model` and `Draft` on `Post`.

**Decisions:**
- Probe first (P76): a deriver output `fn {T}.all() -> vein.record.Relation<{T}>` and `fn {T}.require(id: i64) -> {T} needs { sql.Db } fails { vein.record.Error }`. If either is refused, drop both from `outputs`, record the refusal text, and write "the generator writes `T.all` and `T.require`" under "Seam change for the lead" in the WP note.
- `@derive(vein.record.Model)` reads `@vein.record.Model(timestamps:, lock:, unique:)` on the type. It refuses, naming what is missing: no `id: i64` field; `timestamps: true` without `created_at` and `updated_at` of type `Time`; `lock: true` without `lock_version: i64`; a `unique` entry that is not `index:field` or names a field the type lacks. `lock_version(x)` is 0 for a model without a lock.
- `@derive(vein.record.Draft)` goes on the insert struct: `columns()` are its field names in order; `values(x)` are its fields through `sql.ToVal`.
- `create(draft)`: validate (`Invalid(errors)` and nothing is written); a draft that lists `id`, `created_at`, `updated_at` or `lock_version` is `Database(.Usage)`; one `INSERT ... RETURNING` adds both timestamps from one `Time.now()` and `lock_version = 0` when the model has them. It does not call `normalize` (the bound has no `Normalize`); the doc says the generated `T.create` does.
- A unique violation follows P74, using the draft's own columns and values for the lookups. `patch` has no column list, so with several unique indexes it answers `Database(.UniqueViolation)`; the doc says so.
- `patch(row, changes)`: validate; an empty patch writes nothing and answers `require(id)`; otherwise one `UPDATE ... RETURNING` that sets the changed columns, `updated_at`, and with a lock `lock_version = lock_version + 1 WHERE id = ? AND lock_version = ?`. No row back: `Stale` for a model with a lock, `NotFound` without.
- `destroy(row)`: `DELETE ... WHERE id = ?` plus the lock clause; no row: `Stale` or `NotFound` by the same rule. A foreign-key refusal passes through as `Database(.ForeignKeyViolation)`.
- `touch(id)` sets `updated_at`; a model without timestamps is `Database(.Usage)`; no row is `NotFound`. `increment(id, column, by)` is one `SET column = column + ?`; it changes neither `updated_at` nor `lock_version`; no row is `NotFound`.
- `belongs_to(id)` is `require`. `has_many(fk, id)` is `all<C>().filter(fk = id)`. `has_one` is that relation's `first`. `preload(fk, parent_ids)` draws a fresh `SipKey` from `std.sys.Random`, loads at most 1,000 ids per statement, and answers an empty map for no ids without a query.

- [ ] **Step 1: Probe the derived outputs (P76)**

A scratch package inside the worktree with a deriver that declares the two outputs. Run `blood check`; record the result and the decision in `plans/wp/WP-20b.md`; delete the scratch package.

- [ ] **Step 2: Write the failing derive tests**

```blood
@derive(sql.Table, Eq, Show, vein.record.Model, vein.model.Named)
@sql.Table(name: "articles")
@vein.record.Model(timestamps: true, lock: true, unique: "index_articles_on_slug:slug")
priv struct Article { pub id: i64, pub title: str, pub slug: str, pub views: i64, pub created_at: Time, pub updated_at: Time, pub lock_version: i64 }

@derive(vein.record.Draft, vein.model.Validate)
priv struct ArticleDraft { @vein.model.Validate(presence: true) pub title: str, pub slug: str, pub views: i64 }

@derive(sql.Patch, vein.model.Validate)
priv struct ArticlePatch { @vein.model.Validate(presence: true) pub title: std.FieldPatch<str> }   // adjust to sql.Patch's field type

test "a model knows its lock, its timestamps and its unique fields" {
    assert Model.has_timestamps<Article>()
    assert Model.has_lock<Article>()
    assert Model.unique_field<Article>("index_articles_on_slug") == .Some("slug")
    assert Model.unique_field<Article>("nope") is .None
}
test "a draft lists its columns in field order" { assert Draft.columns<ArticleDraft>() == ["title", "slug", "views"] }
```

Run: `blood test pkg/vein/record/model_tests.blood`. Expected: refused with the reason `pending: WP-20`. Implement the two derivers; run until it passes. Prove each refusal in the Decisions list with a scratch file, record the texts in the WP note, delete the files.

- [ ] **Step 3: Write the failing lifecycle tests**

Under `provide { std.sys.Clock.Test, std.sys.Random.Fixed, sql.sqlite.Memory }` with `articles` created by `create_table_sql` plus `CREATE UNIQUE INDEX index_articles_on_slug ON articles(slug)`:

```blood
test "create inserts the draft and stamps both times" {
    let a: Article = create(ArticleDraft { title: "Hello", slug: "hello", views: 0 })?
    assert a.id == 1
    assert a.created_at == a.updated_at
    assert a.lock_version == 0
}
test "an invalid draft writes nothing" { ... title "" → .Some(.Invalid(_)); all<Article>().count()? == 0 ... }
test "a taken slug is an invalid slug, not a database error" {
    ... second create with slug "hello" → .Invalid(errors); errors.on("slug")[0] is .Taken ...
}
test "patch writes only what changed and bumps the version" { ... title changed; views unchanged; lock_version == 1; updated_at later after the clock advances ... }
test "a second patch from the same version is stale and writes nothing" {
    let a: Article = create(...)?
    let first: Article = patch(a, ArticlePatch { title: set("One") })?
    assert (try patch<Article, ArticlePatch>(a, ArticlePatch { title: set("Two") })).err() is .Some(.Stale)
    assert require<Article>(a.id)?.title == "One"
}
test "an empty patch writes nothing" { ... the recorder or the unchanged updated_at shows no UPDATE ... }
test "destroy honours the version" { ... stale row → .Stale and the row remains; fresh row → gone; again → .Stale ... }
test "require, touch and increment answer not found for a missing row" { ... }
test "increment adds in the database" { ... increment twice by 2 → views == 4; lock_version unchanged ... }
```

- [ ] **Step 4: Implement `writes.blood`; run until every test passes**

- [ ] **Step 5: Associations**

Failing tests first: a `comments` table with `article_id`; `has_many` counts per parent; `has_one` answers the lowest id; `belongs_to` a missing id is `NotFound`; `preload` of three parents answers each parent's children in one statement (`sql.Recorder` shows one call for up to 1,000 ids, two for 1,001), and of no parents makes no call. Then implement.

- [ ] **Step 6: Mutation checks (gate 7)**

Remove, one at a time, and see the named test fail: the `lock_version` clause in `patch` ("a second patch from the same version is stale"); the validation call in `create`; the unique-violation mapping; the lock clause in `destroy`. Record each.

- [ ] **Step 7: Gates and commit**

Run gates 1, 2, 3, 6 and 7. Expected: all pass; no `// pending: WP-20` remains.

```sh
git add -- pkg/vein/record/model.blood pkg/vein/record/writes.blood pkg/vein/record/associations.blood pkg/vein/record/contract_tests.blood pkg/vein/record/model_tests.blood pkg/vein/record/writes_tests.blood pkg/vein/record/associations_tests.blood plans/wp/WP-20b.md
git commit -m "feat(vein.record): Model and Draft derives, lifecycle and associations (WP-20b)"
```

---
