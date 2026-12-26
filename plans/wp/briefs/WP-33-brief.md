# WP-33 brief: Task 7: `vein.storage.s3` (WP-33)

Task 7 of `docs/superpowers/plans/2026-12-26-vein-wave-3.md` (the lead gives you the task text). Branch `w3/wp-33-s3`, worktree `../vein.worktrees/wp-33-s3`, cut from `wave-3` (prefix `w3`). Merged `--no-ff` by the lead. Slot 2, after Task 9. Depends on Task 1 only (the `Blobs` service already exists).

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 3 conventions").
2. This brief.
3. Your row in `plans/STATUS.md`: WP-33.
4. `plans/wp/ledger.md`: "Wave 2d" and "Wave 3 (lead)".
5. `docs/design/2026-12-24-vein-design.md`: 9.12, 10.2 (retry only transient failures), 10.1.
6. `docs/design/2026-12-24-vein-contracts.md`: 19, 4 (`Keys.mac_with`), 25 (`http.Client`, `std.crypto`), 1.
7. `docs/design/2026-12-24-vein-work-packages.md`: WP-33 row.
8. Your note `plans/wp/WP-33.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## Scope and paths

- Create: `pkg/vein/storage/s3/blobs.blood` (`Blobs.S3`), `sigv4.blood` (canonical request, string to sign, signing key, presign), `errors_xml.blood` (bounded reader of `<Error><Code>`), tests beside each, `s3/conformance/sigv4_tests.blood` (AWS's published Signature V4 examples with their source URL), `fuzz_tests.blood`.
- Handed over: `s3/blobs.blood` goes to Task 19 for the `upload_target` body (PF-2, W3-29) after you merge. `Blobs.S3` declares `upload_target` with a pending body naming WP-31b (`// pending: WP-31` above it); you do not write it. `Blobs.S3` is an undeclared pending layer on the trunk; you declare it.

## Seams as built by Task 1b

`Blobs.upload_target(key, content_type, byte_size, checksum, expires_in) -> Option<UploadTarget> fails { Error }` is on the `Blobs` service; `UploadTarget` is in `storage/uploads.blood`. `Blobs.S3(config: vein.storage.s3.Config)` is `needs { http.Client, vein.crypto.Keys, std.sys.Clock }` in contracts 19; PF-14 amends it.

## Rulings that bind this task

- **W3-14**: SigV4 through `vein.crypto.Keys.mac_with` (the derived signing-key chain); payloads hashed with `std.crypto.sha256`; `x-amz-content-sha256` with the payload hash on `PUT`, `UNSIGNED-PAYLOAD` on presigned `GET` URLs; retry only `500`, `502`, `503`, `504` and transport timeouts, at most 3 attempts with capped back-off from `schedule`.
- **PF-14**: you add `std.Log` to `Blobs.S3`'s `needs` (it logs at `Warn`) and whatever 0.0.23 requires for the capped back-off (check with `blood show`); update contracts 19's comment line in your note for the lead and name the change there.
- **PF-26**: the S3 error-body reader gets an explicit large-input test (errors capped at 64 KiB) besides the fuzz test.
- **PF-21**: tests run over `http.Client.Stub` (`ClientStubCtrl.requests()`), no network. Q7 (a): the real run is an optional recorded run against a local MinIO container on loopback; if Docker or the image is unavailable, record it as blocked. Agents never push or publish.
- Details from the plan: virtual-hosted style unless `path_style`; keys URI-encoded per segment (RFC 3986 unreserved set, `/` kept); `url(key, expires_in)` clamps `X-Amz-Expires` to `1..=604_800`; response bodies capped at 100 MiB (`get`) and 64 KiB (errors); error mapping `NoSuchKey`/404 → `NotFound`, 413/`EntityTooLarge` → `TooLarge`, timeouts → `Timeout`, everything else → `Io`.
- Global: secrets, S3 keys and header values never appear in an error value or a log field; the `Warn` record carries the S3 code and request id only.

## Named risks you pin (Review Focus 7)

SigV4 against AWS's published examples, byte-equal signatures; an S3 error body (hostile XML, oversized, malformed) never traps; no key material in `Error.Io`. Mutation: sign without the payload-hash header (a known-answer test must fail). Also: a stubbed 500 then 200 is one retry; 403 is not retried; a presigned URL and a key with spaces and `+` are known-answer tests.

## STATUS hand-offs this task closes

None are on the WP-33 row (it carries only its dependencies). You hand `upload_target` for S3 to Task 19.

## Review

A second, security-focused reviewer reads this task (signing).

## Gates and report

Global Constraints of the wave plan apply: toolchain `0.0.23` first on `PATH`; no seam change other than PF-14; no trap on a response body; pending rule; commit by explicit paths, never push; name unlisted upstream symbols (P48). Gates 1 to 7. Report as in COMMON.md, with the MinIO run (or "blocked") recorded.
