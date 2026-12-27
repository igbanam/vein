# WP-FINAL-storage — wave 3 final-review fix wave, storage part

Base: trunk `wave-3` at 7129930. Branch `w3/fw-storage`. Files: `pkg/vein/storage/**`,
`pkg/vein/gen/generators/scripts/vein_upload.blood` (and its new test file beside it).

## Lead rulings (fixwave-brief.md, FW-storage)

- Ruling: S2 — `Previewer.Tools` `.PageSize` (PDF analyze) adds `-x 0 -y 0 -W 4097 -H 4097`; a side
  of 4,097 means too large; pinned-arguments test updated; one real run. (lead)
- Ruling: S3 — a failed still is recorded (a negative variant record with the failure class) so a
  page view does not re-run the tool; `purge` clears it; docs: tool runs and S3 retries block the
  single-threaded reactor — make previews in a job (README Media, contracts 19). (lead)
- Ruling: S1 (storage half) — correct the docs that claim the upload reservation is taken before
  the body is read (`serve.blood`, `uploads.blood`, README): at 0.0.23 `BodyPlan.Spool` is not
  built and the body is in memory before `disk_upload`; the concurrency cap lives in `Site.Root`
  (FW-web). (lead)
- Ruling: minors — CSP keyed on `inline`; "a single-Range reply is not counted" wording;
  `Blobs.Memory.get_range` reads only the range; `vein_upload.js` refuses a file over 100 MiB
  before hashing (`vein:upload:error`); doc: tool children have no memory limit. (lead)

## Implementer rulings

- Ruling: a failed still is a row of `vein_variant_records` whose `variant_id` is its own
  `blob_id`, digest text `preview:still:failed:<integrity|too_large|timeout>` (plain text, not a
  hex digest) — no schema change and `purge` already deletes every record naming the blob
  (`blob_id = id OR variant_id = id`); a real variant is always a new `vein_blobs` row, so a
  self-row cannot be one — cost if wrong: a future writer that records a blob as its own variant
  would read as a failed still (one query, `select_failed_still_sql`, to change).
- Ruling: only `Integrity`, `TooLarge` and `Timeout` from `Previewer.still` are recorded;
  `Unavailable` (tool missing or killed by a signal) and failures reading the source bytes
  (`Blobs.get`: S3 `Timeout`/`Io`) are not — a missing tool is a cheap lookup and is fixed by
  installing it; a backend failure is transient — cost if wrong: a tool killed every time (OOM)
  runs again on every view.
- Ruling: nothing but `purge(blob)` clears a failure record — the seam has no "forget" operation
  and adding one is a seam change — cost if wrong: a `Timeout` caused by transient load sticks;
  the app must purge and store the file again (recorded as an open concern for the lead).
- Ruling: writing the failure record is best effort (`failure_recorded` answers a bool; the tool's
  own failure is always the one reported) — a database failure must not mask the preview failure
  — cost if wrong: the tool runs again next time.
- Ruling: the PDF size run's PNG header is probed with a cap of 4,097² = 16,785,409 pixels (not
  the variant cap of 16,777,216), so a full crop reads as `TooLarge`, not as an unreadable page
  (`Integrity`) — cost if wrong: none beyond the class of the failure.
- Ruling: the client-side size failure is `vein:upload:error {status: 413, message: "file too
  large"}`, the server's own status for the case; no request is sent — cost if wrong: a page that
  keyed on status 0 for client-side failures misreads it.
- Ruling: `Blobs.Memory.get_range` copies only the range under the lock (`Map.get_view`) and stops
  visiting at `to`; bytes before `from` are still visited (no slice API on `[u8]` at 0.0.23
  without indexing) — cost if wrong: a test backend reads up to `to` bytes.

## Real run (S2)

`/opt/homebrew/bin/pdftoppm` (poppler 26.12.0), a 197-byte PDF with `MediaBox [0 0 20000 20000]`:
`-png -singlefile -r 72 -x 0 -y 0 -W 4097 -H 4097 -f 1 -l 1` → 0.25 s, 78,233,600 bytes maximum
resident, `PNG 4097 x 4097` (58,799 bytes) → `TooLarge`. A 612-point page: 0.01 s, `612 x 612`.
