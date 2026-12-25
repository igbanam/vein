# WP-2C: `vein.web.record` bridge — the response for each record failure

Wave 2a, Task 15. Branch `w2/wp-2c-bridge`, cut from `wave-2a` at 49d6d04. Owns `pkg/vein/web/record/`.

## Read

- `AGENTS.md`, `plans/wp/briefs/COMMON.md`, `plans/wp/briefs/WP-2C-brief.md`, the Task 15 brief,
  `plans/wp/WP-22.md` (the `.Memory` layers).
- Design 9.8 (Errors), contracts 12 (`vein.web.record`) and 1 (the row with `vein.model`, P83).
- Upstream at 0.0.22: `std.Log.log`, `std.log.Field`, `std.json.push_str`, `http.Method` (`std.Name`
  gives `GET`, `PATCH`, ...), `http.Response`, `http.Body.Text`, `sql.Error`.

## Files

`reply.blood` (`reply`, status, code, message, variant names, the JSON body),
`diagnostic.blood` (the development page), `reply_tests.blood` (with a test-local recording
`std.Log` layer and two test-local `vein.web.Current` layers).

## Decisions

- `Ok(r)` is returned as is, with nothing logged.
- Status: `NotFound` 404, `Invalid` 422, `Stale` 409, `Irreversible`, `SchemaMismatch` and
  `Database` 500.
- Log: one record at `Error` on target `vein.error`, message `record failure`, fields
  `request_id`, `route` (`Current.path()`), `error`. `error` is the variant's name; for
  `Database` it is `Database.<sql variant>` (`Database.UniqueViolation`). Names come from explicit
  matches, never from `Show`, so `Syntax { at }`, `MigrationMismatch { version }`,
  `Irreversible { version }`, `SchemaMismatch { table, detail }` and `Invalid`'s fields never
  reach the log.
- JSON (`Current.format() == .Json`): compact `{"status":n,"code":"...","message":"..."}`, codes
  `not_found`, `invalid`, `stale`, `internal_error`; the message is fixed text per code. `Invalid`
  adds `"errors":{"<field>":["<kind key>",...]}`, fields in the order they first failed, kinds in
  the order they were added. Strings go through `std.json.push_str`; the body grows one
  `std.bytes.Bytes`. Content type `application/json`.
- Any other format, diagnostics off: `http.Response.text(status, "")`, so `finish` supplies the
  app's page for 404, 422 and 500. A 409 stays empty (design 9.8 names no static 409 page).
- Diagnostics on: `vein.web.html(status, page)`; the page is one `vein.html"..."` string, so the
  variant, request id, method name and path are escaped holes. `Invalid` adds a list of field and
  kind key. The page never calls `Current.header`, `remote_addr` or `host`, reads no parameter or
  cookie, and shows no payload other than `Invalid`'s fields and kind keys.
- JSON takes precedence over diagnostics: a JSON client always gets the JSON body.

Ruling: `vein.web.record` names `vein.html` (`vein.html"..."`, `vein.html.Markup`, `vein.html.empty`) without a direct `Dep` on it; the name resolves through `vein.web`, which depends on `vein.html`, and `blood check` and `vein_check` accept it — the brief lists `vein.html` under Consumes but contracts 1 (row `vein.web.record`) and the `vein-check` table do not list it, and adding the edge is a dependency-graph change this task may not make — if transitive naming is withdrawn upstream, either contracts 1 gains `vein.html` for `vein.web.record` (one edge) or `vein.web` exports a page helper.
Ruling: the log's `error` field for a database failure is `Database.<variant>` (a dot, no payload) — the brief asks for both names and the dot keeps one field one token — a log query written against another spelling needs changing.
Ruling: a `Json` request gets the JSON body even when diagnostics are on — API clients parse the body; the diagnostic page is for browsers — a developer calling a JSON endpoint sees only the code, and finds the variant in the log.

## Left out

- The stale comment in `contract_tests.blood` ("No `vein.web.Current` layer exists before WP-22")
  is left as is; the seam test still holds the signature. Outside the task's file list.
