# WP-52 brief: Task 4: The editor's image source in the policy (WP-52)

Task 4 of wave 5 (`docs/superpowers/plans/2026-12-30-vein-wave-5-editor.md`; its text is below). Branch `w5/wp-52`, worktree `../vein.worktrees/wp-52`, cut from `wave-5` (prefix `w5`). Merged `--no-ff` by the lead. Group A, beside Tasks 2 and 3; needs only Task 1.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 5 conventions").
2. This brief.
3. Your row in `plans/STATUS.md`: WP-52.
4. `plans/wp/ledger.md`, "Wave 5 (lead)": E8, E10, W5-10, W5-15; Task 1's rulings W5T1-img-src-name and W5T1-early. "Wave 4 (lead)", "Task 7 (WP-43a, …)": the lead's ruling L-csp-hash (the default policy, no `csp-nonce` meta, Turbo's bar by hash), L-hosts-signal (the shape of `serve`'s start warning).
5. `.superpowers/reports/csp-img-blob-review.md` in the main checkout (the security review behind E10; read-only, git-ignored).
6. `plans/wp/WP-5-spike.md`: finding (a) (every report the editor causes, by kind and browser) and finding (g) (the `blob:` preview, and a `blob:` tab showing only the image).
7. `docs/design/2026-12-24-vein-contracts.md`: 12 (`Config`, "The default policy", "Early replies", **"The editor's images"**), 24 (the `vein.web.serve` log target).
8. Your note `plans/wp/WP-52.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`.

## The task (the plan's text)

**Files:** `pkg/vein/web/config.blood`, the pipeline file that writes the policy header, their tests, `plans/wp/WP-52.md`.

**Interfaces:** Produces `web.editor_images` and `EDITOR_IMG_SOURCE` (W5-10) for Task 7.

- **Step 1 (Review Focus 4):** tests: "with `editor_images` false the policy is the default text"; "with it true the policy is exactly `default-src 'self'; script-src 'self' 'nonce-N'; style-src 'self' 'sha256-WAyOw4V+FqDc35lQPyRADLBWbuNK8ahvYEaQIYF1+Ps='; base-uri 'self'; img-src 'self' blob:`"; "`blob:` appears in no other directive"; "a configured policy that names `img-src` is left unchanged"; "`serve` warns once at start in that case"; "the settings key `web.editor_images` reads `true`".
- **Step 2:** implement; mutation check (drop `'self'` from the constant → a test fails). Gates 1 to 3, 6, 7. Commit.

## Seams as built by Task 1

- `pkg/vein/web/config.blood`: `pub editor_images: bool = false` on `Config` (documented; no effect yet) and `pub const EDITOR_IMG_SOURCE: str = "img-src 'self' blob:"`. Two contract tests in `pkg/vein/web/contract_tests.blood` hold the default and the exact text. Nothing is pending for this task: make the policy honour them.
- Where the policy is written today: `pkg/vein/web/pipeline/pipeline.blood` (the visit's reply) and `pkg/vein/web/pipeline/early.blood` (`finish_early`); `serve`'s start warnings are in `pkg/vein/web/pipeline/serve.blood` (the empty-hosts `Warn`, L-hosts-signal, is the shape to follow). The map gives you `pkg/vein/web/config.blood` and, by hand-over from WP-23, the policy's assembly in `pkg/vein/web/pipeline/` and `serve`'s warning, with their tests.
- "The settings key `web.editor_images` reads `true`": the key is read by the generated app's `Settings` (Task 7 writes that and `web_config`); in this task, show that a `Config` built with `editor_images: true` gives the policy, and, if `vein.web` itself reads settings anywhere for `Config`, that the key is read there. If the settings test has no home in `vein.web`, say so in your note and leave it to Task 7.

## Rulings that bind this task (quoted)

- **W5-10**: `vein.web.Config` gains `pub editor_images: bool = false` (settings key `web.editor_images`) and `pub const EDITOR_IMG_SOURCE: str = "img-src 'self' blob:"`. When true, an HTML reply's policy is the configured text plus `"; "` plus `EDITOR_IMG_SOURCE`, unless the configured text already names `img-src` (then unchanged, and `serve` logs one `Warn` at start).
- **E10**: adopt `img-src 'self' blob:` app-wide in an app with the editor, never elsewhere; never in `default-src` or any other directive; `'self'` kept; a test holding the exact string; a named constant for apps that write their own policy (like `TURBO_PROGRESS_BAR_STYLE_SOURCE`); the security page says it.
- **E8 / W5-15**: the style rule does not change, and `data:` is never added to `img-src`. The reports the editor still causes (`style-src-attr` with tables and, in WebKit, formatted text; one per upload-button click; `img-src data:` once per image upload) are known limits.
- **W5T1-img-src-name** (Task 1): "already names `img-src`" is read as a directive name in any letter case. State the exact rule you build in your note (a directive is a name at the start of the text or after a `;`, white space aside).
- **Global constraint**: the default `content_security_policy` text does not change. Early replies drop `'nonce-{nonce}'` sources as today; they get `EDITOR_IMG_SOURCE` too when `editor_images` is true (contracts 12; Task 1's ruling W5T1-early).

## Named risks you pin (Review Focus 4)

**Policies of every shape.** `editor_images` false, true, true with an app policy that already names `img-src`; the exact string in each, for the visit's reply and an early reply. The start warning names the setting, never the policy's text, and is logged once.

## Review

A second, security-focused reviewer reads this task (the policy header).

## Gates and report

Global Constraints as in COMMON.md "Wave 5 conventions". Gates 1 to 3, 6 and 7 on `pkg/vein/web` (and 4 and 5 if you touch a folder with a `fuzz:` test); report the `pending:` count (6, unchanged by this task). Report as `impl-common.md` says, with "What users see" (the setting, the exact header, the warning) and "Contract text for the lead".
