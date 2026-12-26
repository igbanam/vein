# Vein: package contracts

Status: frozen at wave 0, compiling; companion to `2026-12-24-vein-design.md`
Date: 2026-12-24

This document lists the seams between packages: manifests, services, layers, core types, error
enums and derives. Parallel work packages code against these and nothing else.

## 0. How to read this

- **Names and shapes are normative.** Service names, operation names, layer names, type names,
  error variants and derive names are the contract.
- **Signatures compile.** WP-02 landed every seam here as compiling Blood with stub layers,
  and WP-04 amended seams after the runtime spikes; where the compiler refused a shape, the
  ruling is in `plans/wp/ledger.md`. The file is frozen at the end of wave 0 and changes only
  by a lead ruling.
- Everything follows the Blood style guide and Lexicon: `pub`/`priv` on every item, effects
  after the return type, `Service.Impl` layer names, one `Error` per package, `Options` for
  per-call choices and `Config` for long-lived settings, `mut out` last on sinks, no `get_`
  prefixes, `remove` for keyed removal.
- Parameters borrow unless marked `mut` or `move`, as in Blood.
- **Capabilities.** A package's ceiling must cover everything it depends on (design F15). So a
  package that depends on `http`, directly or through another Vein package, carries the "http
  set": `.Clock, .Fs, .Net, .Process, .Random, .Scheduler`. Foundation packages avoid `http`
  and `config` to stay narrow.
- **Settings.** `Config` structs are plain values with defaults. No Vein package other than the
  kernel depends on the `config` package; the app builds each `Config` from its own settings.
- **`shareable`.** A service is declared `shareable` only when every layer planned for it can
  be. Services with a database-backed layer are not (design section 10.4). The compiler's rule
  (spike S11): every service a layer of a `shareable` service `needs` must itself be
  `shareable` (refused otherwise with `layer_service_mismatch`); layer parameters and
  stateless layers are fine. Every `needs` planned below for a `shareable` service
  (`std.sys.Random`, `std.sys.Fs`) is `shareable` upstream.
- **Test doubles.** A layer steered from a test is `Service.Memory`, and its control surface is
  the companion service `Service.MemoryControl`, following upstream's `Clock.Test` and
  `Clock.TestControl`.
- **Schema.** A package that owns tables exposes `schema_sql(dialect) -> str`. The app's
  generated migration runs it. No package below `vein.record` depends on it for migrations.
- **Hidden fields.** `priv ...` in a struct below means fields this document does not fix.
  Another package cannot read a `priv` field (design F18), so every value another package
  needs from such a type has a public accessor listed here; adding one is a seam change.
- Verified by probe on toolchains 0.0.19 and 0.0.22: custom derives with attribute structs; custom tagged
  strings with trait-typed holes and their own result type; request-scoped stateful layers;
  `@derive(http.Api)` services with `@http.mount`; a layer holding `Shared<Mutex<T>>` read back
  after the call; a root layer that keeps a compiled `http.Router` in a `let` step, rewrites
  the method and calls `http.dispatch`; the capability-ceiling rule; the orphan-impl rule.

## 1. Manifests and capabilities

No package has an `ffi` block. "http set" is `.Clock, .Fs, .Net, .Process, .Random, .Scheduler`.
This table is the allowed dependency graph; `tools/vein-check` holds the same data.

| Package | Folder | `caps` | Vein deps | First-party deps |
|---|---|---|---|---|
| `vein.inflect` | `pkg/vein/inflect` | none | | |
| `vein.crypto` | `pkg/vein/crypto` | `.Random, .Clock` | | |
| `vein.html` | `pkg/vein/html` | none | | `html` |
| `vein.mime` | `pkg/vein/mime` | none | | |
| `vein.dom` | `pkg/vein/dom` | none | `vein.html` | `html` |
| `vein.zone` | `pkg/vein/zone` | `.Fs, .Clock` | | `time` |
| `vein` | `pkg/vein` | `.Env, .Fs, .Clock, .Random` | `vein.crypto` | `config`, `toml` |
| `vein.i18n` | `pkg/vein/i18n` | `.Fs, .Clock` | `vein.zone` | `yaml` |
| `vein.model` | `pkg/vein/model` | none | `vein.inflect` | `regex` |
| `vein.cache` | `pkg/vein/cache` | `.Clock` | | `cache` |
| `vein.assets` | `pkg/vein/assets` | `.Fs` | `vein.html` | `toml` |
| `vein.job` | `pkg/vein/job` | `.Clock, .Process` | | `sql`, `schedule` |
| `vein.mail` | `pkg/vein/mail` | `.Fs, .Clock, .Random` | `vein.mime`, `vein.html` | `html` |
| `vein.record` | `pkg/vein/record` | `.Clock, .Random` | `vein.model`, `vein.crypto`, `vein.inflect` | `sql` |
| `vein.web` | `pkg/vein/web` | http set | `vein.crypto`, `vein.mime`, `vein.i18n`, `vein.cache`, `vein.html`, `vein.assets` | `http`, `html` |
| `vein.web.record` | `pkg/vein/web/record` | http set | `vein.web`, `vein.record`, `vein.model`, `vein.html` | `http`, `sql`, `html` |
| `vein.view` | `pkg/vein/view` | http set | `vein.web`, `vein.html`, `vein.model`, `vein.i18n`, `vein.zone`, `vein.inflect`, `vein.dom`, `vein.cache`, `vein.assets` | `http`, `md`, `decimal`, `html` |
| `vein.cable` | `pkg/vein/cable` | http set | `vein.crypto` | `http`, `sql` |
| `vein.turbo` | `pkg/vein/turbo` | http set | `vein.web`, `vein.html`, `vein.crypto`, `vein.cable` | `http`, `html` |
| `vein.storage` | `pkg/vein/storage` | http set | `vein.crypto`, `vein.mime` | `http`, `sql`, `image` |
| `vein.testing` | `pkg/vein/testing` | http set, `.Stdio` | `vein.web`, `vein.html`, `vein.dom`, `vein.job`, `vein.mail` | `http`, `sql`, `sql.sqlite` |
| `vein.cache.db` | `pkg/vein/cache/db` | `.Clock` | `vein.cache` | `sql` |
| `vein.cache.redis` | `pkg/vein/cache/redis` | `.Clock, .Fs, .Net, .Random` | `vein.cache` | `redis` |
| `vein.cable.pg` | `pkg/vein/cable/pg` | http set | `vein.cable` | `sql.pg` |
| `vein.cable.redis` | `pkg/vein/cable/redis` | http set | `vein.cable` | `redis` |
| `vein.storage.s3` | `pkg/vein/storage/s3` | http set | `vein.storage`, `vein.crypto` | `http` |
| `vein.mail.smtp` | `pkg/vein/mail/smtp` | `.Clock, .Fs, .Net, .Random` | `vein.mail` | `tls`, `tls.io` |
| `vein.mailbox` | `pkg/vein/mailbox` | http set | `vein.mail`, `vein.mime`, `vein.storage`, `vein.job` | `http`, `sql` |
| `vein.richtext` | `pkg/vein/richtext` | http set | `vein.dom`, `vein.html`, `vein.record`, `vein.storage` | `sql`, `html` |
| `vein.gen` | `pkg/vein/gen` | none | `vein.inflect` | |
| `vein.template` | `pkg/vein/template` | none | `vein.html` | |
| `veincli` | `apps/vein` | `.Fs, .Env, .Process, .Stdio, .Tty, .Clock, .Random` | `vein`, `vein.gen`, `vein.template`, `vein.assets`, `vein.crypto`, `vein.html` | |

The exact capability lists are confirmed in WP-00 by `blood pkg add --dry-run` for each
first-party dependency; where upstream asks for more than shown, the manifest follows upstream
and this table is corrected. `sql.sqlite` and `sql.pg` are dependencies of the app, not of Vein
packages, except `vein.testing` (SQLite in memory) and `vein.cable.pg`.

Test dependencies (`test_deps`; wave 2a, ruling P66): `verify` is allowed for every package.
`sql.sqlite` is allowed as a test dependency of `vein.record` and `vein.job` only, with
`test_caps` `.Clock, .Random, .Fs, .Stdio` (record) and `.Clock, .Process, .Fs, .Stdio` (job): lock
races, unique violations and the one-statement claim are proved against a real engine. It is not a
normal dependency of either. `tools/vein-check` holds this as a per-package list of allowed test
dependencies. `vein.model` is a dependency of `vein.web.record` (ruling P83): the bridge writes
`Invalid` errors by field and kind key, which needs `Errors.items` and `Kind.key`. `vein.html` is a
dependency of `vein.web.record` (ruling W2-26): its diagnostic page is a `vein.html` template.

`html` (wave 2d, ruling H12) is Blood's first-party markup package. Its 0.0.23 manifest is
`caps: []` with no `ffi`, so adding it raises no capability ceiling and needs no grant. It is a
first-party dependency of every row that names `html.Html` or another `html` symbol:

- `vein.html` (the gate), `vein.dom`, `vein.mail`, `vein.web`, `vein.web.record`, `vein.view`
  and `vein.turbo`;
- `vein.richtext`, allowed now and used when its rendering is written.

These rows keep a `vein.html` edge but get no `html` dependency:

- `vein.template` emits text and names no `html` symbol.
- `vein.assets` and `vein.testing` keep their unused `vein.html` edge.

`http` and `md` already depended on `html` before wave 2d.

`vein.gen` holds a copy of this table (ruling P87): `vein.gen.package_graph()` in
`pkg/vein/gen/graph.blood` lists every row above except `veincli`, in this order, with the
capabilities and the Vein then first-party dependencies, followed by the first-party packages'
own 0.0.23 manifests. A generated app's grants are derived from it. `tools/vein-check/graph_tests.blood`
(a test dependency of `vein_check` on `vein.gen`) holds the two equal row for row; change both
together.

## 2. `vein` (kernel)

```blood
namespace vein

@derive(Copy, Eq, Show, std.Name)
pub enum Env { Development, Test, Production }

/// The environment named by `VEIN_ENV`: `Development` when `VEIN_ENV` is unset or empty (P57).
pub fn Env.detect() -> Env needs { std.sys.Env } fails { Error }

pub enum Error {
    UnknownEnv { name: str }
    Settings { issues: config.Error }
    Credentials(vein.crypto.Error)
    MasterKeyMissing
    Usage { message: str }
}

/// Merged settings for `env`: defaults, config/app.toml, .env (development), process
/// environment under `prefix`, decrypted credentials. Later sources win.
pub fn settings(env: Env, root: str, prefix: str) -> config.Snapshot
    needs { std.sys.Fs, std.sys.Env } fails { Error }

/// Decrypted application secrets.
pub shareable service Secrets {
    fn get(key: str) -> Option<std.Redacted<str>>
}
pub layer Secrets.Live(move snapshot: config.Snapshot): Secrets
pub layer Secrets.Memory(move pairs: Vec<(str, str)>): Secrets

/// Read and write config/credentials.enc.
pub fn credentials_open(root: str, key: vein.crypto.MasterKey) -> str needs { std.sys.Fs } fails { Error }
pub fn credentials_save(root: str, key: vein.crypto.MasterKey, plain: str) needs { std.sys.Fs, std.sys.Random } fails { Error }
pub fn master_key(root: str) -> vein.crypto.MasterKey needs { std.sys.Fs, std.sys.Env } fails { Error }
/// The rotation list for `vein.crypto.Keys.Live`, from the text `credentials_open` returns:
/// `secret_key_base` first, then `secret_key_base_previous` in order (ruling P44).
pub fn key_ring(credentials: str) -> Vec<vein.crypto.MasterKey> fails { Error }

/// The admin commands every app binary answers.
@derive(cli.Command)
pub enum Command {
    Serve(ServeArgs)
    Db(DbCommand)
    Jobs(JobsCommand)
    Routes(RoutesArgs)
    Credentials(CredentialsCommand)
    Version
}
/// `routes [--openapi]`: the route table, or the OpenAPI document (ruling P84).
@derive(Copy, cli.Command)
pub struct RoutesArgs { pub openapi: bool = false }
/// An option left out takes the app's setting.
@derive(cli.Command)
pub struct ServeArgs {
    pub addr: Option<str> = .None
    pub port: Option<u16> = .None
    pub workers: Option<u64> = .None
    /// Internal (ruling P81): set by a parent `serve` on each worker process it starts. Declared
    /// `@cli.Command(hidden: true)`, so `--worker N` is left out of the help text.
    @cli.Command(hidden: true) pub worker: Option<u64> = .None
}
@derive(Copy, cli.Command)
pub enum DbCommand { Create, Migrate, Rollback, Seed, Reset, Check, Console }
/// `jobs retry ID` and `jobs discard ID`; the id `all` means every failed job (ruling P58).
@derive(cli.Command)
pub enum JobsCommand { Work(WorkArgs), Failed, Retry(JobRef), Discard(JobRef) }
/// The job's id as text: the kernel does not depend on `vein.job`.
@derive(cli.Command)
pub struct JobRef { @cli.Command(positional: true) pub id: str }
@derive(Copy, cli.Command)
pub struct WorkArgs { pub workers: Option<u64> = .None }
@derive(cli.Command)
pub enum CredentialsCommand { Show, Fetch(FetchArgs) }
@derive(cli.Command)
pub struct FetchArgs { @cli.Command(positional: true) pub key: str }
pub fn Command.parse(args: [std.bytes.Bytes]) -> Command fails { cli.Usage }
```

The kernel decrypts credentials with the key directly: `credentials_open` reads
`config/credentials.enc` and opens it with `vein.crypto.MasterKey.open(key, "vein.credentials",
...)`; `credentials_save` seals with `MasterKey.seal` under the same purpose. No `Keys` layer
exists yet at that point, because `Keys.Live` takes its keys from the credentials: `main` reads
the master key, opens the credentials, and passes `key_ring(credentials)` to `Keys.Live`
(ruling P44).

The payload types are top-level, not `Command.Serve` and so on: a type named like a variant of
its own enum is refused with `duplicate_definition` (WP-02 ruling). `cli` and `bind` resolve on
0.0.22 and 0.0.23 without a `deps` entry.

The app owns `Settings` (generated, `@derive(config.Config)`) and one function per package that
builds its `Config`, for example `Settings.web(s) -> vein.web.Config`.

## 3. `vein.inflect`

```blood
namespace vein.inflect

pub struct Rules { priv ... }
pub fn Rules.english() -> Rules
pub fn Rules.with_irregular(move r: Rules, singular: str, plural: str) -> Rules
pub fn Rules.with_uncountable(move r: Rules, word: str) -> Rules

pub fn pluralize(word: str) -> str
pub fn pluralize_with(word: str, rules: Rules) -> str
pub fn singularize(word: str) -> str
pub fn camelize(snake: str) -> str            // "blog_post" -> "BlogPost"
pub fn underscore(camel: str) -> str          // "BlogPost" -> "blog_post"
pub fn dasherize(snake: str) -> str
pub fn humanize(snake: str) -> str            // "author_id" -> "Author"
pub fn titleize(text: str) -> str
pub fn tableize(type_name: str) -> str        // "BlogPost" -> "blog_posts"
pub fn classify(table: str) -> str            // "blog_posts" -> "BlogPost"
pub fn foreign_key(type_name: str) -> str     // "BlogPost" -> "blog_post_id"
pub fn parameterize(text: str) -> str         // "Hello, World!" -> "hello-world"
pub fn ordinalize(n: i64) -> str              // 1 -> "1st"
pub fn transliterate(text: str) -> str        // ASCII approximation
```

All pure and usable inside derivers. Invariant: for every regular English noun in the
conformance table, `singularize(pluralize(w)) == w`.

