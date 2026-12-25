# Upstream friction (ready-to-file reports for the owner)

Entry format: title, Blood version, minimal reproduction, what Vein did instead.

## A `std.Tape` test is refused under allocator checks, even with `--engine native`

- Blood 0.0.22.
- Met by: WP-11 (`vein.crypto`), WP-12 (`vein.html`), WP-13 (`vein.mime`), WP-14a (`vein.dom`),
  WP-14b (`vein.dom` sanitiser), WP-1A (`vein.gen`), WP-1B (`vein.template`).
- Reproduction 1: any `test "fuzz: ..." (seed: u64, mut t: std.Tape) { ... }`, then
  `BLOOD_RT_SCRUB=1 BLOOD_RT_NOCACHE=1 blood test --release --engine native -k fuzz <folder>`:
  `refused ...: allocator checks require native execution` (`pkg/vein/html/fuzz_tests.blood`).
- Reproduction 2: `test "fuzz: x" (seed: u64, mut t: std.Tape) { assert t.bool() || true }`, then
  `BLOOD_RT_SCRUB=1 BLOOD_RT_NOCACHE=1 blood test --release <dir>`, with or without
  `--engine native`: the same refusal. Tape tests run on the VM engine only.
- Reproduction 3 (WP-11): the same command on a package's whole test folder; every other test of
  the package runs and passes, only the tape tests are refused. A property test over the same
  decoders (300 trials) does run under the checks.
- Vein: gate 5 (allocator checks) runs every other test of the package; the `fuzz:` tests are
  reported as refused by the runner and run under gate 4 (`--fuzz 60s`, VM) and gate 1.

## A tape-taking test cannot provide `std.sys.MemFs` (WP-15)

- Blood 0.0.22.
- Reproduction: `test "fuzz: x" (seed: u64, mut t: std.Tape) { provide { std.sys.MemFs } {
  std.sys.Fs.make_dir_all("/l")? } }`, then `blood test <dir>` (also with `--engine native`, and
  under `--fuzz 5s`): the test is refused, "host effects require native execution"; tape tests
  run on the VM engine, which refuses the in-memory file system as a host effect.
- Vein: `vein.i18n`'s locale-file fuzz test drives the parser and flattener `Tables.load_dir`
  runs on each file's text (`load_text`) directly; a non-tape test takes 23 fixed hostile texts
  through `std.sys.MemFs` and `load_dir` itself.

## A tape-taking test cannot use `std.sync.Shared<Mutex>`, `std.sys.Clock.Test` or `http.Form.parse` (WP-22)

- Blood 0.0.22.
- Reproduction: `test "fuzz: x" (seed: u64, mut t: std.Tape) { let _ = http.Form.parse("a=b") }`,
  then `blood test <dir>`: refused, "host effects require native execution". The same for a tape
  test that provides `std.sys.Clock.Test` (its state is a `Shared<Mutex>`) or builds any
  `Shared.new_mutex` value. `--engine native` refuses it the other way: "tape, search and trace
  require VM execution". `verify.property` tests over the same code run.
- Vein: `vein.web`'s visit fuzz tests drive the visit's state functions (`open_state`,
  `open_cookies`, `open_session`, `csrf_passes`) without the lock, under `std.sys.Clock.Fixed`;
  the visit reads form fields with its own bounded reader (`form_field`) instead of
  `http.Form.parse`. A path inside `close_session` (sealing the session cookie) is refused the
  same way and was not isolated; the fuzz tests do not close a session.
- Gate 5 then refuses the three tape tests as in the entry above.

## A closure parameter cannot carry `needs` (WP-22)

- Blood 0.0.22.
- Reproduction: `priv fn with<R>(act: () -> R needs { Session } from { act }) -> R` is a syntax
  error; with `act: () -> R from { act }`, a call `with { => Session.id() }` is refused
  (`service_wiring`: the enclosing definition does not hold `Session`), even when `with` provides
  `Session` around `act()`.
- Vein: each visit test opens its visit and provides the live layers in place.

## A `priv` function on a type (`priv fn T.name`) is visible only in its own file (WP-11, WP-14a)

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
  `text_of`), recorded as a ruling in `plans/wp/WP-14a.md`.

## An attribute that names a function is refused on a field of generic type (WP-18)

