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

Kept (26, sorted by byte): `Self break const continue else ensures enum false fn for if let loop
match move mut namespace priv region requires return self struct test true while`.

## Rulings

- Ruling: each private companion the Interfaces block names (`Names.of`, `Plan.empty`,
  `Plan.merge`) is kept, delegating to a free private function of the same meaning
  (`names_of`, `plan_empty`, `plan_merge`); tests and other files call the free function, and an
  in-file check (`check_names_companion`, `companions_agree`) proves the companion agrees — on
  0.0.22 a `priv fn Type.method` is callable only from its own file (probed: a sibling test file
  gets `trait_impl`), so the brief's `Names.of(...)` test lines are written `names_of(...)` —
  WP-2A calls the free functions from `generators/`; if the limit is lifted the free functions
  can fold into the companions.
- Ruling: the brief's multi-assert test blocks are split into one sentence per fact, with the
  brief's names, inputs and expected values unchanged — COMMON.md "one `assert` per fact" — none.
- Ruling: a model or controller name is at most 63 bytes (the field-name limit) — every parser
  of untrusted input has an explicit limit and the brief named none for this one — a longer name
  is `BadName`.
- Ruling: `type_name` is `camelize(name)` and `singular` is `underscore(type_name)`, so
  `HTMLParser` keeps its type name and gets `html_parser`, and a name with `__` collapses
  (`a__b` gives `AB` and `ab`) — `camelize` leaves an already-camel name as given (Rails does the
  same) and `singular` must name the same type the generator declares — a user who wanted
  `a__b` kept gets `ab`.
- Ruling: in `apply_edit`, one trailing LF of `edit.insert` adds no line, an empty insert returns
  the text unchanged, a CR at the end of an insert line is dropped (the anchor line's ending is
  used), and a blank insert line gets no indentation — generators write inserts with or without a
  final newline and must not leave trailing blanks — an insert that wanted a blank last line
  writes it as `"x\n\n"`.
- Ruling: an insert holding a line whose trimmed text is the anchor is `Conflict { path }` —
  after such an insert the file has two anchors and every later edit at that anchor fails, and
  the twice-equals-once property cannot hold — none for the anchors in contracts 23.
- Ruling: `Plan.merge` compares a file's contents and `executable`; the same path with another
  mode is `Conflict`. It checks every file before changing anything, so a refused merge leaves
  `into` as it was, and duplicates inside `other` are also kept once. Notes are never
  de-duplicated — the brief says notes append — a caller that merges one plan twice gets its
  notes twice.
- Ruling: `?` is the last byte of a field and appears once (`title:str??`, `title:?` and
  `title?:str` are `BadField`) — the brief's grammar is `name:kind?` — none.
- Ruling: the reserved list is exactly the 26 words the compiler refuses as a parameter name;
  words it accepts there (`type`, `try`, `pub`, `model`, `fail`, `in`, `is`, ...) are not
  reserved, so `type:str` is a valid field — the brief takes the list from the compiler, not from
  memory — a word accepted as a parameter but refused as a struct field or type name slips
  through `Field.parse` or `names_of`; WP-2A's golden tests compile generated code and would
  show it.
- Ruling: `apply_edit` has no size limit — its text is the developer's own file, read by the
  `vein` binary, never request data; the work is linear in the text and the fuzz test shows it
  never traps — a huge file is edited slowly rather than refused.

## Gate 5

The `fuzz:` test cannot run under `BLOOD_RT_SCRUB=1 BLOOD_RT_NOCACHE=1 blood test --release`
(`allocator checks require native execution`: tape tests run on the VM). This is the friction
WP-11 recorded in `plans/upstream.md` on the trunk; the other 57 tests run and pass under the
allocator checks.

## Final fix wave (FB)

### `apply_edit` once across interleaved edits

Before, the block counted as present only when it stood directly above the anchor, so insert A,
then insert B at the same anchor, then re-apply A added A a second time (interleaved
generators). Rule chosen: the block is present when its lines stand together, in order, anywhere
in the anchor's block. The anchor's block is the lines above the anchor up to (not including)
the nearest non-blank line whose indentation does not start with the anchor's, or the start of
the file. Every edit at an anchor inserts inside that block (its lines carry the anchor's
indentation or are blank), so every earlier insert at the anchor is still inside it.

Ruling: the window is the anchor's indentation block, not "lines earlier edits produced" — the
text does not record which lines an edit wrote, and the block contains all of them — cost if
wrong: a block that a person wrote by hand inside the same block counts as present and is not
inserted again (idempotence over duplication); for an anchor at column 0 the window is the whole
file above it.

Tests: the interleaved case (one line and several lines with a blank line), a block whose lines
are split up (inserted again), an identical line in another `service` (does not count). Gate 7:
going back to "directly above" fails the two interleaved tests; making the window the whole
file fails the "outside the anchor's block" test.

### Deferred minors

- A CRLF file whose anchor is the last line with no newline: the inserted lines take CR from the
  line before the anchor (`line_ending`).
- `edit.anchor` is trimmed before matching; an anchor that is empty once trimmed is
  `AnchorMissing` (it would otherwise match every blank line).

### Reserved words: `let` names

Checked again at 0.0.22 in a scratch workspace (deleted afterwards): `let <w> = 1` and
`pub fn f(<w>: i64) -> i64 { 1 }` for the 64 lexer words plus `Self`, with
`blood check --all-errors`. Refused as a `let` name but accepted as a parameter: `is`,
`provide`, `try`. Refused in both positions but missing from the first list: `recur`. All four
are added (30 words). `true`/`false` parse as `let` patterns (refused later as
`untyped_literal`) and were already reserved. `Self` was not refused as a parameter in this run;
it stays reserved because a type or field named `Self` cannot work.

Ruling: the reserved list is the words 0.0.22 refuses as a parameter name or a `let` name —
generated code binds field names in both positions — cost if wrong: a field named `try`, `is`,
`provide` or `recur` that once passed is now `BadField`.
