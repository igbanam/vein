# WP-1B brief: Task 14: `vein.template` (WP-1B)

Branch `w1/wp-1b-template`, worktree `../blood-rails.worktrees/wp-1b-template`, cut from `wave-1` (trunk `wave-1`, prefix `w1`). Merged into `wave-1` with `--no-ff` by the lead.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (wave 1 conventions at the end of its rules).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 6.5, 9.4, 11.3, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 27, 5.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 1.
5. Your note `plans/wp/WP-1B.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |
| P61 | `vein.html.Builder` may gain private fields. `Builder.lit` is documented as "literal text of the template only". Hand-off to WP-2A: `vein check` flags `Builder.lit`, `begin` and `finish` outside `gen/` and `vein.*`, as it does `raw_trusted`. | The state machine needs more than a `Position`; another package cannot read a private field (design F18). | None. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from input; every parser has limits, a property test and a fuzz test; keyed cryptography only in `vein.crypto`; no package README; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

Starts after Task 4 has merged (it calls `vein.html.audit` and replays the builder).

**Files:**
- Modify: `pkg/vein/template/source.blood`, `compile.blood`
- Create: `pkg/vein/template/scan.blood` (template text into pieces), `emit.blood` (pieces into Blood source and the line map)
- Test: `pkg/vein/template/source_tests.blood`, `scan_tests.blood`, `compile_tests.blood`, `golden_tests.blood`, `fuzz_tests.blood`

**Interfaces:**
- Consumes: Task 4's `vein.html.audit(chunks: [str]) -> Vec<Issue>`, `begin`, `Builder.lit`, `Builder.val`, `Builder.finish`; `std.crypto.sha256` (an unkeyed digest).
- Produces: contracts 27 complete, and the private piece list the tests replay: `priv enum Piece { Lit { text: str, line: u64 }, Hole { expr: str, line: u64 }, Code { text: str, line: u64 } }`, `priv struct Parsed { params: str, needs: str, fails: str, pieces: Vec<Piece> }`, `priv fn scan(path: str, text: str) -> Parsed fails { Error }`. WP-2A's `vein views build` calls `compile`, `locate` and `digest`.

**Decisions:**
- `kind_of`: a path ending `.html.vein` is `Html`; `.text.vein` or `.md.vein` is `Text`; anything else is `BadName { path }`.
- `function_name`: the file's stem for `.html.vein` (`show`), the stem and `_text` or `_md` for the others. The stem is `[a-z][a-z0-9_]*`; anything else is `BadName`, so a file named `_form.html.vein` is refused and partials are named like any other template.
- A template lives in a folder: `posts/show.html.vein` goes to the unit `gen/views/posts.blood` with namespace `<app>.views.posts`; `admin/posts/index.html.vein` to `gen/views/admin/posts.blood` and `<app>.views.admin.posts`. A template directly under `app/views`, a folder name that is not `[a-z][a-z0-9_]*`, or two templates with the same function name in one folder is `BadName`.
- Scanning: `<%@ params(...) %>` must be the first thing in the file after white space, else `MissingParams`. `<%@ needs { ... } %>` and `<%@ fails { ... } %>` may follow it, each once, before any text; an unknown or repeated directive, or one after text, is `BadHeader { path, line }`. `<%=`, `<%#` and `<%` open a hole, a comment and code; `%>` closes them, except inside a Blood string or character literal within a hole or code tag. A tag still open at the end is `Unclosed { path, line }` with the line where it opened. `<%%` in text writes `<%`.
- A line holding only white space and one `<% %>`, `<%# %>` or `<%@ %>` tag writes nothing, its line end included. A `<%= %>` tag alone on a line keeps the line.
- Output is deterministic: units in path order, functions in template-path order, the same bytes for the same input.
- The generated function for an `Html` template, exactly (golden-tested):

