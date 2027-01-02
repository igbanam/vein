# HANDOVER — Vein (append-only; newest at the bottom)

One bold-dated paragraph per event. Name heads, session ids, numbers, decisions.

**2026-12-24 (lead): day 0.** Design approved; wave 0 started on Blood 0.0.22; repository initialised; trunk branch `wave-0`.

## 2026-12-24 — wave 0 complete

- Merged on `wave-0`: workspace and package skeletons, vein-check, vendored Turbo 8.0.23 and Stimulus 3.2.2 (owner approved), 26 kept probes and the probe runner, language spikes S5–S11, the contract freeze of every package (seven parts), the walking skeleton (examples/blog), runtime spikes S3, S4, S6b, S9, and the upstream tool (tables, baseline 0.0.22, survey, impact, the 0.0.19→0.0.22 rehearsal).
- Trunk green at `ecdd299`: 172/172 tests, lint 0, vein-check 0, pending 278, probes match.
- `blood update`: 0.0.22 is current; no upgrade.
- Design changes made by wave 0 (in the specs and the ledger): the server root is an `http.Exchange` (S4); request state uses one layer per service over a shared visit (P31); a bundle cannot hold a parameterised layer, so tests list their layers (S6a); `sql.Table` cannot hold `std.time.Timestamp` (P32); markup and record failures bridge as designed (F15, F16).
- Waiting for the owner's go-ahead for wave 1 (D8).

## 2026-12-24 — final whole-branch review and fix wave

- Final review in three parts (seams, tooling, spikes): all "Yes with fixes"; one Critical (stale baseline) and 17 Important findings.
- Fix wave in three parallel areas, merged at `02f4aec`:
  - F1, product: `MasterKey.from_secret`/`seal`/`open` and kernel `key_ring` (P44, P54); `Tag.as_str` (P45); pending owners corrected; frozen files moved into the subfolders their WPs own (P46); `vein.record.Time` (P47); `Config.params` (P50); stale design passages; CSRF answers 422 (P52); S9 owner WP-38 (P53); spike READMEs.
  - F2, upstream tool: baseline re-recorded and guarded; pinned toolchain by default; grant refusals become Capability findings; changed refusal reasons and new first-party packages reported.
  - F3, gate: capability ceilings, workspace grants, keyed `std.hash`, mistyped scope exits 2, `verify` as a test dependency, OwnedTwice; COMMON.md upstream-symbol hand-off (P48).
- Trunk green at `02f4aec`: 239/239, lint 0, vein-check 0, pending 289, probes match (toolchain 0.0.22).
- Waiting for the owner's go-ahead for wave 1 (D8).

## 2026-12-24 — wave 0 checkpoint passed

- Owner: go-ahead for wave 1; wave 0 design changes confirmed.
- Owner: the base branch is `release` (versions are tags); `main` dropped. Wave 0 merged into `release` at `5981ff9` (239/239, lint 0, vein-check 0).
- Owner: worktrees are removed as soon as their work is accepted into the release line. All 24 wave 0 worktrees and their branches removed; `wave-0` deleted after merge.

## 2026-12-25 — wave 1 complete

- Merged on `wave-1`: vein.inflect, vein.crypto, vein.html, vein.mime, vein.dom (parser and sanitiser), vein.i18n, vein.zone, the kernel, vein.model, vein.cache, vein.gen plans, vein.template; vein-check rules for `Keys.Fixed` and reserved purposes; 175 upstream symbols tracked and the 0.0.22 baseline re-recorded.
- Security reviews found and fixed: a URL scheme closed by a literal colon after a hole, code-loading attributes accepting holes, a reserved-purpose oracle, two parser DoS paths (quadratic text join; size × depth implied ends) and a hash-flooding path, header-name injection, decoded words carrying CR/LF, sniff evasion, part swallowing with a ':' boundary, `class` UI redress.
- Seam changes this wave (lead rulings, contracts updated): P55 mac_matches, P56 MasterKey.wipe, P58 JobRef, P59 end_of_month/load_or_utc, W1-13 validate:/Errors.absorb (P60 superseded), W1-22 sign/encrypt fail above 1 MiB.
- Trunk green at `ccddec6`: 983/983, lint 0, vein-check 0, pending 186, probes match. `blood update`: 0.0.22 current.
- Waiting for the owner's go-ahead for wave 2a (D8); then `wave-1` merges into `release`.

## 2026-12-25 — wave 1 merged into release

- Owner: merge `wave-1` into `release`. Merged at `f7da17c`; gates on `release`: 983/983, lint 0, vein-check 0 (pending 186), probes match. `wave-1` deleted.
- Still open for the owner: go-ahead for wave 2a and confirmation of W1-16, W1-21, W1-22 and the zone symlink limit (STATE item 5).

## 2026-12-25 — wave 1 choices confirmed; wave 2a on hold

- Owner confirmed W1-16, W1-21, W1-22 and the zone symlink limit.
- Owner: hold wave 2a; the repository folder is being renamed (design D9). Nothing in the repository depends on the folder name; no worktrees exist.

## 2026-12-25 — repository folder renamed

- The owner moved the repository to `../vein` (design D9). `blood check` and `vein_check` pass there (pending 186). AGENTS.md, COMMON.md and STATE say so. Wave 2a stays on hold until the owner says.

## 2026-12-25 — wave 2a plan written

- The owner asked for the wave 2a plan. It is at `docs/superpowers/plans/2026-12-25-vein-wave-2a.md` (untracked): eighteen tasks, lead rulings P65 to P81, WP-20, WP-23 and WP-25 each in two parts, and the example app moved onto the real packages by hand as the wave's acceptance (WP-03b).
- Probed before writing: `sql.sqlite` resolves as a test dependency of `vein.record` and an in-memory database runs there (P66); upstream gives an app no peer address (P78); `serve` can read neither its arguments nor the environment (P81).
- Nothing is executed. Execution waits for the owner's review of the plan.

## 2026-12-25 — wave 2a executed; waiting for the owner checkpoint

