# WP-1A: `vein.gen` plans

Wave 1, Task 13. Branch `w1/wp-1a-gen`. Seam: contracts 22 (anchors: contracts 23). Design 9.16.

## Read

- `AGENTS.md`, `plans/wp/briefs/COMMON.md`, `plans/wp/briefs/WP-1A-brief.md`, the Task 13 brief.
- Design 9.16 (`vein.gen` is pure: a spec in, files and anchored edits out), 11.3, section 5.
- Contracts 22 (the seam) and 23 (the anchor comments generators insert before).

## Scope

The pieces every generator needs: `apply_edit`, `Field.parse`, the private `Names`, `app_name`,
`is_reserved`, `Plan.empty` and `Plan.merge`. Every generator body keeps its `// pending: WP-2A`
or `// pending: WP-38` marker.

## Decisions (from the brief)

- `apply_edit`: the anchor is the one line whose trimmed text equals `edit.anchor`; none is
  `AnchorMissing`, more than one is `Conflict`. Inserted lines take the anchor line's indentation
  and line ending; lines already standing directly above the anchor make the call a no-op.
- `Field.parse`: `name:kind[?]`; name `[a-z][a-z0-9_]*`, at most 63 bytes, not reserved, not
  `id created_at updated_at lock_version`; kinds `str i32 i64 bool f64 decimal time date bytes
  json references`.
- A model or controller name: ASCII letters, digits, `_`, starting with a letter; neither the
  type name nor the snake form is reserved or one of `Option Vec Map Set Result Self str bool`.
  Not singularised.
- An app name: `[a-z][a-z0-9_]*`, at most 40 bytes, not reserved, not `vein std test app`.
- `Plan.merge`: same path and contents kept once, different contents `Conflict`; edits and notes
  append, an equal edit kept once.

## Reserved words (Step 1)

Each candidate was checked as `pub fn f(<word>: i64) {}` in a scratch package
(`namespace scratch`) with `blood check` at 0.0.22; a word is kept when the check is refused with
`syntax_error`. The scratch package was deleted afterwards.

| Word | Result | Word | Result | Word | Result |
|---|---|---|---|---|---|
| `namespace` | refused | `region` | refused | `test` | refused |
| `from` | ok | `fn` | refused | `let` | refused |
| `pub` | ok | `priv` | refused | `struct` | refused |
| `enum` | refused | `trait` | ok | `impl` | ok |
| `layer` | ok | `service` | ok | `shareable` | ok |
| `provide` | ok | `needs` | ok | `fails` | ok |
| `fail` | ok | `try` | ok | `catch` | ok |
| `match` | refused | `if` | refused | `else` | refused |
| `for` | refused | `while` | refused | `loop` | refused |
| `in` | ok | `is` | ok | `return` | refused |
| `break` | refused | `continue` | refused | `move` | refused |
| `mut` | refused | `view` | ok | `const` | refused |
| `type` | ok | `where` | ok | `use` | ok |
| `as` | ok | `defer` | ok | `errdefer` | ok |
| `assert` | ok | `requires` | refused | `ensures` | refused |
| `bundle` | ok | `default` | ok | `linear` | ok |
| `true` | refused | `false` | refused | `self` | refused |
| `Self` | refused | `extern` | ok | `fork` | ok |
| `simd` | ok | `buf` | ok | `with` | ok |
| `and` | ok | `or` | ok | `not` | ok |
| `spec` | ok | `model` | ok | | |

Kept (26, sorted by byte): `Self break const continue else enum ensures false fn for if let loop
match move mut namespace priv region requires return self struct test true while`.

## Rulings

(added as they are made)