```blood
/// Generated from app/views/posts/show.html.vein. Do not edit: change the template and run `vein views build`.
pub fn show(post: blog.Post, page: vein.view.Page) -> vein.html.Markup needs { vein.i18n.Catalog } {
    let b = vein.html.begin(1, 10)
    b.lit("<h1>")
    b.val(post.title)
    b.lit("</h1>\n")
    b.finish()
}
```

  `begin(holes, static_bytes)` gets the number of holes and the total literal bytes. Code pieces are copied as written between the calls, one piece per line. The `needs` and `fails` clauses appear only when the template has them.
- A `Text` template returns `str`: `let out: str = ""`, `out.push("...")` for text, and for a hole `let h = <expr>` on one line then `out.push("${h}")` on the next, inside a block so the name does not leak. Nothing is escaped.
- Each unit starts with a comment naming the tool and ends with one `pub const DIGEST_<NAME>: str = "<64 hex digits>"` per function, `<NAME>` being the function name in upper case and the value `digest(template text)`.
- `digest(text)` is the lower-case hex SHA-256 of the text.
- `Unit.map` is text, one line per generated line that came from a template: `<generated line>\t<template path>\t<template line>`, in rising order. `locate(map, n)` answers the entry for line `n`, or for the nearest earlier generated line inside the same function, and `None` for a line before the first entry or for a map it cannot read.
- For an `Html` template, `compile` joins the literal pieces in source order, calls `vein.html.audit`, and fails `UnsafeHole { path, line, position }` for the first issue, with the template line of that hole.
- Limits: a template larger than 1 MiB or with more than 10,000 pieces is `BadHeader { path, line: 0 }`.

- [ ] **Step 1: Write the failing name and scan tests**

```blood
test "the file name decides the kind and the function" {
    assert kind_of("posts/show.html.vein")? == .Html
    assert kind_of("mailers/welcome.text.vein")? == .Text
    assert kind_of("mailers/welcome.md.vein")? == .Text
    assert function_name("posts/show.html.vein")? == "show"
    assert function_name("mailers/welcome.text.vein")? == "welcome_text"
    assert function_name("mailers/welcome.md.vein")? == "welcome_md"
    for bad in ["posts/show.html", "posts/_form.html.vein", "posts/Show.html.vein", "posts/fn.html.vein", "posts/.html.vein", "show.erb"] {
        assert (try function_name(bad)).err() is .Some(.BadName { .. })
    }
}
test "a template splits into text, holes and code with their lines" {
    let p = scan("posts/index.html.vein", "<%@ params(posts: [blog.Post]) %>\n<ul>\n<% for p in posts { %>\n  <li><%= p.title %></li>\n<% } %>\n</ul>\n")?
    assert p.params == "posts: [blog.Post]"
    // pieces: Lit "<ul>\n" line 2; Code "for p in posts {" line 3; Lit "  <li>" line 4; Hole "p.title" line 4;
    //         Lit "</li>\n" line 4; Code "}" line 5; Lit "</ul>\n" line 6
    assert p.pieces.len() == 7
}
test "a tag closer inside a string does not close the tag" {
    let p = scan("a/b.html.vein", "<%@ params() %>\n<%= \"100%>x\" %>!")?
    // one Hole with expr "\"100%>x\"" and one Lit "!"
}
test "a doubled percent writes a literal tag opener" { ... "<%% not a tag %>" → Lit "<% not a tag %>" ... }
test "a comment tag leaves nothing behind" { ... }
test "a template without its params line is refused" { ... .Some(.MissingParams { .. }) ... }
test "an unknown, repeated or late directive is a bad header" { ... line numbers asserted ... }
test "a tag left open is reported at the line it opened" {
    assert (try scan("a/b.html.vein", "<%@ params() %>\nx\n<%= y")).err() is .Some(.Unclosed { line: 3, .. })
}
```

Run: `blood test pkg/vein/template/`. Expected: FAIL. Implement `source.blood` and `scan.blood`; run until PASS.

