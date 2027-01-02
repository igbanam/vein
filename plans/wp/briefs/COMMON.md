# Common brief mechanics (every WP brief refers to this)

Read this with your WP's brief. It holds what is identical for every work
package; the WP brief holds only what is specific. Where they differ, the WP
brief's numbered **Lead rulings** win, then the WP brief, then this file.

## Authority and sources

- The specification: `docs/design/2026-12-24-vein-design.md` (decisions D1 to D12 in section 5)
  and `docs/design/2026-12-24-vein-contracts.md` (your package's section). Delivery rules:
  `docs/design/2026-12-24-vein-work-packages.md`. Where the code and the contracts disagree,
  record a ledger ruling; never change a seam yourself.
- Ownership truth: `plans/wp_map.yml`. Your WP's STATUS row carries hand-offs other WPs left
  for you.
- Your WP note `plans/wp/<WP>.md` is your own spec: what you read, every decision you took, and
  anything you deliberately left out and why.
- Toolchain: Blood 0.0.30 (pinned in `workspace.blood`). Run it from its own folder, first on
  `PATH`: see "Wave 3b conventions" at the end of this file, which replaces the wave 3 line
  "0.0.23 first on PATH".
- **The release is the reference.** Check an upstream API with `blood show` or `blood map` in a
  project pinned to 0.0.30. The Blood checkout is on another commit and may show APIs that do
  not exist in the release.

## Isolation (your own of everything)

- Names used below: `<repo>` is the repository folder's name (`vein`; it was `blood-rails`
  until 2026-12-25, design D9); `<trunk>` is the wave's trunk branch (cut from `release`, merged back into `release` at the wave checkpoint) and `<prefix>` the wave's branch prefix,
  both named in your brief (for example `wave-1` and `w1`); `<wp-slug>` is your WP id and a short
  name (for example `wp-12-html`); `<worktree>` is the folder the next line creates.
- Worktree: from the main checkout, `git worktree add ../<repo>.worktrees/<wp-slug> -b
  <prefix>/<wp-slug> <trunk>`. Pass it as `workdir` on every command; never work in the main
  checkout, and work only in the paths you own.
- Blood store: every `blood` command takes `--db <worktree>/.blood/store` right after the verb
  (`blood test --db <worktree>/.blood/store pkg/vein/<pkg>/`), so builds do not contend. Never
  run two builds on one store at once.
- Temporary workspaces (rulings U3, U11): a tool or test that starts `blood` in a temporary folder
  passes `BLOOD_DB` pointing to a folder beside that workspace, inside the temporary folder
  (`<tmp>/stores/<name>` beside `<tmp>/apps/<name>`). Never a folder inside the checkout or the
  workspace it builds (0.0.23 and 0.0.25 refuse `BLOOD_DB` there; re-tried on 0.0.25 in wave
  3b), never the default store: default stores under `~/.cache/blood/v1/ws/` are never freed
  (measured on 0.0.23; nothing in 0.0.24's or 0.0.25's notes changes it). A scratch app you make
  by hand gets its own store the same way and is deleted after. `ls ~/.cache/blood/v1/ws | wc -l` must
  not grow over a gate run.
- Package tests use loopback HTTP (`http.call`), in-memory SQLite and in-memory file systems. No
  package test opens a port, a shared database or the network.

### Rules every WP follows

- Read first, in order: the design, the contracts section for your package, `COMMON.md`, your
  brief, the Blood skill, the Blood style guide and Lexicon.
