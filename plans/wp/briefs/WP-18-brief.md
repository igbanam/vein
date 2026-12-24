# WP-18 brief: Task 11: `vein.model` (WP-18)

Branch `w1/wp-18-model`, worktree `../blood-rails.worktrees/wp-18-model`, cut from `wave-1` (trunk `wave-1`, prefix `w1`). Merged into `wave-1` with `--no-ff` by the lead.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (wave 1 conventions at the end of its rules).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.6, 11.3, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 10 (and 3 for the `vein.inflect` calls).
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 1.
5. The kept probe `tools/vein-upstream/probes/custom_derive/`.
6. The kept probe `tools/vein-upstream/probes/derive_calls_pure_fn/`.
7. The kept probe `tools/vein-upstream/probes/derive_emits_fn_with_needs/`.
8. Your note `plans/wp/WP-18.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |
| P60 | `vein.model.ValidateAttrs` gains `pub with: str = ""`: the path of a function `fn(value: FieldType, field: str, mut errors: Errors)`. | Design 9.6 promises `with:`; the field was only a comment. `with` is accepted as a field name on 0.0.22 (probed). | The attribute is renamed. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from input; every parser has limits, a property test and a fuzz test; keyed cryptography only in `vein.crypto`; no package README; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

Starts after Task 2 has merged (the `Named` deriver calls `vein.inflect`).

**Files:**
- Modify: `pkg/vein/model/kind.blood`, `issues.blood`, `checks.blood`, `validate.blood`, `fields.blood`, `named.blood`, `contract_tests.blood` (delete the test-only trait impls; a derived test type replaces them)
- Test: `pkg/vein/model/errors_tests.blood`, `checks_tests.blood`, `derive_tests.blood`

**Interfaces:**
- Consumes: `vein.inflect.underscore`, `pluralize`, `humanize`; `regex.Matcher.compile(pattern, options) -> Matcher fails { Refused }`, `Matcher.matches(m, s) -> bool`; `std.meta` as the kept probes use it (`tools/vein-upstream/probes/custom_derive`, `derive_calls_pure_fn`, `derive_emits_fn_with_needs`): `def_info`, `builder`, `str_lit`, `emit`, `ImplFn`, `DerivePlan.Refuse`.
- Produces: contracts 10 complete. WP-20 and WP-25 use `Errors`, `Validate`, `Fields`, `Named`.

**Decisions:**
- `Kind.key`: `errors.blank`, `errors.too_short`, `errors.too_long`, `errors.invalid`, `errors.taken`, `errors.not_in_list`, `errors.out_of_range`, `errors.mismatch`; `Custom { key }` answers `key`. WP-25 and locale files depend on these exact names.
- `Errors.insert` appends; the order of issues is the order of insertion. `Errors.on(field)` answers that field's kinds in order.
- Checks, each adding at most one issue: `presence`: empty or only white space is `Blank`. `length`: counts characters, not bytes; fewer than `min` is `TooShort { min }`, else more than `max` is `TooLong { max }`. `format`: no match is `Invalid`. `one_of`: absent from the list is `NotInList`. `range`: outside `lo..=hi` is `OutOfRange`. `matches`: unequal is `Mismatch`.
- `check(x)` runs `validate` on fresh `Errors` and fails `Invalid` when any issue was added.
- `@derive(vein.model.Validate)` reads `@vein.model.Validate(...)` on fields, in declaration order, and for each field emits its checks in this order: `presence`, `min`/`max`, `format`, `one_of`, `with`.
  - `str` fields: `min` and `max` are lengths (an unset one is 0 or `u64.MAX`). Integer fields: `min` and `max` are a range (an unset one is the type's limit). `format` and `one_of` are for `str` only.
  - `Option<T>` fields: `presence` adds `Blank` for `None`; every other check is skipped for `None`.
  - `with: "path.to.fn"` emits a call `path.to.fn(x.field, "field", mut errors)`.
  - The deriver refuses, naming the field: a check on a field type it does not support; `min > max`; `format` or `one_of` on a non-`str` field; an empty `one_of` entry.
- `format` patterns: first try compiling the pattern inside the deriver. If that runs within the `@budget`, a pattern that does not compile refuses the derive with the compiler's reason. If it cannot run there, the emitted code compiles the pattern on each `validate` call, and a pattern that fails to compile adds `Invalid` for every value. Record which path was taken in the WP note.
- `@derive(vein.model.Fields)`: `field_names()` lists, in declaration order, the fields of type `str`, `bool`, an integer type, `f64`, or `Option` of one of those. `field_text` answers `Some` text for those (`None` values as `""`, `bool` as `true` or `false`) and `None` for any other name. Other fields are left out of both.
- `@derive(vein.model.Named)`: `singular` is `underscore(type name)`; `plural` is `pluralize(singular)`; `param_key` is `singular`; `human` is `humanize(singular)`. A non-empty `singular` or `plural` attribute replaces the computed one.

- [ ] **Step 1: Write the failing `Errors` and check tests**

```blood
test "each kind has its translation key" {
    assert Kind.Blank.key() == "errors.blank"
    assert Kind.TooShort { min: 3 }.key() == "errors.too_short"
    assert Kind.TooLong { max: 9 }.key() == "errors.too_long"
    assert Kind.Invalid.key() == "errors.invalid"
    assert Kind.Taken.key() == "errors.taken"
    assert Kind.NotInList.key() == "errors.not_in_list"
    assert Kind.OutOfRange.key() == "errors.out_of_range"
    assert Kind.Mismatch.key() == "errors.mismatch"
    assert Kind.Custom { key: "errors.too_spicy" }.key() == "errors.too_spicy"
}
test "issues are kept in the order they were found" { ... insert title Blank, body TooLong, title Invalid; on("title").len() == 2; items()[1].field == "body" ... }
test "presence refuses empty and blank text" { ... "", "  \t\n" → one issue each; "x" → none ... }
test "length counts characters, not bytes" {
    let e = Errors.new()
    e.length("name", "naïve", 5, 5)
    assert e.is_empty()
    e.length("name", "ab", 3, 9)
    assert e.on("name").len() == 1
    assert e.on("name")[0] is .TooShort { min: 3 }
}
test "a check adds at most one issue" { ... length on a value that is both wrong ways cannot happen; presence then length add one each ... }
test "format, one_of, range and matches each report their kind" { ... .Invalid, .NotInList, .OutOfRange (lo and hi inclusive), .Mismatch ... }
```

Run: `blood test pkg/vein/model/`. Expected: FAIL. Implement `kind.blood`, `issues.blood`, `checks.blood`, `check`; run until PASS.

- [ ] **Step 2: Write the failing derive tests**

```blood
@derive(vein.model.Validate, vein.model.Fields, vein.model.Named)
priv struct BlogPost {
    @vein.model.Validate(presence: true, max: 10)
    pub title: str
    @vein.model.Validate(one_of: "draft,published")
    pub state: str
    @vein.model.Validate(min: 0, max: 5)
    pub stars: i64
    @vein.model.Validate(presence: true)
    pub author: Option<str>
    @vein.model.Validate(format: "^[a-z0-9-]+$", with: "vein.model.no_double_dash")
    pub slug: str
    pub published: bool
    pub tags: Vec<str>
}
priv fn no_double_dash(value: str, field: str, mut errors: Errors) {
    if value.contains("--") { errors.insert(field, .Custom { key: "errors.double_dash" }) }
}

