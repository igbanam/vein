# WP-14b brief: Task 7: `vein.dom` sanitiser (WP-14b)

Branch `w1/wp-14b-sanitize`, worktree `../blood-rails.worktrees/wp-14b-sanitize`, cut from `wave-1` (trunk `wave-1`, prefix `w1`). Merged into `wave-1` with `--no-ff` by the lead.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (wave 1 conventions at the end of its rules).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.14, 11.3, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 7.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 1.
5. Your note `plans/wp/WP-14b.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |
| P62 | WP-14 (`vein.dom`) is cut in two: the parser, selectors and serializer (Task 6), then the sanitiser (Task 7). `vein.html` joins the packages that get a second, security-focused reviewer. | The sanitiser is the security boundary and deserves a review that is not buried in a parser diff. | One extra merge. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from input; every parser has limits, a property test and a fuzz test; keyed cryptography only in `vein.crypto`; no package README; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

**Files:**
- Modify: `pkg/vein/dom/sanitize.blood`
- Test: `pkg/vein/dom/sanitize_tests.blood`, `conformance/bypass_tests.blood`, `fuzz_tests.blood` (add)

**Interfaces:**
- Consumes: Task 6's `parse_fragment` and the private tree accessors; `vein.html.Markup.raw_trusted`, `vein.html.escape`.
- Produces: `Policy.basic()`, `Policy.strict()`, `sanitize(html, policy) -> vein.html.Markup`, `strip_tags(html) -> str`. WP-25 (`vein.view.sanitize`), WP-41 and WP-2B use them.

**Decisions:**
- `sanitize` parses with the default limits, walks the tree, and writes its own output; it never copies input markup. Text is written with `& < >` escaped; attribute values double-quoted with `& " < >` escaped; no comment, doctype or raw text is ever written.
- An element whose name is in `policy.tags` is kept with the attributes whose names are in `policy.attrs`. Any other element is dropped and its children are kept, except the elements whose whole content is dropped: `script style iframe object embed noscript template svg math textarea title xmp plaintext noembed noframes select`.
- Never kept, whatever the policy lists: the elements `script style iframe object embed base meta link template noscript svg math form`, and the attributes `style`, `srcdoc`, `formaction` and every name that starts with `on`.
- URL attributes (`href src cite poster data background action`): the decoded value, with white space and control bytes removed from its start and from inside its scheme, must have no scheme or a scheme in `policy.schemes`; otherwise the attribute is dropped.
- `Policy.basic()`: tags `a abbr address b blockquote br cite code dd del dfn div dl dt em h1 h2 h3 h4 h5 h6 hr i img ins kbd li mark ol p pre s samp small span strong sub sup u ul var`; attributes `href src alt title width height cite datetime lang dir class`; schemes `http https mailto`. `Policy.strict()`: all three lists empty.
- Input the parser refuses (`TooLarge`, `TooDeep`) comes back as `vein.html.escape(html)`: all of it as text, none of it as markup.
- `strip_tags` returns the text of the tree with references decoded and the dropped-content elements left out, as a plain `str`. On input the parser refuses it returns `""`.
- Guarantee, stated in the `///` comment of `sanitize`: the output holds only the policy's elements and attributes, every URL attribute holds a relative URL or one of the policy's schemes, and sanitising the output again returns it unchanged.

- [ ] **Step 1: Write the bypass table and the failing tests**

`conformance/bypass_tests.blood`: rows of (input, exact output under `Policy.basic()`), at least these, and at least sixty rows in all, grouped under comments by technique (event handlers, script URLs, entity and white-space tricks, raw-text and foreign elements, malformed nesting, attribute quoting, comments and CDATA):

