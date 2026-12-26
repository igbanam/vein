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
  `X-Content-Type-Options: nosniff`; only PNG, JPEG, GIF, WebP and PDF are served `inline`, every
  other type (HTML, SVG and all text included) as an `attachment`.

## Backends

- `Blobs.Disk(root)` keeps a file at `<root>/<k[0..2]>/<k[2..4]>/<key>`. Keys are 28 characters
  of `[a-z0-9]`; any other key is `NotFound` before the file system is touched. Writes go to a
  temporary file and are renamed into place; they are not flushed to stable storage (`fsync`).
- `Blobs.Memory` keeps bytes in the process, for tests.
- `Blobs.S3` lives in `vein.storage.s3`.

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
