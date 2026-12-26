# WP-31b: direct uploads and the upload script (wave 3, Task 19)

Branch `w3/wp-31b`, cut from `wave-3` at c8a4410 (Tasks 1 to 12 and 14 merged). Brief
`plans/wp/briefs/WP-31b-brief.md`; plan text Task 19; rulings W3-22, W3-27, W3-29, W3-30, W3-32,
PF-2, PF-5, PF-6, PF-15, PF-26, PF-28; hand-offs from Task 12 (ledger "Task 12").

## Read

AGENTS.md; COMMON.md (wave 3 conventions); the brief; STATUS WP-31; ledger "Wave 2d" and
"Wave 3 (lead)" (Tasks 1, 3, 7, 9, 12); design 9.12; contracts 19 (with "Direct uploads v1"), 20
("Vein-authored scripts"), 22, 23; `plans/wp/WP-30b.md` (check-head, files-reads-only, root-404s);
`tools/vein-check/js.blood` (how `JsStyle`/`JsProtocol` read the script).

## Rulings

- Ruling 31b-serve: the two `Files.Live` operations are wired in `serve.blood` (where Task 3
  declared the layer and its pending bodies), calling `direct_upload_reply`/`disk_upload_reply` in
  `uploads.blood`; `files.blood` (the service) is unchanged, and `serve.blood`'s `failure_text`
  gains `400 => "Bad Request"` — the brief named `files.blood`, but the bodies live in the layer's
  file — cost if wrong: none (one owner per file is kept: Task 3 is merged).
- Ruling 31b-statuses: the request for a target answers 413 for a body over 4 KiB or a
  `byte_size` over 100 MiB; 400 when the body is not one JSON object holding the four keys with the
  right kinds (a missing key, a string size, a negative, fractional or past-`u64` size, text after
  the object, an empty body); 422 for a value outside its limits (empty or over-255-byte
  `filename`, over-255-byte `content_type`, a checksum that is not 64 lowercase hex digits, a size
  of 0 — PF-28). Unknown keys are ignored (forward compatibility) — the plan fixes 413/422 but not
  malformed JSON; 400 is HTTP's answer for a body that cannot be read — cost if wrong: a client
  that expected 422 for unreadable JSON.
