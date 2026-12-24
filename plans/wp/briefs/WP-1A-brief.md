# WP-1A brief: Task 13: `vein.gen` plans (WP-1A)

Branch `w1/wp-1a-gen`, worktree `../blood-rails.worktrees/wp-1a-gen`, cut from `wave-1` (trunk `wave-1`, prefix `w1`). Merged into `wave-1` with `--no-ff` by the lead.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (wave 1 conventions at the end of its rules).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.16, 11.3, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 22, 3.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 1.
5. Your note `plans/wp/WP-1A.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from input; every parser has limits, a property test and a fuzz test; keyed cryptography only in `vein.crypto`; no package README; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

Starts after Task 2 has merged.

**Files:**
- Modify: `pkg/vein/gen/plan.blood`, `field.blood`
- Create: `pkg/vein/gen/names.blood` (`priv struct Names`), `reserved.blood` (the reserved-word list)
- Test: `pkg/vein/gen/plan_tests.blood`, `field_tests.blood`, `names_tests.blood`

**Interfaces:**
- Consumes: Task 2's `underscore`, `camelize`, `pluralize`, `humanize`.
- Produces: `apply_edit(text, edit) -> str fails { Error }`, `Field.parse(text) -> Field fails { Error }`, and for WP-2A, private to the package:
  - `priv struct Names { type_name: str, singular: str, plural: str, human: str, human_plural: str, service: str, route: str }`
  - `priv fn Names.of(name: str) -> Names fails { Error }` (`BlogPost` or `blog_post` gives `BlogPost`, `blog_post`, `blog_posts`, `Blog post`, `Blog posts`, `BlogPosts`, `/blog_posts`)
  - `priv fn app_name(name: str) -> str fails { Error }` (the package name of a new app)
  - `priv fn is_reserved(word: str) -> bool`
  - `priv fn Plan.empty() -> Plan`, `priv fn Plan.merge(mut into: Plan, move other: Plan) fails { Error }`

**Decisions:**
- `apply_edit`: the anchor is a line whose trimmed text equals `edit.anchor`. No such line is `AnchorMissing { path, anchor }`; more than one is `Conflict { path }`. Each line of `edit.insert` is written before the anchor line with the anchor line's indentation. If those lines already stand directly above the anchor, the text is returned unchanged, so applying an edit twice equals applying it once. The file's line ending (LF or CRLF, taken from the anchor line) is used for the inserted lines.
- `Field.parse`: `name:kind`, with `?` after the kind for a nullable field. The name is `[a-z][a-z0-9_]*`, at most 63 bytes, not a reserved word, and not `id`, `created_at`, `updated_at` or `lock_version`. Kinds: `str i32 i64 bool f64 decimal time date bytes json references`. `references` sets `references: .Some(name)`; the generator names the column `<name>_id`. Anything else is `BadField { text }`.
- A model or controller name is ASCII letters, digits and `_`, starts with a letter, and neither its type name nor its snake form is a reserved word or one of `Option Vec Map Set Result Self str bool`. Anything else is `BadName { name }`. A name is used as given; it is not singularised.
- An app name becomes a package name: lower-case letters, digits and `_`, starting with a letter, at most 40 bytes, not reserved, and not `vein`, `std`, `test` or `app`.
- `Plan.merge`: a file path already present with the same contents is kept once; with different contents it is `Conflict { path }`. Edits and notes append; an edit equal to one already present is kept once.
- The reserved-word list is taken from the compiler, not from memory: Step 1 below.

- [ ] **Step 1: Build the reserved-word list from the compiler**

For each candidate, write a scratch file `namespace scratch` with `pub fn f(<word>: i64) {}` inside the worktree, run `blood check` on it, and keep the word when the check is refused with `syntax_error`. Candidates: `namespace region test from fn let pub priv struct enum trait impl layer service shareable provide needs fails fail try catch match if else for while loop in is return break continue move mut view const type where use as defer errdefer assert requires ensures bundle default linear true false self Self extern fork simd buf with and or not spec model`. Write the kept words into `reserved.blood` as data, sorted, and the table of results into the WP note. Delete the scratch files.

- [ ] **Step 2: Write the failing tests**

```blood
test "an edit goes in before its anchor, with the anchor's indentation" {
    let text = "service Site {\n    // vein:mounts\n}\n"
    let edit = Edit { path: "app/site.blood", anchor: "// vein:mounts", insert: "@http.mount(\"/posts\")\nfn posts() -> Posts" }
    assert apply_edit(text, edit)? == "service Site {\n    @http.mount(\"/posts\")\n    fn posts() -> Posts\n    // vein:mounts\n}\n"
}
test "applying an edit twice changes nothing the second time" {
    let once = apply_edit(text, edit)?
    assert apply_edit(once, edit)? == once
}
test "a missing anchor and a repeated anchor are refused" { ... .Some(.AnchorMissing { .. }); .Some(.Conflict { .. }) ... }
test "a file with windows line endings keeps them" { ... }
test "a field reads its name, kind and whether it may be empty" {
    let f = Field.parse("title:str")?
    assert f.name == "title"
    assert f.kind == "str"
    assert f.nullable == false
    assert f.references is .None
    assert Field.parse("bio:str?")?.nullable == true
    assert Field.parse("author:references")?.references == .Some("author")
}
test "a field the generator cannot write is refused" {
    for bad in ["", "title", ":str", "title:", "title:string", "Title:str", "1st:str", "id:i64", "created_at:time", "fn:str", "a b:str", "title:str:extra", "ti-tle:str", "été:str"] {
        assert (try Field.parse(bad)).err() is .Some(.BadField { .. })
    }
}
test "a name gives every form a generator needs" {
    let n = Names.of("BlogPost")?
    assert n.type_name == "BlogPost"
    assert n.singular == "blog_post"
    assert n.plural == "blog_posts"
    assert n.human == "Blog post"
    assert n.human_plural == "Blog posts"
    assert n.service == "BlogPosts"
    assert n.route == "/blog_posts"
    assert Names.of("blog_post")?.type_name == "BlogPost"
    assert Names.of("Person")?.plural == "people"
}
test "a name that cannot be a type is refused" {
    for bad in ["", "1Post", "blog-post", "Blog Post", "Option", "fn", "Été", "a/b", "post!"] {
        assert (try Names.of(bad)).err() is .Some(.BadName { .. })
    }
}
test "an app name becomes a package name or is refused" { ... app_name("my_blog")? == "my_blog" ... }
test "merging plans keeps one copy of the same file and refuses two versions" { ... }
```

For the app-name test: `app_name` refuses upper-case letters; assert `"Blog"`, `"vein"`, `"std"`, `"2fast"`, `""`, `"my-blog"` are each `BadName`. Run: `blood test pkg/vein/gen/`. Expected: FAIL.

- [ ] **Step 3: Implement `plan.blood`, `field.blood`, `names.blood`; run until every test passes**

- [ ] **Step 4: Property and fuzz tests**

- Property (`seed: 17, trials: 300`): for any text holding exactly one anchor line and any insert text, `apply_edit(apply_edit(t, e), e) == apply_edit(t, e)`, and the result with the inserted lines removed equals `t`.
- `fuzz: Field.parse, Names.of and apply_edit never trap`.

- [ ] **Step 5: Gates and commit**

Run gates 1 to 6. Expected: all pass; no `// pending: WP-1A` remains; the generator bodies keep their WP-2A and WP-38 markers.

```sh
git add -- pkg/vein/gen/plan.blood pkg/vein/gen/field.blood pkg/vein/gen/names.blood pkg/vein/gen/reserved.blood pkg/vein/gen/plan_tests.blood pkg/vein/gen/field_tests.blood pkg/vein/gen/names_tests.blood plans/wp/WP-1A.md
git commit -m "feat(vein.gen): anchored edits, field parsing and naming for generators (WP-1A)"
```
