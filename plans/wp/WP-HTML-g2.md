# WP-HTML-g2: wave 2d Task 2, step 2, group G2 (`vein.template`; `vein.web`, `vein.web.record`, `vein.turbo`)

Branch `w2d/html-g2`, cut from `w2d/html-port` (8b9dd91). Brief: `plans/wp/briefs/HTML-port.md`,
"Step 2 → G2"; rulings H8, H11 and H20 (template part).

## Scope

`pkg/vein/template/**`, `pkg/vein/web/**` (with `pkg/vein/web/record/**`), `pkg/vein/turbo/**`
and this note.

## What this step did

- `vein.template` (H8): an `.html.vein` function returns `html.Html`; it still calls
  `vein.html.begin`, `Builder.lit`, `Builder.val` and `Builder.finish`. `Position`, `UnsafeHole`,
  the line map and `audit` are unchanged. The package names no `html` symbol and gains no
  dependency. Goldens changed only in the return type.
- `vein.template` (H20): a `// vein:trusted <reason>` marker in a hole or code tag is cut from
  the emitted code, with the spaces before it (`strip_trusted_markers` in `scan.blood`). It
  counts only when its `//` is the last `//` on the line, is followed by ` vein:trusted` and
  then the line end, a space or a tab, and an even number of unescaped `"` precede it. In a tag
  the last line ends at `%>`. Line feeds are kept, so the line map does not move.
- `vein.web`: `html(status, body: html.Html)`; `html` added to the dependencies.
- `vein.web.record`: the diagnostic page and its issue list are `html.Html`
  (`html.Html.empty()` for no issues); `html` added to the dependencies.
- `vein.turbo`: `frame`, `stream`, `respond`, `stream_from` and `broadcast` take and return
  `html.Html`; `html` added to the dependencies. All five are still `// pending: WP-30`.

## Tests

- Carried over (type renames only): `vein.template` 83 → 83 (golden 9 → 9, the UnsafeHole
  template-line tests unchanged); `vein.web` 198 → 198; `vein.web.record` 14 → 14; `vein.turbo`
  2 → 2. Each changed test file was run against the unported code first: the template goldens failed
  (old return type), the `vein.web`, `vein.web.record` and `vein.turbo` tests refused to load.
- New: 9 in `vein/template/golden_tests.blood` (H20: hole strip as a whole-function golden, code
  tag, marker without a reason, marker in a string kept, escaped quote, not the last `//`,
  `vein:trustedly` kept, marker ending at a line end inside a longer tag, line map kept); 2 in
  `vein/web/record/reply_tests.blood` (the whole diagnostic page, with and without fields, byte
  for byte).
- Totals: template 92, web (with record) 214, record 16, turbo 2. `blood check` and `blood lint`
  clean on each; fuzz 60 s over `pkg/vein/template/` and `pkg/vein/web/` passes; gate 5 on
  `pkg/vein/template/` passes with the 2 tape tests refused (COMMON).

## Mutations

- Skip `check_holes` (the `audit`) in `compile`: the five UnsafeHole tests fail (unsafe position
  with its line, names its path, inside script, first unsafe after a safe one, event handler).
- Drop the quote-parity check in `trusted_marker_at`: "a trusted marker inside a string literal
  is kept" fails.
- Seal the diagnostic page's path with `html.Html.raw_trusted`: "nothing secret" and both
  whole-page goldens fail.

## Rulings

Ruling: the template compiler strips the marker from code tags as well as holes, and strips a
marker without a reason too — H19 applies the comment inside any `.vein` code tag, and a marker
left in a hole comments out the closing `)` of `b.val(...)`; `vein check` still reads the
template itself, so a reasonless marker remains its finding — cost if wrong: step 4's scanner must
recognise the same form (`// vein:trusted` then end, space or tab; last `//`; even unescaped
quotes), or a line could be stripped here and judged differently there.

Ruling: the marker's `//` is the last `//` found scanning left to right in steps of two, so in
`///` it is the second `/` — the H20 rule says "last `//`" without fixing overlaps; a doc comment
inside a code tag is not a real case — cost if wrong: one character left before a stripped marker.

Ruling: removed `vein.html.escape("…")` in carried-over contract tests (`vein.web`, `vein.turbo`)
becomes `vein.html"${text}"` and `vein.html.empty()` becomes `html.Html.empty()` (H7) — the
removed functions have no other spelling — cost if wrong: none; the expected strings did not move.

Ruling: `vein.web.record` gains two whole-page goldens; they were run against the pre-port tree
(`release` at 82c39e2, a scratch copy) and pass there too, so the page bytes are proven unchanged
— the brief asks for byte-identical responses and the old tests only checked substrings — cost if
wrong: none.

Ruling: `vein.turbo` stream bodies are vacuously byte-identical — every function is still
`// pending: WP-30`, so no body is produced to compare — cost if wrong: WP-30 writes the goldens.

Ruling: gates ran in a scratch workspace outside the checkout (its own `BLOOD_DB`), holding the
worktree minus `apps`, `tools`, `examples` and the packages G1 and step 3 port (`dom`, `mail`,
`mailbox`, `view`, `gen`, `testing`, `richtext`), with a lock from `blood pkg lock --offline` and
two scratch-only grants (`http → tls`, `http → tls.io`) that lock asked for once the apps were
gone — same reason as step 1's scratch ruling — cost if wrong: step 4's whole-workspace gates
re-run everything in place.

## Not done here (other owners)

- `tools/vein-check/table.blood` and `vein.gen.package_graph()` do not yet list `html` for
  `vein.web`, `vein.web.record` and `vein.turbo` (contracts 1 does); `vein_check` reports those
  edges until step 4 updates both.
- Contracts 27 does not yet describe the H20 strip.
