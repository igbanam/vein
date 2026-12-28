# vein.web.record

## Purpose

The bridge between requests and records: one function that turns an action's outcome, a response
or a `vein.record.Error`, into the right HTTP answer. Generated controllers end each action with
it. The contract is "`vein.web.record` (the bridge)" in section 12 of
`docs/design/2026-12-24-vein-contracts.md`.

## Seams

- `reply(outcome: Result<http.Response, vein.record.Error>, json_errors: bool = false) ->
  http.Response needs { std.Log, vein.web.Current }`.

## Guarantees

- `Ok(r)` is `r`, untouched and unlogged.
- A failure answers `NotFound` 404, `Invalid` 422, `Stale` 409, anything else 500, as HTML or JSON
  by the request's format. A JSON answer is `{"status":n,"code":"...","message":"..."}`, with
  `"errors"` by field and kind key for `Invalid`; any other format gets an empty body, so `finish`
  supplies the app's error page. With `json_errors` every failure answers the JSON shape, whatever
  the format.
- A failure logs one `Error` record on `vein.error` with `request_id`, `route` (the path as
  `vein.web.logged_path` writes it, a file token masked) and `error`, the variant's name: no value,
  SQL text or field content is logged or answered.
- The diagnostic page (development, `Current.diagnostics()`) names the variant, the request id, the
  method and the path, and for `Invalid` each field with its kind keys, every value escaped. It
  reads no header, parameter, cookie or client address; with `json_errors` it is never shown.

## Limits

- The status is the variant's: an app that wants another answer for a variant matches the outcome
  itself before calling `reply`.