- [ ] **Step 2: Write the failing golden and compile tests**

```blood
test "an html template compiles to the documented function" {
    let units = compile("blog", [Source { path: "posts/show.html.vein", text: "<%@ params(post: blog.Post, page: vein.view.Page) %>\n<%@ needs { vein.i18n.Catalog } %>\n<h1><%= post.title %></h1>\n" }])?
    assert units.len() == 1
    assert units[0].path == "gen/views/posts.blood"
    assert units[0].blood.contains("namespace blog.views.posts")
    assert units[0].blood.contains(SHOW_FN)          // the function text from the Decisions list, exactly
    assert units[0].blood.contains("pub const DIGEST_SHOW: str = \"")
}
test "a text template builds a string without escaping" { ... golden text ... }
test "code between text is copied as written" { ... the index template above; golden text ... }
test "two folders make two units, in path order" { ... }
test "compiling twice gives the same bytes" { ... }
test "a hole in an unsafe position is refused with its template line" {
    let bad = "<%@ params(c: str) %>\n<p>ok</p>\n<p class=<%= c %>>x</p>\n"
    assert (try compile("blog", [Source { path: "posts/bad.html.vein", text: bad }])).err() is .Some(.UnsafeHole { line: 3, position: .AttrUnquoted, .. })
}
test "a hole inside script is refused" { ... position: .RawText ... }
test "a generated line maps back to its template line" {
    // for the show template: the line holding b.val(post.title) maps to ("posts/show.html.vein", 3)
    assert locate(units[0].map, line_of(units[0].blood, "b.val(post.title)")) == .Some(("posts/show.html.vein", 3))
    assert locate(units[0].map, 1) is .None
    assert locate("not a map", 5) is .None
}
test "the digest is the sha-256 of the template text" {
    assert digest("") == "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    assert digest("abc") == "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
}
test "two templates with one function name in a folder are refused" { ... posts/show.text.vein and posts/show_text.html.vein → .Some(.BadName { .. }) ... }
```

Run, expect FAIL, implement `emit.blood` and `compile.blood`, run until PASS.

- [ ] **Step 3: Prove the generated source compiles**

A unit test cannot compile its own output. Once: write the golden units from Step 2 (the `show`, the index and the text template) into a scratch package inside the worktree whose manifest depends on `vein.html` by path, add stub types for `blog.Post`, and run `blood check` and one test that calls each function and asserts its output (`<h1>a &lt; b</h1>\n` for a title of `a < b`). Record the commands and output in the WP note, then delete the scratch package. The lasting check is WP-2A's acceptance tool.

- [ ] **Step 4: Property and fuzz tests**

- Property (`seed: 18, trials: 300`), "compiling then rendering a template with text holes never changes the tag structure": draw 1 to 6 literal chunks from a pool of safe markup (`<p>`, `</p>`, `<a href="`, `">`, `</a>`, text) so every hole is in `Text` or `AttrValue`; build the template text with `<%= x %>` between them; `scan` it; replay the pieces through `vein.html.begin`, `lit` for each `Lit` and `val(s)` for each `Hole` with a drawn text `s`; assert the output holds exactly as many `<`, `>` and `"` bytes as the literal chunks do.
- Property: for any template text that scans, the `Lit` pieces joined equal the template with its tags and standalone lines removed.
- `fuzz: scan and compile never trap on arbitrary template text`; `fuzz: locate never traps on an arbitrary map`.

- [ ] **Step 5: Mutation check and gates**

Remove the `audit` call in `compile`: "a hole in an unsafe position is refused" must fail. Remove the string-literal rule in the scanner: "a tag closer inside a string" must fail. Record both. Run gates 1 to 7. Expected: all pass; `pending: 0` for `pkg/vein/template`.

```sh
git add -- pkg/vein/template plans/wp/WP-1B.md
git commit -m "feat(vein.template): template scanner, compiler, line map and digests (WP-1B)"
```
