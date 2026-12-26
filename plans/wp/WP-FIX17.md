# WP-FIX17: defects the example app found (wave 3, Task 21, lead-inserted)

Branch `w3/fix17` from `wave-3` at fd0973c. Brief:
`.superpowers/sdd/2026-12-26-vein-wave-3/task-21-brief.md`; evidence: Task 17's report (F1, F4,
hand-offs opened). `examples/blog` is not edited here (Task 17's branch owns it; the lead
reconciles).

## Read

`AGENTS.md`; `plans/wp/briefs/COMMON.md` (wave 3 conventions); ledger W3-29, W3-32, PF-6, PF-28,
31b-quota, check-head; contracts 7 (`vein.web` visit and pipeline), 13 (`vein.view` forms), 19
(storage, direct uploads v1), 20 (`vein_cable.js`), 22 (generated migrations); the generator's
`site.blood`, `main_file.blood`, `controller_tests_file.blood`, `authentication.blood`;
`pkg/vein/web/visit.blood`; `pkg/vein/view/form.blood`; `pkg/vein/cable/js/`.

## Fixes

1. F1: the visit's 413 limit for the disk-upload route.
2. F4: migration 1's `down` drops all three job tables.
3. `Form.file_field` takes attributes.
4. The generated `Site.Web` needs `vein.storage.Blobs` and `vein.storage.Previewer`.
5. `vein_cable.js` reads the identity token at each (re)connect.

## Rulings

- Ruling F1-seam: `vein.web` gains `pub fn Visit.open_within(req: http.Request, config: Config,
  max_body: u64) -> Visit` (same needs as `Visit.open`); `Visit.open(req, config)` is
  `open_within(req, config, config.params.max_bytes)`. Only the 413 of `Visit.refusal` reads
  `max_body`; every parser of the visit (the CSRF body field, `params`) keeps
  `config.params.max_bytes`, so a 100 MiB upload body is never parsed as a form. The generated
  `Site.Web` passes `MOST_UPLOAD_BYTES` (100 MiB) for `PUT /vein/files/disk/{token}` (one path
  segment after the prefix, the shape `Site.Root` routes with its own 100 MiB plan) and
  `config.params.max_bytes` for every other request — the visit has no route; the app already
  owns the route table and the upload path (`Site.Root`), and a `Config` field would put a
  route rule in settings — cost if wrong: another route that needs its own limit needs its own
  line in `Site.Web` (no settings knob).
- Ruling F4-down: the generator owns migration 1's text (`vein.job.schema_sql` gives only the
  `up`), so the fix is in `MIGRATIONS_TEXT`: `"DROP TABLE vein_jobs"` then `.execute("", "DROP
  TABLE vein_job_outbox").execute("", "DROP TABLE vein_recurring_runs")`, one statement per
  `down` as Task 14 did for storage; the tables hold no foreign keys, so the order is free —
  cost if wrong: none; apps made before this fix keep their one-table `down` (release note).
- Ruling file-field-attrs: `Form.file_field(f, field, attrs: Vec<(str, str)> = [])`, the shape
  of `text_field`; `attrs` go through `void_tag`, so a URL attribute (`formaction`) is dropped
  when `is_safe_url` refuses it and `on*`/URL lists are dropped; `data-direct-upload-url` is a
  plain escaped value (W3-32) — cost if wrong: none (additive, default empty).
- Ruling storage-in-request: the generated full app's `Site.Web` needs `vein.storage.Blobs` and
  `vein.storage.Previewer` (both provided once in `main` already, W3-16), so a controller that
  calls `store`, `variant`, `preview` or `analyze` compiles without hand wiring; every generated
  test provide list that names `Site.Web` gains `vein.storage.Previewer.None` after
  `vein.storage.Blobs.Memory`; `--api` apps are unchanged (no storage) — cost if wrong: an app's
  own hand-written provide lists (made before this fix) need `Previewer.None` once they take
  the new `Site.Web` (release note).
- Ruling cable-token: `vein_cable.js` keeps the path and builds the socket URL (reading
  `<meta name="vein-cable-token">`) in `open()`, so every (re)connect sends the token of the page
  the browser shows now (Turbo Drive replaces the head's meta); the generated consumer module is
  unchanged — the protocol's script owns the URL (contracts 20) — cost if wrong: none.
