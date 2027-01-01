# Upstream friction (ready-to-file reports for the owner)

Every entry is "Ready to file". Entry format: title, Blood version, minimal reproduction, what
Vein did instead, and the ruling it caused. Each entry names the release it was first seen on;
the section "Re-tried on Blood 0.0.25" says what each one did on 0.0.25, and the last section, "Re-tried on
Blood 0.0.30", what each one does on 0.0.30.

## The tape (VM) engine refuses host effects

Ready to file.

- Blood 0.0.22.
- Met by: WP-11 (`vein.crypto`), WP-12 (`vein.html`), WP-13 (`vein.mime`), WP-14a and WP-14b
  (`vein.dom`), WP-1A (`vein.gen`), WP-1B (`vein.template`), WP-15 (`vein.i18n`), WP-22
  (`vein.web` visit), WP-23a (`vein.web` before routing), WP-28 (`vein.mime`, `vein.mail`),
  WP-29 (`vein.mail.smtp`).
- Report: a test that takes a `std.Tape` (`test "fuzz: ..." (seed: u64, mut t: std.Tape)`) runs on
  the VM engine only, and that engine refuses every call that reaches a host effect: "host effects
  require native execution". `--engine native` refuses a tape the other way ("tape, search and
  trace require VM execution"), and gate 5 (`BLOOD_RT_SCRUB=1 BLOOD_RT_NOCACHE=1 blood test
  --release`) refuses every tape test ("allocator checks require native execution"). So a
  function that touches any of the calls below cannot be fuzzed, directly or through a caller.
- Reproduction (any row): `test "fuzz: x" (seed: u64, mut t: std.Tape) { <call> }`, then
  `blood test <dir>` (also `--fuzz 5s`). Example for `std.enc.push_hex`: `let s = "x";
  std.enc.push_hex(mut s, t.bytes(5), 0); assert s.len() >= 1`.

| Call or value | Tape test | Met in |
|---|---|---|
| `provide { std.sys.MemFs } { std.sys.Fs.make_dir_all("/l")? }` | refused | WP-15 |
| `http.Form.parse("a=b")` | refused | WP-22 |
| `std.sys.Clock.Test` (its state is a `Shared<Mutex>`) provided | refused | WP-22 |
| a layer whose state is a `Shared.new_mutex` value, provided: `priv layer P.A(n: u64): P { let s: Shared<Mutex<u64>> = make(n) ... }` | refused | WP-22, WP-29 |
| `std.enc.push_hex` | refused | WP-28 |
| `http.serve_file` | refused | WP-23a |
| `std.url.encode_component` | refused | WP-23a |
| `html"<p>${s}</p>"` (`html.Interpolator.val`, 0.0.23) | refused | wave 2d (H6) |
| a `Shared.new_mutex` value built, used and released in the test body, held by no layer | runs | WP-29 |
| a stateless layer, provided | runs | WP-29 |
| `std.crypto.sha256`, `std.enc.base64_str`, `Vec.sort`, `Bytes.push_u64_be` | runs | WP-28 |
| `http.Request.cors_preflight`, `vein.mime.parse_multipart`, `http.next_request_with_limits` | runs | WP-23a |
| `verify.property` over the same code (native) | runs | WP-22, WP-23a, WP-28, WP-29 |

The `Shared.new_mutex` rows do not contradict each other: the value itself is accepted; it is
refused when a layer holds it (and `Clock.Test`, a layer, holds one). Only the layer is the
problem, so the same code runs in a test that builds and drops the value without a layer.

- Vein: gate 5 runs every other test of a package and reports the `fuzz:` tests as refused by the
  runner; they run under gate 4 (`--fuzz 60s`, VM) and gate 1. Where code needs a refused call,
  the fuzz test drives the pure steps around it and a native `verify.property` drives the whole:
  `vein.i18n` fuzzes `load_text` and runs `load_dir` through `std.sys.MemFs` in a plain test;
  `vein.web` fuzzes `open_state`, `open_cookies`, `open_session`, `csrf_passes` and its own
  bounded `form_field` reader, encodes static paths with its own linear encoder
  (`encoded_path`) and cuts `before_routing` into steps (`guard_reply`, `asset_reply`,
  `public_reply`, `override_method`); `vein.mime` fuzzes its builders and `vein.mail` drives the
  encoder through a native 3000-trial property; `vein.mail.smtp` drives scripted servers (which
  hold state) through two native properties over `std.tape.fresh(seed)` tapes and keeps the
  reply parser's `fuzz:` test.
- Ruling: gate 5 refuses tape tests and the ledger records it on each task ("gate 5 refuses tape
  tests"); each WP note names the property tests that stand in.

## A closure parameter cannot carry `needs` (WP-22)

Ready to file.

- Blood 0.0.22.
- Reproduction: `priv fn with<R>(act: () -> R needs { Session } from { act }) -> R` is a syntax
  error; with `act: () -> R from { act }`, a call `with { => Session.id() }` is refused
  (`service_wiring`: the enclosing definition does not hold `Session`), even when `with` provides
  `Session` around `act()`.
- Vein: each visit test opens its visit and provides the live layers in place.
- Ruling: none; recorded in `plans/wp/WP-22.md`.

## A `priv` function on a type (`priv fn T.name`) is visible only in its own file (WP-11, WP-14a)

Ready to file.

- Blood 0.0.22.
- Met by: WP-11 (`vein.crypto`, called from a layer), WP-14a (`vein.dom`, called from a sibling
  file, so WP-14b could not use it).
- Reproduction 1 (WP-11, a layer): in one package, `priv struct R { priv v: Vec<u64> }` and
  `priv fn R.make() -> R { R { v: [] } }` in `a.blood`; in `b.blood`,
  `priv shareable service S { fn n() -> u64 }` and
  `priv layer S.L: S { let r: R = R.make() fn n() -> u64 { r.v.len() } }`. `blood check` refuses
  the layer: `trait_impl: no trait impl providing 'make' for 'R'`. A method call in an op body
  (`r.size()` with `R.size` in `a.blood`) is refused the same way (`dot_call: no method`). Both
  check when the method lives in `b.blood`, and a free function in `a.blood` checks from `b.blood`.
  When the `let` step's call is refused, a `move` constructor parameter of the layer is also
  reported as `layer_service_mismatch` (not `Shareable` and `Portable`), which is a cascade.
- Reproduction 2 (WP-14a, plain functions): `priv fn Document.root(d: Document) -> ...` in
  `document.blood`, called as `d.root()` or `Document.root(d)` from `sanitize.blood` in the same
  package: refused with `dot_call` / `trait_impl`. A free `priv fn root(d: Document)` in
  `document.blood` resolves from `sanitize.blood`.
- Vein: `vein.crypto` writes the key ring's operations as free functions (`key_ring`,
  `ring_mac`, `ring_open`, ...) and the password costs as `live_cost()` / `fixed_cost()`;
  `vein.dom` writes the tree accessors as free `priv fn`s (`root`, `children`, `tag`, `attrs`,
  `text_of`).
- Ruling: recorded in `plans/wp/WP-14a.md`.

## An attribute that names a function is refused on a field of generic type (WP-18)

Ready to file.

- Blood 0.0.22.
- Reproduction: a deriver `@deriver(vein.model.derive_validate, attrs: vein.model.ValidateAttrs)`
  on `pub trait Validate { fn validate(x: Self, mut errors: Errors) }` (the attribute key
  `validate` is the trait function's name, so the compiler accepts a path and checks its arity).
  On a struct field `note: Option<str>` with `@vein.model.Validate(validate: path.to.fn)`, for
  `fn(value: str, mut errors: Errors)` and for `fn(value: Option<str>, mut errors: Errors)`:
  `rejected derive_attr: generic attribute named type (Validate_for_Reviewer)`, before the
  deriver runs. The same attribute on a `str` field works.
- Vein: documented on `Validate` (not available on `Option<T>` fields); an optional field's
  custom check goes in a hand-written `impl Validate`.
- Ruling: W1-13 (`plans/wp/WP-18.md`).

## An app cannot learn its peer address (WP-23, ruling P78)

Ready to file.

- Blood 0.0.22, `http` first-party package.
- Report: `http.Request` and `http.RequestMeta` carry no peer (client) address, so an app handler
  cannot learn who connected, and cannot apply "trust forwarded headers only from known proxies".
  An app can only choose between believing `X-Forwarded-For` always or never.
- Reproduction: `blood show http.RequestMeta` and `blood show http.Request`: no field or method
  returns an address.
- Wanted: the peer address on `http.RequestMeta` (or `Request`), as text or a socket address.
- Vein: with `trusted_proxies` empty, forwarded headers are ignored, `Current.remote_addr()` is
  `""` and the scheme is `http`. With it non-empty, `X-Forwarded-For` is read right to left skipping
  trusted entries and `X-Forwarded-Proto` is believed. An app that sets `trusted_proxies` while
  directly exposed can be lied to; generated deploys sit behind a proxy (design D2).
- Ruling: P78; W2-31 (`serve` warns when `force_tls` has no trusted proxies); W2-33 (`rate_limit`
  with an empty address is one shared counter, documented).

## `sql.sqlite` refuses `pragma_index_list` (WP-20b)

Ready to file.

- Blood 0.0.22, `sql.sqlite` first-party package.
- Report: `SELECT name FROM pragma_index_list('articles')` (with a literal or a bound table name)
  fails with `sql.Error.Usage` under `sql.sqlite.Memory`; `sqlite_master` works. A program cannot
  ask which unique indexes a table has, and `sql.Error.UniqueViolation` names no index.
- Wanted: the violated index (or constraint) name on `UniqueViolation`, or a way to list a table's
  indexes.
- Vein: P74 lookups read `sqlite_master` rows whose `sql` starts `CREATE UNIQUE INDEX`
  (`plans/wp/WP-20b.md`).
- Ruling: P74.

## A failing callback cannot be passed to `sql.load_many_*` (WP-20b)

Ready to file.

- Blood 0.0.22, `sql` first-party package.
- Report: `sql.load_many_chunked_with_key(..., |k| f(k)?)`, where `f` fails `sql.Error` and the
  caller handles it with `catch`, is refused: `[access] rejected block_expand: a block that uses
  failures, regions, or ambient services is passed to a function whose body cannot be expanded
  here`. The signature declares `key_of: |T| -> K from { key_of } fails E`.
- Vein: `preload`'s `key_of` cannot fail; an undecodable key files the row under `std.i64.MIN`
  (`plans/wp/WP-20b.md`).
- Ruling: recorded in `plans/wp/WP-20b.md`.

## `http.ServerConfig.addr` is an IPv4 `u32`; no IPv6 bind (WP-23b)

Ready to file.

- Blood 0.0.22.
- Reproduction: `blood show http.ServerConfig` prints `pub addr: u32 = LOOPBACK` ("IPv4 host byte
  order"), and `blood show http.BoundServer.bind` prints "Binds a non-blocking IPv4 TCP
  listener". There is no field or constructor for `::1`, `::` or any other IPv6 address, so
  `http.BoundServer.bind(http.ServerConfig { addr: ???, port: 8080u16 })` cannot listen on IPv6.
- Wanted: an address type that holds IPv4 and IPv6 (or a second `addr6` field), and a bind that
  honours it.
- Vein: `vein.web.serve` binds an IPv4 address or `localhost`; any other address logs at `Error`
  and fails `IoError` `Invalid`.
- Ruling: recorded in `plans/wp/WP-23b.md`.

## A `priv` layer can be provided only in the file that declares it (WP-29)

Ready to file.

- Blood 0.0.22.
- Reproduction: `priv layer Wire.Tcp(config: Config): Wire ...` in `wire.blood`; in `layer.blood`
  of the same package, `provide { Wire.Tcp(config) } { ... }`: refused, `privacy_violation:
  vein.mail.smtp.Wire.Tcp is a file-private companion: provide it in the file that declares it
  or mark it pub`. The private service `Wire` itself is usable from every file of the package.
- Vein: `vein.mail.smtp` provides `Wire.Tcp` in a free function in `wire.blood`
  (`deliver_over_tcp`), which `Delivery.Smtp` calls.
- Ruling: recorded in `plans/wp/WP-29.md`.

## A generic function cannot catch its callback's open `fails E` (WP-27, ruling W2-15)

Ready to file.

- Blood 0.0.22.
- Reproduction: `pub fn work<J: std.Json>(config: WorkerConfig, run: (move J, mut Steps) -> () from
  { run } fails E) needs { Queue } fails { Error, E }` with, in its body, `perform_one(...) catch {
  _ => Turn.Done }` (or `try run(move job, mut steps)` inside a helper): `[check] rejected
  unhandled_failure: an open callback failure row (`fails E`) cannot be caught here: forward it
  with `?`, or have the callback return `Result<T, F>` to handle the error as a value`.
- Wanted: catching an open callback row inside the generic function that declares it, as a
  concrete function can.
- Vein: `vein.job.work` records the retry in an `errdefer` as the failure leaves, then returns `E`
  (a failing job ends the loop); the caller, where `E` is concrete, catches it and calls `work`
  again (the generated `jobs work`, with back-off for `Error.Database`).
- Ruling: W2-15 (keep the seam; callers restart `work`); contracts 18.

## A slice cannot be a `shareable` layer's state (WP-26, ruling W2-21)

Ready to file.

- Blood 0.0.22.
- Reproduction: `pub layer Manifest.Embedded(table: [Embedded]): Manifest` where `Manifest` is a
  `shareable service`, with or without a `let` step copying the view into a `Vec<Embedded>`:
  `[check] rejected layer_service_mismatch: this layer implements `shareable service
  vein.assets.Manifest`, whose ops parallel workers may call at once, but its state `param 0` is
  not `Shareable` and `Portable`: hold it in a `Mutex<T>` or an `Atomic<T>`, or drop `shareable`
  from the service`. `table: Vec<Embedded>` and `move table: Vec<Embedded>` compile.
- Wanted: a slice of `Shareable` and `Portable` elements accepted as state of a shareable layer
  (it is read-only), or a message that says what to write instead.
- Vein: `Manifest.Embedded(table: Vec<Embedded>)`; the generated `embedded()` already returns a
  `Vec`.
- Ruling: W2-21 (contracts 15 amended).

## Code cannot read the build mode (wave 1, P57; ruling P75)

Ready to file.

- Blood 0.0.22.
- Reproduction: no `std` item answers "is this a debug or a release build": `blood map --sig
  std.sys` lists no function, constant or type for the build mode (only `ColorMode`, `StdinMode`
  and the like); `std.sys.Env` reads only the process environment, which the build does not set.
- Wanted: a compile-time constant or function for the build mode (debug or release).
- Vein: design 9.7 wanted `Relation.first` with no order refused in debug builds and logged in
  release; `first` instead orders by the primary key ascending, the deterministic Rails default.
  Diagnostics follow `config.diagnostics`, not the build mode.
- Ruling: P75 (and P57).

## `std.sys.Fs.write` takes no mode and creates `0600` (WP-26, WP-28)

Ready to file (a documentation and convenience report, not a missing capability).

- Blood 0.0.22.
- Reproduction: write a new file with `std.sys.Fs.write(path, bytes)` on the real file system and
  stat it: mode `0600` (masked by the umask). `std.sys.Fs.open_mode_os(path: OsPath, how: OpenHow,
  mode: u32) -> Fd` does take a mode, so `0644` or `0600` is reachable, but only through a file
  descriptor and an explicit write and close.
- Wanted: a `mode` argument (or a `write_mode` companion) on `Fs.write`, and a doc line on `write`
  stating the `0600` default.
- Vein: `vein.assets.build` writes each file to a temporary name with `open_mode_os(.., 0o644)`
  and renames it into place (final fix FC), so served assets are readable by another user;
  `Delivery.File` (development only) keeps `Fs.write`; WP-2A can write `config/master.key` with
  `open_mode_os(.., 0o600)`.
- Ruling: W2-39 (the mode tests use real `/tmp` paths: `MemFs` keeps no mode bits).

## A text literal refuses `\xNN` at 0x80 and above (WP-26)

Ready to file.

- Blood 0.0.22.
- Reproduction: `let s = "caf\xC3\xA9"` is refused at check: `hex escape must be ASCII`. `"\u{e9}"`
  works, and a byte-string literal `b"\xC3\xA9"` keeps `\xNN`.
- Wanted: either accept `\xNN` bytes that form valid UTF-8 in a text literal, or document that
  `\u{...}` is the only escape past ASCII.
- Vein: `vein.assets.embed_source` writes names and content types as text literals with non-ASCII
  scalars as `\u{...}`; contents stay in byte-string literals with `\xNN`. `café.png` round-trips.
- Ruling: recorded in `plans/wp/WP-26.md`.

## A deriver cannot see another deriver's field attribute (WP-20b)

Ready to file.

- Blood 0.0.22.
- Reproduction: `@derive(vein.record.Model)` on a struct whose `Time` field carries
  `@sql.Table(sql_type: "BIGINT")` (the attribute of the `sql.Table` deriver): inside
  `derive_model`, `std.meta.Field.attrs` holds only "the arguments of its attribute for the trait
  being derived", so the `Model` deriver cannot read `sql_type` and cannot refuse a `Time` field
  that lacks it.
- Wanted: a way for a deriver to read the field attributes of the traits it requires, or to
  declare that it needs the sibling deriver's attribute present.
- Vein: `@derive(vein.record.Model)` does not refuse a missing `sql_type: "BIGINT"`; migrations
  already create `BIGINT` columns so reads and writes work, and `check_schema` reports the
  mismatch with `create_table_sql`. The WP-2A generator writes the attribute on every `Time`
  field.
- Ruling: WP-20b ruling (`plans/wp/WP-20b.md`); W2-34.

## `std.Log` has only `Null` (WP-03b)

Ready to file.

- Blood 0.0.22.
- Reproduction: `blood map std.Log` lists the service's operations and one layer, `Null`; no
  layer writes a record anywhere, so `provide { std.Log.Null } { serve(...) }` prints nothing.
- Wanted: a stock `std.Log` layer that writes readable lines to standard error (and one for
  JSON lines), with control characters escaped.
- Vein: the example app's `main.blood` carries a private `Lines.Log` (one `level target message
  key=value` line per record at `Info` and above on standard error); a kernel `std.Log` layer is
  owed to the generated `main` (design 10.5: readable lines in development, JSON in production).
- Ruling: WP-03b ruling (`plans/wp/WP-03b.md`); hand-off on the WP-2A row of `plans/STATUS.md`.
- Superseded for Vein (2026-12-25, ruling P89): the approved first-party `log` package has
  `log.Stderr(config: Stderr.Config): std.Log, Stderr.Control needs { std.Log, std.sys.Stdio,
  std.sys.Clock }` (formats `Text`, `Pretty`, `Json`, `Auto`); its text format quotes values with
  spaces, `"`, `\`, `=` and escapes bytes below 0x20 and 0x7F. Generated apps use it; no kernel log
  layer is declared. The `std` request (a stock layer in `std` itself) stays worth filing.

