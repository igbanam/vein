# vein.storage

## Purpose

Files for Vein apps: bytes kept by key (`Blobs`), a row per file (`Blob`, table `vein_blobs`),
links from records to files (`attach`, `attached`, `detach`), image variants and previews,
direct uploads, `Files`, the service that serves a file by signed path, and the clean-up of
files nothing refers to. The contract is section 19 of
`docs/design/2026-12-24-vein-contracts.md`.

## Seams

- The service `Blobs` (`put`, `get`, `get_range`, `remove`, `exists`, `url`, `upload_target`)
  with `Blobs.Disk(root)` and `Blobs.Memory`; the S3 layer is `vein.storage.s3.Blobs`.
- `Blob { id, key, filename, content_type, byte_size, checksum, created_at }`; `store`, `attach`,
  `attached`, `detach`, `purge`, `signed_path`, `find`, `schema_sql`.
- Media: `variant(blob, Variant { width, height, fit, format })`, `Fit` (`Limit`, `Fill`, `Pad`),
  `preview(blob, spec)`, `analyze(blob)` → `Metadata`; the service `Previewer` with
  `Previewer.Tools(work_root)` and `Previewer.None`.
- Serving and uploads: `Files` (`show`, `redirect`, `direct_upload`, `disk_upload`), mounted at
  `FILES_PATH` (`/vein/files`), layer `Files.Live`; `DIRECT_UPLOADS_PATH`, `UploadTarget`,
  `blob_from_signed`, `disk_upload_bytes`; the script `js/vein_upload.js` (see `js/README.md`).
- Clean-up: `purge_if_unattached(blob) -> bool`, `sweep_unattached(older_than, limit = 500, after
  = 0) -> Swept`, `sweep_disk_tmp(root, older_than) -> Swept`, and `Swept { removed, kept, failed,
  last, examined }`.
- `Error`: `NotFound` (404), `Io` (500), `TooLarge` (413), `Integrity` (422), `Unavailable { tool
  }` (503), `Timeout` (504), `Database` (500), `Signature` (404).

## Guarantees

### Storing and serving

- `store(filename, content_type, data)` takes at most 100 MiB. The stored type comes from the
  bytes (`vein.mime.sniff`); a declared type is kept only when the bytes are not recognised and
  it is `text/plain`, `text/csv`, `application/octet-stream`, `application/pdf` or
  `application/zip`. `checksum` is the lowercase hex SHA-256 of the bytes.
- `signed_path(blob, expires_in)` gives `/vein/files/<token>/<filename>`, valid for at most seven
  days. The path holds only `[A-Za-z0-9._%/-]`.
- `Files.show` answers 404, the same way, for a forged, tampered, expired or foreign token, a blob
  that is gone, or a filename that is not the blob's own. Every answer says
  `X-Content-Type-Options: nosniff`. A file is served `inline` only when its type is PNG, JPEG,
  GIF, WebP or PDF and its first bytes are that type; every other file (HTML, SVG, all text, a
  declared but unrecognised PDF) is an `attachment` and carries
  `Content-Security-Policy: default-src 'none'; sandbox`.
- `Files.redirect` sends only a file served inline to the backend's own URL; every other file is
  served by `Files` itself.
- `Blobs.Disk(root)` keeps a file at `<root>/<k[0..2]>/<k[2..4]>/<key>`; keys are 28 characters
  of `[a-z0-9]` (any other key is `NotFound` before the file system is touched); files are made
  `0600` and key folders `0700`; a write goes to a temporary file created exclusively and renamed
  into place, so two writes of one key each write their own file and the last rename wins.

### Media

- `variant` resizes or re-encodes an image in Blood (`image`), with no outside tool: `Limit`
  (inside the box, never enlarged), `Fill` (cover, crop from the centre), `Pad` (inside, centred
  on a box-sized canvas); `png`, `jpeg` (quality 82) or `webp`, empty to keep the source's. A
  variant is made and stored on first request and recorded (`vein_variant_records`).
- `preview(blob, spec)` is a still of a video (the frame at one second) or a PDF (the first
  page), then `variant(still, spec)`. A still that failed `Integrity`, `TooLarge` or `Timeout` is
  recorded and later previews fail the same way without running the tool; a recorded `Timeout` is
  honoured for one hour, then tried again.
- `Previewer.Tools("tmp")` runs `ffmpeg`, `ffprobe` (MP4 and WebM only, demuxer pinned from the
  sniff, `-protocol_whitelist file`) and `pdftoppm` by absolute path from `/usr/local/bin`,
  `/opt/homebrew/bin`, `/usr/bin` or `/bin`, with an argument array, an environment of only that
  `PATH`, a 30-second budget and 20 MiB of output at most, in a fresh `0700` folder removed
  afterwards. Only bytes the sniffer names a video or a PDF reach a tool.

### Clean-up

A blob is *referred to* when an attachment names it or one of its variants, or when a variant
record makes it another blob's variant.

- `purge_if_unattached(blob)` deletes the blob's row only when nothing refers to it, in one
  statement, then its variants' records, attachments and rows, and removes all their bytes inside
  the same write transaction. A removal that fails rolls the rows back, so it never leaves bytes
  without a row. On PostgreSQL (READ COMMITTED) it locks the blob's row, then its variants' rows,
  with `lock_timeout` 5 s: a concurrent attach either commits first and is seen (the blob stays) or
  waits and then fails on the foreign key. Held on PostgreSQL 15 and 19 by `tools/vein-pg`.
