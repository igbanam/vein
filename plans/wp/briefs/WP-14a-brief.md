# WP-14a brief: Task 6: `vein.dom` parser, selectors and serializer (WP-14a)

Branch `w1/wp-14a-dom`, worktree `../blood-rails.worktrees/wp-14a-dom`, cut from `wave-1` (trunk `wave-1`, prefix `w1`). Merged into `wave-1` with `--no-ff` by the lead.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (wave 1 conventions at the end of its rules).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.14, 11.3, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 7.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 1.
5. Your note `plans/wp/WP-14a.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |
| P62 | WP-14 (`vein.dom`) is cut in two: the parser, selectors and serializer (Task 6), then the sanitiser (Task 7). `vein.html` joins the packages that get a second, security-focused reviewer. | The sanitiser is the security boundary and deserves a review that is not buried in a parser diff. | One extra merge. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from input; every parser has limits, a property test and a fuzz test; keyed cryptography only in `vein.crypto`; no package README; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

**Files:**
- Modify: `pkg/vein/dom/document.blood`
- Create: `pkg/vein/dom/tokenizer.blood`, `tree.blood`, `entities.blood` (the named character references as data), `selector.blood`, `serialize.blood`
- Test: `pkg/vein/dom/parse_tests.blood`, `selector_tests.blood`, `serialize_tests.blood`, `conformance/trees_tests.blood`, `fuzz_tests.blood`

**Interfaces:**
- Consumes: nothing beyond `std`.
- Produces: `parse`, `parse_fragment`, `Document.select`, `Document.text`, `Document.attr`, `Document.to_html`, and for Task 7 these private items in the same package: `priv fn Document.root(d) -> NodeId`, `priv fn Document.children(d, node) -> Vec<NodeId>`, `priv fn Document.tag(d, node) -> Option<view str>` (lower case; `None` for text and comments), `priv fn Document.attrs(d, node) -> Vec<(str, str)>`, `priv fn Document.text_of(d, node) -> Option<view str>` (for a text node).

**Decisions:**
- This is a practical HTML reader, not the full standard tree builder. The rules it does follow are listed here and pinned by the trees table; anything else is out of scope and stated as such in the `///` comment on `parse`.
- Input longer than `max_bytes` is `TooLarge`; an element nested deeper than `max_depth` is `TooDeep`. No recursion on the input: the tree builder and every walk use an explicit stack.
- The tokenizer reads tags, attributes (double-quoted, single-quoted, unquoted, or bare), comments, a doctype (dropped) and CDATA (kept as a comment). A `<` that is not followed by a letter, `/`, `!` or `?` is text. Tag and attribute names are lower-cased. A duplicate attribute keeps the first value.
- Character references are decoded in text and attribute values: decimal and hexadecimal numbers, and the HTML 4 named set. An unknown name stays as written. A number that is zero, a surrogate or above `0x10FFFF` becomes U+FFFD.
- `script` and `style` content is raw text up to the matching end tag; `textarea` and `title` content is text with references decoded, up to the matching end tag.
- Void elements take no children: `area base br col embed hr img input link meta source track wbr`.
- Implied ends: a new `p` or block element closes an open `p`; `li` closes an open `li`; `dt` and `dd` close an open `dt` or `dd`; `option` closes `option`. An end tag with no matching open element is ignored; an end tag for an element further up closes everything inside it.
- `parse` and `parse_fragment` build the same tree under one synthetic root; `html`, `head` and `body` are ordinary elements when written. `parse_fragment` exists for callers that hold a piece of a page; both names stay because both are in the contract.
- A `NodeId` that does not belong to the document answers `""`, `None` or `[]`; nothing traps.
- Selectors: a type name, `*`, `#id`, `.class`, `[attr]`, `[attr=value]` with an optional quoted value, compounds of those, the descendant combinator (white space) and the child combinator (`>`). No comma lists and no pseudo-classes: anything else is `BadSelector`. A selector longer than 1,024 bytes is `BadSelector`. Results are in document order with no node twice.
- `Document.text` joins every text node under the node in order. `to_html` writes attributes double-quoted with `& " < >` escaped, text with `& < >` escaped, raw-text content as it was, no end tag for void elements, and comments as `<!--...-->`.

- [ ] **Step 1: Write the trees table and the failing parse tests**

