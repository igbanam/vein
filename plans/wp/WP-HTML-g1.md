# WP-HTML-g1: wave 2d Task 2, step 2, group G1 (`vein.dom`, `vein.richtext`, `vein.mail`)

Branch `w2d/html-g1`, cut from `w2d/html-port` (8b9dd91). Brief `plans/wp/briefs/HTML-port.md`,
"Step 2 → G1"; rulings H9, H11 and W2D-1..3 in the ledger's "Wave 2d" section.

## Scope

`pkg/vein/dom/**`, `pkg/vein/richtext/**`, `pkg/vein/mail/**`, this note.

## What this step did

- `vein.dom`: `sanitize` returns `html.Html`. The serializer's output (or, for unreadable input,
  the whole input written as text) is sealed by one private `sealed` function with
  `html.Html.raw_trusted`. `package.blood` gains `Dep { name: "html", source: .Blood }`; the
  `vein.html` edge stays (contracts 1). Parser, tree, selectors, serializer, sanitiser and
  `entities.blood` are unchanged (H9, below).
- `vein.mail`: `Message.with_html(move m, move body: html.Html)`; `Message.html` stays
  `Option<str>` (from `html.Html.into_str`). `package.blood` gains `html`.
- `vein.richtext`: `package.blood` gains `html`. No rendering exists yet, so nothing else.
- Root `package.lock`: unchanged (`blood pkg lock --offline` in the worktree moved nothing).

## Tests carried over (old → new)

- `vein.dom`: `sanitize_tests` 38 → 38, `serialize_tests` 7 → 7, `conformance/bypass_tests` 3 → 3,
  `conformance/trees_tests` 2 → 2. No dom test text changed: `.as_str()` and `.into_str()` exist on
  `html.Html`. Package total 83/83.
- `vein.mail`: `encode_tests` 53 → 53, `contract_tests` 6 → 6. The nine `vein.html.escape("…")`
  calls became `vein.html"${"…"}"`; expected strings unchanged (HTML parts byte-identical).
  Package total, with `vein.mail.smtp`, 160/160.
- `vein.richtext`: 1/1.

## Gates (scratch workspace, see the first ruling)

- `blood check`, `blood lint` (0 findings), `blood test`: dom 83/83, mail 160/160, richtext 1/1.
- Gate 4, fuzz 60 s: dom 4 tests (69,369 / 46,187 / 12,482 / 72,495 cases); mail 3 tests
  (490,774 / 14,638 / 189,633 cases); no failures.
- Gate 5, memory on `vein.dom`: 79/79 passed; the 4 `fuzz:` tape tests refused ("allocator
  checks require native execution"), as COMMON says — blocked for them.
- Mutation: in `keeps_attr`, the URL-scheme check let through for `href`
  (`… || url_allowed(…) || name == "href"`): 4 tests failed — "every row of the bypass table
  sanitises to its expected output", "a policy cannot allow the javascript, vbscript or data
  schemes", "every url attribute is checked", "javascript is refused when the policy lists no
  schemes". Restored; 83/83.

## H9: entity decoding

Trial: in the scratch copy, `decode_range` became `html.decode_entities_in(slice, .Data)` for text
and RCDATA, and `.Attribute` for attribute values. 80/83 passed. Three tests failed, from exactly
two rows (a scratch probe pinned that no other row differed):

- `conformance/trees_tests.blood`, row `"&copy;&eacute;&thetasym;&euro;&copy"` (both "reads and
  writes as expected" and "reads the same through parse_fragment"): upstream decodes the trailing
  semicolon-less legacy `&copy` to `©`; Vein keeps it literal (`&amp;copy`).
- `conformance/bypass_tests.blood`, row `<a href="javascript&colon;alert(1)">` ("every row of the
  bypass table sanitises to its expected output"): upstream knows the HTML5 name `colon`, so the
  link is dropped (`<a>t</a>`); Vein's HTML 4 table keeps `href="javascript&amp;colon;alert(1)"`.

Decision: keep `entities.blood` (H9). Neither difference is a hole in Vein: the kept `href` is
written re-escaped, so a browser reads the literal text `&colon;`, a relative URL.

## Rulings

Ruling: G1's gates run in a scratch workspace outside the checkout (a copy of `pkg/vein/html`,
`dom`, `richtext`, `mail` and their Vein dependencies `mime`, `record`, `storage`, `model`,
`crypto`, `inflect`; `members: ["pkg/**"]`; `BLOOD_DB` beside it, since 0.0.23 refuses a store
inside the checkout; a lock made there with `blood pkg lock --offline`) — the whole workspace does
not compile until steps 2 to 4 port the dependents — cost if wrong: a stale copy could pass; the
copy was refreshed with `rsync --delete` before every run and diffed against the worktree before
the gates; step 4 re-runs everything in place.

Ruling: the scratch workspace adds `Grant { via: ["http", "schedule"], caps: [.Clock] }` and drops
the `sql.pg` grant — in the full workspace another member lists `schedule`, and no scratch member
depends on `sql.pg` (a grant must start at a root dependency) — cost if wrong: none; scratch only.

Ruling: `sanitize` seals through a private `sealed(move markup: str) -> html.Html` — the
parameter `html` of `sanitize`/`as_text` (the contracts 7 name) hides the package in expressions
(`unknown_field: no Html field`), and one minting function keeps the single trusted seal easy to
review — cost if wrong: none.

Ruling: the mail tests' `vein.html.escape(s)` became `vein.html"${s}"`, not
`html.Html.raw_trusted(html.escape_text(s))` — it is H10's replacement for `escape`, goes through
the gate rather than a flagged `raw_trusted`, and writes the same bytes (all nine expected values
unchanged) — cost if wrong: none.

## Hand-offs

- Step 4 (`tools/vein-check/table.blood`, `vein.gen.package_graph()`): the `vein.dom`, `vein.mail`
  and `vein.richtext` rows need `html` in their first-party lists (contracts 1). Until then
  `vein_check.main` reports those three edges.
- Upstream symbols used: `html.Html`, `html.Html.raw_trusted`, `html.Html.as_str`,
  `html.Html.into_str` (listed in the report with signatures).