- The owner approved the wave 2a plan and asked for execution (subagent-driven, lead-orchestrated). Pre-flight added P82 (`vein.job.perform_next`), P83 (`vein.model` edge for `vein.web.record`) and W2-4.
- All 17 tasks merged into `wave-2a` (WP-20a/20b/21 record, WP-22/23a/23b/24 web, WP-25a/25b view, WP-26 assets, WP-27 jobs, WP-28/29 mail, WP-2C bridge, WP-2B testing, WP-03b the example app on the real packages). Each had a task review, security-sensitive ones a second security review, and most one fix round; every merge verified on the trunk.
- Lead rulings W2-1 to W2-40 in the SDD ledger; seam changes made during execution: W2-21 (`Manifest.Embedded(Vec)`), W2-26 (`vein.html` edge), W2-30 (`run_jobs` needs), W2-32 (`finish_early`); contracts and design amended.
- Exit: upstream symbols (134 added) and the baseline re-recorded; fuzz and memory gates pass; `blood update`: 0.0.22 current. Final whole-branch review in four parts (no Critical), one fix wave in four parts, one scoped re-review (clean after a lead correction to `plans/upstream.md`).
- Trunk `wave-2a` at 29c21e3: check ok, lint 0, 1848/1848, pending 42, probes match. Not merged into `release`: waiting for the owner (D8).

## 2026-12-25 — wave 2a merged into release

- Owner checkpoint: "merge the wave". W2-34 (`Time.from_val` reads decimal text) kept for now; its concerns recorded as a TODO in STATE section 7.
- `wave-2a` merged into `release` with `--no-ff` at `5646226`; gates on `release`: check ok, lint 0, 1848/1848, pending 42, probes match. `wave-2a` deleted; no worktrees remain.
- Next: wave 2b (WP-2A generators, veincli, acceptance) when the owner says; hand-offs are on the WP-2A, WP-3A, WP-18 and WP-14a rows of `plans/STATUS.md`.

## 2026-12-25 — owner items O4, O6, O7

- O7 closed: no spend limit (the three-strong-agent cap, D10, still holds).
- O6: keep versions local for now (tags on `release`, no remote, nothing pushed).
- O4: the rich-text editor may be an existing JavaScript library, vendored; the lead proposes candidates with a recommendation when WP-41 starts. WebSocket and direct-upload scripts still open.

## 2026-12-25 — wave 2b plan written

- The owner said "you may also begin wave 2b". The plan is at `docs/superpowers/plans/2026-12-25-vein-wave-2b.md` (untracked): eleven tasks, lead rulings P84 to P91.
- Probed before writing: a generated app outside the Vein workspace cannot use a `.Path` dependency on 0.0.22; a `file://` Git source works with `BLOOD_PKG_ALLOW_LOCAL=1` and one `Grant` per indirect path (P85, P86, P87) — this changes design 9.16's `--vein-path` mechanism and needs the owner's confirmation.
- Nothing is executed. Execution waits for the owner's review of the plan.

## 2026-12-25 — wave 2b executed; waiting for the owner checkpoint

- Owner: "continue with the next wave"; created `github.com/igbanam/vein` ("people should not need a local checkout of vein or blood") and pushed `release` (68154de). Lead probe outside any workspace, no `BLOOD_PKG_ALLOW_LOCAL`: `vein.inflect` + `vein.web` from the GitHub URL at a commit lock (17 dependencies), check, test, run and build; one `Grant` per indirect path, none on a path ending at a direct dependency; a host package cannot build `veincli.main`. The plan was revised: P85 (`Source { Workspace, Git { url, pin }, Local }`, default GitHub at tag `v0.1.0`), P86 narrowed to `file://`, P89 (upstream `log` replaces the kernel log layer), P92 (no data folder), P93 (`veincli.run` + host-package install recipe), P94 (`vein new` locks), P95 (acceptance modes), P96 (decimal/date refused).
- Ten tasks merged into `wave-2b` (open, routes, app, api, model, scaffold, cli, build, accept, blog), each with a task review (security reviews for cli and build) and fix rounds where needed. Gate 8 (`tools/vein-accept`) is live: `vein new` → scaffold → migrate → check → test → build → serve `GET /posts` → SIGTERM, for a full and an `--api` app, outside the workspace, with `vein` itself built through the install recipe.
- Exit: Blood 0.0.23 was released; survey at `plans/upstream/0.0.22-0.0.23/` (26 findings, 7 breaks incl. `@derive(http.Api)` nesting under `<Service>.Http`); the upgrade is its own short wave after this checkpoint (W2B-12). Upstream symbols: 34 added, baseline 0.0.22 re-recorded. Final whole-branch review in three parts on the most capable model ("With fixes", 0 Critical); one fix wave in three parts (FX-A generators and `examples/blog`, FX-B `vein` and gate 8, FX-C documents, README, hand-offs); scoped re-review clean; W2B-13 parked.
- Trunk `wave-2b` at dcd0a5f: check ok, lint 0, 2719/2719, `vein_check` pending 35, probes match, gate 8 17/17. Exit gates at 858645e: fuzz 60 s over apps/vein, gen, web, vein-accept (≈1.5 M cases, 0 failures); memory gate passes (fuzz tapes refused, known limit).
- Not merged into `release`: waiting for the owner (D8, STATE item 8: merge, tag `v0.1.0` on the merge commit, push, published acceptance, build `vein` from the README recipe).

## 2026-12-25 — wave 2b released; wave 2c (Blood 0.0.23) executed, waiting for the owner checkpoint

- Owner: "merge, tag, and release, and run the paraphernalia, then create a new wave … to upgrade to 0.0.23". Local `release` already carried another session's website merge (0222edd); the owner chose to include it. `wave-2b` merged at 7497266 (verified: check ok, lint 0, 2719/2719, pending 35), tagged `v0.1.0`, `release` and the tag pushed. The README recipe built `vein` from GitHub at `v0.1.0`. The published acceptance passed 12/17 before this machine's default Blood flipped to 0.0.23, which refuses 0.0.22 pins; v0.1.0 then works only with `BLOOD_TOOLCHAIN=0.0.22` (checked at user level, 15/15). Owner: no README note; v0.2.0 makes it unnecessary.
- Wave 2c (trunk `wave-2c` in `../vein.worktrees/wave-2c`): Task 1 re-surveyed and classified (U4–U12; 25 findings), documents and probes first; Task 2 moved the pin to 0.0.23, renamed every derived path to `<Service>.Http.*` (code, generator text, goldens, examples/blog, site), bumped `vein` to 0.2.0, gave tool-spawned `blood` stores inside temp folders (U3, U11), recorded `baseline-0.0.23.json`; Task 3 final review (fable) "With fixes", one fix wave (Dockerfile installer pinned to the toolchain, install page, re-dating), scoped re-review clean.
- Trunk `wave-2c` on 0.0.23: check ok, lint 0, 2743/2743, pending 35, probes match, gate 8 17/17, no leaked `~/.cache/blood/v1/ws` entries. User-level: a v0.2.0 app with the default `blood` at 0.0.22 switches to its pin (15/15).
- Waiting for the owner (STATE item 10): merge `wave-2c`, tag `v0.2.0` on the merge, push, published acceptance with 0.0.23 first on PATH.

