# Vein: a convention-driven web framework for Blood

Status: frozen at wave 0; the seams it names compile (contracts document)
Date: 2026-12-24
Feature reference: Ruby on Rails 8.1.4.1 on Ruby 4.0.10 (the stable releases on this date)
Toolchain: the Blood 0.0.25 release (`anomalyco/blood`, tag `v0.0.25`), macOS arm64 and Linux.
First-party packages resolve to that tag. The local Blood checkout is on a different commit and
is reading material only: an API counts as available only when it exists in the release. The
design was first checked on 0.0.19 and re-checked on 0.0.22 the same day; section 10.8 says how
Vein follows Blood from here on.

Companion documents, in the same folder:

- `2026-12-24-vein-contracts.md`: the package seams that parallel agents code against.
- `2026-12-24-vein-work-packages.md`: work packages, waves, gates, spikes and the delivery protocol.

This document is the authority. Where a companion disagrees with it, this document wins and the
companion is corrected.

---

## 1. Intent

Blood has an HTTP server, a SQL interface, and many small libraries, but nothing that ties them
into a full-stack, convention-driven way to build a web application. Vein is that framework. It
takes the architecture and conventions that Rails 8.1 proved (model, view, controller, migrations,
jobs, mail, storage, real-time updates, generators, one command to start) and expresses them the
way Blood wants code written.

Two binaries come out of it:

1. `vein`, the project tool. It creates apps, generates code, runs the dev loop and builds.
2. The app itself. Every app Vein generates compiles to one native binary that serves HTTP and
   is also its own admin tool (`blog serve`, `blog db migrate`, `blog jobs work`).

Vein is original work under its own name. Rails is the feature reference: we match what it does,
not how its source is written, and we write our own code, tests and documentation.

## 2. Goals, non-goals, anti-goals

### Goals

| # | Goal |
|---|---|
| G1 | `vein` is a compiled, self-contained binary with no runtime other than the Blood toolchain it drives. There is no data folder: everything `vein new` and `vein generate` write is text inside `vein.gen`, and the vendored scripts are embedded as text constants checked against `vendor/hotwire/SHA256SUMS` (ruling P92). |
| G2 | A generated app is a single compiled binary: web server, job worker and admin commands. |
| G3 | Cover the Rails 8.1 component set (section 9 and the parity matrix in section 12), phased. |
| G4 | Blood conventions win: the style guide, the Lexicon, effects in signatures, zero `unsafe`. |
| G5 | No dependency outside the approved list in section 5. Any new one stops work and goes to the owner. |
| G6 | Buildable in parallel: frozen seams, one owner per package, no shared mutable files. |
| G7 | Maintainable by agents and people: small packages, one concept per type, tests as sentences. |
| G8 | Safe by default: escaping, CSRF, signed and encrypted cookies, parameter allowlists, no traps on request data. |

### Non-goals for version 1

| Non-goal | What exists instead |
|---|---|
| Running Ruby code, gems or existing Rails apps | Apps are written in Blood. |
| An interactive console (REPL) | `blood run script.blood` for one-off scripts. For SQL, `<app> db console` is not available; use the database's own client (`sqlite3`, `psql`) (ruling W4-37). |
| MySQL or MariaDB | SQLite (default) and PostgreSQL. The adapter seam is `sql.Db`; a MySQL client is a later package. |
| Browser-driven system tests | Request tests through the loopback caller, plus HTML assertions. Extension point documented. |
| YAML fixtures | Typed fixture functions written in Blood. |
| Template files read or interpreted at run time | Template files are compiled into Blood view functions before the build (D11). |
| `importmap pin` downloads | The rich-text editor is no longer a non-goal: from wave 5 Lexxy is vendored (owner, 2026-12-30; section 14, O4 closed). Pins still never download anything. The WebSocket client and the direct-upload script are in version 1 as Vein's own small scripts (owner, 2026-12-26; W3-22), not third-party bundles. |
| Importing bcrypt password hashes | Argon2id from `std.crypto`. |
| Windows | Blood marks Windows experimental. Revisit when upstream does. |
| Google Cloud Storage and Azure native clients | Disk and S3-compatible storage. Rails 8.1 itself removed its Azure service. |

### Anti-goals

These would make Vein a failure even if every feature worked:

- Hidden I/O: lazy-loaded associations, implicit queries in views, callbacks that send mail.
- Runtime registries or reflection to imitate Ruby's dynamism.
- Global mutable state. Every ambient capability is a service named in `needs`.
- A trap reachable from request data. A trap kills the whole server process.
- Check-then-act where the database can enforce the rule (uniqueness, counters, claims).
- Forking or patching upstream Blood packages.
- Copying Rails source, tests or guide text.

## 3. Constraints we verified

Facts confirmed by eight throwaway probes, run on toolchain 0.0.19 and run again on 0.0.22
with the same results. Each probe was a small package outside the Blood repository, using
first-party packages fetched at the release tag, checked with `blood test`. Every upstream API
this design names was also checked for presence in the 0.0.22 packages.

| # | Fact | Consequence |
|---|---|---|
| F1 | Blood has no reflection, inheritance, imports or REPL. A closure that captures is passed straight into a call, never stored. From 0.0.23 a function or a closure that captures nothing can be stored or returned as a `fn(T) -> R` value (ruling U5). | Rails' runtime discovery becomes compile-time composition. |
| F2 | A third-party package can define a `@deriver` with its own attribute struct (probe 3 passed). A deriver can emit `impl`, `fn`, `struct`, `enum`, `layer` and `const` items, but emitted functions cannot be generic. Upstream's 0.0.24 release note says "default/layer-step calls and external `@derive` outputs [are] bounded by writer package grants" (its statement; no guide topic spells the rule out, and Vein did not measure its edges). What was measured on 0.0.25 (ruling B10): Vein's derivers write one function with `needs` (`T.require`, `sql.Db`), and a generated app with the grants `vein new` writes checks, lints and passes its tests. | Class macros become derives where the compiler can see everything, and generated source where it cannot. |
| F3 | A third-party package can define a tagged string with `@interpolator`, and holes are typed by a trait (probe 1 passed). | Views are Blood functions using an auto-escaping `vein.html"..."` string. |
| F4 | A helper function can `provide` a stateful layer for the duration of a call (probe 2 passed). | Request-scoped state is a request-scoped layer. |
| F5 | Controllers written as `@derive(http.Api)` services, mounted under a root service, read and change per-request state supplied by a layer holding `Shared<Mutex<T>>`; the root reads that state back after the action (probe 5 passed, test called through `http.call` with no socket). From 0.0.23 the derive puts everything it emits under `<Service>.Http`: the adapter layer `Site.Http.App`, `Posts.Http.Routes`, `Posts.Http.Url`, `Posts.Http.handle`, `Site.Http.contract()` (`Site.App`, `Posts.Routes`, `Posts.Url`, `Posts.handle`, `Site.contract()` on 0.0.22, the released v0.1.0) (ruling U4). | This is Vein's composition root. See section 7. |
| F6 | First-party packages fetch into an outside workspace with `source: .Blood` and lock to the compiler's release tag (probe 4: "4 verified dependencies"). The app's root manifest must grant each transitive capability. | Vein lives in its own repository. `vein new` must write complete `deps` and `grants`. |
| F7 | A layer can implement several services (`sql.sqlite.Memory: sql.Db, Sqlite`). A wrapping layer can override some operations and forward the rest with `..`. | Services whose operation names differ can share a layer; the request services that share `get`, `set` and `remove` each get their own layer over the one visit (`Session.Live` ... `Current.Live`, ruling P31). Controller filters are wrapping layers. |
| F8 | Service operations declare no `needs`; the layer does. Trait functions take no `needs`. | Anything that performs I/O is a function or a layer, never a trait method. |
| F9 | There is no file-embedding feature. Constants and byte literals are the only way data enters a binary. | Assets and locale files are embedded by generating Blood source, or shipped beside the binary. |
| F10 | `http.serve` runs one reactor. `sql.Db` is not `shareable`. Blocking work in a handler blocks the reactor unless offloaded. | The concurrency model is an explicit design item (section 10.4) with a spike. |
| F11 | A root layer can register catch-all routes with the server, hold its own compiled `http.Router` as layer state, change `req.head.method` in place, answer some paths itself, and send the rest through `http.dispatch(router, mut req)`; unmatched paths and methods still answer 404 and 405 (probe 6 passed). | Vein runs code before routing: method override, static files, host checks. |
| F12 | Upstream is pre-alpha with zero backward compatibility, takes no outside pull requests, and labels `std.crypto` and `tls` unaudited. | Pin the toolchain. Wrap, never fork. Crypto sits behind one seam. |
| F13 | `@derive(sql.Table)` already emits `find`, `insert`, `update`, `delete`, typed columns and `CREATE TABLE` text. `sql` has forward-only migrations, transactions, savepoints, batching and a recorder test double. | The record layer builds on `sql`; it does not replace it. |
| F14 | `pkg/watch` and `pkg/walk` use C FFI. | The dev loop uses a polling watcher written against `std.sys.Fs`. No FFI anywhere in Vein. |
| F15 | A package's capability ceiling must cover every capability of everything it depends on, directly or not. A package with `caps: []` that depends on `http` is refused (probe 7). `http` needs `.Clock, .Fs, .Net, .Process, .Random, .Scheduler`; `config` needs `.Env, .Fs`. | Leaf packages do not depend on `http` or `config`. Markup has its own type; packages take plain `Config` values and the app loads them. |
| F16 | An `impl` is refused unless its package defines the trait or the type (probe 8: `orphan_impl`). | `vein.record` cannot be given an `http.Status` impl from outside, and must not depend on `http`. Record failures reach HTTP through a bridge function. |
| F17 | Every upstream API named here exists in 0.0.22, including `http.serve_file` and `http.check_conditions`, which were missing from 0.0.19. | Vein uses upstream's static-file serving, ranges and conditional requests. The three days between 0.0.19 and 0.0.22 already changed this fact once, which is why section 10.8 exists. |
| F18 | From 0.0.22 a package cannot read another package's `priv` struct fields (`sealed_field_read`). | Every Vein type that hides a field offers a public accessor for what other packages may read. |
| F19 | A package listed in `deps` cannot also receive a `Grant`; its authority is the `caps` on its `Dep` (found while locking a probe manifest). | `vein new` writes capabilities on the `Dep` for direct dependencies and grants only for indirect ones. |

## 4. Approaches considered

**1. Idiomatic Blood framework with Rails' architecture (chosen by the owner).** Apps are Blood
code. Class macros become derives or generated source, globals become services, views are
type-checked functions. It follows Blood conventions and compiles to one binary. The cost is
that app code does not look like Ruby, and some Rails conveniences become explicit lines.

**2. A Ruby-syntax front end that translates to Blood.** It would look most like Rails. It means
designing and maintaining a second language, and Ruby's dynamic features (open classes,
`method_missing`, runtime `define_method`) cannot be translated faithfully to a language with no
reflection. Rejected: it works against the instruction to follow Blood conventions.

**3. A Ruby interpreter written in Blood, running real Rails.** Highest fidelity and by far the
most work. The result is an interpreter plus scripts, which is not "compiled like Go or Crystal".
Rejected.

## 5. Decisions

### Owner decisions (2026-12-24)

| # | Decision |
|---|---|
| D1 | Approach 1: idiomatic Blood. |
| D2 | Cryptography and TLS are pure Blood (`std.crypto`, `tls`), behind one swappable seam, shipped with a clear "unaudited" notice. Production HTTPS is expected to terminate at a reverse proxy the operator runs. |
| D3 | Turbo and Stimulus are vendored as pinned, checksummed static files. They are the only non-Blood code, and the two Vein-authored scripts of O4 (owner, 2026-12-26; W3-22). From wave 5 the rich-text editor Lexxy is vendored the same way, and a third Vein-authored script, the editor's upload stand-in, joins them (owner, 2026-12-30; E1, E2, E3, E7; ruling W5-2). |
| D4 | The framework is named `vein`. That is the CLI command and the root namespace. |
| D5 | Version 1 includes: the OS time-zone database (read at run time), generated Docker and Kamal deploy files, and video/PDF previews through `ffmpeg` and `poppler` tools when installed. Browser system tests are not in version 1. |
| D6 | The toolchain is Blood 0.0.30 (owner, 2027-01-01: "We need to be at 0.0.30"; 0.0.25 before). At the end of every wave the lead runs `blood update`; if Blood changed in a way that affects Vein's design, Vein's shape is updated to match. |
| D7 | Development includes a part that, on a trigger, looks through what changed in Blood and adjusts Vein accordingly. It is repository tooling, not part of the framework apps use (section 10.8). |
| D8 | There is an owner checkpoint after every wave. |
| D9 | Vein is published at https://github.com/igbanam/vein (owner, 2026-12-25; the folder was renamed from `blood-rails` to `vein` the same day). Apps fetch it by tag or commit as `.Git` dependencies, so an app developer needs no checkout of Vein or Blood. `--vein-path` is a contributor option (ruling P85). The owner pushes `release` and tags; agents never push. |
| D11 | Views are template files by default: `app/views/<folder>/<name>.html.vein`, compiled by `vein` into view functions before the build. Writing a view directly as a Blood function stays allowed. Both forms use the same escaping engine. |
| D12 | `vein new --api` produces an API-only app meant to sit behind a separate frontend (section 9.18). |
| D10 | The defaults proposed for the other open items stand: no Rails install as a test oracle; MIT licence; at most three strong implementers at once; the first work package downloads the Turbo and Stimulus builds and shows the owner version, source and checksum before committing; no real PostgreSQL, SMTP or S3 endpoint is assumed for gates. |

### The approved dependency list

Anything not on this list is a decision point: stop and ask the owner.