## Facts: an app outside any workspace fetching Vein from GitHub (F-P85, wave 2b)

Not friction; the facts rulings P85, P86 and P87 rest on. Probed by the lead and by the WP-2A
opening task on 2026-12-25, Blood 0.0.22, from scratch folders outside any workspace,
`BLOOD_PKG_ALLOW_LOCAL` unset.

- Manifest (lead's probe): an app with `toolchain: "0.0.22"`, deps `vein.inflect` and `vein.web` as
  `Dep { name: "vein.<x>", source: .Git { url: "https://github.com/igbanam/vein.git", rev:
  "68154dea0b671fd1c9325bdb0dcc3d06de7a5901", path: "pkg/vein/<x>" }, caps: [...] }`, `http` as a
  direct `Dep { name: "http", source: .Blood, caps: [.Clock, .Fs, .Net, .Process, .Random,
  .Scheduler] }`, and these nine grants: `vein.web→http→schedule [.Clock]`, `vein.web→http→tls
  [.Fs]`, `vein.web→http→tls.io [.Fs, .Net]`, `vein.web→vein.assets [.Fs]`, `vein.web→vein.cache
  [.Clock]`, `vein.web→vein.crypto [.Clock, .Random]`, `vein.web→vein.i18n [.Clock, .Fs]`,
  `vein.web→vein.i18n→vein.zone [.Clock, .Fs]`, `vein.web→vein.i18n→vein.zone→time [.Fs]`.
  `blood pkg lock` → "17 verified dependencies"; `blood check`, `test`, `run` and `build` pass.
  Sibling Vein packages resolve from the same commit. `.Path` sources are refused outside a
  workspace.
- A grant on a path that ends at a direct dependency is refused: with `http` direct, `Grant { via:
  ["vein.web", "http"], ... }` fails "`http` exceeds its package.blood edge: a direct dependency's
  authority stays on its Dep edge, not a grant". A path may pass through a direct dependency
  (`vein.web→http→tls`).
- One grant per indirectly reached package with capabilities is enough, along any path. Opening
  task probe: an app with `vein.web` (Git, the nine grants above), `http`, `sql`, `sql.sqlite`
  (`.Blood`) and `Grant { via: ["sql.sqlite", "bsqlite"], caps: [.Clock, .Fs, .Stdio] }` →
  `blood pkg lock` "19 verified dependencies"; `blood pkg add ... --name vein.record --path
  pkg/vein/record` then asks only for `vein.record`'s own `Dep` caps — no grant for
  `vein.record→vein.crypto`, which `vein.web→vein.crypto` already covers. `blood pkg add` lists
  one grant per package (for `http` as a root it prints `http→schedule`, `http→tls`,
  `http→tls.io`).
- First-party direct dependencies need grants for their own capped dependencies unless another
  grant covers them: `sql.sqlite→bsqlite [.Clock, .Fs, .Stdio]` (as `workspace.blood` already
  has).
- `file://` Git sources resolve only with `BLOOD_PKG_ALLOW_LOCAL=1` (earlier probe); HTTPS sources
  need no variable.
- Vein: `vein.gen.grants_for` follows these rules (contracts 22); the acceptance tool's
  `--published` mode proves them again at each checkpoint (P95).

## A dependency's `main` cannot be built from a host package (F-P93, wave 2b)

Ready to file.

- Blood 0.0.22.
- Reproduction: a package `host` with `Dep { name: "veincli", source: .Git { url:
  "https://github.com/igbanam/vein.git", rev: "68154dea0b671fd1c9325bdb0dcc3d06de7a5901", path:
  "apps/vein" }, caps: [...] }`; `blood build veincli.main` is refused because `veincli.main` does
  `provide { std.sys.Host }`, and only a root package's `main` may.
- Wanted: a way to build and install a binary from a Git package (in the manner of `cargo install
  --git`), or to build a dependency's entry as if it were the root.
- Vein: `veincli` exposes `pub fn run(args: Vec<str>) -> u8 needs { ... }`; users build `vein`
  from a two-file host package whose `main` provides `std.sys.Host` and calls `veincli.run`
  (design 9.16, "Installing `vein`") until WP-44 ships binaries.
- Ruling: P93.

## `sql` encodes no decimal or date type (WP-2A opening task)

Ready to file.

- Blood 0.0.22.
- Reproduction: `blood map --sig sql` lists `ToVal`/`FromVal` only for `bool`, the integer and
  float types, `str`, `Vec<u8>`, `sql.Val` and `Option<T>`. `decimal.Decimal` and `std.time.Date`
  have neither (`decimal` has no dependencies, so it cannot implement them; `pg.Date` is
  PostgreSQL-only), so a struct with such a field cannot `@derive(sql.Table)`.
- Wanted: `ToVal`/`FromVal` for `decimal.Decimal` (text) and `std.time.Date` (ISO text or a day
  number), or a documented way for a value type outside `sql` to declare its column type.
- Vein: the WP-2A model generator refuses the field kinds `decimal` and `date` with `BadField`
  until a Vein value type (like `vein.record.Time`) or upstream support exists (recorded in
  `plans/wp/WP-2A-open.md` for Task 5).
- Ruling: WP-2A-open note.

## `http.ApiContract` drops a mounted service's name (WP-2A-routes)

Ready to file.

- Blood 0.0.22.
- Reproduction: `blood show --sig http.EndpointContract` — `operation` is the bare operation name;
  `http.internal.mount_endpoints` folds a mounted child service's endpoints into the root's
  `ApiContract` without the child's name, and `ApiContract.name` is only the root's.
- Wanted: the owning service's name on each `EndpointContract` (or the mount path), so a route
  table can print `posts.show` as Rails does.
- Vein: `vein.web.routes_text` prints the bare operation name (ruling in `plans/wp/WP-2A-routes.md`).

## `http.openapi` takes no title or version (WP-2A-routes)

Ready to file.

- Blood 0.0.22.
- Reproduction: `http.openapi` / `http.ApiContract.openapi` always write `info.title = "API"` and
  `info.version = "1.0.0"`.
- Wanted: title and version parameters (or an `info` argument).
- Vein: `vein.web.routes_openapi` parses upstream's JSON, rewrites the two `info` members and
  re-encodes with `std.json.encode` (ruling in `plans/wp/WP-2A-routes.md`).

## A program started by `blood run` cannot run `blood` under another toolchain (wave 2c)

Ready to file.

- Blood 0.0.23 as the default toolchain (`~/.blood/bin/blood` → `default/blood`, 0.0.23), with a
  workspace pinned to 0.0.22 and run as `BLOOD_TOOLCHAIN=0.0.22 blood run ...`.
- What happens: the 0.0.23 dispatcher switches to the 0.0.22 binary and puts
  `BLOOD_TOOLCHAIN_ACTIVE` in the program's environment. A `blood` the program starts inherits it
  and then never switches: it runs as the binary found on `PATH` (the 0.0.23 default), whatever
  `BLOOD_TOOLCHAIN` says and whatever the folder pins.
- Reproduction (2026-12-25, wave 2c Task 1): a package pinned `toolchain: "0.0.22"` whose `main`
  runs `blood --version` in its own folder, started with `BLOOD_TOOLCHAIN=0.0.22 blood run`:
  - inherited environment (`BLOOD_TOOLCHAIN=0.0.22` is set): `blood 0.0.23`;
  - `BLOOD_TOOLCHAIN` replaced by `0.0.19`, `BLOOD_TOOLCHAIN_ACTIVE` kept: `blood 0.0.23`;
  - `BLOOD_TOOLCHAIN_ACTIVE` removed: `blood 0.0.22`.
- `blood guide packages` (0.0.23) documents `BLOOD_TOOLCHAIN` and `BLOOD_TOOLCHAIN_AUTO`, not
  `BLOOD_TOOLCHAIN_ACTIVE`, and says nothing about programs that run `blood`.
- Seen by the lead: `BLOOD_TOOLCHAIN=0.0.22 blood run vein_accept.main` built a 0.0.22-pinned app
  with 0.0.23's `@derive(http.Api)` (`unknown layer blog.Site.App`), although `tools/vein-accept`
  and `apps/vein` pass `BLOOD_TOOLCHAIN` through unchanged. Running the built `vein` binary directly
  with `BLOOD_TOOLCHAIN=0.0.22` exported works end to end (v0.1.0 from GitHub:
  new/scaffold/migrate/test, 15/15).
- Wanted: a `blood` started under `BLOOD_TOOLCHAIN_ACTIVE` should still honour `BLOOD_TOOLCHAIN`
  (or the folder's pin) when it names another version, or the dispatcher should not leak the
  variable into the programs that `blood run` and `blood test` start.
- Vein: no code change. Wave 2c Task 1 ran the 0.0.22 gates and the survey with
  `~/.blood/toolchains/v0.0.22` first on `PATH`, so that the outer `blood` is the 0.0.22 binary
  and sets no `BLOOD_TOOLCHAIN_ACTIVE`. Once the pin is 0.0.23 and the default is 0.0.23, gate 8
  is not affected. It is affected again when the default moves ahead of the pin.
- Ruling: U8 (ledger, wave 2c).

## `BLOOD_DB` inside the workspace is refused, `--db` with the same path is accepted (wave 2c)

Ready to file.

- Blood 0.0.23.
- Reproduction (2026-12-25, wave 2c exit fix wave): a folder `ws` holding a one-file package
  (`package.blood` pinned `toolchain: "0.0.23"`, `main.blood` whose `main` returns 0); no git.
  - `BLOOD_DB=ws/.store blood check` (run in `ws`, absolute path): refused with
    `error: cache directory "<abs>/ws/.store" is inside checkout "<abs>/ws"; choose a directory outside the checkout`;
  - `blood check --db <abs>/ws/.store` (same path, same folder): `ok: check`;
  - `BLOOD_DB=<abs>/store blood check` (a folder beside `ws`): `ok: check`.
- The variable and the flag name the same setting but disagree on which paths are allowed. The
  message says "checkout" although the folder is no git checkout: it means the workspace root.
- Wanted: one rule for both (either both refuse a store inside the workspace, or both accept it),
  and the message naming the workspace root.
- Vein: tools that start `blood` in a temporary workspace give it `BLOOD_DB` pointing at a folder
  beside that workspace, inside the temporary folder (`tools/vein-accept`: `<tmp>/stores/<name>`;
  `tools/vein-upstream`: `<temp>/store` beside `<temp>/ws`); people pass `--db`.
- Ruling: U3, U11 (`plans/wp/WP-UP-0.0.23-port.md`, ledger wave 2c).

## `html"..."` writes an https hole into code-loading and document-base attributes (wave 2d)

Ready to file.

- Blood 0.0.23, first-party `html` 0.1.0 (`refs/tags/v0.0.23`, commit f3fc22cb, `pkg/html`).
- Reproduction (2026-12-25, wave 2d Task 1): a package depending on `html` with
  `let u = "https://evil.example/x.js"` and each template below. Non-strict output shown. Rows
  marked "strict ok" also finish without error under `html.strict"..."`.

| Template | Output |
|---|---|
| `html"<script src=\"${u}\"></script>"` | `<script src="https://evil.example/x.js"></script>` (strict ok) |
| `html"<svg><script href=\"${u}\"></script></svg>"` | `<svg><script href="https://evil.example/x.js"></script></svg>` |
| `html"<svg><script xlink:href=\"${u}\"></script></svg>"` | `<svg><script xlink:href="https://evil.example/x.js"></script></svg>` |
| `html"<base href=\"${u}\">"` | `<base href="https://evil.example/x.js">` (strict ok) |
| `html"<object data=\"${u}\"></object>"` | `<object data="https://evil.example/x.js"></object>` |
| `html"<embed src=\"${u}\">"` | `<embed src="https://evil.example/x.js">` |
| `html"<iframe src=\"${u}\"></iframe>"` | `<iframe src="https://evil.example/x.js"></iframe>` |
| `html"<frame src=\"${u}\">"` | `<frame src="https://evil.example/x.js">` |
| `html"<link rel=\"stylesheet\" href=\"${u}\">"` | `<link rel="stylesheet" href="https://evil.example/x.js">` |
| `html"<meta http-equiv=\"refresh\" content=\"${u}\">"` | `<meta http-equiv="refresh" content="https://evil.example/x.js">` |
| `html"<p to=\"${u}\">x</p>"` | `<p to="https://evil.example/x.js">x</p>` (SVG `set`/`animate` `to`/`from`/`values`/`by` are refused) |

- Why it matters: in a template, the hole's value comes from data. Here the data chooses which
  script runs, the document's base URL, a framed or embedded document, a stylesheet, or a
  refresh target. An `https` scheme does not make those safe. `html` already refuses event
  handlers, `srcdoc` text and SVG animation values, and it has `Buffer.script_src(Url)` for a
  program-chosen script source.
- Wanted: refuse an interpolated value in these positions, as is done for `on*`, or require a
  sealed `Url` built by the program (`Url.raw_trusted`, `Url.parse_local`) rather than a `str`.
- Vein: views write `vein.html"..."`, a gate that refuses these holes before upstream renders
  anything. `vein check` flags a bare `html"..."` in app code. A `vein.html` test records the
  outputs above, so an upstream fix is noticed.
- Ruling: H4 (ledger, wave 2d).

## `html"..."` writes `javascript:` into URL attributes outside its URL list (wave 2d)

Ready to file.

- Blood 0.0.23, first-party `html` 0.1.0 (as above).
- `html`'s URL attributes are `href src action formaction poster cite data background ping` and
  `xlink:href` (`attr.blood`, `URL_ATTR_LOCAL_NAMES`). A hole in any other attribute that takes a
  URL is only attribute-escaped.
- Reproduction (2026-12-25, wave 2d Task 1): `let ju = "javascript:alert(1)"`:

| Template | Output |
|---|---|
| `html"<img longdesc=\"${ju}\">"` | `<img longdesc="javascript:alert(1)">` |
| `html"<img usemap=\"${ju}\">"` | `<img usemap="javascript:alert(1)">` |
| `html"<img lowsrc=\"${ju}\">"` | `<img lowsrc="javascript:alert(1)">` |
| `html"<img dynsrc=\"${ju}\">"` | `<img dynsrc="javascript:alert(1)">` |
| `html"<object codebase=\"${ju}\"></object>"` | `<object codebase="javascript:alert(1)"></object>` |
| `html"<html manifest=\"${ju}\"></html>"` | `<html manifest="javascript:alert(1)"></html>` |

- For comparison, the same value in `href`, `formaction`, `poster`, `cite`, `background`, `ping`,
  `action` and SVG `use xlink:href` becomes `about:invalid`. In `srcset` and `imagesrcset` it is
  refused.
- Wanted: treat these attributes as URL-bearing too. `vein.dom`'s sanitiser and `vein.html`
  check all of them.
- Vein: as above. The `vein.html` gate applies its URL rule to these attributes.
- Ruling: H4 (ledger, wave 2d).

## Note: where `html` and `vein.html` differ in policy (wave 2d)

Not a bug report. These are recorded so that a change on either side is a decision.

- `tel:`: `html.is_safe_url("tel:+15551234")` is true, and `html"<a href=\"${t}\">"` writes it.
  `vein.html` admits only `http`, `https` and `mailto`, and refuses `tel:`.
- Holes that `html` escapes and `vein.html` refuses (writes nothing):
  - unquoted values (`class=a&#32;onclick&#61;x`) and single-quoted values;
  - `srcdoc` (a `str` is entity-escaped twice);
  - quoted JS strings in `<script>` and quoted CSS strings in `<style>`, escaped for the string;
  - the bodies of `iframe`, `xmp`, `noembed`, `noframes`, `noscript`, and `plaintext` inside SVG
    (text-escaped).
- The other way round, `html` is stricter than `vein.html`:
  - it refuses `str` holes in `style` attributes and in `srcset`;
  - it refuses framework event attributes (`data-on-*`, `hx-on:*`, `x-on:*`);
  - a malformed template becomes `Html.empty()`.
- Vein keeps its own rules (H4). Relaxing `tel:` or the escaped positions is an owner choice.

## Tape entry, new row (wave 2d)

The tape (VM) engine refuses upstream `html`'s interpolator: a `fuzz:` test whose body reaches
`html.Interpolator.val` (any `html"..."` hole, or `vein.html`'s builder after wave 2d) is refused
with "host effects require native execution". Seen in a scratch copy of `vein.html` on the gate
(H6). Vein: the `fuzz:` test drives the pure scanner and `audit`, and a native
`verify.property` drives the builder.

## A custom column type cannot declare its SQL type (wave 3, W3-21)

Ready to file.

- Blood 0.0.23, first-party `sql`.
- Reproduction: a value type outside `sql` that implements `sql.ToVal` and `sql.FromVal` as a
  64-bit integer (`vein.record.Time`: `to_val` answers `sql.Val.Int(ns)`), used as a field of a
  `@derive(sql.Table)` struct without a field attribute. `create_table_sql` (and the field's
  `sql.ColumnDef.sql_type`) makes it a `TEXT` column (as `vein.record.Time`'s documentation records),
  and nothing on the type can change that; only `@sql.Table(sql_type: "BIGINT")` on every such field gets an integer column. In a
  `TEXT` column SQLite stores and compares the bound integer as text, so `ORDER BY created_at`
  and `WHERE created_at < $t` sort lexically, not by time.
- Wanted: a way for the type itself to declare its column type once (for example an associated
  constant or a `fn sql_type() -> str` on `sql.ToVal`, or a `sql.ColumnType` trait the deriver
  consults), so every field of that type gets it without an attribute.
- Vein: wave 3 (WP-37, Task 5) makes `Time.from_val` read integer values only again and adds
  `vein.record.check_times<T>()`, which fails `SchemaMismatch` for every `Time` column that is not
  integer-class; `<app> db check` calls it per model (Task 14). Generated models keep writing the
  `sql_type: "BIGINT"` attribute.
- Ruling: W3-21 (ledger, wave 3); the owner TODO of W2-34 (STATE 7).

## `std.sys.Command` finds `program` on the caller's `PATH`, not on `env`'s (wave 3)

Ready to file.

- Blood 0.0.23.
- Reproduction (2026-12-26, wave 3 Task 1 Step 5, `tools/vein-upstream/spikes/wave3_probes`,
  `media`): `std.sys.Process.run_status(std.sys.Command { program: "ffmpeg", args: [...], cwd,
  env: .Some(["PATH=/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin"]), stdout: .File { path },
  stderr: .Capture, timeout_ns })`, with `ffmpeg` in `/opt/homebrew/bin`:
  - the probe binary started from a shell whose `PATH` holds `/opt/homebrew/bin`: `run_status`
    returned an `Output` with `status` `code(0)`, `timed_out` false, empty `stderr`, and the
    output file was byte-identical to the same command typed in the shell (likewise `ffprobe`
    and `pdftoppm`);
  - the same binary started as `/usr/bin/env PATH=/usr/bin:/bin <binary> ...`: `run_status`
    failed with a `std.sys.IoError` for each of the three tools (the probe printed "could not
    run"; the error's kind was not printed); the `.File` stdout targets (`pipe.png`,
    `probe.json`) existed afterwards with 0 bytes.
- `std.sys.Command.env` documents the child's environment; neither it nor `program` says which
  `PATH` resolves a bare name. Inference, not read from the source: the lookup is consistent with
  `posix_spawnp`-style resolution on the caller's environment.
- Wanted: say so in `Command.program`'s documentation, or resolve a bare name on `env`'s `PATH`
  when `env` is given (as `execvpe` does); and do not create a `Stream.File` target when the
  program never starts.
- Vein: `Previewer.Tools` (WP-32, Task 9) resolves `ffmpeg`, `ffprobe` and `pdftoppm` against
  W3-19's fixed folders itself and passes the absolute path, so the fixed `PATH` decides; a
  failed run's folder is removed (W3-19).
- Ruling: Task 9's note (from the Task 1a report).

## A non-entry function cannot `provide` another package's layer without `needs` of its service (WP-36, wave 3)

Ready to file.

- Blood 0.0.23.
- Reproduction (run at the wave 3 exit, 2026-12-26, with `blood check` and `blood test` in a scratch
  workspace of three packages with its own `BLOOD_DB`, deleted afterwards). The schematic form
  written earlier (a layer and its service in one package, nothing needed) **compiles**, so it is
  not the trigger. What is refused: package `a` has `pub service S { fn f() -> u64 }`; package `c`
  (depends on `a`, capability `.Clock`) has `pub layer S: a.S needs { std.sys.Clock } { fn f() -> u64 { 7 } }`;
  package `b` (depends on `a` and `c`, capability `.Clock`) has
  `priv fn helper() -> u64 { provide { c.S, std.sys.Clock.Live } { a.S.f() } }`. `blood check` and
  `blood test` both answer `[check] rejected service_wiring: cannot provide layer `c.S` in a
  non-entry function without holding its service: declare `needs { a.S }` on this function (naming
  the service, not the layer `c.S`), or wire `provide { c.S }` at `main` / `test` (b.helper)`, with the
  hint "layers go in `provide { ... }` at `main` or `test`; in a function signature's `needs { ... }`
  clause, name the service". The same shape compiled in these variants, each run on its own: a layer
  with no `needs`; a layer that `needs { a.T }` (a first-party service of `a`) with the helper
  providing `a.T.Fixed` and `c.S`; the helper declaring `needs { std.sys.Clock }` and providing only `c.S`;
  a layer declared under the service's namespace; and the helper in the layer's own package. So the
  trigger is a non-entry function whose `provide` block lists a layer together with the std layer
  that layer's `needs` asks for; the message's advice (`needs { a.S }`) was not tried with this
  shape.
- Wanted: allow a function to provide a layer it builds itself, or a message that says to add
  `needs` of the service.
- Vein: the SQL-pin helpers of `vein.cache.db`'s tests declare `needs { vein.cache.Store,
  sql.RecorderCtrl }` and the tests provide the layers; the two-scope tests provide the inner
  `Store.Db` in the test body (`plans/wp/WP-36.md`, test-harness notes).
- Ruling: none; recorded in `plans/wp/WP-36.md`.

## Spike S12: a WebSocket read and written from the server tick (wave 3)

Not a bug report. Recorded so that an upstream change to the pieces it rests on is noticed.

- Blood 0.0.23, first-party `http`. Spike: `tools/vein-upstream/spikes/websocket/` (README has
  the runs).
- Result: **PASS**, 22 of 22 recorded runs (the last 10 also require the server to answer the
  client's close frame; the last 5 count a close only when its send succeeded). An `http.Exchange` root upgrades `GET /ws`, takes the
  `DetachedConn` in `on_upgrade` (`into_fd`), and a layer both the root and the `http.Ticker`
  need keeps the descriptors in a `Shared<Mutex<Vec<…>>>`. The tick (50 ms) switches each one
  non-blocking, reads with `std.sys.Net.recv_upto` (a `WouldBlock` failure matched as
  `std.sys.IoError { kind: .WouldBlock, .. }`), decodes with `http.ws_decode_frame`, writes with
  `http.ws_encode_frame` and `std.sys.Net.send`. Three echoes arrived in order after one tick
  (49 to 51 ms); `GET /up` was answered throughout (up to 11,034 requests per run, all 200); the
  worst tick gap was 57 ms, the worst tick body 69 µs. With the descriptor left blocking (negative
  control) one tick blocked the reactor for 30 s.
- Friction: upstream has no server-side WebSocket connection (only the client `WsClient` and
  `WsConn`), so `vein.cable` writes the loop itself; `std.sys.Net.send` on a non-blocking socket
  can fail `WouldBlock` after a partial write without saying how much went out, so the cable
  writes with `send_from` and keeps an outgoing queue.
- Ruling: S12 (ledger, wave 3). W3-31 does not apply; Task 13 runs.

## Probe S13: two `sql.sqlite.Memory` layers in nested `provide` (wave 3)

Not a bug report. Kept probe: `tools/vein-upstream/probes/nested_db/` (fact S13, expected
`Passes`; `blood run vein_upstream.main -- probes`).

- Blood 0.0.23, first-party `sql`, `sql.sqlite`.
- Result: **PASS** (4 of 4 tests). Under `provide { sql.sqlite.Memory }` table `a` is created;
  an inner `provide { sql.sqlite.Memory }` creates `b` and inserts a row; inside the inner block
  `sql.Db` is the inner database (it holds `b` and its row, and not `a`); after the inner block
  the outer database has `a` and not `b`. An inner `provide` of `sql.Db` shadows the outer one
  for its block only.
- Ruling: S13 (ledger, wave 3). The outbox relay of W3-10 stays: the generated `jobs relay` arm
  reads the app's database and pushes into the queue's through a nested `provide` (Task 14).

## `http`'s graceful drain waits for connections that sent no request, and reads no signal while draining (wave 3, WP-STOP)

Ready to file.

- Blood 0.0.23, first-party `http` (`BoundServer.run_on_signals`, `LiveServerSignals.drain`,
  `bound_server_turn`).
- Reproduction (2026-12-27, `examples/blog`, `./blog serve --addr 127.0.0.1 --port 3917`, then
  `kill -INT <pid>`; the drain was `vein.web.Config.drain`, 5 s; since WP-DRAIN a generated app
  reads it from `web.drain_ms`, default 5000 and 1000 in development, so the waits below are the
  drain set in the app):

  | Open at the signal | Exit after |
  |---|---|
  | nothing | 0.01 s |
  | a keep-alive connection that already got a reply | 0.02 s |
  | an open event stream (200) | 0.02 s |
  | a TCP connection that sent no bytes (`sleep 30 \| nc 127.0.0.1 3917`) | 5.02 s |
  | a connection that sent half a request head | 5.02 s |

- (a) The drain counts a connection that has sent no complete request (accepted with no bytes,
  or half a head) as in flight, so it waits the whole `drain_ms`. A browser holds such spare
  sockets, so with a browser open every stop waits the whole drain.
- (b) The server stops reading its signal watcher once the drain begins: `bound_server_turn` has
  `if !r.is_draining() { ServerSignalOps.drain(handle)? }`, and `LiveServerSignals.drain` is the
  only caller of `Signals.try_recv`. A second `SIGINT` or `SIGTERM` during the drain is never
  read (two `kill -INT` one second apart, a no-bytes connection open: exit 0 after 5.02 s), and
  an application cannot act on it through a `std.sys.Signals` layer.
- Wanted: (a) close connections with no request in flight when the drain starts; (b) keep
  reading signals while draining, or give a hook called at a second stop signal.
- Vein: logs a `stopping` record at the first signal and `stopped` with `drain_ms` when the
  server returns (`vein.web.serve`, through a delegating `std.sys.Signals` layer around
  `run_on_signals`), and the same `stopping` record in `jobs work`, `jobs schedule` and `jobs
  relay`. Nothing else: no message promises that a second Ctrl-C stops at once.
- Ruling: WP-STOP (`plans/wp/WP-STOP.md`, "The run that decided stop-2"; ledger, "Owner
  checkpoint fixes").

## `image.decode` answers `Malformed` for a PNG file over about 16 MiB (wave 3b, the lead's browser pass)

Ready to file.

- Blood 0.0.23 and 0.0.25, first-party `image` (`image.decode`, `image.probe`). Measured the same
  on both, so it is not new in 0.0.25.
- Reproduction (2026-12-27): a scratch program calling `image.decode(bytes, image.Caps {
  max_pixels: 16_777_216 })` and `image.probe` on each file. The 21,668,027-byte file is
  `cover-20m.png` of `plans/wp/manual-checks-0.4.0.md` section 0 (`ffmpeg -f lavfi -i
  testsrc=size=2700x2000 -frames:v 1 -pix_fmt rgba -compression_level 0`). The other `testsrc`
  files are the same command with another `size`, `-pix_fmt` (`rgba` or `rgb24`) and
  `-compression_level`; a noise file is `ffmpeg -f lavfi -i
  "nullsrc=s=WxH,geq=r='random(1)*N':g='random(2)*N':b='random(3)*N'" -frames:v 1 -pix_fmt rgb24
  -compression_level 6` (N 255, 127 or 15 sets how well it compresses). Level 0 writes stored
  deflate blocks; the noise files at level 6 are ordinary compressed PNGs (dynamic Huffman
  blocks, IDAT chunks of 4,096 bytes), and they fail at the same size, so the limit is not about
  stored blocks.
- Seen: `image.probe` answers the right size and format for every file; `image.decode` answers
  `Error.Malformed` when the PNG file is larger than about 16 MiB, whatever its pixels:

  | File | Bytes | Pixels | `image.decode` |
  |---|---|---|---|
  | PNG, RGBA, level 0 | 9,029,218 | 1500×1500 | ok |
  | PNG, RGBA, level 0 | 16,699,429 | 2040×2040 | ok |
  | PNG, RGBA, level 0 | 16,853,813 | 2100×2000 | `Malformed` |
  | PNG, RGBA, level 0 | 21,668,027 | 2700×2000 | `Malformed` |
  | PNG, RGB, level 0 | 16,251,636 | 2700×2000 | ok |
  | PNG, RGBA, level 6 | 32,342 | 2700×2000 | ok |
  | PNG, RGBA, level 1 | 111,742 | 2700×2000 | ok |
  | PNG, noise | 8,392,442 | 2400×2400 | ok |
  | PNG, noise (N 15), level 6 | 14,653,944 | 4000×4000 | ok |
  | PNG, noise (N 127), level 6 | 16,351,727 | 3400×3400 | ok |
  | PNG, noise (N 127), level 6 | 17,138,993 | 3480×3480 | `Malformed` |
  | PNG, noise (N 127), level 6 | 18,335,138 | 3600×3600 | `Malformed` |
  | PNG, noise (N 127), level 6 | 22,635,217 | 4000×4000 | `Malformed` |
  | JPEG, noise | 20,194,632 | 3000×3000 | ok |
  | JPEG, noise | 35,894,963 | 4000×4000 | ok |

  The limit is on a PNG's size as a file, between 16,699,429 and 16,853,813 bytes (about 2^24),
  not on its pixel count or its decoded size: the same 2700×2000 RGBA pixels decode at 32,342
  bytes and not at 21,668,027, and the same 4000×4000 pixels decode at 14,653,944 bytes and not
  at 22,635,217. In the compressed files the image data (the IDAT chunks together) is 16,303,889
  bytes in the largest that decodes and 17,088,851 in the smallest that does not, so a limit of
  2^24 bytes on the compressed stream fits every row. JPEG is not affected at 36 MB. The cause
  inside `image` was not looked for.
- Wanted: decode a well-formed PNG of any file size within `Caps`; or, if a limit on the
  compressed size is meant, a failure that says so (a size or limit error, not `Malformed`), and
  the limit written in `image.decode`'s documentation.
- Vein: nothing changed. `vein.storage.variant` reads a source of up to 50 MiB
  (`MAX_VARIANT_SOURCE`, `pkg/vein/storage/media/variant.blood`) and maps every `image` failure
  but `PixelLimit` to `Integrity`, so a PNG between about 16 MiB and 50 MiB is stored and served
  as a file while every variant of it fails `Integrity`, the answer a damaged file gets. In the
  example app the post page of a 21,668,027-byte cover says "The cover cannot be shown." and the
  log has `WARN blog.posts: cover not shown blob=1 kind=integrity`.
- Ruling: B5 (recorded and routed, not fixed in wave 3b). WP-43 answers something a user can act
  on (a `TooLarge` check on a PNG source's size before decoding, or what upstream gives). The
  sites that say so: the files page, the known limits of `plans/wp/release-notes-0.5.0.md`,
  `plans/wp/browser-checks-0.5.0.md` (finding 1).
- Wave 4 (Task 7's minor 34, audit B triage 34): the 16 MiB check Vein then put before decoding
  (W4-38, W4-41) is conservative, not the limit itself: Blood's own 17.8 MB PNG decodes on 0.0.25.
  The files that failed were `ffmpeg`'s, with many `IDAT` chunks, so the limit seems to follow
  how the image data is chunked, not the file's size alone. The cause was not looked for
  upstream; a PNG Vein refuses as `TooLarge` past 16 MiB might have decoded.

## A second `blood` workspace command in a later image layer fails with errno 18 (wave 3b, the Linux runs)

Ready to file.

- Blood 0.0.25, Linux arm64, Docker 29.10.2 (overlayfs; OrbStack, Debian 13 image). Not measured
  on 0.0.23: the 2026-12-26 runs never ran a second `blood` command in the image.
- Reproduction (2026-12-27; `plans/wp/WP-39.md`, "Finding: a second `blood` command in a later
  image layer fails"): the Dockerfile `vein new` writes, with `RUN blood check` (or `RUN blood
  test`) added after its `RUN blood build shop.main --release -o /app/bin/shop` line; or `docker
  build --target build`, then `docker run --rm <that image> blood check`. A probe Dockerfile
  narrowed it: a second `RUN blood check` straight after a first passes when no step in between
  adds or removes an entry directly in `/app`; after `RUN mkdir /app/bin` it fails in that step
  and the next. A `COPY` into `/app` between `blood pkg fetch` and the first workspace command is
  harmless (no cache exists yet).
- Seen: every workspace command (`check`, `test`, `build`) ends `error: cannot inspect
  "/root/.cache/blood/v1/ws/<id>" (errno 18)`, exit 2.
- Cause as measured (`strace`, and `stat /app` and the cache's `origin` file printed per step):
  the first workspace command writes `~/.cache/blood/v1/ws/<id>/origin` with `/app`'s device,
  inode and birth time (`blood pkg fetch` does not create it). `blood build -o /app/bin/shop`
  makes `/app/bin`, which on overlayfs copies `/app` up into the step's layer: a new birth time at
  once, a new inode in the next step. Blood then takes the cache for another workspace's and
  renames it to `~/.cache/blood/v1/tmp/stale-…`; `renameat` of a directory from a lower layer
  returns `EXDEV` (18), and Blood stops.
- Wanted: when the rename of a stale cache entry fails with `EXDEV`, remove it or build a fresh
  entry beside it instead of stopping; or an identity for the workspace that survives an
  overlayfs copy-up (the path, or a marker file inside the workspace); and an error that says
  what to do.
- Vein: nothing changed. The generated Dockerfile runs exactly one workspace command (`blood
  build`) and builds as written. Workarounds that worked: one `RUN` joining the commands with
  `&&`, or `rm -rf /root/.cache/blood/v1/ws` before the later command (how the app's 112 tests
  were run on Linux).
- Ruling: 39-linux-second-command (`plans/wp/WP-39.md`): recorded, the generators unchanged. The
  deployment page and the known limits of `plans/wp/release-notes-0.5.0.md` tell users.

## Re-tried on Blood 0.0.25 (wave 3b, 2026-12-27)

The two entries directly above were added after this re-try, from the wave's own real runs, and
are not in the table below; each says what was measured on which version.

Every entry above them was re-tried on 0.0.25 (ruling B5; ledger "Wave 3b", B15), each with its
recorded reproduction, in scratch workspaces outside the repository with their own `BLOOD_DB`
(a copy of the Vein workspace pinned to 0.0.25 with small packages added to it, and standalone
packages), deleted afterwards. Where an answer differed from the entry, the same reproduction was
run on 0.0.23 too, so that a change is not credited to the wrong release. Result: **0.0.25 fixes
none of them.** Two entries, written on 0.0.22, were already out of date on 0.0.23. Nothing in
Vein changes; each entry stays ready to file with "0.0.25" added to its version.

| Entry | On 0.0.25 | Evidence |
|---|---|---|
| The tape (VM) engine refuses host effects | Open, narrower (the same on 0.0.23) | One package, nine `test "fuzz: ..." (seed: u64, mut t: std.Tape)` tests, `blood test` and `blood test --fuzz 5s -k fuzz`. Run on the VM (`pass cases=8`; under `--fuzz`, 17,180 to 248,493 cases each): `std.enc.push_hex`; `provide { std.sys.MemFs } { std.sys.Fs.make_dir_all("/l")? }`; `http.Form.parse("a=b")`; `std.url.encode_component`; `http.serve_file` under `MemFs`; `std.sys.Clock.Test` provided; a private layer whose `let` step holds `std.sync.Shared.new_mutex(n)`; `std.crypto.sha256`. Refused: `html"<p>${s}</p>"` ("host effects require native execution"). The identical package on 0.0.23 gave the identical nine answers, so these rows changed between 0.0.22 and 0.0.23. Gate 5 (`BLOOD_RT_SCRUB=1 BLOOD_RT_NOCACHE=1 blood test --release`) still refuses every tape test: "allocator checks require native execution". |
| A closure parameter cannot carry `needs` | Open | `priv fn with<R>(act: () -> R needs { Session } from { act }) -> R`: `[load] rejected syntax_error: expected comma, newline or )` at the `needs`. With `act: () -> R from { act }` and `with` providing `Session.Fixed` around `act()`, the call `with { => Session.id() }` in a test: `[check] rejected service_wiring: this call needs zz02b.Session, which the enclosing definition does not hold`. |
| A `priv` function on a type is visible only in its own file | Open | Reproduction 2 (plain functions): `priv fn R.make()` in `a.blood`, `R.make()` in `b.blood`: `[check] rejected trait_impl: no trait impl providing make for zz03.R`. Reproduction 1 (a layer's `let r: R = R.make()` in `b.blood`): the same message, naming the layer. So `COMMON.md`'s rule about layers and cross-file methods holds for `priv` methods on 0.0.25. |
| An attribute that names a function is refused on a field of generic type | Open | A struct deriving `vein.model.Validate` with `@vein.model.Validate(validate: zz04.no_shout_opt)` on `note: Option<str>`: `[expand] rejected derive_attr: generic attribute named type (Validate_for_Reviewer)`. |
| An app cannot learn its peer address | Open | `blood show http.Request` is byte-identical on 0.0.23 and 0.0.25 (20 lines), with no address; `http.RequestMeta` changed only `trace` (`Option<TraceContext>` to `Option<std.log.SpanContext>`). `blood map --sig 'http.*'` has no `peer` or `remote_addr` item. |
| `sql.sqlite` refuses `pragma_index_list` | Open | Under `sql.sqlite.Memory`, after `CREATE TABLE articles(...)` and `CREATE UNIQUE INDEX articles_slug ON articles(slug)`: `sql"SELECT name FROM pragma_index_list('articles')".query_as<Named>()` fails with `sql.Error` (tag 1); the `sqlite_master` query beside it passes. `blood show sql.Error` is identical on both toolchains: `UniqueViolation` names no index. |
| A failing callback cannot be passed to `sql.load_many_*` | Not reproduced (the same on 0.0.23) | `sql.load_many_chunked_with_key<Comment, i64>("comments", "article_id", ids, 100, key, \|k\| key_of(k)?) catch { _ => return 0 }`, with `priv fn key_of(c: Comment) -> i64 fails { sql.Error }`, in a concrete function: `ok: check` on 0.0.25 and on 0.0.23. The 0.0.22 refusal (`block_expand`) is gone for a callback that captures nothing. `vein.record.preload` keeps its key that cannot fail (its callback also must not capture, U10b); re-examining it is WP-43's. |
| `http.ServerConfig.addr` is an IPv4 `u32`; no IPv6 bind | Open | `blood show http.ServerConfig` is identical on both toolchains: `pub addr: u32 = LOOPBACK`, "IPv4 host byte order". |
| A `priv` layer can be provided only in the file that declares it | Open | `priv layer Wire.Tcp(k: u64): Wire` in `wire.blood`, `provide { Wire.Tcp(3) } { Wire.n() }` in `layer.blood`: `[load] rejected privacy_violation: zz09.Wire.Tcp is a file-private companion: provide it in the file that declares it or mark it pub`. |
| A generic function cannot catch its callback's open `fails E` | Open | `pub fn work<E>(run: () -> u64 from { run } fails E) -> u64 { run() catch { _ => 0 } }`: `[check] rejected unhandled_failure: an open callback failure row (fails E) cannot be caught here`. |
| A slice cannot be a `shareable` layer's state | Open; the message now says what to write | `pub layer Manifest.Embedded(table: [u64]): Manifest` on a `shareable service`: `[check] rejected layer_service_mismatch: ... its state param 0 is not Shareable and Portable: use an owned Vec<T> instead of a borrowed slice, or drop shareable from the service`. The entry's second wish (a message that says what to write) is met; the first (accept a read-only slice) is not. |
| Code cannot read the build mode | Open | `blood map --sig std.sys` filtered for `debug`, `release`, `build_mode`, `profile`: only the three `release` functions of locks and wakers. |
| `std.sys.Fs.write` takes no mode and creates `0600` | Open | `blood show --sig std.sys.Fs.write`: `fn std.sys.Fs.write(path: str, bytes: std.Vec<u8>) fails { IoError }`. A built program wrote a new file with it under umask 022: `-rw------- 600`. |
| A text literal refuses `\xNN` at 0x80 and above | Open | `pub fn s() -> str { "caf\xC3\xA9" }`: `[load] rejected syntax_error: hex escape must be ASCII`. |
| A deriver cannot see another deriver's field attribute | Open | `blood show std.meta.Field` is identical on both toolchains: `attrs` are "the arguments of its attribute for the trait being derived". |
| `std.Log` has only `Null` | Open | `blood map std.Log`: `std.Log (10 defs, std/log.blood): Null, debug, error, info, log, ...`; no other layer. (Superseded for Vein by the `log` package, P89.) |
| Facts: an app outside any workspace fetching Vein (F-P85) | Hold | A generated app with Vein as a Git source and the grants `vein new` and its generators write (at `vein new`: `http→schedule`, `http→tls`, `http→tls.io`, `sql.sqlite→bsqlite`, `vein.testing→vein.mail`, `vein.zone→time`), unchanged when the pin moved: `blood pkg update`, `blood check`, lint 0 and 118 of 118 tests on 0.0.25 (ledger B10). `blood guide packages` on 0.0.25 now states the rule: one `Grant` per target, `via` rooted in `deps` outside tests. |
| A dependency's `main` cannot be built from a host package (F-P93) | Open | A host package with a Git dependency (`file://`, `BLOOD_PKG_ALLOW_LOCAL=1`) on a package `tool` whose `main` does `provide { std.sys.Host }`: `blood check` in the host and `blood build tool.main` both answer `[check] rejected service_wiring: a fetched package uses the service its caller installed: only the project itself may wire std.sys.Host (tool.main)`. |
| `sql` encodes no decimal or date type | Open | `blood map --sig sql` lists `ToVal` for `sql.Val`, `Vec<u8>`, `bool`, the float and integer types and `str`, and the same set for `FromVal`; none for `decimal.Decimal` or a date. `blood show sql.ToVal` is identical on both toolchains. |
| `http.ApiContract` drops a mounted service's name | Open | `blood show http.EndpointContract` is identical on both toolchains: `operation: str` and no owner or mount field. |
| `http.openapi` takes no title or version | Open | `blood show http.openapi` is identical on both toolchains (38 lines): `pub fn openapi(routes: Vec<Endpoint>) -> str`, with `info.push("title", ... "API")` and `info.push("version", ... "1.0.0")` in its body. |
| A program started by `blood run` cannot run `blood` under another toolchain | Open | A package pinned `toolchain: "0.0.23"` whose `main` runs `blood --version`, with the 0.0.25 binary first on `PATH`: `BLOOD_TOOLCHAIN=0.0.23 blood run zzrun.main -- blood` printed `ran: blood 0.0.25 (store vintage #e480e909)`, while `BLOOD_TOOLCHAIN=0.0.23 blood --version` typed in the same folder printed `blood 0.0.23`. Ruling U8 holds: when the default is ahead of the pin, put the pinned toolchain first on `PATH`. |
| `BLOOD_DB` inside the workspace is refused, `--db` with the same path is accepted | Open | In a one-package workspace: `BLOOD_DB=<ws>/.store blood check`: `error: cache directory "<ws>/.store" is inside checkout "<ws>"; choose a directory outside the checkout`; `blood check --db <ws>/.store`: `ok: check`. |
| `html"..."` writes an https hole into code-loading and document-base attributes | Open | `pkg/vein/html/upstream_tests.blood` (the gate's record of bare upstream, H16), run in the workspace copy on 0.0.25 with `html` at `refs/tags/v0.0.25`: 4 of 4 pass, among them "bare upstream html writes an https script source, which the gate refuses". |
| `html"..."` writes `javascript:` into URL attributes outside its URL list | Open | The same file: "bare upstream html writes a script url into longdesc, which the gate refuses" passes. |
| Note: where `html` and `vein.html` differ in policy | Unchanged where recorded | The same file: `html.is_safe_url("tel:+15551234")` is still true, and a `tel:` link is still written. `blood map 'html.*' --sig \| grep 'html\.'` gives the same 86 lines on 0.0.23 and 0.0.25 (`http.*`: the same 4; `md.*`: 0), so the minting table of contracts 5 is unchanged. |
| Tape entry, new row (the `html` interpolator) | Open | The `html"<p>${s}</p>"` test of the first row: "host effects require native execution", on 0.0.23 and 0.0.25. |
| A custom column type cannot declare its SQL type | Open | A struct with `at: vein.record.Time` and no field attribute, `@derive(sql.Table)`: `create_table_sql(.Sqlite)` is `CREATE TABLE IF NOT EXISTS "stamps" ("id" INTEGER PRIMARY KEY NOT NULL, "at" TEXT NOT NULL)`. |
| `std.sys.Command` finds `program` on the caller's `PATH`, not on `env`'s | Open | A built program ran `std.sys.Command { program: "zzprobe", env: .Some(["PATH=<dir>:/usr/bin:/bin"]), ... }`, with `zzprobe` an executable script in `<dir>`: started with `<dir>` absent from its own `PATH`, "could not run"; started with `<dir>` on its own `PATH` and `env`'s `PATH` naming a folder that does not exist, it ran. `blood show std.sys.Command` is identical on both toolchains ("which `SystemProcess` looks up on `PATH` when it's a bare name"). |
| A non-entry function cannot `provide` another package's layer without `needs` of its service | Open | The three packages of the entry (`a`: `pub service S`; `c`: `pub layer S: a.S needs { std.sys.Clock }`; `b`: `priv fn helper() -> u64 { provide { c.S, std.sys.Clock.Live } { a.S.f() } }`): `[check] rejected service_wiring: cannot provide layer zz30c.S in a non-entry function without holding its service`. |
| Spike S12: a WebSocket read and written from the server tick | Not re-run (a spike keeps the toolchain it was measured on); its friction is open | `blood map --sig 'http.*'` on 0.0.25 has the client `WsClient` and `WsConn` and no server-side WebSocket connection. The cable's own loop is exercised by the generated app's tests (118 of 118 on 0.0.25, a channel among them) and by gate 8 in Task 2. |
| Probe S13: two `sql.sqlite.Memory` layers in nested `provide` | Holds | `blood run vein_upstream.main -- probes --toolchain 0.0.25`: `S13 nested_db: Outcome.Passes`. |
| `http`'s graceful drain waits for connections that sent no request, and reads no signal while draining | Open | A generated app built on 0.0.25 (`web.drain_ms = 1000` in development), `./zapp serve --addr 127.0.0.1 --port 3917`, `/up` answered 200, then `kill -INT`: nothing open, exit 0 after 0.23 s; a connection that sent no bytes (`sleep 30 \| nc`), 1.14 s; half a request head, 1.12 s; no bytes and a second `kill -INT` 0.3 s after the first, 1.11 s. The log: `stopping: finishing open requests for up to 1 s signal=SIGINT`, then `stopped drain_ms=1002`. `http`'s source at `v0.0.25` still has `if !r.is_draining() {` around the signal read (`server/server.blood:574`). |

Also carried by entries' workarounds and re-checked: `BodyPlan.Spool` (the release notes' "upload
bodies are held in memory"): `blood show http.BodyPlan` is identical on both toolchains and still
says `Spool`, `Pipe` and `Worker` honour caps "until their dedicated runtime lanes land".

### New on 0.0.25

Recorded for the owner; none needs Vein code.

- **A pin below 0.0.24 is refused.** In a folder pinned `toolchain: "0.0.23"`, the 0.0.25 `blood`
  answers, for `check`, `lint`, `test`, `build`, `run` and `pkg lock`: `blood: ./package.blood pins
  Blood 0.0.23, which is older than the minimum allowed checkout pin 0.0.24; raise the pin, or set
  BLOOD_TOOLCHAIN=0.0.23 (or BLOOD_TOOLCHAIN=local) if you trust this checkout` (exit 2) for a
  standalone package, and the same sentence starting `blood: ./workspace.blood pins` in a
  workspace. Not friction: the same rule as 0.0.23's minimum of 0.0.23. It stops the published
  v0.4.x install recipe at its first command on a fresh Blood, and every `blood` command in an app
  made by `vein` v0.4.0; `BLOOD_TOOLCHAIN=0.0.23` exported gets both working again, through `vein`
  too (ledger B11).
- **`blood rewrite` notes by method name (ready to file).** `blood rewrite --to 0.0.24 --from
  0.0.23` on the Vein workspace printed 114 notes, all of the form "receiver dot call
  `.close(...)` may target `http.Pool.close`: removed" (also `.clear(`, `.send(`, and `.format(`
  for `http.TraceContext.format`), on receivers that are files, sockets, vectors and builders. No
  file in the workspace names `http.Pool` or `http.TraceContext`. Wanted: a note only where the
  receiver's type resolves to the removed item (the tool type-checks `.Replace` rules already), or
  one summary line for unresolved guesses. Vein: the notes are read and set aside (ledger B9).
- **`blood lint` finding lines start with the place.** 0.0.23: `zzf.idle: advice
  lint[unused_needs] (zzf.idle): ...`; 0.0.25: `zzf/a.blood:3:1: advice lint[unused_needs]
  (zzf.idle): ...`. Not friction: `vein check` can now point a lint finding in a compiled view at
  its template (ledger B12).

## `sql.pg` reads PostgreSQL 18's `ON DELETE RESTRICT` refusal as `Constraint`, not `ForeignKeyViolation` (wave 4, WP-3A)

Ready to file.

- Blood 0.0.25, first-party `sql.pg` (`convert.blood`, `map_sqlstate`); PostgreSQL 19.0 and 15.20
  (`postgres:19`, `postgres:15` from Docker Hub), run by `tools/vein-pg` on 2026-12-28.
- Reproduction: `CREATE TABLE posts (id BIGINT PRIMARY KEY)`, `CREATE TABLE tags (post_id BIGINT
  NOT NULL REFERENCES posts (id) ON DELETE RESTRICT)`, a post and a tag naming it, then `DELETE
  FROM posts WHERE id = $1` through `sql.pg.Pooled`. PostgreSQL 15 answers SQLSTATE 23503
  (`foreign_key_violation`), which `sql.pg` maps to `sql.Error.ForeignKeyViolation`. PostgreSQL 19
  answers SQLSTATE 23001 (`restrict_violation`: "update or delete on table "posts" violates
  RESTRICT setting of foreign key constraint "tags_post_id_fkey" on table "tags""; PostgreSQL 18
  moved `RESTRICT` to this code), which `sql.pg` maps by its `23*` rule to
  `sql.Error.Constraint`. A `NO ACTION` key still answers 23503 on both.
- Wanted: `23001` read as `ForeignKeyViolation` (it is a foreign key refusing the change), so a
  caller sees the same `sql.Error` on every supported server; the README's SQLSTATE table names it.
- Vein: `vein.record.destroy` and `Relation.delete_all` read `Constraint` from a `DELETE` as
  `ForeignKeyViolation` (a delete meets no check or unique constraint), so contracts 11's promise
  holds on both servers (`pkg/vein/record/writes.blood`, `deleted`; tests "a destroy refused as a
  constraint is a refusal for a reference", "a delete_all refused as a constraint is a refusal for
  a reference"; `tools/vein-pg` check `record.relations`). Vein's migrations write `ON DELETE
  RESTRICT` by default (`ReferenceOptions`), so every app on PostgreSQL 18 or later meets it.
- Ruling: 3A-restrict (`plans/wp/WP-3A.md`). WP-43b meets it too: `vein.storage.sweep_unattached`
  reads `Constraint` from its `DELETE` of a blob as a reference holding the blob (`kept`, not
  `failed`), held by `tools/vein-pg` check `storage.held_by_foreign_key` on both servers.

## `sql.sqlite` refuses some correlated subqueries with `Usage` (wave 4, WP-43b)

Ready to file.

- Blood 0.0.25, first-party `sql.sqlite` (`sql.sqlite.Memory`); probed 2026-12-28 in a
  throwaway test of `pkg/vein/storage`.
- Reproduction: the tables of `vein.storage.schema_sql(.Sqlite)` with a few rows in
  `vein_blobs`, `vein_attachments` and `vein_variant_records`, then, through `query_as`:
  1. `SELECT b.id FROM vein_blobs b WHERE b.created_at < ? AND NOT EXISTS (SELECT 1 FROM
     vein_variant_records r JOIN vein_attachments va ON va.blob_id = r.variant_id WHERE r.blob_id
     = b.id)`: fails `sql.Error.Usage` (a correlated subquery that joins), as an inline `sql"..."`
     and as a `sql.Query` a function returns alike.
  2. `SELECT b.id FROM vein_blobs b WHERE NOT EXISTS (SELECT 1 FROM vein_variant_records p WHERE
     p.variant_id = b.id AND p.blob_id <> b.id)`: fails `Usage` (a correlated subquery comparing an
     outer column with `<>`), while `… AND p.blob_id <> p.variant_id` runs.
  3. `SELECT b.id FROM vein_blobs b WHERE NOT EXISTS (SELECT 1 FROM vein_attachments va WHERE
     va.blob_id IN (SELECT r.variant_id FROM vein_variant_records r WHERE r.blob_id = b.id))`:
     fails `Usage` (a correlation two levels down); `… NOT EXISTS (SELECT 1 FROM
     vein_variant_records r WHERE r.blob_id = b.id AND r.variant_id IN (SELECT va.blob_id FROM
     vein_attachments va))` runs and answers the same rows.
  The failure shows only once rows reach the subquery: with an empty outer result the statements
  answer nothing, without error. PostgreSQL 15 and 19 run all three.
- Wanted: these standard forms run (or fail at `prepare` with `Syntax` naming the construct), so a
  statement that runs on PostgreSQL does not fail on SQLite with data present only.
- Vein: `vein.storage`'s clean-up statements are written in the forms that run
  (`pkg/vein/storage/schema.blood`, `select_unattached_sql`, `delete_free_blob_sql`).
- Ruling: 43b-sqlite-forms (`plans/wp/WP-43b.md`).

## `blood build` refuses a `vein.job.work` call in a nested `provide` with `UseUninit` (wave 4, WP-43a-wire)

Ready to file (a reduced reproduction outside Vein still to be made).

- Blood 0.0.25, `blood build` (release); `blood check` and `blood test` accept the same code.
- The message: `[lower] unsupported ownership: BIR ownership rule UseUninit`, at the
  `vein.job.work` call inside `work_jobs`'s nested `provide` (the branch for a queue with its own
  database) of a generated app's `main.blood`.
- The shape that triggers it: a generated app with a mailer, authentication and a mailbox, plus
  one more app-lifetime service (`StorageSweeps`, or a dummy service added by hand to the trunk's
  own generator output) held across that nested `provide`. One service fewer builds.
- Wanted: `blood build` accepts what `blood check` accepts, or `check` refuses it too with the
  same message.
- Vein: worked round by moving that branch into a function of its own, `work_beside(settings)`,
  which builds (ruling 43aw-work-beside, `plans/wp/WP-43a-wire.md`). No repository gate builds a
  generated app in release (`vein ci` runs `check` and `test`), so Task 6b's gate 8 builds the app
  after every generator to catch a return.

## `pg` 0.0.25 has no read deadline on a query (wave 4, WP-43c-2)

Filed upstream by the owner (2026-12-28): https://github.com/anomalyco/blood/issues/10933.

- Blood 0.0.25, `pg` (the fetched source, `package.lock` hash `854971af…`). A query's reply is
  read by `conn_read_exact` → `transport_read_some`, which blocks in `recv` with no timeout
  (`pg.TcpTransport.read_some` is a blocking `recv_upto`); only connect and startup run under
  `connect_timeout_ms` (`compute_deadline_ns(config.connect_timeout_ms)` in `conn.blood`, the
  `*_deadline` readers in `conn/io.blood`).
- A caller cannot add one: `pg.connect_with_stream` takes the concrete `TcpTransport` (not a
  trait), `std.sys.Net` has no socket options (no `SO_RCVTIMEO`, no keep-alive), and
  `sql.pg.Pool` has no connector hook. `PoolConfig.test_on_checkout` sends `SELECT 1`, which
  blocks the same way; `pg.Conn.check_idle` drains only what already arrived; a server-side
  `statement_timeout` cannot fire on a paused server.
- Effect: a hung server (one that keeps the socket open and says nothing: a paused process, a
  network partition) blocks the caller for ever. Measured: Vein's generated server on PostgreSQL
  15.20 under `docker pause` answered nothing, `/up` included, for the whole pause (13 and 7
  minutes in Task 6b; three cases traced with `sample` stacks in fix part 2's Step A: the cable's
  pump on the request pool, a new stream's `head`, and any request that reads the database),
  and recovered at once on `docker unpause`. A server that refuses connections is not affected.
- Asked: a read timeout in `pg.Config` (or a per-query deadline in `sql.pg`) that fails the
  query with a timeout error and discards the connection.
- Vein: no workaround in 0.6.0; a known limit (ruling L-db-hang-limit; contracts 20, the site's
  deployment and live-updates pages, the release notes). Step A's measurements:
  `plans/wp/WP-43c-2.md`, "Item 13, Step A".

## Re-tried on Blood 0.0.30 (the port for Vein 0.8.0, 2027-01-01)

Every open entry above was tried again on Blood 0.0.30 (`blood 0.0.30 (#76630ce8, store vintage
#0a10e4f8)`) by the port's Task 9, each with a short probe: standalone packages and small
workspaces in a scratch folder outside the repository, each with its own `BLOOD_DB`, and, for the
entries that need Vein's own derives or tables, a test file added to `pkg/vein/model`,
`pkg/vein/record` or `pkg/vein/storage` for one run and removed (`git status` clean after each).
`blood show`/`blood map` answers were taken in this worktree (0.0.30) and in the `release`
checkout (0.0.25) and compared. Result: **0.0.30 lifts none of them**; one entry (the tape) is
narrower; three messages now say what to write. Nothing in Vein changes; each entry stays ready
to file with "0.0.30" added to its version.

| Entry | On 0.0.30 | Evidence |
|---|---|---|
| The tape (VM) engine refuses host effects | Open, narrower | Eight `test "fuzz: …" (seed: u64, mut t: std.Tape)` tests in one package (`std.enc.push_hex`; `MemFs` + `make_dir_all`; `http.Form.parse`; `std.url.encode_component`; `std.sys.Clock.Test` provided; a layer holding `Shared.new_mutex`; `std.crypto.sha256`; `html"<p>${s}</p>"`). `blood test`: all 8 pass; the seven run on the VM, and the `html` one now runs on the **native** engine (0.0.25 refused it). `blood test --fuzz 5s -k fuzz`: seven pass (42,038 to 238,614 cases), the `html` one is still refused ("host effects require native execution"). **Gate 5 changed**: `BLOOD_RT_SCRUB=1 BLOOD_RT_NOCACHE=1 blood test --release` ran all 8 (`release`, `picked=8 executed=8 passed=8 refused=0`), where 0.0.25 refused every tape test ("allocator checks require native execution"). The ledger's "gate 5 refuses tape tests" no longer holds on 0.0.30 (routed to the final gates). |
| A closure parameter cannot carry `needs` | Open | `priv fn with<R>(act: () -> R needs { Session } from { act }) -> R`: `[load] rejected syntax_error: expected comma, newline or )`. Without it, `with { => Session.id() }` in a test: `service_wiring: this call needs zz02b.Session, which the enclosing definition does not hold`. |
| A `priv` function on a type is visible only in its own file | Open | `priv fn R.make()` in `a.blood`, `R.make()` in `b.blood`: `[check] rejected trait_impl: no trait impl providing make for zz03.R`. |
| An attribute that names a function is refused on a field of generic type | Open | In `pkg/vein/model` (removed after): `@vein.model.Validate(validate: …)` on `note: Option<str>`, for a function of `Option<str>` and of `str`: `[expand] rejected derive_attr: generic attribute named type (Validate_for_ZzReviewer)` both times. |
| An app cannot learn its peer address | Open | `blood show http.Request`, `http.RequestMeta`: identical to 0.0.25's. `blood map --sig 'http.*'` has no `peer` or `remote_addr` item for a request (its `peer` hits are TLS and H1 internals). |
| `sql.sqlite` refuses `pragma_index_list` | Open | Under `sql.sqlite.Memory` (with `std.sys.Random.Fixed`, now needed): the `sqlite_master` query passes, `SELECT name FROM pragma_index_list('articles')` fails `sql.Error.Usage`. `blood show sql.Error` identical to 0.0.25's. |
| A failing callback cannot be passed to `sql.load_many_*` | Not reproduced (as on 0.0.25) | `sql.load_many_chunked_with_key<Comment, i64>(…, \|k\| key_of(k)?) catch { _ => return 0 }` with `key_of` failing `sql.Error`: `ok: check`. |
| `http.ServerConfig.addr` is an IPv4 `u32` | Open | `blood show http.ServerConfig` identical: `pub addr: u32 = LOOPBACK`. (`std.sys.Net` gained `set_v6_only`, but `http` binds by the `u32`.) |
| A `priv` layer can be provided only in the file that declares it | Open | `[load] rejected privacy_violation: zz09.Wire.Tcp is a file-private companion: provide it in the file that declares it or mark it pub`. |
| A generic function cannot catch its callback's open `fails E` | Open; the message says more | `[check] rejected unhandled_failure: an open callback failure row (fails E) cannot be caught here: forward it with ?, or drop fails E from the callback … and have the callback return Result<T, E> …`. |
| A slice cannot be a `shareable` layer's state | Open, as on 0.0.25 | `layer_service_mismatch: … its parameter table of type [u64] is not both Shareable and Portable: use an owned Vec<T> instead of a borrowed slice, or drop shareable from the service`. |
| Code cannot read the build mode | Open | `blood map --sig std.sys` has no debug/release/build-mode item (only the `release` functions of locks, wakers and `WatchedSpawn`). |
| `std.sys.Fs.write` takes no mode and creates `0600` | Open | `fn std.sys.Fs.write(path: str, bytes: std.Vec<u8>) fails { IoError }`; a built program wrote a new file under umask 022: `-rw------- 600`. |
| A text literal refuses `\xNN` at 0x80 and above | Open | `"caf\xC3\xA9"`: `[load] rejected syntax_error: hex escape must be ASCII`. |
| A deriver cannot see another deriver's field attribute | Open | `blood show std.meta.Field`: the same `attrs` sentence; 0.0.30 adds only `may_borrow: bool`. |
| `std.Log` has only `Null` | Open for a writing layer | `blood map std.Log`: `Null` and a new `std.Log.Sim` (`std/sim/log.blood`: "a terminal, in-memory `std.Log` layer for tests"), which writes nothing out. (Superseded for Vein by `log`, P89.) |
| Facts: an app outside any workspace fetching Vein (F-P85) | Hold, with 0.0.27's rule | Apps made by `vein` 0.7.0 and moved to 0.8.0 fetch Vein from a Git source (`file://`, `BLOOD_PKG_ALLOW_LOCAL=1`), lock, check, lint 0 and pass their tests on 0.0.30 (`plans/wp/upgrade-0.7.0-to-0.8.0.md`). Each grant now names its source, and a grant to a direct dependency is refused ("a direct dependency's authority stays on its Dep edge, not a grant"). |
| A dependency's `main` cannot be built from a host package (F-P93) | Open | A host package with a Git dependency (`file://`) on a package `tool` whose `main` provides `std.sys.Host`: `blood check` and `blood build tool.main` in the host both answer `service_wiring: a fetched package uses the service its caller installed: only the project itself may wire std.sys.Host (tool.main)`. |
| `sql` encodes no decimal or date type | Open | `blood map --sig sql`: `ToVal`/`FromVal` for `sql.Val`, `Vec<u8>`, `bool`, the numbers and `str` (and `Option<T>`); none for `decimal.Decimal` or a date. |
| `http.ApiContract` drops a mounted service's name | Open | `blood show http.EndpointContract` identical to 0.0.25's. |
| `http.openapi` takes no title or version | Open | `blood show http.openapi` identical to 0.0.25's. |
| A program started by `blood run` cannot run `blood` under another toolchain | Open | A package pinned 0.0.25 whose `main` runs `blood --version`, with 0.0.30 first on `PATH`: `BLOOD_TOOLCHAIN=0.0.25 blood run zzrun.main` printed `ran: blood 0.0.30 (#76630ce8, …)`, while `BLOOD_TOOLCHAIN=0.0.25 blood --version` printed `blood 0.0.25`. |
| `BLOOD_DB` inside the workspace is refused, `--db` with the same path is accepted | Open | `BLOOD_DB=<ws>/.store blood check`: `error: cache directory … is inside checkout …; choose a directory outside the checkout`, exit 2; `--db <ws>/.store`: accepted. New beside it (0.0.26, measured on 0.0.30): an explicit `BLOOD_DB` bound to another workspace exits 2 ("belongs to workspace …; use a fresh --db or run `blood load .` … to rebind it"), where 0.0.25 warned and used the other workspace's root. |
| `html"..."` writes an https hole / `javascript:` outside its URL list; the policy note | Open; unchanged where recorded | `pkg/vein/html/upstream_tests.blood` 4 of 4 on 0.0.30 (Task 8). The minting table: compared item by item (0.0.30's `blood map` qualifies every item), `html` gains only a read-only parser (`html.parse`, `Tree`, `Node`), `http` the same three sinks, `md` none; contracts 5. |
| Tape entry (the `html` interpolator) | Narrower | The first row's `html` test: passes on the native engine under plain `blood test`; still refused under `--fuzz`. |
| A custom column type cannot declare its SQL type | Open | In `pkg/vein/record` (removed after), a struct with `at: vein.record.Time` and no field attribute: `create_table_sql(.Sqlite)` is `CREATE TABLE IF NOT EXISTS "stamps" ("id" INTEGER PRIMARY KEY NOT NULL, "at" TEXT NOT NULL)`. |
| `std.sys.Command` finds `program` on the caller's `PATH`, not on `env`'s | Open | A built program, `program: "zzprobe"`, `env: ["PATH=<dir>:/usr/bin:/bin"]`: with `<dir>` absent from its own `PATH`, "could not run"; with `<dir>` on its own `PATH` and `env`'s `PATH` a missing folder, it ran. `blood show std.sys.Command` keeps "looks up on `PATH` when it's a bare name" (0.0.30 adds Windows notes only). |
| A non-entry function cannot `provide` another package's layer without `needs` of its service | Open; the message says what to write | A three-package workspace: `service_wiring: cannot provide layer zz30c.S in a non-entry function without holding its service: declare needs { zz30a.S } on this function (naming the service, not the layer zz30c.S), or wire provide { zz30c.S } at main / test`. (The same rule, met through `sql.sqlite.Open`'s new `std.sys.Random` need, points at the wrong fix; see "New on 0.0.30".) |
| Spike S12: a WebSocket read and written from the server tick | Not re-run (a spike keeps the toolchain it was measured on); its friction is open | `blood map --sig 'http.*'` on 0.0.30: the client `WsClient`/`WsConn` and the upgrade helpers (`write_websocket_upgrade`, `Conn.enter_upgraded`), the same as 0.0.25's; no server-side WebSocket connection. The cable's sockets pass their tests on 0.0.30 (Task 4c; `Sockets` gained `lodge`/`lend`, ruling R11). |
| Probe S13: two `sql.sqlite.Memory` layers in nested `provide` | Holds | `baseline-0.0.30.json`: `nested_db: Passes` (with `std.sys.Random.Fixed` added to the probe). |
| `http`'s graceful drain waits for connections that sent no request, and reads no signal while draining | Open | An app made by `vein` 0.7.0, moved to 0.8.0 and built on 0.0.30 (`web.drain_ms = 1000`), `serve --addr 127.0.0.1 --port 3917`, then `kill -INT`: nothing open, exit 0 after 0.06 s (`stopped drain_ms=0`); a connection that sent no bytes, 1.09 s (`drain_ms=1000`); the same and a second `kill -INT` 0.3 s later, 1.08 s (`drain_ms=1002`). `http`'s source was not re-read (`blood show` does not reach its private server loop). |
| `image.decode` answers `Malformed` for a PNG over about 16 MiB | Open, the same sizes | The entry's `ffmpeg testsrc` files, made again byte for byte (16,699,429; 16,853,813; 21,668,027 bytes), decoded by a built program with `image.Caps { max_pixels: 16_777_216 }`: ok, `Error.Malformed`, `Error.Malformed`. A single-IDAT PNG of 17,283,788 bytes (written by a script) decodes, as wave 4 found. |
| A second `blood` workspace command in a later image layer fails with errno 18 | Not re-run | It needs a Linux image with Blood 0.0.30 installed and two build layers; no image was built for this release. The generated Dockerfile still runs one `blood` command. |
| `sql.pg` reads PostgreSQL 18's `RESTRICT` refusal as `Constraint` | Open | `blood show sql.pg.map_sqlstate`: `23505` → `UniqueViolation`, `23503` → `ForeignKeyViolation`, every other `23…` → `Constraint`; `23001` is not named. |
| `sql.sqlite` refuses some correlated subqueries with `Usage` | Open | In `pkg/vein/storage` (appended to `blob_tests.blood` for one run, restored with `git checkout`), the entry's three forms on rows: `Usage`, `Usage`, `Usage`; the rewritten fourth form runs. |
| `blood build` refuses a `vein.job.work` call in a nested `provide` with `UseUninit` | Not re-run | The reproduction is a generated app with the workaround (`work_beside`) undone; gate 8 built its eight apps with `--release` on 0.0.30, the workaround in place, with no `UseUninit` (Task 7). |
| `pg` has no read deadline on a query (anomalyco/blood#10933) | Open | `blood show pg.Config`: `connect_timeout_ms` is its only time limit; `pg.TcpTransport.read_some` still calls `std.sys.Net.recv_upto` with no deadline, and `std.sys.Net` has no socket option for one. |

Also carried by entries' workarounds and re-checked: `http.BodyPlan` is byte for byte 0.0.25's
("`Spool`, `Pipe`, and `Worker` honor tighter `max_bytes` caps … until their dedicated runtime
lanes land"), so upload bodies are still held in memory.

### New on 0.0.30

Recorded for the owner; none needs Vein code beyond what the port did.

- **A pin below 0.0.30 is refused.** `blood: ./package.blood pins Blood 0.0.25, which is older
  than the minimum allowed checkout pin 0.0.30; raise the pin, or set BLOOD_TOOLCHAIN=0.0.25 (or
  BLOOD_TOOLCHAIN=local) if you trust this checkout; to upgrade, run `BLOOD_TOOLCHAIN=local blood
  rewrite --to 0.0.30 --from 0.0.25` …` (exit 2). Not friction: the same rule as 0.0.25's. With
  `BLOOD_TOOLCHAIN=0.0.25` exported, a 0.0.30 manifest is refused in turn ("Grant has no field
  'source'"), so the stopgap is per command (the upgrade notes say so).
- **A misleading fix for `sql.sqlite.Open`'s new need (ready to file).** In a function that is
  not `main` or a test, `provide { sql.sqlite.Open(…) }` without `std.sys.Random` in the
  function's `needs` is refused with "cannot provide layer `sql.sqlite.Open` in a non-entry
  function without holding its service: declare `needs { sql.sqlite.Sqlite, sql.Db }` on this
  function". The fix is `std.sys.Random` in `needs` (what the layer needs), not the services the
  message names. Wanted: name the missing dependency of the layer. Met 9 times in a generated
  app's `main.blood`, and 11 times in the workspace (the example's `main.blood` and
  `bench.blood`, the inventory; the plan's compatibility check).
- **`blood rewrite` notes by method name (ready to file, as on 0.0.25).** `--to 0.0.30 --from
  0.0.25` printed 334 notes in a generated app (8 subjects) and 3,687 in the workspace (52
  subjects), many of them guesses by method name (`http.SocketTransport.write` "may target"
  every `.write(` call of a generated app).