## 2026-12-26 — wave 2d (Blood's html through the gate) built and reviewed; waiting for the owner checkpoint

- Owner (2026-12-25): "also adopt the first party html from Blood". Wave 2d on trunk `wave-2d` (cut from `release` at 82c39e2): `html.Html` is the markup type, and `vein.html` stays as a gate in front of it (rulings H1–H20, W2D-1..6 in the ledger). `vein` is 0.3.0. Port in four steps (gate, then dom/richtext/mail and template/web/turbo in parallel, then view/testing/assets, then gen/`vein`/blog); `vein check`'s P61 scan became a markup scan with the `// vein:trusted <reason>` opt-out (H19, H20).
- Two security rounds on the gate found and closed four pre-existing `&`-split URL bypasses (W2D-3) and checked every `ping`/`srcset`/`imagesrcset` URL token; the last re-review was clean.
- Final review in two parts on the most capable model (A security, B the rest): both "With fixes", 0 Critical, no gate bypass found. Exit fix wave: code part (W2D-5: `vein.template` exposes its tags and the scan uses them; minors) and docs part (these records, design/contracts/site/README).
- Wave 3 plan approved by the owner (2026-12-26); it starts after wave 2 is done.
- Waiting for the owner (STATE item 11): merge `wave-2d`, tag `v0.3.0` on the merge, push, published acceptance with 0.0.23 first on PATH, build `vein` from the README recipe.

## 2026-12-26 — v0.3.0 released; wave 3 opens

- Owner: "Yes, release and start wave 3". `wave-2d` merged into `release` at e0cd314 (tree identical to the verified 57650e7); `v0.3.0` tagged on it and pushed. Published acceptance from GitHub 17/17 on 0.0.23; the README recipe built `vein 0.3.0`. STATE item 11 DONE.
- Trunk `wave-3` cut from `release` at e0cd314 in `../vein.worktrees/wave-3`. Plan: `docs/superpowers/plans/2026-12-26-vein-wave-3.md` (approved 2026-12-26). Next: pre-flight scan rulings, then Task 1 (spikes S12/S13, seams, documents, briefs).

## 2026-12-26 — wave 3 Task 1 (open the wave)

- Pre-flight scan done; lead rulings PF-0..PF-28 written into the plan header (they override task text). Task 1 cut into 1a, 1b, 1c (T1-split).
- 1a (merged 866fb5a): spike S12 PASS (22/22 recorded runs; the server tick reads and writes an adopted WebSocket without stalling the reactor) — WebSocket channels stay in v1, W3-31 not applied, Task 13 runs and applies W3-17/W3-28. Probe S13 PASS (nested `sql.Db` provide) — the outbox relay stays. Step 5 probes recorded; finding: `std.sys.Command` looks a bare name up on the parent's `PATH` (ruling W3-19a: `Previewer.Tools` resolves absolute paths itself).
- 1b (merged 91af453): seams of W3-1..32 (less W3-17/W3-28) as pending stubs; `tick_ms`, `health_path`, kernel arms, `VEIN_VERSION` 0.4.0, `vein-check` rules (raw strings, `.js` allow-list, `JsStyle`, `JsProtocol`, `ScriptOwner`) real. check ok, lint 0, 3003/3003, pending 63, gate 8 17/17.
- 1c (documents): ledger `## Wave 3 (lead)`; design, contracts and work-packages for wave 3 as built; STATE, STATUS (wave 3 rows with the parts of W3-2), `wp_map.yml` (per-file script owners, hand-over notes), COMMON "Wave 3 conventions"; `http.ConnId` added to `symbols()`, the inventory and the 0.0.23 baseline; the seventeen briefs (1c-briefs).
- Next: fan-out per the plan's schedule — Task 2 (WP-34a), Task 3 (WP-31), Task 6 (WP-35) first; at most three strong sessions.

## 2026-12-26 — wave 3 Task 20 (adapter layers in their own namespaces)

- Finding (spike S14): Blood 0.0.23 refuses, in a fetched package, any declaration outside `<pkg>`/`<pkg>.*`; workspace builds and gate 8 never saw it, so the six adapter layers were unusable from fetching apps. Owner decision F4: each layer is named after its service inside the adapter's own namespace (`vein.cache.db.Store`, `vein.cache.redis.Store`, `vein.mail.smtp.Delivery`, `vein.storage.s3.Blobs`, `vein.cable.pg.PubSub`, `vein.cable.redis.PubSub`); AGENTS.md amended.
- Task 20 merged into `wave-3` at 7abc38a (review Approved, no fix round; all 4,519, gate 8 21/21). New `vein check` rule `ForeignNamespace`; gate 8 fetch smoke (steps 4–6); the mailer stopgap is gone. Ledger "Task 20" has the detail and the hand-offs (Task 16: `mail.smtp.*` config keys; Task 18: P48 symbols and doc sweep; lead: `blobs.blood:15` doc text after Task 19).

## 2026-12-27 — wave 3 built and reviewed; waiting for the owner checkpoint

