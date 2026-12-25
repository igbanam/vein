# WP-23a: `vein.web` before routing, redirects, freshness, rate limit and sent files

Task 6 of the wave 2a plan (brief `plans/wp/briefs/WP-23a-brief.md`).

## Read

- `AGENTS.md`, `plans/wp/briefs/COMMON.md`, `plans/wp/briefs/WP-23a-brief.md`, `plans/wp/WP-22.md`.
- Design 7 (the composition root) and 9.8 (`vein.web`), decisions D1 to D12.
- Contracts 12 (`vein.web`), contracts 1 (graph and capabilities).
- Upstream at 0.0.22: `http.serve_file` / `open_static_file` (`server/static.blood`),
  `Request.cors_preflight`, `Response.with_header`, `http.parse_date`, `std.url.encode_component`,
  `vein.cache.Store.increment`, `vein.assets.Manifest`.

## Scope

`pkg/vein/web/pipeline/`: `before_routing` in `pipeline.blood`; `responses.blood`; new
`paths.blood` (the static path rule) and `headers.blood` (safe header values); tests
`before_tests.blood`, `responses_tests.blood`, `paths_tests.blood`, `fuzz_tests.blood`. `finish`
and `serve` keep `// pending: WP-23` for Task 7 (WP-23b).

## Rulings

(filled in as work proceeds)
