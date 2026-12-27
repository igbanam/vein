# vein.storage

Files for Vein apps: bytes kept by key (`Blobs`), a row per file (`Blob`, table `vein_blobs`),
links from records to files (`attach`, `attached`, `detach`), and `Files`, the service that
serves a file by signed path. The contract is section 19 of
`docs/design/2026-12-24-vein-contracts.md`.

## Storing and serving

- `store(filename, content_type, data)` takes at most 100 MiB. The stored type comes from the
  bytes (`vein.mime.sniff`); a declared type is kept only when the bytes are not recognised and it
  is `text/plain`, `text/csv`, `application/octet-stream`, `application/pdf` or `application/zip`.
- `signed_path(blob, expires_in)` gives `/vein/files/<token>/<filename>`, valid for at most seven
  days. The path holds only `[A-Za-z0-9._%/-]`.
- `Files.show` answers 404, the same way, for a forged, tampered, expired or foreign token, a blob
  that is gone, or a filename that is not the blob's own. Every answer says
  `X-Content-Type-Options: nosniff`. A file is served `inline` only when its type is PNG, JPEG,
  GIF, WebP or PDF and its first bytes are that type; every other file (HTML, SVG, all text, a
  declared but unrecognised PDF) is an `attachment`, and every type outside those five also
  carries `Content-Security-Policy: default-src 'none'; sandbox`.
- `Files.redirect` sends only a file served inline to the backend's own URL; every other file is
  served by `Files` itself.
- Memory: a whole-file reply holds the file in memory. `Files.Live` counts the bytes of
  whole-file replies being built and answers 503 (`Retry-After: 1`) past 256 MiB; provide it once
  around the app's serve, not per request, so the count covers the process. A single-`Range`
  reply is not counted; it holds at most its part, under 64 MiB.
- Uploads to `Files.disk_upload`: at toolchain 0.0.23 the server reads the whole request body
  (up to 100 MiB) into memory before `disk_upload` runs (`BodyPlan.Spool` is not built). The
  256 MiB count above covers only the copies made while the bytes are checked and stored; what
  bounds the bodies held at once is the app's process root (`Site.Root`), which caps concurrent
  disk-upload bodies per process and answers 503 past the cap before reading a body.

## Media

- `variant(blob, Variant { width, height, fit, format })` resizes or re-encodes an image, in
  Blood (`image`), with no outside tool. `fit` is `Limit` (inside the box, never enlarged),
  `Fill` (cover the box, crop from the centre) or `Pad` (inside the box, centred on a box-sized
  canvas); `format` is `png`, `jpeg` (quality 82) or `webp`, empty to keep the source's. A
  source over 50 MiB or 16,777,216 pixels is `TooLarge`; a side is held at 4,096. A variant is
  made and stored on first request and recorded (`vein_variant_records`), so later requests
  answer the recorded file. Each distinct spec is a new stored file: fix variant sizes in code,
  never take them from request parameters unchecked.
- `preview(blob, spec)` is a still of a video or PDF, then `variant(still, spec)`: a video's
  frame at one second, a PDF's first page. The still is stored once; `purge(blob)` removes it
  and every preview. A still that failed `Integrity`, `TooLarge` or `Timeout` is recorded as
  failed (a variant record of the blob naming itself), and later previews fail the same way
  without running the tool again; `purge(blob)` clears it. A recorded `Timeout` is honoured for
  one hour: after that the next `preview` runs the tool again and the outcome replaces the
  record (a still removes it), so a timeout under temporary load does not disable the preview
  for good and a file that truly hangs costs one 30-second run an hour. `Integrity` and
  `TooLarge` stay until `purge`: the same bytes fail the same way. An `Unavailable` tool is not
  recorded.
- `analyze(blob)` answers `Metadata { width, height, duration_ms }` (zero is unknown). An image
  is read from its first 1 MiB with no tool; a video or PDF goes to `Previewer`; any other type
  answers `Metadata {}`. A PDF page of 4,097 points or more on a side is `TooLarge`.
- **Make previews in a job.** A tool run (up to 30 seconds) and an S3 read with retries block
  the thread that calls them; on the serving reactor that is every other request of the worker.
  Call `preview` and `analyze` from a job (`vein.job`) and show what is recorded; a request
  handler should only answer a preview already made.
- `Previewer` makes stills and analyses videos and PDFs. `Previewer.None` fails every request
  `Unavailable { tool: "none" }` (tests). `Previewer.Tools("tmp")`, what a generated app
  provides, runs `ffmpeg` and `ffprobe` (MP4 and WebM) and `pdftoppm` (from `poppler-utils`) in
  a fresh folder under the app's `tmp/`, removed afterwards. Each tool is looked up in
  `/usr/local/bin`, `/opt/homebrew/bin`, `/usr/bin` and `/bin`, run by absolute path with an
  argument array, an environment of only that `PATH` (no master key), a 30-second budget and
  20 MiB of output at most. A tool it cannot find or start is `Unavailable` (503), a run past
  its budget `Timeout` (504), a refused input `Integrity` (422). A tool child has no memory
  limit of its own: only its 30-second budget and the 20 MiB output cap bound it, so limit the
  container's memory (or the worker's `ulimit`) in production. The generated `Dockerfile`
  installs none of them: add `ffmpeg poppler-utils` to its runtime `apt-get install` line to
  show video and PDF previews.

## Backends

- `Blobs.Disk(root)` keeps a file at `<root>/<k[0..2]>/<k[2..4]>/<key>`. Keys are 28 characters
  of `[a-z0-9]`; any other key is `NotFound` before the file system is touched. Files are created
  with mode `0600` and the two key folders with `0700`. Writes go to a temporary file and are
  renamed into place; they are not flushed to stable storage (`fsync`).
- `Blobs.Memory` keeps bytes in the process, for tests.
- `vein.storage.s3.Blobs` (the S3 layer) lives in `vein.storage.s3`.

## Personal data: retention and deletion

Uploaded files can hold personal data. Vein keeps every blob, its bytes and its links until the
app removes them; there is no automatic expiry.

- **Deletion path:** `purge(blob)` deletes, in one transaction, the blob's row, its links and its
  variants' rows, then removes the bytes of every row it deleted. Bytes already gone are not an
  error. Run it when the record that owns the file is deleted, or when a person asks for their
  data to be erased.
- `detach` removes links only; the blob and its bytes stay until purged.
- **Orphans are the app's job:** a blob no record links to (after `detach`, or a direct upload
  never attached) is not cleaned up by Vein. Purge such blobs from a recurring job.
- Backups of the database and of the storage root keep deleted files until the backups expire;
  plan their retention with the same care.
