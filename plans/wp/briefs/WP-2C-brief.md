# WP-2C brief: Task 15: `vein.web.record` bridge (WP-2C)

Branch `w2/wp-2c-bridge`, worktree `../vein.worktrees/wp-2c-bridge`, cut from `wave-2a` (trunk `wave-2a`, prefix `w2`). Merged into `wave-2a` with `--no-ff` by the lead. Starts after Task 5 (WP-22) has merged into `wave-2a`.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2a conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.7, 9.8, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 12, 11; section 1 for the dependency graph and test dependencies.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 2a.
5. The hand-offs on your STATUS row in `plans/STATUS.md`:
   - WP-2C: vein.web.record bridge. Depends on WP-02, WP-20b, WP-22 (the plan's schedule; work-packages 6 said WP-23). Ruling P83: `vein.model` is a dependency of `vein.web.record`.
6. Your note `plans/wp/WP-2C.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |
| P83 | `vein.model` becomes a dependency of `vein.web.record` (contracts 1 row, manifest, `vein-check` table). | Task 15 writes `Invalid` errors by field and kind key, which needs `Errors.items` and `Kind.key`. An internal edge, not a new external dependency. | One edge. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from request data; every parser of untrusted input has limits, a fuzz test and a large-input test; SQL values only as bound parameters; keyed cryptography only through `vein.crypto`; no secrets in errors or logs; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

### Task 15: `vein.web.record` bridge (WP-2C)

Starts after Task 5 has merged.

**Files:**
- Modify: `pkg/vein/web/record/reply.blood`
- Create: `pkg/vein/web/record/diagnostic.blood`
- Test: `pkg/vein/web/record/reply_tests.blood`

**Interfaces:**
- Consumes: `vein.record.Error`; `vein.model.Errors.items`, `Kind.key` (the dependency is P83); `vein.web.Current`, `Format`, `html`; `vein.html`; `std.Log`.
- Produces: `reply(move outcome: Result<http.Response, vein.record.Error>) -> http.Response needs { std.Log, vein.web.Current }`.

**Decisions:**
- `Ok(r)` is `r`, untouched and unlogged.
- A failure answers `NotFound` 404, `Invalid` 422, `Stale` 409 and every other variant 500, and logs one `Error` record on `vein.error` with `request_id`, `route` (the path) and `error`: the variant's name, and for `Database` the `sql.Error` variant's name too. No value, no SQL text and no field content is logged.
- For a `Json` request the body is `{"status": n, "code": "...", "message": "..."}` with codes `not_found`, `invalid`, `stale`, `internal_error`; for `Invalid` it also has `"errors": {"<field>": ["<kind key>", ...]}`.
- For any other format the body is empty, so `finish` supplies the app's page, unless `Current.diagnostics()`: then an HTML page naming the error variant, the request id, the method and the path, and for `Invalid` the fields and kind keys. It shows no header, no parameter and no cookie.

- [ ] **Step 1: Write the failing tests**

```blood
test "a successful action's response passes through" { ... }
test "each record failure has its status" {
    provide { std.Log.Null, vein.web.Current.Memory } {
        assert reply(.Err(.NotFound)).status == 404
        assert reply(.Err(.Invalid(errors))).status == 422
        assert reply(.Err(.Stale)).status == 409
        assert reply(.Err(.Database(.Connection))).status == 500
        assert reply(.Err(.SchemaMismatch { table: "posts", detail: "x" })).status == 500
    }
}
test "a json request gets the errors by field" { ... a test Current layer with format .Json: body contains "\"code\":\"invalid\"" and "\"title\":[\"errors.blank\"]" ... }
test "production answers with no detail" { ... diagnostics off, html: the body is empty ... }
test "the diagnostic page names the error and the request, and nothing secret" { ... diagnostics on: contains "Stale", the request id and the path; a test Current layer whose header() would answer "Cookie: s3cr3t" → no "s3cr3t" ... }
test "the failure is logged once, without values" { ... SchemaMismatch detail "column email" → the record's error field is "SchemaMismatch" and does not contain "email" ... }
```

Run: `blood test pkg/vein/web/record/`. Expected: FAIL.

- [ ] **Step 2: Implement; run until every test passes**

- [ ] **Step 3: Gates and commit**

Run gates 1, 2, 3 and 6. Expected: all pass; no `// pending: WP-2C` remains.

```sh
git add -- pkg/vein/web/record/reply.blood pkg/vein/web/record/diagnostic.blood pkg/vein/web/record/reply_tests.blood plans/wp/WP-2C.md
git commit -m "feat(vein.web.record): the response for each record failure (WP-2C)"
```

---
