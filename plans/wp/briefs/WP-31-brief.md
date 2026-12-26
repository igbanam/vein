# WP-31 brief: Task 3: `vein.storage` core and `Files` (WP-31)

Task 3 of `docs/superpowers/plans/2026-12-26-vein-wave-3.md` (the lead gives you the task text). Branch `w3/wp-31-storage`, worktree `../vein.worktrees/wp-31-storage`, cut from `wave-3` (prefix `w3`). Merged `--no-ff` by the lead. Slot 2, first of 3 → 9 → 7 → 19 → 13. Depends on Task 1 only.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 3 conventions").
2. This brief.
3. Your row in `plans/STATUS.md`: WP-31 (31 and 31b share it).
4. `plans/wp/ledger.md`: "Wave 2d" and "Wave 3 (lead)".
5. `docs/design/2026-12-24-vein-design.md`: 9.12, 10.1 (security), 10.3 (personal data); D1 to D12 in 5.
6. `docs/design/2026-12-24-vein-contracts.md`: 19 (as Task 1 built it), 1 (`sql.sqlite` test dependency), 4 (`sign`, `verify`, `token`), 6 (`vein.mime`), 24.
7. `docs/design/2026-12-24-vein-work-packages.md`: WP-31 row (wave 3).
8. Your note `plans/wp/WP-31.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## Scope and paths

- Modify: `pkg/vein/storage/blob.blood`, `blobs.blood`, `files.blood`, `errors.blood`, `storage.blood`.
- Create: `disk.blood` (`Blobs.Disk`), `memory.blood` (`Blobs.Memory`), `schema.blood`, `tokens.blood`, `serve.blood` (`Files.Live`), `types.blood` (the W3-8 lists); tests `disk_tests.blood`, `memory_tests.blood`, `blob_tests.blood`, `files_tests.blood`, `conformance/storage_sql_tests.blood`, `conformance/types_tests.blood`, `fuzz_tests.blood`.
- **PF-2: you do not touch `uploads.blood` or `uploads_tests.blood`** (Task 19 owns both and also `files.blood`, `blob.blood`, `blobs.blood`, `disk.blood`, `memory.blood` after you). The plan's `uploads_tests.blood` entry in your Files list is withdrawn.
- Handed over: Tasks 9 and 7 build on `Blob` and `Blobs`; Task 12 mounts `Files` (PF-6: in `Site.Web`, not `Site.Root`); Task 19 writes the upload bodies you leave pending.

## Seams as built by Task 1b

- `FILES_PATH = "/vein/files"`; `@derive(http.Api) pub service Files { show, redirect, direct_upload, disk_upload }` with no layer. You declare `pub layer Files.Live: Files needs { Blobs, sql.Db, vein.crypto.Keys, std.sys.Clock, std.Log }`.
- `signed_path` already needs `std.sys.Clock` (W3-7). `Blob.checksum` and `store`'s type rule are documented, not yet true: you make them true.
- `Blobs.upload_target` is declared on the service; `Blobs.Disk` and `Blobs.Memory` declare it with a pending body (comment `// pending: WP-31` directly above, names "direct uploads, Task 19/WP-31b" in your note). The same goes for `Files.direct_upload` and `Files.disk_upload` in `Files.Live`. `blob_from_signed` (in `uploads.blood`) stays pending.
- `errors.blood`: the W3-9 status table is the doc comment of the still-pending `impl http.Status for Error`; you write the `impl`.
- `Metadata`, `Previewer.analyze`, `analyze`, `preview` belong to Task 9; leave them. `package.blood` already carries `sql.sqlite` as a test dependency.

## Dependencies

Task 1 only. Tasks 9, 7, 12, 19 build on you.

## Rulings that bind this task

- **W3-7**, **W3-8** (stored type by `vein.mime.sniff`, else only `{text/plain, text/csv, application/octet-stream, application/pdf, application/zip}`; served `nosniff`; `inline` only for `image/png`, `image/jpeg`, `image/gif`, `image/webp`, `application/pdf`, `attachment` for everything else), **W3-9** (statuses: `NotFound` 404, `Signature(_)` 404, `TooLarge` 413, `Integrity` 422, `Unavailable { .. }` 503, `Timeout` 504, `Io` and `Database(_)` 500), **W3-25** (`sql.sqlite` test dependency).
- **PF-1**: `upload_target` lives in `blobs.blood`, the W3-9 comment in `errors.blood`, `UploadTarget`, `DIRECT_UPLOADS_PATH`, `blob_from_signed` in `uploads.blood` (Task 19's afterwards).
- **PF-2** as above. **PF-6**: `Files` is mounted behind the visit in `Site.Web`; nothing in your code may assume a `Site.Root` mount. **PF-26**: the blob token reader and the filename segment each get an explicit large-input test. **PF-21**: no port, no shared database; `Blobs.Disk` runs over `std.sys.MemFs`.
- Global: keyed cryptography only through `vein.crypto` (purpose `vein.storage.blob`); SHA-256 checksums may use `std.crypto.sha256`; tokens, blob keys and filenames never appear in an error, log field or message; every new statement pinned for both dialects.
- **Personal data (rules DE-2)**: the README states the deletion path (`purge`) and that orphan clean-up is the app's job.

## Named risks you pin (Review Focus 2)

A blob token that is expired, tampered, for another blob, or whose `filename` segment holds `..`, `/`, `%2f` or a NUL; a `Blobs.Disk` key outside `[a-z0-9]{28}`: 404 and no file-system access outside the root (a recording `Fs` or unchanged `MemFs` proves it); an HTML or SVG upload is served `attachment` with `nosniff`. Mutations to record: drop the key-alphabet check; serve the declared type; skip token verification (each named test must fail).

## STATUS hand-offs this task closes

From WP-13's final review (WP-31 row): serve uploads with an allow-listed stored type, `nosniff` and `attachment` (W3-8).

## Review

A second, security-focused reviewer reads this task (paths, types, tokens).

## Gates and report

Global Constraints of the wave plan apply: toolchain `0.0.23` first on `PATH`; no seam change; no trap on request data, stored blobs or uploaded files (no `v[i]`, unchecked `+ - *`, `s[a..b]`); parsers of untrusted input carry limits, a `fuzz:` test and a large-input test; pending rule (the markers named above stay, nothing else); commit by explicit paths, never push; name unlisted upstream symbols (P48). Gates 1 to 7. Report as in COMMON.md.
