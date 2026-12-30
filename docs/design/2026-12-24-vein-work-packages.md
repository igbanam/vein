# Vein: work packages and delivery

Status: draft for owner approval, companion to `2026-12-24-vein-design.md`
Date: 2026-12-24

This document cuts the design into work packages (WPs) that separate agents can build at the
same time, and states how the run is led, gated, reviewed and merged. It follows the
lead-orchestrated delivery method: one lead plans, dispatches, reviews and merges and writes no
product code; each implementer owns one WP in its own worktree; a WP is done when evidence says
so.

## 1. Principles

1. **Seams first.** Wave 0 lands every seam in the contracts document as compiling Blood. After
   that, WPs depend on seams, not on each other's code.
2. **One owner per path.** `plans/wp_map.yml` maps every folder and file to exactly one WP.
   Usually a WP owns a whole package folder. Where two or three WPs build one package, each
   owns a named plain subfolder, and the first-listed WP also owns the package's
   `package.blood`, facade file and README; the others ask the lead for edits there. Shared
   files (`workspace.blood`, `AGENTS.md`, `plans/`, `vendor/`, `examples/`, the specs) belong
   to the lead.
3. **A usable product at the end of every wave.** The example app grows with each wave and is
   always green on the trunk.
4. **Evidence over reports.** Gates the implementer runs, a reviewer who reads the diff against
   the contract, and a trunk verification after every merge.
5. **Stop on a decision point.** A new dependency, a seam change or a sixth translation rule
   goes to the lead, and from the lead to the owner when it touches the approved list.
6. **Agents never push, publish or post.** The owner does.
7. **The release is the reference.** Check an upstream API with `blood show` or `blood map` in
   a project pinned to 0.0.25. The Blood checkout is on another commit and may show APIs that do not exist
   in the release.

## 2. Day-0 files

The lead creates these in WP-00. Templates come from the lead-orchestrated-delivery skill.

| File | Holds |
|---|---|
| `AGENTS.md` | Routes to the specs, the model table, the concurrency cap, the rules in section 3. Under 8 KiB. |
| `plans/wp_map.yml` | Every path mapped to exactly one WP, with `depends_on`. |
| `plans/STATUS.md` | One line per WP: status, branch, owner session, hand-offs. |
| `plans/wp/briefs/COMMON.md` | Everything identical for every WP: isolation, gates, reporting shape. |
| `plans/wp/briefs/<WP>-brief.md` | What is specific: read-first list, scope, paths owned, named risks, lead rulings. |
| `plans/wp/ledger.md` | Rulings: what, why, cost if wrong. Spike results, deriver fallbacks and seam changes land here. |
| `plans/wp/STATE.md` | Resume map: trunk head, live WPs, next step each, items open for the owner. |
| `plans/wp/HANDOVER.md` | Append-only dated log of merges, decisions, incidents. |
| `plans/upstream.md` | Friction found in Blood or its packages, written as ready-to-file reports for the owner. |
| `script/reviewer_prompt.md` | The reviewer's brief and reply format. |

Briefs for a wave are written when the wave before it has shipped and the owner has given the go-ahead (decision D8).

## 3. Rules every WP follows

- Read first, in order: the design, the contracts section for your package, `COMMON.md`, your
  brief, the Blood skill, the Blood style guide and Lexicon.
- Work only in your worktree and the paths you own. Use your own Blood store
  (`--db <worktree>/.blood/store`) so builds do not contend.
- Package tests use loopback HTTP (`http.call`), in-memory SQLite and in-memory file systems.
  No package test opens a port, a shared database or the network.
- Write the test first and watch it fail. Tests are sentences. One `assert` per fact.
- No dependency outside design section 5. No `ffi`. No `unsafe`. No shell or Python tooling.
- No trap reachable from request data. Use fallible forms; add a fuzz test for every parser.
- Do not change a seam. If it cannot work, stop and report.
- Do not edit a path you do not own. If you need something from it, write a seam that fails
  loudly naming the owning WP, add a pending test naming it, and report the hand-off.
- Record upstream friction in `plans/upstream.md` instead of working around it silently.
- Never push. Never print secrets.

### Gates (run before reporting)

| # | Gate | Command |
|---|---|---|
| 1 | Package tests | `blood test pkg/vein/<pkg>/` |
| 2 | Types, ownership, lints | `blood check pkg/vein/<pkg>/ && blood lint pkg/vein/<pkg>/` |
| 3 | Dependency graph, capability, crypto and checksum rules | `blood run vein_check.main -- pkg/vein/<pkg>` |
| 4 | Parsers of untrusted input | `blood test --fuzz 60s -k fuzz pkg/vein/<pkg>/` |
| 5 | Memory checks on parsers and codecs | `BLOOD_RT_SCRUB=1 BLOOD_RT_NOCACHE=1 blood test --release pkg/vein/<pkg>/` |
| 6 | Example app still builds and passes | `blood test examples/blog/` |
| 7 | Guards that protect security or integrity are mutation-checked | Remove the guard, the named test fails; restore it. |
| 8 | Acceptance (trunk verifier only, from the end of wave 2) | `blood run vein_accept.main` |

A gate that cannot run (real PostgreSQL, SMTP, S3, `ffmpeg` absent, an empty package cache) is
reported as blocked with the reason. It is never faked or silently skipped.

### Report shape

`status, head commit, gate results (1-7), seams implemented (n/m), hand-offs opened and closed,
upstream friction recorded, open concerns`.

## 4. Models, concurrency, review

| Role | Model |
|---|---|
| Implementer, and any fix round that changes product code | strong |
| Reviewer, re-reviewer, trunk verifier, brief writer, bookkeeping | cheap |

