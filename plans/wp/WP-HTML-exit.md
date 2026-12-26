# WP-HTML-exit: wave 2d Task 3, exit prep

Branch `w2d/html-exit`, cut from `wave-2d` (01ad096, Task 2 merged). Records and documents brought
in line with the port; the parked minors of steps 1 to 4 closed before the final review.

## Read

`AGENTS.md`; `plans/wp/briefs/COMMON.md`; the ledger's "Wave 2d" section (H1–H20); the step notes
`WP-HTML-gate.md` (W2D-3), `-g1`, `-g2`, `-s3` (W2D-4), `-s4`; the SDD ledger's parked items.

## Rulings

Ruling: the upstream symbols tracked for `html` are those Vein's own package code names (the
markup type and the gate's engine), plus `html.each` and `html.when`, which H7 names as the
replacements for the removed `vein.html.join` and `when` and which `vein.html`'s contract tests
call. Items that only the gate's probe tests name (`Url`, `Attrs`, `attr`, `Css`, `Js`, `Style`,
`Srcset`, `is_safe_url`) are not tracked — contracts 25 lists a package as a user only for what
its signatures name (P48); a removal upstream already fails those tests to compile. `html.Error`
and `html.DecodeContext` are named because `finish_strict` and `decode_entities_in` take or fail
with them. The symbols test's upstream prefixes gain `html.`, with a test that `vein.html.…` is
not taken for upstream — cost if wrong: a probe-only symbol re-signed upstream is noticed by a
failing test rather than by the baseline diff.

Ruling: `simple_format` is aligned with the gate: U+0000 becomes U+FFFD (one match arm in
`push_escaped_byte`, which only `simple_format` uses), with a test that failed first — W2D-4
makes every text hole write U+FFFD, and a helper that writes element text should not differ;
browsers drop or replace U+0000 in text anyway — cost if wrong: an app relying on a raw U+0000
in `simple_format` output sees U+FFFD. Attribute values that helpers write themselves
(`html.escape_attr`) still keep U+0000, as step 3 left them; the documents say so.

Ruling: `vein.view.sanitize`'s parameter is renamed `markup` (contracts 13 updated with a
comment); `vein.dom.sanitize(html: str, …)` keeps its contracts 7 name, as G1 ruled (it seals
through a private `sealed`) — the lead's item named only `text.blood` — cost if wrong: none; Blood
calls here are positional.

Ruling: the marker-agreement helper (`predicted_hole`) now models the compiler exactly: the hole
is trimmed first, then the marker is cut per line (with the spaces and tabs before it), line feeds
kept. The old helper trimmed last and judged the whole body as one line, which only held for
one-line bodies; the new two-line rows and the `"\n"` fuzz piece exposed it (the fuzz test found
`" x//////\n\t// vein:trusted "`, now a row). Both real readers already went line by line, so this
was a test gap, not a scan/compiler disagreement — cost if wrong: none; 81,641 fuzz cases agree.

Ruling: the raw-string disagreement is pinned by two tests (the scan finds nothing in
`<%= foo(r#"a"b %> c"#, html.build { … }) %>`; the compiler emits the whole hole with
`html.build`). Should a later change make the readers agree, the first test fails and the
documents (design 10.1, contracts 5) should drop the example — cost if wrong: none.

Ruling: the First Pulse samples are not re-synced with the regenerated `examples/blog` — the
generated scaffold differs in structure (model companions, controller layout, views as
templates, tests), so re-syncing means rewriting most of the tutorial, beyond an exit-prep
edit; the page keeps its disclaimer ("taken from `examples/blog` while that app was written by
hand … may differ in detail") and gets the `html.Html` rename — cost if wrong: the tutorial reads
older than the generator until a site task re-syncs it.

Ruling: the security page (`site/docs/security/index.html`) also named `Markup.raw_trusted`; it is
updated with the views page, though the brief's list did not name it — cost if wrong: none.

## Gates (worktree, in place)

- `blood check` ok; `blood lint pkg apps tools examples` 0 findings.
- `blood test`: 2871/2871.
- `blood run vein_check.main`: exit 0, pending 35.
- `blood run vein_upstream.main -- probes`: every probe matches its fact.
- `blood run vein_upstream.main -- baseline`: 527 symbols asked, 0 missing, 0 blocked.
- `blood test tools/vein-upstream/ tools/vein-inventory/`: 100/100.
- Fuzz 60 s on the marker-agreement test: 81,641 cases, no failure.
- `ls ~/.cache/blood/v1/ws | wc -l`: 35 before and after.
- Mutation: removing the U+0000 arm fails "simple format writes a null character as the
  replacement character" (seen red before the fix).
