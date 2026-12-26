# WP-03c brief: Task 17: the example app grows (WP-03c)

Task 17 of `docs/superpowers/plans/2026-12-26-vein-wave-3.md` (the lead gives you the task text). Branch `w3/wp-03c-blog`, worktree `../vein.worktrees/wp-03c-blog`, cut from `wave-3` (prefix `w3`). Merged `--no-ff` by the lead. `examples/blog` is lead-owned; this task holds it. Starts after Tasks 2 to 16 **and 19, and Task 13** (S12 passed, so channels exist).

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 3 conventions", H13/H13a, the gate-8 notes).
2. This brief.
3. Your row in `plans/STATUS.md`: WP-03 (the example app row; the wave 3 hand-offs are in its notes) and the rows of the packages you use.
4. `plans/wp/ledger.md`: "Wave 2b" (W2B-1 to W2B-13), "Wave 2d" (H1 to H20, W2D-3), "Wave 3 (lead)" (W3-23, W3-30, W3-32, PF-27, S12).
5. `docs/design/2026-12-24-vein-design.md`: 9.9, 9.12, 9.13, 9.10, 9.16; 1.3 of the work-packages (the example app grows each wave).
6. `docs/design/2026-12-24-vein-contracts.md`: 16, 19, 20, 18, 22, 5.
7. `docs/design/2026-12-24-vein-work-packages.md`: WP-03 and wave 3 rows; section 9.
8. Your note `plans/wp/WP-03c.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`; it also records the manual browser check. Do not edit the ledger, STATUS or STATE.

## Scope and paths

- `examples/blog/` (regenerate with the built `vein`: `vein new blog --vein-path <workspace> --force`, then `vein generate scaffold Post title:str body:str`, `vein generate job Cleanup`, `vein generate authentication`; then by hand), `tools/vein-accept/steps.blood` and its tests (W3-23), `plans/wp/WP-03c.md`.
- Keep `blog_extra_tests.blood`; `examples/blog/main.blood` must lose the "not available in this version" arms (Task 14's generator now writes the real ones).

## By hand in the example (W3-23, W3-32, PF-27)

- `Post.create` broadcasts `vein.turbo.stream(.Prepend, "posts", views.posts.post(post))` on `"posts"` **inside the create transaction**; the index writes `vein.turbo.stream_from("posts")`.
- A `cover` attachment uploaded through the form's file field with `("data-direct-upload-url", vein.storage.DIRECT_UPLOADS_PATH)`; the controller attaches `blob_from_signed`; shown as a `Limit 400x300` variant with a `srcset` of the 400- and 800-wide variants' signed paths. **PF-27: `srcset` (and the `&` joint case) is written in a `vein.html"..."` template hole, never through `vein.view.tag`** (`tag` refuses URL lists).
- A `Comments` channel (Task 13 ran) that echoes a message to every subscriber of a post; `config/recurring.toml` runs `Cleanup` hourly.
- Tests to add: the index carries a `turbo-stream-source`; creating a post leaves one `vein_cable_messages` row; the cover variant is served `inline` with `nosniff`; the show page's `srcset` passes the gate and a `srcset` with a `javascript:` second token is refused (Review Focus 10); a form posted with a forged signed id attaches nothing; the `&` joint case from W3-32 (`frame` with `/a?x=1&y=2` style paths) in the template.
- `tools/vein-accept` (W3-23): gate 8 gains the steps `vein generate job Cleanup`, `vein generate mailer Notifications welcome`, `vein generate authentication`, then `vein test`, and checks that `GET /vein/cable/stream` without a token answers 404 and with one answers `text/event-stream`.

## Rulings that bind this task

- **W3-23**, **W3-30 (4)**, **W3-32**, **PF-27** (as above). **S12 passed**: the channel half of the manual check is required, not conditional.
- **PF-0**: wave 2d's markup gate and H20 apply; the example needs no `// vein:trusted`. If you think you need one, stop and report.
- Package tests open no port; the acceptance tool and the manual check are where sockets are used.

## Manual browser check (W3-30 (4), Q5; recorded in `plans/wp/WP-03c.md` with browser versions, and repeated by the owner at the checkpoint)

In Chrome and Firefox: `serve`, open `/posts`, create a post in a second window and the first updates; upload a 20 MiB cover and see `vein:upload:progress` events (a one-line listener typed in the console) and the attached variant; tamper with the checksum in the console-overridden request and see 422; send a channel message both ways, restart the server and see the subscription come back after `welcome`, and see no console errors; run two `jobs schedule` processes with a temporary every-minute cron (`* * * * *`), observed for two minutes, and see `Cleanup` pushed exactly twice (once per minute, never once per process), then put the cron back to hourly. If a browser is not available, record exactly what was not run; do not report it as run.

## Named risks you pin

Review Focus 10 (URL list or `&` joint in wave 3 markup) here and in Task 8; the manual check is the only net for script behaviour that `JsStyle`/`JsProtocol` and the transcript tests cannot see.

## STATUS hand-offs this task closes

Work-packages 1.3 (the example app grows each wave); the example half of gate 8. WP-03's wave 3 notes.

## Gates and report

Global Constraints of the wave plan apply: toolchain `0.0.23` first on `PATH`; no seam change; generated and hand-written code pass `blood check` and `blood lint` with 0 findings; commit by explicit paths, never push; name unlisted upstream symbols (P48). Gates 1 to 8 (gate 8 includes the new steps). Report as in COMMON.md, with the browser versions and results.
