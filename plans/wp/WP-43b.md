# WP-43b: clean-up and retention in the packages (wave 4, Task 8)

Branch `w4/wp-43b` from `wave-4` 8dbe3c6. Brief: `plans/wp/briefs/WP-43b-brief.md` with both addenda;
the lead's dispatch added L-pending-age (`vein.mailbox.expire_pending`), rich text onto
`vein.storage.find`, and every new or changed PostgreSQL statement run by `tools/vein-pg` on
PostgreSQL 19 and 15.

## Rulings

- Ruling 43b-condition: "nothing refers to a blob" is one condition, written the same way in
  `sweep_unattached`'s select and in `purge_if_unattached`'s delete: no attachment names the blob
  or one of its variants, and no variant record makes it another blob's variant (its own
  failed-preview record, `variant_id` = itself, does not count) — why: a blob whose variant is
  attached (a thumbnail attached on its own) must not lose that variant with it, and a variant
  of a kept blob must stay; a select broader than the delete would let stuck candidates fill the
  limit — cost if wrong: a blob held only through a variant's attachment is kept until that
  attachment goes.
- Ruling 43b-lock: on PostgreSQL `purge_if_unattached` locks the blob's row and its variants'
  rows (`SELECT ... FOR UPDATE`) before the guarded delete, in the same write transaction (READ
  COMMITTED) — why: an attachment insert holds a key-share lock on the blob row; without the lock
  the guarded delete reads its snapshot (no attachment yet), waits for that lock, then deletes,
  and `vein_attachments`' `ON DELETE CASCADE` takes the new attachment with it; with the lock the
  delete is a new statement after the attacher committed and sees its row, or the attacher waits
  and its insert fails on the foreign key. Held on the real servers by `vein-pg`
  (`storage.sweep_race`) — cost if wrong: one more statement per purged blob on PostgreSQL.
- Ruling 43b-bytes-in-tx: `purge_if_unattached` removes the bytes inside its write transaction,
  after the rows are deleted and before the commit; a failed removal rolls the rows back — why:
  rows without bytes are found again by the next sweep, bytes without a row are not (no store
  lists its keys); an S3 outage during the nightly sweep would otherwise leave every swept
  blob's bytes behind with no deletion path (DE-2) — cost if wrong: on SQLite the database's write
  lock is held while `Blobs` removes the bytes (with S3, up to its retries' 90 s per blob); a
  commit that fails after the bytes went leaves a byte-less unattached row (removed by the next
  sweep; if another transaction attaches it in that window, that attachment points at no bytes,
  the same outcome as a direct upload never finished).
- Ruling 43b-sqlite-forms: the statements use only forms `sql.sqlite` 0.0.25 runs. A correlated
  subquery that joins (`... JOIN vein_attachments va ON ... WHERE r.blob_id = b.id`) or compares
  an outer column with `<>` (`p.blob_id <> b.id`) fails there with `sql.Error.Usage` (probed;
  `p.blob_id <> p.variant_id` and `r.variant_id IN (SELECT va.blob_id FROM vein_attachments va)`
  run) — why: the package's tests run on `sql.sqlite` — cost if wrong: the `IN` reads
  `vein_attachments` whole per candidate; PostgreSQL plans it as a hashed subplan. Upstream
  finding for `plans/upstream.md` (the lead's).
- Ruling 43b-tmp-names: `sweep_disk_tmp` enters only folders the listing calls folders whose
  name is two of `[a-z0-9]`, two levels deep, and removes only regular files (by the listing and
  by `lstat`) named `<28-character key>.<1 to 20 digits>.tmp` — exactly what `Blobs.Disk.put`
  writes — why: L-tmp ("any file not ending `.tmp` stays; a path that leaves the root is never
  followed"); a stricter name also keeps a user's own `notes.tmp` — cost if wrong: a `.tmp` file
  of another shape is never removed.
- Ruling 43b-tmp-fails-nothing: `sweep_disk_tmp` has no `fails` (the seam L-tmp gave); a folder or
  file it cannot read, stat or remove is skipped and not counted — cost if wrong: a permission
  problem is silent; the generated job logs the count, and a count stuck at 0 is the only sign.