- The final whole-branch review (five parts on fable, base e0cd314, head 7129930) found 25 Important, 0 Critical, all "With fixes". The fix wave ran on disjoint file sets: FW-cable (per-message cursors, fair and bounded pump, confirmed stream on `Incoming`, the script reopens on a token change), FW-storage (PDF analysis bounded, failed stills recorded with a one-hour timeout expiry, upload-memory docs), FW-web (`vein.web.guard`, the upload cap, PostgreSQL cable, `vein ci` arrays, `builder.context`, `Edit.optional`, seeding with the key ring), FW-data (docs for the job, record and cache packages), FW-examples (`examples/blog` brought onto all of it; sign-in required for writes) and FW-notes (this part: release notes rewritten as ordered upgrade steps with Known limits, contracts and design, manual checks, ledger "Final review and fix wave — 2026-12-27", STATUS WP-FINAL, STATE item 14, P48 tail). Trunk `wave-3` was red by design at e143514 (the example's script checksums) until FW-examples merged; a scoped re-review of the whole fix wave comes next.
- Waiting for the owner (STATE item 14): run `plans/wp/manual-checks-0.4.0.md`; merge `wave-3` into `release` (`--no-ff`); tag `v0.4.0` on the merge; push; published acceptance with 0.0.23 first on PATH; build `vein` from the README recipe. Blood 0.0.24 is out: release on 0.0.23, then an upgrade wave. Known limits (release notes): upload bodies in memory, `trusted_proxies` unmatched, no clean-up of unattached blobs, PostgreSQL and MinIO unrun, unrevocable stream names.

## 2026-12-27 — owner checkpoint fixes (WP-STOP)

- The owner's manual checks found two things: step 0.2 of the checklist overwrote `examples/blog` with `vein new --force` (fixed in the checklist at 08f86c0; not a product defect), and Ctrl-C looked like a hang (the drain waits up to 5 s for a browser's spare sockets, in silence). WP-STOP (`w3/stop`): `serve`, the worker parent, `jobs work`, `jobs schedule` and `jobs relay` log `stopping` with the signal, and `serve` logs `stopped` with `drain_ms`. Stop-2 (a second Ctrl-C stops at once) did not ship: upstream reads no signal while draining (`plans/upstream.md`). Docs updated: contracts 12/18/log table, design 9.17, release notes, manual check 13. Parked: `vein dev` exits while its server drains unseen (WP-43). Ledger "Owner checkpoint fixes".

## 2026-12-27 — owner checkpoint fixes (WP-DRAIN, MinIO attempt)

- The owner answered "yes to all" to the five open items. WP-DRAIN (`w3/drain`, note `plans/wp/WP-DRAIN.md`): the drain is a setting, `web.drain_ms` (default 5000, at most ten minutes), in generated apps (full and `--api`) and the example; they set 1000 in `[development]`, so a stop with a browser open takes about a second; production and `drain_timeout: 5` are unchanged. Real runs: development 1.01 s, production 5.01 s. Docs: contracts 12/22, design 9.17, release notes (what's new, upgrade step 8, known limits), manual check 13 (now `up to 1 s`). The MinIO run was allowed and blocked (`quay.io/minio/minio` answers 401; nothing substituted; the runner is in `plans/wp/WP-33.md`); owner decision open (STATE §6 item 12). The release waits for the owner to say the manual checks are done. Ledger "Owner checkpoint fixes".

## 2026-12-27 — the real S3 run; release candidate; the owner's go-ahead

- The owner: the manual checks are done, and MinIO may be used. The S3 run went against MinIO built from source (`github.com/minio/minio` at `7aac2a2c5b7c`, `CGO_ENABLED=0`, loopback, ruling minio-5): checks 1 to 8 pass, no defect, no code change; the runner and the steps to repeat it are in `plans/wp/WP-33.md`. STATE §6 item 12 is DONE. AWS S3 itself is unverified (release notes, known limits).
- Release candidate: `wave-3` at a1e3c18 is verified green with the head pinned (5459/5459, the example's 210/210, lint 0, pending 0, probes, fuzz for gen and apps, scrubbed release 2680 passed with 60 fuzz tests refused, gate 8 26/26). The commits after it change documents only; the lead re-runs check, lint, `vein_check` and the S3 package's tests on the final head.
- Next, by the lead on the owner's go-ahead (STATE §6 item 14): merge `wave-3` into `release` (`--no-ff`), tag `v0.4.0` on that merge commit, push the branch and the tag, run the published acceptance, build `vein` from the README recipe. Then the Blood 0.0.24 upgrade wave.

## 2026-12-27 — v0.4.0 released

- `wave-3` merged into `release` at 266890e, `v0.4.0` tagged on it, both pushed; published acceptance 26/26 from GitHub; the README recipe (with `tag: "v0.4.0"`) built `vein 0.4.0`. STATE §6 item 14 is DONE.
- A miss found by the last step: the README at the tag still names `v0.3.0`. It is corrected on `release` in a commit after the tag; the tag is not moved. Open for the owner (STATE §6 item 15): leave it, or cut `v0.4.1`. The site's recipe (another session's branch) still pins `v0.3.0`.
- Left to do: remove the `wave-3` worktree and branch once the owner's untracked `examples/vlog` there is moved; delete the SDD workspace. Next wave: the Blood 0.0.24 upgrade.
- Later the same day, on the owner's answers: the README commit 7888967 is pushed and tagged `v0.4.1` (documentation only: the code is `v0.4.0`'s, `vein about` prints `vein 0.4.0`, the recipe installs `v0.4.0`; `v0.4.0` not moved). The `wave-3` worktree and branch are removed and `examples/vlog` deleted, as the owner said. STATE §6 item 15 is DONE. No wave is in flight; the next is the Blood 0.0.24 upgrade. Open for the owner (STATE §6 item 16): the site in `site/` still shows the `v0.3.0` recipe and ends at wave 2d (an earlier line here called it "another session's branch"; it is the `site/` folder on `release`).

## 2026-12-27 — the site for v0.4.0, published

