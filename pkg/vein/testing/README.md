# vein.testing

## Purpose

Test helpers for Vein apps: a browser that keeps cookies, follows redirects and submits forms
against the app in memory; CSS selections over a reply; running queued jobs; reading sent mail.
Generated tests use it. The contract is section 21 of
`docs/design/2026-12-24-vein-contracts.md`.

## Seams

- `Browser` (`Browser.new`, `get`, `post`, `submit(form_css, fields)`, `follow`) and `Reply {
  status, body }` with `Reply.header`, `Reply.redirect`.
- `select(reply, css) -> Selection`, `Selection.count`, `Selection.text`, `Selection.attr`.
- `run_jobs(run) -> u64` (over `vein.job.Queue.Memory`), `sent()` (over
  `vein.mail.Delivery.Memory`).

## Guarantees

- The browser's site is `http://localhost`; requests go through `http.call` to the app under test,
  so no port is opened. It sends the jar's cookies by the jar's rules (a `Secure` cookie is not
  sent back over this plain site, as in a real browser) and a request other than `GET` or `HEAD`
  carries `Origin: http://localhost`, as a browser's form post does.
- It adds nothing else: no CSRF token and no `_method`; a form's hidden fields carry those when
  the page has them, so a test of the CSRF check posts without one on purpose.
- `submit` reads the first matching form as a browser would (enabled named inputs, checked boxes
  and radios only, the selected option, each `textarea`'s text, and each named, enabled
  `<lexxy-editor>`'s `value` attribute, as a browser submits the rich-text editor), sends it to the form's `action`
  by its `method`, and never follows an action on another site (status 0).
- `follow` takes one step of a 3xx to this site; `//host` and `/\host` are another site.

## Limits

- No JavaScript runs: Turbo, the cable script and the upload script are not exercised (their
  protocols are tested as data against the server code).
- Each app defines its own test wiring as a documented `provide` list (a bundle cannot name a
  layer with arguments); the per-test database is `sql.sqlite.MemoryWith` given the app's
  migrations.
- A test that needs the server's own body limit (1 MiB) goes through `http.TestServer`, not
  `Browser`: `http.call` has no server in front of the app.
