# WP-25a: `vein.view` pages, tags, asset tags, text and number helpers

Task 9 of the wave 2a plan (brief `plans/wp/briefs/WP-25a-brief.md`, task brief
`.superpowers/sdd/2026-12-25-vein-wave-2a/task-9-brief.md`).

## Read

- `AGENTS.md`, `plans/wp/briefs/COMMON.md`, `plans/wp/briefs/WP-25a-brief.md`, `plans/wp/WP-22.md`.
- Design 9.4 (`vein.html` and `vein.view`), 9.9 (`vein.assets`), decisions D1 to D12.
- Contracts 13 (`vein.view`), 14 (`vein.cache`), 1 (graph and capabilities).
- Wave 1 code used: `vein.html` (`escape`, `raw_trusted`, `is_safe_url`, `concat`, the tagged
  string), `vein.dom` (`sanitize`, `Policy.basic`, `parse_fragment`, `strip_tags`), `vein.i18n`
  (`Catalog`, `Locale`, `l_time`, `t_count`), `vein.zone.local`, `vein.inflect.pluralize`,
  `vein.cache.Store`, `vein.web` (`Csrf`, `Flash`, `Current`, `CSRF_FIELD`, `METHOD_FIELD`).

## Scope

`pkg/vein/view/page.blood`, `tags.blood`, `asset_tags.blood`, `text.blood` (not
`error_messages`), `numbers.blood`, `fragments.blood`, `contract_tests.blood` and their tests.
Not `form.blood` or `error_messages` (WP-25b, Task 10): both keep `// pending: WP-25`.

## Rulings

(Filled in as the work proceeds.)
