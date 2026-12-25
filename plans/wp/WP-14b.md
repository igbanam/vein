# WP-14b: `vein.dom` sanitiser

Wave 1, Task 7. Branch `w1/wp-14b-sanitize`. The parser, selectors and serializer are WP-14a
(Task 6, ruling P62).

## Read

- `AGENTS.md`, `plans/wp/briefs/COMMON.md`, `plans/wp/briefs/WP-14b-brief.md`, the task brief.
- Design 9.14 and 11.3; contracts 5 (`vein.html`) and 7 (`vein.dom`); `plans/wp/WP-14a.md`.

## Scope

- `Policy.basic`, `Policy.strict`, `sanitize`, `strip_tags` (the `// pending: WP-14` bodies).

## Decisions

The brief's Decisions are implemented as written; the lists in `sanitize.blood` are the brief's,
verbatim. The choices the brief leaves open:

- `sanitize` walks the tree with an explicit stack (`Walk.Visit` / `Walk.Close`) and writes into
  one growing `std.bytes.Bytes`. It has its own escapers (`push_text`, `push_attr_value`), so
  the security boundary does not depend on the serializer's.
- Policy names are lower-cased once per call, so `Policy { tags: ["B"] }` keeps `<b>`. The
  parser lower-cases tag and attribute names, so the never-kept lists (lower case) and the `on`
  prefix check see every spelling.
- `strip_tags` walks the same way and leaves out comments and the dropped-content elements.

## Rulings

Ruling: `sanitize` writes the allowed tree, reads that output back with `parse_fragment`, and writes the result again — dropping an element can change how the output reads back (`<p><button><p>x</p></button></p>` becomes `<p><p>x</p></p>`, which reads as `<p></p><p>x</p>`), so one pass cannot keep the guarantee that sanitising the output again returns it unchanged; the second pass applies the same filter, so every guarantee holds for what is returned, and the parser's write-then-read stability makes it a fixed point — twice the cost of one pass, still linear.

Ruling: the second read of `sanitize` uses `max_bytes: std.u64.MAX` and the default depth, and falls back to `vein.html.escape(html)` if it is refused — the input is our own output, which escaping can make longer than the input (at most 6x); dropping elements only lowers depth — idempotence does not hold for an output longer than the default `max_bytes` (4 MiB), because sanitising it again escapes it; stated in the `///` comment.

Ruling: an element or attribute whose name holds a byte other than an ASCII letter, a digit, `-`, `_`, `:` or `.` (or does not start with a letter) is never written, whatever the policy lists — the parser accepts names such as `b"x` and `"onclick"`, and a policy entry like that would otherwise let a name break the markup — a legitimate name outside that set (none in HTML) cannot be kept.

Ruling: in a URL attribute, any `:` before the first `/`, `?` or `#` (white space and control bytes left out) ends a scheme, and the scheme must be one the policy lists, even when browsers would read the value as relative (`a b:c`, `:x`, `java\script:x`) — failing closed means no reading of "scheme" that differs from a browser's can let a script URL through — such a value is dropped where a browser would have treated it as a relative path.

Ruling: the bypass table row `<![CDATA[<img src=x onerror=1>]]>ok` expects `]]&gt;ok`, not the plan's `ok` — WP-14a's parser (pinned by its trees table) and browsers both end a bogus comment at the first `>`, so `]]>ok` is text; giving `ok` would mean the sanitiser inventing a parse no browser does — none for safety: the `<img>` is inside the comment either way and never written; if the lead wants `ok`, it is the parser's CDATA rule (WP-14a), not the sanitiser's. The row `<![CDATA[x]]>ok -> ok` is added beside it.

## Mutation checks (gate 7)

Each guard removed alone; the named tests fail; restored.