| Kind | Allowed |
|---|---|
| Blood standard library | all of `std` |
| First-party Blood packages (`source: .Blood`) | `http`, `sql`, `sql.sqlite`, `sql.pg` (with their own transitive `bsqlite`, `pg`, `tls`, `tls.io`, `schedule`), `crypto` (owner, 2027-01-01: "embrace the new dependency"; Blood 0.0.30's `sql.pg` and `pg` depend on it, and `sql.pg` needs a `crypto.Crypto` layer the caller provides, which is `crypto.Unaudited` under D2), `config`, `toml`, `yaml`, `log`, `cache`, `pool`, `regex`, `md`, `image`, `time`, `redis`, `ratelimit`, `decimal`, `html` (owner, 2026-12-25: "also adopt the first party html from Blood"), and `verify` as a test dependency |
| Vendored data | Turbo and Stimulus JavaScript builds (MIT), pinned by version and SHA-256; Lexxy 1.0.7, MIT, vendored from the `lexxy` gem's bundled build, with the notices of the libraries bundled in it (owner, 2026-12-30; E1, E2, E7; ruling W5-2; `vendor/lexxy/`; the owner approved 1.0.7, the newest `lexxy` gem release, with its checksums on 2026-12-30, before it was committed, W5-3) |
| Vein-authored JavaScript | `vein_cable.js`, `vein_upload.js` (owner, 2026-12-26), `vein_editor_upload.js` (owner, 2026-12-30; E3, W5-2): `pkg/vein/cable/js/vein_cable.js`, `pkg/vein/storage/js/vein_upload.js` and `pkg/vein/richtext/js/vein_editor_upload.js`, each listed in its folder's `SHA256SUMS`, no dependencies, no build step, no JavaScript tool (W3-22, W3-27, W5-5; contracts 20, "Vein-authored scripts") |
| Run-time environment | the OS zoneinfo directory; `ffmpeg`, `ffprobe`, `pdftoppm` when present |
| Generated text | Dockerfile, Kamal `deploy.yml`, CI config |
| Vein itself, in generated apps | `.Git { url: "https://github.com/igbanam/vein.git", tag \| rev, path: "pkg/vein/<x>" }` (D9); never inside the Vein workspace |
| Forbidden without a new decision | any `.Git` dependency other than Vein itself, any `ffi` block or `allow_ffi`, any C source, any other JavaScript, any network download during build or generation |

A tool in the repository (`tools/vein-check`, written in Blood) reads every `package.blood` and
fails the build on anything outside this list. It runs in every work package's gate.

### Designer's calls

These are my choices. Each is cheap to reverse now; tell me which to change.

| # | Call | Reason |
|---|---|---|
| C1 | One family root package `vein` with dotted children (`vein.web`, `vein.record`, ...). | Blood allows a child package exactly at a capability or optional-dependency boundary (`sql.pg`, `ui.desktop`). Each Rails component is one. A family root also avoids colliding with upstream nouns such as `cache`, `log`, `time`. |
| C2 | Controllers are `@derive(http.Api)` services. Vein writes no router derive of its own. | Upstream's derive already emits routes, typed reverse URLs, a typed client and loopback testing. Probe 5 shows it composes with request state. |
| C3 | A view is a function returning `html.Html`, the sealed markup type of Blood's first-party `html` package. By default it is generated from a template file (D11); it can also be written by hand with the `vein.html"..."` tagged string, never a bare `html"..."`. `vein.web.html` turns markup into a response. | Escaping by default, type-checked, no build step. The markup type lives in a pure package because a pure package cannot depend on `http` (F15); mailers and the sanitiser need markup without a web server, and `html` is pure (wave 2d, H2). `vein.html` is the gate in front of upstream's engine: it refuses every hole position Vein refused before adopting `html`, where upstream is looser (H4). |
| C4 | A model has three shapes: the row (`Post`), the insert shape (`Post.Draft`) and the change shape (`Post.Patch`). | No "new or persisted?" flag and no nullable id. The change shape gives partial updates and strong parameters by type. |
| C5 | Lifecycle hooks are pure only (normalise, validate). Side effects are written in the operation that causes them. | Trait functions cannot do I/O (F8), and callbacks that send mail are the anti-goal. |
| C6 | Associations are explicit accessor functions plus explicit preloading. No lazy proxies. | No hidden I/O; N+1 is visible in the code. |
| C7 | Uniqueness is enforced by a unique index and reported as a validation error. No pre-check is authoritative. | Check-then-insert is a race. |
| C8 | What a derive cannot produce, the generator writes as ordinary visible source, with a drift test. | Honest and robust against deriver limits. Nothing is hidden. |
| C9 | The app binary is its own admin tool. `vein db migrate` builds the app and runs `<app> db migrate`. | The `vein` binary cannot load app code; migrations and jobs are compiled into the app. |
| C10 | One database adapter per app, chosen at `vein new`. | `provide` lists are static. Switching adapters is a two-line edit in `main.blood`. |
| C11 | Passwords use Argon2id. | It is in `std.crypto`. Writing our own bcrypt would be new unaudited crypto. |
| C12 | Structured events are `std.Log` records with a documented target per event. No second event bus. | One canonical thing. `log` sinks and filters are the subscribers. |
| C13 | Background jobs are a closed `enum` in the app with a generated `match`, stored as JSON rows. | A closed sum type is the Blood way to dispatch; it needs no registry. |
| C14 | The job queue and broadcast bus default to the app's SQL database. | Same default as Rails 8. It also gives transactional enqueue for free. |
| C15 | Turbo Stream broadcasts ride Turbo's built-in stream source over Server-Sent Events. | No extra client script is needed. |
| C16 | The dev loop is watch (polling), rebuild, restart. | No FFI watcher (F14). Blood builds incrementally in seconds. |
| C17 | Vein follows Blood's pre-1.0 rule: zero backward compatibility, no shims, delete the old path. | One canonical thing while the design is still moving. |
| C18 | Tooling is written in Blood: no shell, Python or heavy YAML in the repository. | Same invariant as upstream. |
| C19 | Agents never push, publish or post. Upstream friction goes in a ledger for the owner to file. | Outward-facing actions are the owner's. |
| C20 | Fixtures are typed Blood functions. | Compile-checked; no YAML decoding of app types. |
| C21 | Vein packages take plain `Config` values. The app owns one `Settings` struct, loads it with the `config` package, and builds each package's `Config` from it in generated code. | Keeps `.Env` and `.Fs` out of every package's capability ceiling (F15). |
| C22 | Record failures reach HTTP through one bridge function, `vein.web.record.reply`, in a small bridge package. Actions wrap their body in `try { ... }` and pass the result to it. | The orphan rule (F16). It also lets the bridge log the failure with the request id, which a pure status mapping could not. |
| C23 | Version 1 runs one reactor per process and one job at a time per worker process. More throughput means more processes on the same socket or queue. The root of the server is an `http.Exchange`, which reaches the SSE hub, the tick and the WebSocket upgrade. | `sql.Db` is not `shareable` (F10). Processes need no shared-state design. Ruling S4 (ledger) holds the measurements, including that macOS does not spread one port across processes. |

## 6. Architecture

### 6.1 Five translation rules

Every Rails mechanism maps through one of these. A work package that needs a sixth rule stops
and asks.

| Rails mechanism | Vein mechanism | Example |
|---|---|---|
| Class macro (`has_many`, `validates`) | A derive with attributes, or generated visible source | `@derive(vein.model.Validate)` |
| Global or thread-local (`Rails.cache`, `I18n.locale`) | A service in `needs`, a layer in `provide` | `needs { vein.cache.Store }` |
| Inheritance and mixins | Composition: wrapping layers and traits | `layer Posts.Guard: Posts needs { Posts }` |
| Runtime discovery (autoload, descendants) | A compile-time table: an `enum`, a service, a generated list | `enum Jobs { Welcome(Welcome), ... }` |
| Implicit behaviour | Explicit in the signature | `fn create(...) needs { sql.Db } fails { vein.record.Error }` |

### 6.2 Shape of a running app

```text
main()                                     app/main.blood, generated, ~60 lines
  parse command            serve | db ... | jobs ... | routes | credentials ...
  load config              config/app.toml + environment + decrypted credentials
  provide app-lifetime layers
    std.sys.Host, log sink, vein.crypto.Keys.Live(vein.key_ring(credentials)), one sql.Db layer,
    vein.cache.Store.Memory (or .Db, .Redis), vein.job.Queue.Db,
    vein.mail.Delivery.File (or .Smtp), vein.storage.Blobs.Disk (or .S3),
    vein.i18n.Catalog.Live, vein.assets.Manifest.Live, vein.web.SessionStore.Cookie,
    Site.Web                                the composition root layer (an http.App)
    http.Exchange.FromApp, http.Ticker.None, http.SseHub.None
                                            the process root (ruling S4); with live updates
                                            Site.Root, Site.Tick, http.SseHub.Memory (section 7)
  run the command                          serve: vein.web.serve over the root http.Exchange

Site.Web.handle(request)                   app/site.blood, generated, ~40 lines
  before routing           host guard, force TLS, static files, method override
  open the visit           session, flash, cookies, CSRF check, request id, locale
  provide request-lifetime layers
    vein.web.Session.Live, Flash.Live, Cookies.Live, Csrf.Live, Current.Live (one shared visit),
    vein.i18n.Locale.Fixed, a query budget in development and test,
    every controller layer, Site.Live (the routes' own layer), Site.Http.App (the derived adapter)
  http.dispatch            route, decode parameters, call the action
  finish                   cookies, security headers, error pages, ETag, log line
```

The two `provide` blocks are the whole wiring of an app, and both are plain generated source the
developer can read and edit. Nothing is registered at run time.

### 6.3 Package map

| Rails piece | Vein package | Holds |
|---|---|---|
| Railties (core) | `vein` | Environment, settings loading, encrypted credentials, admin command parsing, boot helpers |
| Active Support inflector | `vein.inflect` | Plural, singular, camel, snake, parameterise, ordinal, transliterate |
| Active Support keys and messages | `vein.crypto` | The `Keys` seam: derive, sign, seal, password hash, tokens |
| Active Support time | `vein.zone` | Named time zones, calendar periods, time arithmetic helpers |
| Active Support cache, Solid Cache | `vein.cache`, `vein.cache.db`, `vein.cache.redis` | The `Store` seam and its layers |
| I18n | `vein.i18n` | Locale catalogue, lookup, plural rules, date and number localisation |
| Active Model | `vein.model` | Errors, validation, normalisation, field access for forms, naming |
| Active Record | `vein.record` | Model derive, create/patch/destroy, relations, migrations, schema checks |
| Action Pack | `vein.web` | Visit (session, flash, cookies, CSRF), parameters, pipeline, redirects, formats |
| Active Record's web integration | `vein.web.record` | The bridge: record failures to responses. The per-request query budget is upstream's `sql.QueryBudget`, provided in `Site.Web` from `vein.web.Config.query_budget` |
| Action View | `vein.html`, `vein.view` | The `vein.html"..."` gate over upstream `html` (markup type `html.Html`); tag, form, URL, text, number and date helpers |
| Template files (ERB's role) | `vein.template` | The compiler from `.vein` template files to Blood view functions; used by the `vein` tool, never at run time |
| Propshaft, Importmap | `vein.assets` | Digests, manifest, import map, embedding |
| Turbo and Stimulus integration | `vein.turbo` | Frames, streams, broadcasts, vendored scripts |
| Action Mailer | `vein.mail`, `vein.mail.smtp` | Message, `Delivery` seam, SMTP client |
| Action Mailbox | `vein.mailbox` | Inbound parsing, routing, ingress endpoints |
| Active Job, Solid Queue | `vein.job` | Queue seam, SQL queue, worker, recurring jobs, continuations |
| Action Cable, Solid Cable | `vein.cable`, `vein.cable.pg`, `vein.cable.redis` | `PubSub` seam, WebSocket and SSE endpoints, channels |
| Active Storage | `vein.storage`, `vein.storage.s3` | `Blobs` seam, attachments, variants, previews |
| Action Text | `vein.richtext` | Sanitised rich content model |
| HTML sanitiser, DOM testing | `vein.dom` | HTML tokenizer and tree, selectors, sanitiser |
| MIME and multipart handling | `vein.mime` | MIME entities, multipart parse and build, encoded words |
| Test helpers | `vein.testing` | Browser-like request session, HTML assertions, job and mail assertions |
| Generators | `vein.gen` | Pure functions from a spec to a list of files and edits |
| `rails` command | `apps/vein` (package `veincli`) | The `vein` binary |

The allowed dependency graph is exactly the table in section 1 of the contracts document: a
package may depend on the Vein packages its row lists and no others, and the graph has no
cycles. `tools/vein-check` holds the same table as data and fails on any undeclared edge. As a
picture, roughly bottom to top:

```text
pure foundations    vein.inflect  vein.crypto  vein.html  vein.mime  vein.dom  vein.zone
core                vein  vein.i18n  vein.model  vein.cache  vein.assets  vein.job  vein.mail
data and web        vein.record  vein.web
on top of web       vein.web.record  vein.view  vein.cable  vein.turbo  vein.storage  vein.testing
adapters            vein.cache.db  vein.cache.redis  vein.cable.pg  vein.cable.redis
                    vein.storage.s3  vein.mail.smtp
last                vein.mailbox  vein.richtext
tooling             vein.gen  veincli (the vein binary)  examples/blog
```

Only packages from "data and web" upward that use `http` carry its capabilities (F15). The
foundations stay at `caps: []` or close to it.

### 6.4 Repository layout

```text
vein/                              the Vein workspace (this folder, named blood-rails until D9's rename)
  workspace.blood                  members, toolchain pin "0.0.25", grants
  AGENTS.md                        rules for agents, 8 KiB limit like upstream
  blood-lint.json                  {"lexicon": true, "allow": ["unused_needs", "unused_fails"]}
  pkg/vein/                        package "vein"
  pkg/vein/<child>/                package "vein.<child>", own package.blood (README.md from WP-42)
  apps/vein/                       package "veincli", entry "veincli.main", binary "vein"
  tools/vein-check/                dependency, capability and convention checks, in Blood
  tools/vein-accept/               the end-to-end acceptance tool, in Blood
  tools/vein-upstream/             follows Blood releases: baseline, survey, impact (section 10.8)
  tools/vein-pg/                   checks against a real PostgreSQL server (wave 4, WP-3A; W4-31)
  tools/vein-release/              builds and packs the `vein` binary for a release (wave 4, WP-44; W4-40)
  examples/blog/                   the reference app; the acceptance target
  vendor/hotwire/                  pinned Turbo and Stimulus builds with SHA256SUMS
  conformance/                     behaviour tables as data files (section 11.3)
  site/                            the site: Vein's marketing and its documentation (docs/website.md)
  docs/design/                     this design
  skills/vein/SKILL.md             how an agent writes a Vein app (wave 4, WP-42; W4-30)
  plans/                           delivery state (work-packages document, section 2)
```

There is no `docs/guide/` (owner, 2026-12-27; ruling W4-2): the site is the guide. Its Blood
samples, the READMEs' and the skill's are held to the code by a test in `tools/vein-check`
(W4-26 to W4-28): each is a verbatim slice of code the gates compile, or is marked as an
illustration with its reason.

Inside a package, follow upstream rules: plain subfolders for internal splits, a facade file
beside the folder, `*_tests.blood` beside the source in a `"tests"` batch, about fifteen source
files per folder, no `util` or `helpers` folders, `pub` or `priv` on every item.

### 6.5 Layout of a generated app

```text
blog/
  package.blood            name "blog", entry "blog.main", every Dep and Grant written out
  main.blood               composition root for the process
  app/
    site.blood             root service Site, its layer, the Site.Web composition root
    jobs.blood             enum Jobs and run_job
    test_layers.blood      the documented provide list tests copy (section 9.15)
    app_tests.blood        tests of the root service
    views_fresh_tests.blood  freshness tests of the compiled views (full apps only)
    controllers/home.blood   the welcome page (full apps)
    controllers/posts.blood
    models/post.blood
    views/layouts/application.html.vein
    views/posts/index.html.vein  show.html.vein  form.html.vein
    views/posts/badge.blood          a hand-written view function, when a template is too much
    mailers/  channels/
  config/
    app.toml               settings with [default], [development], [test], [production]
    credentials.enc        encrypted secrets
    locales/en.yaml
    importmap.toml
    recurring.toml
    ci.toml
  db/
    migrate/20261224120000_create_posts.blood
    migrations.blood       the list of migrations compiled into the binary
    seeds.blood
  assets/                  stylesheets, scripts, images (sources)
  public/                  404.html, 409.html, 422.html, 500.html, robots.txt, built assets
  gen/                     generated Blood source (view functions, asset table, locale table); not committed
  Dockerfile  .dockerignore  config/deploy.yml  .kamal/secrets  README.md  AGENTS.md  .gitignore
```

Namespaces: models, controllers and jobs live in `namespace blog`; views live in
`namespace blog.views.<resource>` so a view `show` and an action `show` never collide. Tests sit
beside their source as `*_tests.blood`.

## 7. The composition root

This is the centre of the design. Probes 5 and 6 exercised its mechanics: controllers behind a
mounted root service with request state read back after the action, and a root layer that runs
before routing and dispatches through its own router.

```blood
namespace blog

@derive(http.Api)
pub service Posts {
    @http.get(path: "/")
    fn index() -> http.Response

    @http.get(path: "/new")
    fn new() -> http.Response

    @http.get(path: "/{id}")
    fn show(id: i64) -> http.Response

    @http.post(path: "/")
    @http.request(req)
    fn create(req: http.Request) -> http.Response fails { http.Answered }
}

pub layer Posts.Live: Posts
    needs { sql.Db, std.sys.Clock, std.Log, vein.web.Flash, vein.web.Csrf, vein.web.Current,
            vein.i18n.Catalog, vein.i18n.Locale }
{
    fn show(id: i64) -> http.Response {
        vein.web.record.reply(try {
            let post = Post.require(id)?
            let page = vein.view.Page.current()
            vein.web.html(200, views.layouts.application(page, post.title, views.posts.show(post)))
        })
    }
    // index, new and create omitted here
}

@derive(http.Api)
pub service Site {
    @http.get(path: "/up", public: true)
    fn up() -> http.Response

    @http.mount(path: "/posts")
    fn posts(mut r: http.At<Posts.Http.Routes>) -> http.Response
}

pub layer Site.Live: Site needs { Posts } {
    fn up() -> http.Response { http.Response.text(200, "ok\n") }
    fn posts(mut r: http.At<Posts.Http.Routes>) -> http.Response { Posts.Http.handle(mut r) }
}
```

The root layer, also in `app/site.blood`. The structure (catch-all routes, a router held as
layer state, in-place method rewrite, a request-scoped `provide`, `http.dispatch`) is exactly
what probes 5 and 6 ran; the `vein.web` calls are the seams from the contracts document:

```blood
pub fn site_router() -> http.Router fails { http.RouteConflict } {
    let b = http.RouterBuilder.new()
    let _ = Site.Http.Routes.register(mut b, 0)?
    b.compile()?
}

pub layer Site.Web(config: vein.web.Config): http.App
    needs { vein.crypto.Keys, vein.web.SessionStore, vein.assets.Manifest, vein.cache.Store,
            sql.Db, vein.i18n.Catalog, std.sys.Clock, std.sys.Random, std.sys.Fs, std.Log }
    fails { http.RouteConflict }
{
    let router: http.Router = site_router()?

    fn routes(mut b: http.RouterBuilder) fails { http.RouteConflict } {
        vein.web.catch_all(mut b)?
    }

    fn handle(mut req: http.Request) -> http.Response {
        if vein.web.before_routing(mut req, config) is .Some(reply) { return vein.web.finish_early(req, reply, config) }
        let visit = vein.web.Visit.open(req, config)
        if visit.refusal() is .Some(early) { return vein.web.finish(move visit, move early, config) }
        let reply = provide {
            vein.web.Session.Live(visit.share()),
            vein.web.Flash.Live(visit.share()),
            vein.web.Cookies.Live(visit.share()),
            vein.web.Csrf.Live(visit.share()),
            vein.web.Current.Live(visit.share()),
            vein.i18n.Locale.Fixed(visit.locale()),
            sql.QueryBudget(config.query_budget),
            // vein:controllers
            Posts.Live,
            Site.Live,
            Site.Http.App,
        } {
            http.dispatch(router, mut req)
        }
        vein.web.finish(move visit, move reply, config)
    }
}
```

The server's root is one step further out (ruling S4). An `http.App` answers each request with
a buffered `http.Response`, so it cannot hold an event stream open; upstream's SSE hub, the
server tick and the WebSocket upgrade are reached only from an `http.Exchange` served by
`BoundServer.run_on_signals`. `vein.web.serve` therefore needs an `http.Exchange`. An app
without live updates provides `http.Exchange.FromApp` over `Site.Web`; an app with them gets
`Site.Root` and `Site.Tick` in `app/site.blood`, ordinary layers the generator writes:

```blood
pub layer Site.Root: http.Exchange
    needs { http.App, http.SseHub, vein.crypto.Keys, vein.cable.Listeners }
{
    fn routes(mut b: http.RouterBuilder) fails { http.RouteConflict } {
        http.App.routes(mut b)?
        vein.cable.routes(mut b)?
    }

    fn handle(meta: http.RequestMeta, mut req: http.Request, _body: http.CompletedBody) -> http.Outcome {
        if vein.cable.answer(meta, req) is .Some(stream) { return stream }
        http.Outcome.Reply(http.App.handle(mut req))
    }

    fn on_close(meta: http.RequestMeta, _reason: http.StreamCloseReason) { vein.cable.forget(meta) }
}

pub layer Site.Tick: http.Ticker needs { vein.cable.PubSub, http.SseHub, vein.cable.Listeners, std.Log } {
    let cursors: Shared<Mutex<vein.cable.Cursors>> = Shared.new_mutex(vein.cable.Cursors.new())

    fn on_tick(_now_ms: u64) -> http.TickAction {
        cursors.with_mutex { mut c => vein.cable.pump(mut c) }
        .Continue
    }
}
```

The sketch omits the files route: the generated `Site.Root` also registers `PUT
/vein/files/disk/{token}` with a 100 MiB `Spool` plan, which its `check_head` answers 404 before
the body unless the token verifies, and 422 unless `Content-Length` is the token's size (contracts 19);
it also answers 503 with `Retry-After: 1` before the body when 4 upload bodies are already being
taken in by the process (final review S1: the `Spool` plan arrives `Buffered` at 0.0.23, so the body
is in memory before the handler). `Site.Root` takes the site's `vein.web.Config` and starts every
request with `vein.web.guard`, so the cable's routes obey `web.hosts` and `force_tls` (final review W1).
`Site.Web` and the controllers do not change. The exchange path measured within the run-to-run
spread of the plain `http.App` path (spike S4, rows a and f).

What each Rails idea became:

| Rails | Vein |
|---|---|
| `config/routes.rb` | The `Site` service: each mount or operation is a route, checked at compile time. |
| `posts_path`, `post_path(id)` | The derived `Posts.Http.Url` companion: reverse URLs that fail to compile when a route changes. |
| A controller class | A service (`Posts`) and its layer (`Posts.Live`). The layer's `needs` lists exactly what the controller touches. |
| A controller instance per request | Controller layers are provided per request, inside `Site.Web.handle`. |
| `before_action :authenticate` for some actions | A wrapping layer that overrides those operations and forwards the rest with `..`. |
| A filter for a whole controller | One line in the mount operation, before `Posts.Http.handle(mut r)`. |
| A filter that redirects | A function that fails with `http.Answered` carrying the redirect; the derived handler sends it. |
| `rescue_from` | The action's `try { ... }` handed to `vein.web.record.reply`, which picks the response for each failure and logs it; or a wrapping layer for controller-specific handling. |
| Rack middleware | Wrapping layers on `http.App`, or steps in `Site.Web.handle`. |
| `session`, `flash`, `cookies` | Services (`vein.web.Session`, `Flash`, `Cookies`, `Csrf`, `Current`), each implemented by a request layer over the one shared visit (`Session.Live(visit.share())` and so on; one layer cannot implement all five because their operations share names, ruling P31). |
| Strong parameters | A struct that derives its decoder. Fields the struct does not declare are never read. |
| Integration tests | `provide { ...layers... } { http.call(.Get, "/posts") }`: no socket, no port. |

Request state travels like this: `vein.web.Visit.open` decodes the cookies into a
`Shared<Mutex<Visit.State>>`; the request layers (`Session.Live`, `Flash.Live`, `Cookies.Live`,
`Csrf.Live`, `Current.Live`, each over `visit.share()`, ruling P31) hand controllers narrow
services over that state; after the action, `vein.web.finish` reads the state back and writes `Set-Cookie`. An
action that only reads the database never mentions the session, and its signature says so.

Generators edit `app/site.blood` and `main.blood` at marked anchors (`// vein:mounts`,
`// vein:controllers`, `// vein:layers`). The anchors are ordinary comments; a developer may edit
around them freely.

## 8. How an app is written

A short tour, so a builder can picture the result. Signatures here are illustrative; the
contracts document is normative for names.

**A model.** The row, the insert shape and the change shape:

```blood
@derive(sql.Table, vein.record.Model, std.Json, Eq, Show)
@sql.Table(name: "posts")
pub struct Post {
    pub id: i64
    pub title: str
    pub body: str
    pub published: bool
    pub lock_version: i64
    pub created_at: vein.record.Time
    pub updated_at: vein.record.Time
}

@derive(vein.record.Draft, vein.model.Validate, vein.web.Params)
pub struct Post.Draft {
    @vein.model.Validate(presence: true, max: 120)
    pub title: str
    pub body: str = ""
    pub published: bool = false
}

pub fn Post.create(move draft: Post.Draft) -> Post needs { sql.Db, std.sys.Clock } fails { vein.record.Error } {
    vein.record.create<Post, Post.Draft>(move draft)?
}

pub fn Post.published() -> vein.record.Relation<Post> {
    Post.all().filter(sql.eq(Post.c().published, true)).order(sql.desc(Post.c().created_at))
}
```

**A view.** By default a template file, `app/views/posts/show.html.vein`. The header declares
the variables; `<%= %>` escapes unless the value is already markup; `<% %>` is plain Blood:

```text
<%@ params(post: blog.Post) %>
<%@ needs { vein.i18n.Catalog, vein.i18n.Locale, std.Log } %>
<article id="post_<%= post.id %>">
  <h1><%= post.title %></h1>
  <%= vein.view.simple_format(post.body) %>
  <a href="<%= blog.Posts.Http.Url.edit(post.id) %>"><%= vein.i18n.t("posts.edit") %></a>
</article>
```

`vein` compiles that file into the function `blog.views.posts.show(post)`. The same view written
by hand, which stays allowed:

```blood
namespace blog.views.posts

pub fn show(post: blog.Post) -> html.Html needs { vein.i18n.Catalog, vein.i18n.Locale } {
    vein.html"""
    <article id="post_${post.id}">
      <h1>${post.title}</h1>
      ${vein.view.simple_format(post.body)}
      <a href="${blog.Posts.Http.Url.edit(post.id)}">${vein.i18n.t("posts.edit")}</a>
    </article>
    """
}
```

**An operation with a side effect.** The job row is written in the same transaction as the
post, so it exists if and only if the post does:

```blood
pub fn publish(id: i64) -> Post needs { sql.Db, std.sys.Clock, vein.job.Queue } fails { vein.record.Error, vein.job.Error } {
    sql.tx_write({ mut tx =>
        provide { sql.InTx(tx.id()) } { publish_in_tx(id) }
    })?
}
```

**A test.** A sentence, wired with in-memory layers:

```blood
test "a published post appears on the index" {
    provide { std.sys.Clock.Test, std.sys.Random.Fixed, sql.sqlite.MemoryWith(blog.test_db()),
              vein.crypto.Keys.Fixed, vein.job.Queue.Memory, vein.mail.Delivery.Memory,
              blog.Site.Web(blog.test_config()) } {
        let _ = Post.create(Post.Draft { title: "Hello", published: true })?
        let browser = vein.testing.Browser.new()?
        let page = browser.get("/posts")
        assert page.status == 200
        assert vein.testing.select(page, "article h1").text() == "Hello"
    }
}
```

## 9. Component designs

Each subsection gives purpose, the main design choices, and deliberate differences from Rails.
Seams and names are in the contracts document.

### 9.1 `vein`: the kernel

- `vein.Env` is an `enum` (`Development`, `Test`, `Production`), read from `VEIN_ENV`. `VEIN_ENV`
  unset means `Development`; production is set explicitly with `VEIN_ENV=production`, which the
  generated Dockerfile and deploy config do (ruling P57, owner decision).
- Settings load through the upstream `config` package in a fixed order: built-in defaults,
  `config/app.toml` `[default]`, the section for the environment, `.env` in development only,
  process environment variables with the app's prefix, then decrypted credentials. The app owns
  one generated `Settings` struct with `@derive(config.Config)` and a function per package that
  builds that package's plain `Config` value from it (C21). Vein packages never read files or
  the environment for settings. Invalid or missing keys are reported together, with secrets
  redacted, before the server binds. Tables merge key by key; a list set in a later source
  replaces the earlier list whole, and an empty list clears it (wave 4, owner OQ-2: follow Blood;
  0.5.0 merged lists item by item). An empty `web.hosts` accepts every host, which `serve` warns
  of at start when bound beyond loopback (ruling L-hosts-signal); an empty `web.trusted_proxies`
  believes no forwarded header (contracts 2, 12).
- Credentials are one TOML document sealed with AES-256-GCM through `vein.crypto`, stored as
  `config/credentials.enc`. The key comes from `VEIN_MASTER_KEY` or `config/master.key`. The
  kernel opens the file with that key directly (`vein.crypto.MasterKey.open`), because the
  `Keys` service is not running yet: its rotation list (`secret_key_base`, then
  `secret_key_base_previous`) comes from the decrypted credentials through `vein.key_ring`.
  `vein credentials edit` opens the plaintext in `$EDITOR` from a private temporary file;
  `<app> credentials fetch KEY` prints one value for deploy scripts.
- `vein.Command` parses the app binary's admin commands with `std.cli` derives.
- Errors a request cannot recover from are logged once with the request id and reported through
  `std.Log` at `Error` level with target `vein.error`.

### 9.2 `vein.inflect`

Pure functions over a `const` rule table: `pluralize`, `singularize`, `camelize`, `underscore`,
`dasherize`, `humanize`, `titleize`, `tableize`, `classify`, `parameterize`, `ordinalize`,
`foreign_key`, `transliterate`. English rules ship built in; an app adds irregular words through
a `Rules` value. Because Blood has no reflection, inflection is used mostly at generation time
(by `vein.gen`) and in view helpers, never to find a class at run time.

### 9.3 `vein.crypto`

The single seam for decision D2. `service Keys` exposes a small set of operations: MAC under
an app subkey, MAC under a caller-supplied key (for request signing such as S3), authenticated
seal and open, password hash and verify, random tokens. `Keys.Live` implements them with
`std.crypto` (HKDF-SHA-256 subkeys per purpose, HMAC-SHA-256, AES-256-GCM, Argon2id). On top
sit helpers: signed messages with purpose and expiry, encrypted messages, signed ids, secure
comparison.

- `Keys.mac_matches(purpose, data, tag)` is true when `tag` is the MAC of `data` under any secret
  in the rotation list, in constant time; `verify` uses it, since `mac` answers under the first
  secret only (ruling P55).
- Every output carries a format version prefix so algorithms can change.
- `Keys.Live` takes a list of secrets: the first signs, all verify. That is key rotation.
- The rule, stated once: anything that uses a key or a secret goes through `vein.crypto`.
  Security-relevant randomness comes from the OS source (`std.sys.Random`); anything keyed goes
  through `vein.crypto` (wave 4, ruling L-random-seam: six direct `std.sys.Random` draws exist,
  all from the OS source, and stay where they are this wave). Unkeyed digests (a SHA-256 of a file for an asset
  name or a checksum) may use `std.crypto` or `std.hash` directly. `tools/vein-check` enforces
  the rule by a list of allowed `std.crypto` functions outside `vein.crypto`. Replacing the
  backend later means writing one new layer.
- The package README (written by WP-42) and every generated app's README state that the
  primitives are unaudited.

### 9.4 `vein.html` and `vein.view`

The markup type is `html.Html` from Blood's first-party `html` package (wave 2d, rulings H1 and
H4). `html` is pure. It also supplies the values a hole may take (`html.Render`: text, numbers,
`html.Html`, `html.Url`, `Option`, `Vec`, …), the escapers, and the combinators Vein uses
(`html.Html.empty`, `html.Html.concat`, `html.each`, `html.when`). `vein.web.html(status, markup)`
turns markup into a response at the edge. It builds the `http.Response` directly, with the HTML
content type and the markup's text as the body. Upstream's `http.Response.html` takes the same
`html.Html`. 0.0.23's `http` has no `SafeHtml`, and neither `http` nor `md` mints `html.Html`
(H18). Markdown reaches a view as markup only through `vein.view.markdown`, which sanitises it.
Anywhere else, `md`'s output is a `str` and is escaped.

`vein.html` is small and pure (`caps: []`; first-party dependency `html`). It is the gate in front
of upstream's engine:

- The `vein.html"..."` tagged string. Its builder runs Vein's own position scanner over the
  literal text and refuses every hole position in the table below. It renders each accepted
  hole through a one-hole `html.Interpolator` in the matching context (`finish_strict`), and
  seals the result as `html.Html` (rulings H5, H5a). It does not trust the shape of upstream's
  output. An upstream error refuses the hole, and so does any of the following:
  - a prefix or suffix that is not exactly as expected;
  - a `"`, `<` or `>` inside an attribute value;
  - a `<` inside `title` or `textarea`;
  - element-text output that leaves the scanner outside element text.

  So an unbalanced `html.Html` hole is refused rather than copied, and `html.Html` in `title`
  or `textarea` is escaped.
- The pure `audit` over a template's literal chunks.
- Vein's URL rule `is_safe_url`.

Views, templates and generated code write `vein.html"..."`, never a bare `html"..."`, because
upstream's own interpolator lets through what this table refuses:

- code-loading targets with an `https` value;
- `javascript:` in `longdesc`, `usemap`, `lowsrc`, `dynsrc`, `codebase` and `manifest`;
- `tel:` URLs;
- escaped values in unquoted attributes, `srcdoc`, `script`, `style` and raw-text elements.

The first two are reported upstream (`plans/upstream.md`). Relaxing the rest is an owner choice
(H4). `vein check` flags every upstream item that mints markup unchecked in app code and in the
code of `.vein` templates: a bare `html"..."` or `html.strict"..."`, every `raw_trusted`,
`html.begin`, `html.build`, `html.Buffer`, and custom `html.Render` impls. Contracts 5 lists every
minting item as flagged or harmless (H13, H13a).

The builder tracks where it is in the literal text with a small state machine: element text,
inside a tag, inside a double-quoted attribute value, inside `script` or `style`. Rules:

| Hole position | Behaviour |
|---|---|
| Element text | `str` and numbers are entity-escaped. `html.Html` is inserted as is, once it passes the self-check. |
| Double-quoted attribute value | Entity-escaped, `html.Html` included. In a URL attribute (`href`, `src`, `action`, ..., also `longdesc`, `usemap`, `lowsrc`, `dynsrc`, `codebase`, `manifest`) the value must be relative or use `http`, `https` or `mailto`; `tel:` and every other scheme are refused. `srcset`, `imagesrcset` and `ping` are URL lists: every URL in them is checked (W2D-3). |
| Values that run or load code: `on…` attributes, `srcdoc`; `script` `src`/`href`, `base` `href`, `object` `data`, `embed` `src`, `iframe`/`frame` `src`, `link` `href`, `meta` `content`, SVG animation `to`/`from`/`values`/`by` | Refused (rulings W1-7, W1-8, W1-11). Helpers in `vein.view` and `vein.assets` build these tags. |
| Anywhere else (unquoted attribute, tag name, attribute name, `script`, `style`) | Refused: nothing is written for the hole. |

The URL check applies to every hole of a URL value until its scheme is decided; when literal text or a hole decides a disallowed scheme, every hole byte of that value is dropped (W1-8). Since wave 2d the check reads the value as a browser would (ruling W2D-3):

- It decides on the whole value so far, literal text and holes together, with character
  references decoded (`html.decode_entities_in(…, .Attribute)`). So a hole cannot finish a
  reference that literal text began: `href="&${x}"` with `x` = `#x6a;avascript:…`, or
  `javascript&${x}` with `x` = `colon;…`, is refused. This closes a gap that predates wave 2d.
- While the scheme is undecided, a hole is refused when the value so far, with the hole, ends in
  an unterminated character reference (`&` followed only by ASCII letters, digits and `#`),
  because the literal text after it may close the reference (`javascript&${"colon"};…`).
- In `srcset`, `imagesrcset` and `ping`, white space or `,` starts the next URL, and every URL is
  checked, not only the first. `srcset` became a URL attribute in wave 2d. A URL in such a list
  whose path holds `,` or white space followed by `word:` is refused; descriptors (`2x`, `100w`)
  pass.

Every hole that upstream renders writes U+0000 as U+FFFD, as a browser reads it in text and in
attribute values (ruling W2D-4). `vein.view.simple_format` does the same. The attribute values
that `vein.view` helpers write themselves (`html.escape_attr`) keep U+0000 as it is.

Inside `svg` and `math`, `title` and `textarea` are ordinary elements. Holes in a `style` attribute are only escaped, and protocol-relative URLs pass the check; both are documented limits.

A refusal is a template bug, not a data condition, because hole positions are fixed by the
literal text. The same state machine is exposed as a pure audit function, and `vein check` runs
it over every `vein.html` literal in an app and fails the build on any refused position. Run-time
omission is the second line of defence.

`vein.view` holds helpers, each a function returning `html.Html` or `str`. Helpers build markup
with `vein.html"..."` and take attributes as `(str, str)` pairs and URLs as `str`, checked by Vein.
They do not take upstream `html.Attrs` or `html.Url`, whose attribute policy is looser (H10):

- Tags and links: `tag`, `link_to`, `button_to`, `image_tag`, `stylesheet_link_tag`,
  `javascript_importmap_tags`, `csrf_meta_tags`, `dom_id`.
- Forms: a `Form` value built from a model and its errors; `label`, `text_field`, `text_area`,
  `check_box`, `select`, `hidden_field`, `file_field`, `submit`, `error_messages`. Field values
  come from the derived `vein.model.Fields` trait, not reflection. Forms always include the CSRF
  token and the method-override field.
- Text, numbers, dates: `simple_format`, `truncate`, `pluralize`, `number_to_currency`,
  `number_to_human_size`, `time_ago_in_words`, `l` (localise). `l` is not yet a seam: the
  contracts have `vein.i18n.l_date` and `l_time`, and WP-25 adds the view helper over them
  through the lead (ruling P52).
- `vein.view.Page` is the explicit view context: title, flash messages, CSRF token, current
  path, CSP nonce, and named content slots a view fills for its layout.
- Layouts and partials are functions. A collection is `html.each(posts) { p => row(p) }`.
- Fragment caching is `vein.view.cached(key, ttl) { => markup }` over `vein.cache.Store`.
- `markdown(text)` renders through the `md` package into sanitised markup.

Differences from Rails: templates are compiled into functions before the build and never read
at run time, no implicit rendering by action name, no instance variables shared with the view.
A view receives exactly its parameters.

**Template files (`vein.template`).** The default way to write a view (D11). Blood cannot embed
a file (F9), so the `vein` tool compiles each template into a Blood function under `gen/views/`
before the build. A probe confirmed a function can call the builder directly with ordinary
loops between the calls and get the same escaping.

| In a template | Meaning |
|---|---|
| `<%@ params(post: blog.Post, page: vein.view.Page) %>` | The function's parameters. Required, first in the file. |
| `<%@ needs { ... } %>`, `<%@ fails { ... } %>` | The function's `needs` and `fails`. Optional. |
| `<%= expr %>` | A hole: any value with an `html.Render` impl (an owned value; a borrowed `view str` is passed as `.to_owned()`). Text is escaped; markup passes through. There is no "raw" tag; trust is a property of the type. |
| `<% statements %>` | Blood statements, copied as written: `for`, `if`, `let`, `match`. |
| `<%# note %>` | A comment, left out of the output. |
| everything else | Literal text. A line holding only a `<% %>` or `<%# %>` tag leaves no blank line behind. |

- The file name decides the kind and the function: `posts/show.html.vein` becomes
  `<app>.views.posts.show` returning `html.Html`; `mailers/welcome.text.vein` becomes
  `<app>.views.mailers.welcome_text` returning `str` with no escaping.
- The generated function writes through the `vein.html` gate (`vein.html.begin`, `Builder.lit`,
  `Builder.val`, `Builder.finish`), never through upstream's interpolator directly (H8).
- Layouts and partials are templates like any other. A layout takes `content: html.Html`.
- Hole positions are known when the file is compiled, so a hole in an unsafe position is
  refused then, with the template's path and line. The run-time builder stays as a second check.
- Each generated file carries the digest of its template. A generated test in the app fails
  when a digest is stale, so running `blood test` directly on out-of-date views fails loudly
  instead of testing old markup.
- `vein check` maps a compiler diagnostic in generated source back to the template's line,
  using a line map written beside the generated file.
- `vein.template` is pure (`caps: []`) and used only by the `vein` tool.

### 9.5 `vein.i18n` and `vein.zone`

- `service Catalog` answers lookups; `Catalog.Live` holds tables parsed from
  `config/locales/*.yaml` with the `yaml` package. `vein build` can turn those files into a
  generated Blood table so the binary needs no locale files at run time.
- `service Locale` answers the current locale. The pipeline provides `Locale.Fixed(tag)` per
  request (from a path prefix, a parameter, a cookie or `Accept-Language`, in the order the app
  configures); jobs and mailers provide it explicitly.
- `t(key)`, `t_with(key, args)` with `%{name}` interpolation, `t_count(key, n)` with CLDR plural
  categories, fallback chains, and a visible "translation missing" marker plus a log record.
- `vein.zone` loads named zones from the OS database through the `time` package (D5), caches
  them. `Zones.System` fails `DatabaseMissing` if the database is absent; a caller that wants the
  lenient behaviour calls `load_or_utc(name)`, which falls back to UTC with a logged warning. It adds calendar
  periods (`months(1)`, `days(3)`) that are distinct from fixed `std.time.Duration`, and helpers
  such as `beginning_of_day`, `end_of_day`, `beginning_of_month`, `end_of_month`, `ago`,
  `from_now`. A `Zone` service carries the current zone the same way `Locale` carries the
  locale.
- Timestamps are stored in UTC. Zones apply only when formatting or parsing user input.

### 9.6 `vein.model`

- `Errors` is a list of `(field, kind, detail)` where `kind` is a closed `enum` (`Blank`,
  `TooLong`, `TooShort`, `Invalid`, `Taken`, `NotInList`, `OutOfRange`, `Mismatch`, `Custom`).
  Each kind has a message key. The view layer turns keys into text through `vein.i18n`;
  English strings are never stored in an error, and `vein.model` stays free of I/O.
- `trait Validate { fn validate(x: Self, mut errors: Errors) }`. `@derive(vein.model.Validate)`
  writes it from field attributes (`presence`, `min`, `max`, `format`, `one_of`, and `validate: path.to.fn`, a function `fn(value: FieldType, mut errors: Errors)` whose issues are reported against the field the attribute sits on; not on `Option` fields, ruling W1-13);
  a hand-written `impl` covers anything else. `vein.model.check(x)` fails with `Invalid`.
- `trait Normalize { fn normalize(mut x: Self) }` for trimming and case folding before validation.
- `@derive(vein.model.Fields)` gives form helpers the field names and a text form of each value.
- `@derive(vein.model.Named)` computes the singular, plural, parameter key and human name at
  compile time by calling `vein.inflect` inside the deriver.
- Usable without a database: a search form or a settings object validates the same way.

### 9.7 `vein.record`

Builds on `sql`; it adds lifecycle, relations and schema management.

**Lifecycle.**
`create<T, D>(draft)`: normalise, validate, insert with `created_at`/`updated_at`, return the
row through `INSERT ... RETURNING`. Timestamp columns are `vein.record.Time` (UTC nanoseconds
over `i64`, with conversions to and from `std.time.Timestamp`), because `sql.Table` refuses a
`std.time.Timestamp` field and Vein cannot add the impl for a type it does not own (F16,
ruling P47). `vein.storage.Blob` keeps a plain `i64`: storage does not depend on record.
`patch<T, P>(row, changes)`: validate, write only changed columns, bump `updated_at`, and when
the table has `lock_version`, add `WHERE lock_version = ?` and increment it; zero rows changed
means `Error.Stale`.
`destroy<T>(row)`: delete, honouring the same lock.
A unique-index violation is translated into `Errors` with kind `Taken` on the field the model
names for that index.

**Reading.**
`T.find(id)` (from `sql.Table`) returns `Option<T>`. `T.require(id)` fails with
`Error.NotFound`, which the bridge answers with 404. `T.all()` returns a `Relation<T>`: an immutable description
of a query with `filter`, `order`, `limit`, `offset`, `joins`, `select_columns`, `group`,
`distinct`, `lock`, `none`. Terminal operations run it: `load`, `first`, `count`, `exists`,
`pluck`, `ids`, `sum`, `min`, `max`, `average`, `each_batch`, `update_all`, `delete_all`. Scopes
are functions that return a `Relation`. The method is named `filter` because `where` is a Blood
keyword. Calling `first` without an order orders by the primary key ascending, the Rails default
(ruling P75: Blood 0.0.22, 0.0.23 and 0.0.25 give code no way to read the build mode).

**Associations.**
One-line accessor functions, written by the generator, over three generic helpers:
`belongs_to<T>(id)`, `has_many<C>(fk_column, id)` (a `Relation<C>`) and `has_one<C>(...)`.
Collections for a page of parents load through `preload`, which wraps `sql.load_many_with_key`
with a random key so request-chosen ids cannot degrade the map. Referential rules
(`ON DELETE CASCADE`, `RESTRICT`) are declared in migrations and enforced by the database.
Counter caches are atomic `UPDATE ... SET n = n + 1`. In development and test the generated root
layer provides `sql.QueryBudget` with a small limit for each request, so an N+1 page fails
loudly; this is Vein's strict loading. Production sets the limit high.
An accessor can be marked deprecated with Blood's ordinary deprecation facility once it exists;
until then the Rails 8.1 "deprecated associations" feature maps to a lint in `vein check`.

**Transactions.** Use `sql.tx`, `sql.tx_write` and `sql.InTx` directly. Vein adds no wrapper.

**Migrations.**
A migration is a function returning a `Migration` value built with a schema DSL:
`create_table(name) { mut t => t.text("title") ... }`, `add_column`, `add_index`,
`add_reference`, `rename_column`, `change_column_null`, `drop_table`, and `execute(up, down)`.
Each operation renders dialect SQL for `up` and knows its inverse for `down`; an operation with
no inverse requires an explicit one or makes the migration irreversible. `db/migrations.blood`
lists the migrations compiled into the binary; a test fails if a file in `db/migrate/` is missing
from the list. Applying uses the bookkeeping table upstream `sql.migrate` defines (version,
name, SHA-256 checksum), so an edited applied migration is refused. A migration with no
operations, as `vein generate migration` writes it, is skipped: not applied, not recorded, still
pending, and the rest of the list applies (lead ruling R18, 2027-01-02). Rollback is Vein's own
transaction: run `down`, delete the row. One migrator runs at a time, guarded by a database
advisory lock on PostgreSQL and the write lock on SQLite. On PostgreSQL a second migrator waits
for the first to finish, with no time limit (wave 4, ruling L-lock-wait; contracts 2).

**Schema truth.**
The struct declares the columns; the database must agree. `<app> db check` compares
`T.column_defs()` for every model against the live schema and lists differences. It runs
automatically at boot in development and test, and in `vein ci`. `db/structure.sql` is a sorted
snapshot written after each migration for review and for fast test-database setup.

**Also in this package.**
Enums stored as text or integer (`@derive(vein.record.Enum)`); `Sealed` columns that hold
ciphertext and are opened explicitly with `needs { vein.crypto.Keys }`; signed ids; bulk
`insert_all` and `upsert_all` over `sql.insert_many`; pessimistic `lock()`; `touch`;
per-call database selection for replicas by providing a different `sql.Db` layer around a call.
The `Enum` derive, `insert_all` and `upsert_all` are seams in contracts section 11 (WP-37). `Sealed`
integrity covers the purpose, not the row: seal a value that includes the row id to bind it to a
row. `lock()` renders `FOR UPDATE` on PostgreSQL only (not with `group`/`distinct`). A signed id
made without an expiry lasts as long as the signing key. `insert_all` and `upsert_all` validate
without normalising (the generated wrappers normalise); `unique_by` is a program constant.

Differences from Rails: no lazy loading, no side-effect callbacks, no runtime schema reflection,
no single-table inheritance (use an `enum` column), no polymorphic association magic (an `enum`
of owners with two columns, wave 3).

### 9.8 `vein.web`

**Before routing.** `Site.Web` registers catch-all routes with the server and keeps its own
compiled `http.Router` for the `Site` table. For each request it runs, in order: host
authorisation, HTTPS redirect and HSTS when `force_tls` is set, static files from `public/` and
the asset table, and method override (`_method` on a form POST becomes `PUT`, `PATCH` or
`DELETE`). Then it dispatches through its router. Static serving, including byte ranges,
`ETag` and `If-Modified-Since`, uses upstream's `http.serve_file` (F17); Vein adds only the
choice of root, the asset table lookup and cache headers. A reply made here goes through
`vein.web.finish_early`, so it still gets the security headers, `X-Request-Id` and HSTS, and one
request log record (W2-32). `serve` logs a `Warn` at start when `force_tls` is on and
`trusted_proxies` is empty, since every request, health probes included, would redirect (W2-31);
probes must come through the proxy. A bare 409 (a stale record) is filled from `public/409.html`
(W2-23).

**The visit.** `Visit.open` reads the request id (or makes one), the client address, the session,
the flash and the CSRF state. Upstream gives an app no peer address (ruling P78), so with
`trusted_proxies` empty forwarded headers are ignored, the address is `""` and the scheme is `http`;
with it non-empty, every `X-Forwarded-For` line is read, joined in order, right to left skipping
trusted entries, and the scheme is the last value of the last `X-Forwarded-Proto` line, so a proxy
that adds its own line or value after a client's is the one believed (wave 4, ruling
L-proxy-lines); more than 4,096 bytes of either's lines together reads as no address and plain
`http`. An app that sets `trusted_proxies` while directly exposed can be
lied to; the generated deploy config sits behind a proxy (D2). `Visit.open_within(req, config,
max_body)` is `open` with its own 413 limit for a route that caps its body differently (the
generated disk-upload `PUT`, 9.12); only the 413 reads `max_body` (WP-FIX17).

