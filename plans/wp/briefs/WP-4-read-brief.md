# WP-4-read brief: Task 13: the example app, gate 8, and what users read (lead-owned)

Task 13 of wave 4 (`docs/superpowers/plans/2026-12-27-vein-wave-4.md`, "### Task 13"; its text is
below). Lead-owned: the lead does it, or dispatches parts of it with this brief. On the trunk
`wave-4` (`../vein.worktrees/wave-4`) or a branch `w4/wp-4-read` in `../vein.worktrees/wp-4-read`
cut from it (prefix `w4`), merged `--no-ff`. After every other build task has merged (Task 11 last);
before Task 14. Written by records pass 3 part two (2026-12-28) at trunk ad8a841, from every
hand-off the ledger routes to Task 13 or to "the docs and the site".

## Read first, in order

1. `AGENTS.md` (the site and the README do two jobs; what is planned is in the future tense with its
   status word; a branch that changes what a user sees updates both; the JavaScript invariant if the
   example's `assets/vein/` copies move) and `plans/wp/briefs/COMMON.md` ("Wave 4 conventions").
2. This brief.
3. `docs/website.md`, all of it: "Recording progress when a wave lands" (steps 1 to the end: every
   one runs at this wave's landing), "Adding a docs page" (for the two new pages), "Status words and
   copy rules", "Code samples" (W4-26, W4-27), "Checks before you push".
4. Your rows in `plans/STATUS.md`: WP-4-read, and the design rows WP-42 and WP-43 (the landing demos).
5. `plans/wp/ledger.md`, "Wave 4 (lead)", the entries this brief draws on (each hand-off below names
   its entry): "Task 4", "Task 12", "Task 2", "For the docs and the site (Tasks 11 and 13), from
   Tasks 6a, 5, 8 and 7", "Deferred minors of Tasks 6a, 5, 8 and 7", "Deferred minors of Tasks 7b,
   6b, 10 and fix part 1", "For the docs and the site (Tasks 11 and 13), from Tasks 7b, 6b, 10 and
   fix part 1", "Task 9 fix wave, part 2", "Deferred minors of fix part 2", "For the docs and the site
   (Task 13), from fix part 2", "Owner and models (2026-12-28, after the pause)". Where this brief
   summarises, the ledger's text is the one to copy.
6. `docs/design/2026-12-24-vein-contracts.md` and `-design.md` as they stand at the trunk: they carry
   every task's as-built text (records passes 1 to 3). A page says what the code does; where a hand-off
   and the code differ, the code wins and the difference goes in the ledger.
7. `plans/wp/release-notes-0.5.0.md` (the shape and the known limits to lift or keep) and
   `plans/wp/release-notes-0.4.0.md`.
8. The notes the upgrade text comes from: `plans/wp/WP-43a.md`, `WP-43a-wire.md`, `WP-3A.md`
   ("Upgrade note", "Task 6b"), `WP-43c.md`, `WP-43c-2.md`, `WP-40g.md`, `WP-42b.md`.

## The task (the plan's text)

**Files:** `examples/blog/**`, `tools/vein-accept/**`, `plans/wp/release-notes-0.6.0.md`,
`README.md`, `site/**`, `docs/website.md`, `plans/wp/WP-SITE.md`; and, for the tolerances only,
`tools/vein-check/docs_tests.blood`.

- **Step 1 (the example, by hand):** a post's body becomes rich text (with a cover embedded in it); a
  "comment by email" mailbox (`comments+*@…` adds a comment to the post in the address); the storage
  and mailbox sweeps in `config/recurring.toml`; its tests grow with it.
- **Step 2 (gate 8):** the tool gains `vein generate mailbox`, a `rich_text` field, a relay request
  answered 204, the routed message's effect, a rich-text body written and rendered; the step count is
  recorded.
- **Step 3 (Review Focus 3):** with the released v0.5.0 tool make two apps (SQLite, PostgreSQL), each
  with a scaffold, a job, a mailer, authentication and a channel; upgrade each to this trunk, writing
  down each step as it is done, until `vein check` is clean and `vein test` passes. That list is the
  upgrade section; a step not run is not written.
- **Step 4:** `plans/wp/release-notes-0.6.0.md`: what is new, what changed for an existing app
  (settings lists, the policy header, the favicon, the reserved words, the import-map anchors), the
  upgrade steps, the known limits as they now stand (each of 0.5.0's either lifted, with its
  evidence, or kept).
- **Step 5 (the site and README, by `docs/website.md`, all steps):** new pages "Inbound mail" and
  "Rich text"; every "Planned (wave 4)" line becomes what was built, with what was not (the editor,
  provider webhooks) kept as Later; the "written guide" promises reworded to what ships (W4-2);
  deployment and installation from Tasks 6b and 12 (downloads first, "Build from source" second);
  PostgreSQL stated as the owner put it: PostgreSQL 19 recommended, 15 and newer supported, both run
  for this release; security from Task 9; the status page's "Not yet exercised" from the real runs;
  the parity matrix audited row by row against design 12 and the code (the known mismatches:
  Console, replicas, structured event reporting), `progress.js` and its static copies in step;
  landing demos 03, 04 and 07 rewritten on real example code; First Pulse re-run end to end on 0.6.0
  with rich text for the body. Every new sample under W4-26.
- **Step 6:** `blood test tools/vein-check`, the site checks of `docs/website.md`, `blood run
  vein_check.main`. Commit.

## Rulings that bind this task (quoted from the plan's header)

- **W4-2**: The guide is the site (owner). Design 6.4 loses `docs/guide/`; the WP-42 row reads "the
  site's documentation held to the code by a sample test; package READMEs; `skills/vein/SKILL.md`";
  `plans/wp_map.yml` gains owners: `site/`, `README.md`, `docs/website.md` (lead), `skills/vein`
  (WP-42), `tools/vein-pg` (WP-3A), `tools/vein-release` (WP-44).
- **W4-26**: "A drift test compiles every code sample" means: every Blood sample is a verbatim slice
  of code the gates compile. Each `<pre>` whose `<code>` has `data-lang="blood"` or
  `"vein-template"` on the site, and each fenced `blood` block in `README.md`, a package README and
  the skill, names its source. On the site it is `data-sample="<kind>:<where>"` on the `<pre>`; in
  Markdown it is a comment line `<!-- sample: <kind>:<where> -->` directly above the fence. Kinds:
  `repo:<path>`, `generated:<script>:<path>`, `unchecked:<reason>` (the reason is required). The
  site's `unchecked` count has a ceiling (`SITE_UNCHECKED_CEILING`, 35, Task 4); new pages should
  not raise it.
- **Review Focus 3**: an app made by v0.5.0, upgraded by the written steps, builds, lints 0 and
  passes its tests on 0.6.0, including the settings-lists change (OQ-2) and generators meeting an app
  without the new anchors. Pinned in this task on two real apps (SQLite, PostgreSQL).
- **Review Focus 5**: a line changed in `examples/blog` that a site page quotes, a Blood sample with
  no `data-sample`, a `generated:` sample after a generator changes, the README's tag after
  `VEIN_VERSION` moves: `blood test tools/vein-check` fails naming the page and the line (Task 4's
  checker). Every page edit here runs it.
- **OQ-1** (owner): the documentation recommends PostgreSQL 19 and states that Vein works from 15.
- **L-sample-owner**: a branch whose change breaks a `repo:` or `generated:` sample re-copies the
  sample's text. Regenerating `examples/blog` (Step 1) will break the `repo:examples/blog/...`
  samples it moves: re-copy each.

Numbered lead rulings for this task: none new. The ledger's rulings rule (every `L-…` named below is
there, with why and cost). A choice this task must make that no ruling covers is recorded in
`plans/wp/WP-SITE.md` (or a note `plans/wp/WP-4-read.md`) as `Ruling: what — why — cost if wrong`
and copied to the ledger.

## Hand-offs routed to this task, by deliverable

### A. The example (`examples/blog`, Step 1)

1. **Regenerate the generator lines it lacks, then drop the tolerances** (Task 7, 7b, 6b, fix part 2;
   Task 11). `tools/vein-check/docs_tests.blood`'s example list (`Changed { path, missing, why }`,
   around line 635) holds, at ad8a841: `.gitignore` 1 (`.env*`, B-5), `Dockerfile` 6 (the
   second-`blood` comment, the installer's checksum check), `app/app_tests.blood` 139 (L-csp-hash's
   checks, the 411, `RootLog`, per-user targets and slot time, the CSRF-less large upload, the user's
   counter key, the 2 MiB → 413 test, the session-cookie check's four tests), `app/jobs.blood` 3 and
   `app/jobs_tests.blood` 20 (`StorageSweep`, the retention tests), `app/mailers/previews.blood` 3 (the
   HTML part's sandbox, L-check-boundary), `app/site.blood` 75 (`check_head`'s 411, `finish_early` and
   `root_outcome`, `upload_slot_ns`, `upload_target_counted`, `body_limit`'s doc), `app/storage_sweep.blood`
   124 and `_tests.blood` 302, the layout and the four error pages (the favicon link), `public/favicon.svg`,
   `assets/application.js` (`// vein:imports`), `config/importmap.toml` (`# vein:pins`),
   `config/recurring.toml` 6 (`# vein:recurring`, `storage_sweep`), `config/app.toml` 16 (the
   retention block, production's `__Host-` cookie), `main.blood` 96 (`// vein:roots`, the retention
   settings and checks, `StorageSweeps`, `PubSub.DbWith`, `work_beside`, `web.session_cookie`,
   `cookie_name_issues`, `is_token_byte`). Each entry's `why` names what is missing. After Task 11
   merges: `AGENTS.md` 0 → 1 (the skill's address line in `AGENTS_TEXT`, and L-prepare-sentence's
   corrected `serve --prepare` sentence): regenerate `examples/blog/AGENTS.md` and set it back.
   Then remove every "not copied yet" tolerance; the ones that stay are the example's own by-hand
   differences, each with its reason. Task 5's raised counts (`main.blood` 7 → 13,
   `config/recurring.toml` 0 → 1) go back once the two anchors are in.
2. **What the regenerated example must carry, at least**: A-9's `reset_page` headers on the 422
   (fix part 2), the mail preview's `Content-Security-Policy: sandbox`, `.env*` in `.gitignore`, the
   `[production]` `web.session_cookie = "__Host-blog_session"` with its comment, the retention block,
   the nightly `storage_sweep`, the favicon, the import-map anchors, `// vein:roots`, `# vein:recurring`.
3. **The plan's Step 1**: rich text for a post's body (with a cover embedded), the "comment by
   email" mailbox, the sweeps in `config/recurring.toml`. Task 5's "What users see" (ledger, "For
   the docs … from Tasks 6a, 5, 8 and 7") is what `vein generate mailbox` and the `rich_text` field
   write; the example is changed by hand to match.
4. **Known example faults to fix or state** (Task 7b): the example's in-transaction publish
   (`examples/blog/app/models/post.blood:82`) provides `PubSub.Db`, so that path keeps 24 h whatever
   `cable.retention_hours` says.
5. Task 4's two generator comments that differ from the example's (`app/test_layers.blood`,
   `config/deploy.yml`): judge which is right.

### B. Gate 8 (`tools/vein-accept`, Step 2)

- Most of the plan's list already exists (Task 6b, ruling L-gate8-early): after the 26 steps, the
  full SQLite app runs `vein generate mailbox Support support@*` and `vein generate scaffold Article
  title:str body:rich_text`, `vein ci`, a served `POST /vein/mailbox/relay` with the relay's
  password answered 204 and `POST /articles` with the form (3xx), and `jobs work` until the log
  shows `blog.mailbox: settled op=settle state=delivered` (the routed message's effect, L-job-arm);
  79 steps in all (33 without a server, 46 PostgreSQL steps `blocked` without `--postgres-url`).
  So Step 2 is a CHECK that these cover the plan's list. One item to confirm: "a rich-text body
  written and rendered" — the served run posts the form (written); whether a `GET` of the article
  renders it is held only by the scaffold's generated tests under `vein ci`. If that is judged
  short, add a `GET /articles/<id>` asserting the stored body appears, and record the new count.
- Fix part 2 added the reset step's wait for `reset mail sent` and the `--keep` sentence about the
  `.env` password. Deferred (Task 6b): gate 8's reset step passed when no user had the address (fixed
  in part 2 by the log line); `vein-accept --keep` (fixed).
- If the example (A) changes gate 8's expectations, update the tool's tests with it.

### C. The upgrade steps (Step 3, Review Focus 3)

Run them on two apps made by the released v0.5.0 tool (one SQLite, one PostgreSQL; the PostgreSQL
app against a `vein-w4-…` container, W4-6). Write only steps that were run. The inputs, each
already worded in the ledger:

- Task 7's upgrade notes (1)–(17), in full in "For the docs … from Tasks 6a, 5, 8 and 7": the policy
  (L-csp-hash; an app with its own `content_security_policy` adds
  `vein.web.TURBO_PROGRESS_BAR_STYLE_SOURCE`), `csrf_meta_tags` unchanged, settings lists replace
  whole (OQ-2), an empty `web.hosts` accepts every host and `serve` warns, the request log (`route`
  gone; root and relay replies through `finish_early`; `std.sys.Random` in `MailRelay`'s needs),
  per-user upload targets, the Dockerfile's installer check, the favicon, the PNG `TooLarge`, `try`
  and `provide`, the import-map anchors, the 411, the upload slots, the JSON 422, API apps'
  `before_routing_without_assets`, the unbuffered 413, what did not change.
- Task 7b's (in "… from Tasks 7b, 6b, 10 and fix part 1"): copying `app/storage_sweep.blood` and its
  wiring, the settings fields and `retention_issues`, `PubSub.DbWith`, the `storage_sweep` task; API
  apps' `# vein:recurring` and `session_trim.blood`; the `sessions.created_at` index (exists only in
  API apps generated from 0.6.0); the mailbox's new `sweep_mail`; `work_beside` (`blood build`'s
  `UseUninit`).