- The owner asked for the site to be updated and set a standing rule (now in `AGENTS.md`): the site and the README say truthfully what is in Vein today AND sell what Vein is being built to be; a branch that changes what a user sees updates both; a wave's exit runs "Recording progress when a wave lands" in `docs/website.md`.
- Done on trunk `site-0.4.0` and merged into `release` on the owner's "publish": 24 docs pages (17 corrected, 7 new), the landing page's promise pass, the README, the guide. STATE §6 item 16 is DONE; ledger "The site for v0.4.0"; note `plans/wp/WP-SITE.md`.
- Lesson for the next wave's plan: the site, the README and the install recipe are deliverables of every wave, with their own task and review; wave 3 had none and shipped a tag whose README and site named `v0.3.0`.
- Next: the Blood 0.0.24 upgrade wave (plan to be drafted for the owner's approval).

## 2026-12-27 — wave 3b (Blood 0.0.25, `vein` 0.5.0) built, reviewed and released as `v0.5.0`

- Owner: "blood is at 0.0.25; upgrade to that instead" (0.0.24 is skipped). Wave 3b on trunk `wave-3b` (cut from `release` at 1add669) followed `docs/upgrading-blood.md`. The survey gave 16 findings, 7 Break and 9 Convention, 0 blocked, no flipped fact, no overtaken stand-in. One of them needed code: `markup_step` in `apps/vein/check_cmd.blood` took an owned part from a borrowed value, and now lends its findings to `print_findings`. Two were tests of the pin, two only a re-recorded baseline; the Convention findings changed no code. The pin is `0.0.25` and `vein` is 0.5.0 (B1). `blood rewrite` had nothing to apply (B9).
- Ruling B13: settings lists still merge item by item on 0.0.25 (Vein flattens TOML itself; upstream's `config` change does not reach it); the plan had expected "replaces". The difference from upstream is on the WP-43 row as a decision to take (D6).
- What users read (B3) was its own task with its own review: release notes, the README, the site. The upgrade steps were run on two real apps made by the released v0.4.0 tool (SQLite and PostgreSQL), and First Pulse was run again end to end on 0.5.0. Real Docker runs on Linux arm64 with Blood 0.0.25 (`plans/wp/WP-39.md`): build, 112 tests, `serve --prepare`, `/up`, the host guard, non-root, a clean stop, and an API app.
- The lead's browser pass (B4; Chromium) on the example built on 0.0.25 passed, with four findings, none fixed in this wave and all on the WP-43 row: a PNG file over about 16 MiB cannot be shown; Turbo's progress-bar style is refused by the app's Content-Security-Policy (one console error per page load); a second `blood` command in a later image layer fails on 0.0.25; a new app has no favicon. The first three are known limits in what users read.
- Final review in two parts on the most capable model (head 2be0735): no Critical, the port's code ready; part 1 had 2 Important and 7 Minor, part 2 had 1 Important and 10 Minor, all documents, records or comments. One fix wave (the lead's 20278a6 and `w3b/fix`). Found by it: on 0.0.25 a variable named `provide` or `try` can be read, which 0.0.23 refused, so the reason given for keeping those two words in `pkg/vein/gen/reserved.blood` no longer holds for them. Ruled (fr-reserved, ledger "Final review (2026-12-27)"): both stay reserved for 0.5.0; the comment in `pkg/vein/gen/reserved.blood` says what 0.0.25 does; dropping them is WP-43's. A scoped re-review of the fix wave (2be0735..c2a2c35) found three wording points; two were corrected, and the third (that comment says "`is` is still refused" where it is refused only when it follows an expression at the start of a line) is left for WP-43, which corrects the comment either way.
- Gates as last run, all on Blood 0.0.25. The trunk at d517eab, head pinned: check ok, lint 0, 5,469 of 5,469, pending 0, the example's 213 of 213, probes match, gate 8 26 of 26, cache 4 to 4. The port before it: fuzz 60 s 92 of 92 (2 native properties skipped), scrubbed release 2,683 passed and 60 fuzz tests refused. The docs task's head: 5,470 of 5,470. The fix wave's head: check ok, lint 0, `vein_check` exit 0 with pending 0, `pkg/vein/gen` 816 of 816, the example's 214 of 214, `pkg/vein/template` 102 of 102. The full suite and gate 8 on the final head are the verifier's run after the fix wave.
- Where the records are: ledger "Wave 3b (Blood 0.0.25 upgrade, lead)" (B1 to B18 and the later rulings, ending with "Final review (2026-12-27)"); `plans/wp/release-notes-0.5.0.md`; `plans/wp/browser-checks-0.5.0.md`; `plans/wp/WP-39.md` ("Real runs on Blood 0.0.25"); `plans/upstream.md` ("Re-tried on Blood 0.0.25": 33 entries, none fixed by 0.0.25).
- Traps for the next lead:
  - B11: a 0.0.25 `blood` refuses a checkout pinned 0.0.23 ("older than the minimum allowed checkout pin 0.0.24", exit 2). A worktree of an old tag, or of `release` before this merge, needs `~/.blood/toolchains/v0.0.23` first on `PATH`.
  - An upgraded app is refused while `BLOOD_TOOLCHAIN=0.0.23` (the stop-gap for 0.4.x) is still exported; unset it first.
  - The site's stylesheets are cached for hours (four in a visitor's browser, about ten minutes at the cache); a new element must look right under the old stylesheet, and a deploy is checked with a query string (`docs/website.md`).
  - Look at screenshots, not only measurements: a note laid out in two columns passed every measured check.
- The owner's checkpoint (STATE §6 item 17) is DONE (2026-12-27): `release` 7dfeb7b (the merge), ed8787e (the changelog's merge id) with the tag `v0.5.0` on it, one atomic push; the release candidate c2a2c35 green on 0.0.25 (5,470 of 5,470, gate 8 26 of 26, the scrubbed run 3,994 passed and 77 tape tests refused); a scoped re-review of the fix wave clean after two wording corrections (05a1a8f); published acceptance 26/26 at the tag; the README recipe builds `vein 0.5.0` from GitHub; the site is live for v0.5.0; the worktrees `wave-3b` and `verify` are removed (the next wave makes its own verify worktree; its store is rebuilt on first use).
- Next: wave 4 (WP-40 to WP-44, with WP-3A); its plan is to be drafted for the owner's approval. WP-43 carries what wave 3b found (STATUS).

## 2026-12-28 — wave 4 paused mid-wave (owner: "pause work and record state")

