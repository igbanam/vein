# WP-43b brief: Task 8: clean-up and retention in the packages (WP-43b)

Task 8 of wave 4 (`docs/superpowers/plans/2026-12-27-vein-wave-4.md`; its text is below). Branch `w4/wp-43b`, worktree `../vein.worktrees/wp-43b`, cut from `wave-4` (prefix `w4`). Merged `--no-ff` by the lead. Group C, after Task 6a has merged (it held `pkg/vein/cable/pg` and `cable/db.blood` before you), beside Task 7.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 4 conventions").
2. This brief.
3. Your rows in `plans/STATUS.md`: WP-43b, and the design row WP-43 (its items are numbered below).
4. `plans/wp/ledger.md`: "Wave 4 (lead)": W4-12, W4-22, W4-38, W4-41, PF-2, PF-3, **T1-cable-config and the lead's ruling on it**; "Wave 3 (lead)": W3-6, "Task 19" (31b-tmp), "Task 11" (34c-counter, 34c-sweep, 34c-redis-backoff), "Final review and fix wave" (L2, L3, L6, S3, S3-expiry, and line 894, "Parked without a ruling of their own").
5. `docs/design/2026-12-24-vein-contracts.md`: 19 (`sweep_unattached`, the clean-up paragraph, `Blobs.Disk`'s `.tmp` files), 20 (`Config`, the retention paragraph, `PubSub.Db`, `vein.cable.pg.PubSub`, `vein.cable.redis.PubSub`), 28 and 29 (what attaches blobs), 14.
6. `docs/design/2026-12-24-vein-design.md`: 9.12, 9.13, 10.2, 10.3.
7. Your note `plans/wp/WP-43b.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## The task (the plan's text, with PF-2 and PF-3 folded in)

**Files:** `pkg/vein/storage/**` (clean-up, `failed_still`) **but not `pkg/vein/storage/media/variant.blood` or its tests (PF-2: Task 7's)**, `pkg/vein/storage/s3/sigv4.blood` (a comment), `pkg/vein/cable/config.blood`, `db.blood`, `memory.blood`, `streams.blood`, `sockets*.blood`, `redis/pubsub.blood`, `pg/pubsub.blood`, `pkg/vein/cache/db/store.blood` (a doc line), tests, `plans/wp/WP-43b.md`. No generator (Task 7 wires these into apps). **Not `pkg/vein/cable/js/`, `identity.blood` or `upgrade.blood` (PF-3: Task 7's).**

**Interfaces:** Consumes W4-41's stubs. Produces `vein.storage.sweep_unattached` and `vein.cable.Config.retention` for Task 7's generated code.

- **Step 1 (unattached blobs, tests first):** `sweep_unattached` removes blob rows with no attachment and no variant parent older than `older_than`, with their bytes, and, on `Blobs.Disk`, `*.tmp` files older than it; at most `limit` a call. A blob attached to a record, embedded by rich text (`"vein.richtext"`) or holding a mailbox message (`"vein.mailbox"`) stays; a variant of a kept blob stays; a blob one second younger than the grace period stays.
- **Step 2 (the cable's retention):** `PubSub.Db` and `PubSub.Pg` trim by `Config.retention`; `PubSub.Memory` drops a topic with no message newer than it; the recorded statements are unchanged but for the bound value.
- **Step 3 (the cable's leftovers):** Redis `:seq` resets when `head < cursor` and each call is one `EVAL`; `PubSub.Pg` refreshes once per `poll`, not per topic; the `redis.Client.pop_push` note is re-read against `blood show` and the adapter either uses it or the comment is corrected.
- **Step 4:** `failed_still` selects with the digest prefix; the S3 signing keys' comment says what is and is not wiped; the parked minors of the wave 3 fix wave (the ledger's "parked without a ruling" line: `catch_up`'s head call outside the heads budget, a socket past its rate waiting up to a second, the generated `blood-lint.json` allowances, one doc line over 100 columns) are each fixed or closed with a reason in the note. **The fifth of that line, "a behavioural test for the script's token-change reopen", is Task 7's (PF-3).** Gates 1 to 7. Commit.

## Seams as built by Task 1, and one open point

- `pub fn sweep_unattached(older_than: std.time.Duration, limit: u64 = 500) -> u64 needs { Blobs, sql.Db, std.sys.Clock } fails { Error }` is a pending stub in `pkg/vein/storage/sweep.blood` (`// pending: WP-43`, the only marker of that id); it is named in `pkg/vein/storage/contract_tests.blood` (`names_sweep`). Remove the marker when it is built: the wave's count ends at 0.
- The `*.tmp` files: `sweep_unattached`'s seam is `Blobs`, and the `Blobs` service has no operation that lists or ages temporary files (contracts 19). Removing `Blobs.Disk`'s stale `<key>.<n>.tmp` files "on `Blobs.Disk`" therefore needs a way in that the seam does not show. Say in your note how you reach them without changing the `Blobs` service (a new operation would be a seam change on every layer, `vein.storage.s3.Blobs` included: stop and report before making one).
- `pub struct vein.cable.Config { pub retention: std.time.Duration = std.time.seconds(86_400) }` is declared in `pkg/vein/cable/config.blood` and does nothing yet: `store_message` still reads the private `RETENTION_NS` (`pkg/vein/cable/db.blood:53`, used at `:67`). **How the value reaches `PubSub.Db` (`db.blood:25`, no argument), `PubSub.Memory` (`memory.blood:18`, no argument), `store_message(topic, payload, publishes)` and `vein.cable.pg.PubSub(config: vein.cable.pg.Config, pool)` (`pg/pubsub.blood:64`) was open when Task 1 ended (ruling T1-cable-config).** Task 1 recommended layer arguments and a `retention` parameter on `store_message`; the lead rules before you start, and the ruling is in the ledger. If it is not there, stop and ask: any way in changes a `provide` in `examples/blog` (the lead's) and in the generated `main` (Task 7's), and Task 7 writes that code beside you.
- Not covered by the field (contracts 20): `vein.cable.redis.PubSub` keeps its 24-hour `PEXPIRE` and 1,000-message trim.

## Rulings that bind this task (quoted)

- **W4-41**: Seams the hardening adds, declared as pending stubs in Task 1 so that Tasks 7 and 8 can run side by side: `pub fn vein.storage.sweep_unattached(older_than: std.time.Duration, limit: u64 = 500) -> u64 needs { Blobs, sql.Db, std.sys.Clock } fails { Error }` (contracts 19) and `vein.cable.Config.retention: std.time.Duration = 24 hours` in place of the private constant (contracts 20). A PNG source whose file is over 16,777,216 bytes fails `TooLarge` before it is decoded. (The PNG check is Task 7's.)
- **W4-12** (what your sweep must keep, and remove): the blob of a mailbox message is attached as `("vein.mailbox", id, "raw")`; a crash between the blob and the row leaves a blob for Task 8's clean-up.
- **W4-22** (the same for rich text): the blobs attached as `("vein.richtext", content id, "embeds")` are exactly the embeds kept; replaced embeds become unattached blobs and are cleaned up after the grace period.
- **W4-38**: By decision, not in this wave: revoking a signed stream name or a cable token before key rotation; raising `TOPICS_PER_TICK`. Waiting on Blood: body spooling.
- **PF-2**: in `pkg/vein/storage`, Task 7 touches only `media/variant.blood` and its tests; Task 8 touches everything else there and not that file.
- **PF-3**: the parked minor "a behavioural test for `vein_cable.js`'s token-change reopen" moves to Task 7, which holds the script; Task 8 does not touch `pkg/vein/cable/js/`, `identity.blood` or `upgrade.blood`.

## Named risks you pin

- The sweep deletes data: its guards (attached, a variant of a kept blob, younger than the grace period, the `limit`) are each mutation-checked, and a blob attached between the select and the delete is not lost (state the guarantee exactly: one statement, or a re-check inside the transaction; DS-2).
- A blob's bytes and its row go together or the failure is reported: rows without bytes and bytes without a row are what this sweep exists to remove, so it must not make new ones.
- Retention by wall time is housekeeping only: the cursor stays the id (DS-3); a trim never fails a publish (34a-trim).
- The Redis `:seq` reset must not let a reader skip or re-read silently: say what a reader ahead of the counter sees after the reset.
- Every changed statement is pinned for both dialects; "unchanged but for the bound value" is a recorder assertion.

## STATUS items routed to this task (row WP-43; numbered as the report's table numbers them)

1. **H3/H6, from Task 19 (WP-31b) and the wave 3 exit:** "clean-up of unattached blobs (rows from a direct upload never finished or never attached, and bytes with no record) and of stale `<key>.<n>.tmp` files `Blobs.Disk` leaves after a crash." Where: `pkg/vein/storage/sweep.blood` (the stub), `pkg/vein/storage/disk.blood:9` and `:121` (the `.tmp` files), `pkg/vein/storage/uploads.blood` (the rows a direct upload creates at step 1). Step 1. The nightly job in apps is Task 7's.
2. **H16:** "`PubSub.Memory` topics never dropped." Where: `pkg/vein/cable/memory.blood:18`. Step 2.
3. **H17:** "Redis `:seq` counters (`noeviction` documented; reset when `head < cursor`) and one `EVAL` per call." Where: `pkg/vein/cable/redis/pubsub.blood:7` to `:15`, `:73` (`PUBLISH_SCRIPT`). Step 3.
4. **H18:** "a refresh per topic per `poll`." Where: `pkg/vein/cable/pg/pubsub.blood:273` (`refresh`), called at `:316` and `:329`. Step 3.
5. **H33, from the wave 3b final review (b):** "`pkg/vein/cable/redis/pubsub.blood:50` says '`redis.Client` 0.0.23 has no read of pushed messages that never waits', but `blood show redis.Client.pop_push` on 0.0.25 prints `pub fn Client.pop_push(mut c: Client) -> Option<Vec<Value>>` … re-read that design note (lead ruling 34a-cost) and the adapter's `poll` path." Where: `pkg/vein/cable/redis/pubsub.blood:50`. Step 3.
6. **From Task 7 (WP-33), STATUS row WP-33:** "derived signing keys not wiped (WP-43)." Where: `pkg/vein/storage/s3/sigv4.blood:192` to `:195`. Step 4: the comment says what is and is not wiped.
7. **`failed_still` (the plan's Step 4):** it selects with the digest prefix. Where: `pkg/vein/storage/media/previewer.blood:89`.
8. **The parked minors (ledger line 894), four of five:** (a) "`catch_up`'s head call sits outside the 16-heads budget (bounded at 16 a tick)": `pkg/vein/cable/streams.blood:288` (`catch_up`), `:84` (`HEADS_PER_TICK`), `:100`; (b) "a socket past its 64-a-second rate waits up to a second for pings and closes": `pkg/vein/cable/sockets.blood:337`; (c) "generated apps' `blood-lint.json` allows `unused_needs` and `unused_fails` app-wide": `pkg/vein/gen/generators/app/deploy_files.blood:37` (`LINT_CONFIG_TEXT`), **a generator file, which you do not touch**: close it with a reason in your note, or report it as a hand-off for the lead to give to Task 6b (the last holder of the generators); (d) "one doc line over 100 columns in `pkg/vein/cache/db/store.blood`": line 17. Step 4. The fifth, the script's test, is Task 7's (PF-3).

Routed elsewhere, for your information: raising `TOPICS_PER_TICK` (`pkg/vein/cable/streams.blood:220`), revoking stream names and tokens, and body spooling are W4-38 (not built); the upload-slot timing, the per-user quota, the 411 and the root's log are Task 7's.

## Gates and report

Global Constraints as in COMMON.md "Wave 4 conventions". Gates 1 to 7 on `pkg/vein/storage`, `pkg/vein/cable` (with `pg` and `redis`) and `pkg/vein/cache/db`. Report as `impl-common.md` says, with the `pending:` count (the one `WP-43` marker gone), "What users see" (the sweep's rule and grace period, the retention field and which layers honour it, anything a Redis user must set) and "Contract text for the lead" (contracts 19 and 20).

## Addendum (lead, 2026-12-28; overrides the text above where they differ)

- Ruling L-cable-config: the cable's retention reaches the layers additively. `PubSub.Db` and `PubSub.Memory` stay exactly as they are (24 hours). You add `PubSub.DbWith(config: vein.cable.Config)` and `PubSub.MemoryWith(config: vein.cable.Config)`, sharing the code of the existing layers, and `retention` (default 24 hours) to `vein.cable.pg.Config` and to the Redis adapter's configuration. No existing `provide` anywhere changes. Give the contracts 20 text for the lead.
- Ruling L-tmp: stale `.tmp` files are not `sweep_unattached`'s. Add `pub fn vein.storage.sweep_disk_tmp(root: str, older_than: std.time.Duration) -> u64 needs { std.sys.Fs, std.sys.Clock }`: it removes `*.tmp` files under a `Blobs.Disk` root older than `older_than` and answers the count; a file younger than it, and any file not ending `.tmp`, stays; a path that leaves the root is never followed. The `Blobs` service gains no operation. Give the contracts 19 text for the lead.
- Ruling L-lint-json: the `blood-lint.json` item is no longer yours (Task 7 has it).
- You write no generated-app text: Task 7b wires `sweep_unattached`, `sweep_disk_tmp` and the cable configuration into apps after you merge.

## Addendum 2 (lead, 2026-12-28; overrides the text above where they differ)

Tasks 2 (`vein.mailbox`) and 3 (`vein.richtext`) have merged (trunk 27f8781); contracts 28 and 29 hold what they built. Two of their findings are yours, and they change your seams and your guarantees.

- **`vein.storage.purge_if_unattached(blob) -> bool`, one statement.** Add it: it purges the blob (its row and its bytes) only when nothing is attached to it, and answers whether it did; the "no attachment" condition and the delete are one statement, so an attachment made meanwhile is never lost with the blob. `vein.mailbox.sweep` reads `vein_attachments` itself today (`SELECT COUNT(*) AS links FROM vein_attachments WHERE blob_id = ?` in its transaction, then a purge: a window of one statement in which an attachment made by another record is lost; ruling L-sweep-shared). **Changing the mailbox's call to `purge_if_unattached` is then part of this task**: you get `pkg/vein/mailbox/sweep.blood`, the count statement in `pkg/vein/mailbox/schema.blood`, and their tests and pinned statements, for that change only. Give the contracts 19 and 28 text for the lead.
- **`vein.storage.find(id)`.** `vein.richtext` reads `vein_blobs` with its own statement, a copy of `vein.storage`'s column list (`select_blob_sql`, ruling 41-blob-row), because `vein.storage` has no public lookup by id. Add a `find(id)` seam that answers the blob or nothing, so that the copy can go; moving `vein.richtext` onto it is not in your files: say in your report what it would take, for the lead to route.
- **`sweep_unattached` and a concurrent write.** It must not take a blob that a concurrent write is attaching: the "no attachment" condition is re-checked in the `DELETE` itself, not only in the select before it. Rich text checks ownership and attaches inside one transaction (L-embed-owner), and the mailbox stores a blob before its transaction opens; both rely on this.
- **The grace period covers a commit in flight.** `sweep_unattached` leaves a blob younger than the grace period. That is also what covers a commit still in flight: a blob whose attaching transaction has not committed yet looks unattached (Task 2's deferred minor: a PostgreSQL commit still in flight when `vein.mailbox.accept_then` reads the row, ruling L-commit-unknown). Pin it: a blob one second younger than the grace period stays.
- **Site samples (ruling L-sample-owner).** A task whose change breaks a `repo:` or `generated:` sample on the site re-copies that sample's text on the page in its own branch (the sample text only). `blood test tools/vein-check` is a gate on your branch: the site quotes `pkg/vein/storage/blob.blood`, `uploads.blood` and `s3/config.blood` (the files page and landing demo 09).