```text
<b onclick="x()">t</b>                              -> <b>t</b>
<img src=x onerror=alert(1)>                        -> <img src="x">
<a href="javascript:alert(1)">t</a>                 -> <a>t</a>
<a href="JaVaScRiPt:alert(1)">t</a>                 -> <a>t</a>
<a href=" java&#x09;script:alert(1)">t</a>          -> <a>t</a>
<a href="java&#10;script:alert(1)">t</a>            -> <a>t</a>
<a href="javascript&colon;alert(1)">t</a>           -> <a href="javascript&amp;colon;alert(1)">t</a>
<a href="data:text/html,<script>x</script>">t</a>   -> <a>t</a>
<a href="/ok?a=1&b=2">t</a>                         -> <a href="/ok?a=1&amp;b=2">t</a>
<script>alert(1)</script>ok                         -> ok
<style>*{x:y}</style>ok                             -> ok
<svg><script>alert(1)</script></svg>ok              -> ok
<math><mi xlink:href="javascript:x">t</mi></math>ok -> ok
<iframe src="//evil.example"></iframe>ok            -> ok
<noscript><p title="</noscript><img src=x onerror=1>"></noscript>ok -> ok
<textarea></textarea><img src=x onerror=1>          -> <img src="x">
<p style="background:url(javascript:x)">t</p>       -> <p>t</p>
<img src="x" srcset="y 2x">                         -> <img src="x">
<form action="/x"><input name=a></form>ok           -> ok
<unknown>t<b>u</b></unknown>                        -> t<b>u</b>
<!--<img src=x onerror=1>-->ok                      -> ok
<![CDATA[<img src=x onerror=1>]]>ok                 -> ok
<b title="a&quot;b">t</b>                           -> <b title="a&quot;b">t</b>
<p>1 < 2 & 3</p>                                    -> <p>1 &lt; 2 &amp; 3</p>
<a href="mailto:a@b.example" target="_blank">t</a>  -> <a href="mailto:a@b.example">t</a>
```

```blood
test "every row of the bypass table sanitises to its expected output" { ... }
test "the strict policy keeps text only" {
    assert sanitize("<p>a <b>b</b><script>x</script></p>", Policy.strict()).as_str() == "a b"
}
test "a policy cannot allow script, style attributes or event handlers" {
    let wide = Policy { tags: ["script", "p", "form"], attrs: ["style", "onclick", "srcdoc", "class"], schemes: ["javascript", "http"] }
    assert sanitize("<p style=\"x\" onclick=\"y\" class=\"c\">t</p><script>z</script><form>f</form>", wide).as_str() == "<p class=\"c\">t</p>f"
}
test "markup too deep to read comes back as text" {
    // 300 nested <i> under the default depth of 256
    assert !sanitize(deep, Policy.basic()).as_str().contains("<i>")
    assert sanitize(deep, Policy.basic()).as_str().starts_with("&lt;i&gt;")
}
test "tags are stripped and references decoded" {
    assert strip_tags("<p>a &amp; <b>b</b><script>x</script></p>") == "a & b"
}
```

Run: `blood test pkg/vein/dom/`. Expected: FAIL.

- [ ] **Step 2: Implement `sanitize.blood`; run until every row passes**

- [ ] **Step 3: Property and fuzz tests**

- Property (`seed: 15, trials: 500`) over text built from a pool of dangerous fragments (`<`, `>`, `"`, `'`, `&`, `<script`, `</script>`, `<svg`, `<math`, `on`, `=`, `javascript:`, `&#`, `&colon;`, `<!--`, `-->`, `<![CDATA[`, tab, newline) and random letters:
  1. `sanitize(sanitize(x)) == sanitize(x)`;
  2. reading the output with `parse_fragment`, every element is in the policy's tags and every attribute in its attributes;
  3. no attribute name in the output starts with `on`;
  4. the output never contains the text `<script` in any letter case.
- `fuzz: sanitize and strip_tags never trap`, with the same four assertions on arbitrary bytes turned into text.

- [ ] **Step 4: Mutation checks (gate 7)**

Remove, one at a time: the never-kept list (the "policy cannot allow" test fails); the scheme check; the removal of white space inside the scheme; the dropped-content list; the escaping of `"` in attribute values; the fall-back to `escape` on a refused parse. Each must fail a named test. Record each.

- [ ] **Step 5: Gates and commit**

Run gates 1 to 7. Expected: all pass; `pending: 0` for `pkg/vein/dom`.

```sh
git add -- pkg/vein/dom plans/wp/WP-14b.md
git commit -m "feat(vein.dom): allowlist sanitiser and bypass table (WP-14b)"
```
