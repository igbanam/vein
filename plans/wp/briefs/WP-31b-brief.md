# WP-31b brief: Task 19: direct uploads and the upload script (WP-31b)

Task 19 of `docs/superpowers/plans/2026-12-26-vein-wave-3.md` (the lead gives you the task text). Branch `w3/wp-31b-uploads`, worktree `../vein.worktrees/wp-31b-uploads`, cut from `wave-3` (prefix `w3`). Merged `--no-ff` by the lead. Slot 2, after Tasks 3, 7, 12 **and 14**; Task 13 follows you.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 3 conventions", including the `JsStyle`/`JsProtocol` reading conventions if the lead has added them).
2. This brief.
3. Your row in `plans/STATUS.md`: WP-31 (31 and 31b share it).
4. `plans/wp/ledger.md`: "Wave 2d" and "Wave 3 (lead)" (W3-22, W3-27, W3-29, W3-30, W3-32, PF-1, PF-2, PF-5, PF-6, PF-15, PF-24, PF-26, PF-28).
5. `docs/design/2026-12-24-vein-design.md`: 9.12, 5 (the "Vein-authored JavaScript" row, D3), 10.1.
6. `docs/design/2026-12-24-vein-contracts.md`: 19 including "Direct uploads v1", 22, 23, 1.
7. `docs/design/2026-12-24-vein-work-packages.md`: WP-31 row (wave 3).
8. Your note `plans/wp/WP-31b.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## Scope and paths owned

- Own (PF-2, one owner per file): `pkg/vein/storage/uploads.blood`, `uploads_tests.blood`, `conformance/uploads_tests.blood`, `transcript_tests.blood`; and, after Task 3, `files.blood`, `blob.blood`, `blobs.blood`, `disk.blood`, `memory.blood` (the `upload_target` bodies and the `Files.direct_upload`/`disk_upload` bodies).
- Hand-over from WP-33 (after Task 7): `pkg/vein/storage/s3/blobs.blood` (`upload_target` body, a presigned `PUT` signing `content-type`, `content-length` and `x-amz-checksum-sha256`).
- New: `pkg/vein/storage/js/vein_upload.js`, `js/SHA256SUMS`, `js/README.md` (purpose, protocol pointer to contracts 19, size budget, how it is checked); `pkg/vein/gen/generators/scripts/vein_upload.blood` (written by `tools/vein-embed`, never by hand).
- Registry (PF-5): also modify `pkg/vein/gen/generators/scripts/files.blood` (add `"vein_upload"` to `script_files`) and `tools/vein-check/scripts_tests.blood` (add your checksum case; Task 12 created both).
- After Task 14 merges (W3-2): `pkg/vein/gen/generators/app/config_files.blood` (the `vein/upload` importmap pin), `assets_files.blood` (`assets/vein/upload.js`, `import "vein/upload"` in `assets/application.js`) and `app/site.blood` (as needed). Task 13 gets the same two files after you.

## Seams as built by Task 1b

In `storage/uploads.blood`: `DIRECT_UPLOADS_PATH = "/vein/files/direct_uploads"`; `UploadTarget { method, url, headers: Vec<(str, str)>, fields: Vec<(str, str)> }`; `blob_from_signed(signed_id) -> Blob needs { sql.Db, vein.crypto.Keys, std.sys.Clock } fails { Error }` (pending, `// pending: WP-31`). `Blobs.upload_target` is on the service; `Disk`, `Memory` and `S3` carry pending bodies from Tasks 3 and 7; `Files.direct_upload` and `Files.disk_upload` are pending in `Files.Live` (Task 3). All markers named WP-31 go; the generated markers of other WPs stay.

## Rulings that bind this task

