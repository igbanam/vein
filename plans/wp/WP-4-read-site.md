# WP-4-read-site: Task 13 part b (the site's feature pages and the README for v0.6.0)

Branch `w4/wp-4-read-site`, cut from `wave-4` at 92ce7ac. Brief `plans/wp/briefs/WP-4-read-brief.md`,
sections E (the pages the lead gave to part b) and F. Commits ff03de4..3dcfcab (14). Part a (the
example, gate 8, the upgrade runs, the release notes) and part c (upgrading, status, parity,
`progress.js`, changelog, landing, First Pulse, `docs/website.md`, `WP-SITE.md`) are other sessions'.

## Rulings

- Ruling 4rs-not-yet-released: the installation page and the README describe the downloads as
  what v0.6.0 ships, with commands that are true at the tag (`releases/download/v0.6.0/...`), and
  say "From v0.6.0 each release carries a prebuilt `vein`... Earlier releases have none" instead of
  a "not yet downloadable" line — why: the site is published from `release` only, after the tag;
  `AGENTS.md` and `docs/website.md` say a page describes the version on the installation page and
  leave a not-yet-uploaded fact open; a "coming soon" sentence would be false on the published site —
  cost if wrong: between the tag's merge into `release` and the owner's upload the published page
  names archives that 404 (the owner should upload before, or with, the merge to `release`).
- Ruling 4rs-about-test: a downloaded `vein about`'s fourth line is described in prose
  (`build 0123456789ab macos-arm64` inline), not as a second quoted block — why: the W4-28 test
  reads the first block that starts `vein 0.6.0` and wants exactly three lines; the from-source
  build prints three — cost if wrong: none; the four-line output is in `apps/vein/about_tests.blood`.