`conformance/trees_tests.blood`: rows of (input, `to_html` output), at least:

```text
<p>a<p>b                         -> <p>a</p><p>b</p>
<ul><li>a<li>b</ul>              -> <ul><li>a</li><li>b</li></ul>
<b><i>x</b>y</i>                 -> <b><i>x</i></b>y
<br><img src=a>                  -> <br><img src="a">
<p class=a class=b>x             -> <p class="a">x</p>
<P CLASS="A">x</P>               -> <p class="A">x</p>
a &amp; b &lt; c &#65; &#x42; &nope; -> a &amp; b &lt; c A B &amp;nope;
<a href='x"y'>t</a>              -> <a href="x&quot;y">t</a>
<script>if (a < b) {}</script>   -> <script>if (a < b) {}</script>
<textarea><b>x</b></textarea>    -> <textarea>&lt;b&gt;x&lt;/b&gt;</textarea>
<!doctype html><p>x              -> <p>x</p>
<!-- c --><p>x                   -> <!-- c --><p>x</p>
</p>x</div>                      -> x
<dl><dt>a<dd>b<dt>c</dl>         -> <dl><dt>a</dt><dd>b</dd><dt>c</dt></dl>
```

```blood
test "every row of the trees table reads and writes as expected" { ... }
test "text and attributes read back" {
    let d = parse("<div id=\"main\"><a href=\"/x\" class=\"btn big\">Go <b>now</b></a></div>")?
    let links = d.select("a")?
    assert links.len() == 1
    assert d.text(links[0]) == "Go now"
    assert d.attr(links[0], "href") == .Some("/x")
    assert d.attr(links[0], "HREF") == .Some("/x")
    assert d.attr(links[0], "title") is .None
}
test "input past the size or depth limit is refused" {
    assert (try parse("<p>xx</p>", Limits { max_bytes: 4 })).err() is .Some(.TooLarge)
    assert (try parse("<i><i><i>x", Limits { max_depth: 2 })).err() is .Some(.TooDeep)
}
test "ten thousand unclosed elements do not overflow the stack" { ... default limits → .Some(.TooDeep) ... }
```

Run: `blood test pkg/vein/dom/`. Expected: FAIL.

- [ ] **Step 2: Implement `entities.blood`, `tokenizer.blood`, `tree.blood`, `serialize.blood` and the accessors; run until Step 1 passes**

- [ ] **Step 3: Write the failing selector tests**

```blood
test "selectors find elements in document order" {
    let d = parse("<div id=a><p class=\"x y\">1</p><section><p class=x data-k=\"v w\">2</p></section></div><p>3</p>")?
    assert texts(d, "p") == ["1", "2", "3"]
    assert texts(d, "div p") == ["1", "2"]
    assert texts(d, "div > p") == ["1"]
    assert texts(d, "p.x") == ["1", "2"]
    assert texts(d, "p.x.y") == ["1"]
    assert texts(d, "#a > section > p") == ["2"]
    assert texts(d, "[data-k]") == ["2"]
    assert texts(d, "p[data-k=\"v w\"]") == ["2"]
    assert texts(d, "*").len() == 5
}
test "a selector outside the supported grammar is refused" {
    for css in ["p, div", "p:first-child", "p + p", "p ~ p", "", ">", "p >", "[", "p[a=", ".", "#"] {
        assert (try parse("<p>x</p>")?.select(css)).err() is .Some(.BadSelector)
    }
}
```

`texts` is a test-local helper. Run, expect FAIL, implement `selector.blood`, run until PASS.

- [ ] **Step 4: Property and fuzz tests**

- Property (`seed: 14, trials: 300`): for any text, `parse(to_html(parse(x))).to_html() == parse(x).to_html()` (writing then reading is stable).
- `fuzz: parse never traps`, `fuzz: select never traps on an arbitrary selector`, `fuzz: a node id from another document answers nothing`.

- [ ] **Step 5: Gates and commit**

Run gates 1 to 6. Expected: all pass. The four sanitiser functions keep their `// pending: WP-14` markers, so `blood run vein_check.main -- pkg/vein/dom` prints `pending: 4`.

```sh
git add -- pkg/vein/dom plans/wp/WP-14a.md
git commit -m "feat(vein.dom): tokenizer, tree builder, selectors and serializer (WP-14a)"
```
