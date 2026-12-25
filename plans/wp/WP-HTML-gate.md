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

(Filled in at the end.)

## Rulings

(Below, as they are taken.)
