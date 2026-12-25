# STATUS — one single-line row per work package

Rules: one row per WP id (merge notes into it, never a second row); the row
stays on one line; notes newest first; hand-offs from other WPs start with
**From <WP> (<date>):**. A new row lands in the same commit as every file a
test derives from it.

| WP | Phase | Status | Source | Branch | Owner | Notes |
|---|---|---|---|---|---|---|
| WP-00 | 0 | done | design | | | Workspace bootstrap. Depends on nothing. |
| WP-01 | 0 | done | design | | | Language spikes. Depends on WP-00. |
| WP-02 | 0 | done | design | | | Contract freeze. Depends on WP-01. |
| WP-03 | 0 | done | design | | | Walking skeleton. Depends on WP-02. |
| WP-04 | 0 | done | design | | | Runtime spikes. Depends on WP-03. |
| WP-05 | 0 | done | design | | | Upstream tracking. Depends on WP-02. |
| WP-10 | 1 | done | design | | | vein.inflect. Depends on WP-04. |
| WP-11 | 1 | done | design | | | vein.crypto. Depends on WP-04. |
| WP-12 | 1 | done | design | | | vein.html. Depends on WP-04. |
| WP-13 | 1 | done | design | | | vein.mime. Depends on WP-04. |
| WP-14a | 1 | done | design | | | vein.dom parser, selectors, serializer. Depends on WP-04. `plans/wp_map.yml` keeps one `WP-14` entry for WP-14a and WP-14b. Hand-off from WP-25b: the parser keeps the line feed right after `<textarea>`; the HTML spec drops it. |
| WP-14b | 1 | done | design | | | vein.dom sanitiser. Depends on WP-14a; second, security-focused reviewer (P62). `plans/wp_map.yml` keeps one `WP-14` entry for WP-14a and WP-14b. |
| WP-15 | 1 | done | design | | | vein.i18n. Depends on WP-04. |
| WP-16 | 1 | done | design | | | vein.zone. Depends on WP-04. |
| WP-17 | 1 | done | design | | | vein kernel files. Depends on WP-04 and WP-11 (P64). |
| WP-18 | 1 | done | design | | | vein.model. Depends on WP-04, WP-10. Hand-off from WP-20b: `vein.model.Validate` cannot check `std.FieldPatch` fields; patch structs need a hand-written `Validate`. |
| WP-19 | 1 | done | design | | | vein.cache core. Depends on WP-04. |
| WP-1A | 1 | done | design | | | vein.gen plan. Depends on WP-04, WP-10. |
| WP-1B | 1 | done | design | | | vein.template. Depends on WP-04, WP-12. |
| WP-20a | 2a | done | design | w2/wp-20a-relations (merged b031c33) | | vein.record relations. Depends on WP-02, WP-10, WP-11, WP-18. Built in two parts (P72); `plans/wp_map.yml` keeps one `WP-20` entry for WP-20a and WP-20b. |
| WP-20b | 2a | done | design | w2/wp-20b-models (merged f37b0d4) | | vein.record models and writes. Depends on WP-20a. Rulings P66 (`sql.sqlite` test dependency), P74 (unique violation), P75 (`first` orders by the primary key), P76 (probe the `Model` outputs first). `plans/wp_map.yml` keeps one `WP-20` entry for WP-20a and WP-20b. Hand-off from WP-20a: `@derive(sql.Table)` types a `Time` field `TEXT` unless it carries `@sql.Table(sql_type: "BIGINT")`; models with timestamps need it. |
| WP-21 | 2a | done | design | w2/wp-21-schema (merged dbe370d) | | vein.record schema and migrations. Depends on WP-02, WP-10, WP-11, WP-18. |
| WP-22 | 2a | done | design | w2/wp-22-visit (merged 7887cb7) | | vein.web visit, sessions, CSRF. Depends on WP-02, WP-11, WP-12, WP-13, WP-15, WP-19. |
| WP-23a | 2a | done | design | w2/wp-23a-before (merged 2fd3273) | | vein.web before routing. Depends on WP-22. Built in two parts (P72); `plans/wp_map.yml` keeps one `WP-23` entry for WP-23a and WP-23b. Rulings P67 (`origin_of`), P77 (`_method` from the body), P78 (proxy trust), P80. Open item (P41): measure SO_REUSEPORT connection spread for `serve --workers` on Linux before documenting it as the scaling path (WP-23b). |
| WP-23b | 2a | done | design | w2/wp-23b-finish (merged cf8ffd1) | | vein.web finish and serve. Depends on WP-23a. Rulings P67 (`close_visit`), P70, P81. Hand-off (P70, replaces the P57 wording): `serve` logs its address at `Info`, and at `Warn` when `config.diagnostics` is on and the address is not loopback; the generated `main` (WP-2A) logs the environment. `plans/wp_map.yml` keeps one `WP-23` entry for WP-23a and WP-23b. Ruling W2-23: `finish` also fills a bare 409 (JSON code `conflict`, else `<public_dir>/409.html`, else the built-in page). |
| WP-24 | 2a | done | design | w2/wp-24-params (merged 9b0e1ff) | | vein.web params. Depends on WP-02, WP-11, WP-12, WP-13, WP-15, WP-19. Hand-off from WP-13 (final review): serve uploads with an allow-listed stored type, `nosniff` and `attachment`. |
| WP-25a | 2a | done | design | w2/wp-25a-view (merged 26fed8f) | | vein.view helpers. Depends on WP-22, WP-02, WP-10, WP-12, WP-14a, WP-14b, WP-15, WP-16, WP-18, WP-19. Built in two parts (P72); `plans/wp_map.yml` keeps one `WP-25` entry for WP-25a and WP-25b. Hand-offs: from W1-11, `meta_tag` (P69) and the csrf, stylesheet and importmap tags go through `escape` + `raw_trusted`; from WP-14b, a `strip_tags` conformance test; from WP-15/WP-16, the `l` helper (P69) takes a `Timestamp` and needs `Zone`; from WP-10, `Named` with singular == plural collides for route helpers; from WP-26, helpers for `link href` and `script src` values (P79 `is_safe_url`). Hand-off WP-1B: `Page.new`/`Page.current` must exist before a generated view taking `Page` can be called. |
| WP-25b | 2a | done | design | w2/wp-25b-forms (merged 0c5cd9a) | | vein.view forms. Depends on WP-25a. Hand-off from WP-12: password fields are never prefilled from `Fields.field_text` (`Form.password_field`, P69). `plans/wp_map.yml` keeps one `WP-25` entry for WP-25a and WP-25b. Hand-off from WP-25a (W2-24): `Form.open` writes the CSRF token only for same-site actions and refuses an action with a control byte; `_method` lowercase (W2-25). |
| WP-26 | 2a | done | design | w2/wp-26-assets (merged 3fabd31) | | vein.assets. Depends on WP-02, WP-12. Hand-off from W1-11 (helpers for `link href` and `script src` values) is met in WP-25a (`meta_tag`, `link_to`, `is_safe_url`, P79); nothing is left for WP-26. |
| WP-27 | 2a | done | design | w2/wp-27-jobs (merged 0e00fd9) | | vein.job core. Depends on WP-02. Hand-off from P58: `vein.job.Id.parse` (P68, with `Id.to_i64`), and `perform_next` (P82). Ruling P66: `sql.sqlite` is a test dependency. |
| WP-28 | 2a | done | design | w2/wp-28-mail (merged a644b0f) | | vein.mail core. Depends on WP-02, WP-12, WP-13. Hand-offs from WP-13 (final review): dot-stuffing and line limits for 7bit/8bit/binary bodies; a fresh random boundary seed per message; `encode_word` for non-ASCII header values. |
| WP-29 | 2a | done | design | w2/wp-29-smtp (merged a6a5754) | | vein.mail.smtp. Depends on WP-02. |
| WP-2B | 2a | done | design | w2/wp-2b-testing (merged 438d872) | | vein.testing. Depends on WP-02, WP-12, WP-14a, WP-14b, WP-22, WP-23b, WP-27 (P82 `perform_next`). Names shared with the pipeline: P80. |
| WP-2C | 2a | done | design | w2/wp-2c-bridge (merged) | | vein.web.record bridge. Depends on WP-02, WP-20b, WP-22 (the plan's schedule; work-packages 6 said WP-23). Ruling P83: `vein.model` is a dependency of `vein.web.record`. |
| WP-2A | 2b | todo | design | | | Generators, veincli and acceptance. Depends on WP-17, WP-1A, WP-1B, WP-20, WP-21, WP-22, WP-23, WP-24, WP-25, WP-26, WP-27, WP-28, WP-29, WP-2B, WP-2C. Hand-offs: from P61, `vein check` flags `Builder.lit`/`begin`/`finish` outside `gen/` and `vein.*`; from WP-1A, a literal disallowed scheme followed by a hole, the `admin/posts` function/namespace clash, call `names_of`/`plan_empty`/`plan_merge`, write `config/master.key` with mode 0600; from W1-21, `resource`/`scaffold` refuse names whose plural equals the singular and `controller` uses the name given. Hand-off from WP-17/WP-39 review (moved from WP-23): symlinked zone files are refused upstream (alias names such as `UTC` on Linux; `Zones.System` now answers `UTC` itself); `vein.web` does not depend on `vein.zone`, so the generated deploy files are where zone data is installed. Hand-off (P70): the generated `main` logs the environment when it starts, at `Warn` when it is `Development` and the address is not loopback. Hand-off WP-17: generated `main` decodes `Settings`, moves the snapshot into `Secrets.Live`, wipes the master key, moves `key_ring(credentials)` into `Keys.Live`. Hand-off WP-1B: `vein views build` calls `vein.template.compile` and `locate`. Hand-off from WP-27 (W2-15): `vein.job.work` returns the job's failure after recording its retry; the generated `jobs work` restarts it in a loop. Hand-off from WP-03b (reference app): do not reproduce the `sql.frag` order string, the `fresh` ETag on the index (opt-in; never on pages with a flash), the private stderr logger, the bare master key, duplicated error-page constants in tests, or collapsed `catch` blocks; HTML pages never 304 through `finish`'s body ETag (fresh token and nonce per page); a kernel `std.Log` layer is owed (control characters escaped). |
| WP-03b | 2a | done | design | | | The example app moved onto the real wave 2a packages by hand (P73), as the wave's acceptance; WP-2A regenerates it in wave 2b. Depends on every other wave 2a task. Hand-off from WP-27 (W2-15): `vein.job.work` returns after a failing job; `main` restarts it. Hand-off from WP-20a: `Time` fields need `@sql.Table(sql_type: "BIGINT")`. |
| WP-30 | 3 | todo | design | | | vein.turbo. Depends on WP-2A, WP-11, WP-12, WP-34. |
| WP-31 | 3 | todo | design | | | vein.storage core. Depends on WP-2A, WP-11, WP-13. Hand-off from WP-13 (final review): serve uploads with an allow-listed stored type, `nosniff` and `attachment`. |
| WP-32 | 3 | todo | design | | | vein.storage media. Depends on WP-2A, WP-11, WP-13. Hand-off from WP-17 (final review): scrub `VEIN_MASTER_KEY` from child environments. |
| WP-33 | 3 | todo | design | | | vein.storage.s3. Depends on WP-2A, WP-11. |
| WP-34 | 3 | todo | design | | | vein.cable and adapters. Depends on WP-2A, WP-11. |
| WP-35 | 3 | todo | design | | | vein.job recurring, steps, outbox. Depends on WP-2A, WP-27. |
| WP-36 | 3 | todo | design | | | vein.cache db and redis adapters. Depends on WP-2A, WP-19. Hand-off from WP-19: match `Store.Memory`'s rulings (ttl <= 0 stores nothing and drops old values; increment-create with ttl <= 0 stores nothing; read the clock under the lock; pin the prefix) and decide which guarantees are seam-level (non-numeric counts as 0, saturation); Redis INCRBY differs. |
| WP-37 | 3 | todo | design | | | vein.record extras. Depends on WP-2A, WP-20. |
| WP-38 | 3 | todo | design | | | veincli dev loop and more generators. Depends on WP-2A. |
| WP-39 | 3 | todo | design | | | Deploy generator templates. Depends on WP-38. Hand-off (P57): the generated Dockerfile and Kamal config set `VEIN_ENV=production`. Hand-off from WP-16/WP-17: symlinked zone files are refused upstream (alias names such as `UTC` on Linux; `Zones.System` now answers `UTC` itself). |
| WP-40 | 4 | todo | design | | | vein.mailbox. Depends on WP-2A, WP-13, WP-27, WP-28, WP-31. Hand-off from WP-13: inbound mail needs a larger `max_header_bytes`. |
| WP-41 | 4 | todo | design | | | vein.richtext. Depends on WP-2A, WP-12, WP-14a, WP-14b, WP-20, WP-31. |
| WP-42 | 4 | todo | design | | | Guide, agent skill, package READMEs. Depends on WP-39. Hand-off from WP-16/WP-17: symlinked zone files are refused upstream (alias names such as `UTC` on Linux; `Zones.System` now answers `UTC` itself). |
| WP-3A | 4 | todo | design | | | PostgreSQL sweep. Depends on WP-40, WP-41, WP-42. |
| WP-43 | 4 | todo | design | | | Hardening sweep. Depends on WP-3A. |
| WP-44 | 4 | todo | design | | | Release tooling. Depends on WP-43. |

Status values: `todo` → `claimed` → `in progress` → `review` → `done`
(`blocked` with a reason).
