# WP-12 brief: Task 4: `vein.html` (WP-12)

Branch `w1/wp-12-html`, worktree `../blood-rails.worktrees/wp-12-html`, cut from `wave-1` (trunk `wave-1`, prefix `w1`). Merged into `wave-1` with `--no-ff` by the lead.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (wave 1 conventions at the end of its rules).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.4, 11.3, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 5.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 1.
5. Your note `plans/wp/WP-12.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |
| P61 | `vein.html.Builder` may gain private fields. `Builder.lit` is documented as "literal text of the template only". Hand-off to WP-2A: `vein check` flags `Builder.lit`, `begin` and `finish` outside `gen/` and `vein.*`, as it does `raw_trusted`. | The state machine needs more than a `Position`; another package cannot read a private field (design F18). | None. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from input; every parser has limits, a property test and a fuzz test; keyed cryptography only in `vein.crypto`; no package README; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

**Files:**
- Modify: `pkg/vein/html/builder.blood`, `holes.blood`, `markup.blood`
- Create: `pkg/vein/html/scan.blood` (the position state machine shared by the builder and `audit`), `url.blood` (the URL-attribute rule)
- Test: `pkg/vein/html/builder_tests.blood`, `audit_tests.blood`, `conformance/positions_tests.blood`, `fuzz_tests.blood`

**Interfaces:**
- Consumes: nothing.
- Produces: contracts 5 complete: a `Builder` that tracks its `Position`; `audit(chunks: [str]) -> Vec<Issue>`. Task 14 calls `audit` and replays `begin`, `Builder.lit`, `Builder.val`, `Builder.finish`.

**Decisions:**
- One private scanner advances over literal text and is used by both `Builder.lit` and `audit`, so the two can never disagree.
- Positions: `Text` between tags; `Tag` after `<name` and between attributes; `AttrName` while a name is being read; `AttrValue { url }` inside a double-quoted value; `AttrUnquoted` after `=` when the value does not start with `"`, including a single-quoted value; `RawText` inside `script`, `style` and comments. `textarea` and `title` content is `Text`.
- A hole is written only in `Text` and `AttrValue`. Anywhere else nothing is written and `refused` goes up by one.
- In `Text`, `str` and numbers are escaped and `Markup` is copied. In `AttrValue` everything is escaped, `Markup` included.
- `url` is true for `href`, `src`, `action`, `formaction`, `poster`, `cite`, `data`, `background`, `ping`, `manifest` and `xlink:href`, compared without case. When a hole is the first thing in such a value, its text, after dropping leading white space and control bytes, must have no scheme (no `:` before the first `/`, `?` or `#`) or the scheme `http`, `https` or `mailto` without regard to case; otherwise nothing is written and `refused` goes up. A hole that follows literal text in the value is only escaped.
- `audit` returns one `Issue` per hole whose position is not `Text` or `AttrValue`; `at` is the byte offset of the hole in the chunks joined together. `chunks.len()` is the number of holes plus one.
- `Builder.lit` keeps its signature and gains the doc comment "literal text of the template only: it is written without escaping" (P61). Write the WP-2A hand-off line in the WP note.

- [ ] **Step 1: Write the failing builder tests**

```blood
test "text in an attribute value cannot close the attribute" {
    let v = "\" onmouseover=\"x"
    assert vein.html"<a title=\"${v}\">t</a>".as_str() == "<a title=\"&quot; onmouseover=&quot;x\">t</a>"
}
test "markup in an attribute value is escaped" {
    let m = Markup.raw_trusted("<b>")
    assert vein.html"<p title=\"${m}\">x</p>".as_str() == "<p title=\"&lt;b&gt;\">x</p>"
}
test "markup in element text is kept" {
    let m = Markup.raw_trusted("<b>x</b>")
    assert vein.html"<p>${m}</p>".as_str() == "<p><b>x</b></p>"
}
test "a hole in a tag name writes nothing" {
    let n = "script"
    assert vein.html"<${n}>x".as_str() == "<>x"
}
test "a hole in an attribute name writes nothing" {
    let n = "onclick"
    assert vein.html"<p ${n}=\"x\">y</p>".as_str() == "<p =\"x\">y</p>"
}
test "a hole in an unquoted or single-quoted value writes nothing" {
    let c = "a onclick=x"
    assert vein.html"<p class=${c}>y</p>".as_str() == "<p class=>y</p>"
    assert vein.html"<p class='${c}'>y</p>".as_str() == "<p class=''>y</p>"
}
test "a hole inside script, style or a comment writes nothing" {
    let s = "alert(1)"
    assert vein.html"<script>${s}</script>".as_str() == "<script></script>"
    assert vein.html"<style>${s}</style>".as_str() == "<style></style>"
    assert vein.html"<!-- ${s} -->".as_str() == "<!--  -->"
}
test "text after a script element is text again" {
    let s = "<i>"
    assert vein.html"<script>x</script><p>${s}</p>".as_str() == "<script>x</script><p>&lt;i&gt;</p>"
}
test "a script url in a link writes nothing" {
    let u = "javascript:alert(1)"
    assert vein.html"<a href=\"${u}\">t</a>".as_str() == "<a href=\"\">t</a>"
    let spaced = " \tJaVaScRiPt:alert(1)"
    assert vein.html"<a href=\"${spaced}\">t</a>".as_str() == "<a href=\"\">t</a>"
}
test "relative, http, https and mailto urls are written" {
    for u in ["/posts/1", "posts?page=2", "#top", "http://a.example/", "HTTPS://a.example/", "mailto:a@b.example"] {
        assert vein.html"<a href=\"${u}\">t</a>".as_str().contains(u)
    }
}
test "a hole after a literal url prefix is escaped, not checked" {
    let id = "a:b\"c"
    assert vein.html"<a href=\"/posts/${id}\">t</a>".as_str() == "<a href=\"/posts/a:b&quot;c\">t</a>"
}
test "a refused hole is counted" {
    let b = begin(1, 8)
    b.lit("<p class=")
    b.val("x")
    assert b.refused == 1
    let _ = b.finish()
}
```

