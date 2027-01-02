# Port Vein to Blood 0.0.30: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move Vein's toolchain pin from `0.0.25` to `0.0.30` with every trunk gate green, and release it.

**Architecture:** Follow `docs/upgrading-blood.md` step by step. The pin moves in the first commit of the upgrade branch (Blood 0.0.30 refuses any checkout pin below 0.0.30). The next commit repairs `tools/vein-upstream` so its survey can run, and the survey is re-run to confirm this plan's break list. Then one work package per affected group of Vein packages, then generators and acceptance, then records, site and release.

**Tech Stack:** Blood 0.0.30 (`blood 0.0.30 (#76630ce8, store vintage #0a10e4f8)`), installed with `blood toolchain install 0.0.30` (the default is still 0.0.25).

**Spec:** `docs/upgrading-blood.md` (the procedure), `docs/design/2026-12-24-vein-contracts.md` section 1 (graph and ceilings), design section 5 (approved dependencies, D2), and upstream's notes: `~/.blood/toolchains/v0.0.30/share/migrations/UPGRADE.md` and the header comments of `to-0.0.26.blood` to `to-0.0.30.blood` in the same folder.

## Compatibility check: what was measured (2027-01-01)

Measured on branch `up30-survey` (worktree `../vein-up30`) and on a `git archive` copy of `release` (da960fe) in a scratch folder with its own `BLOOD_DB`.

1. **The survey is mostly blocked.** `blood run vein_upstream.main -- survey --to 0.0.30` exits 1 with 32 findings and 805 blocked (`plans/upstream/0.0.25-0.0.30/survey.md`). The workspace copy fails at `blood pkg update` ("Grant needs a field 'source'"), and the capture package `tools/vein-inventory` fails too (the new `.Random` cap). The 10 `Break` rows (`derive:http.Api`, `derive:sql.Table` and the rest) all read `after: (absent)`: those are failed captures, not real breaks. The tool labels them Breaks by mistake (Task 2 fixes this). Real findings: FactFlipped S10 `yaml_locale` (the `yaml.parse` rename) and S6a (the diagnostic text changed; the probe is still refused), plus 20 Convention rows.
2. **Manifests (0.0.27).** Root `Grant` entries need `source:`, and `sql.sqlite`/`bsqlite` now ask for `.Random`. With `source: .Blood` on both workspace grants, and `.Random` added to the `sql.sqlite` `Dep` and to the ceilings of 10 packages, `blood pkg update` exits 0.
3. **`blood rewrite --to 0.0.30 --from 0.0.25`** changes 3 files: the pin, `yaml.parse` → `yaml.Doc.parse` (`pkg/vein/i18n/tables.blood:115`, inventory) and `round_dp_with` → `round_dp` (inventory only; it misses `pkg/vein/view/numbers.blood:45`). It also prints 3687 notes, which resolve to 52 distinct subjects. Of the other 306 rename rules, none names anything Vein uses.
4. **`blood check --all-errors`** on the patched copy, after the rewrite and after replacing `std.bytes.Writer` in `pkg/vein/zone/fixture_tests.blood`, reports 1040 errors:

   | Errors | Cause (upstream version) | Where |
   |---|---|---|
   | 843 | `sql.sqlite.Memory`/`Open` need `std.sys.Random` (0.0.27) | tests of record, cache.db, mailbox, storage (+media, conformance), richtext, job (+outbox, recurring, steps), cable; the blog example |
   | 11 | `cannot provide layer sql.sqlite.Open/Memory in a non-entry function without holding its service` (the same cause, seen from a non-entry function) | `examples/blog/main.blood` (395, 507, 546, 604, 679, 698, 730, 758, 774), `bench.blood:172`, inventory |
   | 209 | `tls.Tls` now needed by `sql.pg`, `redis`, `tls.io` (0.0.27); `sql.pg` also needs `crypto.Crypto` | cable.pg, cable.redis, cache.redis, mail.smtp, tools/vein-pg (77), tools/vein-accept, inventory |
   | 63 | Direct references to packages missing from `deps` are refused (0.0.26) | `vein.cable.pg` uses `sql.*`; `vein.gen` tests name `vein.richtext.EMBEDS_PATH`; inventory names `pg.*` |
   | 2 | `http.DetachedConn.into_fd` returns `Result<(Fd, Bytes), DetachedConn>` (0.0.29) | `pkg/vein/cable/sockets.blood:340`, inventory |
   | 1 | `std.os.from_raw` needs `std.os.Libc` (0.0.29) | `pkg/vein/cable/wire.blood:107` |
   | 1 | `.clone()` on a type parameter without `std.Clone` | `pkg/vein/cable/pg/wire.blood:123` |
   | 1 | `cannot mutate through job because J may hold a read-only borrow` (0.0.26 `std.Storable` bounds) | `pkg/vein/job/worker.blood:135` |
   | 1 | `round_dp_with` gone (0.0.26) | `pkg/vein/view/numbers.blood:45` |

   `check` stops at these. Lint, tests, the generated apps' code (text inside `vein.gen`), `blood build --release` and acceptance have **not** been run. Expect a second layer of errors once these clear (Task 2's re-survey and each task's gates find them).
