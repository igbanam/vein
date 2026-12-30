# WP-53 brief: Task 5: The upload stand-in and its checks (WP-53)

Task 5 of wave 5 (`docs/superpowers/plans/2026-12-30-vein-wave-5-editor.md`; its text is below). Branch `w5/wp-53`, worktree `../vein.worktrees/wp-53`, cut from `wave-5` (prefix `w5`) after Tasks 2 and 3 have merged. Merged `--no-ff` by the lead. Group B, beside Task 6.

## Read first, in order

1. `AGENTS.md` (the JavaScript line: three scripts, budgets 8, 6 and 6 KiB) and `plans/wp/briefs/COMMON.md` ("Wave 5 conventions"; "Wave 3 conventions" for the scripts' rules W3-27 to W3-30).
2. This brief.
3. Your row in `plans/STATUS.md`: WP-53.
4. `plans/wp/ledger.md`, "Wave 5 (lead)": E3, W5-5, W5-6 (`EMBEDS_PATH`), W5-13, W5-15, PF5-2; the lead's rulings L5-surface and L5-transcript (they amend W5-13 and the plan's Step 3). "Wave 3 (lead)": W3-22, W3-27, W3-29, W3-30, PF-5, PF-24 (fixtures are in-memory strings, never `.js` files). Task 2's and Task 3's entries (when the lead has written them) and their notes `plans/wp/WP-50.md`, `WP-51.md`.
5. `plans/wp/WP-5-spike.md`: setup ("a hand-written W5-5 stand-in, 3,214 bytes"), findings (b) (the template trick), (f) (the requests the stand-in sent, each with `X-CSRF-Token`), extra finding 3 (Lexxy assigns `delegate` after constructing), and "Imports in `lexxy.min.js`".
6. `docs/design/2026-12-24-vein-contracts.md`: 20 ("Vein-authored scripts", **"The third script and the vendored editor"**), 19 ("Direct uploads v1" and its `JsProtocol` lists), 29 ("The editor": `embed_answer`, `EMBEDS_PATH`).
7. `pkg/vein/storage/js/vein_upload.js` and its `README.md` (the protocol and the form to follow; it does not change), `tools/vein-check/js.blood`, `rules.blood`, `owners.blood`, `scripts_tests.blood`.
8. Your note `plans/wp/WP-53.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`.

## The task (the plan's text)

