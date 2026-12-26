# WP-38b brief: Task 14: generators: job, mailer, API controller; `main` wiring (WP-38b)

Task 14 of `docs/superpowers/plans/2026-12-26-vein-wave-3.md` (the lead gives you the task text). Branch `w3/wp-38b-generators`, worktree `../vein.worktrees/wp-38b-generators`, cut from `wave-3` (prefix `w3`). Merged `--no-ff` by the lead. Slot 1, after Tasks 5, 6, 10 **and 12** (PF-3). Tasks 19 and 13 wait for you (shared generator files).

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 3 conventions", H13/H13a, `vein.template.tags`).
2. This brief.
3. Your row in `plans/STATUS.md`: WP-38 (38a, 38b, 38c share it).
4. `plans/wp/ledger.md`: "Wave 2b" (P90, W2B-5), "Wave 2d", "Wave 3 (lead)" (W3-10, W3-11, W3-16, W3-18, PF-4, PF-7, PF-22, S13).
5. `docs/design/2026-12-24-vein-design.md`: 9.16, 9.11 (mail), 9.10, 7, 9.18 (API-only apps).
6. `docs/design/2026-12-24-vein-contracts.md`: 22, 23 (anchors), 2, 17, 18, 1.
7. `docs/design/2026-12-24-vein-work-packages.md`: WP-38 row.
8. Your note `plans/wp/WP-38b.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## Scope and paths

- `pkg/vein/gen/generators/features.blood` (bodies of `job` and `mailer`; the `channel` and `authentication` arms stay pending), new `generators/job.blood`, `mailer.blood`, `api_controller.blood`; `generators/app/main_file.blood`, `site.blood`, `manifest.blood`; `apps/vein/generate_cmd.blood` (the `job`, `mailer` and API `controller` arms; `channel` and `authentication` keep "arrives later" until Tasks 13 and 15); tests and conformance beside each; the golden facts in `gen/conformance/app_files_tests.blood`.
- Not yours: `generators/scripts/*` and `tools/vein-embed` (Task 12), `generators/app/config_files.blood` and `assets_files.blood` (Tasks 19 and 13 after you), `generators/deploy/` (Task 16), `pkg/vein/gen/generators/authentication.blood` (Task 15), `generators/channel.blood` (Task 13).
- Handed over from you: Task 15 uses your `mailer`; Tasks 19 and 13 take `config_files.blood`/`assets_files.blood`; Task 13 takes `generators/channel.blood`, `site.blood`; Task 16 uses `serve --prepare` in the Dockerfile `CMD`.

## Seams as built by Task 1b

- Kernel: `JobsCommand { Work(WorkArgs), Schedule, Relay, Failed, Retry(JobRef), Discard(JobRef) }` and `ServeArgs.prepare: bool = false` are real.
- The generated `main` (`generators/app/main_file.blood`) and `examples/blog/main.blood` answer `.Jobs(.Schedule)`, `.Jobs(.Relay)` and `serve --prepare` with "… is not available in this version of Vein", exit 1 (1b ruling 2), pinned by three golden facts in `gen/conformance/app_files_tests.blood`. **You replace those three arms and facts**; Task 17 updates `examples/blog`.
- `Queue.failed`, `revive`, `remove`, `trim_failed`, `recurring_from_toml`, `outbox_take` and `outbox_done` exist after Task 6; `check_times` after Task 5; `Previewer.Tools` and the storage and cable layers after Tasks 9 and 12.

## Rulings that bind this task

- **W3-18**: generated `main.blood` provides app-lifetime layers once, around the whole command `match`, with `// vein:layers` inside that `provide`; `Jobs` no longer derives `Copy`.
- **W3-11**: `jobs schedule` (reads `config/recurring.toml` with `recurring_from_toml`, runs `schedule` with restart on `Error.Database` and back-off), `jobs relay`, `serve --prepare` (create the database if missing and migrate under the migrator lock, then serve).
- **S13 passed**: the relay is a nested `provide` of the queue's database (`outbox_take(100)`, push each with `Options.key = "vein.outbox:<id>"`, `outbox_done`, sleep 1 s when empty); the app's database is the outer one (kept probe `tools/vein-upstream/probes/nested_db/`).
- **PF-7**: the generated `jobs retry` and `jobs discard` arms keep `JobRef`'s `all` (every failed job) as well as a single id; the shipped CLI already accepts it. `retry ID` and `discard ID` use `Id.parse`, `revive`/`remove`, "no failed job <id>" exit 1; `jobs failed` prints a table: id, queue, job, attempts, failed at, the first 80 bytes of the reason.
- **PF-4**: the generated initial migration already runs `vein.job.schema_sql` (Task 6 extends it); Task 12 added the cable and storage steps; add no duplicate `CREATE TABLE`.
- **PF-22**: generated app code uses program-constant purposes (not you: Task 15). **PF-0**: generated `.vein` files and any template scan go through `vein.template.tags`; generated markup obeys H13/H13a (`vein.html"..."`).
- `db check` adds `check_times<T>()` per model (W3-21). The mailer generator writes `app/mailers/<snake>.blood`, templates (`<action>.text.vein` and the HTML one), previews at `// vein:previews`, the `/vein/mail` route mounted only when `Current.diagnostics()`, `Jobs.Mail(vein.mail.Message)` at `// vein:jobs` once, deps at `// vein:deps`, the P87 grants at `// vein:grants`, `vein.mail.Delivery.File("tmp/mail")` at `// vein:layers`. The job generator writes `app/jobs/<snake>.blood` (`@derive(std.Json) pub struct <Name> {}` and `perform`) with a test using `vein.testing.run_jobs`. In an `--api` app, `generate controller` writes a JSON controller instead of refusing (W2B-5).
- Generated code passes `blood check` and `blood lint` with 0 findings when generated; compile proof in `examples/zzapp/` (deleted before the commit).

## Named risks you pin

Golden tests for every generator and every `main` arm; refusals (a job named `Mail`, a reserved word; plural equal to singular is fine for jobs).

## STATUS hand-offs this task closes

WP-38 row: `// vein:layers` anchor in `main`, `Jobs` without `Copy`, the P90 commands, a JSON controller generator for API apps, the real SMTP transport's first run (not in gate 8): if Q7 (a) allows, run a `mailpit` container on loopback and deliver one message through `Delivery.Smtp` with STARTTLS off and on, recorded in the note; else recorded as blocked. Also STATE 7: the `jobs failed|retry|discard` arms (operations are Task 6's) and the SMTP first run.

## Gates and report

Global Constraints of the wave plan apply: toolchain `0.0.23` first on `PATH`; no seam change; `vein.gen` stays pure (every file and edit pinned by a test); pending rule; commit by explicit paths, never push; name unlisted upstream symbols (P48). Gates 1 to 8 (gate 8 passes with the new full app). Report as in COMMON.md.