- `sweep_unattached(older_than, limit, after)` examines at most `limit` blobs with an id above
  `after`, oldest id first, that nothing refers to and that were created more than `older_than`
  ago, and purges each through `purge_if_unattached`. A grace below two hours (negative included)
  is read as two hours: a direct upload's target is valid for one hour. `Swept`: `removed` (what
  went), `kept` (attached meanwhile, already gone, or held by a reference: a foreign key refusal),
  `failed` (any other failure; three in a row stop the call), `last` (the highest id examined, or
  `after`), `examined`. Walk the whole table by calling again with `after = last` while
  `examined == limit`.
- `sweep_disk_tmp(root, older_than)` removes the `<key>.<n>.tmp` files a crashed `Blobs.Disk`
  write left in the key folders, older than `older_than`; it never follows or removes a symbolic
  link and leaves every other file. It fails nothing.
- What stays: a blob attached to a record; one saved rich text embeds; one holding an inbound
  message; every variant of a blob that stays; a blob whose variant is attached.
- An app's own foreign key to `vein_blobs` keeps a file (counted `kept`). SQLite on Blood 0.0.25
  enforces foreign keys by default (no pragma; pinned by `foreign_keys_tests.blood`).

What users may be promised: Vein removes a stored file only when nothing is attached to it or to
any of its variants, and only once it is older than the grace period, which **counts from the
upload**, not from the detachment: 24 hours in generated apps, at the next nightly run. It removes
a file's variants with it and the temporary files a crashed disk write left. A file attached to a
record, embedded in saved rich text, or copied from a message onto a record of the app's is never
removed by these jobs.

Not promised: that a file detached today is kept for a further day; that an image uploaded into
an editor survives if the text is saved more than a day later (**a missing embed is dropped from
the saved text without an error**); that bytes left by a failed write are always found; that
clean-up is prompt during a storage outage; that a reference the app keeps to a blob outside
`vein_attachments` protects it.

## Limits

- **An app's key to `vein_blobs` declared `ON DELETE CASCADE` or `SET NULL` lets the sweep delete,
  or blank, the app's own rows.** A key declared `DEFERRABLE INITIALLY DEFERRED` refuses only at
  the commit, after the bytes went: the row comes back without its bytes (`failed`).
- On SQLite the purge holds the write lock while the bytes are removed: with a failing remote store
  that is up to 90 s per blob, and every writer of the app waits. A job calling it must not retry
  at once. Never call it inside a caller's transaction.
- Failures that are not consecutive are not capped: one call of 500 candidates each waiting the 5 s
  lock timeout could take about 40 minutes.
- **The nightly walk is capped** (L-walk-limit): the generated `StorageSweep` looks at no more than
  10,000 candidates a night, from the lowest id, keeping no place between nights. An app holding
  more than 10,000 files by its own references to `vein_blobs` (not through attachments) that are
  older than its orphans reaches no orphan until it raises `MOST_SWEEP_ROUNDS` in its
  `app/storage_sweep.blood`; the night's record shows it (`kept` near `examined`, `more=true`).
- Bytes that no row names (a `store` whose insert and byte removal both failed) have no deletion
  path: no `Blobs` operation lists keys.
- Memory: a whole-file reply holds the file in memory. `Files.Live` counts the bytes of whole-file
  replies **while they are built** and answers 503 (`Retry-After: 1`) past 256 MiB; provide it once
  around the app's serve. Bytes the server is still writing to slow clients are not counted:
  they are bounded only by the server's connection limit. A single-`Range` reply is not counted;
  it holds at most its part, under 64 MiB.
- Uploads to `Files.disk_upload`: on Blood 0.0.25 the server reads the whole request body (up to
  100 MiB) into memory before `disk_upload` runs (`BodyPlan.Spool` is not built). What bounds the
  bodies held at once is the generated `Site.Root`, which takes at most four disk-upload bodies at
  once per process and answers 503 past that before reading a body.
- `blob_from_signed` cannot check that the bytes exist: a form submitted before its upload
  finished attaches a byte-less blob, and `show` answers 404. An S3 direct upload is never
  sniffed.
- A PNG source over 16,777,216 bytes fails `TooLarge` before decoding (Blood's `image` cannot
  decode some such files); other sources over 50 MiB or 16,777,216 pixels are `TooLarge`; a side
  is held at 4,096. Each distinct variant spec is a new stored file: fix sizes in code.
- **Make previews in a job.** A tool run (up to 30 s) and an S3 read with retries block the
  calling thread, on the serving reactor every other request of the worker. A tool child has no
  memory limit of its own: limit the container's memory in production. The generated `Dockerfile`
  installs none of the tools: add `ffmpeg poppler-utils` to show video and PDF previews.
- `Blobs.Disk` does not `fsync`.

## Personal data

Uploaded files can hold personal data.

| Store | Setting (default) | Deletion path |
|---|---|---|
| a file attached to a record | none: kept while attached | `purge(blob)` when the record is deleted or a person asks for erasure; `detach` removes links only |
| a file nothing is attached to | `storage.sweep_grace_hours` (24, 2–87,600; counted from the upload) | the nightly `StorageSweep` in generated full apps: `sweep_unattached` walked with the cursor, at most 10,000 a night from the lowest id, then `sweep_disk_tmp` for `.tmp` files |
| `.tmp` files of a crashed disk write | the same grace | `sweep_disk_tmp` in the same job |

`purge(blob)` deletes, in one transaction, the blob's row, its links and its variants' rows, then
removes the bytes of every row it deleted; bytes already gone are not an error. The sweep needs
`jobs work` and `jobs schedule` running. Backups of the database and of the storage root keep
deleted files until the backups expire; plan their retention with the same care.