- Always pass the model explicitly.
- At most three strong agents thinking at once (decision D10).
- Review: the lead builds a review package (commit list, stat, the diff against the trunk) and
  gives a reviewer the contract section plus three to eight named risks. Large diffs split by
  area. Security-sensitive packages (`vein.crypto`, `vein.web`, `vein.mime`, `vein.dom`,
  `vein.storage`) get a second, focused reviewer. One fix round, then a scoped re-review of the
  fix commits, then merge.
- Merge with `--no-ff`. After the merge commit exists, a trunk verifier runs gates 1, 2, 3 and 6
  across the whole workspace on that head, plus gate 8 from the end of wave 2. A red trunk
  stops merging.
- After each wave the lead runs the upgrade procedure in section 9, then reports what shipped and what changed in Blood, and waits for the owner's go-ahead (decisions D6 and D8).

## 5. Spikes

Each spike answers one question with a throwaway package and ends in a ledger ruling. The first
block was run while writing the design. WP-01 re-creates those as kept tests so an upstream
change that breaks one is noticed.

### Already answered

| # | Question | Answer |
|---|---|---|
| S0 | Can a third-party package define derives with attributes, tagged strings with typed holes and their own result type, and request-scoped stateful layers? | Yes (probes 1 to 3). |
| S1 | Do `@derive(http.Api)` controllers under a mounted root compose with per-request state behind `Shared<Mutex<T>>`, read back after the action? | Yes (probe 5). |
| S2 | Can the root layer register catch-all routes, rewrite a request's method, answer some paths itself, and dispatch the rest through its own compiled router? | Yes (probe 6). Reading `_method` from a form body remains for WP-23. |
| Sa | Can a package with a narrow capability ceiling depend on `http` for its types? | No (probe 7). The ceiling must cover every dependency. |
| Sb | Can a package implement an upstream trait for another package's type? | No (probe 8, `orphan_impl`). |

### Language spikes (WP-01, before the contract freeze)

| # | Question | Pass | Fallback |
|---|---|---|---|
| S5 | Deriver limits: can an emitted struct carry derives; can a deriver call `vein.inflect` at compile time; can it emit a non-generic function with `needs`? | Each answered with a minimal example. | Design rule C8: the generator writes the source. |
| S6a | Can a `bundle` include layers that take parameters? | Recorded. | Tests and `main` list layers explicitly. |
| S7 | Do traits allow default method bodies? Confirm trait functions cannot declare `needs`. | Recorded. | Hooks become free functions the generator calls. |
| S8 | Does bundled SQLite support every statement shape the record and job layers need (`RETURNING` on insert, update and delete; `ON CONFLICT`; a subselect in `UPDATE ... WHERE id = (SELECT ...)`)? Can Vein read and delete rows of upstream's migration bookkeeping table for rollback? | Each shape runs on `sql.sqlite.Memory`. | A per-dialect alternative recorded per shape (for example select-then-update under the write lock on SQLite). |
| S10 | Does the `yaml` package parse nested locale files with the keys and scalars Vein needs? | The example locale file loads. | Locale files in TOML. |
| S11 | What exactly does `shareable` require of a service and its layers, and which planned seams can carry it? | The markings in the contracts document compile, or are corrected. | Drop the marking; it is not needed for the version 1 process model. |

### Runtime spikes (WP-04, on the walking skeleton)

| # | Question | Pass | Fallback |
|---|---|---|---|
| S3 | Can generated Blood source embed about 2 MiB of assets as byte constants with acceptable build time and memory? | A release build of the skeleton with embedded Turbo, Stimulus and a stylesheet stays within twice the plain build time. | Ship `public/` beside the binary. `Manifest.Embedded` stays out of version 1. |
| S4 | Process model for web, jobs and live updates together. Measure: inline on one reactor; N processes on one socket; upstream worker lanes; a database layer per task. Can the root layer reach upstream's SSE hub and the server tick? Can it reach the WebSocket upgrade path? | A measured comparison with SQLite and with a simulated slow database; one SSE stream fed from the tick; a ruling on WebSocket. | Design call C23 as written. Serve SSE and WebSocket from a second listener in the same process if the root cannot reach them. |
| S6b | What does providing ten stateless layers per request cost? | Under 2 microseconds on the dev machine, measured with `blood bench`. | Controller layers move to the app-lifetime `provide` and take request services through one re-exported layer. |
| S9 | How long is the dev loop: detect a change by polling, rebuild with `blood build --dev`, restart? | Under three seconds for a one-line edit in the skeleton. | Keep the old process serving until the new one is ready; narrow the poll set. Result: S9 failed as measured; WP-38 implements the hand-over in `vein dev` and re-measures against the 3 s target on an idle machine (P39). |

If a runtime spike changes a seam, WP-04 updates the contracts document and the stubs before
fan-out.

## 6. Work packages

Size: one implementer round each. Dependencies are on seams from wave 0, so every WP in a wave
can start when the wave opens unless its row says otherwise.

### Wave 0: foundation (serial)

