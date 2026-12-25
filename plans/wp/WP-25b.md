# WP-25b: `vein.view` forms and error messages

Task 10 of the wave 2a plan (brief `plans/wp/briefs/WP-25b-brief.md`, task brief
`.superpowers/sdd/2026-12-25-vein-wave-2a/task-10-brief.md`).

## Read

- `AGENTS.md`, `plans/wp/briefs/COMMON.md`, `plans/wp/briefs/WP-25b-brief.md`, `plans/wp/WP-25a.md`
  (rulings W2-24 and W2-25), the WP-25b row of `plans/STATUS.md`.
- Design 9.9, contracts 13 and 1.
- Code used: `vein.view` (`tags.blood`: `void_tag`, `tag`, `push_attrs`, `has_control_byte`,
  `is_same_site`, `override_of`), `vein.html` (`escape`, `raw_trusted`, `is_safe_url`, `concat`),
  `vein.model` (`Fields`, `Named`, `Errors`, `Issue`, `Kind`, `Kind.key`), `vein.i18n`
  (`Catalog.lookup`, `Catalog.fallbacks`, `Locale.current`), `vein.inflect.humanize`,
  `vein.web` (`CSRF_FIELD`, `METHOD_FIELD`).

## Scope

`pkg/vein/view/form.blood`, `error_messages` in `text.blood`, their tests
(`form_tests.blood`, `errors_tests.blood`, `conformance/form_markup_tests.blood`), and the
test-only `Post` in `contract_tests.blood` (moved to `form_tests.blood` as the brief's derived
model, since one package's test files share one namespace).

## Rulings

(filled in as they are taken)