- Task 6b's six L-db-url hand steps for a PostgreSQL app (full text `plans/wp/WP-3A.md`, "Upgrade
  note"), and what an app that skips them sees (an unresolved `database_url` on `vein check`); the
  six steps were NOT tried on a real 0.5.0 app (Task 6b's concern): this step is where they are.
  `pg` is named without a manifest entry (6b-cable-pg-config): check the upgraded app's manifest.
- Fix part 1's: the topic split (`PubSub.publish(stream, …)` to socket followers →
  `vein.cable.publish_to_channel(stream, data)`; a Turbo page fed from a channel's `Broadcast` →
  `vein.turbo.broadcast`; an app with same-named channel and event streams clears
  `vein_cable_messages` at deploy or accepts ≤ 24 h).
- Fix part 2's: `.env*`; the `web.session_cookie` setting, its `web_config` line and the
  `[production]` line (signs every user out once; keep `web.force_tls` on), optionally
  `cookie_name_issues` and `is_token_byte`; `Passwords.update`'s 422 in the reset page's two headers;
  the preview's `html_part` sandbox header; the reset job's log line; the channel comment (optional).
- Generators meeting an app without the new anchors print `skip` lines (Task 5's two, Task 7's two
  import-map lines, Task 7b's `# vein:recurring`): run one generator of each kind on the upgraded
  app and quote what it prints.

### D. The release notes (`plans/wp/release-notes-0.6.0.md`, Step 4)

- What is new: inbound mail (`vein.mailbox`, `vein generate mailbox`), rich text (`vein.richtext`,
  the `rich_text` field), samples held to the code, package READMEs and the skill, PostgreSQL run on
  19.0 and 15.20 (`tools/vein-pg`, gate 8 with `--postgres-url`), clean-up and retention (Task 8's
  paragraph, verbatim, in "For the docs … from Tasks 6a, 5, 8 and 7"), the security audit and its
  fixes, benchmarks, prebuilt `vein` (macOS arm64, Linux arm64, Linux x86-64 proved under emulation
  only, Task 12).
- What changed for an existing app: section C's list, in brief, pointing at the upgrading page.
- Known limits as they now stand (each of 0.5.0's lifted with evidence or kept): L-db-hang-limit, in
  the drafted words of "For the docs and the site (Task 13), from fix part 2", WITH its last clause
  corrected to L-cable-warn-rate's ("logs its store's failures at most once per 5 to 60 seconds per
  stream") and the link https://github.com/anomalyco/blood/issues/10933; W4-38's list (CIDR proxies,
  body spooling, the drain's limits, a PNG over 16 MiB, revoking stream names and cable tokens, read
  replicas, `TOPICS_PER_TICK`, `kamal setup`, AWS S3, STARTTLS and implicit TLS); L-not-done-7 (H9,
  H23, `Params` for `Time`); Task 6a's limits (`load` of rows grouped by a non-key column, 42803; READ
  COMMITTED for every Vein write; `PubSub.Db` on PostgreSQL can skip a message; the listener's stall
  of the connect timeout; a publish inside a caller's transaction arrives about a second later; a
  second delivery under REPEATABLE READ is a 500 the relay retries); L-claim-promise's "not promised";
  L-walk-limit; L-sweep-lock; L-embed-owner's two; L-embed-cap; `Keys.Live`'s derived keys not wiped;
  a queued mail's attachments to about 250 KiB; the `PubSub.Db` cap inside a caller's PostgreSQL
  transaction (contracts 20); `sudo -E` with `credentials edit`; the `__Host-` cookie needs
  `web.force_tls`; `send_file` PDFs in Chromium under `sandbox`.
