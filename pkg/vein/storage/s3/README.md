# vein.storage.s3

## Purpose

`vein.storage.Blobs` in an S3-compatible bucket (MinIO, AWS S3 and others), signed with AWS
Signature V4. The contract is section 19 of `docs/design/2026-12-24-vein-contracts.md`.

## Seams

- `pub layer vein.storage.s3.Blobs(config: vein.storage.s3.Config): vein.storage.Blobs needs {
  http.Client, vein.crypto.Keys, std.sys.Clock, std.Log }`.
- `Config { endpoint, signing_region = "us-east-1", bucket, access_key_id, secret_access_key:
  std.Redacted<str>, path_style = false }`.

## Guarantees

- Every request is signed (Signature V4 through `vein.crypto.Keys.mac_with`): `host`,
  `x-amz-content-sha256` (the payload's SHA-256 on `PUT`) and `x-amz-date`, plus `content-type` on
  `put` and `range` on `get_range`.
- Retries only transient failures (`500`, `502`, `503`, `504`, timeouts, refused and broken
  connections), at most 3 attempts with a capped back-off of 100 ms then 200 ms; a DNS failure is
  not retried. Every attempt has a 30 s total timeout.
- A key that is empty, over 1,024 bytes, holds a control byte, or has an empty, `.` or `..`
  segment is `NotFound`; an endpoint other than `http(s)://host[:port]` or a bucket outside
  `[a-z0-9.-]{3,63}` is `Io`; both before anything is sent. A header value with CR or LF is
  refused.
- `url(key, expires_in)` presigns a `GET` that signs `response-content-type` and
  `response-content-disposition` (`inline` only for PNG, JPEG, GIF, WebP and PDF, else
  `attachment`), `X-Amz-Expires` clamped to 1 to 604,800 seconds.
- `upload_target` presigns a direct-upload `PUT` with a signed `x-amz-checksum-sha256`, so S3
  refuses bytes other than those the form announced.
- Bodies are capped: a `get` over 100 MiB is `TooLarge`; error bodies 64 KiB.

## Limits

- **Never run against AWS S3 itself**; the recorded real run (wave 3) is against MinIO built from
  source.
- The derived signing keys are not wiped after use.
- S3 cannot send `nosniff` through presign parameters: a presigned file's safety rests on the
  forced `attachment` and the signed type.
- A large `get` over a slow link fails at 30 s.
- `exists` answers `false` for 404 and `Io` for 403 (S3's answer for a missing key without
  `s3:ListBucket`); a missing bucket on `HEAD` also answers `false`.
- The bucket's CORS must allow `Content-Type` and `x-amz-checksum-sha256` for direct uploads.
- A direct upload to S3 is never sniffed: its row keeps the declared type from the W3-8 list
  (often `application/octet-stream`, served as an attachment).
- A failing bucket during a sweep holds SQLite's write lock for up to 90 s per blob (see
  `vein.storage`).

## Personal data

The bucket holds the bytes of stored files. Retention and deletion are `vein.storage`'s (its
"Personal data" table): `purge` and the nightly sweep call this layer's `remove`. Bucket
versioning, replication and lifecycle rules are the operator's: a versioned bucket keeps deleted
objects until its own rules remove them.
