# WP-50 brief: Task 2: Vendor and embed Lexxy (WP-50)

Task 2 of wave 5 (`docs/superpowers/plans/2026-12-30-vein-wave-5-editor.md`; its text is below). Branch `w5/wp-50`, worktree `../vein.worktrees/wp-50`, cut from `wave-5` (prefix `w5`). Merged `--no-ff` by the lead. Group A, beside Tasks 3 and 4; needs only Task 1. **Step 1 stops for the owner** (W5-3, D10): an expected stop, not a defect.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 5 conventions", and "Wave 3 conventions" for the scripts' embedding).
2. This brief.
3. Your row in `plans/STATUS.md`: WP-50.
4. `plans/wp/ledger.md`, "Wave 5 (lead)": E1, E2, E7, W5-2, W5-3, W5-4, W5-15; Task 1's rulings W5T1-files. "Wave 3 (lead)": W3-15 and PF-5 (scripts embedded by `tools/vein-embed`), D10 (Turbo's vendoring, the owner's look first), P92 (the binary holds only what `vein new` writes).
5. `plans/wp/WP-5-spike.md`: "Gem files" (every file, size and SHA-256 of `lexxy-1.0.7.gem`, the four CSS files and their `@import`s, the bundled libraries) and finding (a) (the code-language picker's `data:` arrow in `lexxy-editor.css`).
6. `docs/design/2026-12-24-vein-contracts.md`: 20 ("The third script and the vendored editor"), 22 ("Scripts in the binary", "The editor in an app").
7. `docs/design/2026-12-24-vein-design.md`: 5 (the approved list, D3), 9.14 (the editor).
8. `vendor/hotwire/README.md` and `vendor/hotwire/SHA256SUMS` (the shape to follow); `pkg/vein/gen/generators/scripts/hotwire.blood` and `files.blood`; `tools/vein-embed`.
9. Your note `plans/wp/WP-50.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`.

## The task (the plan's text)

**Files:** `vendor/lexxy/**`, `pkg/vein/gen/generators/scripts/lexxy.blood` (new), `scripts/files.blood`, `scripts/files_tests.blood`, `tools/vein-check` (the vendored-checksum rule only), `plans/wp/WP-50.md`.

**Interfaces:** Produces `vein.gen.script_files(["lexxy"])` returning the W5-4 files, and the logical asset names `vendor/lexxy.js` and `vendor/<css>` for Tasks 6 and 7.

- **Step 1:** download the gem (newest release), record its URL and SHA-256, extract `lexxy.min.js` and the CSS, read each bundled library's licence; stop and report version, URL and every SHA-256 for the owner (W5-3). Commit only after the lead's word.
- **Step 2:** tests in `files_tests.blood`: "`lexxy` writes the build, its stylesheets, its licence and its notices"; "each embedded file's SHA-256 is the one in `vendor/lexxy/SHA256SUMS`".
- **Step 3:** `tools/vein-embed` writes `lexxy.blood`; `files.blood` gains the arm; the checksum rule covers `vendor/lexxy/`. `lexxy.blood` also holds `VEIN_EDITOR_CSS` (W5-15: the picker arrow without a `data:` image; Task 0's report names the selector), written by `"lexxy"` as `assets/vein/editor.css`; a test: "the editor stylesheet holds no `data:` URL".
- **Step 4:** measure `blood build apps/vein` time and binary size before and after (W5-4). Gates 1 to 3, 6. Commit.

## What Task 1 left you

Nothing is pending for this task: no stub names Lexxy. `plans/wp_map.yml` gives you `vendor/lexxy` and `pkg/vein/gen/generators/scripts/lexxy.blood`, and by hand-over `scripts/files.blood`, `files_tests.blood`, `tools/vein-embed` (if it needs a change) and `tools/vein-check`'s vendored-checksum rule only (Task 5 holds the rest of `tools/vein-check` after you). The `ScriptOwner` table in `tools/vein-check/owners.blood` gets `lexxy.blood`'s row from Task 5 (W5-13); do not add it.

## Rulings that bind this task (quoted)

- **W5-3** (as amended by W5-15): `vendor/lexxy/` holds `lexxy.js` (the gem's `app/assets/javascript/lexxy.min.js`, renamed), the gem's four CSS files under their own names (`lexxy.css`, `lexxy-variables.css`, `lexxy-content.css`, `lexxy-editor.css`), `LICENSE-lexxy`, `NOTICES` (each bundled library's name, version and licence text: Lexical and its `@lexical/*` packages, DOMPurify, marked, Prism, `@preact/signals-core`, and any other the bundle carries; every version taken from its npm package, for example the npm `@37signals/lexxy@<version>` lock or `package.json`, not from the bundle), `README.md` in `vendor/hotwire/README.md`'s shape, `SHA256SUMS`. The version is the newest `lexxy` gem release when this task starts (1.0.7 at the opening, created 2026-12-29). Before committing, the lead shows the owner version, gem URL, gem SHA-256 and file SHA-256s (D10).
- **W5-4**: `pkg/vein/gen/generators/scripts/lexxy.blood` holds `LEXXY_JS`, one constant per CSS file, `LEXXY_LICENSE`, `LEXXY_NOTICES`, written by `tools/vein-embed`; `scripts/files.blood` gains `"lexxy"` (`assets/vendor/lexxy.js`, `assets/vendor/<css names>`, `assets/vendor/LICENSE-lexxy`, `assets/vendor/NOTICES-lexxy`) and, from Task 5, `"vein_editor_upload"`. Record `blood build apps/vein` wall time and binary size before and after; more than twice the time or a failed build stops for the lead (design R5).
- **W5-15** (for this task): `VEIN_EDITOR_CSS` is a Vein-authored stylesheet that redraws the code-language picker's arrow without a `data:` image, written as `assets/vein/editor.css` by `"lexxy"`; Task 6 links it after the three Lexxy stylesheets. It is CSS, not JavaScript, and holds no `data:` URL (a test says so).
- **E7, D3**: Lexxy is vendored data, like Turbo; vendored files are not Vein-authored and `JsStyle` does not read them. The gem was downloaded into its own empty folder by the spike and nothing from it was run: do the same (scratch outside the repository; nothing from the gem is executed).

## Named risks you pin

- The embedded copies equal their sources byte for byte (the checksum rule covers `vendor/lexxy/`; Task 5 adds the per-copy equality of W5-13).
- R5: 832 KB of JavaScript embedded as text strains `blood build` of `vein`. Measure; over twice the time, or a failed build, stop for the lead (the fallback, shipping the file beside the binary, is forbidden by G1 and would go to the owner).
- A notice left out: every library the bundle carries has its name, version and licence text in `NOTICES` (the spike found `@preact/signals-core`, which the design missed).

## Review

The task review (sonnet). The owner sees the version and checksums before the vendored commit.

## Gates and report

Global Constraints as in COMMON.md "Wave 5 conventions". Gates 1 to 3 and 6 (gate 1 on `pkg/vein/gen` and `tools/vein-check`); report the `pending:` count (6, unchanged). Report as `impl-common.md` says, with "What users see" (the files a new editor app gets, the binary's size) and "Contract text for the lead".
