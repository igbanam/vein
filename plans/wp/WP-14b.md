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

## Left for later

- The never-kept lists are the brief's. A policy that lists `frame`, `frameset`, `applet` or
  `portal`, or the browser raw-text elements `xmp`, `plaintext`, `noembed`, `noframes`, gets them;
  text and attributes stay escaped, so this is no markup injection, but `plaintext` swallows the
  rest of a page. `srcset` and `ping` are not URL attributes in the brief's list; a policy listing
  them keeps any value. Raised with the lead in the report.
