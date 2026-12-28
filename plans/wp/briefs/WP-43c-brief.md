# WP-43c brief: Task 9: the security audit against design 10.1 (WP-43c)

Task 9 of wave 4 (`docs/superpowers/plans/2026-12-27-vein-wave-4.md`; its text is below). Branch `w4/wp-43c`, worktree `../vein.worktrees/wp-43c`, cut from `wave-4` (prefix `w4`). Merged `--no-ff` by the lead. Group D: the audit (read-only) starts after Tasks 5, 7 and 8 have merged; **its fix wave starts when Tasks 6b and 10 have merged** (it may touch anything).

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 4 conventions").
2. This brief.
3. Your rows in `plans/STATUS.md`: WP-43c, and the design row WP-43.
4. `docs/design/2026-12-24-vein-design.md`: **10.1 (the bullets the audit is made against)**, 10.2, 10.3, 9.3, 9.6, D1 to D12.
5. `plans/wp/ledger.md`: "Wave 4 (lead)": W4-37; the security reviews already made (the "Task n" sections of wave 3 and the final reviews of waves 1 to 3b), so that a finding already ruled is named as such.
6. `plans/wp/STATE.md`, section 7 (the LEAD items and their reasons).
7. `docs/design/2026-12-24-vein-contracts.md`: 4 (`vein.crypto`), 5 (`vein.html`, "How the scan reads and matches"), 17 (`vein.mail.Message`), 24, 25, 26.
8. Your note `plans/wp/WP-43c.md` (the findings): create it in your first commit. Do not edit the ledger, STATUS or STATE.

## The task (the plan's text)

**Files:** read-only audit first (`plans/wp/WP-43c.md`, the findings); then fixes where the findings point; `apps/vein/check_cmd.blood` and `tools/vein-check/rules.blood` for the checks; `tools/vein-upstream/baseline.blood`.

- **Step 1 (the audit):** three auditors on the most capable model, read-only, one bullet group each over the whole of `pkg`, `apps` and the generated app texts: (a) escaping and the markup gate, redirects, host and proxy headers; (b) SQL, secrets and logs, tool invocations; (c) parsers of untrusted input (limits, a fuzz or property test, a large-input test for each) and traps reachable from untrusted values. Each also reads, line by line, the packages that never had a security reviewer: inflect, i18n, zone, the kernel (credentials, settings, secrets), model, cache core, the generator plans, the template compiler, the DOM parser, schema and migrations, assets, the job core and extras, testing, turbo, the cable and cache adapters, `vein dev`, the generators. Output: findings with severity, file and line, and the 10.1 bullet.
- **Step 2 (two checks the design promises, tests first):** `vein check` and `vein_check` flag `sql.unsafe_raw` and a `sql.frag` whose argument is not a literal (`SqlRaw`), with `// vein:trusted <reason>` as the way out; the keyed-crypto rule follows `use` aliases (a fixture with an alias).
- **Step 3:** every Critical and Important finding is fixed test-first in one fix wave; Minor ones are fixed or recorded with a reason. The remaining routed items land here: `MasterKey`'s wipe-on-drop comment made true; design 9.6 corrected for `ValidateAttrs` and the `vein check` flag for `Message.html` (W4-37), test first; `tools/vein-upstream`'s baseline keeps a service's operations (`parse_signatures` reads the lines `blood show --sig` prints without `pub`), with the baseline re-recorded.
- **Step 4:** a scoped re-review of the fix wave; gates 1 to 7 on every touched folder. Commit.

## How this task runs

`impl-common.md` says an implementer never dispatches subagents, and Step 1 names three auditors: the lead dispatches them (three strong sessions, the cap) and you are one of them or the fix-wave implementer, as your dispatch says. The audit writes findings only; it changes no file but the note. The fix wave is one implementer round with its own review.

The fix wave edits the design (9.6) through the lead: put the corrected text under "Contract text for the lead" unless your dispatch gives you the file. `plans/upstream/baseline-0.0.25.json` is re-recorded by the lead at merge (P48) unless the dispatch gives it to you.

## Rulings that bind this task (quoted)

