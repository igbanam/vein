# WP-HTML-gate: wave 2d Task 2, step 1 (`vein.html` becomes the gate over `html`)

Branch `w2d/html-gate`, cut from `w2d/html-port` (4749aae). Plan:
`docs/superpowers/plans/2026-12-25-vein-wave-2d-upstream-html.md`, Task 2; brief
`plans/wp/briefs/HTML-port.md`, step 1.

## Read

`AGENTS.md`; `plans/wp/briefs/COMMON.md`; the port brief (Header, "What done means", step 1);
the ledger's "Wave 2d" section (H1, H4 to H19); contracts 1 and 5 (as amended); the Task 1 report
and its probe files. Upstream at 0.0.23 (`blood show --sig`): `html.begin`, `Interpolator.lit`,
`.val`, `.finish_strict`, `html.decode_entities_in`, `DecodeContext`, `Html.raw_trusted`,
`Html.empty`, `Html.concat`, `html.each`, `html.when`, `html.escape_text`, `html.Error`, and the
`Render` types of the self-check table.

## Scope

`pkg/vein/html/**`; `tools/vein-check/table.blood` (`approved_first_party` gains `html`) and its
test. See the rulings for the one-line additions beyond that.

## What this step did

- `Builder.val<T: html.Render>`: a refused position writes nothing and counts. Element text is
  rendered alone by a one-hole `html.Interpolator` and kept only if `audit([out])` is empty;
  `title`/`textarea` text (the scanner's escapable raw text, outside `svg`/`math`) is rendered in
  `<textarea>`…`</textarea>` and kept only with no `<`; a quoted value is rendered in
  `<p title="`…`">` and kept only with no `"`, `<`, `>`; a URL value is then judged by
  `url_hole_allowed` on `html.decode_entities_in(middle, .Attribute)`. Every render ends with
  `finish_strict`; any error refuses. Slices are cut by one linear copy (`between`).
- `finish` seals with `html.Html.raw_trusted`. `lit`, `scan.blood` and `url.blood` unchanged.
- Removed `markup.blood`, `holes.blood`, `combinators.blood` (`Markup`, `Hole`, `escape`, `empty`,
  `join`, `when`, `concat`); their tests call `html.escape_text`, `html.Html.empty`,
  `html.Html.concat`, `html.each` and `html.when` with the same expected values.
- `package.blood` gains `Dep { name: "html", source: .Blood }`; the root `package.lock` gains the
  `ref: "refs/tags/v0.0.23"` line on `html` (`blood pkg lock --offline`; nothing else moved).
- `tools/vein-check`: `approved_first_party()` gains `html`; the `vein.html` row's first-party
  list gains `html` (contracts 1); two tests.
- Tests carried over (type renames only, plus H6): builder 51 → 51, audit 10 → 10, contract 8 →
  8, positions 1 (rows unchanged) → 1, fuzz 3 → 4 (H6(b) adds the builder property). New:
  `gate_tests.blood` 24, `upstream_tests.blood` 4, `conformance/render_tests.blood` 6. Total 108.

## Rulings

Ruling: step 1's gates run in a scratch workspace outside the checkout (its own `BLOOD_DB`; a
copy of `pkg/vein/html`, and for vein-check also `tools/vein-check`, `pkg/vein/gen`,
`pkg/vein/inflect`, re-copied before every run; a lock made there with `blood pkg lock
--offline`) — at 0.0.23 `blood check|test|run <pkg>` loads the whole workspace, which does not
compile until steps 2 to 4 port the dependents — cost if wrong: a stale copy could pass while the
tree fails; the copy is refreshed with `rsync --delete` before each run, and step 4's
whole-workspace gates re-run everything in place.

Ruling: the `vein.html` row gains `html` in `tools/vein-check/table.blood` and in
`vein.gen.package_graph()` (one line each), beyond the brief's `approved_first_party` change —
without the row, `vein_check.main -- pkg/vein/html` reports "vein.html may not depend on html"
(contracts 1 already lists it), and `graph_tests` holds the table equal to `package_graph()`, so
both move together; vein.gen stays 413/413 — cost if wrong: step 4 owns those files and may
re-touch the same lines; the other rows are left to step 4.

Ruling: in the self-check table, `Css.raw_trusted("</p><script>")` and
`Js.raw_trusted("<script>alert(1)")` in element text are written escaped (`&lt;script&gt;…`),
not refused — upstream's one-hole render with `finish_strict` and no literals text-escapes `Css`
and `Js`; the Task 1 probe's "verbatim" came from a different render. The safety property holds
for every cell; the expected outcomes follow what the gate's render does, and one test pins the
escaped bytes — cost if wrong: none for safety; the brief's mutation "drop the self-check" now
fails through the unbalanced `Html` row (and two `gate_tests`) only, not the `Js` row.