- Stale line to correct (Task 6a): `plans/wp/release-notes-0.4.0.md:98` ("recorded SQL, not run
  against a server") → "run on PostgreSQL 15 and 19 against the v0.3.0 `vein_jobs` shape with a row in
  it, and accepted".

### E. The site, page by page (Step 5)

Line numbers are those the hand-offs were written against; re-find each sentence. "Part 2's list"
means the corrected "Site pages" list in the ledger's "For the docs and the site (Task 13), from fix
part 2", copied as written there (with the lead's note on the live-updates item).

- **`site/docs/installation/index.html`**: downloads first, "Build from source" second (Task 12;
  x86-64 proved under emulation only; a `curl` download carries no quarantine attribute); the
  lines T1-recipe-lines left at `v0.5.0` (line 179's "the tag matching the `vein` you built" and the
  Vein 0.4 note); PostgreSQL 19 recommended, 15 supported. The install recipe must name `v0.6.0`
  (W4-28's test holds `tag:` and `vein about`).
- **`site/docs/security/index.html`**: part 2's list (the `__Host-` cookie; `send_file`; channel and
  page streams apart; the credentials base, line 195, fix round 2's text; the `vein check` sinks,
  line 202, fix round 2's text; the preview and the reset form; forwarded lines, line 215; the
  parameter limits, lines 220 and 225; `.env*`); Task 7's lines 210–211 and 272 (the default policy
  is L-csp-hash's, with `base-uri 'self'` and no `form-action`); fix part 1's items (the topic split,
  the budget and cap, `vein.dom`'s 100,000 nodes and attributes and 256 attributes a tag, the
  `form*` attributes never kept, `vein check`'s code rules and `// vein:trusted`, the zone echo, no
  mail subject in the log, the release tool's installer check, SQLite foreign keys unchanged);
  Task 2's relay advice (let only the relay reach the path; the relay sets `X-Original-To` first
  and removes incoming ones; L-routing-closed).
- **`site/docs/pipeline/index.html`**: Task 7's "the root's own replies write no request log line"
  (now false); part 2's lines 163 and 190.
- **`site/docs/the-app/index.html`**: Task 7's lines 261–264 (lists replace whole; an empty
  `web.hosts` accepts every host); Task 4's "comments shortened"; the retention settings (Task 7b);
  `.gitignore`, `.env`, the key (part 2: still true).
