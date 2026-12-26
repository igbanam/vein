# WP-37 brief: Task 5: `vein.record` extras (WP-37)

Task 5 of `docs/superpowers/plans/2026-12-26-vein-wave-3.md` (the lead gives you the task text). Branch `w3/wp-37-record`, worktree `../vein.worktrees/wp-37-record`, cut from `wave-3` (prefix `w3`). Merged `--no-ff` by the lead. Slot 3, second of 6 → 5 → 4 → 10 → 11. Depends on Task 1 only; Task 14 depends on you (`db check` calls `check_times`).

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 3 conventions").
2. This brief.
3. Your row in `plans/STATUS.md`: WP-37.
4. `plans/wp/ledger.md`: "Wave 2a" (WP-20, WP-21, W2-34, W2-40), "Wave 2d", "Wave 3 (lead)" (W3-12, W3-21, W3-24, PF-25).
5. `docs/design/2026-12-24-vein-design.md`: 9.7 ("not yet seams; WP-37 adds them through the lead", P52), 9.3, 10.2.
6. `docs/design/2026-12-24-vein-contracts.md`: 11 (as Task 1 built it), 4 (`seal`, `open`, `sign`, `verify`), 10 (`Named`), 1.
7. `docs/design/2026-12-24-vein-work-packages.md`: WP-37 row.
8. Your note `plans/wp/WP-37.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## Scope and paths

- Handed over (W3-2): `pkg/vein/record/time.blood` and `time_tests.blood`, `pkg/vein/record/schema/` (WP-20's and WP-21's; nobody else touches them in wave 3).
- Modify: `pkg/vein/record/extras/lock.blood`, `sealed.blood`, `signed_ids.blood`.
- **The files as Task 1b built them** (they differ from the plan's Create list): `extras/enums.blood` (`EnumAttrs`, trait `Enum`, `derive_enum`), `bulk.blood` (`insert_all`, `upsert_all`), `through.blood` (`has_many_through`, `has_many_as`), `times.blood` (`check_times`). Write your bodies and tests there; the plan's `enum_derive.blood` and `associations_extra.blood` do not exist. Add `extras/conformance/bulk_sql_tests.blood` and tests beside each file.
- Not yours: `apps/vein` `vein check`'s deprecation warning (Task 10); the generated `db check` call to `check_times` (Task 14).

## Seams as built by Task 1b

All new functions exist with pending bodies (`// pending: WP-37`, 9 markers, all go): `derive_enum` (answers `DerivePlan.Refuse { reason: "pending: WP-37" }`), `insert_all`, `upsert_all`, `has_many_through`, `has_many_as`, `check_times`, and `Sealed`'s `impl sql.ToVal`, `impl sql.FromVal`, `impl sql.Param` (Blood accepted pending impls, no fallback taken). Contracts 11's block is exactly the plan's. The deprecated-accessor lint is a line comment `// vein:deprecated <reason>` directly above an accessor `fn` (W3-12); `vein check` reads it in Task 10.

## Rulings that bind this task

- **W3-12**: `EnumAttrs { storage: str = "text" }` (`"text"` or `"integer"`); the deriver emits `Enum`, `sql.ToVal`, `sql.FromVal`, `sql.Param` for the app's enum (the app owns the type, so the orphan rule should allow it: **probe this first and stop if refused**); an unknown stored value is `sql.Error` on read, never a default variant; the deriver refuses payload enums and an unknown `storage` through `DerivePlan.Refuse` naming the attribute. `insert_all`, `upsert_all` (chunks of at most 999 bound values; every draft normalised and validated first, the first failure is `Invalid` and nothing is written; one clock read; `created_at` never overwritten by `upsert_all`; an empty `unique_by` is `Invalid`; identifiers through `sql.ident`), `has_many_through`, `has_many_as` (relations built from `sql.Col` names, no string formatting of values).
- **W3-21** (W2-34 revisit; owner TODO 2026-12-25): `Time.from_val` reads `.Int` only again (a `.Text` is `sql.Error`); `pub fn check_times<T: Model + sql.Table>() needs { sql.Db } fails { Error }` fails `SchemaMismatch { table, detail: "<column> stores a Time but is not an integer column" }` for `created_at`/`updated_at` and every `Time` column that is not integer-class; the W2-34 tests change to expect the error. The upstream request ("a custom column type cannot declare its SQL type") was added to `plans/upstream.md` by Task 1a; do not add it again.
- **PF-25**: recorded-SQL tests (both dialects) for `has_many_through` and `has_many_as`; name the actual `vein.crypto.Error` variant for the wrong-purpose case instead of "`WrongPurpose`-class"; the payload-enum refusal is a `DerivePlan.Refuse` unit test.
- **Sealed**: `seal` = `Keys.seal("vein.record.sealed:" + purpose, plain, aad: purpose bytes)`, stored as bytes, `Show` not derived. **Signed ids**: purpose `"vein.record.signed_id:" + <Named model name> + ":" + purpose`, payload the id as 8 bytes big-endian; `require_signed` maps every `vein.crypto.Error` to `NotFound`. **`lock()`** appends `FOR UPDATE` on PostgreSQL, nothing on SQLite; its doc says it must run inside `sql.tx_write`.
- **W2-40 hand-over**: `migrate` takes the migrator lock before the out-of-order check; test it.
- **W3-24**: JSON-field 422 validation, `Params` for `Time` and `ValidateAttrs` `with:` are not in this wave; do not start them.
- Keyed cryptography only through `vein.crypto`; no secrets or signed ids in an error value.

## Named risks you pin

Mutations to record: drop the purpose from the signed-id purpose string (a token for another model must fail `require_signed` with `NotFound`); drop `excluded.updated_at` from `upsert_all`. Also: an enum round-trips both storages on SQLite; `upsert_all` keeps `created_at`; a `Time` column created as TEXT fails `check_times` with the exact detail; `Sealed` opens under the same purpose and fails under another.

## STATUS hand-offs this task closes

WP-37 row has dependencies only. From STATE 7 (routed): P32/P47 and the W2-34 TODO (`Time` columns; with Task 14's `db check`), and W2-40's out-of-order migration check before the migrator lock.

## Review

A second, security-focused reviewer reads this task (`Sealed`, signed ids).

## Gates and report

Global Constraints of the wave plan apply: toolchain `0.0.23` first on `PATH`; no seam change other than the ones W3-12 and W3-21 list; no trap on a stored value; SQL values only as bound parameters, both dialects pinned; pending rule (no `// pending: WP-37` remains); commit by explicit paths, never push; name unlisted upstream symbols (P48). Gates 1 to 7. Report as in COMMON.md.