| WP | Title | Scope | Done when |
|---|---|---|---|
| WP-00 | Workspace bootstrap | Initialise the repository. `workspace.blood` with the toolchain pin and grants. `blood-lint.json`. Empty package folders with manifests from contracts section 1, capability lists confirmed with `blood pkg add --dry-run`. `blood pkg fetch` so the package cache is filled. `tools/vein-check`: the dependency table, the approved list, no `ffi`, the crypto rule, vendored checksums. The day-0 files. `vendor/hotwire/` with the Turbo and Stimulus builds, their versions, source URLs and `SHA256SUMS` (decision D10: the lead shows the owner these before the commit). | `blood check` passes on the empty workspace. `vein-check` passes, and fails correctly on three seeded violations. |
| WP-01 | Language spikes | S5, S6a, S7, S8, S10, S11, and the already-answered probes re-created as kept probes under `tools/vein-upstream/probes/`, each with its expected outcome. | Every spike has a ledger ruling. The contracts document is updated where a ruling changes a shape. |
| WP-02 | Contract freeze | Every service, layer name, core type, error enum and derive trait in the contracts document, as compiling Blood. Layers are stubs: `.Null`, `.Memory` where trivial, otherwise a body that fails naming the owning WP. The upstream inventory test (contracts section 25). | The whole workspace checks. A reviewer confirms the contracts document matches the code. |
| WP-03 | Walking skeleton | `examples/blog` written by hand against the stubs plus real SQLite: one model, one controller, one view, one layout, one migration, `main.blood`, `app/site.blood`, tests through `http.call`. Temporary in-app code stands in where a Vein package is still a stub, each piece marked with the WP that replaces it. | `blood test examples/blog/` passes. The binary serves `/posts`. The layout matches design section 6.5. |
| WP-04 | Runtime spikes | S3, S4, S6b, S9 on the skeleton. Seam amendments that follow. | Every spike has a ruling. Contracts, stubs and skeleton agree. The owner has approved fan-out. |
| WP-05 | Upstream tracking | `tools/vein-upstream` (design section 10.8, contracts section 26): the facts, calls, stand-ins and symbols tables as data; `baseline`, `survey --to VERSION` and `impact`; the kept probes run with their expected outcomes; `docs/upgrading-blood.md` and the lead's upgrade brief. Starts after WP-02; runs alongside WP-03 and WP-04. | A baseline captured under 0.0.19 and surveyed to 0.0.22 reports the four known differences (static-file serving arrived in `http`; `Mutex.with_try` removed; `sql.sqlite.Memory` needs the clock; cross-package `priv` reads refused). A survey from 0.0.22 to 0.0.22 reports nothing. If 0.0.19 is not installed, the rehearsal is recorded as blocked. |

### Wave 1: foundations and core (parallel)