- **`site/docs/deployment/index.html`**: Task 7's line 227 (lists); line 282 "PostgreSQL is not yet
  exercised." is STALE (gate 8 ran 79 of 79 on 15.20 and 19.0; `vein_pg` 50 of 50 on both) —
  replace it; add the L-db-hang-limit item with the link to "Before you rely on it"; a PostgreSQL
  app's image (Task 6b: 110 MB arm64, `serve --prepare` on start); the PostgreSQL deployment's
  three `serve --prepare`/`db` messages; the cable's own pool (one connection, 5 s connect timeout).
- **`site/docs/upgrading/index.html`**: the new "From v0.5.0 to v0.6.0" section from section C;
  Task 7's line 361 (the policy); Task 7b's line 262 (`vein.cable.pg.Config {}` → with
  `retention`); part 2's line 314; "Known limits" with the L-db-hang-limit text and link.
- **`site/docs/live-updates/index.html`**: Task 7b's lines 203 and 216 (`PubSub.DbWith` with
  `cable.retention_hours`; `PubSub.Db` keeps a fixed 24 h); part 2's lines 203, 235 and the
  outage item near 237 (replaced by the L-db-hang-limit text and link) and the new "logged
  sparingly" item; Task 6a's cable limits.
- **`site/docs/channels/index.html`**: part 2's lines 153 and 261.
- **`site/docs/files/index.html`**: part 2's line 157; Task 8's clean-up paragraph (verbatim) and its
  retention table; a PNG source over 16 MiB is `TooLarge` (Task 7); an app's own foreign key to
  `vein_blobs` keeps a file, `CASCADE`/`SET NULL` lets the sweep delete or blank rows.