## 4. `vein.crypto`

```blood
namespace vein.crypto

@derive(Copy)
pub enum Error { BadSignature, Expired, WrongPurpose, Malformed, WeakSecret }

/// 32 bytes of key material. Not `Show`. Linear through its `Secret` field: a holder must
/// consume it with `MasterKey.wipe` (ruling P56).
pub struct MasterKey { priv bytes: std.crypto.Secret<[u8; 32]> }
pub fn MasterKey.from_hex(hex: str) -> MasterKey fails { Error }
pub fn MasterKey.generate() -> MasterKey needs { std.sys.Random }
/// A key from secret text of at least 32 bytes (`secret_key_base`): HKDF-SHA-256; shorter fails `WeakSecret`.
pub fn MasterKey.from_secret(secret: [u8]) -> MasterKey fails { Error }
/// Key-direct AEAD for the kernel's credentials file, before any `Keys` layer exists (ruling P44).
/// Same format as `Keys.seal`; the key is borrowed, never moved.
pub fn MasterKey.seal(k: MasterKey, purpose: str, plain: [u8]) -> Vec<u8> needs { std.sys.Random }
pub fn MasterKey.open(k: MasterKey, purpose: str, sealed: [u8]) -> Vec<u8> fails { Error }
/// Wipes the key material and consumes the key (ruling P56).
pub fn MasterKey.wipe(move k: MasterKey)

/// The one cryptographic seam. Every keyed operation in Vein goes through it.
pub shareable service Keys {
    /// HMAC-SHA-256 of `data` under the app subkey for `purpose`.
    fn mac(purpose: str, data: [u8]) -> [u8; 32]
    /// HMAC-SHA-256 of `data` under a key the caller supplies (request signing).
    fn mac_with(key: [u8], data: [u8]) -> [u8; 32]
    /// True when `tag` is the MAC of `data` under any entry of the rotation list; constant time
    /// (ruling P55). `mac` answers under the first secret only.
    fn mac_matches(purpose: str, data: [u8], tag: [u8]) -> bool
    /// AEAD seal under the app subkey for `purpose`; output carries version, nonce and tag.
    fn seal(purpose: str, plain: [u8], aad: [u8]) -> Vec<u8>
    fn open(purpose: str, sealed: [u8], aad: [u8]) -> Vec<u8> fails { Error }
    /// A self-describing Argon2id hash.
    fn password_hash(plain: [u8]) -> str
    fn password_verify(plain: [u8], hash: str) -> bool
    /// `n` bytes from the OS random source.
    fn random(n: u64) -> Vec<u8>
}
/// `secrets[0]` signs and seals; every entry verifies and opens (rotation). The layer cannot hold
/// a `Vec<MasterKey>` as state (a `shareable` layer's state must be `Shareable` and `Portable`,
/// ruling P56), so its first `let` step moves the secrets into a plain derived ring.
pub layer Keys.Live(move secrets: Vec<MasterKey>): Keys needs { std.sys.Random }
/// Deterministic keys and nonces for tests.
pub layer Keys.Fixed: Keys

@derive(Copy)
pub struct SignOptions { pub expires_at: Option<std.time.Timestamp> = .None }

/// URL-safe signed message: "v1.<payload>.<mac>", bound to `purpose`. Fails `Malformed` when the
/// token would exceed 1 MiB (ruling W1-22).
pub fn sign(purpose: str, payload: [u8], options: SignOptions = SignOptions {}) -> str needs { Keys } fails { Error }
pub fn verify(purpose: str, token: str) -> Vec<u8> needs { Keys, std.sys.Clock } fails { Error }
/// URL-safe encrypted message, bound to `purpose`. Fails `Malformed` when the token would exceed
/// 1 MiB (ruling W1-22).
pub fn encrypt(purpose: str, payload: [u8], options: SignOptions = SignOptions {}) -> str needs { Keys } fails { Error }
pub fn decrypt(purpose: str, token: str) -> Vec<u8> needs { Keys, std.sys.Clock } fails { Error }
/// A random URL-safe token with `bytes` bytes of entropy.
pub fn token(bytes: u64 = 32) -> str needs { Keys }
pub fn secure_eq(a: [u8], b: [u8]) -> bool
```

Rule: anything that uses a key or a secret, or produces security-relevant randomness, goes
through this package. Unkeyed digests may use `std.crypto` or `std.hash` directly.

## 5. `vein.html`

Since wave 2d (rulings H4, H5 and H7), the markup type is upstream's `html.Html` and a hole is any
`html.Render`. `vein.html` is the gate in front of upstream's engine:

- Its manifest is `caps: []`, with the first-party dependency `html`.
- It refuses every position listed in design 9.4. That includes the cases upstream's own
  `html"..."` accepts: code-loading targets with an `https` value; `javascript:` in `longdesc`,
  `usemap`, `lowsrc`, `dynsrc`, `codebase` and `manifest`; `tel:`; and holes in unquoted values,
  `srcdoc`, `script`, `style` and raw-text elements.
- Views, templates and generated code use `vein.html"..."`, never a bare `html"..."`.
- Upstream replacements for the removed items: `Markup` → `html.Html`; `Hole` → `html.Render`;
  `escape` → `vein.html"${s}"` or `html.escape_text` (byte-equal to the old `escape`, except that
  a `vein.html` hole writes U+0000 as U+FFFD, W2D-4); `empty` → `html.Html.empty`;
  `concat` → `html.Html.concat`; `join` → `html.each`; `when` → `html.when`.

```blood
namespace vein.html

pub struct Builder { priv out: std.bytes.Bytes, priv state: Position, priv refused: u32 }

@interpolator
pub fn begin(holes: u64, static_bytes: u64) -> Builder
/// Literal text of the template only (ruling P61). `Builder` may gain private fields. Advances
/// Vein's scanner and writes the text; literal text never reaches upstream's interpolator (H5).
pub fn Builder.lit(mut b: Builder, s: str)
/// A refused position writes nothing and counts as refused. Otherwise `x` is rendered by a
/// one-hole `html.Interpolator`, finished with `finish_strict` (an upstream error refuses the hole).
/// Then the output is self-checked (H5a); any failure refuses the hole:
/// - Element text: rendered alone in data context; `audit([out])` must be empty.
/// - `title` and `textarea` (outside `svg`/`math`): rendered in `<textarea>`…`</textarea>`.
/// - An `html.Html` hole in element text must leave the scanner in data mode: one that opens
///   `title` or `textarea` without closing it is refused (wave 2d exit fix).
///   Prefix and suffix must match exactly, and the middle must hold no `<`.
/// - `AttrValue`: rendered in `<p title="`…`">`. Prefix and suffix must match exactly, and the
///   middle must hold no `"`, `<` or `>`. In a URL value, while the scheme is undecided, Vein's
///   scheme rule then judges the whole value so far (literal text and holes, the hole's escaped
///   bytes included) decoded by `html.decode_entities_in(…, .Attribute)`, as a browser reads it.
///   A hole is also refused when that value ends in an unterminated character reference (`&`
///   and then only ASCII letters, digits and `#`), since later literal text may close it. In
///   `srcset`, `imagesrcset` and `ping`, white space or `,` starts the next URL and every URL
///   is checked (ruling W2D-3).
/// Every rendered hole writes U+0000 as U+FFFD (upstream's rendering; ruling W2D-4).
/// A borrowed `view str` is not a `Render`; pass `.to_owned()`.
pub fn Builder.val<T: html.Render>(mut b: Builder, x: T)
/// The written bytes, sealed with `html.Html.raw_trusted`.
pub fn Builder.finish(move b: Builder) -> html.Html

@derive(Copy, Eq, Show)
pub enum Position { Text, Tag, AttrName, AttrValue { url: bool }, AttrUnquoted, RawText }

@derive(Copy)
pub struct Issue { pub at: u64, pub position: Position }

/// The hole positions a template's literal chunks imply; any position other than `Text` or
/// `AttrValue` is an issue. The run-time builder uses the same state machine.
pub fn audit(chunks: [str]) -> Vec<Issue>

/// The hole rule's verdict for a whole URL value (ruling P79): true when `text`, written as the
/// value of a URL attribute, cannot open a scheme other than `http`, `https` or `mailto` (the same
/// scan a first-position hole gets). `vein.view.tag` applies it to attributes it writes itself
/// (its single-URL attributes; the URL lists are refused there).
/// Stricter than `html.is_safe_url`, which also admits `tel:` (H4).
pub fn is_safe_url(text: str) -> bool
```

**Upstream items that mint markup (H13a).** The source is `blood map 'html.*' --sig` at 0.0.23.

- "Flagged": `vein check` reports a use in app code or in a `.vein` template's code tags
  (P61; `gen/` and `vein.*` packages are exempt).
- "Harmless": the item adds no unchecked markup. Its output is validated or escaped by upstream,
  or it only combines sealed values that something else minted. Through `vein.html"..."` it is
  also judged by the gate (H5a).

| Item | Mints | Verdict |
|---|---|---|
| `Html.raw_trusted`, `Attr.raw_trusted`, `Attrs.raw_trusted`, `Css.raw_trusted`, `Js.raw_trusted`, `Url.raw_trusted`, `Buffer.raw_trusted` | `Html` / sealed value, unchecked | flagged (text `raw_trusted`) |
| `html"…"`, `html"""…"""`, `html.begin`, `Interpolator` (`lit`, `val`, `text`, `html`, `with_buffer`, `record_error`, `finish`, `finish_strict`) | `Html`, upstream's own policy (looser than Vein's: A to D) | flagged (bare `html"`, `html.begin(`, `html.Interpolator`) |
| `html.strict"…"`, `html.strict.begin`, `html.strict.Interpolator` (`lit`, `val`, `finish`) | same as above, failing instead of fail-closed | flagged (`html.strict`) |
| `html.build`, `Buffer.new`, `Buffer.with_capacity`, every `Buffer` writer (`open`, `element`, `element_with`, `void_element[_with]`, `attr`, `attr_url`, `script`, `script_src`, `style`, `json_script`, `html`, `render`, …), `Buffer.finish`, `Buffer.finish_strict`, `Tag` | `Html` written with upstream's attribute policy (`attr_url` and `script_src` accept `https` targets: A) | flagged (`html.build(`, `html.Buffer`, `html.Tag`; Blood has no imports, so every use of `Buffer`, `Tag` or `Interpolator` is spelled `html.…` or reached inside `html.build` or `with_buffer`) |
| `impl html.Render for T` (custom impls), `render_into` | markup through `Interpolator.html` / `with_buffer`, without `raw_trusted` | flagged (`impl html.Render`, `Render for`, `render_into`, `with_buffer(`) |
| `namespace html` / `namespace html.…` in app code | an app namespace that shadows the package (Blood has no imports) | flagged |
| `Html.empty`, `Html.concat`, `each`, `each_indexed`, `when` | `Html` built only from `Html` values given to them | harmless (adds no bytes of its own) |
| `join(xs: [T: Render], separator: Html)` | `Html`; items rendered in data context | harmless (escapes `str`; the same rendering the gate uses for element text) |
| `comment(text)` | `<!--…-->` | harmless (WHATWG comment rules: breaks `-->`, `--!>`, `<!--`; probe: `--><script>` → `<!--- -><script>-->`) |
| `format_message(pattern, slots)` | `Html` | harmless (the pattern is text-escaped; slots are `Html`) |
| `Url.parse`, `Url.parse_local`, `Url.from_data`, `Url.from_cid`, `Url.with_query`, `Url.invalid` | `Url` | harmless (validated; in a URL attribute the gate's scheme rule refuses `data:`, `cid:`, `tel:`) |
| `attr`, `attr_strict`, `attr_if`, `attr_if_some`, `flag`, `Attrs.new`, `set`, `set_strict`, `set_if_some`, `class`, `class_if`, `data`, `aria`, `flag`, `json`, `merge`, `url`, `srcset`, `srcdoc`, `style`, `css_var` | `Attr` / `Attrs` | harmless (every gate position refuses them: `finish_strict` fails with `DisallowedHole` in data and attribute context) |
| `Css.empty`, `Css.from_style`, `Css.join`, `Css.vars`, `Css.layer`, `Css.layer_order`, `Style.*`, `Css.Value.*` | `Css` / `Style` / `Css.Value` | harmless (validated: in the probe, an invalid property was dropped, an invalid selector failed, and `Css.Value.str` was CSS-escaped. `Css` renders verbatim in data context, but only `Css.raw_trusted`, which is flagged, can put markup bytes in it, and the gate self-checks element text) |
| `json(value)` | `Json` | harmless (encoded JSON, escaped in text and attributes) |
| `Srcset.new`, `width`, `density` | `Srcset` | harmless (built from sealed `Url` values) |
| `escape_*`, `decode_entities*`, `format_f64`, `classes`, `is_safe_url`, `is_safe_css_value` | `str` / `bool` | harmless (no sealed value) |
| `md.to_html`, `md.to_html_with`, `md.HtmlStream.render`, `md.HtmlStream.finish`, `md.Out.finish` (other first-party packages, H18) | `str` | harmless (a `str` hole is escaped; making it markup needs `raw_trusted`, which is flagged; the sanitising helper is `vein.view.markdown`) |
| `http.Response.html`, `http.SseWriter.patch_elements`, `http.sse_patch_elements` (H18) | none (they take `html.Html`) | harmless (sinks; 0.0.23's `http` mints no `html` type and has no `SafeHtml`) |

No other approved first-party package depends on `html` at 0.0.23. A future release whose
package returns an `html` sealed type adds a row: flagged, unless `vein.view` gives it a
sanitising helper (H18).

**Unchecked paths into a `Text` hole.** The gate escapes every value except `html.Html`, which
it copies once its output passes the H5a self-check. So the only ways to put markup that no
Vein check has judged into element text are:

1. any upstream `raw_trusted` (`Html`, `Attr`, `Attrs`, `Css`, `Js`, `Url`, `Buffer`);
2. a custom `html.Render` impl (writing through `Interpolator.html` or `with_buffer`);
3. foreign `html.Html` minted by upstream's own writers: bare `html"…"`, `html.strict"…"`,
   `html.begin`, `html.build`, `html.Buffer`; or by another package, of which there is none at
   0.0.23 (H18).

`vein check` flags each of these in app code and in `.vein` code tags (P61, H13a). An app opts out
line by line with `// vein:trusted <reason>` (H19, H20, design 10.1). Vein's own packages and
`gen/` are exempt.

**How the scan reads and matches (`apps/vein/audit.blood`, wave 2d step 4).**

- Scope: every `.blood` file outside `gen/`, except the app's root `package.blood` (a manifest is
  data; its `path: "pkg/vein/html"` would read as a bare `html"`). A nested `package.blood` is
  scanned. In templates, each line of code inside `<%= %>`, `<% %>` and `<%@ %>` tags under
  `app/views`, read with `vein.template.tags`, the template compiler's own tokenizer (ruling
  W2D-5). Comments and literal text are not read. A template the tokenizer refuses is a finding,
  since its code cannot be read.
  A line whose first non-blank text is `//` is skipped.
- `html.build`, `html.begin` and `with_buffer` match without a following `(` (Blood's
  trailing-closure call has none).
- A bare `html"` or `html.strict` counts only when the byte before it is not `.`, `"` or an
  identifier byte (`vein.html"…"`, `Dep { name: "html" }`).
- The marker rule is H20's, mirrored byte for byte from `vein.template` (`trusted_marker_at`).
  Tests compile each marker row, and random `fuzz:` bodies, with `vein.template.compile` and
  require the compiled hole to be what the scan predicts.