- **W3-22 / W3-27**: `vein_upload.js` is original (not `@rails/activestorage`): one ES2017 module, no dependencies, no build step, not minified, header comment naming contracts 19, exports only `start(root = document)` (which also runs on import); at most **6,144 bytes** as committed.
- **W3-29** exactly (contracts 19 "Direct uploads v1"); **W3-30** (conformance table, `JsProtocol` agreement check, transcript test over `http.call`, manual browser check in Task 17); **W3-32**: `data-direct-upload-url` is not a URL position for the gate, so the app passes the constant and Vein never writes a request value there.
- **PF-6**: `Files` is behind the visit in `Site.Web`; test that `direct_upload` without a CSRF token is refused. Task 12's `Site.Root.check_head` chooses `BodyPlan.Spool { max_bytes: 100 MiB }` for `PUT /vein/files/disk/{token}`; check it is there. If the root cannot choose a body plan per route, stop and report.
- **PF-15**: `Blobs.S3.upload_target` converts the lowercase-hex SHA-256 to base64 for `x-amz-checksum-sha256`; the known-answer vector is computed from AWS's presign documentation (source URL in the test).
- **PF-26**: the direct-upload JSON reader gets an explicit large-input test (4 KiB limit) besides the `fuzz:` test. **PF-28**: `direct_upload` answers 422 for `byte_size` 0 and 413 over 100 MiB; both rows are in the conformance table.
- **PF-24**: the `JsStyle`/`JsProtocol` fixtures in `tools/vein-check` are in-memory strings; do not add `.js` fixtures anywhere else (the allow-list reports a `.js` outside `pkg/vein/cable/js/vein_cable.js` and `pkg/vein/storage/js/vein_upload.js`).
- **PF-5**: `script_files` is in `scripts/files.blood`; `vein_upload.blood` holds constants only. Run `blood run vein_embed.main -- <source> <namespace const> <out>` (Task 12 made it); the checksum test in `tools/vein-check/scripts_tests.blood` compares the embedded script to the line in `js/SHA256SUMS`.
- Purpose `vein.storage.direct` (1 hour) for `blob_from_signed`; purpose `vein.storage.disk` for the disk-upload token; keyed cryptography only through `vein.crypto`. An orphan blob row is documented (clean-up is WP-43's).

## How `tools/vein-check` reads your script (from the 1b report)

Rule names: `ScriptPlace`, `JsStyle`, `JsProtocol`, `ScriptOwner`, and `Checksum` once `SHA256SUMS` exists. Contracts 19 lists (from `tools/vein-check/js.blood`): `UPLOAD_REQUEST_KEYS = ["filename", "content_type", "byte_size", "checksum"]`; `UPLOAD_REPLY_KEYS = ["key", "signed_id", "upload", "method", "url", "headers", "fields"]`; `UPLOAD_DETAIL_KEYS = ["file", "loaded", "total", "key", "signed_id", "status", "message"]`; `UPLOAD_EVENTS = ["vein:upload:start", "vein:upload:progress", "vein:upload:end", "vein:upload:error"]`; `UPLOAD_TEXTS = ["data-direct-upload-url", "csrf-token", "X-CSRF-Token"]`. Reading conventions you must follow:

- Every non-comment line naming `X-CSRF-Token` has `location.origin` on it or within the 5 lines above: keep the header name on the line inside the same-origin branch, with no `const` alias for it.
- Every lowercase snake_case name in the script is a protocol key (JavaScript names are camelCase); every request, reply and detail key and every event appears as a whole word.
- Style (`JsStyle`): ASCII only, LF, final newline, no tab, no trailing space, two-space indentation (a line whose first non-space byte is `*` may sit one space in), at most 100 columns, none of `eval(`, `new Function`, `Function(`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `import(`, `setTimeout("`, `setInterval("`.

## Named risks you pin (Review Focus 9)

A request target for 101 MiB (413); a forged or expired signed id (`blob_from_signed` fails, nothing attached); a `disk_upload` whose bytes do not match the checksum (422, nothing stored) or whose length differs from `byte_size` (422); a cross-origin target URL (no CSRF header sent; the `JsProtocol` check asserts `location.origin` in the CSRF branch). Mutations to record: skip the checksum comparison in `disk_upload`; drop the same-origin guard in the script. Script: one upload at a time per input, submit buttons disabled while uploading and re-enabled on error, a page not in a secure context reports `vein:upload:error {status: 0, message: "insecure context"}`, DOM writes only the hidden input and `disabled` attributes.

## STATUS hand-offs this task closes

WP-31 row: the direct-upload half of the storage work (the WP-31 row's hand-off from WP-13 is closed by Task 3). Browser behaviour is checked by hand in Task 17 (W3-30 (4)).

## Review

A second, security-focused reviewer reads this task (upload path, script, signed ids).

## Gates and report

Global Constraints of the wave plan apply: toolchain `0.0.23` first on `PATH`; no seam change; no trap on request data or uploaded bytes; pending rule (no `// pending: WP-31` remains); commit by explicit paths, never push; name unlisted upstream symbols (P48). Gates 1 to 8 (`blood run vein_check.main` passes `JsStyle` and `JsProtocol`; gate 8 with the generated app). Report as in COMMON.md.