- **W4-37**: Decided small items (settings lists by the owner's answer to OQ-2: follow Blood). `provide` and `try` leave `vein.gen`'s reserved words (they compile on 0.0.25). The design's `db console` rows say "not available; use the database's own client". The duplicated token readers in the tools stay (the tools are standalone on purpose) and `vein.Error.Settings { issues }` keeps its shape (a rename changes a public variant for style alone): both items are closed. `ValidateAttrs` gets no `with:` option: design 9.6 is corrected to what exists (a rule of your own is written in the model's `validate` function). `vein.mail.Message.html` stays `Option<str>` (a message is stored as JSON on the queue) and `vein check` flags a `Message` literal or assignment that sets `html` outside `vein.*`, pointing at `with_html` (W2D-6).
- **W4-38**: Not done in this wave, and said so in the known limits (the list is in the ledger). A finding that is one of these is recorded as a known limit, not as a new finding.
- Global Constraints (the audit's yardstick, beside design 10.1): markup only through the gate; `raw_trusted` only where the ledger allows it (`vein.html.Builder.finish`, `vein.dom`'s sanitiser); every URL Vein writes into an attribute through a URL hole (W2D-3, W3-32); SQL values only as bound parameters, identifiers through `sql.ident`, no `sql.unsafe_raw`, `sql.frag` only with literal text; keyed cryptography only through `vein.crypto`; secrets are `std.Redacted<str>`; no secret, token, signed reference, password, message id, subject or address in an error value, a log field or a message; child processes take argument arrays, a timeout and an environment with no `*_MASTER_KEY`; no trap reachable from untrusted input; every parser of untrusted input has limits, a fuzz or property test and a large-input test.

## Named risks you pin

- The audit is only as good as its coverage: the note lists every package and generated text read and by whom, so a package nobody read is visible.
- `SqlRaw` must not flag the literal forms Vein itself uses (`sql.frag("…")` with a literal) and must flag a `sql.frag` of a variable, a concatenation and a formatted string; the way out needs a reason, as `// vein:trusted` does for markup.
- Following `use` aliases must not weaken the rule for the unaliased form (the existing fixtures still fail).
- The `Message.html` flag points at `with_html` and does not fire inside `vein.*`.

## STATUS items routed to this task (row WP-43 and STATE 7; numbered as the report's table numbers them)

1. **H12b, STATE 7 LEAD item:** "keyed-crypto rule and `use` aliases: no `.blood` file in `pkg`, `apps`, `tools` or `examples` has a `use` line today, so no alias evades `check_source` yet … read `use` lines and follow aliases, with a fixture." Where: `tools/vein-check/rules.blood:165` (`check_source`), `:181`. Step 2.
2. **H12d, STATE 7 LEAD item:** "baseline of non-`pub` service operations: `blood show --sig` prints a service's operations without `pub` and `parse_signatures` keeps only `pub` lines, so the pinned baseline cannot hold their signatures." Where: `tools/vein-upstream/baseline.blood:87` (`parse_signatures`); contracts 25's three "service operations" rows name what the baseline cannot record today. Step 3.
3. **STATE 7, WP-11 brief:** "`MasterKey` wipe-on-drop comment." Where: `pkg/vein/crypto/master_key.blood:3` ("Linear: consume it with `MasterKey.wipe`"), `:75`. Step 3: the comment made true.
4. **STATE 7, WP-11 brief (the other half): "`MasterKey.from_secret` derivation (HKDF-SHA-256 planned, P54)".** The plan gives this half to no step (Task 1 raised it to the lead). Where: `pkg/vein/crypto/master_key.blood`. Until the lead rules, treat it as an audit question for group (b): say what derives the key from a secret today, whether that is a finding against design 10.1 or 9.3, and its severity. Do not build a derivation without a ruling (it changes what an existing `config/master.key` means).
5. **STATE 7, WP-18 brief:** "`ValidateAttrs` `with:` (design 9.6 promises it; only a comment today)." Decided by W4-37: no `with:` option. Where: `docs/design/2026-12-24-vein-design.md`, section 9.6 (it names `validate: path.to.fn`; read it against `pkg/vein/model/` and correct it to what exists). Step 3.
6. **STATE 7, the W2D-6 follow-up:** "`vein.mail` `Message.html: Option<str>` is not typed as `html.Html` … type it as `html.Html` or flag it in `vein check`." Decided by W4-37: the flag. Where: `pkg/vein/mail/message.blood:13` (the field), `:27` (`with_html`), `apps/vein/check_cmd.blood` (the scan). Step 3.
7. **Design 10.1's promised checks (Step 2):** `sql.unsafe_raw` and a non-literal `sql.frag`. Where: `apps/vein/check_cmd.blood`, `tools/vein-check/rules.blood` (no `SqlRaw` rule exists today).

Closed by ruling, for your information (do not reopen): H12a, the wrapped-error style of `vein.Error.Settings` (`pkg/vein/errors.blood:5`), and H12c, the duplicated token readers (`tools/vein-check/manifest.blood:133`, `rules.blood:307`, and `tools/vein-upstream`'s own), both by W4-37.

## Review

The fix wave gets a scoped re-review (Step 4) and, where it touches the markup gate, SQL or secrets, the second, security-focused reviewer.

## Gates and report

Global Constraints as in COMMON.md "Wave 4 conventions". Gates 1 to 7 on every folder the fix wave touches. Report as `impl-common.md` says, with: the findings table (severity, file and line, the 10.1 bullet, fixed or recorded and why); the coverage list; "What users see" (the two new `vein check` findings and their way out, the `Message.html` flag); "Contract text for the lead" (design 9.6; contracts 5 or 22 for the new checks; contracts 25 for the baseline).

## Addendum (lead, 2026-12-28; overrides the text above where they differ)

- The three auditors of Step 1 are dispatched by the lead, not by this task's implementer. The implementer starts at Step 2 and receives the auditors' findings file for Step 3.
- Ruling L-master-key: `MasterKey.from_secret` already derives its key with the HKDF-SHA-256 extract step (`pkg/vein/crypto/master_key.blood`): P54 is closed as built. Only the wipe-on-drop comment remains.

## Addendum 2 (lead, 2026-12-28; overrides the text above where they differ)

- **The `secure_eq` rule.** Add a `vein_check` rule, or a test in `tools/vein-check`, that holds `vein.mailbox.authorized` (`pkg/vein/mailbox/relay.blood`) to `vein.crypto.secure_eq` for both the user and the password, both comparisons made before it answers, and no ` == ` on either. Today five tests in `pkg/vein/mailbox` hold it by reading `relay.blood` through `std.sys.Host`; they depend on `blood test` running from the repository's root and on `authorized`'s lines as written. Replace them with the rule if it can do the same; if it cannot, say why in your note and leave them.
- **Site samples (ruling L-sample-owner).** A task whose change breaks a `repo:` or `generated:` sample on the site re-copies that sample's text on the page in its own branch (the sample text only). `blood test tools/vein-check` is a gate on your branch.
- **Deferred minors of Tasks 2, 3, 4 and 12, for the auditors to triage** (each fixed, routed, or recorded with a reason; from the wave's SDD ledger):
  1. Task 2: `Message-ID` is read through `vein.mime.parse_entity` behind two leaf header lines; a public `vein.mime.parse_headers` would remove the dependence.
  2. Task 2 (for the final review, worth a follow-up): on a failed commit where the row found is another delivery's (compare `blob_id`), answer `Known` and purge the spare; today `accept_then` answers `New`, logs `op=accept`, and its doc's "the commit took effect" is untrue in that case.
  3. Task 2: a fuzz test in `pkg/vein/mailbox/accept_tests.blood` can pass having checked nothing in a short run (bias the drawer or add a fixed parsing case); no test covers the other-delivery race.
  4. Task 2 (→ Task 8): `sweep` reads `vein_attachments` directly, and an attachment made between the count and the purge is lost (Task 8 adds `vein.storage.purge_if_unattached`); a PostgreSQL commit still in flight when the row is read (covered by Task 8's grace period).
  5. Task 2, from the security review: a configured password over 756 bytes refuses everything (documented in `Config` and contracts 28); no minimum password strength; `settle` is not usable as a claim; byte-exact de-duplication needs a byte-stable relay; storage growth; log volume.
  6. Task 3: `pkg/vein/richtext/content.blood:57-58` overstates the SQLite lock (true only when `write` opens the transaction).
  7. Task 3: `to_text` depends on OS randomness (a trap path if the read fails; not reachable from request data): one doc line or a deterministic fallback mark.
  8. Task 3: the `write` doc does not state outright that a blob attached here and elsewhere is dropped on the next save (the contract text does).
  9. Task 3: the test titled "renders at most two hundred and fifty-six figures" asserts `""`.
  10. Task 3: `render`'s "at most the body's size and 768 KiB more" holds for stored bodies only.
  11. Task 3 (for the final review): `[F]` passes C1 controls, U+2028/2029 and bidi overrides; the hold time of the write lock for a 4 MiB body is unmeasured (Task 10 may measure).
  12. Task 3 (→ Task 8): `select_blob_sql` duplicates `vein.storage`'s column list (a `vein.storage.find(id)` seam).
  13. Task 4 (Task 13): the caption test catches an unlabelled block by its caption only; require some `data-lang` on every `<pre><code>` in `figure.code-block`; a caption split across a newline is missed.
  14. Task 4 (Task 13): `views` line 106's template is unchecked (written for the page); the split figures on jobs and live-updates repeat their caption (name each file).
  15. Task 12: a workspace path with a space is refused outright (44-plain-paths).
  16. Task 12: no interruption handling: Ctrl-C leaves this run's containers and temporary folder (their names are printed up front).
  17. Task 12: x86-64 proved under emulation only (the site's wording, Task 13).
  18. Task 12: a failed publish can leave a record and no archive (the folder must be emptied by hand).
  19. Task 12: the "a licence is missing" decision is exercised only by a live run (split a pure function to test it).

## Addendum 3 (lead, 2026-12-28; overrides the text above where they differ)

Tasks 6a (8dbe3c6), 5 (5aea9d5) and 8 (f18ff63) have merged; their entries and deferred minors are in the ledger ("Task 6a (WP-3A-a, …)", "Task 5 (WP-40g, …)", "Task 8 (WP-43b, …)", "Deferred minors of Tasks 6a, 5 and 8"). Addendum 2's items 4 and 12 are DONE by Task 8 (`vein.mailbox.sweep` purges through `vein.storage.purge_if_unattached`; rich text reads blobs through `vein.storage.find`); item 4's in-flight PostgreSQL commit is covered by the grace period, now at least two hours (L-grace-floor). Task 7's minors come in a later addendum, after its merge.

- **SQLite `PRAGMA foreign_keys` (from Task 8's integrity review; decide).** Generated SQLite apps never set `PRAGMA foreign_keys = ON`, so Vein's own schemas' `ON DELETE CASCADE` (for example `vein_attachments` → `vein_blobs`) does not run there, a late attach can dangle silently after a purge, and an app's own foreign key to `vein_blobs` does not hold a file on SQLite (it does on PostgreSQL: `sweep_unattached` counts it `kept`). Decide whether generated apps turn it on (where: the generated database opening in `pkg/vein/gen/generators/app/`; Task 6b and Task 7b hold the generators before your fix wave), what an app made before 0.6.0 does, and what the upgrade notes say; record the ruling with its why and cost.
- **The `secure_eq` rule** (addendum 2) stands.
- **Deferred code minors of Tasks 6a, 5 and 8, for the auditors to triage** (each fixed, routed, or recorded with a reason; numbering continues addendum 2's):
  20. Task 6a: `job.claim_one_lock` (`tools/vein-pg/claims.blood`) has no positive control; no recorder test for a concurrency limit above 1.
  21. Task 6a (implementer's open concern): 3A-restrict reads every `Constraint` from a `DELETE` as `ForeignKeyViolation` (`pkg/vein/record/writes.blood`, and the storage sweep's `held_by_reference`); a constraint trigger raising its own 23xxx code on a delete would be misreported (as a hold, in the sweep).
  22. Task 6a (stated, not closed, by L-extend-live): an `extend` evaluated just before the lease runs out and committed after another claim's count can leave both live; and a step whose work between two `Cursor.advance` calls outlasts the lease burns an attempt at each `advance` and can reach `max_attempts`.
  23. Task 5: the mailbox name guard (`mailbox_shared_names`, `pkg/vein/gen/generators/mailbox.blood`) would miss a future `type`/`alias`/`trait` declaration in the shared texts (a test that every top-level line is parsed or allow-listed); it compares against the shared files only (safe while distinct names give distinct snakes).
  24. Task 5: generated code lines of 151 to 248 characters in `app/mailboxes*.blood` (the route policy line, `deliver_inbound`'s error arm, test request builders; no rule broken, lint passes).
  25. Task 8: failures that are not consecutive are not capped in `sweep_unattached` (a 500-candidate call each waiting the 5 s lock timeout could take about 40 minutes); `storage.purge_first` (`tools/vein-pg`) pins the server's behaviour, not a Vein guard.
  26. Task 8: `pkg/vein/storage/sweep.blood:149` is 101 columns; `sweep_unattached`'s doc comment does not say that a stop on three failures also ends a caller's `examined == limit` walk (contracts 19 now does); a deferred key's refusal at commit (counted `failed`) is checked on SQLite only, not on a real PostgreSQL.
  27. Task 8: the parent-then-variants lock split in `purge_if_unattached` is pinned by text only (no deterministic race for a variant recorded while the first lock waits); REPEATABLE READ is not checked for the deleting functions (they run in `sql.tx_write`, READ COMMITTED on PostgreSQL).
  28. Task 8 (43b-orphan-bytes, DE-2): bytes that no row names (a `store` whose insert and best-effort removal both failed) have no deletion path, because no `Blobs` operation lists keys; and on SQLite the write lock is held across a remote removal (L-sweep-lock, a stated limit). Triage whether either needs more than the stated limit before the release.
  29. Task 8 (upstream): `sql.sqlite` 0.0.25 answers `Usage` for some correlated subqueries (`plans/upstream.md`); the statements are written in the forms that run (43b-sqlite-forms).
- **Site samples (ruling L-sample-owner)** stands as addendum 2 gives it.

## Addendum 4 (lead, 2026-12-28; overrides the text above where they differ)

Task 7 (WP-43a) merged at da9fab3 (ledger "Task 7 (WP-43a, …)"; contracts 2, 12, 13, 19, 22, 23, 24, 28). Its rulings to audit against: L-csp-hash (replaces W4-36: no `csp-nonce` meta, no style nonce, Turbo's bar by hash, `base-uri 'self'`, no `form-action`), L-hosts-empty and L-hosts-signal (an empty `web.hosts` accepts every host; `serve` warns when it is empty and the address is not loopback), the request records of the root and the relay.

- **Task 7's code minors, for the auditors to triage** (numbering continues addendum 3's):
  30. `upload_target_counted` (generated `app/site.blood`) builds `vein.web.rate_limit`'s private cache-key shape by hand (`vein.web.rate:<key>:user:<id>`); it is now pinned by a test on each side (`pkg/vein/web/responses_tests.blood` "the limit counts under vein.web.rate, the key and the client address"; the generated "a signed-in user's upload targets are counted under the user's own key"). Giving `rate_limit` a subject would remove the copy.
  31. The relay's `RELAY_SLOT_NS` (generated `app/mailboxes.blood`) is a literal two minutes, while the upload slot now follows the server's idle time (`upload_slot_ns()` = 2 × `http.ServerConfig {}.config.idle_ms`); a test that reads `serve`'s configured `idle_ms` would settle both comments' claims.
  32. `vein.web.Config.hosts`'s doc (`pkg/vein/web/config.blood:5`) says "empty allows any" without the start warning (contracts 12 now names it); the default policy repeats the hash literal instead of being built from `TURBO_PROGRESS_BAR_STYLE_SOURCE` (tests fail if they differ).
  33. The `tools/vein-check` test that rebuilds Turbo's progress-bar CSS from the vendored file, as the security re-review states it, misses a change to `unindent`/`interpolate` themselves, to how the element is filled, and an odd duration; the socket-token mask covers more paths than the route accepts (harmless).
  34. The 16 MiB PNG check is conservative (Blood's own 17.8 MB PNG decodes on 0.0.25; the failing files were `ffmpeg`'s with many `IDAT` chunks): the upstream entry in `plans/upstream.md` wants that sentence. PF-3's reopen test is text-level (no JavaScript may run).
  35. The empty-hosts warning misses a production server bound to loopback behind a same-host proxy (L-hosts-signal's stated cost): judge whether the generated deploy files can ever produce that shape.
- **Known limits NOT to build** (ruling L-not-done-7): H9 (a distinct close for an expired cable token: a new `Sockets` operation and a contracts 20 change), H23 (`vein dev` waiting on Ctrl-C: no way in Blood 0.0.25 to wait on the detached server), `Params` for `vein.record.Time` (a dependency-graph change, design 5). Record each in the audit as a known limit with its reason; a finding that would need one of them is routed to the lead, not fixed.