- Sessions default to an encrypted cookie. `service SessionStore` allows a cache or database
  store instead. A cookie session that exceeds the browser limit answers 500 and logs the size;
  it is never silently truncated.
- Cookies default to `HttpOnly; Secure; SameSite=Lax; Path=/` as upstream does. Signed and
  encrypted jars go through `vein.crypto`.
- CSRF: every unsafe method must carry a valid token (form field or `X-CSRF-Token` header) tied
  to the session, or come from a configured exempt path prefix (for token-authenticated APIs and
  webhooks). Failure answers 422 before dispatch. Tokens are masked per response.
- Flash values written in one request are readable in the next and then removed.

**Parameters.** Query strings, URL-encoded bodies and multipart bodies are parsed once per
request into a tree using the bracket convention (`post[title]`, `tags[]`,
`comments[0][body]`), with limits on depth, key count and total size.
`@derive(vein.web.Params)` decodes a typed struct from that tree: scalars, `Option<T>`,
`Vec<T>`, nested structs and `vein.web.Upload`. Undeclared keys are ignored; a wrong type fails
with `http.Answered` carrying 400. Flat forms can keep using upstream's `@derive(http.Query)`
with `@http.form`. Maps keyed by request data use `std.SecureMap`.

**Responses.** Actions return `http.Response` using upstream constructors. Vein adds only what
is missing: `html` (markup to a response), `redirect` (303 by default, refusing off-site
targets unless the host is allowed), `Format` negotiation (`Html`, `Json`, `TurboStream`,
`Markdown`, `Text`) from the path extension and `Accept`, conditional-GET helpers, `send_file`,
and rate limiting over `vein.cache.Store.increment`.