- Blood 0.0.22.
- Reproduction: a deriver `@deriver(vein.model.derive_validate, attrs: vein.model.ValidateAttrs)`
  on `pub trait Validate { fn validate(x: Self, mut errors: Errors) }` (the attribute key
  `validate` is the trait function's name, so the compiler accepts a path and checks its arity).
  On a struct field `note: Option<str>` with `@vein.model.Validate(validate: path.to.fn)`, for
  `fn(value: str, mut errors: Errors)` and for `fn(value: Option<str>, mut errors: Errors)`:
  `rejected derive_attr: generic attribute named type (Validate_for_Reviewer)`, before the
  deriver runs. The same attribute on a `str` field works.
- Vein: documented on `Validate` (not available on `Option<T>` fields); an optional field's
  custom check goes in a hand-written `impl Validate`. Details in `plans/wp/WP-18.md`
  (ruling W1-13).

## An app cannot learn its peer address (WP-23, ruling P78)

Ready to file.

- Blood 0.0.22, `http` first-party package.
- Report: `http.Request` and `http.RequestMeta` carry no peer (client) address, so an app handler
  cannot learn who connected, and cannot apply "trust forwarded headers only from known proxies".
  An app can only choose between believing `X-Forwarded-For` always or never.
- Wanted: the peer address on `http.RequestMeta` (or `Request`), as text or a socket address.
- Vein: with `trusted_proxies` empty, forwarded headers are ignored, `Current.remote_addr()` is
  `""` and the scheme is `http`. With it non-empty, `X-Forwarded-For` is read right to left skipping
  trusted entries and `X-Forwarded-Proto` is believed. An app that sets `trusted_proxies` while
  directly exposed can be lied to; generated deploys sit behind a proxy (design D2).

## `std.enc.push_hex` is refused by the tape (VM) engine (WP-28)

- Blood 0.0.22.
- Reproduction: `test "fuzz: x" (seed: u64, mut t: std.Tape) { let s = "x"; std.enc.push_hex(mut s, t.bytes(5), 0); assert s.len() >= 1 }`,
  then `blood test --fuzz 1s -k fuzz <dir>`: refused, "host effects require native execution".
  `std.crypto.sha256`, `std.enc.base64_str`, `Vec.sort` and `Bytes.push_u64_be` run.
- Vein: `vein.mime.Entity.encode_into` picks boundaries with `push_hex`, so no tape test can call
  it (`vein.mail`'s `Message.encode` among them). `vein.mail` fuzzes its own builders and drives
  the whole encoder through a native 3000-trial `verify.property` instead.

## A tape-taking test cannot call `http.serve_file` or `std.url.encode_component` (WP-23a)

- Blood 0.0.22.
- Reproduction: `test "fuzz: x" (seed: u64, mut t: std.Tape) { provide { std.sys.Fs.Empty } {
  ... http.serve_file(std.path.OsPath.from_str("/p"), "/a", req, http.FileOptions {}) } }`, then
  `blood test <dir>`: refused, "host effects require native execution". The same for a tape test
  that reaches `std.url.encode_component`. `Request.cors_preflight`, `vein.mime.parse_multipart`
  and `http.next_request_with_limits` run on the tape.
- Vein: `vein.web` percent-encodes static paths with its own linear encoder (`encoded_path`), and
  `before_routing` is cut into steps (`guard_reply`, `asset_reply`, `public_reply`,
  `override_method`): the tape test drives every step but the public file read, and a
  `verify.property` test runs `before_routing` itself, files included, under `std.sys.MemFs`.

## `sql.sqlite` refuses `pragma_index_list` (WP-20b)

- Blood 0.0.22, `sql.sqlite` first-party package.
- Report: `SELECT name FROM pragma_index_list('articles')` (with a literal or a bound table name)
  fails with `sql.Error.Usage` under `sql.sqlite.Memory`; `sqlite_master` works. A program cannot
  ask which unique indexes a table has, and `sql.Error.UniqueViolation` names no index.
- Wanted: the violated index (or constraint) name on `UniqueViolation`, or a way to list a table's
  indexes.
- Vein: P74 lookups read `sqlite_master` rows whose `sql` starts `CREATE UNIQUE INDEX`
  (`plans/wp/WP-20b.md`).

## A failing callback cannot be passed to `sql.load_many_*` (WP-20b)

- Blood 0.0.22, `sql` first-party package.
- Report: `sql.load_many_chunked_with_key(..., |k| f(k)?)`, where `f` fails `sql.Error` and the
  caller handles it with `catch`, is refused: `[access] rejected block_expand: a block that uses
  failures, regions, or ambient services is passed to a function whose body cannot be expanded
  here`. The signature declares `key_of: |T| -> K from { key_of } fails E`.
- Vein: `preload`'s `key_of` cannot fail; an undecodable key files the row under `std.i64.MIN`
  (`plans/wp/WP-20b.md`).

## `http.ServerConfig.addr` is an IPv4 `u32`; no IPv6 bind (WP-23b)

- Blood 0.0.22.
- `http.ServerConfig { addr: u32, ... }` and `BoundServer.bind` take an IPv4 address only, so a server cannot listen on `::1` or any IPv6 address.
- Vein: `vein.web.serve` binds an IPv4 address or `localhost`; any other address logs at `Error` and fails `IoError` `Invalid`.

## A `priv` layer can be provided only in the file that declares it (WP-29)

- Blood 0.0.22.
- Reproduction: `priv layer Wire.Tcp(config: Config): Wire ...` in `wire.blood`; in `layer.blood`
  of the same package, `provide { Wire.Tcp(config) } { ... }`: refused, `privacy_violation:
  vein.mail.smtp.Wire.Tcp is a file-private companion: provide it in the file that declares it
  or mark it pub`. The private service `Wire` itself is usable from every file of the package.
- Vein: `vein.mail.smtp` provides `Wire.Tcp` in a free function in `wire.blood`
  (`deliver_over_tcp`), which `Delivery.Smtp` calls.

## A tape-taking test cannot provide a layer that holds state (WP-29)

- Blood 0.0.22.
- Reproduction: `priv service P { fn get() -> u64 }`, `priv layer P.A(n: u64): P { let s:
  Shared<Mutex<u64>> = make(n) fn get() -> u64 { s.with_mutex { x => x + 1 } } }` with
  `priv fn make(n: u64) -> Shared<Mutex<u64>> { Shared.new_mutex(n) }`; then
  `test "fuzz: x" (seed: u64, mut t: std.Tape) { provide { P.A(t.uint_span(0, 3)) } { assert P.get() >= 1 } }`:
  refused, "host effects require native execution". A stateless layer provided the same way
  runs, and so does a tape test that builds, uses and releases a `Shared.new_mutex` value
  without a layer.
- Vein: `vein.mail.smtp`'s scripted servers hold state, so the conversation is driven by two
  native properties over `std.tape.fresh(seed)` tapes; the reply parser keeps its `fuzz:` test.