Ruling: the `textarea` (no `<`) and quoted-value (no `"`, `<`, `>`) self-checks are kept, though
no test can kill their mutation at 0.0.23 — upstream refuses `Interpolator.lit` inside a hole
(`DisallowedHole { context: literal }`), skips `with_buffer` outside data context and escapes
`Interpolator.html` in RCDATA and attributes, so no public path writes those bytes there. Two
tests with a test-only custom `Render` (`Breakout`, writing through `lit`) pin that such a value
is refused — cost if wrong: two cheap scans per hole that guard only against an upstream change.

Ruling: the `finish`-for-`finish_strict` mutation in attribute renders is caught by the outcome
table and "attributes inside a title count as refused", not by the prefix check the brief names —
upstream's non-strict `finish` drops only the bad hole there (`<p title="">`), so the prefix and
suffix still match — cost if wrong: none; the mutation is caught.

Ruling: the brief's A tests and its `<p title="${html.Html.raw_trusted("<b>")}">` context test are
not duplicated — the carried-over fix round 1 tests already assert each A target's exact `=""`
output, and "markup in an attribute value is escaped" asserts `title="&lt;b&gt;"` — cost if wrong:
none.

Ruling: the `fuzz:` tape test asserts `audit(chunks).len() <= chunks.len()` (at most one issue per
hole plus one at the end) — H6(b) leaves it the scanner and `audit` only; the builder's old
assertions moved verbatim into the native property — cost if wrong: a weaker tape assertion, the
builder's checks kept under `verify.property` (300 trials per run).

## Fix round 1 (security review)

Ruling W2D-3: two deliberate tightenings over the old `vein.html`.
(1) The `&` joint. A URL hole is judged on
`html.decode_entities_in(<the value's bytes so far, literal and hole> ++ <the hole's escaped bytes>, .Attribute)`,
scanned from the start of the value, and the scan continues from that decoded reading. This
closes a bypass that predates wave 2d: `href="&${x}"` with `#x6a;avascript:…`, `javascript&${x}`
with `colon;…`, `java&${x}` with `#115;cript:…`, and `&#106;ava${x}` with `script:…` (where the
raw literal `#` used to end the scheme early).
(2) All-token URL lists. In `srcset`, `imagesrcset` and `ping`, every white space byte or `,`
starts the next URL, and every URL is scheme-checked, not only the first. `srcset` becomes a URL
attribute (`AttrValue { url: true }`); before, it was unchecked.
Why: both are security holes in a gate whose job is to refuse what the browser would run.
Cost if wrong: (1) a hole after a literal `&` while the scheme is undecided is judged on the
decoded joint; a legitimate value is refused only if its decoded form opens a disallowed scheme.
The value's bytes are kept per URL value, and each hole re-decodes them, which is linear for each
hole of a value. (2) A list URL whose path holds `,` or white space followed by `word:` is
refused; descriptors (`2x`, `100w`) pass.

W2D-3, addition from fix round 2: unterminated references at a hole joint.
- The rule: while the scheme is undecided, a URL hole is refused when the value so far plus the
  hole ends in an unterminated character reference (`&` and then only ASCII letters, digits and
  `#`). "Undecided" means that the value before that `&`, decoded, has not decided its scheme
  (for a list value, the scheme of the current URL).
- Why: the literal text after the hole may close the reference, as in
  `javascript&${"colon"};alert(1)`, or across two holes `&${"co"}${"lon"};`. It may also turn
  it hexadecimal: `&#${"x"}6a;`, where the `#` had seemed to decide the value.
- Why the check sits at the hole: a hole cannot write a raw `&`, which is escaped, so every
  reference a hole takes part in begins in literal text before it. The check at each hole
  therefore covers every split.
- A literal `&` after a hole while the scheme is undecided was already refused (the rule from
  before wave 2d).
- Once a hole's check decides a single-URL value's scheme, later holes in it are not decoded
  again, and the value's bytes stop being kept. So the check costs linear time for those values.
- List values (`srcset`, `imagesrcset`, `ping`) are re-decoded at each hole, because a later
  separator starts a new URL. That costs the value's length per hole, and the number of holes
  is fixed by the template.
- Cost if wrong: a hole that lands inside a reference in a value whose scheme is still undecided
  is refused, even when that reference is harmless.

Ruling: the byte checks are split out as `quoted_middle` and `escapable_middle`, with unit tests
that kill their mutations. Canary tests assert that upstream still refuses a custom value's
`lit`; their failure text says the byte checks have become load-bearing. Cost if wrong: none.

Ruling: the old `fuzz:` test name survives only in the ledger's H6 text and in the historical
`plans/wp/briefs/WP-12-brief.md`, both records of the past; neither is changed. Cost if wrong:
none.