- Ruling 31b-type: the row's type at step 1 is `stored_type(declared, [])` (the W3-8 list, else
  `application/octet-stream`); the disk target's and the S3 target's `Content-Type` is that type,
  never the browser's declared text; `disk_upload` re-sniffs the bytes (`stored_type(row type,
  bytes)`) and updates the row when they differ. An S3 upload is never sniffed (Vein never sees the
  bytes), so it keeps the list type — W3-8 and the brief's "type by W3-8 from the declared type,
  then re-checked by sniffing at `disk_upload`" — cost if wrong: an S3-stored PNG declared
  `image/png` is served as `application/octet-stream` attachment (safe; `image/png` is not in the
  kept-declared list). A later seam could sniff on first `show`.
- Ruling 31b-order: `direct_upload` asks `Blobs.upload_target` before inserting the row, so a
  failing backend leaves no row (tested); the row is created before the reply, so an upload never
  finished leaves an orphan row and no bytes (W3-29, clean-up WP-43's) — cost if wrong: none.
- Ruling 31b-token: the disk token is `vein.crypto.sign("vein.storage.disk", key (28 bytes) ‖ size
  (8 bytes big-endian) ‖ SHA-256 (32 raw bytes), expires now + 1 h)`; `disk_upload` refuses a
  token over 512 bytes, a payload of another length, or a key outside `[a-z0-9]{28}` (404), finds
  the row by key and also requires the row's checksum to equal the token's (404 otherwise; a
  defence that cannot be reached without the key). The signed id is `sign("vein.storage.direct",
  blob id (8 bytes big-endian), 1 h)`. The checksum comparison is a plain string comparison (a
  checksum is no secret) — cost if wrong: none.
- Ruling 31b-tmp (lead): `Blobs.Disk`'s `disk_put` writes through a temporary file of its own,
  so two concurrent `PUT`s of one token cannot corrupt the stored file; the last rename wins and
  the file is whole (lead-approved edit to merged WP-31 code). As built: the name is
  `<path>.<n>.tmp`, `n` from the layer's write count, created exclusively (`.CreateNew`; an
  existing name moves on, at most 16 tries, then `Io`) — the `Blobs.Disk` seam (`needs {
  std.sys.Fs }`) has no random source, and the exclusive create is what keeps writers apart, also
  across processes. Pinned by three tests with a scripted fs that runs a whole second write of
  the key inside the first's `write_all`; the fixed-name mutation fails two of them — cost if
  wrong: a crashed write leaves a `.tmp` file no later write reuses (was: truncated by the next).
- Ruling 31b-quota (lead): the generated full app puts `POST /vein/files/direct_uploads` behind
  `vein.web.rate_limit` (the facility Task 15's sign-in limit uses), 60 per hour per client,
  key `"vein.storage.direct_uploads"`, 429 with `Retry-After` past it; `Site.Live` gains
  `vein.web.Current, vein.cache.Store` in its needs (both already in scope in `Site.Web`); the
  limit is a constant `UPLOAD_TARGETS_PER_HOUR` in `app/site.blood` and in the plan's notes
  (`generators/scaffolding.blood`'s note list, one line; not in `deploy_files.blood`'s
  `AGENTS.md`, Task 16's file). Generated test: 60 requests reach the files, the 61st is 429.
  Unattached-blob clean-up stays WP-43's. No seam change.
- Ruling 31b-inflight (lead): `disk_upload` reserves `byte_size` against `Files.Live`'s
  in-flight count (31-serve, 256 MiB, shared with `show`) once the token verifies and before the
  body is read, and releases it on every path (`defer`); over the cap → 503 with `Retry-After:
  1`, nothing stored. Tests drive `disk_upload_reply` with a count set as if other uploads were in
  hand (the count is the layer's own, so two concurrent uploads cannot be staged through
  `http.call`); mutations (no reservation, no release) caught.
- Ruling 31b-js-fix (lead): the script rejects on `abort` and `timeout` as on `error` (an
  `vein:upload:error`, buttons re-enabled, no submit), and holds every submit control of
  `form.elements` (`type` `submit` or `image`), which includes buttons outside the form naming it
  with `form="id"`. 5,451 bytes; `signed_id` stays in `vein:upload:end`.
- `check_head` now says that a chunked `PUT` with no `Content-Length` passes the gate, capped by
  the route's plan and checked by `disk_upload`.
- Ruling 31b-from-signed (concern for the lead): `blob_from_signed`'s seam has `needs { sql.Db,
  vein.crypto.Keys, std.sys.Clock }` and no `Blobs`, so it cannot check that the bytes exist (the
  plan's Decision "a blob whose bytes are absent (`Blobs.exists` false) is `NotFound`"). It answers
  the row; a form submitted with the signed id of an upload that never finished attaches a blob
  with no bytes, which `Files.show` answers 404. Not changed silently: the seam wins; the contract
  text to add `Blobs` is under "Contract text for the lead" in the report — cost if wrong: a
  broken attachment until WP-43's clean-up.
- Ruling 31b-root-gate (seam addition, for the lead): `Site.Root.check_head` needs to verify the
  disk token before the body, and the purpose is `vein.storage`'s private constant, so
  `vein.storage` gains `pub fn disk_upload_bytes(token: str) -> Option<u64> needs {
  vein.crypto.Keys, std.sys.Clock }` (the size the token allows, `.None` when it does not verify).
  The generated root answers 404 for a token that does not verify and 422 when the request's
  `Content-Length` is not that size, both before any body byte is read; a request with no
  `Content-Length` (chunked) goes on and is bounded by the route's 100 MiB `Spool` and checked by
  `disk_upload`. `Site.Root` gains `std.sys.Clock` in its `needs` — Task 12's hand-off; the
  generated app must not copy Vein's purpose (PF-22) — cost if wrong: one public function.
- Ruling 31b-headers: `Site.Root.on_send` adds `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin` and `X-Frame-Options: SAMEORIGIN` to every
  head the root sends, each only when absent (so `Site.Web`'s replies keep one of each, tested);
  no `X-Request-Id` and no log line: the root has no `std.Log` in its `needs`, which also keeps the
  cable's stream token (query string) out of every log (pinned by a golden test that the root's
  text never names `std.Log`) — Task 12's hand-off — cost if wrong: a refused stream leaves no
  trace in the request log (as before).
- Ruling 31b-mount: `Site.Live.files` forwards `GET`, `HEAD`, `POST` and `PUT`; every other
  method answers 404 there. In practice the site's router answers 405 first for a method no
  `Files` route takes (`PUT /vein/files/<token>/<name>`, `DELETE /vein/files/disk/<token>`), so the
  404 arm is a backstop; both pinned by generated tests sent with a session and CSRF token so the
  visit lets them through — Task 12's hand-off — cost if wrong: none.
- Ruling 31b-request-log (concern for the lead): the disk `PUT` passes `Site.Web`, whose
  `vein.web.request` line writes the path, so the disk token appears in the request log (as Task
  3's signed `show` paths already do); `filter_parameters` filters the query only. The token lets
  only the exact bytes of its checksum be stored, for one hour, into one blob. Fixing it is
  `vein.web`'s (a path filter), not this task's — cost if wrong: a log reader can replay an upload
  of the same bytes within the hour.

## Mutations (each removed, its test failed, restored)

| Guard | Caught by |
|---|---|
| `disk_upload` checksum comparison | "a disk upload whose bytes do not match the checksum answers 422 and stores nothing", the disk conformance table |
| `byte_size == 0` → 422 | the target conformance table, "a refused request for a target records no blob" |
| `byte_size` over 100 MiB → 413 | same two |
| request body over 4 KiB → 413 | "a request body over 4 KiB answers 413 before it is read", "a large request body of 1 MiB…", the table |
| disk purpose ≠ signed-id purpose | masked at first (the payload lengths differ); added "a token of the signed-id purpose holding a disk token's payload allows nothing", which then caught it |
| S3 checksum as base64 (hex sent instead) | the base64 vectors, the presigned-PUT KAT, the headers test |
| script same-origin guard (`if (url)`) | `vein_check` `JsProtocol`: "line 121: X-CSRF-Token is sent without a location.origin test above it" (and `Checksum`) |
| generated root: token check (`?? 100 MiB`) | "a large upload with a forged token is answered 404 before its body arrives" |
| generated root: `Content-Length` check | "the upload route with a valid token and another length is refused before its body" |
| generated root: `on_send` headers | "a refusal the root answers itself carries the security headers" |
| generated mount: `Post`/`Put` not forwarded | "a request for an upload target with the csrf token reaches the files" |
| fix round: `disk_put` back to a fixed `<path>.tmp` | "two writes of one key interleaved both succeed", "… leave the last renamed file whole" |
| fix round: no in-flight reservation | "an upload that would take the in-flight bytes past 256 MiB answers 503", "… says when to retry", "… leaves the count as it was" |
| fix round: no release | "an upload that fits gives its count back", "… refused for its checksum …", "… to a backend that is down …" |
| fix round: generated quota removed | "a client asking for more than 60 upload targets an hour is refused with 429" (run on gate 8's kept app) |

Masked, kept as defence: `disk_upload`'s length check (any other length also fails the checksum),
the row-checksum-equals-token check and the 512-byte token cap (`vein.crypto.verify` refuses long
text itself). The generated-app mutations were run on gate 8's kept app (its own store).
- Ruling 31b-s3: `vein.storage.s3.Blobs.upload_target` (was `Blobs.S3`, renamed by Task 20) presigns a `PUT` signing `host`, `content-length`,
  `content-type` (`served_type`: a plain `type/subtype`, else `application/octet-stream`, so no
  header can be injected) and `x-amz-checksum-sha256` (standard base64 with padding of the hex
  digest, PF-15), `UNSIGNED-PAYLOAD`, `X-Amz-Expires` clamped as `url`; the target's `headers`
  are `Content-Type` and `x-amz-checksum-sha256` (the browser sets `Content-Length` itself, and
  XHR refuses to). Nothing is sent to S3. A non-hex checksum is `Integrity`. `sigv4.blood`'s
  presign is generalised (`presign_signable_for(method, …, headers)`); the GET path produces the
  same bytes (AWS's published presigned-GET example still passes byte for byte). The bucket's
  CORS must allow `PUT` with those two headers from the app's origin (README note for Task 18's
  doc sweep) — cost if wrong: every S3 direct upload refused, which the KAT guards.
- Ruling 31b-js: the script holds the submit in a capture-phase `submit` listener on `root`
  (registered after Turbo's, which only re-arms its bubble listener; ours `preventDefault`s, so
  Turbo's bubble handler skips the event), uploads every file of every pending input one at a
  time in order, adds the hidden fields after each input and disables it, re-enables the buttons
  it disabled, then calls `form.requestSubmit(submitter)` (falls back to `form.submit()`); the
  second `submit` finds no pending input and passes through to Turbo. A WeakSet marks a form in
  flight (no DOM write). Headers from the reply are applied only to a `PUT`; a `POST` target gets
  `fields` then `file` as `multipart/form-data`. The CSRF header is added to any same-origin URL
  (the target request and the disk `PUT`, which passes the visit), never to another origin —
  W3-29 — cost if wrong: found at the manual browser check (W3-30 (4)).

## Known-answer vector for the presigned PUT (PF-15)

AWS publishes no presigned `PUT` that signs headers. Inputs are those of AWS's presign example
(https://docs.aws.amazon.com/AmazonS3/latest/developerguide/sigv4-query-string-auth.html):
`AKIAIOSFODNN7EXAMPLE` / `wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY`, `examplebucket`,
`us-east-1`, 2013-05-24T00:00:00Z, 86,400 s, key `test.txt`; plus 21 bytes of `text/plain` whose
SHA-256 is that of AWS's PUT Object body "Welcome to Amazon S3." (`44ce7dd6…b072`, base64
`RM591nyVng01JP+sF3Hfu6h9K2tLTpnkIDSouAP4sHI=`). A stand-alone `zsh` + `openssl dgst -sha256 -mac
HMAC` script (kept in the session scratchpad, not the repository) first reproduced the page's own
presigned-GET signature `aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404`, then
gave for the `PUT`: canonical-request SHA-256
`01094ee9aecef833409920b4f3fb33d0eea0c8041dfacceb611c30ff98b6cc43`, signature
`883a64f0ac4a2f3cb28a1a026647e7f7099f491b36ea76b5e2f7e45bbea28400`. The empty digest's base64 is
`47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=`.

## Statements (recorded from the first run; pinned in `conformance/uploads_tests.blood`)

| Statement | SQLite | PostgreSQL |
|---|---|---|
| blob by key | `SELECT id, key, filename, content_type, byte_size, checksum, created_at FROM vein_blobs WHERE key = ?` | `… WHERE key = $1` |
| record the sniffed type | `UPDATE vein_blobs SET content_type = ? WHERE id = ?` | `… = $1 WHERE id = $2` |

The row insert reuses `insert_blob_sql` (already pinned by Task 3).