**Files:** `pkg/vein/richtext/js/vein_editor_upload.js`, `js/README.md`, `js/SHA256SUMS`, `pkg/vein/gen/generators/scripts/vein_editor_upload.blood`, `scripts/files.blood` (its arm), `tools/vein-check/js.blood`, `rules.blood`, `scripts_tests.blood`, `js_tests.blood`, `plans/wp/WP-53.md`. (`plans/wp_map.yml` is the lead's: Task 1 wrote the owners, PF5-2.) Not `pkg/vein/richtext/transcript_tests.blood`: the lead's ruling L5-transcript removed it from this task.

**Interfaces:** Consumes W5-5, W5-6 (`EMBEDS_PATH`), Task 2's vendored `lexxy.js`. Produces `vein.gen.script_files(["vein_editor_upload"])` for Task 7.

- **Step 1:** the `tools/vein-check` tests of W5-13 as amended by L5-surface (below), each with in-memory fixtures (PF-24), watched failing.
- **Step 2:** write the stand-in to W5-5 and contracts 20; README with purpose, protocol pointer, budget, checks.
- **Step 3:** (removed by L5-transcript) the plan's transcript test over `http.call` is not written here: `vein.richtext` gains no test dependency, and the replay of the stand-in's exact request sequence (the direct upload, then `POST EMBEDS_PATH`) is Task 7's, against a generated app through `vein.testing`. Write the exact sequence your script sends (method, path, headers, body keys, in order) into `js/README.md` and your note so that Task 7 replays it.
- **Step 4:** `SHA256SUMS`, `tools/vein-embed`, the `files.blood` arm. Gates 1 to 3, 6. Commit.

## What Task 1 left you

Nothing pending for this task. `vein.richtext.EMBEDS_PATH` is real (`pkg/vein/richtext/editor.blood`); `embed_answer` is Task 3's and is built before you start. The map gives you `pkg/vein/richtext/js` and `scripts/vein_editor_upload.blood`, and by hand-over `scripts/files.blood` and `tools/vein-check`'s rules (`js.blood`, `rules.blood`, `owners.blood`, `scripts_tests.blood`, `js_tests.blood` and their tests). Add the two `ScriptOwner` rows to `owners.blood`'s table: `scripts/lexxy.blood` → `WP-50`, `scripts/vein_editor_upload.blood` → `WP-53` (the map already names them so). Do not touch `pkg/vein/richtext/package.blood` (L5-transcript).

## Rulings that bind this task (quoted)

- **W5-5**: the stand-in exports only `class DirectUpload` with `constructor(file, url, delegate)`, a writable `delegate`, and `create(callback)`. It runs contracts 19's protocol (SHA-256, `POST url`, bytes to the target through an `XMLHttpRequest` passed first to `delegate.directUploadWillStoreFileWithXHR(xhr)`; `directUploadWillCreateBlobWithXHR(xhr)` for the first request), then `POST "/vein/richtext/embeds"` with JSON `{"signed_id": S}`, and calls `callback(null, {signed_id: url, attachable_sgid: ref, filename, content_type, byte_size, previewable: false})`, or `callback(error)` on any failure. It carries its own copy of the protocol steps (contracts 20: no dependencies; importing `vein_upload.js` would also run its `start()`), so `vein_upload.js` does not change. Budget 6,144 bytes. Import-map pins: `"lexxy" = "vendor/lexxy.js"`, `"@rails/activestorage" = "vein/editor_upload.js"` (Task 7 writes them).
- **W5-13**: `ScriptPlace` and `Checksum` know the third script and `vendor/lexxy/SHA256SUMS`; `JsStyle` budget 6,144 for it; `JsProtocol` lists for it; `ScriptOwner` rows for `lexxy.blood` and `vein_editor_upload.blood`; a test that the vendored `lexxy.js` still holds `import('@rails/activestorage')`, `new DirectUpload(`, `.create(`, `directUploadWillCreateBlobWithXHR`, `directUploadWillStoreFileWithXHR` and reads `attachable_sgid`, `signed_id`, `filename`, `content_type`, `byte_size`, `previewable`; that the stand-in defines them; that its embeds path equals `vein.richtext.EMBEDS_PATH`; that the two upload scripts' protocol keys are equal; that every embedded copy equals its source.
- **L5-surface** (the lead, accepting Task 1's W5T1-surface): the conformance test holds, in the vendored `lexxy.js`, exactly the texts the minified file really has:
  1. the dynamic import as it appears, `import("@rails/activestorage")` (double quotes; not W5-13's single-quoted spelling);
  2. `.create(`;
  3. `directUploadWillCreateBlobWithXHR`;
  4. `directUploadWillStoreFileWithXHR`;
  5. the blob keys it reads: `attachable_sgid`, `signed_id`, `filename`, `content_type`, `byte_size`, `previewable`.
  The constructor call is minified: 1.0.7 has `new e(this.file,this.uploadUrl,this)` (the imported class under a one-letter name), so `new DirectUpload(` is not in the vendored file and is not held there; record that in your note. The stand-in itself still defines `class DirectUpload` with `constructor(file, url, delegate)` and `create(callback)`, calls both delegate names and writes those keys, and a test says so. If the vendored file you find (Task 2's version) spells any of 1 to 5 differently, stop and report rather than loosen the test.
- **L5-transcript**: no `pkg/vein/richtext/transcript_tests.blood`, no new test dependency for `vein.richtext`; the replay is Task 7's.
- **Contracts 20's form**: one ES2017 module, no dependencies, no build step, not minified, ASCII, two-space indent, at most 100 columns, a header comment naming the contracts section, none of `FORBIDDEN_JS`; `X-CSRF-Token` only on a same-origin request (`location.origin` on the line or within the 5 lines above); listed in its folder's `SHA256SUMS`; embedded by `tools/vein-embed`.
- Lexxy assigns `upload.delegate` after constructing: read `this.delegate` when calling it (spike, extra finding 3).

## Named risks you pin

- A Lexxy upgrade that moves the surface fails the gates (the conformance test).
- The stand-in and `vein_upload.js` drift apart on the protocol (a test holds their keys equal).
- The CSRF token goes only to `location.origin`; the bytes' target may be another origin (S3) and never gets it.
- Nothing signed (the upload's `signed_id`, the `ref`) is written anywhere but the requests and the callback.

## Review

A second, security-focused reviewer reads this task (a script that sends the CSRF token, and the checks that hold a vendored file).

## Gates and report

Global Constraints as in COMMON.md "Wave 5 conventions". Gates 1 to 3 and 6 (gate 1 on `pkg/vein/richtext`, `pkg/vein/gen` and `tools/vein-check`; 4, 5 and 7 where you add a guard or a `fuzz:` test); report the `pending:` count. Report as `impl-common.md` says, with "What users see" (the file `assets/vein/editor_upload.js`, its pin, what the editor's upload sends) and "Contract text for the lead".
