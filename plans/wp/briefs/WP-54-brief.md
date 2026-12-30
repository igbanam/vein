# WP-54 brief: Task 6: The `vein.view` editor helper (WP-54)

Task 6 of wave 5 (`docs/superpowers/plans/2026-12-30-vein-wave-5-editor.md`; its text is below). Branch `w5/wp-54`, worktree `../vein.worktrees/wp-54`, cut from `wave-5` (prefix `w5`) after Task 2 has merged. Merged `--no-ff` by the lead. Group B, beside Task 5.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 5 conventions"; the markup rules of "Wave 3 conventions" and wave 2d's H-rulings on `raw_trusted`).
2. This brief.
3. Your row in `plans/STATUS.md`: WP-54.
4. `plans/wp/ledger.md`, "Wave 5 (lead)": E6, W5-8, W5-15; Task 1's ruling W5T1-missing-asset; the lead's L5-lint. Task 2's entry (when the lead has written it) and its note `plans/wp/WP-50.md` (the logical asset names).
5. `plans/wp/WP-5-spike.md`: findings (b) (the template trick: `data-blob-url-template=":signed_id"`), (c) (one module run after a Turbo visit), extra findings 4 (the `highlight` setting) and 5.
6. `docs/design/2026-12-24-vein-contracts.md`: 13 (`vein.view`, **"The editor helper"**), 5 (`vein.html.is_safe_url`), 15 (`vein.assets.Manifest`).
7. `pkg/vein/view/asset_tags.blood` (`stylesheet_link_tag`, `javascript_importmap_tags`, `missing_asset`: the pattern to follow) and its tests.
8. Your note `plans/wp/WP-54.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`.

## The task (the plan's text)

**Files:** `pkg/vein/view/editor.blood`, `editor_tests.blood`, `plans/wp/WP-54.md`.

**Interfaces:** Consumes Task 2's logical asset names. Produces `vein.view.rich_text_editor` (W5-8) for Task 7.

- **Step 1:** tests with a `vein.assets.Manifest` test layer: "it links each Lexxy stylesheet"; "it loads `lexxy.js` as a module script with no nonce and no inline code"; "the element carries the name, id, value, upload URL, template and the three configuration attributes"; "a value holding `\"` and `<` is escaped"; "a manifest path that `is_safe_url` refuses is left out".
- **Step 2:** implement (W5-8; the ledger's `raw_trusted` place). Gates 1 to 3, 6. Commit.

## Seams as built by Task 1

`pkg/vein/view/editor.blood`: `pub struct EditorField { pub name: str, pub id: str, pub value: str, pub upload_url: str }` (real) and `pub fn rich_text_editor(field: EditorField) -> html.Html needs { vein.assets.Manifest }`, pending (`// pending: WP-54`); a never-called function in `pkg/vein/view/contract_tests.blood` names it. No manifest change (`vein.view` already depends on `vein.assets` and `vein.html`). The struct is the lead's ruling L5-lint (four `str` parameters in a row drew lint's `swappable_str_params` advice; no allowance is added): do not change it; if lint flags the seam, report it.

## Rulings that bind this task (quoted)

- **W5-8** (as amended by W5-15; the field's four strings in `EditorField`, L5-lint): writing, one per line, a `<link rel="stylesheet" href>` for `vendor/lexxy-variables.css`, `vendor/lexxy-content.css`, `vendor/lexxy-editor.css` (not `vendor/lexxy.css`, which only `@import`s the others) and `vein/editor.css`, in that order; `<script type="module" src="<lexxy.js path>"></script>` (same-origin, no nonce, no inline script); and `<lexxy-editor name id value data-direct-upload-url data-blob-url-template=":signed_id" remote-images="false" highlight='{"buttons":{"color":[],"background-color":[]}}' headings='["h2","h3","h4"]'></lexxy-editor>`. Paths come from the manifest and pass `is_safe_url`; it writes through `raw_trusted` as `javascript_importmap_tags` does (the ledger allows this one place).
- **W5T1-missing-asset** (Task 1): a logical name the manifest lacks, or a path `is_safe_url` refuses, writes the `<!-- missing asset: NAME -->` comment in that tag's place, as `stylesheet_link_tag` does (that is the plan's "left out": no tag for it).
- **E6**: the editor loads only on pages that have one; `application.js` does not import Lexxy.
- The `highlight` and `headings` attribute values are fixed texts in single quotes (they hold `"`): write them exactly; the field's `name`, `id`, `value` and `upload_url` are escaped attribute values (the value may hold a whole stored body).

## Named risks

- One more `raw_trusted` place: every hole in the sealed text is escaped or a manifest path that passed `is_safe_url`; the fixed texts are constants. Say so in a comment beside the seal, as `asset_tags.blood` does.
- A value holding `"`, `'`, `<`, `&` or U+0000 cannot end the attribute or the element.

## Review

The task review (sonnet).

## Gates and report

Global Constraints as in COMMON.md "Wave 5 conventions". Gates 1 to 3 and 6 on `pkg/vein/view` (7 for any guard you add); report the `pending:` count (one `WP-54` gone). Report as `impl-common.md` says, with "What users see" (the tags an editor page writes) and "Contract text for the lead".