Run: `blood test pkg/vein/html/builder_tests.blood`
Expected: FAIL (the minimal builder writes every hole).

- [ ] **Step 2: Implement `scan.blood`, `url.blood` and the builder; remove the four `// partial: WP-12` comments; run until Step 1 passes**

Confirm the ledger's WP-02 note still holds: a `view str` hole (`m.as_str()`) is accepted by the `str` impl. Keep the existing test "every listed hole type renders as element text" passing.

- [ ] **Step 3: Write the failing audit tests and the positions table**

```blood
test "a safe template has no issues" {
    assert audit(["<a href=\"", "\" title=\"", "\">", "</a>"]).is_empty()
}
test "an unquoted attribute hole is reported where it sits" {
    let issues = audit(["<p class=", ">x</p>"])
    assert issues.len() == 1
    assert issues[0].at == 9
    assert issues[0].position == .AttrUnquoted
}
test "the audit and the builder agree on every row of the table" { ... }
```

`conformance/positions_tests.blood`: rows of (literal text before the hole, expected `Position`), at least: `"<p>"` Text; `"<"` Tag; `"<p"` Tag; `"<p "` Tag; `"<p cl"` AttrName; `"<p class=\""` AttrValue{url: false}; `"<a href=\""` AttrValue{url: true}; `"<a HREF=\""` AttrValue{url: true}; `"<a href=\"/x/"` AttrValue{url: true}; `"<p class="` AttrUnquoted; `"<p class='"` AttrUnquoted; `"<script>"` RawText; `"<style>"` RawText; `"<!--"` RawText; `"<script>x</script>"` Text; `"<textarea>"` Text; `"<title>"` Text; `"<p class=\"a\">"` Text; `"<p data-x=\"1\" "` Tag; `"<img src=\"a\" alt=\""` AttrValue{url: false}; `"a > b"` Text; `"<br/>"` Text.

- [ ] **Step 4: Implement `audit`; run until Steps 1 and 3 pass**

- [ ] **Step 5: Property and fuzz tests**

- Property (`verify.property(seed: 12, trials: 500)`): for any text `s` up to 64 bytes, `vein.html"<p title=\"${s}\">${s}</p>"` contains exactly two `<`, two `>` and two `"` bytes. This is the "no `str` hole can change the tag structure" guarantee.
- Property: for any `s`, `escape(s)` contains none of `< > " '` and no `&` that is not the start of one of the five entities.
- `fuzz: the scanner never traps and the builder keeps every literal byte in order` (draw 1 to 6 literal chunks of arbitrary bytes turned into text; fill every hole with a drawn text; assert each chunk appears in the output in order).

- [ ] **Step 6: Mutation checks (gate 7)**

Remove the position check in `Builder.val` ("a hole in a tag name writes nothing" fails); remove the URL rule ("a script url in a link writes nothing" fails); make `Markup` skip escaping in `AttrValue` ("markup in an attribute value is escaped" fails); remove `'"'` from `push_escaped` ("text in an attribute value cannot close the attribute" fails). Record each.

- [ ] **Step 7: Gates and commit**

Run gates 1 to 7; gate 6 matters here because `examples/blog` renders through this builder. Expected: all pass; `pending: 0` for `pkg/vein/html`.

```sh
git add -- pkg/vein/html plans/wp/WP-12.md
git commit -m "feat(vein.html): position-aware builder, url rule and audit (WP-12)"
```