- Write the test first and watch it fail. Tests are sentences. One `assert` per fact.
- No dependency outside design section 5. No `ffi`. No `unsafe`. No shell or Python tooling.
- No trap reachable from request data. Use fallible forms; add a fuzz test for every parser.
- Every builder over untrusted input is linear: grow one `std.bytes.Bytes`; never re-copy a growing string per token; add one large-input test per parser (two DoS fixes in wave 1 came from this).
- A `priv fn Type.method` companion is callable only from its own file; use free `priv fn`s for helpers other files call.
- A layer's `let` step or op cannot call a method defined in another file (0.0.22; not reproduced on 0.0.23 — keep following it until a probe pins the new behaviour).
- Tape-taking tests (`fuzz:`) run under gate 5 on Blood 0.0.30 (the port's scrubbed release run: pkg/vein 5457 and apps/vein 787 passed, 0 refused); on 0.0.25 they were refused there (127 and 11) and gate 5 was reported as blocked for them. They still cannot `provide { std.sys.MemFs }`.
- Do not change a seam. If it cannot work, stop and report.
- Do not edit a path you do not own. If you need something from it, write a seam that fails
  loudly naming the owning WP, add a pending test naming it, and report the hand-off.
- Record upstream friction in `plans/upstream.md` instead of working around it silently.
- Upstream symbols: contracts 25, `vein_upstream.symbols()`, `tools/vein-inventory` and the
  baseline are not yours. If your code names an upstream symbol that
  `tools/vein-upstream/symbols.blood` does not list, name it under **Upstream symbols** in your
  report: its path, its signature from `blood show --sig <path>` at the pinned toolchain, and the
  Vein package that uses it. The lead adds it to contracts 25, `symbols()` and the inventory and re-records the
  baseline at merge (ruling P48).
- Report only symbols of the first-party packages and of the std areas contracts 25 names (services, crypto, time, compress, json, sync, cli, bind, path, os). Everyday `std.text`, `std.bytes`, numeric helpers, `std.Tape` and `verify` test utilities are not tracked (ruling W1-4).
- Never push. Never print secrets.

### Gates (run before reporting)

Every command below also takes `--db <worktree>/.blood/store` right after its verb (`blood test
--db <worktree>/.blood/store pkg/vein/<pkg>/`, `blood run --db <worktree>/.blood/store
vein_check.main -- pkg/vein/<pkg>`); it is left out of the table to keep it readable.

| # | Gate | Command |
|---|---|---|
| 1 | Package tests | `blood test pkg/vein/<pkg>/` |
| 2 | Types, ownership, lints | `blood check pkg/vein/<pkg>/ && blood lint pkg/vein/<pkg>/` |
| 3 | Dependency graph, capability ceilings, test dependencies, ffi grants, keyed crypto, file names, ownership map and vendored checksums | While working: `blood run vein_check.main -- pkg/vein/<pkg>` (your package only). Before reporting: `blood run vein_check.main` with no argument, which adds the vendored checksums and the whole ownership map; it must exit 0. A mistyped folder exits 2. |
| 4 | Parsers of untrusted input | `blood test --fuzz 60s -k fuzz pkg/vein/<pkg>/` |
| 5 | Memory checks on parsers and codecs | `BLOOD_RT_SCRUB=1 BLOOD_RT_NOCACHE=1 blood test --release pkg/vein/<pkg>/`. On Blood 0.0.30 tape-taking tests (`fuzz:`) run under this gate (0 refused; on 0.0.25 they were refused and reported as blocked); they cannot `provide { std.sys.MemFs }`. |
| 6 | Example app still builds and passes | `blood test examples/blog/` |
| 7 | Guards that protect security or integrity are mutation-checked | Remove the guard, the named test fails; restore it. |
| 8 | Acceptance (trunk verifier only, from the end of wave 2) | `blood run vein_accept.main` |

A gate that cannot run (real PostgreSQL, SMTP, S3, `ffmpeg` absent, an empty package cache) is
reported as blocked with the reason. It is never faked or silently skipped.

### Wave 1 conventions

- `<trunk>` is `wave-1` and `<prefix>` is `w1`: `git worktree add ../<repo>.worktrees/<wp-slug> -b w1/<wp-slug> wave-1`.
- A fuzz test is named `fuzz: ...` and takes `(seed: u64, mut t: std.Tape)`; gate 4 runs `blood test --fuzz 60s -k fuzz <folder>`.
- Behaviour tables live in `<package>/conformance/<name>_tests.blood`: a table of inputs and expected outputs and one test that walks it (design 11.3). They are test files, so builds skip them.
- `verify` is a test dependency of inflect, crypto, html, mime, dom, zone, gen and template, for property tests.
- No package README in wave 1 (WP-42 writes them); guarantees and limits go in `///` comments on the public items.
- A seam that cannot work is a stop-and-report; the seam changes of this wave are rulings P55 to P61.

### Report shape

`status, head commit, gate results (1-7), seams implemented (n/m), hand-offs opened and closed,
upstream friction recorded, upstream symbols (path, signature, Vein user; or none), open
concerns`.

### Models, concurrency, review

| Role | Model |
|---|---|
| Implementer, and any fix round that changes product code | strong |
| Reviewer, re-reviewer, trunk verifier, brief writer, bookkeeping | cheap |

- Always pass the model explicitly.
- At most three strong agents thinking at once (decision D10).
- Review: the lead builds a review package (commit list, stat, the diff against the trunk) and
  gives a reviewer the contract section plus three to eight named risks. Large diffs split by
  area. Security-sensitive packages (`vein.crypto`, `vein.html`, `vein.web`, `vein.mime`, `vein.dom`,
  `vein.storage`) get a second, focused reviewer. One fix round, then a scoped re-review of the
  fix commits, then merge.
- Merge with `--no-ff`. After the merge commit exists, a trunk verifier runs gates 1, 2, 3 and 6
  across the whole workspace on that head, plus gate 8 from the end of wave 2. A red trunk
  stops merging.
- After each wave the lead runs the upgrade procedure in section 9 of
  `docs/design/2026-12-24-vein-work-packages.md` (Toolchain upgrades), then reports what shipped and what changed in Blood, and waits for the owner's go-ahead (decisions D6 and D8).

## Process

1. First commit: the WP note (wave 1: the lead owns STATUS, P63).
2. WP note.
3. Tests first; watch them fail.
4. Implement against the contracts; never report success for an effect that did not happen.
5. Seams: code you cannot finish because another WP owns it fails loudly naming that WP; its test
   pends naming that WP; add a hand-off line to that WP's row.
6. Gates; then report (wave 1: the lead updates ledger and STATUS).

## Ledger, commits, reporting

- Wave 1 (ruling P63): rulings go in your WP note `plans/wp/<WP>.md` as `Ruling: <what> — <why> — <cost if wrong>`. The lead copies them into the ledger and updates `plans/STATUS.md` at merge; do not edit `plans/wp/ledger.md` or `plans/STATUS.md`, and put the final gate results in your report. (Wave 0 wrote the ledger directly.)
- Conventional commits; every commit leaves the workspace green; commit after each green step.
  **Never push.** Never commit secrets.
- **Never print the environment or any secret** (`env`, `printenv`, `.env` files).
- Reply to the lead with only the report shape above. Detail belongs in the ledger and the WP note.

## Wave 2a conventions

- `<trunk>` is `wave-2a` and `<prefix>` is `w2`: `git worktree add ../<repo>.worktrees/<wp-slug> -b w2/<wp-slug> wave-2a`. The lead merges `--no-ff` and removes the worktree and branch as soon as the work is accepted.
- The cap of three strong sessions counts fix rounds: the lead counts live strong sessions before every dispatch, and a fix round waits for a free slot.
- Tasks 2 to 17 do not edit `plans/wp/ledger.md`, `plans/STATUS.md` or `plans/wp/STATE.md`; rulings go in the task's note `plans/wp/<WP>.md` as `Ruling: what — why — cost if wrong` (P63).
- Test dependencies: `verify` for `vein.record`, `vein.web`, `vein.job`, `vein.mail`, `vein.view`; `sql.sqlite` for `vein.record` and `vein.job` only (P66). Database tests use `sql.Recorder` (exact SQL, both dialects) and `sql.sqlite.Memory` (behaviour).
- The seam changes of this wave are rulings P65 to P83 (ledger, `## Lead`). Task text fixes names, inputs and expected values; adjust spelling to what `blood check` accepts, never a value.
- Parsers of untrusted input carry limits, a `fuzz: ...` test and one large-input test; behaviour tables live in `<package>/conformance/<name>_tests.blood`.

## Wave 2b conventions

- `<trunk>` is `wave-2b` and `<prefix>` is `w2b`: `git worktree add ../<repo>.worktrees/<wp-slug> -b w2b/<wp-slug> wave-2b`. The wave is one work package, WP-2A, built in tasks with slugs `wp-2a-<part>` (`open`, `routes`, `app`, `api`, `model`, `scaffold`, `cli`, `build`, `accept`, `blog`); each task's note is `plans/wp/WP-2A-<part>.md`. The lead merges `--no-ff` and removes the worktree and branch as soon as the work is accepted.
- **Edit files with the edit tool.** No Python, `sed`, `perl` or `cat >>` rewriting of files (a wave 2a lapse, repeated in the opening task). A new file is written with the write tool.
- Models: implementers and fix rounds that change product code on `claude-agent/opus`; reviewers on `claude-agent/sonnet`; small re-reviews and bookkeeping on `claude-agent/haiku`; the final whole-branch review on `claude-agent/fable`. At most three strong (`opus`) sessions at once, fix rounds included.
- Tasks 2 to 10 do not edit `plans/wp/ledger.md`, `plans/STATUS.md` or `plans/wp/STATE.md`; rulings go in the task's note as `Ruling: what — why — cost if wrong` (P63).
- The seam changes of this wave are rulings P84 to P95 and L1, L2 (ledger, `## Wave 2b (lead)`). Task text fixes names, inputs and expected values; adjust spelling to what `blood check` accepts, never a value.
- Generated code must pass `blood check` and `blood lint` with 0 findings, and the generated app's own tests must pass, the moment it is generated. Tasks that change generator output carry a compile proof (a scratch app in `examples/zzapp/` with the `Workspace` source, deleted before committing).
- `vein.gen` stays pure (no capabilities): every file it writes and every edit it makes is pinned by a test. Secrets never appear in an error, a log, a printed line or a generated file other than `config/master.key` and `config/credentials.enc`.
- No `.Git` source inside the Vein workspace. Generated apps outside it name Vein by `.Git` on https://github.com/igbanam/vein.git (design 5, D9). Never push: the owner pushes `release` and tags (P95).
- Gate 8 (`blood run vein_accept.main`) joins the trunk verifier's gates once WP-2A-accept has merged.

## Wave 3 conventions

- `<trunk>` is `wave-3` (in `../vein.worktrees/wave-3`) and `<prefix>` is `w3`: `git worktree add ../vein.worktrees/<slug> -b w3/<slug> wave-3`, where `<slug>` is the task's WP id and part (`wp-34a`, `wp-31b`, `wp-03c`). The lead merges `--no-ff` and removes the worktree and branch at merge. The plan is `docs/superpowers/plans/2026-12-26-vein-wave-3.md`; the lead gives you your task's text.
- **0.0.23 first on PATH (U15).** Wave 3 began every shell command with `export PATH=$HOME/.blood/toolchains/v0.0.23:$PATH;` and confirmed `blood --version` printed 0.0.23 once. From wave 3b the folder is `v0.0.25` ("Wave 3b conventions" below). Never change the machine's default toolchain; another session flips it.
- **Stores.** Every `blood` command except `blood pkg fetch` takes `--db <worktree>/.blood/store` right after the verb. A scratch package or temporary workspace sets `BLOOD_DB` inside its own temporary folder, never inside the checkout (U3, U11). Record `ls ~/.cache/blood/v1/ws | wc -l` before and after your gate run; it must not grow.
- **Rulings.** The seam changes of this wave are W3-1 to W3-32 (W3-17 and W3-28 applied by Task 13, since spike S12 passed; W3-31 not applied), and the pre-flight rulings PF-0 to PF-28 override the plan's task text (ledger, `## Wave 3 (lead)`). Your own rulings go in your note `plans/wp/<WP>.md` (parts: `plans/wp/WP-30a.md` and so on) as `Ruling: what — why — cost if wrong`. Do not edit `plans/wp/ledger.md`, `plans/STATUS.md` or `plans/wp/STATE.md`.
- **Pending markers** use the map's WP id: `// pending: WP-31` for WP-31b's code, `// pending: WP-34` for WP-34a's (the 63 markers Task 1b left are listed in the ledger).
- **Markup (wave 2d; H13, H13a, H20).** Every function that returns markup returns `html.Html`, built with `vein.html"..."` or from other `html.Html` values with `html.Html.concat`, `html.each`, `html.when`. No bare `html"..."`, `html.strict"..."`, `html.begin`, `html.build`, `html.Buffer`, `html.Interpolator`, custom `html.Render` impl or `raw_trusted` outside `vein.*` packages and `gen/`; inside `vein.*`, `raw_trusted` only where the ledger already allows it (`vein.html.Builder.finish`, `vein.dom.sanitize`). URL attribute values Vein writes itself go through `vein.html.is_safe_url` (P79). The gate as tightened (W2D-3): a URL hole after a literal `&` is judged on the decoded joint, and every token of `srcset`, `imagesrcset` and `ping` is scheme-checked (W3-32). `vein.view.tag`/`void_tag` refuse `srcset`, `imagesrcset` and `ping`, so those are written only in a `vein.html"..."` template hole (PF-0, PF-27). H20: the `// vein:trusted <reason>` marker counts only as the last `//` on its line after an even number of unescaped `"`. No `vein.*` package and no generated file in this wave needs it; a task that thinks it does stops and reports.
- **Template scans (W2D-5).** Any scan of `.vein` templates (the `// vein:deprecated` warning, checks of generated templates) reads them through `vein.template.tags`, the compiler's own tokenizer, never a reader of its own.
- **Network adapters are scripted (P71).** Redis, PostgreSQL `LISTEN`, S3 and the real preview tools are driven in package tests through a private scripted service, as `vein.mail.smtp`'s `Wire` (`Wire.Live`/`Wire.Script`; `Tool.Live`/`Tool.Script` for the tools, W3-19). `vein.cache.redis` and `vein.cable.redis` each keep their own private `Wire` (PF-10). A real-service run (Docker `redis:7`, MinIO, `mailpit` on loopback, owner Q7; real `ffmpeg`/`pdftoppm`) is a recorded integration run, reported blocked when the service is absent, never a gate.
- **No ports or shared databases in package tests (PF-21).** WebSocket transcript and frame tests run over an in-process connection service with a scripted layer; a loopback `http.WsConn` run is a recorded integration run. A test that needs a file-backed SQLite uses a file in its own fresh temporary folder. Database tests use `sql.Recorder(.Sqlite)` and `sql.Recorder(.Postgres)` for every new statement, and `sql.sqlite.Memory` for behaviour; `sql.sqlite` is a test dependency of `vein.cable`, `vein.storage`, `vein.cache.db`, `vein.record` and `vein.job` (W3-25, P66).
- **Untrusted input.** No trap reachable from request data, a WebSocket frame, a stored blob, an uploaded file, a tool's output or a Redis reply. Every parser of untrusted input has explicit limits, a `fuzz:` test (or a native `verify.property` where the tape refuses a host effect) and one large-input test (PF-26).
- **Keyed crypto** only through `vein.crypto`; purposes in `vein.*` are program constants starting `vein.`; generated app code writes its own literal purpose constant (PF-22). Secrets, tokens, signed ids, stream signatures, blob tokens, S3 keys, Redis passwords, cookie values and recipient addresses never appear in an error, a log field or a message.
- **Child processes** take argument arrays, a timeout and an environment with no `*_MASTER_KEY` (the app binary is the key's consumer, PF-18). `std.sys.Command` looks a bare program name up on the parent's `PATH`, not `env`'s: resolve the absolute path yourself (W3-19a).
- **JavaScript.** The only Vein-authored JavaScript is `pkg/vein/cable/js/vein_cable.js` (WP-34b) and `pkg/vein/storage/js/vein_upload.js` (WP-31b) (W3-22, W3-27). `vein_check` rules: `ScriptPlace`, `JsStyle`, `JsProtocol`, `Checksum`, `ScriptOwner` (contracts 20, "Vein-authored scripts"). Their reading conventions bind the script authors: ops only in the forms `op:`, `"op":`, `'op':`, `op ===`/`!==`/`==`/`!=`, or `case`, so `switch` only on `op`; `X-CSRF-Token` named on a line inside the `location.origin` branch (no `const` alias); no snake_case names other than protocol keys; block-comment star lines may sit one space in. Each `js/` folder carries a `SHA256SUMS` line for its script. Fixtures for these rules are in-memory strings, never `.js` files (PF-24).
- **Upstream symbols** (P48): name any symbol `tools/vein-upstream/symbols.blood` does not list under "Upstream symbols" in your report. Reviewers also run `blood map '<pkg>.*' --sig | grep -- '-> html\.'` for every first-party package a task adds (H18).
- **Gates.** Gates 1 to 7 for your package, then `blood check`, `blood lint pkg apps tools examples` (0 findings), `blood run vein_check.main` (exit 0; report the `pending:` count) and `blood run vein_upstream.main -- probes`. Gate 8 is the trunk verifier's.
- **Models** (D10): implementers and fix rounds that change product code on `claude-agent/opus`; reviewers on `claude-agent/sonnet`; small re-reviews, verifiers and bookkeeping on `claude-agent/haiku`; the final whole-branch review on `claude-agent/fable`. At most three strong sessions at once, fix rounds included. A second, security-focused reviewer for Tasks 2, 3, 5, 7, 9, 12, 13, 15, 16 and 19.

## Wave 3b conventions

Wave 3b moved the pin from Blood 0.0.23 to 0.0.25 (0.0.24 is skipped). Everything in "Wave 3
conventions" still holds, except its toolchain line, which this section replaces.

- `<trunk>` is `wave-3b` (in `../vein.worktrees/wave-3b`) and `<prefix>` is `w3b`. The plan is `docs/superpowers/plans/2026-12-27-vein-wave-3b-blood-0.0.25.md`; the rulings are B1 to B18 (ledger, `## Wave 3b (Blood 0.0.25 upgrade, lead)`), and the port's brief is `plans/wp/briefs/UPGRADE-0.0.25-port.md`.
- **0.0.25 first on PATH.** Begin every shell command with `export PATH=$HOME/.blood/toolchains/v0.0.25:$PATH;` and confirm `blood --version` prints `blood 0.0.25 (store vintage #e480e909)` once. Never change the machine's default toolchain (`blood toolchain use` is forbidden); another session flips it.
- **A 0.0.25 `blood` refuses a folder pinned below 0.0.24 (ruling B11).** Every verb answers `blood: ./workspace.blood pins Blood 0.0.23, which is older than the minimum allowed checkout pin 0.0.24; raise the pin, or set BLOOD_TOOLCHAIN=0.0.23 (or BLOOD_TOOLCHAIN=local) if you trust this checkout` and exits 2 (a standalone package says `./package.blood`). So a checkout or worktree still on the old pin (an older branch, the spikes under `tools/vein-upstream/spikes/`, an app made by v0.4.0) needs `BLOOD_TOOLCHAIN=0.0.23` exported, or `~/.blood/toolchains/v0.0.23` first on `PATH`. A 0.0.23 `blood` cannot build a checkout pinned 0.0.25 either: use the folder that matches the pin.
- **A program that starts `blood`** (`vein`, `vein_accept`, `vein_upstream`) gets the binary found on `PATH`, whatever `BLOOD_TOOLCHAIN` says (U8, still true on 0.0.25): one more reason for the matching folder to be first.
- **Stores.** As wave 3. The store format is new in 0.0.25 (the first command in a worktree rebuilds its store; that first build is cold).
- **Generated apps** pin `toolchain: "0.0.25"` and Vein's packages at `tag: "v0.5.0"` (`vein.gen.VEIN_TOOLCHAIN`, `VEIN_VERSION`; ruling B1). Nothing is kept for apps still pinned 0.0.23 (B6).

## Wave 4 conventions

Wave 4 builds inbound mail, rich text, documentation held to the code, PostgreSQL proved on real
servers, hardening and release tooling; it is released as `v0.6.0`. Everything in "Wave 3
conventions" and "Wave 3b conventions" still holds unless a line here replaces it.

- `<trunk>` is `wave-4` (in `../vein.worktrees/wave-4`) and `<prefix>` is `w4`: `git worktree add ../vein.worktrees/<slug> -b w4/<slug> wave-4`. The lead merges `--no-ff` and removes the worktree and branch at merge. The plan is `docs/superpowers/plans/2026-12-27-vein-wave-4.md` (untracked); your brief carries your task's text, so you do not need the plan. The dispatch rules for every task are `.superpowers/sdd/2026-12-27-vein-wave-4/impl-common.md`.
- **Toolchain.** 0.0.25 first on `PATH`, as wave 3b. A worktree of a tag up to `v0.4.1` needs 0.0.23 first (B11).
- **Rulings.** The seam changes of this wave are W4-1 to W4-41; the pre-flight rulings PF-1 to PF-4 override the plan's task text; the opening task's own rulings are T1-… (ledger, `## Wave 4 (lead)`). The ledger and the contracts win over the plan where they differ. Do not change a seam outside those rulings: a signature that cannot work is a stop-and-report. Signatures fix names, parameters, results and behaviour; adjust a spelling to what `blood check` accepts, never a value or a behaviour, and record it. Your own rulings go in your note `plans/wp/<WP>.md` as `Ruling: what — why — cost if wrong`. Do not edit `plans/wp/ledger.md`, `plans/STATUS.md`, `plans/wp/STATE.md`, `plans/wp_map.yml`, the contracts, the design, `examples/`, `site/` or `README.md` unless your brief's file list gives them to you: put contracts or design text you need changed under "Contract text for the lead" in your report.
- **Pending markers** use the map's WP id: `// pending: WP-40` (Task 2), `// pending: WP-41` (Task 3, `vein.dom`'s two functions included), `// pending: WP-43` (Task 8's `vein.storage.sweep_unattached`). Task 1 left 27 (14, 12, 1; listed in the ledger); the wave ends at 0.
- **Untrusted input.** As wave 3, and also: a received message, stored markup and a database row. No `v[i]`, no unchecked `+ - *`, no `s[a..b]` on such values. Every parser of untrusted input (a received message's headers and addresses, recipient patterns, the `Authorization` header, embed references, stored markup) has explicit limits, a `fuzz:` test taking `(seed: u64, mut t: std.Tape)` (or a native `verify.property` where the tape refuses a host effect) and one large-input test. Builders over untrusted input are linear.
- **SQL.** Values travel only as bound parameters; identifiers through `sql.ident`; no `sql.unsafe_raw`; `sql.frag` only with literal text. Every new statement is pinned for both dialects under `sql.Recorder(.Sqlite)` and `sql.Recorder(.Postgres)`, and from Task 6a on every PostgreSQL statement is also run by `tools/vein-pg`.
- **Secrets.** Keyed cryptography only through `vein.crypto`; purposes are program constants starting `vein.`; secrets are `std.Redacted<str>`. Secrets, tokens, signed references, passwords, message ids, subjects and addresses (sender and recipient) never appear in an error value, a log field or a message (contracts 24).
- **Child processes** (`blood`, `docker`, `tar`, `git`) take argument arrays, a timeout and an environment that carries no `*_MASTER_KEY`.
- **Real services** (only when your task says so; W4-6): Docker, bound to `127.0.0.1`, Docker Hub images only, containers named `vein-w4-…` and removed when you finish; generated passwords never written into the repository; never the owner's own PostgreSQL. PostgreSQL runs are made against both `postgres:19` (port 5449) and `postgres:15` (port 5445), and a record names the server version it ran on. A real-service run is a recorded gate in a tool, reported as blocked when the service is absent, never faked. Package tests open no port, no shared database and no network.
- **What users see.** A task that adds, changes or removes something a user sees (a command, a setting, a default, a limit, a status code, a file `vein new` writes) names it in its report under "What users see"; Task 13 writes the site and the README from it. Nothing planned is shown as available. From Task 4 on, every Blood sample on the site, in a README or in the skill names its source (W4-26, W4-27), and `blood test tools/vein-check` holds it.
- **Generated apps** pin `toolchain: "0.0.25"` and Vein's packages at `tag: "v0.6.0"` (W4-1).
- **Gates** before a task reports: 1 package tests; 2 `blood check` and `blood lint pkg apps tools examples` (0 findings); 3 `blood run vein_check.main` (exit 0; report the `pending:` count); 4 `blood test --fuzz 60s -k fuzz <folder>` for each of your folders with a `fuzz:` test; 5 `BLOOD_RT_SCRUB=1 BLOOD_RT_NOCACHE=1 blood test --release <folder>` (on 0.0.25 tape tests were refused there and reported as refused; on 0.0.30 they run; 0 failed is the bar); 6 `blood test examples/blog`; 7 mutation checks of every guard you add (remove it, its test fails, restore it), listed in the report. Gate 8 (`blood run vein_accept.main`) and the whole-workspace run are the trunk verifier's unless your task says otherwise.
- **Models.** Implementers `claude-agent/fable`; reviewers `claude-agent/sonnet`; verifiers `claude-agent/haiku`; the final review `claude-agent/fable`. At most three strong sessions at once, fix rounds included. `vein.mailbox`, `vein.richtext`, the `vein.dom` additions, the policy-header change and the claim restructure each get a second, security-focused reviewer.

## Wave 5 conventions

Wave 5 gives a generated app's `rich_text` field a real editor: Lexxy (37signals, MIT), vendored
like Turbo, with Vein translating between Lexxy's `<action-text-attachment>` and its own
`<vein-embed ref>`, uploads through Vein's direct-upload protocol via a small stand-in for
`@rails/activestorage`. It is released as `v0.7.0`. Everything in "Wave 3 conventions", "Wave 3b
conventions" and "Wave 4 conventions" still holds unless a line here replaces it.

- `<trunk>` is `wave-5` (in `../vein.worktrees/wave-5`) and `<prefix>` is `w5`: `git worktree add ../vein.worktrees/<slug> -b w5/<slug> wave-5`. The lead merges `--no-ff` and removes the worktree and branch at merge. The plan is `docs/superpowers/plans/2026-12-30-vein-wave-5-editor.md` and the approved design `docs/superpowers/specs/2026-12-30-vein-richtext-editor-design.md` (both untracked, read-only); your brief carries your task's text. The dispatch rules for every task are `.superpowers/sdd/2026-12-30-vein-wave-5-editor/impl-common.md`.
- **Rulings.** The owner's decisions are E1 to E10; the seam changes of this wave are W5-1 to W5-15 (W5-15 records the spike's amendments); the pre-flight rulings PF5-1 and PF5-2 override the plan's task text; the opening task's own rulings are W5T1-… (ledger, `## Wave 5 (lead)`). The ledger and the contracts win over the plan where they differ. Signatures fix names, parameters, results and behaviour; adjust a spelling to what `blood check` accepts, never a value or a behaviour, and record it. A signature that cannot work is a stop-and-report. Your own rulings go in your note `plans/wp/<WP>.md` as `Ruling: what — why — cost if wrong`. Do not edit `plans/wp/ledger.md`, `plans/STATUS.md`, `plans/wp/STATE.md`, `plans/wp_map.yml`, `blood-lint.json`, the contracts, the design, `examples/`, `site/` or `README.md` unless your brief's file list gives them to you: put contracts or design text you need changed under "Contract text for the lead" in your report.
- **The spike.** Task 0's findings are `plans/wp/WP-5-spike.md`: what Lexxy 1.0.7 submits, what the edit form must give it, the policy reports it causes in three browsers, the gem's files and checksums. Its scratch paths are text; nothing in them is yours to use.
- **Pending markers** use the map's WP id: `// pending: WP-51` (Task 3: `vein.dom.retag`, `vein.richtext.from_editor`, `to_editor`, `embed_answer`), `// pending: WP-54` (Task 6: `vein.view.rich_text_editor`), `// pending: WP-55` (Task 7: `vein.gen.editor`). Task 1 left 6; the wave ends at 0. Remove each marker as you build its function.
- **JavaScript.** Three Vein-authored scripts (`vein_cable.js`, `vein_upload.js`, and from Task 5 `pkg/vein/richtext/js/vein_editor_upload.js`) and three vendored builds (Turbo, Stimulus, and from Task 2 Lexxy under `vendor/lexxy/`). Nothing else. Contracts 20's form rules bind the third script (`JsStyle`, `FORBIDDEN_JS`, the CSRF-origin rule, 6,144 bytes). No browser test is committed; behaviour in Blood (transcripts, conformance tables), the browser pass by hand (W5-14). Playwright and scratch apps live outside the repository.
- **Markup.** Every function that returns markup returns `html.Html` built with `vein.html"..."` or from other `html.Html`; `raw_trusted` only where the ledger allows it: wave 5 adds one place, `vein.view.rich_text_editor` (W5-8). Every URL Vein writes into an attribute goes through a URL hole or `vein.html.is_safe_url`.
- **The policy** (E8, E10). The default `content_security_policy` text does not change. `img-src 'self' blob:` (`vein.web.EDITOR_IMG_SOURCE`) is added only when `web.editor_images` is true, only as that directive; `data:` is never added. The reports the editor still causes are known limits (W5-15), not defects to fix.
- **Untrusted input.** As wave 4, and also: an editor's submitted markup and an upload's `signed_id`. No `v[i]`, no unchecked `+ - *`, no `s[a..b]` on such values. `vein.dom.retag` has limits, a `fuzz:` test and a 4 MiB input test; builders over untrusted input are linear. A signed id, a reference or a token never appears in an error value, a log field or a message.
- **Generated apps** pin `toolchain: "0.0.25"` and Vein's packages at `tag: "v0.7.0"` (W5-1). An app made by 0.6.0 has none of the editor's anchors beyond `# vein:pins` and the `app/site.blood` ones: every edit the editor's plan makes is `optional`, with a `skip` line naming the text to add.
- **What users see.** A task that adds, changes or removes something a user sees (a command, a setting, a default, a limit, a status code, a file the generators write, a policy header) names it in its report under "What users see"; Task 8 (the lead) writes the site and the README from it. A change that breaks a `repo:` or `generated:` sample re-copies that sample's text on the site in its own branch (L-sample-owner).
- **Gates** before a task reports: 1 package tests of every folder touched; 2 `blood check` and `blood lint pkg apps tools examples` (0 findings); 3 `blood run vein_check.main` (exit 0; report the `pending:` count); 4 `blood test --fuzz 60s -k fuzz <folder>` for each of your folders with a `fuzz:` test; 5 `BLOOD_RT_SCRUB=1 BLOOD_RT_NOCACHE=1 blood test --release <folder>` (on 0.0.25 tape tests were refused, and reported; on 0.0.30 they run; 0 failed is the bar); 6 `blood test examples/blog`; 7 mutation checks of every guard you add, listed in the report. Gate 8 (`blood run vein_accept.main`) and the whole-workspace run are the trunk verifier's. Record `ls ~/.cache/blood/v1/ws | wc -l` before and after your gate runs; it must not grow.
- **Models.** Implementers `claude-agent/opus`; reviewers, re-reviewers and the final review's parts `claude-agent/sonnet` (L-review-sonnet); verifiers `claude-agent/haiku`. At most three strong sessions at once. Tasks 3, 4, 5 and 7 get a second, security-focused reviewer.
