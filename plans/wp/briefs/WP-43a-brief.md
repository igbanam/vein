# WP-43a brief: Task 7: routed fixes (WP-43a)

Task 7 of wave 4 (`docs/superpowers/plans/2026-12-27-vein-wave-4.md`; its text is below). Branch `w4/wp-43a`, worktree `../vein.worktrees/wp-43a`, cut from `wave-4` (prefix `w4`). Merged `--no-ff` by the lead. Group C, after Task 5 has merged, beside Task 8. You hold `pkg/vein/gen/` and `apps/vein/` after Task 5 and before Task 6b.

## Read first, in order

1. `AGENTS.md` (the JavaScript invariant: after changing `vein_cable.js`, update its `SHA256SUMS`, re-embed it in `pkg/vein/gen/generators/scripts/` and copy it to `examples/blog/assets/vein/`) and `plans/wp/briefs/COMMON.md` ("Wave 4 conventions").
2. This brief.
3. Your rows in `plans/STATUS.md`: WP-43a, and the design row WP-43 (its items are numbered below).
4. `plans/wp/ledger.md`: "Wave 4 (lead)": W4-36, W4-37, W4-38, W4-41, PF-2, PF-3, T1-cable-config (the lead's ruling on it binds your Step 8); "Wave 3b": B13, fr-reserved, 39-linux-second-command, b5-findings; "Wave 3", "Final review and fix wave" (S1, L7, the parked line); W3-24.
5. `plans/wp/browser-checks-0.5.0.md` (the findings behind Steps 1, 2, 3) and `plans/wp/WP-39.md` ("Finding: a second `blood` command in a later image layer fails", line 392).
6. `docs/design/2026-12-24-vein-contracts.md`: 12 (`vein.web`: `Config`, the pipeline), 13 (`vein.view`), 19 (`Site.Root`, uploads, the PNG paragraph), 20 (the WebSocket endpoint and the wire protocol, "Vein-authored scripts", retention), 22, 23, 24 (the request record), 2 (settings).
7. `docs/design/2026-12-24-vein-design.md`: 7, 10.1, 9.17; `docs/upgrading-blood.md` (the pin-move list you add a line to).
8. Your note `plans/wp/WP-43a.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## The task (the plan's text, with PF-2 and PF-3 folded in)

**Files:** `pkg/vein/web/config.blood`, `pkg/vein/web/pipeline/**`, `pkg/vein/web/params/**`, `pkg/vein/view/tags.blood`, `pkg/vein/storage/media/variant.blood` (**and its tests; nothing else under `pkg/vein/storage`, PF-2**), `pkg/vein/settings.blood`, `pkg/vein/gen/reserved.blood`, `pkg/vein/gen/generators/app/**`, `authentication.blood`, `channel.blood`, `deploy/dockerfile.blood`, `apps/vein/dev_cmd.blood`, `pkg/vein/cable/identity.blood`, `upgrade.blood`, `pkg/vein/cable/js/**` with its embedded and example copies, their tests, `plans/wp/WP-43a.md`. The brief numbers the STATUS WP-43 items this task closes.

- **Step 1 (W4-36, security-reviewed):** tests first: the default policy holds `style-src 'self' 'nonce-N'` with the visit's nonce; `csrf_meta_tags` writes `csp-nonce` with the same nonce; an early reply strips the nonce source from `style-src` as it does from `script-src`. The lead's browser check in Task 14 confirms the console is clean.
- **Step 2 (favicon):** `vein new` writes `public/favicon.svg` (text, a small original mark; a generated file's contents are text, so no `.ico`), and the layout and the four error pages link it with `<link rel="icon" href="/favicon.svg">`. Tests for each. A browser that ignores SVG icons still asks for `/favicon.ico`: Task 14's browser pass records which do.
- **Step 3 (PNG, W4-41):** before decoding, a PNG source whose file is over 16,777,216 bytes fails `TooLarge`; tests on a 17 MiB PNG made in the test and on one just under. The upstream entry stays open.
- **Step 4 (the request record):** `route` carries the matched route's pattern when the router gives it, else the field is dropped; decided by what `blood show http.RequestMeta` offers on 0.0.25 and recorded.
- **Step 5 (settings lists, OQ-2):** the four list tests in `examples/blog/main_tests.blood` and the generator's are rewritten first to "a list set in the environment's section replaces the default section's list", "an empty list in an environment's section clears it", "a list set only in the default section is kept", "a list from a variable replaces both"; then `flatten_into` and `list_setting`; then the generated `app.toml` comment.
- **Step 6:** `provide` and `try` leave the reserved words (tests: a field named `try` generates code that checks); import-map anchors `# vein:pins` and `// vein:imports` so `generate channel` wires the module itself (an older app gets `skip` lines); a 411 for a chunked `PUT` with no `Content-Length` on the upload route; `vein dev` prints "stopping: waiting for the server" and waits for the child on Ctrl-C; an expired cable identity token closes with `{"op":"close","reason":"expired","reconnect":false}` so the script can ask for a reload (the script and its `SHA256SUMS`, the embedded copy and the example's copy move together; `vein_check`'s budgets hold); the generated Dockerfile gains one comment line about a second `blood` command (ruling 39-linux-second-command).
- **Step 7 (the process root and uploads, in the generated `Site`):** the root's own answers (cable refusals, upload refusals, relay answers) write a `vein.web.request` record with tokens masked; `UPLOAD_SLOT_NS` is derived from the server's `idle_ms`; upload targets are counted per signed-in user when there is one, else per client; the generated Dockerfile verifies Blood's installer script against a SHA-256 the generator holds for the pinned toolchain (a constant beside `VEIN_TOOLCHAIN`, added to the pin-move list of `docs/upgrading-blood.md`).
- **Step 8 (what Task 8 builds, wired into apps, W4-41):** new full apps get a nightly `StorageSweep` job (24-hour grace) and, for API apps, a nightly trim of expired session rows; `config/app.toml` gains a commented retention block (`cable.retention_hours`, `jobs.failed_retention_days`, `jobs.runs_retention_days`, `mailbox.retention_days`) read into each package's `Config`.
- **Step 9 (W3-24's leftovers, each as its record defines it; STATE 7):** a JSON body whose field fails validation answers 422 in the shape a form's errors have; the `Params` derive accepts a `vein.record.Time` field; an API app's `before_routing` needs no assets manifest; a body over the limit that arrives unbuffered answers 413.
- **Step 10:** the two tests of Task 21's security review (a large disk `PUT` without a CSRF token; encoded variants at 8 MiB). **And (PF-3) the parked minor "a behavioural test for `vein_cable.js`'s token-change reopen"**, which is yours because you hold the script: no JavaScript runner is allowed, so fix it as a transcript or text-level test the checker can run, or close it with a reason in your note. Gates 1 to 7. Commit.

## Rulings that bind this task (quoted)

- **W4-36**: Turbo's style and the policy: the default `content_security_policy` gains `style-src 'self' 'nonce-{nonce}'`, and `vein.view.csrf_meta_tags` also writes `<meta name="csp-nonce" content="…">`, which the vendored Turbo already reads. The vendored file does not change. Security-reviewed; the review also rules on Turbo keeping the first page's head across visits.
- **W4-37**: Decided small items (settings lists by the owner's answer to OQ-2: follow Blood). `provide` and `try` leave `vein.gen`'s reserved words (they compile on 0.0.25). The design's `db console` rows say "not available; use the database's own client". The duplicated token readers in the tools stay (the tools are standalone on purpose) and `vein.Error.Settings { issues }` keeps its shape (a rename changes a public variant for style alone): both items are closed. `ValidateAttrs` gets no `with:` option: design 9.6 is corrected to what exists (a rule of your own is written in the model's `validate` function). `vein.mail.Message.html` stays `Option<str>` (a message is stored as JSON on the queue) and `vein check` flags a `Message` literal or assignment that sets `html` outside `vein.*`, pointing at `with_html` (W2D-6). (Yours: the settings lists and the reserved words. The `vein check` flag and design 9.6 are Task 9's.)
- **W4-38**: Not done in this wave, and said so in the known limits. Waiting on Blood (each re-tried on 0.0.25 and re-recorded): `trusted_proxies` as CIDR (no peer address), body spooling (`BodyPlan.Spool` not built), the drain's limits, a PNG file over 16 MiB (W4-41's check gives the honest answer meanwhile). By decision: revoking a signed stream name or a cable token before key rotation (W3-5's cost stands; it needs a design of its own), read replicas (never tried; the parity row stays Later), raising `TOPICS_PER_TICK`. Never run and still so after this wave unless the owner has the means: `kamal setup` on a host, AWS S3 itself, a successful STARTTLS upgrade and implicit TLS for SMTP. (Do not build these.)
- **W4-41**: Seams the hardening adds, declared as pending stubs in Task 1 so that Tasks 7 and 8 can run side by side: `pub fn vein.storage.sweep_unattached(older_than: std.time.Duration, limit: u64 = 500) -> u64 needs { Blobs, sql.Db, std.sys.Clock } fails { Error }` (contracts 19) and `vein.cable.Config.retention: std.time.Duration = 24 hours` in place of the private constant (contracts 20). A PNG source whose file is over 16,777,216 bytes fails `TooLarge` before it is decoded.
- **OQ-2** (owner): settings lists follow Blood. A list set in a later layer replaces the earlier one.
- **PF-2**: in `pkg/vein/storage`, Task 7 touches only `media/variant.blood` and its tests; Task 8 touches everything else there and not that file.
- **PF-3**: the parked minor "a behavioural test for `vein_cable.js`'s token-change reopen" moves to Task 7, which holds the script; Task 8 does not touch `pkg/vein/cable/js/`, `identity.blood` or `upgrade.blood`.

**Step 8 and ruling T1-cable-config.** `vein.storage.sweep_unattached` is declared (a pending stub until Task 8 merges: your generated code calls it by its signature, and the generated-app tests that run it wait for Task 8 or stub the storage). `vein.cable.Config { retention }` is declared, but how it reaches `PubSub.Db`, `PubSub.Memory` and `vein.cable.pg.PubSub` was open when Task 1 ended: read the lead's ruling in the ledger before you write the generated `provide`, and stop if there is none. `mailbox.retention_days` is read by the mailbox generator's code (Task 5): you add its commented line to the block, not a second reader. `jobs.failed_retention_days` and `jobs.runs_retention_days` are read into `vein.job`'s existing configuration: name the fields you set in your note, and stop if none fits (a new field is a seam).

## Named risks you pin

- The policy change is a security header: `style-src` must not gain `'unsafe-inline'`, the nonce in the meta tag is the visit's own, and an early reply (no visit, no nonce) sends no nonce source at all. The second reviewer also rules on Turbo keeping the first page's head across visits (W4-36).
- Masking: the root's new request records never hold a disk-upload token, a cable token or stream signature, or the relay's `Authorization` (contracts 24, the masks of `vein.web.logged_path`).
- The installer checksum is compared before the script runs; a mismatch fails the build with a line a user can act on.
- Settings lists: this changes what an existing app reads (Review Focus 3): an app that set a list in two sections now gets the later one whole. Name it under "What users see".
- No trap from request data in any of it (a chunked `PUT`, a JSON body, a `Content-Length` that is not a number).

## STATUS items routed to this task (row WP-43 and STATE 7; numbered as the report's table numbers them)

1. **H5/H8, from Task 16 (WP-39):** "pin the Blood installer the generated Dockerfile downloads by checksum (it is fetched at the toolchain's tag, not verified)." Where: `pkg/vein/gen/generators/deploy/dockerfile.blood:112` (the `curl … install.sh` line), `pkg/vein/gen/new_app.blood:12` (`VEIN_TOOLCHAIN`). Step 7.
2. **H9, from Task 13:** "optionally a distinct close for an expired cable identity token (today a page past 12 hours is refused 403 until it reloads)." Where: `pkg/vein/cable/identity.blood:9` and `:47`, `pkg/vein/cable/upgrade.blood:22`, `pkg/vein/cable/js/vein_cable.js`. Step 6.
3. **H10, from Task 13:** "importmap anchors (`# vein:pins` in `config/importmap.toml`, `// vein:imports` in `assets/application.js`) so `generate channel` wires the import map itself." Where: `pkg/vein/gen/generators/channel.blood:32` and `:97` (the notes it prints today), `generators/app/config_files.blood`, `assets_files.blood`. Step 6. Give the two contracts 23 rows under "Contract text for the lead".
4. **H11, from Task 21's security review:** "tests for a CSRF-less large disk `PUT` and encoded variants at 8 MiB." Where: the generated `Site` (`pkg/vein/gen/generators/app/site.blood`, `body_limit` and `Site.Root.check_head` at `:346`), `pkg/vein/storage/media/variant.blood`. Step 10.
5. **H14:** "a 411 for a chunked `PUT` with no `Content-Length`." Where: `pkg/vein/gen/generators/app/site.blood:346` (`check_head`, the disk-upload route). Step 6.
6. **H15:** "a per-user (not per-client) upload-target quota." Where: `pkg/vein/gen/generators/app/site.blood:61` to `:66` (`vein.web.rate_limit(UPLOAD_TARGETS_KEY, UPLOAD_TARGETS_PER_HOUR, …)`), `:294`. Step 7.
7. **H20:** "`UPLOAD_SLOT_NS` tied to `http.Config.idle_ms`." Where: `pkg/vein/gen/generators/app/site.blood` (the slot constants beside `MOST_UPLOADS_AT_ONCE`, `:300`). Step 7.
8. **H22:** "the access log for replies the process root answers." Where: `pkg/vein/gen/generators/app/site.blood:331` to `:346` (`Site.Root`); contracts 24's last sentence of "Request-log masks" ("writes no record at all"). Step 7.
9. **H23, from WP-STOP:** "`vein dev`: wait for (or say) the server's drain on Ctrl-C." Where: `apps/vein/dev_cmd.blood:63` to `:76`. Step 6.
10. **H24, from the site work:** "every `vein.web.request` record logs `route=\"\"` (hard-coded in `pkg/vein/web/pipeline/record.blood`): log the matched route or drop the field." Where: `pkg/vein/web/pipeline/record.blood:27`. Step 4.
11. **H28, from the browser pass (1):** "a PNG file over about 16 MiB cannot be decoded by Blood's `image` package … answer something a user can act on (a `TooLarge` check on a PNG source's size before decoding, or what upstream gives)." Where: `pkg/vein/storage/media/variant.blood:16` (`MAX_VARIANT_SOURCE`), `:80`. Step 3 (W4-41). The files page, the known limits and `manual-checks` section 2 step 6 are Task 13's, from your "What users see".
12. **H29, from the browser pass (2):** "Turbo's inline progress-bar `<style>` is refused by the default Content-Security-Policy … it changes a security header, so it gets a security review." Where: `pkg/vein/web/config.blood:32`, `pkg/vein/web/pipeline/early.blood:13` and `:56` (`without_nonce`), `pkg/vein/view/tags.blood:108` (`csrf_meta_tags`). Step 1 (W4-36).
13. **H30, from the Linux runs (3):** "a second `blood` workspace command in a later image layer fails on Blood 0.0.25 … decide whether the generated Dockerfile carries a comment line about it." Where: `pkg/vein/gen/generators/deploy/dockerfile.blood`. Step 6: decided, one comment line. "Measure it on the next Blood" is not this wave's (the pin stays 0.0.25); the upstream entry stays.
14. **H31, from the browser pass (4):** "a new app has no `public/favicon.ico` … ship one (a `data:` icon would be refused by the policy)." Where: `pkg/vein/gen/generators/app/public_files.blood:10` (the error pages), the generated layout. Step 2.
15. **H32, from the wave 3b final review (a):** "settings lists (ruling B13) … decide whether Vein follows upstream or keeps its own rule." Decided: OQ-2, follow Blood. Where: `pkg/vein/settings.blood:215` (`flatten_into`), `pkg/vein/gen/generators/app/main_file.blood:302` and `examples/blog/main.blood:81` (`list_setting`), `pkg/vein/gen/generators/app/config_files.blood:43` ("Lists merge item by item…"), `examples/blog/config/app.toml:4`. Step 5. (`examples/blog` is the lead's: this brief hands you those two example files and `examples/blog/main_tests.blood` for this step, and `examples/blog/assets/vein/cable.js` for Step 6.)
16. **H35, from the reserved-word re-check (ruling fr-reserved):** "Decide whether to drop them (a generator behaviour change, with tests) and correct the comment in `pkg/vein/gen/reserved.blood` either way." Decided: W4-37, they leave. Where: `pkg/vein/gen/reserved.blood:8` to `:10` (the comment, also imprecise about `is`), `:33` (`"provide"`), `:42` (`"try"`). Step 6.
17. **PF-3, the wave 3 fix wave's parked minor:** "`vein_cable.js`'s token-change reopen has no behavioural test." Where: `pkg/vein/cable/js/vein_cable.js:5` to `:8`. Step 10.
18. **STATE 7, W3-24's leftovers:** JSON-field 422 (`pkg/vein/web/params/params.blood:126` to `:138`); `Params` for `vein.record.Time` (`pkg/vein/web/params/derive.blood`); an assets-free `before_routing` for API apps (`pkg/vein/web/pipeline/pipeline.blood:46`, which needs `vein.assets.Manifest`); the 413 for unbuffered bodies (`pkg/vein/web/visit/state.blood:59`, `pipeline.blood:251`). Step 9. Each "as its record defines it": the records are STATE 7 and the ledger's W3-24 and W2-40 lines.
19. **H3 (the app's half), from Task 19:** the clean-up of unattached blobs runs in apps: the nightly `StorageSweep` job. Where: `pkg/vein/gen/generators/app/config_files.blood:109` (`RECURRING_TEXT`), `app/jobs.blood`'s generated text. Step 8. The package's half is Task 8's.

Routed elsewhere, for your information: `trusted_proxies` as CIDR, body spooling, revoking stream names and tokens, raising `TOPICS_PER_TICK` and `kamal setup` are W4-38 (not built); the clean-up itself, `PubSub.Memory`'s topics, Redis `:seq`, the refresh per `poll` and the `pop_push` note are Task 8's; the keyed-crypto rule, the baseline and `MasterKey` are Task 9's; the fuzz tests and `preload` are Task 10's; the example-against-generator check is Task 4's; the landing page's demos are Task 13's.

## Review

A second, security-focused reviewer reads Step 1 (the policy header) and Step 7 (the root's record, the checksum).

## Gates and report

Global Constraints as in COMMON.md "Wave 4 conventions". Gates 1 to 7 on every touched folder; `blood run vein_check.main` (the script budgets: 8 KiB for `vein_cable.js`). Report as `impl-common.md` says, with "What users see" for every step (the header, the favicon, the PNG answer, the `route` field, the lists rule, the reserved words, the anchors and `skip` lines, 411, `vein dev`'s line, the close frame, the Dockerfile's comment and checksum, the request records, the quota, the nightly jobs, the retention block, the Step 9 answers) and "Contract text for the lead" (contracts 12, 19, 20, 23, 24).

## Addendum (lead, 2026-12-28; overrides the text above where they differ)

- Ruling L-cable-config: Step 8 of this task (what Task 8 builds, wired into apps: the nightly `StorageSweep`, the API-session trim, the commented retention block, the cable layer given its configuration) is NOT this task's. It is Task 7b (`WP-43a-wire`), dispatched after Tasks 7 and 8 have merged. Do not write it here.
- Ruling L-lint-json: the parked item "the generated `blood-lint.json` allows `unused_needs` and `unused_fails` app-wide" is this task's (it came from Task 8): narrow the allowances to the generated files that need them, or close the item with a reason in your note.
- Ruling L-example-files: you hold `examples/blog/main.blood`, `main_tests.blood`, `config/app.toml` and `assets/vein/cable.js` for Steps 5 and 6; nothing else under `examples/`.

## Addendum 2 (lead, 2026-12-28; overrides the text above where they differ)

- Ruling L-sample-owner: a task whose change breaks a `repo:` or `generated:` sample on the site re-copies that sample's text on the page in its own branch (the sample text only, nothing else on the page) — why: the sample test is a gate on every branch — cost if wrong: site edits outside the lead's hands, limited to quoted code. `blood test tools/vein-check` is a gate on your branch.

## Addendum 3 (lead, 2026-12-28; overrides the text above where they differ)

This addendum IS the brief for **Task 7b (`WP-43a-wire`)**: the plan's Task 7 Step 8, taken out of Task 7 by ruling L-cable-config. It is dispatched after Task 7 (WP-43a) has merged; Task 8 (WP-43b) merged at f18ff63. **Task 7's own merge will add to this addendum** (what it changed in the generators that 7b builds on); read the last addendum of this file before you start. You hold `pkg/vein/gen/` alone (after Task 7, before Task 6b); `apps/vein/` only if a step below needs it. Contracts 19, 20 and 28 (as written in records pass 2, part one) are the seams; the ledger's "Task 8 (WP-43b, …)" and "Task 5 (WP-40g, …)" entries hold the rulings quoted here.

**The seams, exactly as they are on the trunk (check them with `blood show` before you write a call):**

```blood
// pkg/vein/storage/sweep.blood
pub fn find(id: i64) -> Option<Blob> needs { sql.Db } fails { Error }
pub fn purge_if_unattached(blob: Blob) -> bool needs { Blobs, sql.Db } fails { Error }
@derive(Copy, Eq, Show)
pub struct Swept { pub removed: u64, pub kept: u64, pub failed: u64, pub last: i64, pub examined: u64 }
pub fn sweep_unattached(older_than: std.time.Duration, limit: u64 = 500, after: i64 = 0) -> Swept
    needs { Blobs, sql.Db, std.sys.Clock } fails { Error }
pub fn sweep_disk_tmp(root: str, older_than: std.time.Duration) -> Swept needs { std.sys.Fs, std.sys.Clock }
// pkg/vein/mailbox/sweep.blood
pub fn sweep(config: Config = Config {}) -> u64 needs { vein.storage.Blobs, sql.Db, std.sys.Clock } fails { Error }
pub fn expire_pending(config: Config = Config {}) -> u64 needs { sql.Db, std.sys.Clock } fails { Error }
// pkg/vein/cable
pub layer PubSub.DbWith(config: Config): PubSub needs { sql.Db, std.sys.Clock, std.Log }
pub layer PubSub.MemoryWith(config: Config): PubSub needs { std.sys.Clock }
// vein.cable.Config { pub retention: std.time.Duration = std.time.seconds(86_400) }
// vein.cable.pg.Config { pub channel: str = "vein_cable", pub retention: std.time.Duration = std.time.seconds(86_400) }
// vein.cable.redis.Config { …, pub retention: std.time.Duration = std.time.seconds(86_400) }
```

The floors are held by the packages as private constants (ruling L-grace-floor): `vein.storage`'s `MIN_GRACE_NS = 7_200_000_000_000` (two hours: `sweep_unattached` reads a grace below it, negative included, as two hours) and `vein.mailbox`'s `MIN_RETENTION_NS = 86_400_000_000_000` (one day: `sweep` and `expire_pending` read a retention below it as one day). `Swept`'s fields: `removed` (what went); `kept` (for `sweep_unattached`: attached meanwhile, already gone, or held by a reference — an app's own foreign key, plain or RESTRICT; for `sweep_disk_tmp`: a temporary file younger than the grace period); `failed` (any other failure; for `sweep_disk_tmp` a folder or file it could not list, stat or remove); `last` (the highest blob id examined, or `after` when none; 0 for `sweep_disk_tmp`); `examined` (candidates taken; temporary files looked at).

**What 7b wires into generated apps:**

1. **The nightly clean-up job** (new full apps; an app with a mailbox runs the storage sweep too). The order on one night is: `vein.mailbox.expire_pending`, `vein.mailbox.sweep`, `vein.storage.sweep_unattached`, then `vein.storage.sweep_disk_tmp` (only when the app stores on disk, `Blobs.Disk("storage")`; its root is the app's `storage`). The mailbox's two calls belong to the mailbox's generated `sweep_mail` (`app/mailboxes.blood`, written by `vein generate mailbox`; `expire_pending` goes before its `sweep`), and the storage calls to the new `StorageSweep` job; keep that order across the two jobs (for example, the `StorageSweep` task scheduled after `mailbox_sweep`'s 03:30 UTC) and say in your note how it is kept. The rules (from Task 8's integrity review, "FOR TASK 7b", and rulings L-sweep-continue, L-sweep-lock, L-sweep-cursor):
   - grace 24 hours (`std.time.seconds(86_400)`); a configured grace under two hours is refused at start (not silently raised: the package's floor is a last guard, not the app's setting);
   - never inside a transaction, the job runner's own included (no `sql.tx_write`/`sql.InTx` around any of these calls; `purge_if_unattached` removes bytes inside its own transaction);
   - each call caught separately: one failing does not skip the next;
   - no immediate retry (on SQLite a removal holds the write lock up to 90 s with a failing remote store);
   - `sweep_unattached` is walked with the cursor: call again with `after = last` while `examined == limit`, with a cap on rounds (name the cap in your note); a stop on three failures in a row leaves `examined` below `limit` and ends the walk;
   - log each count (`Swept`'s fields; the mailbox's counts) and each failure's kind, never a key, a file name or a message id (contracts 24);
   - the worker's store as L-worker-store has it: the job's service opens the app's database itself and provides `vein.storage.Blobs.Disk("storage")`, with a comment for apps on another store (the arm for the mailbox is `Mailboxes.Live`; follow its shape);
   - L-job-arm: no new anchor and no `jobs work --once`; the job arm line in `app/jobs.blood` may be held by gate 8 (Task 6b) rather than by a generated test calling `run_job`, which stops compiling when later generators extend `AppServices`. As Task 5 did, a SQLite app's generated test may run the job's text through its own live layer on a file database; a PostgreSQL app's says in one comment line that it is proved by running the app;
   - L-recurring-anchor: `# vein:recurring` stays the last line of `config/recurring.toml`; a new app's text gains the task above it.
2. **The API-session trim** (new `--api` apps): a nightly trim of expired session rows, by the same rules (outside a transaction, logged count, no immediate retry).
3. **The commented retention block** in `config/app.toml`: `cable.retention_hours`, `jobs.failed_retention_days`, `jobs.runs_retention_days`, `mailbox.retention_days`, each read into its package's `Config` (`vein.cable.Config`, `vein.cable.pg.Config`, `vein.job.ScheduleConfig`, `vein.mailbox.Config`); a value that is not a whole number follows L-setting-typo (one `Warn` at start naming the key, never the value; the default is used); remember the floors above.
4. **The cable layer given its configuration**: `PubSub.DbWith(config)` with the app's `vein.cable.Config` in place of `PubSub.Db` (and `vein.cable.pg.PubSub` given `vein.cable.pg.Config { retention }` in a PostgreSQL full app). `PubSub.Db` and `PubSub.Memory` stay in the packages unchanged (L-cable-config); `examples/blog` is the lead's.

Tests first, as `impl-common.md` says; every guard mutated. The plan's Step 8 text (above, "The task") still holds where this addendum does not change it.
