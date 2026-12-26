# WP-30b: generated full apps gain Hotwire, live updates and files (wave 3 Task 12)

Branch `w3/wp-30b`, cut from `wave-3` at 2a1f1ee (Tasks 2, 3, 5, 6, 8 and 9 merged). Brief
`plans/wp/briefs/WP-30b-brief.md`.

## Read

AGENTS.md; `plans/wp/briefs/COMMON.md` (Wave 3 conventions); the brief; STATUS row WP-30; ledger
"Wave 3 (lead)" (W3-3, W3-4, W3-15, W3-16, W3-27, PF-0, PF-4, PF-5, PF-6, Q4, Q9) and the Task 2,
3, 8 and 9 sections; the Task 12 plan text; design 7; contracts 19, 20, 22, 23; the generator
(`pkg/vein/gen/generators/app/`), `tools/vein-check` (`root.blood`, `owners.blood`, `js.blood`);
upstream `http.Exchange`, `http.RoutePolicy`, `http.BodyPlan`, `http.CompletedBody`,
`http.ExchangeHeadVerdict` and the server's body cap (`server/app_service.blood`) at 0.0.23.

## Scope

- New: `tools/vein-embed/` (`package.blood`, `main.blood`, `embed.blood`, tests);
  `pkg/vein/gen/generators/scripts/hotwire.blood` (written by `vein-embed`), `scripts/files.blood`
  (`script_files`) and its tests; `tools/vein-check/scripts_tests.blood`.
- Changed: `pkg/vein/gen/generators/app/` (`site.blood`, `main_file.blood`, `manifest.blood`,
  `config_files.blood`, `assets_files.blood`, `deploy_files.blood` for `.gitignore`, `api.blood`
  so `--api` output stays as it was), `generators/scaffolding.blood` (the file list) and the
  golden tests (`generators/app_tests.blood`, `conformance/app_files_tests.blood`).

## Rulings

(Filled in as they are taken.)