test "a valid value passes its derived checks" { ... check(valid)? ... }
test "each broken rule reports its field and kind, in field order" {
    let bad = BlogPost { title: "", state: "deleted", stars: 6, author: .None, slug: "A--b", published: false, tags: [] }
    let errors = Errors.new()
    Validate.validate(bad, mut errors)
    // title Blank; state NotInList; stars OutOfRange; author Blank; slug Invalid; slug Custom{errors.double_dash}
    assert errors.items().len() == 6
    assert errors.items()[0].field == "title"
    assert errors.items()[5].field == "slug"
}
test "a missing optional value skips every check but presence" { ... }
test "the derived fields are the ones with a text form" {
    assert Fields.field_names<BlogPost>() == ["title", "state", "stars", "author", "slug", "published"]
    assert Fields.field_text(post, "stars") == .Some("3")
    assert Fields.field_text(post, "author") == .Some("")      // author: .None
    assert Fields.field_text(post, "published") == .Some("true")
    assert Fields.field_text(post, "tags") is .None
    assert Fields.field_text(post, "nope") is .None
}
test "the derived names come from the type name" {
    assert Named.singular<BlogPost>() == "blog_post"
    assert Named.plural<BlogPost>() == "blog_posts"
    assert Named.param_key<BlogPost>() == "blog_post"
    assert Named.human<BlogPost>() == "Blog post"
}
test "name attributes replace the computed names" { ... @vein.model.Named(singular: "entry", plural: "entries") ... }
```

Run: `blood test pkg/vein/model/derive_tests.blood`. Expected: refused with the reason `pending: WP-18`.

- [ ] **Step 3: Implement the three derivers; run until every test passes**

Follow the kept probes for the `std.meta` calls. Each deriver keeps `@budget(max_steps: 500000)`; raise it only with a ledger line saying why.

- [ ] **Step 4: Prove the refusals**

A derive that is refused cannot sit in a passing test file. For each refusal in the Decisions list, write the offending type in a scratch file inside the worktree, run `blood check` on it, copy the refusal text into the WP note, and delete the file. Expected text contains the field name and the reason.

- [ ] **Step 5: Gates and commit**

Run gates 1, 2, 3 and 6. Expected: all pass; `pending: 0` for `pkg/vein/model`. Report the `regex` and `std.meta` symbols used under "Upstream symbols".

```sh
git add -- pkg/vein/model plans/wp/WP-18.md
git commit -m "feat(vein.model): errors, checks, and the Validate, Fields and Named derives (WP-18)"
```