**Finishing.** Writes session and flash cookies, security headers (a default
`Content-Security-Policy` with a per-request nonce for scripts, `X-Content-Type-Options`,
`Referrer-Policy`, `X-Frame-Options`), replaces bare 404, 422 and 500 bodies with the app's static pages for HTML
requests, adds weak ETags, compresses with gzip or zstd from `std.compress` when the client
accepts it, and emits one structured log record per request with sensitive parameters filtered.
The default policy (wave 4, ruling L-csp-hash, which replaces the plan's W4-36) is `default-src
'self'; script-src 'self' 'nonce-{nonce}'; style-src 'self' 'sha256-…'; base-uri 'self'`, the
hash being that of Turbo's progress-bar style (`vein.web.TURBO_PROGRESS_BAR_CSS`,
`TURBO_PROGRESS_BAR_STYLE_SOURCE`). Styles get no nonce and the page writes no `csp-nonce` meta:
Turbo copies that nonce onto every script it inserts, which a browser check showed lets a
nonce-less script in a turbo-frame response run. `form-action` is left out (apps post to other
origins); an app may add it, and an app with its own policy must carry the bar's style source
(contracts 12).

**Errors.** `vein.web.record.reply` takes the `Result` of an action's `try` block. On failure it
logs the error with the request id and answers `NotFound` with 404, `Invalid` with 422, `Stale`
with 409 and anything else with 500. In development the answer is a diagnostic page with the
error value, the route and the request; in production, the app's static page. `vein.web.Error`
belongs to `vein.web`, so it implements `http.Status` directly. An action that wants to show
validation errors in a form matches on `Invalid` itself before the bridge sees it.

### 9.9 `vein.assets` and `vein.turbo`

- `vein assets build` reads `assets/`, computes a SHA-256 digest per file, writes
  `public/assets/<name>-<digest>.<ext>` and a manifest, and rewrites `url(...)` references in
  stylesheets. Digested files are served with a one-year immutable cache header.
- `service Manifest` maps a logical name to a path. `Manifest.Dev` serves sources with no
  digest and no caching; `Manifest.Live` reads the manifest; `Manifest.Embedded` reads a
  generated Blood table so the binary carries its assets (subject to spike S3; shipping
  `public/` beside the binary is the fallback and always works).
- The import map is `config/importmap.toml`: logical module name to asset. Vein renders the
  `importmap` script and preload links. Pins are local files; nothing is downloaded.
- `vendor/hotwire/` holds the Turbo and Stimulus builds with their versions and checksums.
  WP-30b embeds them in the `vein` binary as text constants checked against `SHA256SUMS` and
  writes them into the app's `assets/vendor/` (P92, G1); no other package copies them. The
  constants live in `pkg/vein/gen/generators/scripts/`, one file per script and owner
  (`hotwire.blood` WP-30b, `vein_cable.blood` WP-34b, `vein_upload.blood` WP-31b), written by the
  Blood program `tools/vein-embed` (`<source> <namespace.CONST>` pairs, then `<out>`); the
  registry `script_files(names) -> Vec<File> fails { Error }` is in `scripts/files.blood`
  (W3-15, PF-5; contracts 22). A `tools/vein-check` test compares each constant's SHA-256 with its
  `SHA256SUMS` line.
- Generated full apps carry Turbo and Stimulus by default (W3-16; owner Q4): the import map pins
  `@hotwired/turbo` and `@hotwired/stimulus`, and the app's own entry module
  `assets/application.js` imports them and starts Stimulus. That module is the app's code, not
  Vein's JavaScript, so D3 holds for it (owner Q9). `--api` apps are unchanged.
- `vein.turbo` renders frames and the stream actions (`append`, `prepend`, `replace`, `update`,
  `remove`, `before`, `after`, `refresh`), answers with the Turbo Stream content type, and
  broadcasts streams over `vein.cable.PubSub`. A page subscribes with Turbo's built-in stream
  source element pointing at a signed SSE URL served by Vein (`vein.cable.stream_path`). Its
  markup is written through `vein.html"..."`; `frame`'s and `stream_from`'s `src` go through URL
  holes, and each attribute value is one whole hole (W3-32, PF-16). `vein.turbo` itself has no
  JavaScript; the only Vein-authored scripts are the cable client and the upload script (section
  5, W3-22).

### 9.10 `vein.job`

- A job is a struct deriving `std.Json` with a `perform` function. The app's `enum Jobs` lists
  every job; `Jobs.run` is a generated `match`. A row stores the job enum as `std.Json` encodes it: `"Ping"` for a variant without fields,
  `{"Cleanup": {...}}` for one with fields; `recurring_from_toml` writes `{"<job>": <args>}`. A
  variant that holds its own struct is stored in std.Json's tuple form, `{"Cleanup":{"0":{...}}}`;
  the generated scheduler reads a recurring payload as written, then in the wrapped form, and
  refuses at start-up (before pushing anything) a payload that decodes as neither.
- As built (Task 14): `jobs relay` keeps a job's own `Options.key`, else writes `vein.outbox:<id>`;
  `jobs retry` and `jobs discard` take `all` or one id; `jobs failed` lists the failed set.
- `service Queue` has `push`, `claim`, `complete`, `retry`, `discard`, `extend`, `checkpoint`.
- `Queue.Db` claims with one atomic statement (`UPDATE ... WHERE id = (SELECT ... LIMIT 1)
  RETURNING`, with `FOR UPDATE SKIP LOCKED` on PostgreSQL). Each claim increments a fencing
  token; `complete`, `retry` and `checkpoint` succeed only with the current token, so a paused
  worker whose lease expired cannot overwrite a newer claim. Lease times use the database clock.
- Delivery is at-least-once. Jobs must be idempotent; `Options.key` adds enqueue-time
  de-duplication through a unique index.
- Enqueuing inside `sql.InTx` commits or rolls back with the surrounding transaction when the
  queue shares the app database (the default). With a separate queue database, `enqueue` writes
  to an outbox table in the app database and a relay moves rows across.
- The outbox (W3-10): `Queue.Outbox` (`needs { sql.Db }`) stores each pushed job in
  `vein_job_outbox`; `<app> jobs relay` moves rows to the real queue with `outbox_take` and
  `outbox_done`, reading the app's database and pushing into the queue's through a nested
  `provide` (probe S13 passed: an inner `sql.Db` shadows the outer one for its block only). It
  is provided inside the app's transaction (`provide { sql.InTx(t.id()), vein.job.Queue.Outbox }`). A
  relay that stops between the push and `outbox_done` pushes that job again (at-least-once).
- Retries are bounded, with capped exponential back-off and jitter from the `schedule` package.
  A job that exhausts its attempts moves to a failed set, inspectable with `<app> jobs failed`
  and handled with `jobs retry ID|all` and `jobs discard ID|all`, through `Queue.failed`,
  `revive`, `remove` and `trim_failed` (W3-10, W3-11). Failed rows older than
  `ScheduleConfig.failed_retention` (30 days) are trimmed by the scheduler (section 10.3).
- Concurrency limits (W3-10): `Options.concurrency = .Some(Concurrency { key, limit })` claims at
  most `limit` jobs sharing `key` at once; unlike the de-duplication key it holds jobs back
  instead of dropping them.
- The worker runs as `<app> jobs work`. One worker process runs one job at a time; `--workers N`
  starts N processes (C23). On `SIGTERM` a worker finishes the job in hand; a step-boundary stop is
  not in version 1; a killed worker's lease lapses and the job resumes from its saved cursor
  (ruling 35-stop; `WorkerConfig.shutdown` is reserved, unused in v1).
- Recurring jobs come from `config/recurring.toml` (`[[task]]` tables with `name`, `cron`, `job`,
  `args`, `queue`, `priority`; at most 1,000 tasks and 64 KiB; read by `recurring_from_toml`,
  W3-25), scheduled with `schedule` cron expressions by `<app> jobs schedule`, and de-duplicated
  across processes by a row per task and fire time in `vein_recurring_runs`, recorded before the
  push (W3-10): a de-duplication `key` frees when the job completes, so it cannot remember a fire
  time. A fire time is pushed at most once, except that a push that fails after committing (an
  unknown outcome) is retried and may run twice; fire times missed while no scheduler ran are not
  back-filled. The outbox relay keeps the job's own key, else `vein.outbox:<id>`; run one relay
  per outbox. On PostgreSQL a claim is one READ COMMITTED transaction that never waits on another
  claim and holds at most one advisory lock. A job with a concurrency key is taken only while that
  key's live claims (claimed, lease not run out by the database's clock) are below the job's
  limit, counted under the key's lock, however jobs and keys appear meanwhile. Every later write on
  a claim is fenced by its token, and `extend` refuses a lease that has run out. Not promised: that
  at most `limit` jobs of a key are executing (a worker that outlives its lease runs beside its
  successor); that a claimable job is claimed on the first poll; anything for a `claim` called
  inside a caller's transaction; anything for limits that differ between jobs of one key (WP-3A-a,
  rulings W4-34, L-claim-keys, L-extend-live, L-claim-lock-space, L-claim-promise; run on
  PostgreSQL 15 and 19; it replaces D45's lock statement; contracts 18).
- Continuations (Rails 8.1): a job is written as named steps with a cursor; `checkpoint` saves
  progress; an interrupted job resumes at the saved step.
- Layers: `Queue.Db`, `Queue.Memory` (tests, with a control to run queued jobs), `Queue.Null`.

### 9.11 `vein.mail` and `vein.mailbox`

- A mailer is a function that returns a `Message` (addresses, subject, text part, HTML part,
  attachments). `Message.encode` writes RFC 5322 with MIME through `vein.mime`.
- `service Delivery` sends one message. Layers: `vein.mail.smtp.Delivery` (the adapter package
  `vein.mail.smtp`, owner decision F4: SMTP with
  STARTTLS or implicit TLS through `tls.io`, `AUTH PLAIN` and `LOGIN`), `Delivery.File` (writes
  `.eml` files, the development default), `Delivery.Log`, `Delivery.Memory` (tests).
  Interceptors are wrapping layers.
- Sending later is the job `Jobs.Mail(message)`. Send after the transaction commits, by
  enqueuing in the transaction rather than calling SMTP inside it.
- Previews in development: a generated table of preview functions served under `/vein/mail`
  (`app/mailers/previews.blood`; the route answers 404 unless diagnostics are on).
- Production mail goes through SMTP (Task 20, ending Task 14's stopgap). A generated mailer's
  `MailDelivery(production)` delivers with `vein.mail.smtp.Delivery` in production, configured by
  the settings `mail.smtp.host`, `mail.smtp.port`, `mail.smtp.implicit_tls`, `mail.smtp.username`
  and `mail.smtp.password` (the password in the credentials), read through `vein.Secrets`. With no
  host set, a production delivery is logged at `Error` and fails; the job stays in `jobs failed`.
  In development it writes `.eml` files. Blood 0.0.23 refuses an item declared outside a fetched
  package's own name, so every adapter layer is named after its service in the adapter's
  namespace (contracts 1, "Namespaces"); gate 8 fetches the adapters to prove it. The real SMTP
  transport was run against `mailpit` (plain delivery on loopback with and
  without a STARTTLS offer; refusal off loopback); a successful STARTTLS upgrade is blocked, as
  loopback has no trusted certificate.
- `vein.mailbox` (wave 4) parses inbound mail with `vein.mime`, stores the raw message through
  `vein.storage`, routes it with a generated `match` over recipient patterns, and exposes a
  relay ingress endpoint. Provider-specific webhooks are later packages. Its shape (wave 4,
  rulings W4-7 to W4-17; contracts 28):
  - The package gives functions, one table and a log target; the app owns the route, the job and
    the routing. There is no `http.Api` service: the ingress has no session and no CSRF token, so
    it enters at the process root, and a package cannot name the app's `Jobs` enum. The generated
    relay is a process root of its own, `MailRelay`, that wraps `Site.Root` (section 7) and hands
    it every other request unchanged (ruling L-relay-root: the relay needs the credential, the
    database and the file store, which `Site.Root` and the tests `vein new` writes do not have).
  - A relay sends `POST /vein/mailbox/relay` with `Content-Type: message/rfc822`, the raw message
    as the body and `Authorization: Basic` (user `relay`, the shared secret as the password). The
    secret is compared in constant time and checked, with the announced length, before the body
    is read; an empty configured secret refuses every request. Answers: 204 stored (also for a
    message stored before), 401, 413, 415, 422 for a message that does not parse, 500, and 503
    with `Retry-After` when two bodies are already being taken in. A 4xx tells a relay to bounce,
    a 5xx to try again.
  - `accept_then` stores the bytes as a blob, records a row of `vein_inbound_messages`
    (`pending`, unique on the message id and the bytes' checksum) and attaches the blob to it; a
    message delivered again answers as stored and is neither stored nor routed twice. The package
    owns the write transaction, and the app enqueues its routing job inside it, in `then`, so the
    message and its job are kept together or not at all; when nothing was kept the bytes are
    removed again (section 10.2; rulings L-accept-then, L-commit-unknown).
  - The job loads the message, parses it and calls the app's generated `route_mail`, whose arms
    ask `is_for(routing_recipients(entity), "local@domain")` in order; `*` matches within its
    side of the `@`, and there are no regular expressions. Routing reads the relay's envelope
    recipient (the first `X-Original-To`) or nothing: `To` and `Cc` route only a message with no
    `X-Original-To` at all, since the sender writes them (rulings L-routing, L-routing-closed).
    The outcome is settled on the row (`delivered`, `unrouted`, `failed`; `settle` answers
    whether the row changed); a nightly sweep deletes settled messages older than the retention
    (30 days by default, at least one day) with their bytes, but keeps a blob something else is
    attached to; a message still `pending` after the retention is settled `failed` and swept a
    retention later, so a message nobody processed is kept at most twice the retention (section
    10.3; rulings L-sweep-shared, L-pending-age, L-grace-floor).
  - `vein generate mailbox <Name> <pattern>` adds all of it to an app; `vein new` adds none.
  - Nothing from a message (an address, the subject, the message id) appears in an error value or
    a log line.

### 9.12 `vein.storage`

- `service Blobs` stores bytes by key: `put`, `get`, `get_range`, `remove`, `exists`, `url`.
  Layers: `Blobs.Disk`, `Blobs.Memory`, and `vein.storage.s3.Blobs` (the adapter `vein.storage.s3`: Signature V4 over
  the `http` client with `vein.crypto`; retries of transient failures use an in-place capped back-off
  of 100 ms and 200 ms, not `schedule`, W3-14, 33-backoff). Mirroring to a second backend is not in version 1.
- Tables: blobs, attachments, variant records. Attaching links a blob to a record by name;
  accessors are generated one-liners (`Post.cover(post)`).
- Files are addressed by signed, expiring URLs served through redirect or proxy endpoints: the
  `@derive(http.Api)` service `Files` (`show`, `redirect`, `direct_upload`, `disk_upload`), which
  the app mounts at `FILES_PATH` (`/vein/files`) in `Site.Web`, so CSRF and the session apply to
  uploads (W3-7, PF-6). `signed_path(blob, expires_in)` reads the clock to turn the duration into
  an expiry. A bad or expired token answers 404 and reveals nothing (W3-9).
- `Files.show` always sends `X-Content-Type-Options: nosniff`; it answers `inline` only for
  PNG, JPEG, GIF, WebP and PDF and `attachment` for everything else, every `text/*`, SVG and HTML
  included (W3-8).
- Image variants (resize, crop, format) use the `image` package and are stored on first request.
  `image` has no crop or pad function, so crop and pad are written over the decoded pixel buffer
  (8-bit RGBA, row-major, no padding; Task 1a probe).
- `service Previewer` produces a still image for video and PDF (`still`) and analyses a file
  (`analyze`, giving `Metadata`: width, height, duration). `Previewer.Tools` runs `ffmpeg`,
  `ffprobe` or `pdftoppm` with an argument array (never a shell string), a 30 s time limit, a
  20 MiB read limit on every output and an environment that is exactly a fixed `PATH` with no
  `*_MASTER_KEY`. Only bytes the sniffer names MP4, WebM or PDF reach a tool; `ffmpeg` and
  `ffprobe` take `-protocol_whitelist file` and a demuxer pinned from the sniff, so they never
  probe a format or follow a reference in a container. `ffmpeg`'s `-fs 20971520` is checked
  between packets, so one frame is written whole and the read limit is the real bound. A tool that
  runs and exits non-zero is `Integrity`; one that cannot start or dies by a signal is
  `Unavailable`; over 30 s is `Timeout`. `Previewer.Tools(work_root)` needs `std.sys.Process`,
  `Fs`, `Clock` and `std.Log` (contracts 19). It runs under its `work_root`, never
  `std.sys.temp_dir()`: that needs `std.sys.Env`, and the storage package must not read the
  environment (W3-19b). A generated app passes `"tmp"`, its own git-ignored folder.
  Because `std.sys.Command` looks a bare name up on the parent's `PATH`, not the child's, it finds
  each tool itself in `/usr/local/bin`, `/opt/homebrew/bin`, `/usr/bin`, `/bin` and runs it by
  absolute path; a tool not found there is unavailable (W3-19, W3-19a). `Previewer.None` answers
  unavailable. `analyze(blob)` and `preview(blob, spec)` are the package functions (W3-7).
- Upload content types are detected from bytes, not trusted from the client: `store` keeps
  `vein.mime.sniff(bytes)` when it answers, otherwise the declared type only if it is plain text,
  CSV, octet-stream, PDF or ZIP, else `application/octet-stream` (W3-8). `Blob.checksum` is the
  lowercase hex SHA-256 of the bytes.
- Direct uploads (W3-29; owner Q2): an original script, `vein_upload.js`, asks
  `Files.direct_upload` for a target, sends the bytes there (`Files.disk_upload` for `Blobs.Disk`
  and `Blobs.Memory`, a presigned S3 `PUT` for `vein.storage.s3.Blobs`, through `Blobs.upload_target`) with
  progress events, and submits the form with the blob's signed id; the server accepts only that
  signed id (`blob_from_signed`). The protocol is contracts 19, "Direct uploads v1". An upload
  never finished leaves a blob row with no bytes, which `sweep_unattached` removes after its grace
  period (at least two hours, counted from the upload; WP-43b, contracts 19, "Clean-up"), as it
  removes every blob nothing refers to, and `sweep_disk_tmp` removes the temporary files a crashed
  disk write left; bytes no row names have no deletion path (no `Blobs` operation lists keys). As
  built (Task 19): the disk
  `PUT` is gated by its signed token before the body (`Site.Root.check_head`, `disk_upload_bytes`)
  and counts against the 256 MiB in-flight bound (503 past it); `Blobs.Disk` writes through an
  exclusive temporary file; a generated app limits upload targets to 60 per hour per client (429;
  one shared counter without `web.trusted_proxies`, per process with the memory cache);
  `blob_from_signed` cannot check that the bytes exist, and an S3 direct upload is never sniffed.
  The 256 MiB count does not bound the body: at 0.0.23 the body (up to 100 MiB) is in memory
  before `disk_upload`, and the bound is `Site.Root.check_head`'s cap of 4 concurrent disk-upload
  bodies per process (final review S1); the script refuses a file over 100 MiB before hashing it.
  Preview failures (`Integrity`, `TooLarge`, `Timeout`) are recorded so a page view does not rerun
  the tool (a timeout lapses after an hour), the PDF analysis is cropped to 4,097 × 4,097 points,
  and tool runs and S3 retries block the reactor: apps make previews in a job (final review
  S2/S3).
  Up to 100 MiB (WP-FIX17, Task 21): the generated `Site.Web` opens the visit with
  `Visit.open_within(req, config, body_limit(req, config))`, so the visit's own 413 is 100 MiB for
  `PUT /vein/files/disk/{token}` and `params.max_bytes` (8 MiB) for every other request; the CSRF
  body reader and `params` keep the 8 MiB limit, so an upload body is never parsed as a form.
  The server checks a route's own limit first (`http.Config.max_body`, 1 MiB, unless the route's
  policy raises it), so a body is refused past the smaller of the two (wave 4, ruling
  L-params-limit-2: the default stays 8 MiB; no app changes behaviour).
  `Form.file_field` takes attributes like `text_field` (pass `data-direct-upload-url`), the full
  app's `Site.Web` needs `vein.storage.Blobs` and `vein.storage.Previewer` (test lists provide
  `Previewer.None`), and the script's cable counterpart reads its token at every connect (9.13).

### 9.13 `vein.cable`

- `service PubSub` publishes, and reads messages after a cursor without waiting. Layers:
  `PubSub.Memory` (one process), `PubSub.Db` (a table with trimming, the default), and the
  adapters `vein.cable.pg.PubSub` (`LISTEN`/`NOTIFY`) and `vein.cable.redis.PubSub` (owner
  decision F4: an adapter names its layer after the service in its own namespace).
- The SSE endpoint serves signed stream names for Turbo (section 9.9). Nothing blocks the
  reactor: the server's periodic tick reads new messages for the topics that have listeners
  and hands them to upstream's SSE hub. The streams are answered by the app's root
  `http.Exchange` (`Site.Root`, section 7) through `vein.cable.routes`, `answer` and `forget`,
  and the tick is the app's `http.Ticker` layer calling `vein.cable.pump` (ruling S4: two
  events from the tick reached a client through `http.SseHub.Memory`). The tick runs only when
  `vein.web.ServeOptions.tick_ms` is set; generated apps with live updates pass `.Some(100)`
  (W3-3). `http.SseHub` cannot list its topics, so `service Listeners` carries what the streams
  listen to from `answer` (in the root) to `pump` (in the tick) (W3-4). Stream names are signed
  with `Keys.mac` under `vein.cable.stream`, with no expiry; a bad token answers 404 and
  subscribes nothing (W3-5). `PubSub.Db` is best-effort: on PostgreSQL concurrent publishers may
  commit ids out of order, so a reader may miss a message; use `vein.cable.pg.PubSub` there (W3-6;
  a generated PostgreSQL full app does, final review L7). `PubSub.poll` answers each message with
  its own cursor and every SSE frame carries it, so a client resumes exactly (L1); `pump` reads at
  most 64 topics and asks at most 16 heads per tick, round-robin (L2, L6); a message and an
  unsubscribe reach a channel with the stream the server confirmed (L5); the script reopens the
  socket when the page's token changes (L4). Signed stream names and 12-hour tokens cannot be
  revoked short of key rotation. The event streams and sockets no longer share one topic
  namespace: a channel's stream is the topic `vein.cable.CHANNEL_TOPIC_PREFIX` + its name (wave 4,
  ruling L-topic-split, contracts 20). Known limit (wave 4, rulings L-db-hang-limit and
  L-db-hang-scope): on PostgreSQL, a server that hangs without refusing connections stalls every
  process that queries it until it answers again (the app's server, `/up` included; `jobs work`,
  `jobs schedule`, `jobs relay`, `db migrate`, `serve --prepare`), because Blood 0.0.25's `pg` has
  no read deadline (contracts 20; upstream https://github.com/anomalyco/blood/issues/10933); a
  server that refuses or closes connections stalls nothing, and the pump's store failures are
  logged at most once per 5 to 60 seconds per operation and topic (L-cable-warn-rate). The
  cable's connect timeout bounds only that case; a paused server may stall the connect too (not
  measured). A publish waits, with no time limit, while another transaction holds its topic's
  lock (ruling L-lock-wait).
  `vein.cable.pg.PubSub(config, pool: sql.pg.Pool)` (WP-34c; a struct cannot be a `needs` entry, 34c-pool)
  stores through `PubSub.Db`'s steps under a per-topic advisory lock (ids commit in order within
  a topic), sends `NOTIFY` after the commit, and re-reads a topic on a notification or a 1 s
  sweep; it listens on a connection leased from its own small pool, re-listening with a back-off
  of 5 s to 60 s. `vein.cable.redis.PubSub` publishes with one atomic `EVAL`, never retries it, and backs
  off 1 s to 30 s after a failed call; its keys are Redis Cluster hash tags. Contracts 20 has
  the details and the known limits.
- WebSocket channels (the app's channels, `app/channels.blood`: `Channels.receive`, a `match` on
  the channel name; Blood refuses an enum with no variants) are in version 1, on the
  same root: `Outcome.Upgrade` answers `101`, and `Exchange.on_upgrade` receives the detached
  connection, which the cable then owns (ruling S4). No second listener is needed. Spike S12
  (wave 3 Task 1, 22 of 22 recorded runs) proved that the server tick can read and write an
  adopted socket without blocking the reactor (a non-blocking descriptor read with
  `std.sys.Net.recv_upto`; worst tick gap 57 ms at a 50 ms tick), so the owner's fallback (Q3:
  SSE only, W3-31) is not applied. WP-34b (Task 13) built the endpoint (W3-17) with deny-by-default
  channels: the identity token (`token`, 12 hours) is verified at the upgrade, an origin other than
  the request's `Host` or the app's list is refused (403), a socket past 8 per identity or a
  quarter of `max_sockets` anonymous is closed 1013, and a subscriber that cannot keep up with
  broadcasts is told to reconnect and closed 1013 (contracts 20). The script reads the token from
  `<meta name="vein-cable-token">` at every connect and reconnect, not once at import, so a
  reconnect after a Turbo visit sends the token of the page now shown (WP-FIX17).
- The client script is Vein's own, `vein_cable.js` (owner, 2026-12-26; W3-22, W3-27): one small
  ES2017 module with no dependencies, speaking Vein's documented JSON protocol over the
  subprotocol `vein-cable-v1` (contracts 20, "Cable wire protocol v1", W3-28). Turbo Stream
  broadcasts over SSE need no Vein script (C15).

### 9.14 `vein.dom`, `vein.mime`, `vein.richtext`

- `vein.dom`: an HTML tokenizer and tree builder for fragments and documents, a selector
  subset (type, id, class, attribute, descendant and child), a serializer, and an allowlist
  sanitiser. It backs `vein.view.sanitize`, rich text storage and test assertions. Input size
  and depth are bounded; every parser entry point has a fuzz test.
- `vein.mime`: header folding and unfolding, encoded words, quoted-printable, content
  disposition parameters, multipart parsing with boundary and part-count limits, and multipart
  building. Shared by uploads, mail and inbound mail.
- `vein.richtext` (wave 4): stores sanitised HTML per record and name, embeds attachments by
  signed id, renders safely, and converts to plain text. Wave 4 shipped it without an editor
  (owner, 2026-12-27); wave 5 adds one (owner, 2026-12-30; section 14, O4 closed; below). Its
  shape (wave 4, rulings W4-18 to W4-25; contracts 29):
  - Functions and one table, `vein_rich_texts`, unique on record, record id and name. The rows
    are written with `sql` directly; the package does not depend on `vein.record`.
  - Markup is sanitised on write under `vein.richtext.policy()`: `Policy.basic()` plus `figure`,
    `figcaption`, `vein-embed` and the attribute `ref` (and from wave 5 tables and code blocks,
    below). Content over `vein.dom`'s limits (4 MiB, 256 levels) is refused.
  - A stored file is embedded as `<vein-embed ref="R"></vein-embed>`, where `R` is the blob's id
    signed under the purpose `vein.richtext.embed`, with no expiry. On write an embed whose
    reference does not verify or whose blob is gone is dropped, and the blobs attached to the
    content are made exactly the embeds kept, so the storage clean-up keeps embedded files and
    removes replaced ones. A file is embedded once, while it is attached to nothing: a blob
    already attached elsewhere (another content, a record, a mailbox message) is dropped like a
    forged reference, so a reference copied out of one body embeds nothing in another (ruling
    L-embed-owner). A content keeps at most 64 files and 256 embed elements; more elements
    refuse the write (ruling L-embed-cap).
  - `render` sanitises the body again and writes each embed through the `vein.html` gate as a
    figure: an image for PNG, JPEG, GIF and WebP, a link for any other type, with a signed path
    that lasts `embed_ttl` (one hour). No reference stands on a rendered page: no `vein-embed`
    element and no `ref` attribute is written (ruling L-ref-attr). A render writes nothing and
    makes no variant; an embed whose blob is gone renders nothing. `to_text` gives plain text,
    with `[file name]` for an embed, and needs what `render` needs (ruling L-to-text).
  - `vein.dom` gains `sanitize_embeds` and `plain_text` for it (contracts 7): its tree walk is
    private, and a second sanitiser in `vein.richtext` would be a weaker one.
  - In an app it is a field kind, `rich_text`, for `vein generate model`, `scaffold` and
    `resource`: no column, a field in the form (a `<textarea>` in wave 4; the editor in a full app
    from wave 5, below), and a generated one-line accessor.
- The rich-text editor (wave 5; owner decisions E1 to E10, 2026-12-30; rulings W5-1 to W5-15;
  contracts 7, 12, 13, 20, 22, 23 and 29; the spike `plans/wp/WP-5-spike.md`):
  - **Lexxy** (37signals, MIT, built on Lexical), vendored from the `lexxy` gem's bundled build in
    `vendor/lexxy/` like Turbo (E1, E2, E7), embedded in `vein.gen` as text constants (G1, P92;
    `scripts/lexxy.blood`). Tiptap 3 was the fallback; the spike passed in Chromium, Firefox and
    WebKit, so it is not used.
  - **Loaded only where there is an editor** (E6): `vein.view.rich_text_editor` writes Lexxy's
    stylesheets, a same-origin module script and the `<lexxy-editor>` element, configured by
    attributes alone (no off-site images, no colour highlights, headings `h2` to `h4`).
    `application.js` does not import it.
  - **Uploads** go through Vein's own direct-upload protocol (contracts 19): a third
    Vein-authored script, `vein_editor_upload.js`, is pinned as `@rails/activestorage` and gives
    Lexxy the one class it uses, `DirectUpload` (E3, W5-5). After the upload it asks the app's
    embed route (`POST /vein/richtext/embeds`) for a reference that lasts while someone drafts
    and an address to show the file now.
  - **Two translations** (E5): `from_editor` (run by `write`) turns Lexxy's
    `<action-text-attachment sgid>` into `<vein-embed ref>` with `vein.dom.retag`, and
    `to_editor` turns stored embeds back into attachments for the edit form. Captions are not
    kept in this wave (W5-12).
  - **The stored policy grows** (E4): tables and code blocks (`data-language`) are kept.
  - **The security policy** (E8, E10): the style rule stays (`style-src 'self'` plus Turbo's
    hash); an app with the editor adds `img-src 'self' blob:` (`web.editor_images`), app-wide,
    for the editor's local preview of an upload. What the browser still refuses, with nothing
    broken, is the measured list in contracts 12 ("The editor's images").
  - **In an app** (E9): an app gets the editor with its first `rich_text` field, lazily (files,
    pins, the embed route, the setting); `vein generate editor` installs it into an app made
    before 0.7.0, whose forms are swapped by hand (upgrade notes). API apps are unchanged.
  - **Built** in wave 5 (WP-50 to WP-55, WP-5-read) and released as 0.7.0. Its known limits are
    in `plans/wp/release-notes-0.7.0.md`. The release's browser pass (W5-14,
    `plans/wp/browser-checks-0.7.0.md`) ran a newly generated app's editor in Chromium 159,
    Firefox 159 and WebKit 27.2: all seven checks passed in all three (checks 1 to 3 again on
    the fixed build a96b160; 4 to 7 on 3912e91, which a class on the editor element does not
    touch).

### 9.15 `vein.testing`

- `Browser`: a request session over `http.call` that keeps cookies, follows redirects and
  submits forms, so a test reads like a visit.
- `select(page, css)` and assertions over `vein.dom`.
- Controls for `Queue.Memory` and `Delivery.Memory`: what was enqueued, what was sent, run the
  queue now.
- Database per test: in-memory SQLite with the app's migrations applied and typed fixtures
  loaded. Time travel is upstream's `std.sys.Clock.Test`.
- Each app generates one documented `provide` list for tests (in `app/test_layers.blood`), because a Blood bundle cannot hold a layer that takes parameters (ruling S6a); a test copies that list.

### 9.16 `vein.gen` and the `vein` command

`vein.gen` is pure: a spec in, a list of files and anchored edits out. That makes every
generator a table of golden tests. The command applies the plan, refusing to overwrite a changed
file without `--force`.

| Command | Does |
|---|---|
| `vein new NAME [--database sqlite\|postgresql] [--api] [--vein-tag TAG \| --vein-rev SHA \| --vein-path DIR] [--force] [--offline]` | Writes a complete app that builds and passes its tests, then runs `blood pkg lock` in it. With `--offline` a failed lock is retried from Blood's package cache. |
| `vein generate model\|controller\|scaffold\|resource\|migration\|job\|mailer\|channel\|authentication ...` | Writes source and edits anchors. Field syntax is `name:type` with Blood type names. |
| `vein dev [--port N]` | Polls sources and templates (every 500 ms), regenerates views, rebuilds with `blood build --dev`, starts the new server (`serve --port N --worker 1`) and only then stops the old one, rebuilds assets when they change. Builds and the server log are kept under `.vein/dev/`. |
| `vein build [--embed]` | Generates `gen/` (views first), builds assets, runs `blood build` for a release binary. |
| `vein check` | Regenerates views, then `blood check`, `blood lint`, the view audit, the schema check and the anchor check. Diagnostics in generated views are reported at the template's line. |
| `vein test [args]` | Regenerates views, then `blood test` with the app's test capabilities. |
| `vein views build` | Compiles every template under `app/views/` into `gen/views/`. The commands above call it. |
| `vein db create\|migrate\|rollback\|seed\|reset\|check\|console` | Builds the app if needed and runs the same command on the app binary. `db console` is not available: the app answers so; use the database's own client (`sqlite3`, `psql`) (ruling W4-37). |
| `vein routes [--openapi]`, `vein about` | Prints the route table from `Site.Http.contract()`, or with `--openapi` its OpenAPI document; prints versions and the app's Vein source, and in a released build a last line `build <commit, 12 characters> <target>` (W4-40; 9.16). |
| `vein assets build\|clean [--keep N]` | Section 9.9. `clean` keeps 2 older digested files by default. |
| `vein credentials edit\|show` | Section 9.1. `edit` validates the text before sealing it and reopens the editor on a refusal. |
| `vein ci` | Runs the steps in `config/ci.toml` (`[[step]]` with `name` and `run`; at most 50 steps, 16 KiB) in order and reports each (Rails 8.1 local CI). |

`vein generate authentication` writes a sessions controller, a user model with an Argon2id
password, a password-reset mailer with signed expiring tokens, and rate limiting on sign-in. A
wrong password and an unknown email take the same path, the session is renewed on sign-in, and a
reset token works once and expires. Its purposes are program constants the generator writes into
the app (`priv const RESET_PURPOSE: str = "<app>.password_reset"`), never interpolated at run time
(PF-22).

As built (WP-38c):

- **Sign-in.** An unknown email hashes the given password with `Keys.password_hash` at the live
  cost and discards the result, so it does the same work as a wrong password (no constant digest
  to drift from the live cost). Both answer the same message. Sign-in renews the session with
  `Session.reset()`: the id and the CSRF secret rotate.
- **Limits.** Sign-in and reset requests are limited per client, 10 per 180 s. Without
  `web.trusted_proxies` every client shares one bucket (the peer address is unknown behind a
  proxy), so anyone can block sign-in for 3 minutes; the generator says so. There is no
  per-account limit, by design: it would let anyone lock a user out.
- **Reset.** `POST /passwords` answers the same for every address and enqueues a dedicated job
  `PasswordReset(email)` for every address, known or not; the row holds only the address. The
  worker looks the user up and mints the token at send time: `sign(RESET_PURPOSE,
  "<id>:<mark>", expires 15 minutes from the send)`, bound to the user and to the password mark
  (the first 16 hex of the SHA-256 of the digest), so a link works once. It mails
  `SITE_URL/passwords/edit?token=...` through the mailer (`vein.mail.smtp.Delivery` in
  production). `GET /passwords/edit`, and the form shown again after a refused new password
  (422), answer `Referrer-Policy: no-referrer` and `Cache-Control: no-store` (wave 4, audit A-9);
  a sent reset mail is logged by its count alone (`<app>.passwords`). A new password is 12
  to 1,024 bytes on reset and signs other sessions out; `User.register` leaves password policy to
  the caller.
- **`--api` apps.** Bearer tokens: 30 days, stored as SHA-256, `POST /session` answers 201
  `{"token"}` or 401, `DELETE /session` 204. No password reset.
- Cookie sessions survive sign-out (noted by the generator); generated pages are public until a
  developer adds `Authentication.require()?`.

Wave 3 (rulings W3-11, W3-12, W3-16, W3-18, W3-21; Tasks 10, 12 to 16):

- `vein new` full apps get live updates and files by default: `vein.cable`, `vein.turbo` and
  `vein.storage`, `Site.Root` and `Site.Tick` with `tick_ms: .Some(100)`, `Files` mounted at
  `/vein/files` (reads and direct uploads, Task 19), Turbo and Stimulus written from the
  binary into `assets/vendor/` and pinned in the import map, `Blobs.Disk("storage")` and
  `Previewer.Tools("tmp")` (the app's `storage/` and `tmp/` are git-ignored), and the cable and
  storage tables as migrations 2 and 3 after the job queue's (W3-16, W3-19b; owner Q4). The
  layers are provided once for the app's lifetime, around the serve. `--api` apps are unchanged.
- The generated `main.blood` provides app-lifetime layers once, around the whole command `match`,
  with `// vein:layers` inside that `provide`, and its `Jobs` enum does not derive `Copy` (W3-18).
- The app binary gains `jobs schedule` (the recurring scheduler), `jobs relay` (the outbox relay)
  and `serve --prepare` (migrate under the migrator lock before serving, so a deploy needs no shell
  hook) (W3-11). As built (Task 14): on SQLite `--prepare` makes the database's folder and opening
  it makes the file; **on PostgreSQL the database must already exist** (`createdb` once), which
  amends W3-11's "create the database if missing". `examples/blog` answers the three arms with
  "not available in this version of Vein" until Task 17.
- `<app> db check` calls `vein.record.check_times` per model (the `// vein:models` anchor), which
  reports a `Time` column that is not integer-class (W3-21).
- Generators (Task 14, WP-38b): `vein generate job` and `mailer` (a mailer adds `vein.mail`,
  locks a non-workspace app, and is refused in `--api` apps) and a JSON `controller` in `--api`
  apps; the generated model normalises each draft in `insert_all` and `upsert_all`.
- `vein check` reports, as a warning that does not fail the check, every call outside `gen/` to
  an accessor marked `// vein:deprecated <reason>` (W3-12). It reads templates with
  `vein.template.tags`, the compiler's own tokenizer (W2D-5).
- `vein generate channel` writes `app/channels/<name>.blood` (deny by default: a subscription
  needs an identity, a message does nothing until the app says), its test and its page module, and
  adds entries at `// vein:channels` and `// vein:channel-arms` in `app/channels.blood` (Task 13;
  W3-17). It prints the import-map pin and import line (no anchors there yet) and is refused in
  `--api` apps.
- `vein generate editor` (wave 5, WP-55; E9, W5-11) installs the rich-text editor into a full app
  made before 0.7.0 that has a `rich_text` field: Lexxy's files and the upload script, the two
  import-map pins, the embed route and `web.editor_images`, each edit `optional` with a `skip`
  line. It is refused in `--api` apps, writes nothing in an app that has the editor, and leaves the
  forms to the app (the upgrade notes show the swap). A new app's first `rich_text` field
  installs the same.
- `vein dev`, `vein ci`, `vein assets` and `vein credentials edit` are WP-38a's (Task 10). Child
  processes it starts (`$EDITOR`, `blood`) take argument arrays, a timeout and an environment with
  no `*_MASTER_KEY`; the app binary is the master key's consumer and gets `VEIN_MASTER_KEY` only
  when `config/master.key` is absent (PF-18). Task 10 also makes `vein new` work offline
  (`blood pkg lock --offline`) when the package cache holds every package; the message says so
  otherwise.
  As built: `vein dev` keeps its builds and `server.log` under `.vein/dev/` (the generated `.gitignore`
  lists `/.vein/`, Task 14); its documented limits are that an early exit of the new server costs the 30 s
  wait, a later crash is not detected, a second `vein dev` is not locked, and a killed `vein dev` orphans its
  server. `vein credentials edit` runs the editor at the terminal (inherited stdio, no budget), creates its
  folder 0700 and file 0600, and removes editor swap and backup files without zeroing them (use
  `EDITOR="vim -n"`). `vein ci` reads `config/ci.toml` with `toml.parse`. The W3-12 warning is a text search:
  it misses calls through an alias and calls inside a one-line fn body.

The central acceptance test is a Blood tool, `tools/vein-accept`. In a temporary folder outside
the workspace it runs `vein new blog`, `vein generate scaffold Post title:str body:str`,
`vein db migrate`, `vein check`, `vein test` and `vein build`, then starts the built binary on
a loopback port, requests `GET /posts` and `GET /up`, and stops it with `SIGTERM`; then the same
for `vein new blogapi --api`. It is the one place a real (loopback) port is opened. It has two
modes (ruling P95):

- Default (gate 8; the trunk verifier runs it after every merge from wave 2b on): `vein new` gets
  `--vein-path <workspace>`, so the app uses a `Local` source at the workspace's committed `HEAD`.
  Agents never push, so this is all a per-merge gate can see.
- `--published (--vein-rev SHA | --vein-tag TAG)`: the same flow with the default `Git` source on
  GitHub (network). The owner runs it after pushing, at the wave checkpoint; agents record it as
  blocked until then.
- `--postgres-url URL | --postgres-url-file PATH` (wave 4, WP-3A-b; ruling L-gate8-early): 79
  steps: the 26 of before (titles byte for byte), 7 SQLite steps (a mailbox, a `rich_text`
  scaffold, `vein ci`, `vein build`, a relay message posted and the worker run until it is
  `delivered`, the reset mail sent), and 46 PostgreSQL steps on that server (a full and an API
  app: migrate, roll back to none and migrate again, seed, `vein ci`, `vein build`, a broadcast
  through `vein.cable.pg`, the relay, the forms, the clean-up job and the session trim on dated-back
  rows, `serve --prepare` with and without the database). Without a server the PostgreSQL steps are
  `blocked`, never `ok`, and the run exits 0; each run creates and drops its own databases
  (`--keep` keeps them). The URL is held redacted and never echoed.

**Where an app finds Vein (ruling P85).** A generated app names every Vein package as a `.Git`
dependency on `https://github.com/igbanam/vein.git` at a tag (`v<version>`, the default) or a
commit (`--vein-rev SHA`), with `path: "pkg/vein/<x>"` and the `Grant` per indirect package that
Blood requires; `vein.gen` derives the grants from its copy of the contracts 1 graph (P87).
`--vein-path DIR` is for contributors: a target inside `DIR`'s workspace becomes a member
(`Workspace`: name-only dependencies, no grants, as `examples/blog`); any other target gets a
`Local` source, a `file://DIR` Git URL at the commit `git -C DIR rev-parse HEAD` names (a dirty tree
is not seen; the printed line says the app builds against that commit). `blood` accepts `file://`
sources only with `BLOOD_PKG_ALLOW_LOCAL=1`, which the `vein` tool sets on its own `blood` children
for a `Local` app (P86). `--vein-tag`, `--vein-rev` and `--vein-path` are mutually exclusive.
`vein new` then runs `blood pkg lock` (P94); a failing lock leaves the files and prints the command
to retry, and for a tag that `--vein-rev` pins a commit instead.

**Installing `vein` (ruling P93).** From v0.6.0, prebuilt `vein` archives for macOS arm64, Linux
arm64 and Linux x86-64 are on each tag's GitHub Release (WP-44, `tools/vein-release`). On another
platform, or to build from source, `vein` is built from a two-file host package, because only a
root package's `main` may provide `std.sys.Host`:

```text
mkdir vein-host && cd vein-host
```

`package.blood`:

```text
Package {
    name: "veinhost"
    entry: "veinhost.main"
    src: "."
    toolchain: "0.0.30"
    caps: [.Clock, .Env, .Fs, .Process, .Random, .Stdio, .Tty]
    deps: [
        Dep { name: "veincli", source: .Git { url: "https://github.com/igbanam/vein.git", tag: "v0.8.0", path: "apps/vein" }, caps: [.Clock, .Env, .Fs, .Process, .Random, .Stdio, .Tty] }
    ]
    grants: [
        Grant { via: ["veincli", "vein", "config"], source: .Blood, caps: [.Env, .Fs] }
        Grant { via: ["veincli", "vein"], source: .Git { url: "https://github.com/igbanam/vein.git", path: "pkg/vein" }, caps: [.Clock, .Env, .Fs, .Random] }
        Grant { via: ["veincli", "vein.assets"], source: .Git { url: "https://github.com/igbanam/vein.git", path: "pkg/vein/assets" }, caps: [.Fs] }
        Grant { via: ["veincli", "vein.crypto"], source: .Git { url: "https://github.com/igbanam/vein.git", path: "pkg/vein/crypto" }, caps: [.Clock, .Random] }
    ]
}
```

`main.blood`:

```text
namespace veinhost

pub fn main() -> u8 {
    provide { std.sys.Host } {
        veincli.run(std.os.args())
    }
}
```

then `blood pkg lock` and `blood build veinhost.main -o vein`. The returned `u8` is the process
exit status. `veincli` exposes `pub fn run(args: Vec<str>) -> u8`; its own `main` only provides
`std.sys.Host` and calls it. Replace `v0.7.0` with the release wanted; until that tag is published,
use `rev: "<commit>"` in place of `tag:`.

**What `vein about` prints, and the build stamp (ruling W4-40).** Outside an app, three lines:
`vein <version>`, `blood toolchain <pin>`, `not in an app (no package.blood here)`; in an app,
the app's name, its database and where it finds Vein in place of the third. A `vein` built by
this recipe prints exactly that. A released `vein` (an archive made by `tools/vein-release`)
prints one more line, its last: `build <the commit's first 12 characters> <target>`, the target
being `macos-arm64`, `linux-arm64` or `linux-x86_64`. The stamp reaches the binary through the
host package the release tool writes, whose `main.blood` calls
`veincli.run_stamped(std.os.args(), veincli.BuildStamp { commit: "<commit>", target: "<target>" })`
instead of `veincli.run`; no source file of the repository is rewritten for a release. The tool
builds from the committed HEAD of a clean tree, checks that the built `vein about` prints the
stamp it gave, packs `vein`, `LICENSE`, the two Hotwire licences, `LICENSE-lexxy` and
`NOTICES-lexxy` (from wave 5: the binary embeds Lexxy; ruling L5-archive-notices) and `README.txt` into
`vein-<version>-<target>.tar.gz`, runs the unpacked binary (`about`, `new`, `check`, `test`),
and writes `SHA256SUMS` over the archives of that one release: an output folder holds a
`release-record.txt` naming its version and commit, and a run for another is refused.

Two behaviours of the generators are recorded here. `vein new --force` accepts a non-empty target
and overwrites files whose contents differ, but keeps an existing `config/master.key` and
`config/credentials.enc` and prints a line saying so (L1). `vein generate controller` is refused in
an `--api` app, because its generator writes HTML views; API apps get resources and scaffolds that
return JSON (W2B-5).

### 9.17 Deployment

`vein new` writes a multi-stage Dockerfile (build and run on `debian:trixie-slim`, because Blood
needs Clang 16 or newer; run as the non-root user `app` with the binary, `public/`, and `tzdata`),
a `.dockerignore` that keeps `config/master.key` out of the build context, a Kamal `deploy.yml`,
`.kamal/secrets` (references only, no values) and a `README.md`, and a health route at `/up`. The app handles `SIGTERM` by draining requests for `web.drain_ms` milliseconds (5000 by default, at most ten minutes; generated apps set 1000 in `[development]`, because a browser's spare connections hold a stop for the whole drain). `drain_timeout` in `config/deploy.yml` matches production's value; an app that changes one changes the other. At `SIGTERM` or `SIGINT` each long-running command (`serve`, `jobs work`, `jobs schedule`, `jobs relay`) logs that it is stopping; `serve` also logs how long the stop took. A second Ctrl-C does not shorten the drain (upstream reads no signal while draining; `plans/upstream.md`).
The generated config assumes a proxy terminates TLS (D2) and sets `force_tls` and trusted proxy
addresses accordingly. The server compresses and caches static assets itself, so no accelerator
proxy is required.

Wave 3 (WP-39, Task 16): `vein.web.Config.health_path` (default `/up`) is exempt, by exact path
match, from the host guard and the TLS redirect, and is still answered with the security headers,
because Kamal's health probe reaches the app over plain HTTP with the container's address as
`Host` (W3-26). The container runs `serve --prepare`, so the database is created and migrated
before serving without a shell hook; the Dockerfile `CMD` stays an argument array (W3-11, C18).
The Dockerfile and Kamal config set `VEIN_ENV=production` and install zone data.

As built (Task 16): the real `docker build` of a generated app ran (owner Q8) with a build
context carrying the branch's Vein as a local path source (PF-23), and found two template faults,
both fixed: Debian 12's Clang 14 cannot build Blood (so both stages use Debian 13, with `lld`),
and `config/credentials.enc`, which `vein` writes 0600, was unreadable by the app user (the image
copies it `root:app` 0640: readable, never writable). The image owns only `db/`, `storage/` and
`tmp/` to `app`, each on a volume where the app keeps state; the master key is in neither the
image nor its history. `kamal-proxy` probes `/up` over plain HTTP and the app answers it for the
container's address and for an unlisted host, while `/up/` and `/UP` stay refused. The request log
hides the token of a `/vein/files/...` path and the cable stream's `s` parameter. Production
`config/app.toml` sets `web.trusted_proxies` to Docker's network range, but `vein.web` does not
match it against the peer (upstream gives the app none, P78): the app's port must be reachable
only through kamal-proxy, which Kamal's defaults give, and `serve` logs a `Warn` at start
otherwise; CIDR matching is WP-43's.

Wave 4 (WP-43c-2): a new full app's production names the session cookie `__Host-<app>_session`
(`web.session_cookie`; ruling L-host-cookie), which needs `web.force_tls` on, and its
`.gitignore` lists `.env*`. Known limit for a PostgreSQL deployment (rulings L-db-hang-limit and
L-db-hang-scope; contracts 20, upstream https://github.com/anomalyco/blood/issues/10933): a
PostgreSQL server that stops answering without refusing connections (a hung server, a network
partition) stalls every process that queries it until the database answers again; Blood 0.0.25's
`pg` has no read deadline. The app's server stalls, its health check `/up` included, from the
first query (at once while a page follows a live update); so do `jobs work`, `jobs schedule`,
`jobs relay`, `db migrate` and `serve --prepare`. A database that refuses or closes connections
stalls nothing: requests that need it fail once the connect fails (500) and `/up` keeps
answering. A connect timeout bounds only that case; a paused server may stall the connect too
(not measured).

### 9.18 API-only apps

`vein new NAME --api` writes an app meant to be paired with a separate frontend (D12).

| Area | Full app | `--api` app |
|---|---|---|
| Views, layouts, templates, assets, import map, Turbo | Generated | Not generated; `vein.view`, `vein.assets` and `vein.turbo` are not dependencies |
| Controllers | Return markup or JSON by format | Return JSON from `@derive(std.Json)` types; scaffolds generate JSON actions only |
| Errors | Static HTML pages, or JSON by format | Always JSON, with a stable shape: `status`, `code`, `message`, and `errors` by field for 422 |
| Sessions, flash, CSRF | On | Off. The request layer still provides `Current` and `Cookies`. Token authentication is expected; the authentication generator writes bearer-token sessions. |
| Cross-origin requests | Off | On, configured by `cors` in settings (allowed origins, methods, headers, credentials), using upstream's `http.CorsConfig`, `cors_preflight` and `apply_cors` |
| API description | `vein routes` | `vein routes --openapi` prints the OpenAPI document from the root service's contract, and the app serves it at `/openapi.json` in development, so a frontend can generate its client |
| Rate limiting, host checks, request log, security headers | On | On |

Cross-origin handling is a pipeline step available to any app; `--api` only turns it on.

An API app is not a dependent of `vein.assets`, yet its root service still needs a `Manifest`: its
`main` and tests name `vein.assets.Manifest.Embedded([])` through `vein.web`'s grant.
Because controllers are `@derive(http.Api)` services, a typed Blood client for the same routes
exists for free, for service-to-service calls and for tests.

## 10. Cross-cutting rules

### 10.1 Security

- Escaping is the default in views; raw markup requires `html.Html.raw_trusted` and is
  flagged by `vein check` outside `vein.*` packages and `gen/`, including the code tags of
  `.vein` templates. The same check flags every other upstream minting item that contracts 5
  marks "flagged": `raw_trusted`, `html.begin`, `html.build`, `html.Buffer`, `Interpolator`,
  custom `html.Render` impls, `namespace html`, and a bare `html"..."` or `html.strict"..."`
  (rulings P61, H13, H13a).
  - Opting out: a flagged line passes when it ends with `// vein:trusted <reason>`. The reason
    is required. The comment also works inside a `.vein` code tag. A `// vein:trusted` with no
    reason is itself a finding (H19).
  - The marker counts only when its `//` is the last `//` on the line, ` vein:trusted` follows
    it and then the line end, a space or a tab, and an even number of unescaped `"` precede it,
    so it is never inside a string literal. In a code tag the marker ends at `%>`, and the
    template compiler cuts it from the emitted code (contracts 27). `vein check` uses the same
    rule, prints `path:line: reason` for every accepted marker, then their count (H20).
  - What the scan reads: every `.blood` file outside `gen/` except the app's root
    `package.blood` (a manifest is data, and a path such as `"pkg/vein/html"` would read as a
    bare `html"`; a nested `package.blood` is read), and each line of code inside the `<%= %>`
    and `<% %>` tags of every template under `app/views`. A line whose first non-blank text is
    `//` is skipped.
  - How it matches: as text, not as a parse. `html.build`, `html.begin` and `with_buffer` match
    without a following `(`, because Blood's trailing-closure call (`html.build { b => … }`) has
    none. A bare `html"` or `html.strict` counts only when the byte before it is not `.`, `"` or
    an identifier byte, so `vein.html"…"` and the string `"html"` are not findings.
  - Its boundary: the scan is a lint for the app's own author, not a security boundary. The
    typed gate is (`html.Html` is sealed; only the flagged items mint it). The scan reads
    templates with the template compiler's own tokenizer (ruling W2D-5), so it ends each tag
    where the compiler does and judges directive bodies too. A `//` line inside a multi-line string is
    skipped as a comment. Only the author of the code can write either, against their own check.
  - Its real boundary (wave 4, ruling L-check-boundary): the sealed type guards what goes through
    `vein.web.html` and `vein.turbo`, not every reply. A hand-written `http.Response` with a
    `text/html` body, or a raw `PubSub.publish` of stream markup, needs no flagged item and passes
    `vein check`; no flag is added this wave. The type seals what `vein.web.html`, `vein.turbo`
    and the view helpers send as markup; it does not seal an `http.Response` an app writes with a
    `text/html` content type, or bytes it publishes with `vein.cable.PubSub.publish`: neither
    needs a flagged item, and `vein check` does not flag them. Vein's own one such reply, the
    generated mail preview's HTML part, is sent under `Content-Security-Policy: sandbox` (WP-43c-2),
    and `vein.web.send_file` sends every file under `default-src 'none'; sandbox` (audit A-8).
  - How lines are read (wave 4, ruling L-scan-dots): trailing `//` comments are stripped (outside
    strings), runs of white space collapse, the space beside a `.` and before `(` or `:` goes, a
    line starting with `.` or `{` joins the one before and a line ending with `.` is joined by
    the next, in Blood files and template code tags alike; a `// vein:trusted <reason>` covers
    only its own physical line. Blood 0.0.25 has no `use` or `import`, so no alias can hide a path.
    A character literal (`'x'`, `'\x'`) is one token: its quote opens no string (WP-43c-2).
  - The `raw_trusted` allow-list of the yardstick (ruling L-view-raw): the eleven uses in
    `vein.view` (reviewed in wave 2a and found sound again by the wave 4 audit) stay as they are;
    they are named in the ledger ("Task 9 audit") and re-checked when `vein.view` changes.
- SQL only through `sql"..."` and `sql` builders. The sinks each check sees (wave 4, ruling
  L-sqlraw-scope): `vein check` in an app's non-test files flags `sql.unsafe_raw`, and
  `sql.frag`, `sql.exec`, `sql.exec_script`, `sql.query_as`, `sql.query_one`, `sql.query_opt`,
  `sql.Db.exec_script`, `sql.Db.run` (its text argument), a `sql.BatchOp { sql: … }` literal and a
  builder's `.lit(` whose text is anything but one plain string literal (no `${…}`, no `$name`);
  `vein_check` flags `sql.unsafe_raw` and a non-literal `sql.frag` in Vein's own tree, whose
  statements come from named recorded functions by design. The way out is `// vein:trusted
  <reason>` on the line; Vein's three `sql.frag(JOB_LOCK_CLASS)` lines carry one (a constant).
- Secrets are `std.Redacted<str>` from load to use and never appear in logs or error pages.
- Every parser of untrusted input (parameters, multipart, MIME, cookies, HTML, locale tags,
  ranges) has explicit size limits, a property test and a fuzz test.
- No indexing (`v[i]`), unchecked arithmetic or `requires` contract on values derived from a
  request. Use the fallible forms. Reviewers check this on every web-facing package.
- Redirect targets, host headers and proxy headers are validated against configuration.
- Tool invocations (`ffmpeg`, `pdftoppm`, `$EDITOR`, `blood`) use argument arrays. What a
  child's environment holds (`child_environment`; wave 4, ruling L-child-env): media tools get
  `PATH` only; the developer-tool children (`blood`, `git`, `$EDITOR`, `vein ci` steps) get the
  developer's environment without any `*_MASTER_KEY`. `vein credentials edit` writes the plain
  text under `$XDG_RUNTIME_DIR/vein-credentials` (when that folder is private) or
  `$HOME/.cache/vein-credentials`, made 0700, never in a shared temporary folder (ruling
  L-cred-parent); `$HOME` is never made, and a `$HOME/.cache` that is a link, not a folder, or
  writable by a group or others is refused (WP-43c-2). Run it as yourself, never as root with
  another user's environment (`sudo -E`).

### 10.2 Data integrity

These apply the owner's standing data rules to the framework.

| Rule | Where it bites in Vein |
|---|---|
| Prefer atomic database operations | Counter caches, rate-limit counters, job claims, optimistic locking, `upsert_all`. |
| No check-then-act | Uniqueness by index; `find_or_create` retries on the unique violation. |
| No ordering by wall clock across nodes | Jobs order by sequence id; leases compare against the database clock. |
| Fence every lease | Job claims carry a token the queue checks on every write. |
| No dual writes | Jobs and broadcasts are rows in the same transaction as the change, or go through an outbox. |
| Idempotent, order-tolerant consumers | Jobs are at-least-once with an optional de-duplication key. |
| Bounded retries with back-off | Job retry policy; SMTP and S3 clients retry only transient failures. |
| Validate before irreversible actions | Mail and external calls happen after commit, from a job. |
| State the exact guarantee | Each seam's README states delivery, ordering and consistency in plain terms. |

### 10.3 Personal data

Generated apps start from minimisation: the session holds an id and a CSRF secret, request logs
filter parameters matching a configurable list (`password`, `token`, `secret`, `key`, `email`
by default), failed-job rows and cable messages are trimmed after a configured retention period,
and `Sealed` columns exist for fields that must be encrypted at rest. Each store that can hold
personal data documents its retention and its deletion path; the clean-up jobs have settings, not
every store (wave 4, ruling L-fw-retention-words).

### 10.4 Concurrency and process model

Upstream's server runs one reactor, and a handler that blocks on PostgreSQL blocks every
connection (F10). Wave 4 measured the worst case (ruling L-db-hang-limit, a known limit in 0.6.0;
its scope, ruling L-db-hang-scope): a PostgreSQL server that hangs without refusing connections
blocks the worker that queries it, `/up` included, until it answers, because Blood 0.0.25's `pg`
has no read deadline (contracts 20; https://github.com/anomalyco/blood/issues/10933). The same
holds for every other process that queries it: `jobs work`, `jobs schedule`, `jobs relay`,
`db migrate` and `serve --prepare`. Version 1 behaviour:

- The default is correct and simple: one reactor, handlers run inline. This suits SQLite, where
  queries are in-process calls.
- `<app> serve --workers N` starts N processes binding the port with `SO_REUSEPORT`. This is
  the intended scaling path: it needs no shared-state changes and no `shareable` seams. On
  macOS the kernel sends every new connection to one process, so on a Mac `--workers` adds
  nothing (spike S4: 20 of 20 new connections, and every request of each multi-process run,
  went to one process). On Linux the kernel spreads them: with 4 workers, 200 new connections
  gave 38 to 59 per worker in three runs (even is 50; Docker on Linux 7.3, Task 16, ruling P41).
  A worker that exits by itself stops the others and `serve` fails `IoError` `Other { code:
  ESRCH }`; the log names each worker's pid and exit status.
- A job worker process runs one job at a time; `<app> jobs work --workers N` starts N
  processes. The queue's fenced claims make that safe (spike S4: two processes over one SQLite
  file claimed 1,000 rows, each exactly once, with no busy failures).
- Live updates do not hold the reactor: the SSE endpoint is fed from the server tick
  (section 9.13). The server's root is an `http.Exchange` (section 7); an `http.App` root cannot
  hold a stream open.
- Measured and not adopted for version 1 (spike S4, README in
  `tools/vein-upstream/spikes/process_model`): several reactors in one process, each a task
  with its own database layer, accepting from one listener (works on macOS too, 1.1 to 1.6
  times one reactor on SQLite, unfair latency when a handler blocks); upstream's worker lanes
  (`http.WorkerHandler` is `shareable`, so its layer cannot need `sql.Db`; opening SQLite per
  request added 4 to 13 ms). Adopting either later changes the `vein.web.serve` seam, because
  the server, not `main`, would then open each database layer.
- A seam is declared `shareable` only when every layer planned for it can be. Seams with a
  database-backed layer (`Queue`, `PubSub`, `Store`, `Blobs`, `SessionStore`) are not, because
  `sql.Db` is not. Seams over immutable state (`Keys`, `Catalog`, `Zones`, `Manifest`,
  `Secrets`) are.
- Spike S4 measured the alternatives for web, jobs and live updates together (upstream's worker
  lanes, a database layer per task); Ruling S4 in the ledger records the result, and the seams
  it changed (`vein.web.serve`, the cable's streams) changed in wave 0.

### 10.5 Observability

Logging and events go through upstream's `log` package (P89: no kernel `std.Log` layer is written;
the generated `main` provides `log.Stderr`). A generated app logs JSON lines (`log.Stderr` format
`.Json`) in Production and `.Auto` otherwise (W2B-10), so development reads as text on a terminal.
Stable targets: `vein.web.request`, `vein.record.query`,
`vein.record.slow` (through `sql.SlowLog`), `vein.job.enqueue`, `vein.job.perform`,
`vein.mail.deliver`, `vein.cache`, `vein.storage`, `vein.cable`, `vein.i18n.missing`,
`vein.error`; contracts section 24 lists each target's level and fields (request records carry no
`route` from wave 4, WP-43a: it was always empty; every reply the generated process root and the
mail relay answer themselves also writes one masked request record). `vein.record.slow` is
not in that table yet: WP-20 adds its row when it wires `sql.SlowLog` (ruling P52). Every record
within a request carries the request id through a span. Metrics and tracing exporters
(`metrics`, `otel`) are extension points outside the approved list until those packages mature.

### 10.6 Error design

Each package has one closed `Error` enum whose variants name conditions. Functions declare
`fails`. Catch what you expect and re-raise the rest (`_ => ?`). No `Other` variant, no
stringly errors, no sentinel values. Errors that cross into HTTP implement `http.Status`.

### 10.7 Performance

Measure first, as upstream requires. Work package WP-43 records baselines with `blood bench`
for a plain route, a database-backed page, a 50-row index view and a job round trip, and those
become regression gates. No optimisation lands without a profile. As built (wave 4, WP-43d):
the four are `examples/blog/bench.blood` (`bench_plain_route`, `bench_database_page`,
`bench_index_of_50`, `bench_job_round_trip`), compared with `--hw` against
`plans/bench/blog.jsonl`; a baseline belongs to one machine and target, and the instruction,
heap and copy gates are the ones to rely on (a wall-time-only alert is re-run on an idle machine).

### 10.8 Keeping up with Blood

Blood has no backward compatibility and released three versions in the three days this design
was written. Vein therefore carries a part whose only job is to follow Blood (decision D7). It
is repository tooling plus a written procedure; apps never see it.

**What makes it possible: traceability kept as data.** Three tables live beside the tool and
are checked in:

| Table | Each row says |
|---|---|
| Facts | A fact from section 3 (F1 to F19), the kept probe that demonstrates it, and the outcome expected today: passes, or is refused with a named diagnostic. |
| Calls | A design call (C1 to C23) and the facts it rests on. For example C3 and C21 rest on F15; C22 rests on F16. |
| Stand-ins | Something Vein wrote only because Blood lacked it (the template compiler, which exists because Blood cannot embed a file; multipart parsing, SMTP, the inflector, the HTML parser, the polling watcher, asset embedding as source; the "HTML escaping" row was retired in wave 2d when upstream `html` was adopted, H14), with search terms that would reveal an upstream equivalent. |

Together with the inventory of upstream symbols (contracts section 25), these let a change in
Blood be traced to the calls, seams and packages it touches.

**The tool, `tools/vein-upstream`, written in Blood.**

| Command | Does |
|---|---|
| `baseline` | Records, at the pinned toolchain: the signature of every inventoried upstream symbol; what each upstream derive Vein builds on emits for a fixed sample type; the capabilities each first-party package asks for; the outcome of every kept probe; the text of `blood guide` topics and `blood --help-all`. |
| `survey --to VERSION` | Captures the same under the target toolchain and compares. Then builds, checks, lints and tests the whole workspace under the target. Writes a report with findings in five classes (below). |
| `impact` | Maps each finding to the packages and work-package owners it touches, using the dependency table and the calls table, and proposes one upgrade work item per affected package. |

| Class of finding | Example from 0.0.19 to 0.0.22 |
|---|---|
| Break: a symbol removed, renamed or re-signed; a compile, lint or test failure | `std.sync.Mutex.with_try` removed; `sql.sqlite.Memory` now needs `std.sys.Clock` |
| Capability: a dependency asks for more or less | (none) |
| Fact flipped: a kept probe changed outcome | Reading another package's `priv` field became a refusal (F18) |
| Stand-in overtaken: upstream now ships what Vein wrote | Static-file serving arrived in `http` (F17) |
| Convention: guide text, naming rules or lints changed | (to be read by the lead) |

**The procedure.** The trigger is the end of a wave (D6) or the owner asking.

1. Run `blood update`. If the version did not change, stop.
2. On a branch, run `survey` to the new version and `impact`. Read upstream's release notes
   for every version in between; the tool cannot read prose.
3. The lead classifies each finding and decides by this rule:
   - A break, capability change or convention change is fixed without asking.
   - A finding that overturns a designer's call (C-numbered) is the lead's ruling, written in
     the ledger and reported at the checkpoint.
   - A finding that touches an owner decision (D-numbered) or the approved dependency list
     goes to the owner before anything changes.
4. Documents lead code: update this design (facts, calls), the contracts, the three tables and
   the probes first. Then one upgrade work package per affected package, with the normal gates.
5. When upstream now ships something Vein wrote, Vein's version is deleted in the same upgrade.
   Keeping both would break "one canonical thing". If Vein's differs in a way the design
   needs, the lead records why it stays.
6. Move the pin, run `blood pkg update`, run the trunk gates and the acceptance tool, record a
   new `baseline`, and include "what changed in Blood and what Vein changed in response" in the
   checkpoint report.

A rehearsal is the tool's own acceptance test: a baseline captured under 0.0.19 and surveyed to
0.0.22 must report the four differences in the table above. Both toolchains are installed on
the development machine.

Out of scope for now: a matching tool for apps built on Vein, to follow changes in Vein itself.

## 11. Testing strategy

### 11.1 Kinds of test

| Kind | Used for |
|---|---|
| Sentence tests beside the source | Every public behaviour. |
| Property tests (`verify.property`, seeded) | Round trips and invariants: inflection pairs, escaping, parameter encoding, MIME encoding, cookie signing, relation SQL. |
| Model checking (`verify` models) | The job claim and lease protocol, session store behaviour, flash lifetime. |
| Fuzzing (`blood test --fuzz`) | Every parser of untrusted input. |
| Recorder tests (`sql.Recorder`) | The exact SQL each relation and migration emits, per dialect, with no database. |
| Golden tests | Generator output; rendered views in the example app. |
| End-to-end | The acceptance tool in section 9.16, run by the trunk verifier after every merge from the end of wave 2. |
| Mutation checks | Guards that protect security or integrity: remove the guard, the test must fail. |

### 11.2 Definition of done for a package

Tests pass with `blood test`; `blood check` and `blood lint` are clean with the Lexicon rules
on; `tools/vein-check` passes; every public item whose contract is not obvious has a `///` doc;
the README states purpose, seams, guarantees and limits; the example app still builds and
passes. Gates that cannot run in the environment (a real PostgreSQL, a real SMTP server, a real
S3 endpoint) are recorded as blocked, never faked.

### 11.3 Behaviour reference

Vein does not port Rails' tests, because the API is different by design. Instead each package
keeps a behaviour table in `conformance/`: inputs and expected outputs for behaviour that should
match (inflection word lists, bracket parameter parsing, plural categories, MIME encodings,
cookie attributes, range requests). Tables are written from RFCs, CLDR and observed behaviour.
Whether to also generate tables by running a real Rails install as an oracle is an open owner
decision (section 14); the default is no.

## 12. Parity matrix

Status: **1** to **5** is the delivery wave, **X** an extension point for a later decision,
**N** a non-goal.

| Rails 8.1 area | Feature | Status | Vein form |
|---|---|---|---|
| Core | Environments, layered settings | 1 | `vein.Env`, `config` loader |
| | Encrypted credentials, `credentials:fetch` | 1 | `config/credentials.enc`, `<app> credentials fetch` |
| | Initialisers, engines, plugins | 2 | Explicit wiring in `main.blood`; a plugin is a package with layers |
| | Console | N | Scripts; `db console` is not available; use the database's own client (W4-37) |
| | Local CI (`bin/ci`) | 3 | `vein ci`, `config/ci.toml` |
| | Structured event reporting | 1 | `std.Log` targets |
| Active Support | Inflector, transliteration | 1 | `vein.inflect` |
| | Message verifier, encryptor, key rotation | 1 | `vein.crypto` |
| | Time zones, durations, time helpers | 1 | `vein.zone` |
| | Cache stores, `fetch`, counters | 1 (memory), 3 (database, Redis) | `vein.cache` |
| | Core extensions on built-in classes | N | Plain functions where needed |
| Active Model | Validations, errors, naming, normalisation | 1 | `vein.model` |
| | Secure password | 2 | Argon2id through `vein.crypto` |
| | Dirty tracking | 2 | The `Patch` shape |
| Active Record | Models, create, update, destroy | 2 | `vein.record` |
| | Query interface, scopes, batches, calculations | 2 | `Relation<T>` |
| | Migrations with rollback, schema snapshot | 2 | Migration DSL, `structure.sql` |
| | Associations, preloading, counter cache | 2 (basic), 3 (through, polymorphic) | Accessors and `preload` |
| | Transactions, savepoints | 2 | `sql` directly |
| | Optimistic locking | 2 | `lock_version` |
| | Pessimistic locking | 3 | `lock()` |
| | Enums, encryption, signed ids, bulk upsert | 3 | `Enum` derive, `Sealed`, helpers |
| | Multiple databases, replicas | 3 | Scoped `provide` |
| | Deprecated associations | 3 | Lint in `vein check` |
| | Callbacks with side effects, STI, lazy loading | N | Explicit operations |
| | MySQL | X | Later adapter |
| Action Pack | Routing, reverse URLs, mounts | 2 | `@derive(http.Api)` |
| | Sessions, cookies, flash, CSRF | 2 | `vein.web.Visit` |
| | Parameters, uploads | 2 | `Params` derive, multipart |
| | Filters, rescue | 2 | Wrapping layers, `http.Answered` |
| | Redirects, formats, conditional GET, streaming, `send_file` | 2 | `vein.web` helpers over `http` |
| | Rate limiting, host authorisation, force TLS, security headers, CSP | 2 | Pipeline steps |
| | Markdown responses | 2 | `Format.Markdown` |
| | API-only mode, CORS, OpenAPI description | 2 | `vein new --api` (section 9.18) |
| Action View | Template files, layouts, partials | 2 | `.html.vein` files compiled by `vein.template`; hand-written functions allowed |
| | Helpers, forms | 2 | `vein.html`, `vein.view` |
| | Fragment caching | 2 | `vein.view.cached` |
| | HTML sanitiser | 1 | `vein.dom` |
| Assets | Digests, manifest, import map | 2 | `vein.assets` |
| | CSS and JS bundlers, Tailwind | X | Outside the approved list |
| Hotwire | Turbo frames, streams, broadcasts; Stimulus | 3 | `vein.turbo`, vendored scripts |
| Action Mailer | Mailers, multipart, attachments, deliver later | 2 | `vein.mail` |
| | Previews in development | 3 | A generated table of preview functions |
| | SMTP | 2 | `vein.mail.smtp` |
| Active Job | Jobs, queues, retries, priorities, scheduling | 2 | `vein.job` |
| | Recurring jobs, continuations, concurrency limits | 3 | `vein.job` |
| | Other queue backends | N | The seam allows them |
| Active Storage | Disk, attachments, signed URLs | 3 | `vein.storage` |
| | S3-compatible storage | 3 | `vein.storage.s3` |
| | Mirroring to a second backend | X | Later |
| | Image variants; video and PDF previews | 3 | `image`; `Previewer.Tools` |
| | Direct uploads | 3 | `vein_upload.js`, Vein's own script and protocol (owner, 2026-12-26; W3-22, W3-29) |
| Action Cable | Broadcast to pages | 3 | SSE through Turbo |
| | WebSocket channels | 3 | `vein.cable` (spike S12 passed; W3-17) |
| | Client library | 3 | `vein_cable.js`, Vein's own client and protocol (owner, 2026-12-26; W3-22, W3-28) |
| Action Mailbox | Inbound mail, relay ingress | 4 | `vein.mailbox` |
| | Provider webhooks | X | Later packages |
| Action Text | Rich content model, sanitising, attachments | 4, 5 | `vein.richtext`; the `rich_text` field kind in wave 4, tables and code blocks kept from wave 5; captions on embedded files are not kept |
| | Editor | 5 | Lexxy, vendored; `vein.view.rich_text_editor`, `vein_editor_upload.js` (owner, 2026-12-30; E1 to E10, W5-2) |
| Testing | Unit, request and integration tests | 2 | Blood tests, `vein.testing` |
| | Fixtures | 2 | Typed functions |
| | System tests | X | Extension point |
| Tooling | New app, generators, authentication generator | 2 (core), 3 (rest) | `vein` |
| | Dev server with reload | 3 | `vein dev` |
| | Docker, Kamal config | 3 | Generated files |

## 13. Risks

| # | Risk | Likelihood | Mitigation |
|---|---|---|---|
| R1 | Upstream breaks an API Vein uses (pre-alpha, no compatibility), or a brief cites an API that exists only in the newer checkout. | High | Pin one release (0.0.22 until wave 2c, 0.0.23 until wave 3b, 0.0.25 since; `workspace.blood` holds the pin). Check every upstream API against the pinned release, never the checkout. WP-02 writes an inventory test that names each upstream symbol Vein relies on. `tools/vein-upstream` and the procedure in section 10.8 turn each new Blood release into classified findings and upgrade work packages; it runs at the end of every wave, never during one. |
| R2 | A derive or language limit blocks a planned shape. | Medium | Rule C8: fall back to generated visible source. Spikes S5 to S7 run before fan-out. |
| R3 | Unaudited crypto and TLS reach production users. | Certain if deployed | One seam; loud notices; proxy-terminated TLS in generated deploy config; the audited-backend path is one layer. |
| R4 | Single-reactor server limits throughput with PostgreSQL. | Medium | Multi-process serving in version 1; spike S4; `shareable` seams kept open. |
| R5 | Embedding assets as source strains the compiler. | Medium | Spike S3; shipping `public/` is the standing fallback. |
| R6 | Per-request layer provision costs too much. | Low | Bench in spike S6; controller layers are stateless. |
| R7 | The scope is very large and parity drifts. | High | Waves with a usable product at the end of each; the parity matrix is audited in WP-43. |
| R8 | First-party packages marked "early" (`yaml`, `redis`, `cache`, `ratelimit`, `decimal`) misbehave. | Medium | Each sits behind a Vein seam with an in-house memory layer; the ledger records upstream bugs for the owner to file. |
| R9 | Agents hand-edit generator anchors or shared files and collide. | Medium | One owner per package; shared files belong to the lead; anchor edits are pure functions with tests. |
| R10 | Vendored scripts go stale or a checksum is wrong. | Low | `vein-check` verifies checksums; updates are an owner-approved change. |

## 14. Open for the owner

The owner settled the earlier open items on 2026-12-24; they are recorded as decisions D6 to
D10 in section 5. O4, O6 and O7 are closed.

| # | Question | Until answered |
|---|---|---|
| O4 | Client scripts for WebSocket channels, direct uploads and a rich-text editor: vendor third-party builds, write originals, or leave out. | Closed for the WebSocket channel client and the direct-upload script (owner, 2026-12-26; W3-22): Vein writes original scripts, `vein_cable.js` and `vein_upload.js` (section 5, the approved list and D3). CLOSED for the rich-text editor (owner, 2026-12-30; decisions E1 to E10; ruling W5-2): vendor an existing editor, Lexxy, from its gem's bundled build, with a third Vein-authored script, the upload stand-in `vein_editor_upload.js` (section 5; section 9.14; parity row "Editor" 5; STATE 6 item 1). Earlier: owner, 2026-12-27 (wave 4; ruling W4-3): no editor yet. Wave 4 builds the content model (`vein.richtext`, section 9.14) so that an editor can be chosen afterwards; markup arrives from a form field or an API; the parity row "Editor" stays X and the site keeps "Later". The earlier answer stands for when it is taken up: the owner may choose an existing library vendored like Turbo and Stimulus, from candidates the lead proposes (adding it changes the approved list, section 5; STATE 6 item 1). |
| O6 | The Git remote and tag apps fetch Vein from. | Closed (2026-12-25): the owner named the repository, https://github.com/igbanam/vein (D9). The owner pushes `release` and tags; agents never push. |
| O7 | A spend or time limit for the run. | Closed (owner, 2026-12-25; STATE 6 item 3): no spend limit. The cap of three strong agents (D10) still holds, and the per-wave checkpoint (D8) is where the owner can stop or redirect. |

Approving this design approves calls C1 to C23 as written, unless you name ones to change.

## 15. What is left to the builder

Within the rules above, implementers decide without asking:

- Internal file and function structure of a package.
- Private data structures and algorithms.
- Exact helper signatures inside a package, as long as the seams in the contracts document hold.
- Whether a derive emits a companion or the generator writes it (rule C8), recorded in the ledger.
- Additional tests, limits tighter than specified, and log fields.

Implementers must stop and ask the lead when:

- A seam in the contracts document cannot compile as written or needs a new operation.
- A dependency outside section 5 seems necessary.
- A sixth translation rule seems necessary (section 6.1).
- A gate cannot run in their environment.
- Rails behaviour is ambiguous and the choice is visible to app developers.
