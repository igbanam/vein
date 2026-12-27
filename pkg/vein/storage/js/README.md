# `vein_upload.js`

Vein's own direct-upload script (owner decision O4, rulings W3-22 and W3-27). It is not
`@rails/activestorage`: it speaks Vein's protocol and checks files with SHA-256.

## Purpose

A form field `input[type=file]` carrying `data-direct-upload-url` (the app passes
`("data-direct-upload-url", vein.storage.DIRECT_UPLOADS_PATH)` in the field's attributes) has its
files uploaded before the form is submitted. For each file, one at a time, the script computes the
SHA-256 with `crypto.subtle.digest`, asks the URL for an upload target, sends the bytes there with
`XMLHttpRequest` (for progress events), and adds a hidden field holding the blob's signed id under
the file input's name. Then it disables the file input and submits the form. The form's submit buttons (those inside
it and those naming it with `form="id"`, through `form.elements`) are disabled while it uploads
and enabled again after an error; a refused, failed, aborted or timed-out request is an error, and
an error never submits. The only page
changes it makes are the hidden fields and those `disabled` attributes.

Events bubble from the file input as `CustomEvent`s: `vein:upload:start {file}`,
`vein:upload:progress {file, loaded, total}`, `vein:upload:end {file, key, signed_id}` and
`vein:upload:error {file, status, message}`. A file over 100 MiB (104,857,600 bytes, what the
server stores) is refused before it is read or hashed: `vein:upload:error` with status 413 and the
message `file too large`, and no request is sent. A page that is not a secure context (no
`crypto.subtle`) reports `vein:upload:error` with status 0 and the message `insecure context`.

The module exports only `start(root = document)`, which also runs when the module is imported.
Generated full apps carry it as `assets/vein/upload.js`, pinned `vein/upload` in
`config/importmap.toml` and imported by `assets/application.js`.

## Protocol

Contracts 19, "Direct uploads v1". The `X-CSRF-Token` header (from `<meta name="csrf-token">`) is
sent only to a URL of the page's own origin, never to a backend's presigned URL.

## Budget

At most 6,144 bytes as committed (W3-27). One ES2017 module, no dependencies, no build step, not
minified.

## How it is checked

No JavaScript tool is allowed, so `tools/vein-check` checks it in Blood (`blood run
vein_check.main`):

- `ScriptPlace`: this is one of the two places JavaScript may live.
- `JsStyle`: ASCII, LF endings, a final newline, no tab, no trailing space, two-space indentation,
  at most 100 columns, the size budget, and none of the forbidden tokens of W3-27.
- `JsProtocol`: every event name and every snake_case key is in the protocol's lists, every key
  and event appears, and every line sending `X-CSRF-Token` has a `location.origin` test on it or
  within the five lines above.
- `Checksum`: `SHA256SUMS` lists this file; the copy embedded in `vein.gen`
  (`pkg/vein/gen/generators/scripts/vein_upload.blood`, written by `tools/vein-embed`) has that
  digest (`tools/vein-check/scripts_tests.blood`).

Behaviour is replayed in Blood by `pkg/vein/storage/transcript_tests.blood` (the script's exact
requests over `http.call`) and checked in a browser by hand at the wave checkpoint (W3-30 (4)).

After editing the script: update `SHA256SUMS` (`shasum -a 256 vein_upload.js`), then run
`blood run vein_embed.main -- pkg/vein/storage/js/vein_upload.js vein.gen.VEIN_UPLOAD_JS
pkg/vein/gen/generators/scripts/vein_upload.blood`.
