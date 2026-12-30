# `vein_editor_upload.js`

The rich-text editor's upload script: a stand-in for `@rails/activestorage` (owner decision E3,
rulings W5-5 and W5-13). It is Vein's third and last Vein-authored script. It is not
`@rails/activestorage`: it speaks Vein's direct-upload protocol and checks files with SHA-256.

## Purpose

The vendored editor, Lexxy, uploads a file you drop or paste with
`const { DirectUpload } = await import("@rails/activestorage")`. An app that has the editor pins
that name to this script (`"@rails/activestorage" = "vein/editor_upload.js"` in
`config/importmap.toml`) and carries it as `assets/vein/editor_upload.js`.

The module exports only `class DirectUpload`:

- `constructor(file, url, delegate)`: `url` is the editor's `data-direct-upload-url`. `delegate`
  is writable, and it is read each time the script calls it, because Lexxy assigns its own
  delegate after constructing.
- `create(callback)`: uploads the file, then calls `callback(null, blob)` once, or
  `callback(error)` once on any failure. `blob` is `{signed_id: url, attachable_sgid: ref,
  filename, content_type, byte_size, previewable: false}`. `ref` and `url` come from the embeds
  route's answer. The editor's `data-blob-url-template=":signed_id"` makes Lexxy show the image
  at exactly `url` (spike finding b).

A file over 100 MiB (104,857,600 bytes, what the server stores) fails with status 413 and the
message `file too large` before it is read or hashed, and no request is sent. A page that is not
a secure context (no `crypto.subtle`) fails with status 0 and the message `insecure context`. A
request answered outside 200 to 299 fails with its status. A network error, an abort (Lexxy's
cancel) or a time-out fails with status 0. So does an embeds answer without a string `ref` and
`url`. An error is an `Error` whose `message` is one of those texts or the reply's status text,
with a `status` field. It never holds a signed id or a reference.

The script imports nothing. Importing `vein_upload.js` would also run its `start()`, so this
script carries its own copy of the protocol's steps, and `vein_upload.js` does not change. It
writes nothing to the page, the console or storage. The signed id and the reference go only into
the requests below and the callback.

## Protocol

Contracts 19, "Direct uploads v1", then the embeds route (contracts 29, `vein.richtext.EMBEDS_PATH`
and `embed_answer`; contracts 22, the route). The form is contracts 20, "The third script and the
vendored editor".

`create` sends these requests, one after the other. `X-CSRF-Token` holds the `content` of
`<meta name="csrf-token">`. It is sent only to a URL of the page's own origin (`new URL(url,
location.href).origin === location.origin`), never to a backend's presigned URL.

1. `POST <url>` with the headers `Content-Type: application/json`, `Accept: application/json`
   and, for the same origin, `X-CSRF-Token`. The body is JSON `{"filename","content_type",
   "byte_size","checksum"}` in that order: the file's name, type and size, and its SHA-256 in
   lowercase hex. Before it is sent, its `XMLHttpRequest` is passed to
   `delegate.directUploadWillCreateBlobWithXHR(xhr)` if the delegate has that function.
2. The answer is `{"key","signed_id","upload":{"method","url","headers","fields"}}`. If
   `upload.method` is `"POST"`, the script sends `POST <upload.url>` with a `multipart/form-data`
   body holding `upload.fields` in order, then `file`. Otherwise it sends `PUT <upload.url>`
   with the raw bytes and `upload.headers`. Either way it adds `X-CSRF-Token` for the same
   origin only. The disk target `PUT /vein/files/disk/<token>` is same-origin; an S3 target is
   not. Before it is sent, its `XMLHttpRequest` is passed to
   `delegate.directUploadWillStoreFileWithXHR(xhr)`, which Lexxy uses for its progress bar and
   cancel.
3. `POST /vein/richtext/embeds` with the headers `Content-Type: application/json`, `Accept:
   application/json` and `X-CSRF-Token`. The body is JSON `{"signed_id": S}`, where `S` is the
   answer's `signed_id` from step 1. The answer is `{"ref":"R","url":"P"}`. The route answers 404
   for an id that does not verify, 413 for a body over 1 KiB, 422 for a malformed body and 500 on
   a database failure, and the script fails on each of these.

The replay of this sequence against a generated app is `vein.gen`'s, through `vein.testing`
(WP-55; the lead's ruling L5-transcript).

## Budget

At most 6,144 bytes as committed (W5-5). One ES2017 module, no dependencies, no build step, not
minified.

## How it is checked

No JavaScript tool is allowed, so `tools/vein-check` checks it in Blood (`blood run
vein_check.main` and `blood test tools/vein-check`):

- `ScriptPlace`: this is one of the three places JavaScript may live.
- `JsStyle`: ASCII, LF endings, a final newline, no tab, no trailing space, two-space indentation,
  at most 100 columns, the size budget, and none of the forbidden tokens of W3-27.
- `JsProtocol`: every snake_case name is a key of the upload request, its reply (all but `key`),
  the blob Lexxy reads (`EDITOR_BLOB_KEYS`) or the embeds answer, and every one of them appears;
  the script dispatches no `vein:upload:` event; the only `export` is `export class DirectUpload
  {`; the code names `constructor(file, url, delegate) {`, `create(callback) {`, both delegate
  functions, the CSRF meta and header, `"/vein/richtext/embeds"` and `previewable: false`; and
  every line sending `X-CSRF-Token` has a `location.origin` test on it or within the five lines
  above.
- `Checksum`: `SHA256SUMS` lists this file; the copy embedded in `vein.gen`
  (`pkg/vein/gen/generators/scripts/vein_editor_upload.blood`, written by `tools/vein-embed`) has
  that digest (`tools/vein-check/scripts_tests.blood`).
- `tools/vein-check/scripts_tests.blood` also holds that the embeds path is
  `vein.richtext.EMBEDS_PATH`, that this script names the same upload keys as `vein_upload.js`
  (but `key`, which only that script's end event reports), and that the vendored
  `vendor/lexxy/lexxy.js` still holds the surface this script serves (`LEXXY_SURFACE`):
  `import("@rails/activestorage")`, `DirectUpload`, `.create(`, both delegate names and the six
  blob keys. A Lexxy upgrade that moves the surface fails there.

It is checked in a browser by hand once a release (W5-14).

After editing the script: update `SHA256SUMS` (`shasum -a 256 vein_editor_upload.js`), then run
`blood run vein_embed.main -- pkg/vein/richtext/js/vein_editor_upload.js
vein.gen.VEIN_EDITOR_UPLOAD_JS pkg/vein/gen/generators/scripts/vein_editor_upload.blood`, and copy
it to `examples/blog/assets/vein/editor_upload.js` once the example has the editor.