| Guard removed | Tests that fail |
|---|---|
| never-kept elements | a policy cannot allow script, style attributes or event handlers; a policy cannot allow the other never-kept elements |
| never-kept attributes and the `on` prefix | the same two |
| scheme check | every row of the bypass table…; every url attribute is checked; javascript is refused when the policy lists no schemes |
| white space left out of the scheme | every row of the bypass table… (both table tests; the rows ` https://` and `ht&#9;tp://`) |
| dropped-content list in `sanitize` | the strict policy keeps text only; every row of the bypass table…; both "a policy cannot allow" tests |
| dropped-content list in `strip_tags` | tags are stripped and references decoded; strip_tags leaves out every element whose whole content is dropped; …noembed, noframes and select |
| escaping of `"` in attribute values | both bypass table tests |
| fall-back to `escape` on a refused parse | markup too deep to read comes back as text; …as the escape of the whole input; markup too large… |
| the second pass | every row of the bypass table…; the property test; sanitising the output again returns it unchanged |

The white-space guard first survived: the scheme check fails closed, so without it ` java&#x09;script:` is still dropped (the scheme ` java	script` is not listed). Its only effect is to keep URLs a browser reads with a listed scheme, so two rows pin that side.

## Gate notes

- Gate 5: the four `fuzz:` tests take `mut t: std.Tape` and are refused under allocator checks
  ("allocator checks require native execution"), as recorded for WP-14a in `plans/upstream.md`.
  The other 60 tests run and pass.

## Fix round 1

Lead rulings applied: W1-14 (the CDATA row's value `]]&gt;ok` is accepted), W1-15 (`frame
frameset applet portal xmp plaintext noembed noframes` join the never-kept elements; `srcset` and
`ping` join the never-kept attributes), W1-16 (`class` leaves `Policy.basic()`), W1-17
(`javascript`, `vbscript` and `data` are refused whatever a policy lists; `URL_ATTRS` gains
`xlink:href longdesc usemap lowsrc dynsrc manifest codebase formaction imagesrcset`).

Ruling: the open-element stack keeps a map from a name to the position of its innermost open element, and for each position the position of the next open element below it with the same name; an implied end or an end tag looks up its name and the stop names (at most eight) instead of walking the stack — the security review measured `sanitize` at over 30 s on 2.4 MB of `<li>` under 240 open elements, because every `<li>`, `<p>`, `<dd>`, `<dt>` and every end tag walked the stack — a map lookup per tag costs O(name length); the trees table, its new `dl`-inside-`dt` row and every parser test give the same trees.

Ruling: markup the parser refuses comes back as one text node, written with only `& < >` escaped (the way `write_allowed` writes text), not as `vein.html.escape(html)` as the task brief said — `escape` also writes `&quot;` and `&#39;`, which a second `sanitize` turns back into raw quotes, so the fallback was not idempotent (task review) — none for safety: quotes are harmless in element content, and the output is only safe in element content anyway (see the `///` comment).

Hand-off to WP-25 (`vein.view.sanitize`, `vein.view` text helpers): add a conformance test that `vein.dom.strip_tags` output goes through normal escaping (a `vein.html` hole or `vein.html.escape`), never `Markup.raw_trusted` — `strip_tags("&lt;script&gt;")` is `<script>`.

The two-pass guarantee rests on `parse(write(T)) == T` for markup the writer wrote. It is pinned by WP-14a's trees table and property test on `Document.to_html`, and now by the test "the sanitiser's two passes rest on writing then reading its own output giving the same tree", which reads back every expected output of the bypass table.

### Fix round 1 mutation checks

| Guard removed | Tests that fail |
|---|---|
| stop check in `close_named` | both trees table tests; both bypass table tests; both deep-list sanitise tests |
| stop check for `dt`/`dd` | both trees table tests (after the new `dl`-inside-`dt` row; it survived before) |
| `nearest` reset on pop | both trees table tests; "selectors find elements in document order" |
| fallback as text (back to `escape`) | markup too deep to read comes back as the whole input written as text; …is unchanged when sanitised again |
| `class` back in `Policy.basic()` | class is not in the basic policy; the basic policy lists its attributes; the bypass table |
| the eight new never-kept elements | a policy cannot allow frames, applets, portals or the raw-text elements |
| `srcset`, `ping` | a policy cannot allow srcset or ping |
| never-allowed schemes | a policy cannot allow the javascript, vbscript or data schemes |
| the nine new URL attributes | the further url attributes are checked |

## Final fix wave (FA)

- The URL attribute list comment now says `vein.html`'s hole rule checks every one of them too (M-2).
