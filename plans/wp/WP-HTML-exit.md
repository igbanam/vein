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