- No session is running. Nothing of wave 4 is pushed: `release` = `origin/release` = 75b27e0 (`v0.5.0`).
- Trunk `wave-4` at 20f7f72: merged Tasks 1 to 8, 6a, 6b, 7b, 10, 12, Task 9's security audit and its fix wave part 1 (169b8eb); records pass 3 part one (dfe6035, 20f7f72). Last verified trunk: 06657f6 (6,708 tests, lint 0, pending 0, the example's 214, gate 8 33 ok and 46 PostgreSQL steps blocked without `--postgres-url`; 79 of 79 with it on PostgreSQL 19.0 and 15.20 in Task 6b). 169b8eb and 20f7f72 are not verified yet.
- Open branches (clean worktrees under `../vein.worktrees/`): `w4/wp-43c-2` at 81425fb (Task 9's fix wave part 2: the web pipeline and generator fixes; round 1 re-reviewed clean, round 2 not yet re-reviewed); `w4/wp-42b` at d2e5208 (Task 11, the package READMEs and the skill; four READMEs are drafts waiting for part 2's merge; not reviewed).
- The audit (three auditors, two passes for two of them): Critical 0; Important 4 (forwarded-header lines; a channel's broadcast reaching Turbo pages; a PostgreSQL app's URL as plain text; a channel filling the cable table) plus Task 6b's finding that a hung PostgreSQL stalls a worker; Minor 25. Ruled and fixed, except the hang: Blood 0.0.25's `pg` has no read deadline, so it ships as a known limit (L-db-hang-limit), with an upstream issue drafted for the owner to file or not.
- Fable 5.2 has no usage credits until 2027-01-01: its roles (security reviews, auditors, final review) run on opus (L-no-fable). The account's 5-hour limit stopped the wave four times on 2026-12-28; resume at most two strong sessions at once.
- Where the full state and the resume order are: the lead's wave ledger `.superpowers/sdd/2026-12-27-vein-wave-4/progress.md`, entry "PAUSE STATE" (git-ignored; on this machine only); the durable records `plans/wp/ledger.md` "Wave 4 (lead)", `plans/STATUS.md`, `plans/wp/STATE.md`.
- Owner, the same evening: the `pg` read-deadline issue is filed upstream as https://github.com/anomalyco/blood/issues/10933 (its link goes into `plans/upstream.md` and the known-limit text); every review role (task reviews, re-reviews, security reviews, the final review) runs on Sonnet, and the implementers stay on Opus (ruling L-review-sonnet, replacing L-no-fable).
- Resume order: re-review part 2's round 2 and merge it; verify the trunk (with gate 8 on a real PostgreSQL once); finish, review and merge Task 11; records pass 3 part two; Task 13 (the example, the site, the README, release notes 0.6.0, upgrade steps on real v0.5.0 apps); Task 14 (the exit and the owner's checkpoint for `v0.6.0`).

## 2026-12-29 — wave 4 built and reviewed; waiting for the owner's checkpoint