5. **`crypto` is a new dependency.** `package.lock` at 0.0.25 has no `crypto`. At 0.0.30 `sql.pg` and `tls.io` depend on it, and `sql.pg.Pooled`/`Open` need `crypto.Crypto`, a service with no default layer. So Vein's PostgreSQL code must name a `crypto` layer itself. Its only pure-Blood layer, `crypto.Unaudited`, is "Not for production" and capability-free; `tls.Unaudited` is labelled the same way. Design 5 does not list `crypto` (G5), so this goes to the owner (decision O1).
6. **Changes that do not touch Vein (checked):** the Clang 18 floor for arm64 (the Dockerfiles use `debian:trixie-slim`, whose clang is 19); `http.serve_file` 404s on dotfiles (Vein's own dot rule, `pkg/vein/web/pipeline/paths.blood:77`, already refuses them); `pub impl`/`priv impl`/`@sealed`/`blood daemon`/`blood map --smells` (0 uses); `sql.and_all` (unused); `http.Tls`/`http.ClientTls` (unused).
7. **Apps in the field:** from 0.0.30, `blood` refuses any checkout pinned below 0.0.30 (`OLDEST_CHECKOUT_PIN`). Every app made by Vein ≤ 0.7.0 (pinned 0.0.25), and the v0.7.0 install recipe, stop working on a fresh Blood unless `BLOOD_TOOLCHAIN=0.0.25` is exported. This is the same situation as ruling B11 at 0.0.25.

## Owner decisions (2027-01-01)

- **O1. `crypto` is approved.** The owner said "embrace the new dependency. We need to be at 0.0.30. add it to the approved list". Design 5's list and D6 (toolchain 0.0.30) are already updated on this branch. `tools/vein-check/table.blood` follows in Task 1. `crypto` arrives transitively through `sql.pg` and `tls.io`, and is a direct `Dep` wherever Vein provides `crypto.Crypto` (`vein.cable.pg`, generated PostgreSQL apps, `tools/vein-pg`, `tools/vein-accept`).
- **O2. TLS and crypto layers: as proposed.** `tls.Unaudited` and `crypto.Unaudited` at the roots of apps and tools that use PostgreSQL, Redis or SMTP; `tls.Disabled` where nothing needs TLS (loopback tests, SQLite-only apps). Under D2 this is the same unaudited pure-Blood TLS that ran implicitly before 0.0.27, now named.
- **O3. The release is `0.8.0`.** One minor step from 0.7.0 under semantic versioning, never more. `VEIN_VERSION` moves to `"0.8.0"` in Task 1, as B1 did in wave 3b, and apps pin the tag `v0.8.0`.

## Global Constraints

- Toolchain pin is exactly `0.0.30` in `workspace.blood`, `vein.gen.VEIN_TOOLCHAIN` (`pkg/vein/gen/new_app.blood:12`), `HOST_TOOLCHAIN` (`tools/vein-accept/steps.blood:350`), `examples/blog/Dockerfile`, `AGENTS.md` (Invariants), `plans/wp/briefs/COMMON.md:17` and `:19`, and work-packages section 9 (first line and line 30).
- Every command runs with `~/.blood/toolchains/v0.0.30` first on `PATH` and `BLOOD_DB` outside the checkout (ruling U8, U3/U11). `ls ~/.cache/blood/v1/ws | wc -l` is 13 before the first gate and must be 13 after the last one.
- The dependency graph and ceilings are exactly contracts 1; every change to them is also made in `vein.gen.package_graph()` (`pkg/vein/gen/graph.blood`, ruling P87). The first-party rows of `graph.blood` are compared with `blood pkg add <name>` output on 0.0.30.
- No `ffi`, no `allow_ffi`, no `unsafe`; no new dependency beyond `crypto` (O1).
- No trap reachable from request data.
- Commit by explicit paths; never `git add -A`; never push.
- Inner loop `blood test <path>`; at each task's end, `blood check` and `blood lint pkg apps tools examples` on the touched packages.

## Review Focus

1. **An app made by Vein 0.7.0, on a machine whose default Blood is 0.0.30.** `blood check` in it is refused. The upgrade guide (Task 9) must give commands that work as typed: export `BLOOD_TOOLCHAIN=0.0.25` to keep the old app building, or follow the listed manifest edits to move it to 0.0.30. Task 9 runs both against an app made by `vein new` from tag `v0.7.0`.
2. **A generated app talking to PostgreSQL with `sslmode=require`, to Redis over `rediss://`, or to SMTP with STARTTLS, under the layers O2 picks.** It must still connect: `tls.Disabled` fails closed with `tls.Error.Disabled`, so putting it in the wrong root breaks production silently until the first connection. Task 5 adds a test per adapter asserting that a TLS setting under the generated root reaches the handshake (not `Disabled`), and `tools/vein-pg` runs on PostgreSQL 15 and 19.
3. **`std.sys.Random.Fixed` returns the same bytes on every call.** Adding it to a `provide` whose code under test draws randomness twice (tokens, signed ids, blob keys) makes the two draws equal. Task 4 rule: add `Fixed` only where nothing in that scope drew from `std.sys.Random` before; where something did, provide what the enclosing scope already provided. Task 4's gate is the full test suite of each touched package, with the pass count unchanged from 0.0.25.
4. **SQLite now reports a missing table, column or index as `sql.Error.Usage`, not `NotFound`.** Vein does not match on schema `NotFound` (checked), but the user-facing message for `vein db migrate:status` on a fresh database, and for `vein.record` against a table that does not exist yet, may change wording. Task 7 adds a `vein.record` test asserting that the reply for a query on a missing table is `Error.Database(sql.Error.Usage)` with unchanged text from `vein.web.record.reply`.
5. **`blood lint` now runs `unwired_export` on `pkg/`.** Vein's code lives in `pkg/`, so new findings are likely, and `vein check`'s `ok: 0 lint findings` contract depends on lint staying clean. Task 8 runs `blood lint pkg apps tools examples` and fixes or justifies every finding, and re-checks the line format `vein check` parses.

---

### Task 1: Move the pin and the manifests

**Files:**
- Modify: `workspace.blood` (`toolchain: "0.0.30"`; each `Grant` gains `source: .Blood`; the `sql.sqlite → bsqlite` grant gains `.Random`)
- Modify: `package.blood` of `pkg/vein/{record,cache/db,mailbox,storage,cable,job,richtext}`: `sql.sqlite` `Dep` caps gain `.Random`, `test_caps` gains `.Random`
- Modify: `package.blood` of `pkg/vein/testing`, `tools/vein-inventory`, `examples/blog`: the `sql.sqlite` `Dep` and `caps` gain `.Random`
- Modify: `pkg/vein/cable/pg/package.blood` (add `Dep { name: "sql", source: .Blood, caps: [.Clock] }`); `tools/vein-inventory/package.blood` (add `pg`)
- Modify: `docs/design/2026-12-24-vein-contracts.md` section 1 (the `vein.testing` ceiling gains `.Random`; `vein.cable.pg` gains upstream `sql`), `pkg/vein/gen/graph.blood` (the same rows, plus first-party rows re-read from `blood pkg add` on 0.0.30: `sql.sqlite`/`bsqlite` `.Random`, `sql.pg` now depends on `crypto`)
- Modify: `tools/vein-check/table.blood` (`approved_first_party()` gains `"crypto"` after `"schedule"`, matching design 5's order) and `tools/vein-check/table_tests.blood` (test "crypto is an approved first-party package": `approved_first_party().contains("crypto")`; and a manifest naming `Dep { name: "crypto", source: .Blood, caps: [] }` passes the dependency check)
- Modify: `pkg/vein/gen/new_app.blood:7` (`VEIN_VERSION = "0.8.0"`, O3) and the tests and fixtures that hold `0.7.0`/`v0.7.0` as the current version (history stays, as in WP-UP25's ruling)
- Modify: `pkg/vein/gen/generators/editor_tests.blood:185,365`: compare with the literal `/vein/richtext/embeds` instead of `vein.richtext.EMBEDS_PATH`, because contracts 1 gives `vein.gen` no `vein.richtext` edge and 0.0.30 refuses the reference (ruling R3)
- Modify: the pin texts listed in Global Constraints; `BLOOD_INSTALLER_SHA256` from `tools/install/install.sh` at tag `v0.0.30`; goldens in `pkg/vein/gen/generators/deploy/files_tests.blood`; the probe manifests under `tools/vein-upstream/probes/*/package.blood` that hold a `Grant` (`source: .Blood`)

**Interfaces:**
- Produces: a workspace where `blood pkg update` succeeds under 0.0.30. Every later task branches from this commit.

- [ ] **Step 1:** Work on branch `up30` in `../vein-up30` (ledger ruling R1); the survey and this plan are already there.
- [ ] **Step 2:** Make the edits above. Commit the pin first and the manifests second (the pin has to move before `blood pkg update`).
- [ ] **Step 3:** Run `blood pkg update`. Expected: exit 0, with `+Random` printed for `sql.sqlite` and `bsqlite`, and `crypto` added. Commit `package.lock`.
- [ ] **Step 4:** Run `blood test pkg/vein/gen -k toolchain`. Expected: the pin tests pass ("the generator's toolchain is the workspace's pin"). `tools/vein-accept` cannot compile until Task 5 (ruling R4): set `HOST_TOOLCHAIN` and its test expectations, and leave running them to Task 5.
- [ ] **Step 5:** Run `blood test pkg/vein/gen -k graph`. Expected: the graph rows match contracts 1.
- [ ] **Step 6:** Run `blood test tools/vein-check` and `blood run vein_check.main`. Expected: PASS, including "crypto is an approved first-party package". The lockfile's `crypto` entry is not flagged.

### Task 2: Make `vein-upstream` survey 0.0.30 again, and re-survey

**Files:**
- Modify: `tools/vein-inventory/inventory.blood` (318 `yaml.Doc.parse`, 775 `round_dp`, 232/1001/1022 sqlite needs and `into_fd`, the `pg` uses, `needs { tls.Tls, crypto.Crypto }` where it touches `sql.pg`/`redis`)
- Modify: `tools/vein-upstream/symbols.blood` (194 `yaml.Doc.parse`, 520 `decimal.Decimal.round_dp`, and `tls.Tls`, `tls.Unaudited`, `tls.Disabled`, `crypto.Crypto`, `crypto.Unaudited`, `std.sys.Random.Fixed` as new tracked symbols); contracts 25 gets the same rows
- Modify: `tools/vein-upstream/probes/yaml_locale/probe.blood` (18, 23), and `facts.blood` (the S6a diagnostic becomes `expected comma, newline or }`)
- Modify: `tools/vein-upstream/survey.blood`: a derive whose capture is absent because the run failed is `Blocked`, not `Break`; the temporary workspace writes `Grant { ..., source: .Blood, ... }`; the grant-request parser reads 0.0.30's `dependency 'X' requires capability '.C', which exceeds package 'P' own caps/test_caps ceiling`
- Test: `tools/vein-upstream/survey_tests.blood`, `probes_tests.blood`

- [ ] **Step 1: Write the failing tests** in `survey_tests.blood`:
  - "a derive that could not be captured is blocked, not a break": `before` = any expansion, `after` = `blocked: pkg update: ...` → class `Blocked`.
  - "the survey's workspace grant names its source": the written manifest contains `Grant { via: ["a", "b"], source: .Blood, caps: [.Fs] }`.
  - "a 0.0.30 ceiling refusal becomes a capability finding": input `pkg: pkg/vein/cache/db/package.blood: dependency 'sql.sqlite' requires capability '.Random', which exceeds package 'vein.cache.db' own caps/test_caps ceiling` → one `Capability` finding with subject `vein.cache.db` and after `.Random`.
- [ ] **Step 2:** Run `blood test tools/vein-upstream`. Expected: the three new tests fail.
- [ ] **Step 3:** Implement the changes in the files above.
- [ ] **Step 4:** Run `blood test tools/vein-upstream tools/vein-inventory`. Expected: everything passes except "the pinned toolchain's baseline records every tracked symbol and every fact". That test waits for Task 9's baseline.
- [ ] **Step 5:** Run `blood run vein_upstream.main -- probes --toolchain 0.0.30`. Expected: exit 0.
- [ ] **Step 6:** Run `blood run vein_upstream.main -- survey --from plans/upstream/baseline-0.0.25.json --to 0.0.30`, then `impact`. Expected: no `Blocked` line except symbols new since the 0.0.25 baseline. Each `Break` and `Capability` finding maps to a task below. Add a task for any that does not (a lead ruling, recorded in `plans/wp/ledger.md`). Commit the survey output.

### Task 3: Renames and removed API

**Files:** Modify `pkg/vein/i18n/tables.blood:115` (`yaml.Doc.parse`), `pkg/vein/view/numbers.blood:45` (`amount.round_dp(2, .HalfAwayFromZero)`, after checking its signature with `blood show decimal.Decimal.round_dp`), `pkg/vein/zone/fixture_tests.blood` (`std.bytes.Writer` → `Vec<u8>`: `Vec.new<u8>()`, `push_u8` → `push`, drop `into_vec()`).

- [ ] **Step 1:** Run `blood test pkg/vein/i18n pkg/vein/view pkg/vein/zone`. Expected: load failures naming the three symbols.
- [ ] **Step 2:** Make the three edits.
- [ ] **Step 3:** Run the same command. Expected: PASS, with the same test count as on 0.0.25 (record the count from `release` under 0.0.25 first).
- [ ] **Step 4:** Commit the three files.

### Task 4: SQLite needs `std.sys.Random`

Split into 4a (`vein.record`, `vein.cache.db`, `vein.testing`), 4b (`vein.storage` with `media` and `conformance`, `vein.richtext`, `vein.mailbox`) and 4c (`vein.job` with `outbox`, `recurring` and `steps`, `vein.cable`, `examples/blog`). The three run in parallel.

**Rules (the same for all three):**
- In a test's `provide { ... sql.sqlite.Memory ... }` where neither the scope nor its callees held `std.sys.Random` before, add `std.sys.Random.Fixed` (Review Focus 3).
- A non-entry function that provides `sql.sqlite.Open` or `Memory` adds `std.sys.Random` to its `needs`. Its callers up to `main` then need it too (`std.sys.Host` provides it at `main`).
- `vein.testing`'s public helpers that provide `sql.sqlite.Memory` provide `std.sys.Random.Fixed` inside themselves, so the `needs` of app tests do not change (ruling to record: apps' test signatures stay as in 0.7.0).

- [ ] **Step 1:** Run `blood check` on the group. Expected: the errors of the compatibility table for these packages (record → 73, cache.db → 27, etc.).
- [ ] **Step 2:** Apply the rules.
- [ ] **Step 3:** Run `blood test <group>`. Expected: PASS, with the same counts as under 0.0.25 on `release`.
- [ ] **Step 4:** Commit by path.

### Task 5: TLS and crypto services (O1, O2)

**Files:** `pkg/vein/cache/redis/{store,wire}.blood`, `pkg/vein/cable/redis/{pubsub,wire}.blood`, `pkg/vein/mail/smtp/wire.blood`, `pkg/vein/cable/pg/{pubsub,wire}.blood` and their `package.blood` (add `Dep tls`, and `crypto` for cable.pg); `tools/vein-pg/*`; `tools/vein-accept/steps.blood`; contracts 1 and `graph.blood` rows for the new `tls`/`crypto` edges.

**Interfaces:**
- Produces: each adapter layer's header declares `needs { ..., tls.Tls }` (plus `crypto.Crypto` for `vein.cable.pg`). Roots provide O2's layers. The generator (Task 7) writes the same provides into generated `main.blood`.

- [ ] **Step 1: Write the failing tests** (Review Focus 2), one per adapter:
  - `vein.cache.redis`: "a rediss url under the app's TLS layer starts a handshake": with the O2 layer provided and a loopback listener that closes after the ClientHello, the error is a TLS handshake failure, not `tls.Error.Disabled`.
  - `vein.mail.smtp`: the same for STARTTLS against the scripted server in `wire_tests.blood`.
  - `vein.cable.pg`: covered by `tools/vein-pg` check `cable.pg.*` with `sslmode=require`.
- [ ] **Step 2:** Run `blood test` on those packages. Expected: they fail to check (`tls.Tls` not held).
- [ ] **Step 3:** Add the `needs` to layer headers and the provides at test and tool roots.
- [ ] **Step 3b:** Run `blood test tools/vein-accept -k toolchain` (moved here from Task 1, ruling R4). Expected: PASS.
- [ ] **Step 4:** Run `blood test` on the packages, then `blood run vein_pg.main` on PostgreSQL 15 and 19. Expected: PASS with unchanged counts.
- [ ] **Step 5:** Commit by path.

### Task 6: `vein.cable` and `vein.job` API changes

**Files:** `pkg/vein/cable/sockets.blood:340` (match `into_fd()`: on `.Err(d)`, `d.into_raw()` and close, then reply as for a failed adoption); `pkg/vein/cable/wire.blood:107` (`Wire.Live.prepare` takes a `std.os.Fd` handed over by `adopt` instead of `raw: i32`, with no `std.os.from_raw` and no `std.os.Libc`); `pkg/vein/cable/pg/wire.blood:123` (the clone bound); `pkg/vein/job/worker.blood:111` (`perform_one<J: std.Json + std.Storable>`, and the same bound on its callers).

- [ ] **Step 1: Write the failing test** in `pkg/vein/cable/sockets_tests.blood`: "a connection detached from a custom transport is refused, not adopted": a `DetachedConn` from a test transport gives `.None` from `adopt` and leaves no open descriptor.
- [ ] **Step 2:** Run `blood test pkg/vein/cable pkg/vein/job`. Expected: check errors at the four places, plus the new test failing.
- [ ] **Step 3:** Make the four fixes.
- [ ] **Step 4:** Run `blood test pkg/vein/cable pkg/vein/cable/pg pkg/vein/job` and `blood run vein_check.main`. Expected: PASS. The cable budget and protocol checks (W3-30, W5-13) are unchanged.
- [ ] **Step 5:** Commit by path.

### Task 7: Generators, the blog example, and acceptance

**Files:** `pkg/vein/gen/generators/app/manifest.blood:105` (writes `Grant { via: [...], source: .Blood, caps: [...] }`) and its tests (`app/api_tests.blood`, `app_tests.blood`, `mailer_tests.blood`); `tools/vein-release/plan.blood:192-195` and `plan_tests.blood:269`; the generators that write a `provide` of `sql.sqlite.*`, `sql.pg.*` or redis (`app/main_file.blood`, `app/site.blood`, `app/api.blood`, `app/storage_sweep.blood`, `session_trim.blood`, `mailer.blood`, `editor.blood`, `api_controller.blood`, and the `*_tests_file` generators): they write `std.sys.Random` needs, and O2's layers for PostgreSQL, Redis and SMTP; `examples/blog/*` (it must match the generators byte for byte wherever goldens say so); `apps/vein/manifest_tests.blood:72` fixture; `vein.record` test for Review Focus 4.

- [ ] **Step 1:** Run `blood test pkg/vein/gen apps/vein tools/vein-release`. Expected: golden and digest failures where the manifest and main text changed.
- [ ] **Step 2:** Update the generators and the example. Re-record the goldens and the API digests (list the old and new digests in the task report, as WP-UP25 did).
- [ ] **Step 3:** Add the test "a query on a missing table fails Database(Usage) and replies as before" in `pkg/vein/record`.
- [ ] **Step 4:** Run `blood test pkg/vein/gen apps/vein tools/vein-release examples/blog pkg/vein/record`. Expected: PASS.
- [ ] **Step 5:** Gate 8: generate an app per generator and build it with `blood build <app>.main --release`. Expected: every one builds (the UseUninit friction of WP-43a-wire must not return).
- [ ] **Step 6:** Run `blood run vein_accept.main` (SQLite and PostgreSQL). Expected: all steps pass.
- [ ] **Step 7:** Commit by path.

### Task 8: Lint, CLI contracts and the re-checks no table covers

**Files:** whatever `blood lint pkg apps tools examples` flags; `apps/vein/test_cmd.blood:4` (`VALUE_FLAGS`); `apps/vein/diagnostics.blood` if the line format moved; `pkg/vein/gen/reserved.blood` and `pkg/vein/template/source.blood` comments; `apps/vein/audit.blood` (`markup_scan`); `plans/bench/`.

- [ ] **Step 1:** Run `blood lint pkg apps tools examples`. Expected: 0 findings after fixes. `unwired_export` now applies to `pkg/` (Review Focus 5): fix each finding, or justify it in `blood-lint.json` with a ledger ruling.
- [ ] **Step 2:** Compare `blood test --help` on 0.0.25 and 0.0.30. Each new flag that takes a value joins `VALUE_FLAGS`; add a row to `test_cmd_tests.blood` for each.
- [ ] **Step 3:** In a scratch package, run `blood check` with an error and `blood lint` with a finding. Confirm `ok: 0 lint findings` and `path:line:col:` are unchanged, or update `diagnostics.blood` and `check_cmd_tests.blood`.
- [ ] **Step 4:** Reserved words: the 152-candidate scratch check under 0.0.25 and 0.0.30 (`sealed` is now reserved as an attribute, not a name; confirm). Re-date the comments.
- [ ] **Step 5:** `html` minting: `blood map 'html.*' --sig | grep 'html\.'` (and `md.*`, `http.*`) against contracts 5. `pkg/vein/html/upstream_tests.blood` 4 of 4.
- [ ] **Step 6:** Benchmarks: run the compare of `plans/bench/README.md` under 0.0.25 on `release` and under 0.0.30 on the branch. Record the four rows in the ledger, then re-record `plans/bench/blog.jsonl`.
- [ ] **Step 7:** Commit by path.

### Task 9: Records, documentation, site and release

**Files:** `plans/upstream/baseline-0.0.30.json` (`blood run vein_upstream.main -- baseline`); `docs/upgrading-blood.md` (the "Done for 0.0.30" paragraph; the Stores paragraph notes that 0.0.26 makes an explicit `BLOOD_DB` for another workspace exit 2; the `Grant` `source:` rule); `plans/upstream.md` (re-try each open friction entry on 0.0.30; the `pg` read deadline, issue 10933, included); `plans/wp/upgrade-0.7.0-to-0.8.0.md` and `release-notes-0.8.0.md`; `README.md` and `site/docs/installation/` (the version, and `BLOOD_TOOLCHAIN=0.0.25` for older apps); `site/` changelog; `plans/wp/ledger.md`, `HANDOVER.md`, `STATUS.md`, `STATE.md`; the Homebrew formula step in the release checklist.

- [ ] **Step 1:** Record the baseline. Run `blood test tools/vein-upstream`. Expected: PASS, including "the pinned toolchain's baseline records every tracked symbol and every fact".
- [ ] **Step 2:** Write the app upgrade guide: the `Grant` `source:`, `sql.sqlite` `.Random`, `crypto`/`tls` deps, the needs and provides in `main.blood`, and the `BLOOD_TOOLCHAIN=0.0.25` stopgap. Run it by hand on an app made by `vein new` from `v0.7.0` (Review Focus 1). Expected: after the guide, `blood check`, `blood lint` and `blood test` pass in the app under 0.0.30.
- [ ] **Step 3:** Update the site and README per `docs/website.md` ("Recording progress when a wave lands").
- [ ] **Step 4:** Commit by path.

### Task 10: Trunk gates and merge

- [ ] **Step 1:** Run `blood check`, `blood lint pkg apps tools examples`, `blood test`, `blood run vein_check.main` and `blood run vein_accept.main`. Expected: all exit 0. Confirm `ls ~/.cache/blood/v1/ws | wc -l` is unchanged.
- [ ] **Step 2:** Final review (most capable model) of the whole branch against this plan and the Review Focus.
- [ ] **Step 3:** Merge `--no-ff` into `release`, tag `v0.8.0`, and remove the worktrees `../vein-up30` and `../vein-up30-port` with their branches.