| WP | Paths | Scope | Named risks |
|---|---|---|---|
| WP-10 | `pkg/vein/inflect` | All functions in contracts section 3; the English rule table; a conformance table of word pairs; a property test for the round trip. | Irregular plurals; acronyms; non-ASCII input. |
| WP-11 | `pkg/vein/crypto` | `Keys.Live`, `Keys.Fixed`; sign, verify, encrypt, decrypt, token; rotation; versioned formats; known-answer tests from the relevant RFCs; mutation checks on every verification branch. | Constant-time comparison; nonce reuse; purpose confusion; expiry at the boundary. |
| WP-12 | `pkg/vein/html` | `Markup`, the escaper, the builder state machine, `Hole` impls, `audit`, combinators (markup type and combinators superseded by Blood's `html` in wave 2d); a property test that no `str` hole can change the tag structure of the output; fuzz on literals. | Attribute contexts; raw-text elements; URL attributes; multi-byte text. |
| WP-13 | `pkg/vein/mime` | Multipart parse and build, entity parse, encoded words, quoted-printable, disposition parameters, content sniffing; limits; fuzz. | Boundary edge cases; header injection; nested depth; huge part counts. |
| WP-14a | `pkg/vein/dom` | Tokenizer, tree builder, selectors, serializer; fuzz. | Entity decoding; malformed nesting; selector grammar creep. |
| WP-14b | `pkg/vein/dom` | The sanitiser with `basic` and `strict` policies; a sanitiser bypass corpus written by the team. Starts after WP-14a merges; gets a second, security-focused reviewer (ruling P62). | Mutation XSS; size and depth limits. |
| WP-15 | `pkg/vein/i18n` | Tags, tables from locale files, lookup with fallbacks, interpolation, plural categories for the locales in the conformance table, date and time localisation, `negotiate`. | Plural rules; missing-key behaviour; key path collisions. |
| WP-16 | `pkg/vein/zone` | `Zones.System` with a cache, `Zone` layers, `Period` arithmetic, day and month boundaries across daylight-saving gaps and folds. | Ambiguous and skipped local times; month-end arithmetic; missing database. |
| WP-17 | `pkg/vein` (kernel files only) | `Env`, layered settings, `Secrets`, the credentials file format and functions, `Command` parsing. Starts after WP-11 merges (ruling P64). | Secret leakage in errors; precedence order; key file permissions. |
| WP-18 | `pkg/vein/model` | `Errors`, checks, `Validate`, `Fields` and `Named` derives, `Normalize`. The `Named` deriver calls `vein.inflect` at compile time, so that part starts after WP-10 merges. | Derive attribute validation; refined and optional field types. |
| WP-19 | `pkg/vein/cache` (not `db/`, `redis/`) | `Store.Memory` over the `cache` package, `Store.Null`, typed `fetch`; atomic `increment`; expiry with a test clock. | Atomicity of increment; key namespacing; stampede on `fetch`. |
| WP-1A | `pkg/vein/gen` (`plan/`) | `Plan`, `File`, `Edit`, `apply_edit`, `Field.parse`, naming helpers over `vein.inflect`. Starts after WP-10 merges. | Anchor idempotence; name validation; Blood reserved words. |
| WP-1B | `pkg/vein/template` | The template compiler (contracts section 27): the header, the three tags, standalone-tag whitespace, one unit per views folder, the hole-position check at compile time with path and line, the line map and `locate`, digests. Golden tests of generated source; a property test that compiling then rendering any template with text holes never changes the tag structure; fuzz on template text. Starts after WP-12 merges. | Blood statements split across tags; quotes and `%>` inside strings; unsafe hole positions; line numbers off by one. |

### Wave 2a: the web stack (parallel)

| WP | Paths | Scope | Named risks |
|---|---|---|---|
| WP-20a | `pkg/vein/record` (`relation/`) | `Relation` with all builders and terminals; `first` orders by the primary key (P75); `belongs_to`, `has_many`, `has_one`, `preload`. Recorder tests for emitted SQL on both dialects. | SQL injection through relation fragments; ordering of `first`. |
| WP-20b | `pkg/vein/record` (`model/`, facade, manifest) | `Model` and `Draft` derives (outputs subject to P76); `create`, `patch` with optimistic locking, `destroy`, `require`, `touch`, `increment`; unique-violation mapping (P74); timestamps. Tested over `sql.Recorder` and `sql.sqlite.Memory` (P66). Starts after WP-20a. | The lock-version race (mutation-checked); unique violation mapping. |
| WP-21 | `pkg/vein/record/schema/` | Migration DSL, `up_sql` and `down_sql` per dialect, `migrate`, `rollback`, `pending`, the migrator lock, `structure`, `check_schema`. | Irreversible operations; partial failure mid-migration; dialect type mapping. |
| WP-22 | `pkg/vein/web` (`visit/`, facade, manifest) | `Visit.open`, the request layers `Session.Live`, `Flash.Live`, `Cookies.Live`, `Csrf.Live`, `Current.Live` and their `.Memory` doubles, sessions with `SessionStore.Cookie` and `.Cache`, flash lifetime, cookie jars, CSRF tokens and check. A model check for flash and session behaviour. | Session fixation; token masking; cookie overflow; key rotation. |
| WP-23a | `pkg/vein/web/pipeline/` | `catch_all`; `before_routing` (host guard, TLS redirect, cross-origin preflight, static files through upstream's `http.serve_file`, method override from the form body, P77); proxy trust (P78). Calls `origin_of` (P67). Starts after WP-22. | Open redirects; host header attacks; path traversal; header injection; proxy trust. |
| WP-23b | `pkg/vein/web/pipeline/` | `finish` (cookies, headers, error pages, ETag, compression, the log record; calls `close_visit`, P67); `html`, `redirect`, `Format`, `fresh`, `rate_limit`, `send_file`; `serve` with signals and worker processes (P70, P81). Starts after WP-23a. | Header injection; leaking error detail; worker processes. |
| WP-24 | `pkg/vein/web/params/` | The bracket parser with limits, `ParamTree`, the `Params` derive, uploads through `vein.mime`, 400 answers. Fuzz and a conformance table. | Hash flooding; deep nesting; scalar-versus-nested key confusion. |
| WP-25a | `pkg/vein/view` | `Page`, tag and link helpers (including `meta_tag`, and the `link href` and `script src` helpers WP-26 hands off), `error_messages`, text, number and date helpers (`l`), `sanitize`, `markdown`, `cached`. Golden tests of rendered markup. | Escaping in every helper; locale-dependent formats. |
| WP-25b | `pkg/vein/view` | `Form`, including `password_field`; the CSRF field always present. Starts after WP-25a. | Escaping; the CSRF field always present; password inputs never prefilled. |
| WP-26 | `pkg/vein/assets` | `build`, `clean`, digests, stylesheet URL rewriting, `Manifest.Dev` and `.Live`, the import map, preload tags; `embed_source` and `Manifest.Embedded` only if S3 passed. | Cache headers; path traversal; digest stability. |
| WP-27 | `pkg/vein/job` (core files) | `Queue.Db`, `Queue.Memory`, `Queue.Null`, `enqueue`, `work`, retries with back-off, the failed set, graceful shutdown, `schema_sql`. A model check for the claim and lease protocol; a mutation check on the fencing token. | Double execution; lost jobs on crash; lease expiry versus slow jobs; the clock source. |
| WP-28 | `pkg/vein/mail` (not `smtp/`) | `Message`, `encode`, `Delivery.File`, `.Log`, `.Null`, `.Memory`, `deliver`. | Header injection; address parsing; attachment encoding. |
| WP-29 | `pkg/vein/mail/smtp` | The SMTP client: greeting, `EHLO`, STARTTLS and implicit TLS, `AUTH PLAIN` and `LOGIN`, dot-stuffing, timeouts, transient versus permanent errors. Tested against an in-process scripted server over the simulated network. | Downgrade on a failed STARTTLS; credential logging; line length limits. |
| WP-2B | `pkg/vein/testing` | `Browser`, `select`, job and mail helpers. Starts after WP-22, WP-23b and WP-27 merge (WP-27 for `perform_next`, P82). | Cookie handling that differs from the real pipeline; redirect loops. |
| WP-2C | `pkg/vein/web/record` | `reply`: the status for each record failure, HTML and JSON answers, the diagnostic page, the log record. Starts after WP-20b and WP-22 merge (it needs no part of WP-23). | Leaking error detail in production; wrong status for a failure. |

### Wave 2b: generators and acceptance (after every wave 2a package has merged)

| WP | Paths | Scope | Named risks |
|---|---|---|---|
| WP-2A | `pkg/vein/gen` (`generators/`), `apps/vein`, `tools/vein-accept`, `examples/blog` (handed over by the lead) | `vein.gen`: `app`, `model`, `controller`, `resource`, `scaffold`, `migration`. `veincli`: `new` (full and `--api`), `generate`, `views build`, `build`, `check` (regenerating views, mapping diagnostics to template lines, the view audit and anchor check), `test`, `db`, `routes` (with `--openapi`), `about`. Scaffolds write `.html.vein` templates; `--api` scaffolds write JSON actions and no views. The generated freshness test for view digests. App-binary commands wired through `vein.Command`. Golden tests. The acceptance tool of design section 9.16. The example app regenerated with `vein new` and `vein generate scaffold`, replacing the hand-written skeleton. Built in nine tasks after an opening task (ruling P90; briefs `plans/wp/briefs/WP-2A-<part>-brief.md`): `routes` (route table and OpenAPI text in `vein.web`), `app` (full app generator), `api` (`--api` app), `model` (model and migration), `scaffold` (controller, resource, scaffold), `cli` (the `vein` command core), `build` (the build pipeline), `accept` (`tools/vein-accept`), `blog` (the example app regenerated). `plans/wp_map.yml` keeps one `WP-2A` entry. `generate job`, `mailer`, `channel`, `authentication`, `vein dev`, `vein assets`, `vein credentials edit` and `vein ci` stay with WP-38/WP-39. | Generated code that fails lint; anchors; capability grants in generated manifests; values written into a generated manifest (tag, commit, path); the master key. |

### Wave 3: the rest of the default stack (parallel)

The plan is `docs/superpowers/plans/2026-12-26-vein-wave-3.md` (19 tasks). Task 1 opened the wave
(seams W3-1 to W3-32 except W3-17 and W3-28, spikes S12 and S13; ledger `## Wave 3 (lead)`). The
lead cut four work packages into parts (ruling W3-2); each part is one task with its own brief
(`plans/wp/briefs/WP-<id>-brief.md`), and `plans/wp_map.yml` keeps one entry per WP. Handed-over
paths are listed in the map's `note:` and in each brief.

| WP | Paths | Scope |
|---|---|---|
| WP-30a | `pkg/vein/turbo` | Task 8. Frames, stream actions, `respond`, signed stream names, `stream_from`, `broadcast`, written through `vein.html"..."` with `src` in URL holes (W3-32, PF-16). Starts after WP-34a merges. |
| WP-30b | `pkg/vein/gen/generators/app/` (handed over by WP-2A), `pkg/vein/gen/generators/scripts/` (`files.blood`, `hotwire.blood`), `tools/vein-embed` | Task 12. Generated full apps with live updates and files by default (W3-16): `Site.Root`, `Site.Tick`, the cable and storage layers and tables, `Files` mounted in `Site.Web` with `Site.Root.check_head` refusing the disk-upload `PUT` (100 MiB plan on the route) with 404 before the body until WP-31b (PF-6 as built), Turbo and Stimulus embedded (W3-15) and written into `assets/vendor/`. Starts after WP-31, WP-30a and WP-32 merge (PF-3). |
| WP-31 | `pkg/vein/storage` (core files, facade, manifest) | Task 3. `Blobs.Disk`, `.Memory`, `store` (W3-8 types), `attach`, `attached`, `detach`, `purge`, `signed_path` with the clock, the `Files` service (`show`, `redirect`; W3-8 headers), the W3-9 status table, `schema_sql`, content sniffing. Does not touch `uploads.blood` (PF-2). |
| WP-31b | `pkg/vein/storage/js/`, `pkg/vein/storage/uploads.blood` and its tests, `pkg/vein/gen/generators/scripts/vein_upload.blood`; modifies `files.blood`, `blob.blood`, `blobs.blood`, `generators/app/site.blood`, `config_files.blood`, `assets_files.blood`, `scripts/files.blood` | Task 19. Direct uploads v1 (W3-29, contracts 19): `Files.direct_upload` and `disk_upload`, `Blobs.upload_target` (S3 presigned `PUT`, base64 checksum, PF-15), `blob_from_signed`, the original `vein_upload.js` (W3-27, W3-30). Starts after WP-31, WP-33, WP-30b and WP-38b merge. |
| WP-32 | `pkg/vein/storage/media/` | Task 9. `variant` through `image` (crop and pad over the pixel buffer); `Previewer.Tools` (W3-19, W3-19a) and `.None`; `analyze` and `preview`; analysis through `ffprobe`; time and size limits; blocked-gate reporting when tools are absent. Starts after WP-31 merges. |
| WP-33 | `pkg/vein/storage/s3` | Task 7. Signature V4 through `Keys.mac_with` (W3-14), put, get, range, remove, presigned URLs, retries of transient failures; tested against recorded exchanges with the stub HTTP client and AWS's published examples. |
| WP-34a | `pkg/vein/cable` (core, `listeners.blood`) | Task 2. `PubSub.Memory`, `.Db` with trimming (W3-6), `Listeners.Memory` (W3-4), the SSE endpoint, `answer`, `forget` and `pump` per the S4 ruling, signed streams (W3-5), `stream_path`. |
| WP-34b | `pkg/vein/cable/js/`, `pkg/vein/gen/generators/scripts/vein_cable.blood`, `pkg/vein/gen/generators/channel.blood` (created; handed over after WP-38b merges); modifies `config_files.blood`, `assets_files.blood`, `scripts/files.blood` | Task 13. The WebSocket endpoint and channels (W3-17) with the wire protocol (W3-28) and the original `vein_cable.js` (W3-27, W3-30). Spike S12 passed, so it runs. Starts after WP-34a, WP-38b and WP-31b merge. |
| WP-34c | `pkg/vein/cable/pg`, `pkg/vein/cable/redis` | Task 11. `PubSub.Pg` (calling WP-34a's shared SQL functions, PF-11; its real `needs`, PF-12) and `PubSub.Redis` (a private `Wire`, PF-10). Starts after WP-34a merges. |
| WP-35 | `pkg/vein/job` (`recurring/`, `steps/`, `outbox/`; handed over: `queue`, `db`, `memory`, `worker`, `envelope`, `errors`, `job` and their tests) | Task 6. Recurring tasks (`schedule` with run-row de-duplication, `recurring_from_toml`), continuations (`Steps`, `Cursor`), concurrency limits across processes, the outbox and relay (S13 passed), `Queue.failed`, `revive`, `remove`, `trim_failed` for `<app> jobs failed`, `retry` and `discard` (W3-10). |
| WP-36 | `pkg/vein/cache/db`, `pkg/vein/cache/redis` | Task 4. The two cache adapters under the W3-13 guarantees and one conformance table (PF-8, PF-9). |
| WP-37 | `pkg/vein/record/extras/` (handed over: `pkg/vein/record/time.blood`, `pkg/vein/record/schema/`) | Task 5. `Enum` derive, `Sealed` column impls, signed ids, `lock()`, bulk insert and upsert, scoped database selection, through and polymorphic association helpers, `check_times` and strict `Time.from_val` (W3-21), the deprecated-accessor lint marker (W3-12). |
| WP-38a | `apps/vein` (handed over by WP-2A; also `pkg/vein/credentials*.blood`, `pkg/vein/assets/build.blood`) | Task 10. `vein dev` (polling watcher, rebuild, restart, asset rebuild; S9 failed as measured, so WP-38a implements the hand-over in `vein dev` and re-measures against the 3 s target, P39), `credentials`, `assets`, `ci`, offline `vein new`, the deprecated-accessor warning in `vein check`. |
| WP-38b | `pkg/vein/gen/generators/` except `deploy/` and `scripts/` (handed over by WP-2A) | Task 14. Generators for job and mailer (with the preview table and its development route); the generated `main` (W3-18) with the `jobs schedule`, `relay`, `failed`, `retry`, `discard` arms (PF-7) and `db check` calling `check_times`. The vendored scripts are WP-30b's; WP-38b does not copy them. |
| WP-38c | the authentication generator; `pkg/vein/web/record/` (handed over) | Task 15. `vein generate authentication` (design 9.16; PF-22) and `vein.web.record.reply` honouring `json_errors`. Starts after WP-38b merges. |
| WP-39 | Generator templates under `pkg/vein/gen/generators/deploy/`; `pkg/vein/web/pipeline/early.blood`, `pipeline.blood`, `serve.blood` (handed over, PF-0) | Task 16. The generated Dockerfile (fetching Vein from `https://github.com/igbanam/vein.git` at the app's tag or commit, P85), Kamal config, the Dockerfile `CMD` using `serve --prepare` (W3-11; the arm itself is WP-38b's, Task 14), the `/up` exemption (W3-26), drain on `SIGTERM`, trusted-proxy defaults, `VEIN_ENV=production`, zone data, the "unaudited crypto" notice in generated READMEs, the `serve --workers` exit message, a real `docker build` (owner Q8; PF-23). Starts after WP-38c merges. |
| WP-03c | `examples/blog` (lead-owned) | Task 17. The example app grows by hand (W3-23): a live index, a cover image with a variant, a recurring clean-up job, authentication; gate 8 gains the wave 3 steps; the manual browser check (W3-30). Task 18 is the wave exit. |

### Wave 4: remaining components and hardening

| WP | Paths | Scope |
|---|---|---|
| WP-40 | `pkg/vein/mailbox` | Inbound parsing, raw storage, the routing `match`, relay ingress with a shared secret, the clean-up job. |
| WP-41 | `pkg/vein/richtext` | The content model, sanitise on write, attachment embeds by signed id, rendering, plain-text conversion. |
| WP-42 | `skills/vein`, package READMEs, the sample checker in `tools/vein-check` (by hand-off) | The site's documentation held to the code by a sample test; package READMEs; `skills/vein/SKILL.md` (owner, 2026-12-27; ruling W4-2: the site is the guide, there is no `docs/guide`). "A drift test compiles every code sample" means: every Blood sample on the site, in the READMEs and in the skill is a verbatim slice of code the gates compile, or is marked as an illustration with its reason (W4-26 to W4-28). Built in two tasks (W4-5): WP-42a the checker and the samples' sources, WP-42b the READMEs and the skill. |
| WP-3A | Sweep | The PostgreSQL pass: every recorder test for the PostgreSQL dialect; dialect-specific paths (advisory lock, `SKIP LOCKED`, `LISTEN`/`NOTIFY`); an integration run when a server is available (decision D10 assumes none), otherwise recorded as blocked. |
| WP-43 | Sweep | Hardening: longer fuzz campaigns; `blood bench` baselines as regression gates; a security review against design section 10.1; the parity matrix audited row by row; retention settings checked for every store that can hold personal data. |
| WP-44 | `tools/vein-release` | Build and package the self-contained `vein` binary (no data folder, ruling P92) for macOS arm64, Linux arm64 and Linux x86-64 (owner, 2026-12-27, OQ-3; ruling W4-40); version stamping. |

A sweep WP touches many packages. The lead runs it alone on the folders it needs, when no other
WP is live there, and it is reviewed package by package.

Wave 4 as planned (`docs/superpowers/plans/2026-12-27-vein-wave-4.md`, approved by the owner
2026-12-27; rulings W4-1 to W4-41 in the ledger, "Wave 4 (lead)"): one wave, one release,
`v0.6.0`. The six work packages are built in fourteen tasks (W4-5), each with its brief under
`plans/wp/briefs/` and its row in `plans/STATUS.md`:

| Task | Work package | What |
|---|---|---|
| 1 | WP-4-open | Open the wave: the rulings, contracts 28 and 29, the pending stubs, the version, the briefs. |
| 2 | WP-40 | `vein.mailbox`, the package. |
| 3 | WP-41 | `vein.richtext`, and `vein.dom`'s `sanitize_embeds` and `plain_text`. |
| 4 | WP-42a | Samples and versions held to the code (`tools/vein-check`). |
| 5 | WP-40g | The generators that put mailboxes and rich text into apps (WP-40 and WP-41, the app side). |
| 6a | WP-3A-a | PostgreSQL on a real server, the packages; `tools/vein-pg`. |
| 6b | WP-3A-b | PostgreSQL on a real server, generated apps. |
| 7 | WP-43a | Routed fixes. |
| 8 | WP-43b | Clean-up and retention in the packages. |
| 9 | WP-43c | The security audit against design 10.1, and its fix wave. |
| 10 | WP-43d | Measurements: benchmarks as gates, the fuzz campaign. |
| 11 | WP-42b | Package READMEs and the skill. |
| 12 | WP-44 | Release tooling: `tools/vein-release`, the build stamp. |
| 13 | lead | The example app, gate 8, the release notes, the site and the README. |
| 14 | lead | The exit: the browser pass, the final review, the release candidate, the checkpoint. |

WP-3A's integration run is no longer assumed blocked: the owner allowed real PostgreSQL servers
(2026-12-27, OQ-1), PostgreSQL 19 and 15 from Docker Hub on loopback (W4-6).

### Wave 5: the rich-text editor

The owner's decisions E1 to E10 (2026-12-30; design `docs/superpowers/specs/2026-12-30-vein-richtext-editor-design.md`,
approved, untracked; design 9.14 and section 14, O4 closed) give a generated app's `rich_text` field
a real editor: Lexxy, vendored. One wave, one release, `v0.7.0` (plan
`docs/superpowers/plans/2026-12-30-vein-wave-5-editor.md`, untracked; rulings W5-1 to W5-15 in the
ledger, "Wave 5 (lead)"). Ten tasks, each with its brief under `plans/wp/briefs/` (Tasks 2 to 7)
and its row in `plans/STATUS.md`:

| Task | Work package | Paths | What |
|---|---|---|---|
| 0 | WP-5-spike | (scratch, nothing committed) | The throwaway spike: Lexxy under Vein's policy in three browsers; findings `plans/wp/WP-5-spike.md`. |
| 1 | WP-5-open | `plans/`, the three design documents, `AGENTS.md`, the stubs | Open the wave: rulings, contracts, design, pending stubs, `vein` 0.7.0, the briefs. |
| 2 | WP-50 | `vendor/lexxy`, `pkg/vein/gen/generators/scripts/lexxy.blood` | Vendor Lexxy (owner sees version and checksums first, W5-3) and embed it (W5-4). |
| 3 | WP-51 | `pkg/vein/dom/retag*.blood`, `pkg/vein/richtext` | `vein.dom.retag`; `vein.richtext`'s `from_editor`, `to_editor`, `embed_answer` and the grown policy (W5-6, W5-7, W5-9, W5-12). |
| 4 | WP-52 | `pkg/vein/web/config.blood` and its policy assembly | `web.editor_images` and `EDITOR_IMG_SOURCE` honoured (W5-10). |
| 5 | WP-53 | `pkg/vein/richtext/js`, `pkg/vein/gen/generators/scripts/vein_editor_upload.blood`, the `tools/vein-check` rules | The upload stand-in `vein_editor_upload.js` and the checks that hold it and Lexxy (W5-5, W5-13). |
| 6 | WP-54 | `pkg/vein/view/editor*.blood` | `vein.view.rich_text_editor` (W5-8, W5-15). |
| 7 | WP-55 | the generators, `apps/vein` | The editor in apps: the first `rich_text` field, `vein generate editor`, the embed route, the form (W5-11, W5-15). |
| 8 | WP-5-read | `examples/`, `site/`, `README.md`, release notes (lead) | The example app moved by hand, gate 8, what users read. |
| 9 | WP-5-exit | (lead) | The exit: the browser pass (W5-14), the final review, the release candidate, the checkpoint. |

## 7. Dependency graph

```text
wave 0    WP-00 -> WP-01 -> WP-02 -> WP-03 -> WP-04 -> owner go-ahead
          WP-05 after WP-02, alongside WP-03 and WP-04
wave 1    WP-10 .. WP-19 in parallel, at most three at once;  WP-18 (Named) and WP-1A after WP-10;
          WP-1B after WP-12;  WP-17 after WP-11;  WP-14b after WP-14a
wave 2a   Task 1 (open the wave) first, alone; then at most three at once, each task after its dependencies:
          WP-20a -> WP-20b -> WP-25a -> WP-25b;  WP-22 -> WP-23a -> WP-23b -> WP-2B;
          WP-21 -> WP-27 -> WP-24 (after WP-22) -> WP-26 -> WP-28 -> WP-29 -> WP-2C (after WP-22);
          WP-2B after WP-23b and WP-27;  WP-25a after WP-22;  then WP-03b (the example app) after all of them
          (the plan's schedule, `docs/superpowers/plans/2026-12-25-vein-wave-2a.md`)
wave 2b   WP-2A after all of wave 2a
wave 3    Task 1 (open the wave: 1a spikes, 1b seams, 1c documents) first; then at most three at once,
          each task after its dependencies (the plan's schedule, PF-3):
          WP-34a -> WP-30a (after 34a) -> WP-30b (after 31, 30a, 32) -> WP-38b (after 37, 35, 38a, 30b)
            -> WP-38c -> WP-39;
          WP-31 -> WP-32 -> WP-33 -> WP-31b (after 31, 33, 30b, 38b) -> WP-34b (after 34a, 38b, 31b);
          WP-35 -> WP-37 -> WP-36 -> WP-38a -> WP-34c (after 34a);
          WP-31, WP-33, WP-35, WP-36, WP-37, WP-38a need only Task 1;
          then WP-03c (Task 17, the example app) after all of them, and Task 18 (the wave exit)
wave 4    Task 1 (open the wave) first, alone; then at most three at once, each task after its
          dependencies (the plan's schedule, `docs/superpowers/plans/2026-12-27-vein-wave-4.md`):
          A  Task 2 (WP-40 mailbox), Task 3 (WP-41 rich text), Task 4 (WP-42a samples and versions)
          B  Task 5 (WP-40g generators; after 2, 3), Task 6a (WP-3A-a PostgreSQL packages; after 2, 3),
             Task 12 (WP-44 release tooling; after 4)
          C  Task 7 (WP-43a routed fixes; after 5), Task 8 (WP-43b clean-up and retention; after 6a)
          D  Task 6b (WP-3A-b PostgreSQL apps; after 6a, 7), Task 9 (WP-43c the audit, read-only;
             after 5, 7, 8), Task 10 (WP-43d measurements; after 8);
             Task 9's fix wave starts when 6b and 10 have merged
          E  Task 11 (WP-42b READMEs, skill; after 9)
          then Task 13 (the example app, gate 8, what users read; after all) and Task 14 (the exit).
          Every file under `pkg/vein/gen/` and `apps/vein/` is held by one task at a time: Task 5,
          then Task 7, then Task 6b (Task 12 holds only `apps/vein/main.blood`, `about.blood` and
          their tests). A trunk verify runs after Task 1 and after each of the groups A to E.
wave 5    Task 0 (the spike, throwaway) alone; then Task 1 (open the wave) alone; then at most three
          at once, each task after its dependencies (the plan's schedule,
          `docs/superpowers/plans/2026-12-30-vein-wave-5-editor.md`):
          A  Task 2 (WP-50 vendor and embed Lexxy), Task 3 (WP-51 vein.dom.retag, vein.richtext),
             Task 4 (WP-52 vein.web editor images)
          B  Task 5 (WP-53 the stand-in and its checks; after 2, 3), Task 6 (WP-54 vein.view
             helper; after 2)
          C  Task 7 (WP-55 generators and the `vein` tool; after 3, 4, 5, 6)
          then Task 8 (WP-5-read, the lead; after 7) and Task 9 (WP-5-exit, the lead).
          A trunk verify runs after Task 1 and after each of the groups A to C.
```

Because wave 0 freezes the seams, a later WP may start early against stubs when capacity
allows. The lead decides, and the brief names which stubs are still stubs.

## 8. What each wave delivers

| After | A developer can |
|---|---|
| Wave 0 | Build and run a hand-written one-resource app as a single binary. |
| Wave 1 | Use the foundation libraries on their own: inflection, signing, safe markup, MIME, HTML sanitising, translation, time zones, validation, caching. |
| Wave 2 | Run `vein new` and `vein generate scaffold`, migrate, and ship a database-backed HTML and JSON app with sessions, CSRF protection, mail and background jobs. |
| Wave 3 | Add live page updates, file uploads with image variants and previews, recurring and resumable jobs, authentication, a watch-and-rebuild dev loop, and deploy with Docker or Kamal. |
| Wave 4 | Receive mail, store rich text, read documentation whose code samples a test holds to the code, run on PostgreSQL behaviour that was exercised against a real server, rely on measured performance and a reviewed security posture, and install `vein` as a download. |
| Wave 5 | Edit a `rich_text` field in a real editor (Lexxy): formatting, tables, code blocks and file embeds that upload through Vein's own direct-upload protocol, saved in Vein's stored format and opened again for editing; add it to an app made by 0.6.0 with `vein generate editor`. |

## 9. Toolchain upgrades

The workspace pins the Blood `0.0.25` release. Upgrades happen between waves, never during
one, and follow design section 10.8. The trigger is the end of a wave, or the owner asking.

| Step | Who | What |
|---|---|---|
| 1 | Lead | Run `blood update`. If the version did not change, write "no new Blood release" in the checkpoint report and stop. |
| 2 | Cheap agent | On a branch: `blood run vein_upstream.main -- survey --to <new>` then `impact`. Summarise upstream's release notes for every version in between, quoting each "Breaking changes" entry. |
| 3 | Lead | Classify every finding: break, capability, fact flipped, stand-in overtaken, convention. Decide by the rule in design section 10.8: fix breaks, capability and convention changes without asking; rule on anything that overturns a C-numbered call and record it; take anything touching a D-numbered decision or the approved dependency list to the owner first. |
| 4 | Lead | Update the design (facts, calls), the contracts, the tool's tables and the probes. Documents lead code. |
| 5 | Implementers | One upgrade WP per affected package, owned by path as usual, with the normal gates. A stand-in that upstream now covers is deleted in this WP, not kept beside the upstream version. |
| 6 | Lead, then trunk verifier | Move the pin in `workspace.blood`, run `blood pkg update`, merge the upgrade WPs, run the trunk gates and the acceptance tool. |
| 7 | Lead | Record a new `baseline`. Add a dated HANDOVER entry. Put "what changed in Blood, what Vein changed in response, what was ruled" in the checkpoint report. |

Until WP-05 has merged, steps 2 and 3 are done by reading release notes and running the gates
under the new toolchain. If upstream removes something Vein relies on with no replacement, the
lead stops and brings the owner the options.

## 10. Stop conditions

An implementer stops and reports instead of proceeding when:

- a seam cannot compile or needs a new operation;
- a dependency outside the approved list seems necessary;
- a gate cannot run;
- a security-relevant behaviour is ambiguous;
- the WP is growing past one round (split it by dependency and report the proposed cut).

The lead stops and asks the owner when:

- the approved dependency list would change;
- a spike fails and its fallback changes what app developers see;
- an open item in design section 14 becomes blocking;
- a wave has shipped (the checkpoint);
- upstream changes force a redesign.