- Ruling 4rs-generator-output: the generator output quoted on channels (a new app's seven lines)
  and inbound mail (the two `skip` lines, the credential line) is written from the code
  (`apps/vein/apply.blood` `skipped_note`, `report_applied`, `generate_cmd.blood`) and its tests
  (`apply_tests.blood:251-252`), not from a run — why: no scratch app was built in this part;
  13a's upgrade runs print these lines — cost if wrong: a line's order differs; 13a can re-copy.
- Ruling 4rs-unnamed-pages: cache, models, testing, rails-to-vein, introduction and the docs
  index lede also carried "Planned (wave 4)" lines and named no owner in the split; they are in
  `site/**` and none of 13c's, so this part moved them too — why: otherwise no part would — cost
  if wrong: 13c re-reads five pages it may have meant to write.
- Ruling 4rs-later: what W4-38 and L-not-done-7 leave undone is marked "Later, waiting on Blood"
  (trusted proxies by peer, body spooling, `vein dev`'s Ctrl-C, PNG over 16 MiB) or "Later"
  (revoking stream names and cable tokens, raising the 64 streams a tick, the expired-token close,
  the rich-text editor, provider webhooks), since no wave schedules them — why: "Planned" means a
  later wave holds it — cost if wrong: a status word to change.
- Ruling 4rs-no-pg-deadline-promise: the hung-PostgreSQL limit is stated (deployment,
  live-updates, README) with the issue link, but no "Later" item promises a bounded query — why:
  no plan, design 12 or STATUS row holds that promise (`docs/website.md`: no promise without a
  source) — cost if wrong: one line to add when a plan holds it.
- Ruling 4rs-views-samples: the views page's three hand-written samples are replaced by real code
  (`generated:scaffold:app/views/posts/show.html.vein` and `index.html.vein`,
  `generated:new:app/views/layouts/application.html.vein`, `repo:pkg/vein/richtext/render.blood`'s
  `figure`) — why: Task 4's hand-off, and samples held to code — cost if wrong: none; unchecked
  35 → 32 (the ceiling in `tools/vein-check/docs_tests.blood` is not in this part's files).
- Ruling 4rs-what-is-built: live-updates, channels, files, authentication and the two new pages
  gained the `id="status"` "What is built" list the feature-page shape asks for, placed before
  "What is coming" — why: `docs/website.md` "Adding a docs page" — cost if wrong: none.

## What each page gained

- installation: Download first (three archives, `SHA256SUMS`, `curl`, `shasum`/`sha256sum`, the
  folder, the stamped line), Build from source second; Clang 16, lld, Git; x86-64 under emulation
  only; PostgreSQL 19 recommended, 15 supported; the Vein 0.4 note and "the `vein` you installed".
- security: `__Host-` cookie, reset page headers, `send_file` sandbox, per-user targets, clean-up,
  channel/page streams apart with budget and cap, request-log masks, credentials base, `.env*`,
  mail subject, the sinks (fix round 2's text) and code rules, the check's boundary (L-check-boundary),
  sanitiser limits and `form*`, SQLite foreign keys, the root's headers and records, the policy
  (L-csp-hash), empty `web.hosts`, forwarded lines, preview sandbox, an Inbound mail section, the
  two body limits, the fuzz campaign, the zone echo, retention per store, PostgreSQL run, the review.
- pipeline: two body limits, `before_routing_without_assets`, the 411, slots, root replies through
  `finish_early`, `MailRelay`, forwarded lines, socket/relay masks, benchmarks, Later items.
- the-app: layout (storage_sweep, mailboxes, favicon), caption, PostgreSQL, anchors and `skip`,
  settings table (`web.session_cookie`, four retention keys), PostgreSQL URLs as secrets, lists
  replace whole (OQ-2), empty `web.hosts`, credentials base, `.env*`, status.
- deployment: PostgreSQL image run, installer checksum, `serve --prepare` per dialect with the
  three messages, the cable's pool, lists, `jobs schedule` for the nightly jobs, L-db-hang-limit
  (corrected last clause, issue link), the stale PostgreSQL line replaced.
- live-updates: progress bar, `PubSub.DbWith`/`Db`'s fixed 24 h, publish after commit on PostgreSQL,
  1,000 cap, stores table, Redis counter, Memory/MemoryWith, apart streams, L-db-hang-limit,
  sparing warnings, status.
- channels: generator output with the anchors and `skip` lines, `Broadcast`'s budget and retention,
  64 KiB/s, 499 bytes, `publish_to_channel`, status, Later.
- files: form body limits, per-user targets, PNG `TooLarge`, a Clean-up section (Task 8's paragraph
  verbatim, the walk, foreign keys, L-walk-limit, grace floor, L-sweep-lock), a retention table,
  status.
- authentication: reset form headers when shown again, the reset job's log line, SessionTrim, status.
- jobs (prose only; samples untouched for Task 11): refused names, the claim per dialect,
  `LeaseLost` for a lapsed lease with no successor, L-claim-promise, retention settings, nightly
  jobs, status.
- mail: no subject logged, preview sandbox, 250 KiB of queued attachments, status.
- routing: "four of its seven routes and two of its actions"; the relay's route.
- views: three samples sourced; rich text built; editor Later.
- cli: binaries, `vein generate mailbox`, `rich_text`, code rules, stamped `vein about`,
  credentials base, `serve --prepare` per dialect (L-prepare-sentence), `skip` lines.
- New: inbound-mail, rich-text (docs-nav entries and docs-index cards beside mail and views).
- Also: cache, models, testing, rails-to-vein, introduction, the docs lede (ruling 4rs-unnamed-pages).
- README: what you get, "one line ... one call", status paragraph, requirements, Download / Build
  from source, what is coming, documents (the site is the guide, READMEs, the skill).

## Code versus hand-off

- `vein.mail`'s `Delivery.Log` still logs a subject (ruling "Delivery.Log keeps its subject" of fix
  part 1); the hand-off "no mail subject in the log" holds for `vein.mail.deliver` only. The pages
  say both.
- Upload slot: the hand-offs say both "twice the server's whole-request time" (Task 7, item 13) and
  "twice the server's idle time" (fix part 2); the code (`relay_slot_ns`, `upload_slot_ns`) follows
  the idle time. The pages say idle time.
- The jobs page's refused-name list: the code's `taken_job_names` is `Mail`, `Ping`,
  `StorageSweep`, `SessionTrim`; the type names come from `app_type_names`.
