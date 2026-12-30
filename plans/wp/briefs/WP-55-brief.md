# WP-55 brief: Task 7: Generators and the `vein` tool (WP-55)

Task 7 of wave 5 (`docs/superpowers/plans/2026-12-30-vein-wave-5-editor.md`; its text is below). Branch `w5/wp-55`, worktree `../vein.worktrees/wp-55`, cut from `wave-5` (prefix `w5`) after Tasks 3, 4, 5 and 6 have merged. Merged `--no-ff` by the lead. Group C, alone.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 5 conventions"; "Wave 4 conventions" for optional edits and `skip` lines).
2. This brief.
3. Your row in `plans/STATUS.md`: WP-55.
4. `plans/wp/ledger.md`, "Wave 5 (lead)": E9, W5-4, W5-5 (the pins), W5-8, W5-10, W5-11, W5-15; Task 1's rulings W5T1-route, W5T1-anchors, W5T1-param-editor; the lead's L5-lint and L5-transcript. The entries and notes of Tasks 2 to 6 (`plans/wp/WP-50.md` to `WP-54.md`). "Wave 4 (lead)": W4-25, L-first-only, L-richtext-api (the `rich_text` field kind as built), L-relay-root and L-recurring-anchor (optional anchors in 0.6.0 apps).
5. `plans/wp/WP-5-spike.md`: setup (the embed route the spike mounted in `Site.Web`; the form swap; the policy line in `web_config`), extra finding 2 (`web.content_security_policy` is not a setting in 0.6.0).
6. `docs/design/2026-12-24-vein-contracts.md`: 22 (**"The editor in an app"**, the `rich_text` field kind), 23 (the editor's rows), 29 ("The editor", "In an app"), 12 ("The editor's images"), 13 ("The editor helper"), 19 (`Files`' mount in `app/site.blood`).
7. `docs/design/2026-12-24-vein-design.md`: 9.14, 9.16 (`vein generate editor`).
8. Your note `plans/wp/WP-55.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`.

## The task (the plan's text)

**Files:** `pkg/vein/gen/generators/editor.blood` (new; `editor_plan`, `editor`), `rich_text.blood`, `templates.blood`, `scaffold.blood`, `scaffolding.blood`, `model.blood`, `app/site.blood` (route texts only), their tests and goldens, `apps/vein/cli.blood`, `generate_cmd.blood`, their tests, `plans/wp/WP-55.md`.

**Interfaces:** Consumes Tasks 2 to 6. Produces `pub fn vein.gen.editor(app: str, api_only: bool, editor: EditorFiles) -> Plan fails { Error }` and the `EditorFiles` argument on `model`, `resource`, `scaffold` (default `.Present`, so existing callers are unchanged).

- **Step 1:** tests: "the first rich_text field in a full app installs the editor files, pins, route and setting"; "a second one installs nothing more"; "an `--api` app installs no editor"; "`vein generate editor` on an app without anchors prints a skip line per anchor"; "on an app that has the editor it writes nothing"; "the form writes `rich_text_editor` for the field"; "`edit` fills it from `to_editor`"; "the route answers 200, 404, 422 and refuses a body over 1 KiB" (scratch app through `vein.testing`); "a post without the CSRF token is refused" (Review Focus 2). And, moved here from Task 5 by the lead's ruling L5-transcript: "the editor's upload sequence is answered end to end": the stand-in's exact request sequence (as Task 5 recorded it in `pkg/vein/richtext/js/README.md` and `plans/wp/WP-53.md`: the direct-upload request with the four keys and `X-CSRF-Token`, the bytes to the disk target, then `POST /vein/richtext/embeds` with `{"signed_id": S}`) replayed against a generated app through `vein.testing`, ending in `{"ref":…,"url":…}` whose `ref` a later save keeps as a `<vein-embed>`.
- **Step 2:** implement W5-11; `apps/vein` reads `EditorFiles` and adds `generate editor`.
- **Step 3 (Review Focus 5):** a scratch app made by the released `v0.6.0` tool with a `rich_text` field: `vein generate editor`, the hand swap from the notes, `vein ci` passes. Gates 1 to 7. Commit.

## Seams as built by Task 1

- `pkg/vein/gen/generators/editor.blood`: `@derive(Copy, Eq, Show) pub enum EditorFiles { Absent, Present }` (real) and `pub fn editor(app: str, api_only: bool, editor: EditorFiles) -> Plan fails { Error }`, pending (`// pending: WP-55`). Both named in `pkg/vein/gen/contract_tests.blood`.
- `model`, `resource` and `scaffold` do not have the `EditorFiles` argument yet: adding it (last, default `.Present`, its name yours) is yours.
- From the other tasks: `vein.gen.script_files(["lexxy", "vein_editor_upload"])` (Tasks 2, 5); `vein.view.rich_text_editor(field: vein.view.EditorField)` (Task 6; the struct is the lead's ruling L5-lint, so the generated form writes `vein.view.rich_text_editor(vein.view.EditorField { name: …, id: …, value: …, upload_url: vein.storage.DIRECT_UPLOADS_PATH })`); `vein.richtext.from_editor`, `to_editor`, `embed_answer`, `EMBEDS_PATH` (Task 3; `write` applies `from_editor` itself, so `create` and `update` need no change for it); `vein.web.Config.editor_images` honoured (Task 4).

## Rulings that bind this task (quoted)

- **W5-11** (as amended by W5-15): `EditorFiles { Absent, Present }` (the `vein` tool reads whether `assets/vendor/lexxy.js` exists); `model`, `resource` and `scaffold` with a `rich_text` field in a full app with `EditorFiles.Absent` add `editor_plan()`'s files and edits: the two scripts' files, the two pins at `# vein:pins`, the route at `// vein:mounts`, `// vein:site-needs` and `// vein:mount-impls`, `web.editor_images = true` in `config/app.toml`'s default section, and `web_config` in `main.blood` passing `web.editor_images` from the settings into `vein.web.Config`; every edit `optional` with a `skip` line for an app without the anchor. `vein generate editor` applies the same plan alone (refused in an `--api` app; on an app that has the editor it writes nothing and says so). Forms write `vein.view.rich_text_editor` in place of the `<textarea>`; `edit` fills it from `vein.richtext.to_editor`. The route: `POST EMBEDS_PATH`, JSON body `{"signed_id": S}` (at most 1 KiB), answers 200 with `embed_answer`'s JSON, 404 for `NotFound`, 422 for a body that is not that JSON; inside `Site.Web` (CSRF and session apply). API apps unchanged.
- **W5-5** (the pins): `"lexxy" = "vendor/lexxy.js"`, `"@rails/activestorage" = "vein/editor_upload.js"`. A pin and its file arrive together: `config/importmap.toml` refuses a pin whose asset is missing.
- **W5T1-route** (Task 1): a body over 1 KiB answers 413; no other method is routed (Review Focus 2: a `GET` gets what the pipeline gives an unrouted method).
- **W5T1-anchors** (Task 1): you fix the place of `web.editor_images = true` in `config/app.toml` and the anchor of the `web_config` edit in `main.blood`; contracts 23 gets the rows at your merge (put them under "Contract text for the lead").
- **W5T1-param-editor** (Task 1): `editor`'s third parameter is named `editor`; rename it if the body needs to call the function (a spelling, not a seam change).
- **L5-transcript** (the lead): the replay of the editor's upload script's request sequence is yours, as a test against a generated app through `vein.testing`; `vein.richtext` gains no test dependency.
- **E9**: an app with no `rich_text` field carries none of it; for an app made by 0.6.0, the command plus upgrade notes showing the one-line swap of each field's `<textarea>` for the editor in the app's own form (forms are the app's code; Vein does not rewrite them). `examples/blog` is moved by hand by the lead (Task 8), not by you.

## Named risks you pin (Review Focus 2 and 5)

2. **The embed route abused.** A forged, expired or `vein.richtext.embed`-signed `signed_id`, a 1 MiB body, a missing CSRF token, a `GET`. Expected: 404, 422, 413 or 403 as W5-11 and the pipeline say; nothing signed in a log line.
5. **An app made by 0.6.0 with a `rich_text` field**, after `vein generate editor` and the written hand swap, builds, lints 0 and passes its tests; anchors missing give `skip` lines.

## Review

A second, security-focused reviewer reads this task (the route, the CSRF path, what the generators write).

## Gates and report

Global Constraints as in COMMON.md "Wave 5 conventions". Gates 1 to 7 on `pkg/vein/gen` and `apps/vein` (gate 6 stays green without touching `examples/`); report the `pending:` count (0 once the `WP-55` marker is gone, if Tasks 3 and 6 merged). Scratch apps live outside the repository with their own `BLOOD_DB`. Report as `impl-common.md` says, with "What users see" (the command, the files and edits, the route's answers, the form, the upgrade swap) and "Contract text for the lead".