- **`site/docs/authentication/index.html`**: part 2's line 212; the reset job's log line.
- **`site/docs/jobs/index.html`**: the refused names (line 146 at Task 7b's writing) gain
  `StorageSweep`, `SessionTrim` and the type names (Task 7b's list); the `LeaseLost` prose of lines
  193–194 (Task 6a: "a stale claim fails `LeaseLost` and saves nothing" is false for a lapsed lease
  with no successor; Task 11 fixed `steps.blood` and re-copied the sample: check the prose);
  L-claim-promise's guarantee in its own words; the nightly `StorageSweep` and `SessionTrim`.
- **`site/docs/mail/index.html`**: `vein.mail.deliver` logs no subject; a queued mail's attachments
  fit to about 250 KiB (fix part 1).
- **`site/docs/routing/index.html`**: Task 4's "two of its four actions".
- **`site/docs/views/index.html`**: Task 4's samples at 124 and 151 (hand-written views that exist
  nowhere) and line 106's unchecked template.
- **`site/docs/first-pulse/index.html`**: the sample at 287 (Task 4); re-run end to end on 0.6.0 with
  rich text for the body (the plan).
- **`site/docs/cli/index.html`**: `vein generate mailbox` and its usage errors, the `rich_text`
  field kind, `vein check`'s code rules (fix part 1), `vein credentials edit`'s base (part 2),
  `vein about`'s stamped fourth line (Task 12).
- **New: "Inbound mail"** (Task 5's "What users see": the command, what it writes, the credential
  line, the `skip` lines, the settings and their bounds, the relay's answers in order, the logs, what
  a developer does next with L-relay-http's words; Task 2's relay advice; the REPEATABLE READ note;
  the retention of inbound mail from Task 8's paragraph).
- **New: "Rich text"** (Task 3 and L-embed-cap, L-embed-owner, L-ref-attr: the limits, embeds by
  signed reference, a render not cached longer than `embed_ttl`; Task 8's "an image uploaded into an
  editor … dropped" sentence; the `--api` app's `body` and `body_html` and no embeds, L-richtext-api;
  no editor, Later, W4-3).
- **`site/docs/status/index.html`, the parity matrix, `site/assets/data/progress.js` and its static
  copies, `site/index.html` (demos 03, 04 and 07 on real example code, from the WP-43 row),
  `site/changelog/index.html`**: by "Recording progress when a wave lands", every step.
- Task 4's deferred checker minors (only if the lead takes them here): the caption test catches an
  unlabelled block by its caption only; a caption split across a newline is missed; the split
  figures on jobs and live-updates repeat their caption (name each file).
- Task 2's routed docs item ("what to say about a relay") goes to the Inbound mail page and the
  `vein.mailbox` README (Task 11's).

### F. The README (`README.md`)

- The status paragraphs, "(`v0.5.0`)" beside `vein new` (line 48 at Task 1), line 14's "In v0.5.0 it
  has", line 75's "Early. v0.5.0 …" and line 160's "None of this is in v0.5.0. It is planned for wave
  4": rewritten for 0.6.0 (T1-recipe-lines left them for this task); Task 4's "two lines" above three
  lines; the install recipe names `v0.6.0` (it does since Task 1; W4-28's test holds it).

### G. `docs/website.md` and `plans/wp/WP-SITE.md`

- "Recording progress when a wave lands" is run in full at this wave's landing (the exit checks it,
  `AGENTS.md`); any step found missing or wrong while doing so is corrected in `docs/website.md`.
- `plans/wp/WP-SITE.md` records what this task did to the site and why.

### H. Records the lead owes beside this task

- Paste Task 7b's server lines (`swept … removed=1`, `trimmed … count=1`) into `plans/wp/WP-3A.md`
  (Task 6b's minor).

## Gates and report

Step 6: `blood test tools/vein-check` (the samples, the versions, the example against the generator,
the README headings), the site checks of `docs/website.md` ("Checks before you push"), `blood run
vein_check.main` (exit 0, pending 0); and, because the example changes, `blood test examples/blog`,
`blood check`, `blood lint pkg apps tools examples` (0), and gate 8 (`blood run vein_accept.main`,
without and with `--postgres-url-file` on a `vein-w4-…` PostgreSQL container). Record the counts in
the ledger entry for Task 13, with the upgrade runs (which tool built each app, each step, what
`vein check` and `vein test` printed), and every choice as a ruling.
