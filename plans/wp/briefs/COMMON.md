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
- Toolchain: Blood 0.0.23 (pinned in `workspace.blood`).
- **The release is the reference.** Check an upstream API with `blood show` or `blood map` in a
  project pinned to 0.0.23. The Blood checkout is on another commit and may show APIs that do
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
  workspace it builds (0.0.23 refuses `BLOOD_DB` there), never the default store: on 0.0.23
  default stores under `~/.cache/blood/v1/ws/` are never freed. A scratch app you make by hand
  gets its own store the same way and is deleted after. `ls ~/.cache/blood/v1/ws | wc -l` must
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
- Tape-taking tests (`fuzz:`) are refused under gate 5 and cannot `provide { std.sys.MemFs }`; report gate 5 for them as blocked.
- Do not change a seam. If it cannot work, stop and report.
- Do not edit a path you do not own. If you need something from it, write a seam that fails
  loudly naming the owning WP, add a pending test naming it, and report the hand-off.
- Record upstream friction in `plans/upstream.md` instead of working around it silently.
- Upstream symbols: contracts 25, `vein_upstream.symbols()`, `tools/vein-inventory` and the
  baseline are not yours. If your code names an upstream symbol that
  `tools/vein-upstream/symbols.blood` does not list, name it under **Upstream symbols** in your
  report: its path, its signature from `blood show --sig <path>` at 0.0.23, and the Vein package
  that uses it. The lead adds it to contracts 25, `symbols()` and the inventory and re-records the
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
| 5 | Memory checks on parsers and codecs | `BLOOD_RT_SCRUB=1 BLOOD_RT_NOCACHE=1 blood test --release pkg/vein/<pkg>/`. Tape-taking tests (`fuzz:`) are refused under this gate and cannot `provide { std.sys.MemFs }`: report gate 5 as blocked for them. |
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