- Boundary: the scan is a text search for the app's own author, not a security boundary; the
  sealed `html.Html` type and the gate are. The scan reads templates with the compiler's
  tokenizer (`vein.template.tags`, ruling W2D-5), so it ends every tag where the compiler does,
  raw strings, character literals, `"""` blocks and `${}` holes included. A `fuzz:` test in
  `apps/vein/audit_tests.blood` holds the holes the scan judges equal to the holes the compiler
  compiles. The trusted-marker parity counts every unescaped `"`, so a `'"'` literal or a `"` in
  a raw string before a marker flips it; both copies agree, and this fails closed except under
  deliberate evasion. A `//` line inside a multi-line string is
  skipped as a comment. Both are author-only evasions of their own check.

Tests (H4, H6):

- Every test `vein.html` had before wave 2d passes against the gate, with type renames only.
  One exception: the `view str` hole becomes `.to_owned()`.
- Tests of the removed functions become tests of their upstream replacements, with the same
  expected values.
- A test pins each upstream-looser case (A, B, C) as refused through `vein.html"..."`.
- A separate test records what a bare `html"..."` writes for those cases, so an upstream change
  is noticed.
- The `fuzz:` tape test fuzzes the scanner and `audit`. A native `verify.property` with the same
  body drives the builder, because the tape engine refuses upstream's interpolator.

## 6. `vein.mime`

```blood
namespace vein.mime

@derive(Copy)
pub enum Error { TooLarge, TooManyParts, TooDeep, BadBoundary, BadHeader, BadEncoding, Truncated }

@derive(Copy)
pub struct Limits {
    pub max_bytes: u64 = 16_777_216
    pub max_parts: u64 = 256
    pub max_depth: u64 = 8
    pub max_header_bytes: u64 = 8_192
}

pub struct Header { pub name: str, pub value: str }
pub struct Part { pub headers: Vec<Header>, pub body: std.bytes.Span }
pub fn Part.header(p: Part, name: str) -> Option<view str>
pub fn Part.disposition(p: Part) -> Option<Disposition>
pub struct Disposition { pub kind: str, pub name: Option<str>, pub filename: Option<str> }

pub fn boundary_of(content_type: str) -> Option<str>
pub fn parse_multipart(body: [u8], boundary: str, limits: Limits = Limits {}) -> Vec<Part> fails { Error }
pub fn parse_entity(bytes: [u8], limits: Limits = Limits {}) -> Entity fails { Error }

pub struct Entity { pub headers: Vec<Header>, pub content: Content }
pub enum Content { Leaf { body: Vec<u8> }, Multipart { subtype: str, parts: Vec<Entity> } }
pub fn Entity.encode_into(e: Entity, boundary_seed: [u8], mut out: std.bytes.Bytes)

pub fn encode_word(text: str) -> str                 // RFC 2047
pub fn decode_words(text: str) -> str
pub fn quoted_printable_encode_into(data: [u8], mut out: std.bytes.Bytes)
pub fn quoted_printable_decode(data: [u8]) -> Vec<u8> fails { Error }
pub fn sniff(bytes: [u8]) -> Option<str>             // content type from leading bytes
```

## 7. `vein.dom`

```blood
namespace vein.dom

@derive(Copy)
pub enum Error { TooLarge, TooDeep, BadSelector }

@derive(Copy)
pub struct Limits { pub max_bytes: u64 = 4_194_304, pub max_depth: u64 = 256 }

pub struct Document { priv ... }
@derive(Copy, Eq) pub struct NodeId { priv raw: u32 }

pub fn parse(html: str, limits: Limits = Limits {}) -> Document fails { Error }
pub fn parse_fragment(html: str, limits: Limits = Limits {}) -> Document fails { Error }
pub fn Document.select(d: Document, css: str) -> Vec<NodeId> fails { Error }
pub fn Document.text(d: Document, node: NodeId) -> str
pub fn Document.attr(d: Document, node: NodeId, name: str) -> Option<view str>
pub fn Document.to_html(d: Document) -> str

pub struct Policy { pub tags: Vec<str>, pub attrs: Vec<str>, pub schemes: Vec<str> }
pub fn Policy.basic() -> Policy            // formatting, links, lists, images
pub fn Policy.strict() -> Policy           // text only
pub fn sanitize(html: str, policy: Policy) -> html.Html
pub fn strip_tags(html: str) -> str
```

These stay Vein's: the parser, tree, selectors, serializer and sanitiser (wave 2d, ruling H9).
`sanitize` seals the serializer's output with `html.Html.raw_trusted`. Its text and attribute
values write U+0000 as U+FFFD, as a `vein.html` hole does (W2D-4). Character references may be
decoded with upstream's `html.decode_entities_in` only if every `vein.dom` test and conformance
table passes unchanged with it. Otherwise Vein's entity table stays. `vein.dom` depends on `html`.

## 8. `vein.zone`

```blood
namespace vein.zone

pub enum Error { UnknownZone { name: str }, DatabaseMissing }

/// The time zone a piece of work presents times in.
pub shareable service Zone { fn current() -> time.TimeZone }
pub layer Zone.Utc: Zone
pub layer Zone.Fixed(move zone: time.TimeZone): Zone

pub shareable service Zones { fn load(name: str) -> time.TimeZone fails { Error } }
pub layer Zones.System: Zones needs { std.sys.Fs }        // OS zoneinfo, cached; fails `DatabaseMissing` when /usr/share/zoneinfo is absent
pub layer Zones.UtcOnly: Zones                            // answers "UTC", refuses every other name

/// A calendar length: months and days are not fixed durations.
@derive(Copy, Eq, Show)
pub struct Period { pub months: i64 = 0, pub days: i64 = 0, pub nanos: i64 = 0 }
pub fn months(n: i64) -> Period
pub fn days(n: i64) -> Period
pub fn hours(n: i64) -> Period

pub fn now() -> std.time.DateTime needs { Zone, std.sys.Clock }
pub fn local(t: std.time.Timestamp) -> std.time.DateTime needs { Zone }
pub fn add(t: std.time.Timestamp, p: Period) -> std.time.Timestamp needs { Zone } fails { std.Overflow }
pub fn ago(p: Period) -> std.time.Timestamp needs { Zone, std.sys.Clock } fails { std.Overflow }
pub fn from_now(p: Period) -> std.time.Timestamp needs { Zone, std.sys.Clock } fails { std.Overflow }
pub fn beginning_of_day(t: std.time.Timestamp) -> std.time.Timestamp needs { Zone }
pub fn end_of_day(t: std.time.Timestamp) -> std.time.Timestamp needs { Zone }
pub fn beginning_of_month(t: std.time.Timestamp) -> std.time.Timestamp needs { Zone }
pub fn end_of_month(t: std.time.Timestamp) -> std.time.Timestamp needs { Zone }
/// The named zone, or UTC with a logged warning when it cannot be loaded (ruling P59).
pub fn load_or_utc(name: str) -> time.TimeZone needs { Zones, std.Log }
```

## 9. `vein.i18n`

```blood
namespace vein.i18n

pub enum Error { BadLocaleFile { path: str, at: u64 }, BadTag { tag: str } }

/// A validated BCP 47 language tag ("en", "pt-BR").
@derive(Eq, Show)
pub struct Tag { priv text: str }
pub fn Tag.parse(text: str) -> Tag fails { Error }
pub fn Tag.as_str(t: Tag) -> view str                                    // the hidden field's accessor (F18)

@derive(Copy, Eq, Show)
pub enum Plural { Zero, One, Two, Few, Many, Other }

pub shareable service Catalog {
    fn lookup(locale: Tag, key: str) -> Option<str>
    fn plural(locale: Tag, n: i64) -> Plural
    fn fallbacks(locale: Tag) -> Vec<Tag>
}
pub layer Catalog.Live(move tables: Tables): Catalog
pub layer Catalog.Memory(move pairs: Vec<(str, str, str)>): Catalog      // (locale, key, text)
pub struct Tables { priv ... }
pub fn Tables.load_dir(dir: str) -> Tables needs { std.sys.Fs } fails { Error }
pub fn Tables.from_entries(entries: [(str, str, str)]) -> Tables         // for generated tables

pub shareable service Locale { fn current() -> Tag }
pub layer Locale.Default: Locale                                         // "en"
pub layer Locale.Fixed(move tag: Tag): Locale

pub fn t(key: str) -> str needs { Catalog, Locale, std.Log }
pub fn t_with(key: str, args: [(str, str)]) -> str needs { Catalog, Locale, std.Log }
pub fn t_count(key: str, n: i64) -> str needs { Catalog, Locale, std.Log }
pub fn l_date(d: std.time.Date, format: str = "default") -> str needs { Catalog, Locale }
pub fn l_time(t: std.time.DateTime, format: str = "default") -> str needs { Catalog, Locale }
pub fn negotiate(accept_language: str, available: [Tag]) -> Option<Tag>
```

A missing key returns `"translation missing: <locale>.<key>"` and logs at `Warn`.

## 10. `vein.model`

```blood
namespace vein.model

pub enum Kind {
    Blank
    TooShort { min: u64 }
    TooLong { max: u64 }
    Invalid
    Taken
    NotInList
    OutOfRange
    Mismatch
    Custom { key: str }
}
/// The translation key for a kind, such as "errors.blank".
pub fn Kind.key(k: Kind) -> str

pub struct Issue { pub field: str, pub kind: Kind }
pub struct Errors { priv items: Vec<Issue> }
pub fn Errors.new() -> Errors
pub fn Errors.is_empty(e: Errors) -> bool
pub fn Errors.insert(mut e: Errors, field: str, kind: Kind)
pub fn Errors.on(e: Errors, field: str) -> Vec<Kind>
pub fn Errors.items(e: Errors) -> [Issue]
/// Appends every issue of `from` under `field`, in order, keeping each kind (ruling W1-13).
pub fn Errors.absorb(mut e: Errors, field: str, move from: Errors)

// Checks; each appends at most one issue.
pub fn Errors.presence(mut e: Errors, field: str, value: str)
pub fn Errors.length(mut e: Errors, field: str, value: str, min: u64, max: u64)
pub fn Errors.format(mut e: Errors, field: str, value: str, pattern: regex.Matcher)
pub fn Errors.one_of(mut e: Errors, field: str, value: str, allowed: [str])
pub fn Errors.range(mut e: Errors, field: str, value: i64, lo: i64, hi: i64)
pub fn Errors.matches(mut e: Errors, field: str, value: str, confirmation: str)

pub struct Invalid { pub errors: Errors }

pub struct ValidateAttrs {
    pub presence: bool = false
    pub min: i64 = -1
    pub max: i64 = -1
    /// Compiled once in the deriver (a bad pattern refuses the derive) and again on every `validate` call.
    pub format: str = ""
    pub one_of: str = ""          // comma-separated
}
// A custom check is the attribute key `validate: path.to.fn`, with `fn(value: FieldType, mut errors: Errors)`
// (ruling W1-13, superseding P60). It is the trait function's name, so it is not a field of `ValidateAttrs`.
// It runs last, on fresh `Errors`, and its issues are filed under the attributed field with `Errors.absorb`.
// Not available on generic field types such as `Option<T>` (0.0.22 and 0.0.23 refuse the attribute).
@deriver(vein.model.derive_validate, attrs: vein.model.ValidateAttrs)
pub trait Validate { fn validate(x: Self, mut errors: Errors) }
pub fn check<T: Validate>(x: T) fails { Invalid }

/// Defaults to a no-op; a model writes `normalize` only when it changes something (spike S7).
pub trait Normalize { fn normalize(mut x: Self) {} }

/// Field names and their text forms, for forms and error display.
@deriver(vein.model.derive_fields)
pub trait Fields {
    fn field_names() -> Vec<str>
    fn field_text(x: Self, name: str) -> Option<str>
}

pub struct NamedAttrs { pub singular: str = "", pub plural: str = "" }
@deriver(vein.model.derive_named, attrs: vein.model.NamedAttrs)
pub trait Named {
    fn singular() -> str          // "blog_post"
    fn plural() -> str            // "blog_posts"
    fn param_key() -> str         // "blog_post"
    fn human() -> str             // "Blog post"
}
```

Turning errors into sentences needs translations, so it lives in `vein.view`
(`error_messages`).

## 11. `vein.record`