- What shipped on trunk `wave-4` (`vein` 0.6.0, Blood 0.0.25), every task merged: inbound mail (`vein.mailbox`, `vein generate mailbox`, the relay as its own process root); rich text (`vein.richtext`, `vein.dom.sanitize_embeds`, the `rich_text` field kind); PostgreSQL proved on real servers 19 and 15 (`tools/vein-pg`, gate 8's 46 PostgreSQL steps); clean-up and retention wired into generated apps; the routed fixes and the security audit's two fix parts; benchmarks and fuzzing; a README for every package and tool and the agent skill; release tooling for three archives; `examples/blog` regenerated with a rich-text body and comments by mail; the site, the README, release notes 0.6.0 and the 0.5.0 → 0.6.0 upgrade steps as run on two real v0.5.0 apps. Last merges: Task 11 0cab1dd, 13b b738d1d, p48 eb671a2, 13a fc5cde4, p48 tail d2c7c30, 13c 0fee4f2, the browser pass 4b9ce5f, FW-code 188ff11, FW-docs a40b05a, the bench 7a8c6bf, 72b1fb3, 67ce211.
- The final review in four parts on sonnet (75b27e0..0fee4f2): all With fixes, Critical 0; Important 2 (generators), 1 (PostgreSQL), 1 (hardening: the provisional bench) and 4 (documents). The browser pass (Chromium, by a dispatched session) found three things. One fix wave in two parts, both re-reviews Approved.
- The rulings that matter: L-db-hang-scope (a hung PostgreSQL stops every process that queries it, not only the web worker; the connect bound only for a server that refuses or closes connections; anomalyco/blood#10933); L-lock-wait (no `lock_timeout`; the waits stated); L-fw-skip-lines and L-fw-mailbox-test (a generated mailbox works for `*@*`, skip lines paste as printed); L-fw-env-list (an indexed environment key still merges into a list; stated, not changed); L-fw-glibc (the Linux archives are built on Debian 13; the floor is measured at the artefact step); L-fw-cable-anon (the token-less socket after sign-out is stated, the script unchanged); L-upgrade-as-run (the upgrade page holds only steps that ran); L-scan-names (every name a scan matches as text is tracked upstream); L-release-order-2 (below); 13a-cover-replace and 13a-mail-comment (the example's cover and mailed comments; `From` is the sender's word).
- Gates as last run, the release candidate 67ce211 with the head pinned: fetch 24; check ok; 7,039 tests (`pkg` 5,239, `apps` 775, `tools` 1,025), all passing; lint 0; `vein_check` pending 0; the example's 387; probes match; fuzz 60 s a test on 14 folders, 0 failed; scrubbed release `pkg/vein` 5,114 passed, 0 failed, 125 tape tests refused, `apps/vein` 764, 0, 11; `blood bench --compare` exit 0 (one `wall_suspect` cleared after 3 passes); `vein_pg` 50 of 50 and gate 8 79 of 79 on fresh PostgreSQL 19.0 and 15.20; containers removed; cache 7 → 5.
- Where the records are: ledger "Wave 4 (lead)", from "Task 11" to "Records pass 4, the exit" (with "Final review and fix wave (2026-12-29)" and "Carried past v0.6.0"); STATUS rows WP-42, WP-3A, WP-42b, WP-4-read and WP-4-exit; STATE §6 item 19 and §7; `plans/wp/release-notes-0.6.0.md`; `plans/wp/upgrade-0.5.0-to-0.6.0.md`; `plans/wp/browser-checks-0.6.0.md`; the notes `plans/wp/WP-4-read-app.md`, `WP-4-read-site.md`, `WP-4-read-land.md`; the lead's log `.superpowers/sdd/2026-12-27-vein-wave-4/progress.md` and `fw-common.md` (git-ignored; this machine only).
- Traps for the next lead:
  - A second lead context: the owner's "continue" opened one at 01:41 while the original lead was still running (it is not a `claude` process, so a process check misses it); it stood down at 02:13 having dispatched nothing. Before acting, check whether another lead is live. At 11:20, on the owner's word, the original lead (ses_d413c9660ffe2NjDhEKo2xFupS) and its 13c implementer were interrupted and the wave taken over; a new lead cannot resume the old lead's sessions (they are not its children), so every dispatch after a takeover is a fresh session.
  - `blood test --fuzz 60s` is per fuzz test, not per run: about two hours for the 115 fuzz tests of the RC.
  - `blood bench --save` APPENDS a record to the file; remove `plans/bench/blog.jsonl` before recording (`plans/bench/README.md`).
  - A `blood` command without `--db <worktree>/.blood/store` in a worktree (`vein build` included) adds an entry to `~/.cache/blood/v1/ws`; count Vein's entries before and after, and remove what a run added. Other projects on this machine add and remove their own.
  - The scrubbed runs' summary line has no `ok` prefix: a grep for `ok` misses it; read the counts.
  - The release order is not v0.5.0's: build the archives from the tag, push the tag alone, create the GitHub release with the three archives and `SHA256SUMS` at once, then push `release` (L-release-order-2; STATE §6 item 19).
- Next: the owner's checkpoint (STATE §6 item 19).
- After the records (lead, 2026-12-29 15:22): FW-text merged at 85cdc2b (three generated texts made true, ruling L-fw-text; the Linux archives need glibc 2.34 or newer, measured on the RC's binaries); the RC artefacts built and tried for all three targets at 67ce211. The final head 53fd194 verified: check ok, 7,039 of 7,039, lint 0, pending 0, the example 387, gate 8 every step that ran passed (46 PostgreSQL steps blocked without a server; with one, 79 of 79 on 19.0 and 15.20 at 67ce211, which differs from the head by generator text and records only). The checkpoint is STATE §6 item 19.

## 2026-12-29 — v0.6.0 released

- The owner's go-ahead (a thumbs-up) for STATE §6 item 19, run in its order (ruling L-release-order-2): `wave-4` merged into `release` at 94b9039; f846593 names the merge in the changelog and makes design 9.16 true; annotated tag `v0.6.0` on f846593; the three archives built from a clean checkout of the tag (stamp `build f84659361fc3 <target>`, glibc 2.34 at most on Linux); the tag pushed alone; the GitHub Release created with the three archives and `SHA256SUMS` at once (the repository's first); then `release` pushed. No moment had the site live with downloads answering 404.
- Proven after the push: Pages deployed and the live pages show v0.6.0; the published acceptance at the tag (every step that ran passed; PostgreSQL steps blocked without a server, 79/79 on 19 and 15 at the RC); the install page's download commands as written (sum `OK`, no quarantine); the README's source recipe with the default `blood`; a new app made by the downloaded `vein`, after `vein build`, built its generated Dockerfile unchanged with Vein fetched from the tag inside the image, and `/up` answered 200.
- Trap: the generated Dockerfile copies `gen/`, which `vein build` writes; `docker build` on an app that was never built fails at `COPY gen gen` (as the Dockerfile's line 4 and the app's README say).
- The worktrees `wave-4` and `verify` and the branch `wave-4` are removed. No wave is in flight. Next: the owner names the next wave; the items carried past v0.6.0 are in STATE §7 and the ledger's "Carried past v0.6.0".

## 2026-12-30 — wave 5 built and reviewed; waiting for the owner's checkpoint

- What shipped on trunk `wave-5` (`vein` 0.7.0, Blood 0.0.25), every task merged: the Lexxy rich-text editor (vendored from its gem, owner-approved checksums, embedded in `vein.gen`, installed lazily with an app's first `rich_text` field or by `vein generate editor`); `vein.dom.retag` and `vein.richtext`'s `from_editor`/`to_editor`/`embed_answer` with tables and code blocks in the stored policy; the upload stand-in `vein_editor_upload.js` (the third Vein-authored script) speaking Vein's direct-upload protocol; `vein.view.rich_text_editor` with the upload-URL guard; `img-src 'self' blob:` only for editor apps; the embed route in the generated `Site.Web` (CSRF, 60/hour, 200/404/413/422/429/500); `vein.testing` reading `<lexxy-editor>`; `examples/blog` on the editor; gate 8's editor steps; the site, README, skill and package READMEs. Captions on embedded files are not kept (W5-12, a known limit).
- The spike (Task 0) settled the facts in Chromium, Firefox and WebKit and amended the plan (W5-15). The final review in four parts on sonnet: 3 Ready, 1 With fixes, Critical 0; one fix wave merged at 396d035, both scoped re-reviews clean. The browser pass (`plans/wp/browser-checks-0.7.0.md`) ran all seven checks in Chromium, Firefox and WebKit on a fresh generated app; it found the editor missing `class="lexxy-content"` (content styles absent while editing), fixed in the fix wave and re-checked on the fixed build (checks 1–3; no added policy reports).
- Gates at the release candidate 396d035, head pinned: fetch 24; check ok; 7,777 tests (`pkg` 5,443, `apps` 786, `tools` 1,144, blog 404), 0 failed and 0 refused; lint 0; `vein_check` pending 0; probes match; fuzz 60 s on the 13 folders wave 5 touched, 0 failed; scrubbed release `pkg/vein` 5,316 passed, 0 failed, 127 refused and `apps/vein` 775, 0, 11; bench compare exit 0; `vein_pg` 49 ok + 1 skipped on PostgreSQL 19.0 and 15.20; gate 8 82/82 on 15.20. Its one red step (PG19 cable broadcast, 3/7 across the RC and re-runs, not load-explained) was diagnosed as a pre-existing race in gate 8 itself (v0.6.0 on PG19: 2/7): the gate published before the app's first tick fixed the stream's start cursor. Fixed in gate and test code only (8325831; PG19 7/7, forced losing order 3/3), merged at c449554; the same window for a real page is now a documented known limit (L5-stream-window). Archives for measurement built at 396d035, each carrying `LICENSE-lexxy` and `NOTICES-lexxy`; the uploaded ones are rebuilt from the tag.
- Where the records are: ledger "Wave 5 (lead)", Tasks 0–9 and "Exit"; STATUS rows WP-5-spike, WP-5-open, WP-50 to WP-55, WP-5-read, WP-5-exit; STATE §6 item 20 and §7 ("Carried past v0.7.0"); `plans/wp/release-notes-0.7.0.md`; `plans/wp/upgrade-0.6.0-to-0.7.0.md`; `plans/wp/browser-checks-0.7.0.md`.
- Traps for the next lead:
  - `vein.testing`'s browser submits a `<lexxy-editor>`'s initial `value`; a live Lexxy submits its current value. They agree when nothing was typed.
  - The site's "released build" wording for the browser re-run holds only while no code changes after a96b160; the RC check verified that (only `tools/vein-accept/live.blood` changed since, test code).
  - A Lexxy upgrade changes the vendored file and its checksum line: four `tools/vein-check` tests fail until the embedded and example copies follow, and the surface check (W5-13) runs as tests, not in `vein_check.main`.
  - `blood test` reports a test that does not compile as refused with failed=0; read the refused count.
- Next: the owner's checkpoint (STATE §6 item 20).

## 2026-12-30 — v0.7.0 released

- The owner's go-ahead ("go ahead") for STATE §6 item 20, run in its order (ruling L-release-order-2): `release` fast-forwarded to origin's badge commits (8104303); `wave-5` merged into `release` at 767ea47 (`--no-ff`); a8dd294 names the merge in the changelog; annotated tag `v0.7.0` on a8dd294; the three archives built from a clean checkout of the tag (every step passed; macOS `vein about` stamps `build a8dd2949880d macos-arm64`); the tag pushed alone; `gh release create v0.7.0 --verify-tag` with the three archives and `SHA256SUMS` at once; then `release` pushed (8104303..a8dd294); Pages run 52812534097 succeeded and the live pages show v0.7.0 (the changelog names merge 767ea47).
- Proven after the push: the published acceptance at the tag (every step that ran passed; PostgreSQL steps blocked without a server); the install page's download commands as written (sum `OK`, no quarantine attribute, the stamp); the README's source recipe at the tag (11 verified dependencies, `vein about` prints `vein 0.7.0`); a new app made by the downloaded `vein` with a `rich_text` scaffold, built unchanged as a Docker image, ran `serve --prepare` (5 migrations) in production and answered `/up` 200.
- Still unproven: Linux x86-64 outside emulation; a PostgreSQL app's image fetching Vein from its tag; `kamal setup`; AWS S3 itself; SMTP STARTTLS and implicit TLS; Safari and a screen reader (Firefox and WebKit ran in the browser pass).
- The `wave-5` and `verify` worktrees and the `wave-5` branch are removed. No wave is in flight. Next: the owner names the next wave; the items carried past v0.7.0 are in STATE §7 and the ledger's "Carried past v0.7.0".

## 2027-01-01 — the port to Blood 0.0.30 (`vein` 0.8.0, wave 5b): Tasks 1 to 9 built; Task 10 next

- What is on branch `up30` (worktree `../vein-up30`, from `release` da960fe): the pin 0.0.30 and `vein` 0.8.0; every grant names its source; `crypto` approved and `tls.Unaudited`/`crypto.Unaudited` at the roots of apps and tools that speak TLS (O1, O2); `std.sys.Random` for SQLite everywhere; `vein.cable.Sockets.lodge`/`lend` (R11); generated apps with the two new anchors `// vein:host-layers` and `// vein:run-needs`; lint 0 on 0.0.30's wider rules; the 0.0.30 baseline; the release notes, the upgrade as run, `docs/upgrading-blood.md`, the friction re-try, README, site and skill.
- Measured on 0.0.30 (the tasks' reports, SDD ledger `.superpowers/sdd/upgrade-0.0.30/`): the package counts equal 0.0.25's or exceed them by new tests; gate 8's eight apps build `--release`; `vein_accept` 82 of 82 on PostgreSQL 19 and 15; `vein_pg` 50 of 50 on both; bench compare exit 0 under both toolchains, `blog.jsonl` re-recorded; an app made by the released v0.7.0 tool moves with the written steps (168, 166, 230 and 123 tests pass).
- Where the records are: ledger "Port to Blood 0.0.30, Vein 0.8.0 (wave 5b, lead)" and the S6a line beside ruling 216; STATUS WP-UP30-port, WP-UP30-read, WP-UP30-exit; STATE §1, §2 and §6 item 21 (the release order, the Homebrew formula in it); `plans/wp/release-notes-0.8.0.md`; `plans/wp/upgrade-0.7.0-to-0.8.0.md`; `plans/upstream.md` "Re-tried on Blood 0.0.30".
- Traps for the next lead:
  - Blood 0.0.30 refuses a checkout pinned below 0.0.30: on `release` before the merge, put `~/.blood/toolchains/v0.0.25` first on `PATH`; on `up30`, 0.0.30. An exported `BLOOD_TOOLCHAIN=0.0.25` breaks every 0.0.30 manifest ("Grant has no field 'source'").
  - From 0.0.26 an explicit `BLOOD_DB` bound to another workspace exits 2: every workspace (each scratch app included) needs a store of its own.
  - Gate 5 on 0.0.30: a scrubbed release ran a standalone package's tape tests (8 of 8) where 0.0.25 refused them all; expect the scrubbed runs' refused counts to move, and read them rather than compare with 0.7.0's 127.
  - `sql.sqlite.Open` provided in a non-entry function without `std.sys.Random` is refused with a message that names the wrong fix ("declare `needs { sql.sqlite.Sqlite, sql.Db }`"); the fix is `std.sys.Random` in `needs`.
  - Port 3000 on this machine is held by another project's Ruby server; `vein dev` in a scratch app may report "Address already in use" and still serve on 127.0.0.1.
- Next: Task 10 (final gates and review), then the owner's checkpoint (STATE §6 item 21).

## 2027-01-02 — v0.8.0 released (wave 5b, Blood 0.0.30)

- Owner: fix every deferred minor and the empty-migration failure, then merge; push `release`; tag, release and update every distribution channel.
- Before the merge: minors A (survey tool), B (code, tests, docs) and the empty-migration fix (R18 supersedes W2B-3: a migration that runs no statement is skipped, not recorded, and stays pending) merged into `up30` (109a241, 94e8673, 917a09a); gates green (7,838 tests; gate 8 on PostgreSQL 19.0 and 15.20).
- `release`: merge 15a827a, changelog/date commits 19212c4 and 0d30fe3; tag `v0.8.0` on 0d30fe3; GitHub Release with the three archives and `SHA256SUMS`; Homebrew formula 731b09c in `igbanam/homebrew-servings`; Pages live. Checks run and not run: `plans/wp/STATE.md` section 6, item 21.
