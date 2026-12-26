# WP-30b brief: Task 12: generated apps gain Hotwire, live updates and files (WP-30b)

Task 12 of `docs/superpowers/plans/2026-12-26-vein-wave-3.md` (the lead gives you the task text). Branch `w3/wp-30b-apps`, worktree `../vein.worktrees/wp-30b-apps`, cut from `wave-3` (prefix `w3`). Merged `--no-ff` by the lead. Slot 1, after Tasks 3, 8 **and 9** (PF-3: it provides `Previewer.Tools`).

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 3 conventions").
2. This brief.
3. Your row in `plans/STATUS.md`: WP-30 (30a and 30b share it).
4. `plans/wp/ledger.md`: "Wave 2b" (P85 to P96), "Wave 2d", "Wave 3 (lead)" (W3-3, W3-4, W3-15, W3-16, W3-27, PF-4, PF-5, PF-6, PF-0, Q4, Q9).
5. `docs/design/2026-12-24-vein-design.md`: 7 (the composition root), 9.9, 9.12, 9.13, 9.16, 5 (the approved list and D3).
6. `docs/design/2026-12-24-vein-contracts.md`: 22, 23, 1, 16, 19, 20.
7. `docs/design/2026-12-24-vein-work-packages.md`: WP-30 row (wave 3).
8. Your note `plans/wp/WP-30b.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## Scope and paths

- Create (WP-30 owns them in `plans/wp_map.yml`): `pkg/vein/gen/generators/scripts/hotwire.blood` (constants only: Turbo, Stimulus and both licences as `priv const` byte strings `b"…"` with `\xNN` escapes; text literals refuse `\xNN` past ASCII, `plans/upstream.md`) and `scripts/files.blood` (`script_files(names: [str]) -> Vec<File>`, `BadName` for an unknown name; knows `"turbo"`, `"stimulus"`; Tasks 19 and 13 add `"vein_upload"` and `"vein_cable"`).
- Create: `tools/vein-embed/` (`package.blood`, `main.blood`; a workspace member owned by WP-30, kept in the repository; `blood run vein_embed.main -- <source> <namespace const> <out>` reads one script file and writes one embedded `.blood` file; Tasks 19 and 13 run it for theirs). Task 1b already pinned `tools/vein-embed` as a member in the `Scope.of` tests.
- Create: `tools/vein-check/scripts_tests.blood` (PF-5: the checksum test, one case per embedded script, SHA-256 equal to the line in `vendor/hotwire/SHA256SUMS`; Tasks 19 and 13 add theirs). 1b deliberately did not use that filename.
- Modify: `pkg/vein/gen/generators/app/*.blood` and tests (W3-16): `site.blood`, `main_file.blood`, the manifest, `config_files.blood`, `assets_files.blood`, the initial migration, `.gitignore` lines. `pkg/vein/gen/graph.blood` rows stay (contracts 1 already lists the packages).
- Handed over from you: after Task 14 merges, Task 19 and then Task 13 each get `config_files.blood` and `assets_files.blood`; Task 16 later owns `deploy_files.blood`; Task 13 later edits `site.blood` for the socket route.

## Dependencies

After Tasks 3 (storage), 8 (`vein.turbo`) and 9 (`Previewer.Tools`). `vein.cable` (Task 2) is already merged before Task 8.

## Seams as built by Task 1b

- The generated `main` and `examples/blog` print "not available in this version" for `jobs schedule`, `jobs relay` and `serve --prepare` (1b ruling 2; three golden facts in `gen/conformance/app_files_tests.blood`). **Leave those arms alone**; Task 14 replaces them. `Jobs` still derives `Copy` until Task 14.
- `ScriptOwner` (`tools/vein-check/owners.blood`): `files.blood` and `hotwire.blood` are WP-30's, `vein_upload.blood` WP-31's, `vein_cable.blood` WP-34's; `plans/wp_map.yml` lists those per-file entries (the 1c-docs part). `tools/vein-check/js.blood` and `owners.blood` exist; add nothing to them.
- `vendor/hotwire/` holds Turbo 8.0.23 (203,701 bytes), Stimulus 3.2.2 (88,680 bytes), `SHA256SUMS` and licences.

## Rulings that bind this task

- **W3-15**: scripts in the binary: one embedded file per script in `scripts/`, each written by `tools/vein-embed`; paths in apps: `assets/vendor/turbo.js`, `assets/vendor/stimulus.js`, `assets/vendor/LICENSE-turbo`, `assets/vendor/LICENSE-stimulus`, `assets/vein/cable.js`, `assets/vein/upload.js`.
- **PF-5**: `script_files` lives in `scripts/files.blood`; `hotwire.blood`, `vein_cable.blood`, `vein_upload.blood` hold constants only.
- **W3-16** (Q4 (a), Q9 (a)): generated **full** apps provide `Site.Root`, `Site.Tick`, `http.SseHub.Memory(http.SseHubConfig {})`, `vein.cable.PubSub.Db`, `vein.cable.Listeners.Memory(vein.cable.ListenerLimits {})`, `vein.storage.Blobs.Disk("storage")`, `vein.storage.Previewer.Tools`, in place of `http.Exchange.FromApp`, `http.Ticker.None`, `http.SseHub.None`; `serve` passes `tick_ms: .Some(100)` (W3-3). `Site.Root needs { http.App, http.SseHub, vein.crypto.Keys, vein.cable.Listeners }`, `Site.Tick needs { vein.cable.PubSub, http.SseHub, vein.cable.Listeners, std.Log }`; dependencies `vein.cable`, `vein.turbo`, `vein.storage`; `config/importmap.toml` pins `@hotwired/turbo` and `@hotwired/stimulus`; `assets/application.js` imports Turbo, imports `Application` from Stimulus and runs `window.Stimulus = Application.start()` (the app's own entry module, D3 holds). `--api` apps are unchanged. `.gitignore` gains `storage/`.
- **PF-4**: the initial migration already runs `vein.job.schema_sql`; you add only the cable and storage `schema_sql` steps (`db/migrate/<v>_create_vein_tables.blood` through `Migration.execute`); no duplicate `CREATE TABLE`.
- **PF-6**: `Files` is mounted in `Site.Web` (through the visit, so CSRF and the session apply to `direct_upload`), not answered in `Site.Root`; `Site.Root.check_head` only chooses the body plan (`BodyPlan.Spool` up to 100 MiB for `PUT /vein/files/disk/{token}`, the default otherwise). You write `check_head`. **If `Site.Web` cannot route `Files`, report DONE_WITH_CONCERNS with the reason** (a `Site.Root` mount would skip CSRF on blob creation).
- **PF-0**: generated markup (including `.vein` files) obeys H13/H13a; no `// vein:trusted` marker is needed. **W3-18** is Task 14's.
- The app's generated tests gain: `GET /vein/cable/stream` with no token answers 404; `GET /vein/cable/stream?s=<stream_path("posts")>` through `Site.Root.handle` answers `Outcome.Sse` (an exchange-level test; `http.call` reaches only the `http.App`).
- Generated code passes `blood check`/`blood lint` with 0 findings the moment it is generated; compile proof in `examples/zzapp/` with the `Workspace` source (`vein views build`, `blood check`, `blood lint`, `blood test`), deleted before the commit.

## Named risks you pin

Embedded scripts equal their `SHA256SUMS` lines byte for byte (mutation: change a byte of a constant; the checksum test must fail); `script_files` refuses an unknown name; the file list of a full app and each new line are golden; `--api` output is unchanged.

## STATUS hand-offs this task closes

WP-30 row: nothing beyond what 30a closes. Delivers the wave's promise for new apps (work-packages 8) and the W3-16 defaults; closes STATE 7's "wire `Site.Root`/`Site.Tick` into generated apps" (design 7).

## Review

A second, security-focused reviewer reads this task (the embedded scripts and their checksums).

## Gates and report

Global Constraints of the wave plan apply: toolchain `0.0.23` first on `PATH`; no seam change; `vein.gen` stays pure (no capabilities; every file and edit pinned by a test); pending rule; commit by explicit paths, never push; name unlisted upstream symbols (P48). Gates 1 to 8 (gate 8 passes with the new full app). Report as in COMMON.md.