```blood
namespace vein.record

pub enum Error {
    NotFound
    Invalid(vein.model.Errors)
    Stale
    Irreversible { version: i64 }
    SchemaMismatch { table: str, detail: str }
    Database(sql.Error)
}

/// A UTC instant as a column value: nanoseconds since the epoch (ruling P47). `sql.Table`
/// refuses a `std.time.Timestamp` field, and neither type is Vein's, so models use this.
@derive(Copy, Eq, Show)
pub struct Time { pub ns: i64 }
pub fn Time.from_timestamp(t: std.time.Timestamp) -> Time
pub fn Time.to_timestamp(t: Time) -> std.time.Timestamp
pub fn Time.now() -> Time needs { std.sys.Clock }
impl sql.ToVal for Time
impl sql.FromVal for Time
impl sql.Param for Time

pub struct ModelAttrs {
    pub timestamps: bool = true        // created_at, updated_at, both `Time`
    pub lock: bool = false             // lock_version
    pub unique: str = ""               // "index_name:field,index_name:field"
}
/// Row metadata beyond `sql.Table`. Requires `Self: sql.Table + sql.Row`.
@deriver(vein.record.derive_model, attrs: vein.record.ModelAttrs,
         outputs: ["default", "fn {T}.all", "fn {T}.require"])
// Ruling P76: the probe passed; `fn {T}.all` and `fn {T}.require` are derived.
//
// Rulings from the wave 2a final review:
// - W2-34: `Time.from_val` also reads a canonical decimal `.Text`, so a TEXT-typed column never
//   makes rows unreadable. `check_schema` cannot see `Model` bounds, so the generator owns the
//   `@sql.Table(sql_type: "BIGINT")` attribute on `Time` fields; the deriver does not refuse a
//   missing one.
// - W2-35: `migrate` detects a pending migration older than the newest applied one and fails
//   `SchemaMismatch { table: "schema_migrations", detail: "migration <v> is older than the newest
//   applied" }` with the version named; `migrate` and `pending` say so.
// - W2-36: `lock_version` is BIGINT on PostgreSQL; `Column.Integer` stays INTEGER.
pub trait Model {
    fn id(x: Self) -> i64
    fn has_timestamps() -> bool
    fn has_lock() -> bool
    fn lock_version(x: Self) -> i64
    fn unique_field(index: str) -> Option<str>
}

// Unique violations (ruling P74): `sql.Error.UniqueViolation` names no index. `create` and `patch`
// turn one into `Invalid` with `Taken`: with one declared unique index (`ModelAttrs.unique`), on its
// field; with several, on each declared field whose value already exists (one indexed lookup per
// field); with none found, `Database(.UniqueViolation)`. A composite index blames only its named field.

/// The insert shape of a model: column names and values.
@deriver(vein.record.derive_draft)
pub trait Draft {
    fn columns() -> Vec<str>
    fn values(x: Self) -> Vec<sql.Val> fails { sql.Error }
}

pub fn create<T: Model + sql.Table + sql.Row, D: Draft + vein.model.Validate>(move draft: D) -> T
    needs { sql.Db, std.sys.Clock } fails { Error }
pub fn patch<T: Model + sql.Table + sql.Row, P: sql.Patch + vein.model.Validate>(row: T, move changes: P) -> T
    needs { sql.Db, std.sys.Clock } fails { Error }
pub fn destroy<T: Model + sql.Table>(row: T) needs { sql.Db } fails { Error }
pub fn require<T: Model + sql.Table + sql.Row>(id: i64) -> T needs { sql.Db } fails { Error }
pub fn touch<T: Model + sql.Table>(id: i64) needs { sql.Db, std.sys.Clock } fails { Error }
/// Atomic `SET column = column + by`.
pub fn increment<T: Model + sql.Table>(id: i64, column: sql.Col<i64>, by: i64) needs { sql.Db } fails { Error }

/// An immutable description of a query over `T`.
pub struct Relation<T> { priv ... }
pub fn all<T: sql.Table>() -> Relation<T>
pub fn Relation.filter<T>(move r: Relation<T>, move condition: sql.Query) -> Relation<T>
pub fn Relation.order<T>(move r: Relation<T>, move by: sql.Query) -> Relation<T>
pub fn Relation.limit<T>(move r: Relation<T>, n: u64) -> Relation<T>
pub fn Relation.offset<T>(move r: Relation<T>, n: u64) -> Relation<T>
pub fn Relation.joins<T>(move r: Relation<T>, move clause: sql.Query) -> Relation<T>
pub fn Relation.select_columns<T>(move r: Relation<T>, move columns: sql.Query) -> Relation<T>
pub fn Relation.group<T>(move r: Relation<T>, move by: sql.Query) -> Relation<T>
pub fn Relation.distinct<T>(move r: Relation<T>) -> Relation<T>
pub fn Relation.lock<T>(move r: Relation<T>) -> Relation<T>
pub fn Relation.none<T>(move r: Relation<T>) -> Relation<T>
pub fn Relation.to_query<T: sql.Table>(r: Relation<T>) -> sql.Query

pub fn Relation.load<T: sql.Table + sql.Row>(r: Relation<T>) -> Vec<T> needs { sql.Db } fails { Error }
/// With no order, orders by the primary key ascending (ruling P75).
pub fn Relation.first<T: sql.Table + sql.Row>(r: Relation<T>) -> Option<T> needs { sql.Db } fails { Error }
pub fn Relation.count<T: sql.Table>(r: Relation<T>) -> i64 needs { sql.Db } fails { Error }
pub fn Relation.exists<T: sql.Table>(r: Relation<T>) -> bool needs { sql.Db } fails { Error }
pub fn Relation.ids<T: sql.Table>(r: Relation<T>) -> Vec<i64> needs { sql.Db } fails { Error }
pub fn Relation.pluck<T: sql.Table, C: sql.FromVal>(r: Relation<T>, column: sql.Col<C>) -> Vec<C> needs { sql.Db } fails { Error }
pub fn Relation.sum<T: sql.Table>(r: Relation<T>, column: sql.Col<i64>) -> i64 needs { sql.Db } fails { Error }
pub fn Relation.min<T: sql.Table, C: sql.FromVal>(r: Relation<T>, column: sql.Col<C>) -> Option<C> needs { sql.Db } fails { Error }
pub fn Relation.max<T: sql.Table, C: sql.FromVal>(r: Relation<T>, column: sql.Col<C>) -> Option<C> needs { sql.Db } fails { Error }
pub fn Relation.average<T: sql.Table>(r: Relation<T>, column: sql.Col<i64>) -> Option<f64> needs { sql.Db } fails { Error }
pub fn Relation.each_batch<T: sql.Table + sql.Row>(r: Relation<T>, size: u64, each: [T] -> () from { each } fails E)
    needs { sql.Db } fails { Error, E }
pub fn Relation.update_all<T: sql.Table>(r: Relation<T>, move set: sql.Query) -> u64 needs { sql.Db } fails { Error }
pub fn Relation.delete_all<T: sql.Table>(r: Relation<T>) -> u64 needs { sql.Db } fails { Error }

// Associations
pub fn belongs_to<T: Model + sql.Table + sql.Row>(id: i64) -> T needs { sql.Db } fails { Error }
pub fn has_many<C: sql.Table>(foreign_key: sql.Col<i64>, id: i64) -> Relation<C>
pub fn has_one<C: sql.Table + sql.Row>(foreign_key: sql.Col<i64>, id: i64) -> Option<C> needs { sql.Db } fails { Error }
pub fn preload<C: sql.Table + sql.Row>(foreign_key: sql.Col<i64>, parent_ids: [i64]) -> std.SecureMap<i64, Vec<C>>
    needs { sql.Db, std.sys.Random } fails { Error }

// Migrations
pub struct Migration { pub version: i64, pub name: str, priv ops: Vec<Op> }
pub fn Migration.new(version: i64, name: str) -> Migration
pub fn Migration.create_table(move m: Migration, name: str, define: (mut Table) -> ()) -> Migration
pub fn Migration.drop_table(move m: Migration, name: str) -> Migration
pub fn Migration.add_column(move m: Migration, table: str, name: str, kind: Column, options: ColumnOptions = ColumnOptions {}) -> Migration
pub fn Migration.remove_column(move m: Migration, table: str, name: str, kind: Column) -> Migration
pub fn Migration.rename_column(move m: Migration, table: str, from: str, to: str) -> Migration
pub fn Migration.change_column_null(move m: Migration, table: str, name: str, null: bool) -> Migration
pub fn Migration.add_index(move m: Migration, table: str, columns: [str], options: IndexOptions = IndexOptions {}) -> Migration
pub fn Migration.remove_index(move m: Migration, table: str, columns: [str]) -> Migration
pub fn Migration.add_reference(move m: Migration, table: str, to: str, options: ReferenceOptions = ReferenceOptions {}) -> Migration
pub fn Migration.execute(move m: Migration, up: str, down: str) -> Migration
pub fn Migration.up_sql(m: Migration, dialect: sql.Dialect) -> str fails { Error }
pub fn Migration.down_sql(m: Migration, dialect: sql.Dialect) -> str fails { Error }

@derive(Copy, Eq, Show)
pub enum Column { Text, Integer, BigInt, Real, Decimal { precision: u8, scale: u8 }, Boolean, Timestamp, Date, Bytes, Json, Uuid }
pub struct ColumnOptions { pub null: bool = true, pub default_expr: str = "", pub unique: bool = false }
pub struct IndexOptions { pub unique: bool = false, pub name: str = "" }
@derive(Copy)
pub struct ReferenceOptions { pub null: bool = false, pub on_delete: OnDelete = .Restrict, pub index: bool = true }
@derive(Copy, Eq, Show) pub enum OnDelete { Restrict, Cascade, SetNull }
/// The columns of a table being created, filled by `create_table`'s block.
pub struct Table { priv ... }
pub fn Table.column(mut t: Table, name: str, kind: Column, options: ColumnOptions = ColumnOptions {})
pub fn Table.text(mut t: Table, name: str, options: ColumnOptions = ColumnOptions {})
pub fn Table.integer(mut t: Table, name: str, options: ColumnOptions = ColumnOptions {})
pub fn Table.boolean(mut t: Table, name: str, options: ColumnOptions = ColumnOptions {})
pub fn Table.timestamp(mut t: Table, name: str, options: ColumnOptions = ColumnOptions {})
pub fn Table.references(mut t: Table, to: str, options: ReferenceOptions = ReferenceOptions {})
pub fn Table.timestamps(mut t: Table)          // created_at, updated_at
pub fn Table.lock_version(mut t: Table)

pub fn migrate(migrations: [Migration]) -> u64 needs { sql.Db } fails { Error }
pub fn rollback(migrations: [Migration], steps: u64) -> u64 needs { sql.Db } fails { Error }
pub fn pending(migrations: [Migration]) -> Vec<i64> needs { sql.Db } fails { Error }
pub fn structure() -> str needs { sql.Db } fails { Error }              // sorted schema snapshot
pub fn check_schema<T: sql.Table>() needs { sql.Db } fails { Error }

// Extras (wave 3)
pub struct Sealed { priv bytes: Vec<u8> }
pub fn Sealed.seal(purpose: str, plain: [u8]) -> Sealed needs { vein.crypto.Keys }
pub fn Sealed.open(s: Sealed, purpose: str) -> Vec<u8> needs { vein.crypto.Keys } fails { vein.crypto.Error }
pub fn signed_id<T: Model + vein.model.Named>(row: T, purpose: str, options: vein.crypto.SignOptions = vein.crypto.SignOptions {}) -> str needs { vein.crypto.Keys }
pub fn require_signed<T: Model + sql.Table + sql.Row + vein.model.Named>(token: str, purpose: str) -> T
    needs { sql.Db, vein.crypto.Keys, std.sys.Clock } fails { Error }
```

`vein.record` has no `http` dependency and no `http.Status` impl (design F15, F16).
Generator-written companions per model (ordinary source, not derived): `T.create(move draft)`,
`T.patch(row, move changes)`, `T.destroy(row)`, scopes, and association accessors.

## 12. `vein.web`

```blood
namespace vein.web

pub enum Error { BadParams { issues: Vec<str> }, Forbidden, TooLarge, CookieOverflow }
impl http.Status for Error                           // 400, 403, 413, 500 in that order
// A failed CSRF check is not an `Error`: `Visit.refusal` answers it with 422 (design 9.8).

pub struct Config {
    pub hosts: Vec<str> = []                         // allowed Host values; empty allows any
    pub force_tls: bool = false
    pub trusted_proxies: Vec<str> = []
    pub session_cookie: str = "_session"
    pub session_ttl: std.time.Duration = std.time.seconds(1_209_600)   // 14 days
    pub csrf_exempt_prefixes: Vec<str> = []
    pub filter_parameters: Vec<str> = ["password", "token", "secret", "key", "email"]
    pub public_dir: str = "public"
    pub compress: bool = true
    pub content_security_policy: str = "default-src 'self'; script-src 'self' 'nonce-{nonce}'"
    pub locale_sources: Vec<LocaleSource> = [.Param, .Cookie, .Header]
    pub available_locales: Vec<str> = ["en"]
    pub sessions: bool = true                        // false in API-only apps: no session, flash or CSRF
    pub cors: Option<http.CorsConfig> = .None        // cross-origin rules; set in API-only apps
    pub json_errors: bool = false                    // always answer errors as JSON (API-only apps)
    pub diagnostics: bool = false                    // detailed error pages (development)
    pub query_budget: u64 = 1_000_000                // per-request query limit; small in development and test
    pub params: ParamLimits = ParamLimits {}         // parameter tree limits (ruling P50)
    pub drain: std.time.Duration = std.time.seconds(5)
}
@derive(Copy, Eq, Show) pub enum LocaleSource { Path, Param, Cookie, Header }

@derive(Copy, Eq, Show)
pub enum Format { Html, Json, TurboStream, Markdown, Text, Other }

// Request-scoped services. Each has its own layer over the visit's state: one layer cannot
// answer two services that share an op name (`get`, `set`, `remove`), ledger WP-02 Task 8b.
pub service Session {
    fn id() -> str
    fn get(key: str) -> Option<str>
    fn set(key: str, move value: str)
    fn remove(key: str) -> Option<str>
    fn reset()
}
pub service Flash {
    fn set(kind: str, move message: str)             // visible on the next request
    fn now(kind: str, move message: str)             // visible on this request only
    fn messages() -> Vec<(str, str)>
}
pub service Cookies {
    fn get(name: str) -> Option<str>
    fn set(name: str, move value: str, options: http.CookieOptions)
    fn set_signed(name: str, move value: str, options: http.CookieOptions)
    fn get_signed(name: str) -> Option<str>
    fn set_encrypted(name: str, move value: str, options: http.CookieOptions)
    fn get_encrypted(name: str) -> Option<str>
    fn remove(name: str)
}
pub service Csrf {
    fn token() -> str
    fn nonce() -> str
}
pub service Current {
    fn request_id() -> str
    fn remote_addr() -> str
    fn method() -> http.Method
    fn path() -> str
    fn host() -> str
    fn format() -> Format
    fn is_secure() -> bool
    fn header(name: str) -> Option<str>
    fn diagnostics() -> bool
    /// The parameter limits of this app (`Config.params`); `params` reads them (ruling P65).
    fn param_limits() -> ParamLimits
}

/// One request's state. Opened before dispatch, closed by `finish`.
pub linear struct Visit { priv state: Shared<Mutex<Visit.State>> }
pub struct Visit.State { priv ... }
pub fn Visit.open(req: http.Request, config: Config) -> Visit
    needs { vein.crypto.Keys, std.sys.Clock, std.sys.Random, SessionStore }
pub fn Visit.share(v: Visit) -> Shared<Mutex<Visit.State>>
/// A response to send instead of dispatching: a failed CSRF check answers 422 (design 9.8).
pub fn Visit.refusal(v: Visit) -> Option<http.Response>
pub fn Visit.locale(v: Visit) -> vein.i18n.Tag
// The live layers, one per service, each over the same `Visit.share()` handle.
pub layer Session.Live(move state: Shared<Mutex<Visit.State>>): Session
pub layer Flash.Live(move state: Shared<Mutex<Visit.State>>): Flash
pub layer Cookies.Live(move state: Shared<Mutex<Visit.State>>): Cookies
pub layer Csrf.Live(move state: Shared<Mutex<Visit.State>>): Csrf
pub layer Current.Live(move state: Shared<Mutex<Visit.State>>): Current
/// A visit with no request behind it, for unit tests of controller layers: one per service.
pub layer Session.Memory: Session
pub layer Flash.Memory: Flash
pub layer Cookies.Memory: Cookies
pub layer Csrf.Memory: Csrf
pub layer Current.Memory: Current

pub service SessionStore {
    fn load(id: str) -> Option<Vec<u8>>
    fn save(id: str, data: [u8], ttl: std.time.Duration)
    fn remove(id: str)
}
pub layer SessionStore.Cookie: SessionStore                 // data lives in the cookie itself
pub layer SessionStore.Cache: SessionStore needs { vein.cache.Store }

// The pipeline, called from the app's Site.Web layer in this order.
/// Registers `/` and `/*path` for GET, POST, PUT, PATCH, DELETE and OPTIONS (HEAD follows GET).
pub fn catch_all(mut b: http.RouterBuilder) fails { http.RouteConflict }
/// Host check, TLS redirect, cross-origin preflight, static files, method override. `Some` is a
/// response to send now. `finish` adds the cross-origin headers to every other response.
pub fn before_routing(mut req: http.Request, config: Config) -> Option<http.Response>
    needs { std.sys.Fs, std.sys.Clock, vein.assets.Manifest }
/// Cookies, security headers, error pages, ETag, compression, the request log record.
pub fn finish(move visit: Visit, move reply: http.Response, config: Config) -> http.Response
    needs { vein.crypto.Keys, std.sys.Clock, std.sys.Fs, std.Log, SessionStore }
/// The tail of the pipeline for a reply `before_routing` returned (ruling W2-32): the security
/// headers (nosniff, Referrer-Policy, X-Frame-Options, X-Request-Id, HSTS when secure and
/// `force_tls`, a CSP for HTML with the nonce source removed) and one `vein.web.request` log
/// record. No cookies, no session, no error page.
/// `std.sys.Random` draws a fresh request id when the client sent none that passes the rule.
pub fn finish_early(req: http.Request, move reply: http.Response, config: Config) -> http.Response
    needs { std.sys.Clock, std.sys.Random, std.Log }
// Rulings from the wave 2a final review:
// - W2-23: `finish` also fills a bare 409 (the bridge answers `Stale` with an empty HTML body): JSON
//   code `conflict`, else `<public_dir>/409.html`, else the built-in page.
// - W2-31: `serve` logs `Warn` at start when `force_tls` is on and `trusted_proxies` is empty (every
//   request would redirect); health probes must come through the proxy.
// - W2-38: the visit's replies get `Cache-Control: private, no-cache` when they set none; a body
//   over `max_bytes` is refused 413 by `Visit.refusal` before the CSRF 422.
// - Immutable assets (W2-22): a file whose last path segment is `<stem>-<16 lowercase hex>[.<ext>]`
//   under `assets/` gets the one-year immutable `Cache-Control`; nested folders and extensionless
//   names match too.

// The names the pipeline, the view helpers and the test browser share (ruling P80).
pub const CSRF_FIELD: str = "authenticity_token"
pub const CSRF_HEADER: str = "X-CSRF-Token"
pub const METHOD_FIELD: str = "_method"

// Parameters
pub struct Upload { pub filename: str, pub content_type: str, pub bytes: Vec<u8> }
@derive(Copy)
pub struct ParamLimits { pub max_depth: u64 = 8, pub max_keys: u64 = 1_000, pub max_bytes: u64 = 8_388_608 }
@deriver(vein.web.derive_params)
pub trait Params { fn decode(tree: ParamTree, path: str, mut issues: Vec<str>) -> Self }
pub struct ParamTree { priv ... }
pub fn params<T: Params>(req: http.Request) -> T needs { Current } fails { http.Answered }          // 400 on issues
pub fn params_at<T: Params>(req: http.Request, root: str) -> T needs { Current } fails { http.Answered }

// Responses
pub fn html(status: u16, move body: html.Html) -> http.Response
pub fn redirect(to: str, status: u16 = 303) -> http.Response needs { Current }     // same-site only
pub fn redirect_to_host(to: str, allowed_hosts: [str], status: u16 = 303) -> http.Response fails { Error }
pub fn halt(move reply: http.Response) -> http.Answered                             // for `fail vein.web.halt(...)`
pub fn fresh(etag: str, modified: Option<std.time.Timestamp>) -> Option<http.Response> needs { Current }
pub fn rate_limit(key: str, limit: u64, per: std.time.Duration) needs { vein.cache.Store, Current } fails { http.Answered }
/// A file from under `root`, with ranges and conditional requests, over upstream's
/// `http.serve_file`; refuses traversal.
pub fn send_file(root: str, relative: str, req: http.Request) -> http.Response needs { std.sys.Fs }

/// Run the server for the provided root `http.Exchange`, honouring signals (ruling S4).
/// `workers` above 1: that many processes binding the port with SO_REUSEPORT (one process takes
/// every connection on macOS; Linux spread unmeasured until WP-23, ruling P41).
pub struct ServeOptions {
    pub addr: str = "127.0.0.1"
    pub port: u16 = 3000
    pub workers: u64 = 1
    /// Ruling P81: set by a parent on each child. A process with `worker` set binds with
    /// `SO_REUSEPORT` and starts nothing.
    pub worker: Option<u64> = .None
    /// The arguments a parent passes to each child, followed by `--worker <n>`. A process with
    /// `workers` above 1 and no `worker` starts each child as its own binary with these.
    pub worker_args: Vec<str> = []
}
pub fn serve(options: ServeOptions, config: Config)
    needs { http.Exchange, http.Ticker, http.SseHub,
            std.sys.Net, std.sys.Poll, std.sys.Clock, std.sys.Signals, std.sys.Process, std.Log }
    fails { std.sys.IoError, http.RouteConflict }

// `vein routes [--openapi]` (WP-2A, Task 2); the generated `main` calls them with `Site.Http.contract()` (`Site.contract()` before Blood 0.0.23, ruling U4).
/// One line per endpoint, `METHOD  PATH  operation`, columns padded and separated by two spaces,
/// sorted by path then method name (bytes). The operation is its own name: upstream drops a
/// mounted service's name when it flattens the contract (WP-2A-routes note).
pub fn routes_text(contract: http.ApiContract) -> str
/// `http.ApiContract.openapi`'s JSON with `info.title` and `info.version` set.
pub fn routes_openapi(contract: http.ApiContract, title: str, version: str) -> str
```

`serve` cannot see the environment (`vein.web` does not depend on the kernel; ruling P70). It logs
its address at `Info`, and at `Warn` when `config.diagnostics` is on and the address is not
loopback; the generated `main` logs the environment. Upstream gives an app no peer address
(ruling P78, `plans/upstream.md`): with `trusted_proxies` empty, forwarded headers are ignored,
`Current.remote_addr()` is `""` and the scheme is `http`; with it non-empty, `X-Forwarded-For` is
read right to left skipping trusted entries and `X-Forwarded-Proto` is believed. Method override
reads `_method` (`METHOD_FIELD`) from a POST body, URL-encoded or multipart, within the parameter
limits (ruling P77).

Private to the package (ruling P67; `visit.blood`, written by WP-22, called by WP-23): `Origin
{ remote_addr, host, is_secure }` with `origin_of(req, config) -> Origin`, and `Closed` (the
`Set-Cookie` values, the overflow flag and size, request id, nonce, method, path, query, remote
address, format, scheme, `Origin` header, `If-None-Match`, `Accept-Encoding` and the open time) with
`close_visit(move visit, config) -> Closed needs { vein.crypto.Keys, std.sys.Clock, SessionStore }`.
All fields are `priv`: another file of the namespace reads them.

`serve` runs upstream's `BoundServer.run_on_signals` with `http.WorkerLane.None` and
`http.PipeLane.None`. The root is an `http.Exchange` because an `http.App` cannot hold a stream
open (ruling S4). `main` provides `http.Exchange.FromApp`, `http.Ticker.None` and
`http.SseHub.None` in an app without live updates, and `Site.Root`, `Site.Tick` and
`http.SseHub.Memory(...)` in an app with them (design 7). Each process has its own hub; the
cable's `PubSub` carries messages between processes.

`Visit` is a companion family: `Visit` the state handle and `Visit.State` its data. Its layers
are one per request-scoped service (`Session.Live` ... `Current.Live`, and `.Memory` doubles),
because one layer cannot answer `Session`, `Flash` and `Cookies` together (they share `get`,
`set` and `remove`; refused with `duplicate_definition`). The composition root provides all
five live layers, `Session.Live(visit.share()), Flash.Live(visit.share()), ...`; a `bundle`
cannot carry the argument (ruling S6a).

### `vein.web.record` (the bridge)

```blood
namespace vein.web.record

/// The response for an action's outcome. On failure: logs the error with the request id and
/// answers NotFound 404, Invalid 422, Stale 409, anything else 500, as HTML or JSON by the
/// request's format; a diagnostic page when `Current.diagnostics()`.
pub fn reply(move outcome: Result<http.Response, vein.record.Error>) -> http.Response
    needs { std.Log, vein.web.Current }
```

## 13. `vein.view`

Since wave 2d (ruling H10), every markup value is `html.Html`; nothing else in the seams changed.
Attributes stay `(str, str)` pairs and URLs stay `str`, checked by `vein.html.is_safe_url` (P79)
and Vein's position rules. Helpers build markup with `vein.html"..."`. They neither take nor use
upstream's `html.Attrs`, `html.attr`, `html.Url` or `html.Buffer`, whose attribute policy is looser
than Vein's.

```blood
namespace vein.view

/// What a layout needs from the request and from the view it wraps.
pub struct Page {
    pub title: str = ""
    pub path: str = ""
    pub csrf_token: str = ""
    pub nonce: str = ""
    pub flash: Vec<(str, str)> = []
    priv slots: Vec<(str, html.Html)>
}
pub fn Page.new() -> Page                                                  // mailers and jobs
pub fn Page.current() -> Page needs { vein.web.Csrf, vein.web.Flash, vein.web.Current }
pub fn Page.fill(mut p: Page, slot: str, move body: html.Html)
pub fn Page.slot(p: Page, slot: str) -> html.Html

pub fn tag(name: str, attrs: [(str, str)], move body: html.Html) -> html.Html
pub fn void_tag(name: str, attrs: [(str, str)]) -> html.Html
// `tag` and `void_tag` refuse the URL lists `srcset`, `imagesrcset` and `ping` (they cannot judge
// a list with `is_safe_url`); write them in a template, where the builder checks every URL.
pub fn link_to(label: str, href: str, attrs: Vec<(str, str)> = []) -> html.Html
pub fn button_to(label: str, action: str, method: http.Method, page: Page) -> html.Html
pub fn image_tag(logical: str, attrs: Vec<(str, str)> = []) -> html.Html needs { vein.assets.Manifest }
pub fn stylesheet_link_tag(logical: str) -> html.Html needs { vein.assets.Manifest }
pub fn javascript_importmap_tags(page: Page) -> html.Html needs { vein.assets.Manifest }
pub fn csrf_meta_tags(page: Page) -> html.Html
pub fn meta_tag(name: str, content: str) -> html.Html                  // both values escaped (P69)
pub fn dom_id<T: vein.model.Named>(id: i64, prefix: str = "") -> str

pub struct Form { priv ... }
pub fn Form.new<T: vein.model.Fields + vein.model.Named>(page: Page, model: T, errors: vein.model.Errors) -> Form
pub fn Form.open(f: Form, action: str, method: http.Method, attrs: Vec<(str, str)> = []) -> html.Html
pub fn Form.close(f: Form) -> html.Html
pub fn Form.label(f: Form, field: str) -> html.Html needs { vein.i18n.Catalog, vein.i18n.Locale, std.Log }
pub fn Form.text_field(f: Form, field: str, attrs: Vec<(str, str)> = []) -> html.Html
pub fn Form.text_area(f: Form, field: str, attrs: Vec<(str, str)> = []) -> html.Html
pub fn Form.check_box(f: Form, field: str) -> html.Html
pub fn Form.select(f: Form, field: str, choices: [(str, str)]) -> html.Html
pub fn Form.hidden_field(f: Form, field: str) -> html.Html
pub fn Form.file_field(f: Form, field: str) -> html.Html
/// Never prefilled from the model (ruling P69).
pub fn Form.password_field(f: Form, field: str, attrs: Vec<(str, str)> = []) -> html.Html
pub fn Form.submit(f: Form, label: str = "") -> html.Html needs { vein.i18n.Catalog, vein.i18n.Locale, std.Log }
pub fn Form.errors(f: Form) -> html.Html needs { vein.i18n.Catalog, vein.i18n.Locale, std.Log }

pub fn error_messages(errors: vein.model.Errors) -> Vec<str> needs { vein.i18n.Catalog, vein.i18n.Locale, std.Log }
pub fn simple_format(text: str) -> html.Html  // escaped; U+0000 written as U+FFFD, as a vein.html text hole does (W2D-4)
pub fn truncate(text: str, length: u64, omission: str = "...") -> str
pub fn pluralize(count: i64, singular: str) -> str
pub fn number_with_delimiter(n: i64) -> str needs { vein.i18n.Catalog, vein.i18n.Locale }
pub fn number_to_currency(amount: decimal.Decimal) -> str needs { vein.i18n.Catalog, vein.i18n.Locale }
pub fn number_to_human_size(bytes: u64) -> str
pub fn time_ago_in_words(t: std.time.Timestamp) -> str needs { std.sys.Clock, vein.i18n.Catalog, vein.i18n.Locale, std.Log }
/// `t` in the current zone, written by the locale's `format` (ruling P69).
pub fn l(t: std.time.Timestamp, format: str = "default") -> str needs { vein.zone.Zone, vein.i18n.Catalog, vein.i18n.Locale }
pub fn sanitize(markup: str) -> html.Html  // parameter renamed in wave 2d so it does not shadow the `html` package
pub fn markdown(text: str) -> html.Html
pub fn cached(key: str, ttl: std.time.Duration, body: () -> html.Html from { body } fails E) -> html.Html
    needs { vein.cache.Store } fails E
```

## 14. `vein.cache`

```blood
namespace vein.cache

/// `key_prefix` is Rails' `namespace`, which is a keyword in Blood (WP-02 ruling).
pub struct Config { pub max_entries: u64 = 10_000, pub key_prefix: str = "" }

/// A byte cache. Operations never fail the caller: a backend error is logged and reads as a miss.
/// WP-36 decides which `Store.Memory` guarantees are seam-level (for example a non-numeric value
/// counting as 0 and saturating arithmetic in `increment`) and which are only that layer's.
pub service Store {
    fn read(key: str) -> Option<Vec<u8>>
    fn write(key: str, value: [u8], ttl: Option<std.time.Duration>)
    fn remove(key: str) -> bool
    /// Atomic add; creates the key at `by` when absent.
    fn increment(key: str, by: i64, ttl: Option<std.time.Duration>) -> i64
    fn clear()
}
pub layer Store.Memory(config: Config): Store needs { std.sys.Clock }
pub layer Store.Null: Store
// vein.cache.db:    pub layer vein.cache.Store.Db: vein.cache.Store needs { sql.Db, std.sys.Clock, std.Log }
// vein.cache.redis: pub layer vein.cache.Store.Redis(config: vein.cache.redis.Config): vein.cache.Store needs { ... }
// vein.cache.redis.Config { pub url: std.Redacted<str> = std.Redacted.new("redis://127.0.0.1:6379"), pub prefix: str = "vein:cache:" }

pub fn fetch<T: bind.Pack>(key: str, ttl: Option<std.time.Duration>, compute: () -> T from { compute } fails E) -> T
    needs { Store } fails E
pub fn read_as<T: bind.Pack>(key: str) -> Option<T> needs { Store }
pub fn write_as<T: bind.Pack>(key: str, value: T, ttl: Option<std.time.Duration>) needs { Store }
```

`vein.cache.db` also exposes `schema_sql(dialect: sql.Dialect) -> str`. It has no `Config`, because
`Store.Db` takes no argument (WP-02 ruling).

## 15. `vein.assets`

```blood
namespace vein.assets

pub enum Error { Io(std.sys.IoError), BadManifest, BadImportmap { at: u64 } }

pub shareable service Manifest {
    /// The served path for a logical name ("app.css" -> "/assets/app-3f2a9c1e.css").
    fn path(logical: str) -> Option<str>
    /// The bytes and content type for a served path, when this layer holds them itself.
    fn bytes(served: str) -> Option<(Vec<u8>, str)>
    fn importmap_json() -> str
    fn preloads() -> Vec<str>
}
pub layer Manifest.Dev(root: str): Manifest needs { std.sys.Fs }
pub layer Manifest.Live(move table: Table): Manifest
pub layer Manifest.Embedded(table: Vec<Embedded>): Manifest            // W2-21: a slice cannot be a shareable layer's state on 0.0.22 and 0.0.23
pub struct Table { priv ... }
pub struct Embedded { pub logical: str, pub served: str, pub content_type: str, pub bytes: Vec<u8> }
pub fn Table.load(public_dir: str) -> Table needs { std.sys.Fs } fails { Error }

@derive(Copy) pub struct Built { pub files: u64, pub bytes: u64 }
pub fn build(source_dir: str, public_dir: str, importmap_path: str) -> Built needs { std.sys.Fs } fails { Error }
pub fn clean(public_dir: str, keep: u64) needs { std.sys.Fs } fails { Error }
/// Blood source declaring a `Vec<Embedded>` table (`pub fn embedded()`) for `Manifest.Embedded`.
pub fn embed_source(public_dir: str, r#namespace: str) -> str needs { std.sys.Fs } fails { Error }
```

File digests are plain SHA-256, which the crypto rule allows outside `vein.crypto`.

## 16. `vein.turbo`

```blood
namespace vein.turbo

@derive(Copy, Eq, Show)
pub enum Action { Append, Prepend, Replace, Update, Remove, Before, After, Refresh }

/// `attrs` is a `Vec`: a defaulted slice parameter is refused at each call that omits it (WP-02 ruling).
pub fn frame(id: str, move body: html.Html, attrs: Vec<(str, str)> = []) -> html.Html
pub fn stream(action: Action, target: str, move body: html.Html) -> html.Html
pub fn respond(streams: [html.Html]) -> http.Response
/// The Turbo stream-source tag for a signed SSE URL.
pub fn stream_from(name: str) -> html.Html needs { vein.crypto.Keys }
pub fn broadcast(name: str, move stream: html.Html) needs { vein.cable.PubSub } fails { vein.cable.Error }
/// The frame id from the `Turbo-Frame` request header, when present.
pub fn is_frame_request() -> Option<str> needs { vein.web.Current }
```

## 17. `vein.mail`

```blood
namespace vein.mail

pub enum Error { BadAddress { text: str }, Rejected { code: u16 }, Transport, Timeout, TooLarge }

@derive(std.Json) pub struct Address { pub email: str, pub name: str = "" }
pub fn Address.parse(text: str) -> Address fails { Error }

@derive(std.Json)
pub struct Message {
    pub from: Address
    pub to: Vec<Address>
    pub cc: Vec<Address> = []
    pub bcc: Vec<Address> = []
    pub reply_to: Option<Address> = .None
    pub subject: str
    pub text: Option<str> = .None
    pub html: Option<str> = .None                 // rendered markup, from `html.Html.into_str`
    pub attachments: Vec<Attachment> = []
    pub headers: Vec<Header> = []
}
@derive(std.Json) pub struct Header { pub name: str, pub value: str }
@derive(std.Json) pub struct Attachment { pub filename: str, pub content_type: str, pub bytes: Vec<u8>, pub inline: bool = false }
pub fn Message.with_html(move m: Message, move body: html.Html) -> Message
pub fn Message.encode(m: Message, message_id: str, date: std.time.Timestamp) -> Vec<u8> fails { Error }

pub service Delivery { fn deliver(message: Message) fails { Error } }
pub layer Delivery.File(dir: str): Delivery needs { std.sys.Fs, std.sys.Clock, std.sys.Random }
pub layer Delivery.Log: Delivery needs { std.Log }
pub layer Delivery.Null: Delivery
pub layer Delivery.Memory: Delivery, Delivery.MemoryControl
pub service Delivery.MemoryControl { fn sent() -> Vec<Message>; fn clear() }
// vein.mail.smtp: pub layer vein.mail.Delivery.Smtp(config: vein.mail.smtp.Config): vein.mail.Delivery
//                   needs { std.sys.Net, std.sys.Dns, std.sys.Poll, std.sys.Clock, std.sys.Random, std.sys.TlsRoots }
// vein.mail.smtp.Config { pub host: str, pub port: u16 = 587, pub implicit_tls: bool = false,
//     pub username: str = "", pub password: std.Redacted<str> = std.Redacted.new(""),
//     pub timeout: std.time.Duration = std.time.seconds(30) }

pub fn deliver(move message: Message) needs { Delivery, std.Log } fails { Error }
```

## 18. `vein.job`

```blood
namespace vein.job

pub enum Error { Database(sql.Error), Encoding, LeaseLost, Timeout, Failed { message: str } }

@derive(Copy, Eq, Hash, Show) pub struct Id { priv raw: i64 }
/// P58 carries a job id as text; another package cannot read the private field (ruling P68).
pub fn Id.parse(text: str) -> Id fails { Error }
pub fn Id.to_i64(id: Id) -> i64

pub struct Options {
    pub queue: str = "default"
    pub priority: i32 = 0
    pub run_at: Option<std.time.Timestamp> = .None
    pub key: Option<str> = .None                    // de-duplication key
    pub max_attempts: u32 = 5
}

/// A stored job: the JSON of the app's job enum plus scheduling facts.
pub struct Envelope { pub payload: str, pub options: Options }

/// Proof of a live claim. `token` is the fencing token.
@derive(Copy, Eq, Show) pub struct Claim { pub id: Id, pub token: i64 }
pub struct Claimed { pub claim: Claim, pub payload: str, pub attempt: u32, pub cursor: Option<Vec<u8>> }

pub service Queue {
    fn push(move job: Envelope) -> Option<Id> fails { Error }           // None when `key` already queued
    /// Atomically claim the next ready job on `queues`, leased for `lease`.
    fn claim(queues: [str], lease: std.time.Duration) -> Option<Claimed> fails { Error }
    fn complete(claim: Claim) fails { Error }                           // LeaseLost on a stale token
    fn retry(claim: Claim, after: std.time.Duration, reason: str) fails { Error }
    fn discard(claim: Claim, reason: str) fails { Error }
    fn extend(claim: Claim, lease: std.time.Duration) fails { Error }
    fn checkpoint(claim: Claim, cursor: [u8]) fails { Error }
}
pub layer Queue.Db: Queue needs { sql.Db }
pub layer Queue.Memory: Queue, Queue.MemoryControl
pub layer Queue.Null: Queue      // push and claim answer None; operations on a claim fail LeaseLost
pub service Queue.MemoryControl { fn pending() -> Vec<Envelope>; fn clear() }

pub fn enqueue<J: std.Json>(job: J, options: Options = Options {}) -> Option<Id> needs { Queue, std.Log } fails { Error }

pub struct WorkerConfig {
    pub queues: Vec<str> = ["default"]
    pub lease: std.time.Duration = std.time.seconds(300)
    pub poll: std.time.Duration = std.time.seconds(1)
    pub shutdown: std.time.Duration = std.time.seconds(25)
}
/// Claim and run jobs one at a time until signalled. `run` is the app's `Jobs.run`. A failing job
/// is retried first (ruling W2-15), and then its failure `E` ends `work`; `work` also returns on a
/// queue error (`Error`). The caller restarts it: the generated `jobs work` does, with back-off
/// for `Error.Database`.
pub fn work<J: std.Json>(config: WorkerConfig, run: (move J, mut Steps) -> () from { run } fails E)
    needs { Queue, std.sys.Clock, std.sys.Signals, std.Log } fails { Error, E }

/// Claims one job on `queues` and runs it; false when there was none (ruling P82). A failure of
/// `run` retries the job first, then passes through (ruling W2-15). `work` loops over it and a
/// failure of `run`, after the retry is recorded, ends `work`; the caller restarts it.
/// `vein.testing.run_jobs` loops it until false. `Steps` has private fields, so only this package
/// can build the value `run` takes.
pub fn perform_next<J: std.Json>(queues: [str], lease: std.time.Duration, run: (move J, mut Steps) -> () from { run } fails E) -> bool
    needs { Queue, std.sys.Clock, std.Log } fails { Error, E }

/// Resumable steps inside one job (continuations).
pub struct Steps { priv ... }
pub fn Steps.run(mut s: Steps, name: str, body: (mut Cursor) -> () from { body } fails E) needs { Queue } fails { Error, E }
pub struct Cursor { priv ... }
pub fn Cursor.position(c: Cursor) -> Option<i64>
pub fn Cursor.advance(mut c: Cursor, position: i64) needs { Queue } fails { Error }

pub struct Recurring { pub name: str, pub cron: str, pub payload: str, pub options: Options }
pub fn schedule(tasks: [Recurring]) needs { Queue, std.sys.Clock, std.sys.Signals, std.Log } fails { Error }

pub fn schema_sql(dialect: sql.Dialect) -> str
```

Guarantees, stated exactly: at-least-once execution; no ordering guarantee between jobs beyond
priority then id among ready jobs on one queue; a job runs under at most one valid claim at a
time, enforced by the fencing token; a job enqueued inside a transaction on the same database
is visible if and only if that transaction commits. Several worker processes over one database
are the scaling path (design C23; ruling S4 ran two over one SQLite file with the one-statement
claim: 1,000 rows, each claimed exactly once).

## 19. `vein.storage`

```blood
namespace vein.storage

pub enum Error { NotFound, Io, TooLarge, Integrity, Unavailable { tool: str }, Timeout, Database(sql.Error), Signature(vein.crypto.Error) }
impl http.Status for Error

pub service Blobs {
    fn put(key: str, data: [u8], content_type: str) fails { Error }
    fn get(key: str) -> Vec<u8> fails { Error }
    fn get_range(key: str, from: u64, to: u64) -> Vec<u8> fails { Error }
    fn remove(key: str) fails { Error }
    fn exists(key: str) -> bool fails { Error }
    /// A URL the client can fetch directly, when the backend has one.
    fn url(key: str, expires_in: std.time.Duration) -> Option<str> fails { Error }
}
pub layer Blobs.Disk(root: str): Blobs needs { std.sys.Fs }
pub layer Blobs.Memory: Blobs
// vein.storage.s3: pub layer vein.storage.Blobs.S3(config: vein.storage.s3.Config): vein.storage.Blobs needs { http.Client, vein.crypto.Keys, std.sys.Clock }
// vein.storage.s3.Config { pub endpoint: str, pub signing_region: str = "us-east-1", pub bucket: str,
//     pub access_key_id: str, pub secret_access_key: std.Redacted<str>, pub path_style: bool = false }

@derive(sql.Table, Eq, Show)
@sql.Table(name: "vein_blobs")
pub struct Blob { pub id: i64, pub key: str, pub filename: str, pub content_type: str, pub byte_size: i64, pub checksum: str, pub created_at: i64 }   // created_at: ns since the epoch, as std.time.Timestamp.ns

pub fn store(filename: str, content_type: str, data: [u8]) -> Blob needs { Blobs, sql.Db, std.sys.Clock, vein.crypto.Keys } fails { Error }
pub fn attach(record: str, record_id: i64, name: str, blob: Blob) needs { sql.Db, std.sys.Clock } fails { Error }
pub fn attached(record: str, record_id: i64, name: str) -> Vec<Blob> needs { sql.Db } fails { Error }
pub fn detach(record: str, record_id: i64, name: str) needs { sql.Db } fails { Error }
pub fn purge(blob: Blob) needs { Blobs, sql.Db } fails { Error }
pub fn signed_path(blob: Blob, expires_in: std.time.Duration) -> str needs { vein.crypto.Keys }

pub struct Variant { pub width: u32 = 0, pub height: u32 = 0, pub fit: Fit = .Limit, pub format: str = "" }
@derive(Copy, Eq, Show) pub enum Fit { Limit, Fill, Pad }
pub fn variant(blob: Blob, spec: Variant) -> Blob needs { Blobs, sql.Db, std.sys.Clock, vein.crypto.Keys } fails { Error }

pub service Previewer { fn still(data: [u8], content_type: str) -> Vec<u8> fails { Error } }
pub layer Previewer.Tools: Previewer needs { std.sys.Process, std.sys.Fs, std.sys.Clock }
pub layer Previewer.None: Previewer

/// The `@derive(http.Api)` service that serves blobs by signed path; the app mounts it.
pub service Files { ... }                         // frozen as `pub service Files {}`; operations in WP-31
pub fn schema_sql(dialect: sql.Dialect) -> str
```

## 20. `vein.cable`

```blood
namespace vein.cable

@derive(Copy) pub enum Error { Closed, Backend, TooLarge, Signature(vein.crypto.Error) }

pub service PubSub {
    fn publish(topic: str, payload: [u8]) fails { Error }
    /// Messages on `topic` after `cursor`, appended to `out`; returns the new cursor. Never waits.
    fn poll(topic: str, cursor: u64, mut out: Vec<Vec<u8>>) -> u64 fails { Error }
    /// The cursor a new subscriber starts from.
    fn head(topic: str) -> u64 fails { Error }
}
pub layer PubSub.Memory: PubSub
pub layer PubSub.Db: PubSub needs { sql.Db, std.sys.Clock }
// vein.cable.pg / vein.cable.redis add PubSub.Pg(config: vein.cable.pg.Config) and PubSub.Redis(config: vein.cable.redis.Config)
// vein.cable.pg.Config { pub channel: str = "vein_cable" }
// vein.cable.redis.Config { pub url: std.Redacted<str> = std.Redacted.new("redis://127.0.0.1:6379"), pub prefix: str = "vein:cable:" }
//   (`url` may embed a password; ruling P33)

// The cable's part of the app's root `http.Exchange` (`Site.Root`, design 7; ruling S4).
/// Registers the stream routes on the root exchange's router.
pub fn routes(mut b: http.RouterBuilder) fails { http.RouteConflict }
/// The outcome for a stream route: an SSE stream subscribed in `http.SseHub`; `None` otherwise.
pub fn answer(meta: http.RequestMeta, req: http.Request) -> Option<http.Outcome>
    needs { http.SseHub, vein.crypto.Keys }
/// Forgets the subscriptions of a stream that closed (from `Exchange.on_close`).
pub fn forget(meta: http.RequestMeta) needs { http.SseHub }
/// The read position of each listened topic, kept by the app's `Site.Tick` between pumps.
pub struct Cursors { priv ... }
pub fn Cursors.new() -> Cursors
pub fn signed_stream(name: str) -> str needs { vein.crypto.Keys }
/// Called from the server tick (`http.Ticker.on_tick`): move new messages for listened topics to
/// connected clients through `http.SseHub`. Never waits.
pub fn pump(mut cursors: Cursors) needs { PubSub, http.SseHub, std.Log }
pub fn schema_sql(dialect: sql.Dialect) -> str
```

Guarantees: best-effort fan-out; a subscriber that reconnects resumes from its cursor within the
retention window (`PubSub.Db`), otherwise it starts from now. No delivery guarantee to a
disconnected client beyond that window.

The streams are not a mounted `@derive(http.Api)` service: an `http.App` answers with a buffered
response and cannot hold a stream open (ruling S4). The WebSocket endpoint (wave 3) uses the
same root: `Outcome.Upgrade` answers `101` and `Exchange.on_upgrade` hands the detached
connection to the cable.

## 21. `vein.testing`

```blood
namespace vein.testing

pub struct Browser { priv jar: http.CookieJar, priv last: Option<Reply> }
/// What the browser got back.
pub struct Reply { pub status: u16, pub body: str, priv headers: ... }
/// The jar's hashing key comes from `std.sys.Random`, as upstream `http.CookieJar.new` needs (ruling P36).
pub fn Browser.new() -> Browser needs { std.sys.Random } fails { std.sys.IoError }
pub fn Browser.get(mut b: Browser, target: str) -> Reply needs { http.App, std.sys.Clock }
pub fn Browser.post(mut b: Browser, target: str, form: [(str, str)]) -> Reply needs { http.App, std.sys.Clock }
/// Fill and submit the form matching `form_css` on the last reply, including its hidden fields.
pub fn Browser.submit(mut b: Browser, form_css: str, fields: [(str, str)]) -> Reply needs { http.App, std.sys.Clock }
pub fn Browser.follow(mut b: Browser) -> Reply needs { http.App, std.sys.Clock }
pub fn Reply.header(r: Reply, name: str) -> Option<str>
pub fn Reply.redirect(r: Reply) -> Option<str>

pub struct Selection { priv ... }
pub fn select(reply: Reply, css: str) -> Selection
pub fn Selection.count(s: Selection) -> u64
pub fn Selection.text(s: Selection) -> str
pub fn Selection.attr(s: Selection, name: str) -> Option<str>

pub fn run_jobs<J: std.Json>(run: (move J, mut vein.job.Steps) -> () from { run } fails E) -> u64
    needs { vein.job.Queue, vein.job.Queue.MemoryControl, std.sys.Clock, std.Log } fails { vein.job.Error, E }   // W2-30
pub fn sent() -> Vec<vein.mail.Message> needs { vein.mail.Delivery.MemoryControl }
```

Each app defines its own test wiring as a documented `provide` list. It is not a bundle
(no `TestStack`): a bundle cannot name a layer with arguments
(spike S6a, ledger ruling S6a). The per-test database is upstream's `sql.sqlite.MemoryWith`
given the app's migrations.

## 22. `vein.gen`

```blood
namespace vein.gen

pub enum Error { BadName { name: str }, BadField { text: str }, AnchorMissing { path: str, anchor: str }, Conflict { path: str } }

pub struct File { pub path: str, pub contents: str, pub executable: bool = false }
pub struct Edit { pub path: str, pub anchor: str, pub insert: str }
pub struct Plan { pub files: Vec<File>, pub edits: Vec<Edit>, pub notes: Vec<str> }

pub struct Field { pub name: str, pub kind: str, pub nullable: bool, pub references: Option<str> }
pub fn Field.parse(text: str) -> Field fails { Error }          // "title:str", "author:references", "bio:str?"

pub struct AppSpec { pub name: str, pub database: Database, pub api_only: bool, pub vein_source: Source }
@derive(Copy, Eq, Show) pub enum Database { Sqlite, Postgresql }

// Ruling P85: where a generated app finds Vein.
pub const VEIN_REPOSITORY: str = "https://github.com/igbanam/vein.git"
pub const VEIN_VERSION: str = "0.3.0"         // wave 2d (H3); 0.2.0 before
pub const VEIN_TOOLCHAIN: str = "0.0.23"      // the workspace pin; generated manifests, Dockerfile, `vein about`
@derive(Eq, Show) pub enum Pin { Tag { name: str }, Rev { id: str } }
@derive(Eq, Show) pub enum Source { Workspace, Git { url: str, pin: Pin }, Local { dir: str, rev: str } }
pub fn Source.default() -> Source            // Git { url: VEIN_REPOSITORY, pin: Tag { name: "v${VEIN_VERSION}" } }
priv fn check_source(source: Source) fails { Error }   // app() calls it first

// Ruling P87: the contracts 1 graph and the grants derived from it.
@derive(Eq, Show) pub struct PackageRow { pub name: str, pub caps: Vec<str>, pub deps: Vec<str> }
pub fn package_graph() -> Vec<PackageRow>    // public only for tools/vein-check's equality test
priv fn grants_for(direct: [str]) -> Vec<(Vec<str>, Vec<str>)>

pub fn app(spec: AppSpec) -> Plan fails { Error }
pub fn model(app: str, name: str, fields: [Field], version: i64) -> Plan fails { Error }
pub fn controller(app: str, name: str, actions: [str]) -> Plan fails { Error }
pub fn resource(app: str, name: str, fields: [Field], version: i64, api_only: bool = false) -> Plan fails { Error }     // model + routes, no views
pub fn scaffold(app: str, name: str, fields: [Field], version: i64, api_only: bool = false) -> Plan fails { Error }
pub fn migration(app: str, name: str, version: i64) -> Plan fails { Error }
pub fn job(app: str, name: str) -> Plan fails { Error }
pub fn mailer(app: str, name: str, actions: [str]) -> Plan fails { Error }
pub fn channel(app: str, name: str) -> Plan fails { Error }
pub fn authentication(app: str, version: i64) -> Plan fails { Error }

/// Apply one edit to a file's text: insert before the anchor line, once.
pub fn apply_edit(text: str, edit: Edit) -> str fails { Error }
```

Everything here is pure. The `vein` binary supplies the clock (for migration versions) and does
all file I/O.

**Sources (ruling P85).** `Git` writes, for every Vein package the app depends on,
`Dep { name, source: .Git { url, tag: <name> | rev: <id>, path: "pkg/vein/<x>" }, caps }` and a
`Grant` per package from `grants_for`. `Workspace` (the app is a member of the Vein workspace, as
`examples/blog` is) writes name-only `Dep`s and no grants. `Local` (contributors: unpushed commits)
writes `.Git { url: "file://<dir>", rev, path }` and the same grants; `blood` reads it only with
`BLOOD_PKG_ALLOW_LOCAL=1` (P86). `app` refuses, with `BadName { name: <the value> }` and before
anything else: a tag outside `[A-Za-z0-9._-]{1,64}`; a rev that is not 40 lowercase hex digits; a
dir containing `"`, `\` or a control byte, or not starting with `/`; a url that is not `https://`
followed by at least one byte, with the same character rules.

**Grants (ruling P87).** Blood 0.0.22 and 0.0.23 ask for one `Grant` per package an app reaches only
indirectly and that has capabilities, along any path from a direct dependency; a grant whose path
ends at a direct dependency is refused ("a direct dependency's authority stays on its Dep edge").
`grants_for(direct)` walks the roots in the order given, each breadth first; the first path to reach
a package names it. Output is sorted by path, caps sorted by name. For `["vein.web", "http"]` it
answers the nine grants `blood pkg add` prints (`plans/upstream.md`, F-P85).

**Markup (wave 2d, ruling H12).** A full app's `package.blood` lists
`Dep { name: "html", source: .Blood }`, with no grant because `html` has no capabilities. Its
views return `html.Html`, and its layout template takes `content: html.Html`. Generated views
write through `vein.html` (section 27), never a bare `html"..."`. An `--api` app gets no `html`
dependency. `package_graph()` adds `html` to the rows section 1 gives it.

**`api_only` (ruling P91).** The `vein` tool passes `true` to `resource` and `scaffold` when the
app's `package.blood` has no `vein.view` dependency: JSON actions only, no templates.

**`veincli` (ruling P93).** The tool's seam is
`pub fn veincli.run(args: Vec<str>) -> u8 needs { std.sys.Fs, std.sys.Env, std.sys.Process, std.sys.Stdio, std.sys.Clock, std.sys.Random }`
(args without the program name; 0 success, 1 failure, 2 usage error). `veincli.main` only
provides `std.sys.Host` and calls it; a host package (design 9.16, "Installing `vein`") does the
same, because only a root package's `main` may provide `std.sys.Host`.

## 23. Anchors in generated apps

| File | Anchor comment | Inserted by |
|---|---|---|
| `app/site.blood` | `// vein:mounts` | controller, resource, scaffold (a mount operation) |
| `app/site.blood` | `// vein:mount-impls` | controller, resource, scaffold (its implementation) |
| `app/site.blood` | `// vein:controllers` | controller, resource, scaffold (the layer in the request `provide`) |
| `app/site.blood` | `// vein:site-needs` | controller, resource, scaffold (the service in `Site.Live`'s `needs`) |
| `app/jobs.blood` | `// vein:jobs`, `// vein:job-arms` | job, mailer |
| `app/mailers/previews.blood` | `// vein:previews` | mailer |
| `db/migrations.blood` | `// vein:migrations` | model, resource, scaffold, migration |
| `main.blood` | `// vein:layers` | generators that add an app-lifetime service |
| `package.blood` | `// vein:deps`, `// vein:grants` | generators that add a package |

## 24. Log targets

Records go through upstream's `log` package (P89); a generated `main` provides `log.Stderr`, with
format `.Json` in Production (JSON lines) and `.Auto` otherwise (W2B-10). `route` on
`vein.web.request` and `vein.error` is empty today (hand-off WP-23).

| Target | Level | Fields |
|---|---|---|
| `vein.web.request` | Info | `method`, `path`, `route`, `status`, `duration_ms`, `request_id`, `params` (filtered); also written by `finish_early` for early replies (W2-32) |
| `vein.record.query` | Debug | `sql`, `duration_ms`, `rows` |
| `vein.job.enqueue` | Info | `job`, `queue`, `id`, `run_at` |
| `vein.job.perform` | Info | `job`, `queue`, `id`, `attempt`, `duration_ms`, `outcome` |
| `vein.mail.deliver` | Info | `to_count`, `subject`, `transport`, `outcome` |
| `vein.cache` | Debug | `op`, `key`, `hit` |
| `vein.storage` | Info | `op`, `key`, `bytes` |
| `vein.cable` | Debug | `op`, `topic`, `count` |
| `vein.i18n.missing` | Warn | `locale`, `key` |
| `vein.error` | Error | `request_id`, `error`, `route`; `size` for `CookieOverflow` (WP-23b) |
| `vein.web.serve` | Info, Warn, Error | `addr`, `port`, `worker` (0 for one process); worker start, exit and wait failures (WP-23b) |

Recipient addresses, parameter values matching the filter list, and secrets never appear in
any field.

## 25. Upstream APIs Vein relies on

WP-02 turns this list into an inventory test that names each symbol, so a toolchain upgrade
that removes one fails to compile. The same list, as data, is what `tools/vein-upstream`
records signatures for (design section 10.8). All were checked for presence in the 0.0.22
packages, and again in the 0.0.23 packages (wave 2c baseline: 0 missing; wave 2d re-recorded it with the `html` row: 527 symbols, 0 missing). The exact symbol paths are `vein_upstream.symbols()` (`tools/vein-upstream/symbols.blood`);
`tools/vein-inventory/inventory.blood` names each in compiling Blood.

| Package | Used |
|---|---|
| `http` | `@derive(http.Api)` with `get`/`post`/`put`/`patch`/`delete`, `mount`, `form`, `request`, and the `public: true` route argument; `At`, `Request`, `RequestHead`, `Response` constructors (`text`, `json`, `bytes`, `empty`, `status`), `Answered`, `Status`, `Method`; `RouterBuilder`, `Router`, `dispatch`, `call`, `serve_with`, `serve_on_signals`; `serve_file`, `check_conditions`; `Cookie`, `CookieOptions`, `CookieJar`, `Form.parse`; `SseHub`, `SseWriter`, `ws_encode_frame`, `ws_decode_frame`; `Client` (S3 only); supporting types the inventory names to call the above: `Query`, `ServeOptions`, `WireRequest`, `Precondition`, `SseFrame`, `WsDecoded`, `OpenedResponse`, `ClientError`, `ClientRequest`, `CompletedBody`, `TickAction`, `BoundServer`, `WorkerLane`, `PipeLane`, `SseHubConfig`; `App`, `Body`, `CorsConfig`, `RouteConflict`; the server's root `Exchange`, `Exchange.FromApp`, `Ticker`, `RequestMeta`, `Outcome`, `BoundServer.run_on_signals`, `SseHub.Memory` (Task 12, ruling P40) |
| `sql` | `Db`, the `sql"..."` string (`sql.begin`), `Query` and clause helpers (`where_clause`, `and_all`, `eq`, `order_by`, `order`), `Val`, `Col`, `Dialect`; `Table`, `Row`, `Patch`, `Params` derives; `tx`, `tx_write`, `InTx`; `QueryBudget`, `SlowLog`, `Recorder`; `migrate` and `Migration`; `insert_many`, `load_many_with_key`, `patch_one`; the column-value traits `ToVal`, `FromVal`, `Param` (`vein.record.Time` implements all three); `sql.sqlite.Memory`, `MemoryWith`, `Open`; `sql.pg.Open`; supporting types `FieldPatch` (`sql.FieldPatch<T>`, four states: `std.FieldPatch`'s three and `.Default`), `Error`, `QueryBuilder`, `sqlite.MemoryOptions`, `sqlite.OpenOptions`, `pg.PoolConfig` |
| `config` | `Loader`, `Snapshot`, `@derive(config.Config)` (`toml` is reached through `Loader.with_toml_*`; no `toml` symbol is named); supporting type `config.Error`; `vein`'s settings layer: `Issue`, `IssueKind`, `Origin` (`file`, `env`), `Location` (`new`), `dotenv.parse`, `dotenv.Entry`, `Error.new`, `Error.push`, `Error.is_empty`, and the `Loader` and `Snapshot` operations the settings layer calls (`Loader.new`, `with_snapshot`, `with_toml_str`, `finish`, `Snapshot.from_pairs`, `new`, `get_str`) |
| `toml` | `parse`, `Value`, `Entry`, `Error` (`vein`'s settings file) |
| `std` | `Log`, `SecureMap`, `Redacted`, `FieldPatch` (`std.FieldPatch<T>`, three states; a different type from `sql.FieldPatch`, both checked with `blood show` at 0.0.22 and 0.0.23), `Json`, `bind.Pack`, `cli.Command`, `cli.parse`, `cli.parse_bytes`, `compress.gzip` and `compress.zstd` (`compress`, `decompress`), `log` (`Level`, `Field`, `SpanContext`, `SpanOpen`, `SpanStatus`), `os.args`, `sync.Shared`, `sync.Mutex`; supporting types `path.OsPath`, `bytes.Bytes`, `cli.Usage`, `compress.gzip.Error`, `compress.zstd.Error` |
| `std.sys` | services (`Fs`, `Env`, `Clock`, `Random`, `Net`, `Poll`, `Signals`, `Process`, `Stdio`, whose operation `eprintln` is recorded in the `Stdio` signature), the layers `sys.MemFs` and `sys.Host`; supporting types `sys.DirEntry`, `sys.Stat`, `sys.EnvEntryBytes`, `sys.IoKind` (`message`), `sys.write_text`, `Malformed`, `Overflow`, `sys.IoError`, `sys.SignalWatcher`, `sys.Dns`, `sys.TlsRoots`, `os.Fd` |
| `std.crypto` | `hkdf_sha256_extract`, `hkdf_sha256_expand`, `hmac_sha256`, `aes_gcm_seal`, `aes_gcm_open`, `argon2id`, `sha256`, `md5`, `ct_eq`, `crypto.Secret` (`new`, `from_mut`, `expose_bytes`, `wipe`); supporting types `crypto.SipKey`, `crypto.HkdfError`, `crypto.AeadError`, `crypto.Argon2Error` |
| `std.time` | `Timestamp`, `Duration`, `seconds`, and the calendar API Vein calls: `Date`, `DateTime`, `TimeOfDay`, `Weekday`, `Hour`, `Minute`, `date`, `utc`, `weekday`, `add`, `nanos`, `parse_rfc3339`, `format_civil`, `add_months_checked`, `add_days_checked`, `days_from_civil`, `wall_ns` |
| `std.enc` | `base64_str`, `base64_decode_vec`, `base64_decode_vec_with`, `Base64`, `Base64Mode`, `hex_decode`, `hex_str`, `hex_32`, `hex_nibble`, `hex_digit_lower`, `hex_digit_upper`, `push_hex`, `is_lower_hex_byte` |
| `std.meta` | the deriver API behind `vein.model`: `Schema`, `Def`, `Ty`, `Expr`, `Pat`, `ImplFn`, `DerivePlan`, `Refused`, `Field`, `FieldInit`, `PatField`, `MatchArm`, `Builder`, `CallArg`, `DefInfo`, `AttrArg`, `DefShape`, `ExprNode`, `PatNode`, `TyNode`, `ListItem`, `Scalar`, `OverflowMode`, `BinOp`, and `def_info`, `def_attrs`, `builder`, `emit`, `str_lit`, `u64_lit`, `attr_str`, `attr_bool`, `attr_int`, `attr_fn`, `has_attr`, `declared_use`, `instance_item`, `ty_node`, `named_ty`, `param`, `field_expr`, `local`, `push_expr`, `push_pat`, `push_ty`, `bind_pat`, `str_pat`, `wild_pat`, `arm`, `match_expr`, `block_stmts`, `fn_call`, `inout_arg`, `read_arg`, `enum_unit`, `bin`, `if_expr`, `let_expr`, `unit` |
| `time` | `TimeZone`, `load_system`, `TzError` (supporting); `vein.zone`: `is_valid_zone_name`, `DEFAULT_ZONEINFO_DIR`, `TimeZone.utc`, `fixed`, `parse`, `date_time_at`, `resolve_local`, `offset_at`, `LocalResolve`, `ZoneInfo` |
| `regex`, `decimal` | `regex.Matcher` (section 10), `decimal.Decimal` (section 13); `vein.model`: `Matcher.compile`, `Matcher.matches`, `CompileOptions`, `Refused` |
| `yaml` | `parse`, `Doc` (`root_id`, `kind`, `first_child`, `next_child`, `resolve`, `as_str`, `scalar_style`), `NodeId`, `NodeKind`, `ScalarStyle`, `Error` (`vein.i18n`) |
| `cache`, `bind` | `cache.Cache` (`new`, `get_at`, `put_at`, `put_with_ttl`, `remove_at`, `clear`, `with_get_mut_at`), `Config`, `MAX_ENTRIES`, `Error`; `bind.reader`, `finished`, `Reader`, `TooLarge` (`vein.cache`) |
| `http` (wave 2a) | `vein.web`: `Cookie.get`, `Cookie.format`, `SameSite`, `request_header`, `Request.header`, `method`, `path`, `query`, `body_bytes`, `head`, `cors_preflight`, `FileOptions`, `Response.with_header`, `with_added_header`, `header`, `parse_date`, `parse_ip`, `Ip`, `LOOPBACK`, `ServerConfig`, `ServerHandle` (`port`, `release`), `BoundServer.bind`, `WorkerLane.None`, `PipeLane.None`; `vein.testing`: `CookieJar.new`, `cookie_header`, `store_set_cookie`, and `Request.header` |
| `sql` (wave 2a) | `vein.record`: `column`, `frag`, `ident`, `exec`, `ColumnDef`, `Record`, `Update` (`new`, `set`, `where_eq`, `set_count`, `returning_opt`, `exec`), `load_many_chunked_with_key`; `vein.job`: `frag`, `list` |
| `std.json`, `std.Log` (wave 2a) | `json.Bad`, `json.Cursor` (`new`, `field`, `next_field`, `next_elem`, `kind`, `raw`, `as_str`, `opt_str`), `json.Field` (`key_str`), `json.Kind` (`vein.assets` reads its manifest; `vein.job` reads envelopes), `json.encode`, `json.decode` (`vein.job`, `vein.web`), `json.push_str` (`vein.web`, `vein.web.record`); `Log.log` (`vein.job`, `vein.mail`, `vein.web`, `vein.web.record`) |
| `std.sys`, `std.os`, `std.sync`, `std.time`, `std.crypto`, `std.path`, `std.meta`, `std.Redacted` (wave 2a) | `vein.web`: `sys.Signal` (`number`), `sys.spawn_io`, `IoChild` (`pid`, `try_wait`, `close_exit`), `Command`, `SpawnOptions`, `Stream`, `StdinMode`, `Exit`, `path.OsPath.from_str`, and `meta.check_target_non_linear`, `trait_call`, `quote_record`; `vein.mail.smtp`: `Net.close_quiet`, `DnsError`, `Poll.register_fd`, `SocketAddr` (`v4`, `v6`), `Ipv4Addr`/`Ipv6Addr` (`parse`), `Interest` (`of`, `with`), `InterestFlag`, `Token`, `Poller`, `PollEvent`, `IoError.is_interrupted`, `os.Fd.borrow`, `os.BorrowedFd`, `os.Timespec`, `os.EAGAIN`, `sync.Shared.try_unwrap_mutex`, `Redacted.expose`; `vein.assets`: `sys.FileKind`; `vein.job`: `time.format_rfc3339`; `vein.mail`: `time.at_offset`, `os.Errno`; `vein.view`: `time.between`; `vein.record`: `crypto.SipKey.random`, `os.Errno` |
| `tls`, `tls.io` (wave 2a) | `vein.mail.smtp`: `tls.ClientConfig`, `ServerName` (`parse`), `BadServerName`, `TrustStore` (`system`), `Error`; `tls.io.Handshake` (`client`, `drive`, `close`, `wants_write`, `borrow_fd`), `Drive`, `HandshakeError`, `Stream` (`read`, `write`, `flush`, `wants_write`, `borrow_fd`, `shutdown_write`), `Shutdown` (`close`), `Flow`, `Flush` |
| service operations (wave 2a) | Operations of the listed `std.sys` services that the signature baseline cannot record, because `blood show --sig` prints them without `pub` and `parse_signatures` keeps only `pub` lines: `Signals.open`, `wait`, `close`, `Process.kill`, `self_path`, `Net.connect`, `set_nonblocking`, `send_vectored2`, `recv_upto`, `Dns.resolve`, `Poll.open`, `wait`, `close`, `Random.bytes`, `Clock.now`, `Clock.wall`. The inventory calls each, so a removal or re-signing fails to compile; `symbols()` lists the service itself, and the table's reverse check covers the operation by prefix. Users: `vein.web` (`Signals`, `Process`), `vein.mail.smtp` (`Net`, `Dns`, `Poll`, `Random`, `Clock`), `vein.view` (`Clock.wall`) |
| `md`, `decimal` (wave 2a) | `vein.view`: `md.to_html`, `decimal.Rounding`, `Decimal.round_dp_with`, `Decimal.to_str` |
| `http`, `std.json` (wave 2b) | `vein.web` (`routes`): `http.ApiContract`, `EndpointContract`, `ApiContract.openapi`; `std.json.Value` (`parse`, `get`; `get` fails with `std.NotFound`, also used by `veincli` for `path.parent`), `json.object`, `ObjectBuilder` (`push`, `finish`) |
| `cli`, `std.sys`, `std.os`, `std.path` (wave 2b) | `veincli`: `cli.report`, `cli.Value` (`@derive(cli.Value)`); `sys.Process.run`, `sys.command`, `Output`, `Nonzero`, `OpenHow` (`CreateNew`), `Env.vars`, `Env.Fixed`, `EnvMap` (`from`, `empty`), the layers `SystemEnv` and `SystemProcess`; `path.join`, `normalize`, `parent`. `veincli` is now also a user of the listed `std.sys.Command`, `Exit`, `Stream`, `FileKind`, `Stat`, `EnvEntryBytes`, `IoKind`, `MemFs`, `path.OsPath` and `OsPath.from_str`, `std.time.Timestamp`, `utc`, `format_civil`, and `cli.Usage`. `vein-accept` (`tools/vein-accept`): `sys.IoChild` (`read_stderr_within`, `wait_within`, `abort`, `close`), `sys.temp_dir`, `os.SIGTERM`, and, as an added user, `sys.command`, `Output`, `Ipv4Addr` |
| service operations (wave 2b) | Also named by the inventory because the baseline cannot record them (printed without `pub`): `Process.run_status` and `Stdio.write_err_bytes` (user `veincli`; `std.sys.Process` and `std.sys.Stdio` are listed above) |
| `html` (wave 2d) | The markup type: `Html` (`raw_trusted`, `empty`, `concat`, `into_str`, `as_str`) — users `vein.html`, `vein.dom`, `vein.mail`, `vein.web`, `vein.web.record`, `vein.turbo`, `vein.view`; the engine behind the `vein.html` gate (section 5): `Render`, `begin`, `Interpolator` (`lit`, `val`, `finish_strict`), `Error`, `decode_entities_in`, `DecodeContext` (user `vein.html`); `escape_text`, `escape_attr` (`vein.view`); `each`, `when`, the replacements for the removed `vein.html.join` and `when` (ruling H7; named by `vein.html`'s contract tests). Upstream items Vein's tests name only to probe the gate (`Url`, `Attrs`, `attr`, `Css`, `Js`, `Style`, `Srcset`, `is_safe_url`) are not tracked: a removal fails those tests to compile, and none is part of a Vein signature |
| `schedule`, `image`, `redis`, `ratelimit`, `verify` | No symbol is named in any section yet. An implementer who needs an upstream symbol Vein does not yet track names it under "Upstream symbols" in the report: its path, its signature from `blood show --sig`, and the Vein package using it. The lead adds it to this table, to `symbols()` and to the inventory, and re-records the pinned baseline, at merge (ruling P48; `plans/wp/briefs/COMMON.md` states the same rule). |


The inventory and this table agree in both directions (ruling P43), each checked by a test in `tools/vein-upstream/symbols_tests.blood`: forward, table to inventory, "the inventory names every symbol in the table" (every `symbols()` path is named in the inventory); reverse, inventory to table, "the table lists every upstream name the inventory names" (every upstream name the inventory names is in `symbols()`, and so in a row above). A supporting type lists `vein-upstream` as its user when only the inventory needs it. A package is listed as a user only for a symbol one of its signatures names today; planned use is added by the lead, at merge, when a package first calls the symbol (ruling P48, as above). Whenever this table, `symbols()` or the inventory changes, the pinned toolchain's baseline (`plans/upstream/baseline-<pin>.json`) is re-recorded in the same merge; the test "the pinned toolchain's baseline records every tracked symbol and every fact" (`baseline_tests.blood`) fails until it is.

## 27. `vein.template`

The compiler from template files to Blood view functions (design section 9.4). Pure; used only
by the `vein` tool.

```blood
namespace vein.template

pub enum Error {
    MissingParams { path: str }
    BadHeader { path: str, line: u64 }
    Unclosed { path: str, line: u64 }
    UnsafeHole { path: str, line: u64, position: vein.html.Position }
    BadName { path: str }
}

@derive(Copy, Eq, Show)
pub enum Kind { Html, Text }           // ".html.vein" escapes and returns html.Html; ".text.vein" and ".md.vein" return str

/// One template. `path` is relative to app/views, such as "posts/show.html.vein".
pub struct Source { pub path: str, pub text: str }

/// One generated Blood file: every view function for one folder under app/views.
pub struct Unit {
    pub path: str                      // "gen/views/posts.blood"
    pub blood: str                     // the generated source, with each template's digest in a const
    pub map: str                       // line map, written beside it as "gen/views/posts.map"
}

pub fn kind_of(path: str) -> Kind fails { Error }
/// The function name for a template: "show" for show.html.vein, "welcome_text" for welcome.text.vein.
pub fn function_name(path: str) -> str fails { Error }
/// Compile every template of an app into one unit per folder. Namespace: `<app>.views.<folder>`.
pub fn compile(app: str, sources: [Source]) -> Vec<Unit> fails { Error }
/// What a template token is.
@derive(Copy, Eq, Show)
pub enum TagKind { Text, Hole, Code, Comment, Directive }
/// One token as the compiler reads it. `body`: for Text, the literal text with `<%%` read as `<%`;
/// for a tag, its body between the opener and `%>`, untrimmed. `line`: the line it starts on.
@derive(Eq, Show)
pub struct Tag { pub kind: TagKind, pub body: str, pub line: u64 }
/// The tokens of a template, read exactly as `compile` reads them (ruling W2D-5). Fails
/// `Unclosed` for a tag left open, `BadHeader` (line 0) over 1 MiB. Linear; never traps.
pub fn tags(source: Source) -> Vec<Tag> fails { Error }
/// The template path and line for a line of generated source, from a unit's map.
pub fn locate(map: str, generated_line: u64) -> Option<(str, u64)>
/// The digest written into generated source and checked by the app's freshness test.
pub fn digest(text: str) -> str
```

Template syntax, fixed by this contract: `<%@ params(...) %>` (required, first), `<%@ needs {
... } %>`, `<%@ fails { ... } %>`, `<%= expr %>`, `<% statements %>`, `<%# note %>`. A line
holding only a `<% %>` or `<%# %>` tag emits no text. The generated function calls
`vein.html.begin`, `Builder.lit`, `Builder.val` and `Builder.finish` directly. These are the
`vein.html` gate (section 5), never upstream's `html.begin` (ruling H8). An `.html.vein` function
returns `html.Html`, and a hole takes any `html.Render`. Positions, `UnsafeHole`, the line map and
the audit are unchanged by wave 2d. `vein.template` names no `html` symbol. A generated unit
does, so the app depends on `html` (section 22).

Trusted markers (ruling H20). The compiler trims a hole's or code tag's code, then, on each of
its lines, cuts a `// vein:trusted` marker and the spaces and tabs before it from the emitted
code (`strip_trusted_markers`, `scan.blood`). The marker counts only when its `//` is the last
`//` on the line (found left to right in steps of two, so in `///` it is the second `/`),
` vein:trusted` follows it and then the line end, a space or a tab, and an even number of
unescaped `"` precede it; in a tag the last line ends at `%>`. A marker without a reason is cut
too (left in place it would comment out the closing `)` of `b.val(…)`); `vein check` reads the
template itself and reports it. Line feeds are kept, so the line map does not move. Golden tests
in `golden_tests.blood` pin the strip; `vein check`'s copy of the rule is held equal to this one
by tests that compile its rows (contracts 5, "How the scan reads and matches").

## 26. `tools/vein-upstream` data

Repository tooling, not a package apps depend on. Its four tables (facts, calls, stand-ins,
symbols) are data in Blood, kept beside the tool and changed in the same commit as the design
text they mirror. A change to the facts or the symbols also re-records the pinned baseline
(section 25).

```blood
namespace vein_upstream

/// `Blocked` means the probe could not run (no package cache, no network, toolchain missing).
/// It is never read as a changed fact.
@derive(Copy, Eq, Show, std.Json)
pub enum Outcome { Passes, Refused, Blocked }

/// Where a probe's verdict comes from: locking its manifest, checking it, or running its tests.
@derive(Copy, Eq, Show, std.Json)
pub enum Stage { Lock, Check, Test }

/// A fact from design section 3 and the kept probe that demonstrates it. `diagnostic` is text
/// the tool's output must contain when the outcome is `Refused`.
pub struct Fact { pub id: str, pub probe: str, pub stage: Stage, pub outcome: Outcome, pub diagnostic: str = "" }

/// A design call and the facts it rests on.
pub struct Call { pub id: str, pub rests_on: Vec<str>, pub packages: Vec<str> }

/// Something Vein wrote only because Blood lacked it.
pub struct StandIn { pub name: str, pub package: str, pub watch: Vec<str> }

/// An upstream symbol Vein relies on and the Vein packages that use it.
pub struct Symbol { pub path: str, pub used_by: Vec<str> }

pub fn facts() -> Vec<Fact>
pub fn calls() -> Vec<Call>
pub fn stand_ins() -> Vec<StandIn>
pub fn symbols() -> Vec<Symbol>            // `priv` until the `baseline` command calls it (lint `unwired_export`)

@derive(std.Json)
pub struct ProbeResult { pub probe: str, pub outcome: Outcome, pub diagnostic: str }

/// Everything recorded about one toolchain.
@derive(std.Json)
pub struct Baseline {
    pub toolchain: str
    pub signatures: Vec<(str, str)>        // symbol path, signature text; missing symbols are absent
    pub caps: Vec<(str, str)>              // first-party package, capabilities it asks for
    pub probes: Vec<ProbeResult>
    pub guides: Vec<(str, str)>            // topic, SHA-256 of its text
    pub packages: Vec<(str, str)> = []     // Blood's own package, its description; empty when not recorded
}

@derive(Copy, Eq, Show, std.Json)
pub enum Class { Break, Capability, FactFlipped, StandInOvertaken, Convention }

@derive(std.Json)
pub struct Finding { pub class: Class, pub subject: str, pub before: str, pub after: str, pub touches: Vec<str> }

/// What `diff` answers: the findings, and one line per thing it could not compare (a tracked
/// symbol, fact or package list the older baseline never recorded).
pub struct Compared { pub findings: Vec<Finding>, pub blocked: Vec<str> }
```

Commands: `baseline`, `survey --to VERSION`, `impact`. Reports are written under
`plans/upstream/<from>-<to>/` as `survey.json` and `survey.md`. Kept probes live under
`tools/vein-upstream/probes/<name>/`, one small package each.
