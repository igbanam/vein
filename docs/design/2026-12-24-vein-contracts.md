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
| `vein.job` | `pkg/vein/job` | `.Clock, .Process` | | `sql`, `schedule`, `toml` |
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
| `vein.cache.redis` | `pkg/vein/cache/redis` | `.Clock, .Fs, .Net, .Random` | `vein.cache` | `redis`, `tls` |
| `vein.cable.pg` | `pkg/vein/cable/pg` | http set | `vein.cable` | `sql.pg`, `sql`, `tls`, `crypto` |
| `vein.cable.redis` | `pkg/vein/cable/redis` | http set | `vein.cable` | `redis`, `tls` |
| `vein.storage.s3` | `pkg/vein/storage/s3` | http set | `vein.storage`, `vein.crypto` | `http` |
| `vein.mail.smtp` | `pkg/vein/mail/smtp` | `.Clock, .Fs, .Net, .Random` | `vein.mail` | `tls`, `tls.io` |
| `vein.mailbox` | `pkg/vein/mailbox` | http set | `vein.mail`, `vein.mime`, `vein.storage`, `vein.job`, `vein.crypto` | `http`, `sql` |
| `vein.richtext` | `pkg/vein/richtext` | http set | `vein.dom`, `vein.html`, `vein.storage`, `vein.crypto` | `sql`, `html` |
| `vein.gen` | `pkg/vein/gen` | none | `vein.inflect` | |
| `vein.template` | `pkg/vein/template` | none | `vein.html` | |
| `veincli` | `apps/vein` | `.Fs, .Env, .Process, .Stdio, .Tty, .Clock, .Random` | `vein`, `vein.gen`, `vein.template`, `vein.assets`, `vein.crypto`, `vein.html`, `toml` (first-party; reads `config/ci.toml`, ruling 38a-toml) | |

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

Wave 3 (ruling W3-25): `sql.sqlite` is also an allowed test dependency of `vein.cable`,
`vein.storage` and `vein.cache.db`, with the dependency's caps `.Clock, .Fs, .Stdio`: `PubSub.Db`,
the storage tables, `vein.cache.db.Store` and the run-row de-duplication are only proved against a real
engine. The packages' own `test_caps` are the http set and `.Stdio` (`vein.cable`,
`vein.storage`; their caps plus `.Stdio`, Task 1b ruling) and `.Clock, .Fs, .Stdio`
(`vein.cache.db`). `vein.job` gains
the first-party dependency `toml` (approved list, no capabilities) for `recurring_from_toml`, so
`config/recurring.toml` is read by a pure parser in `vein.job`. `tools/vein-check/table.blood` and
`pkg/vein/gen/graph.blood` hold the same rows.

Wave 4 (ruling W4-4): `vein.mailbox` gains `vein.crypto` (it calls `vein.storage.store`, which
needs `vein.crypto.Keys`, and compares the relay's password with `vein.crypto.secure_eq`).
`vein.richtext` gains `vein.crypto` (embed references are signed with it, and `render` calls
`vein.storage.signed_path`) and loses `vein.record`: it keeps its rows with `sql` directly, as
`vein.storage` does. `sql.sqlite` is also an allowed test dependency of both, with the
dependency's caps `.Clock, .Fs, .Stdio` as in W3-25 (their own `test_caps` are the http set and
`.Stdio`): the unique key of `vein_inbound_messages`, the upsert of `vein_rich_texts` and the
attachments both write are only proved against a real engine. No capability ceiling widens.
`tools/vein-check/table.blood` and `pkg/vein/gen/graph.blood` hold the same rows.

Blood 0.0.30 (upgrade to 0.8.0, Task 1): `sql.sqlite` and its `bsqlite` ask for `.Random`, so
every `Dep` on `sql.sqlite` and the workspace grant to `bsqlite` add it. No ceiling in the table
widens (`vein.testing`, the only package with `sql.sqlite` as a normal dependency, already has the
http set); the test allowances do: `vein.job` becomes `.Clock, .Process, .Fs, .Random, .Stdio` and
`vein.cache.db` `.Clock, .Fs, .Random, .Stdio`, and the dependency's caps in the W3-25 and W4-4
allowances become `.Clock, .Fs, .Random, .Stdio`. `vein.cable.pg` gains the first-party dependency
`sql`: it names `sql.*` itself, and 0.0.26 refuses a reference to a package missing from `deps`.
`sql.pg` and `pg` now depend on `crypto` (design 5, owner 2027-01-01). The workspace grant
`sql.pg → pg` goes: `tools/vein-inventory` names `pg` directly (a `Dep`), and 0.0.30 refuses a
grant that ends at a member's direct dependency.
`tools/vein-check/table.blood` and `pkg/vein/gen/graph.blood` hold the same rows.

Blood 0.0.30 (Task 5, owner decisions O1 and O2): `sql.pg`, `redis` and `tls.io` need the
`tls.Tls` service, and `sql.pg`'s pool also `crypto.Crypto`; neither has a default layer. Each
adapter's layer names them in its `needs`, so `vein.cache.redis` and `vein.cable.redis` gain the
first-party dependency `tls` (caps `.Fs`, as `vein.mail.smtp` has), and `vein.cable.pg` gains `tls`
and `crypto` (no caps). No ceiling widens. The roots provide the layers: `tls.Unaudited` and
`crypto.Unaudited` where PostgreSQL, Redis or SMTP run (an app's `main`, `tools/vein-pg`,
`tools/vein-accept`), `tls.Disabled` where nothing needs TLS (tests that never connect, SQLite-only
apps). `tools/vein-check/table.blood` and `pkg/vein/gen/graph.blood` hold the same rows.

`html` (wave 2d, ruling H12) is Blood's first-party markup package. Its 0.0.25 manifest is
`caps: []` with no `ffi`, so adding it raises no capability ceiling and needs no grant. It is a
first-party dependency of every row that names `html.Html` or another `html` symbol:

- `vein.html` (the gate), `vein.dom`, `vein.mail`, `vein.web`, `vein.web.record`, `vein.view`
  and `vein.turbo`;
- `vein.richtext`: `render` returns `html.Html` (section 29; declared by wave 4's opening task,
  built by WP-41).

These rows keep a `vein.html` edge but get no `html` dependency:

- `vein.template` emits text and names no `html` symbol.
- `vein.assets` and `vein.testing` keep their unused `vein.html` edge.

`http` and `md` already depended on `html` before wave 2d.

`vein.gen` holds a copy of this table (ruling P87): `vein.gen.package_graph()` in
`pkg/vein/gen/graph.blood` lists every row above except `veincli`, in this order, with the
capabilities and the Vein then first-party dependencies, followed by the first-party packages'
own 0.0.30 manifests. A generated app's grants are derived from it. `tools/vein-check/graph_tests.blood`
(a test dependency of `vein_check` on `vein.gen`) holds the two equal row for row; change both
together.

Namespaces (owner decision F4, Task 20). A package declares only in its own name or under it:
every `namespace` line and every qualified item name in a package's files is the package's name
or starts with it followed by `.`. Blood 0.0.23 refuses anything else in a fetched package
("external package 'vein.mail.smtp' cannot declare anything in namespace 'vein.mail.Delivery'"),
and never checks a workspace member, so `blood check` inside Vein cannot see it. An adapter
package therefore names its layer after the service it provides, in its own namespace:
`vein.cache.db.Store`, `vein.cache.redis.Store`, `vein.mail.smtp.Delivery`,
`vein.storage.s3.Blobs`, `vein.cable.pg.PubSub` and `vein.cable.redis.PubSub`, as
`sql.sqlite.Memory` provides `sql.Db`. Inside an adapter's namespace the bare service name means
the adapter's layer, so the adapter writes its parent service in full (`vein.cache.Store.read`).
Two checks hold the rule: `vein check`'s `ForeignNamespace` reads every file under `pkg/` (tests
included; text in comments and string literals, so generator templates, is not code), and gate 8
writes an app that fetches the six adapters from the commit under test and `blood check`s a
`provide` of each.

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
    /// `--prepare`: migrate the database under the migrator lock before serving, so a deploy needs no
    /// separate migrate step (ruling W3-11). SQLite: the database's folder is made and opening it
    /// makes the file. PostgreSQL: the database must already exist (`createdb` once); `--prepare`
    /// does not create it (as built, Task 14).
    pub prepare: bool = false
    /// Internal (ruling P81): set by a parent `serve` on each worker process it starts. Declared
    /// `@cli.Command(hidden: true)`, so `--worker N` is left out of the help text.
    @cli.Command(hidden: true) pub worker: Option<u64> = .None
}
@derive(Copy, cli.Command)
pub enum DbCommand { Create, Migrate, Rollback, Seed, Reset, Check, Console }
/// `jobs work [--workers N] | schedule | relay | failed | retry ID | discard ID`; the id `all`
/// means every failed job (ruling P58). `schedule` pushes the recurring jobs of
/// `config/recurring.toml` when they are due; `relay` moves jobs from the outbox to the queue
/// (ruling W3-11).
@derive(cli.Command)
pub enum JobsCommand { Work(WorkArgs), Schedule, Relay, Failed, Retry(JobRef), Discard(JobRef) }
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

Settings lists (wave 4, WP-43a; owner OQ-2: follow Blood). `vein.settings` lays its sources over
each other in order (`[default]`, the environment's section, `.env` in development, process
variables, the credentials). Tables merge key by key. A list (a TOML array) is one value: a list
set in a later source replaces the earlier one whole, and an empty list clears it; a key a later
source sets where an earlier one held a list (a variable `<APP>_WEB__HOSTS=a,b`) replaces that
list whole; a variable naming one item (`<APP>_WEB__HOSTS__1`) still replaces that item alone.
0.5.0 merged lists item by item. What an empty list means is each setting's own: an empty
`web.hosts` accepts every host (`serve` warns of it when bound beyond loopback, contracts 12); an
empty `web.trusted_proxies` believes no forwarded header (it fails closed).

Wave 3 (ruling W3-11; PF-0: `Failed`, `Retry` and `Discard` with `all` already existed, Task 1
added `Schedule`, `Relay` and `prepare`). As built (Task 14, WP-38b), the generated `main` writes
every arm (`examples/blog` answered `jobs schedule`, `jobs relay` and `serve --prepare` with
"… is not available in this version of Vein" until Task 17 wrote them; an app made before 0.4.0
still ignores `--prepare`, release notes step 5). The generated arms:

- The app-lifetime `provide` is the one in `run`, around the whole command `match`: log,
  `vein.Secrets`, then `// vein:layers` (W3-18). `main` bundles `AppServices` (`// vein:services`) and
  `HostServices`; `db check` calls `check_times<T>()` for each model at `// vein:models`.
- `jobs schedule` reads `config/recurring.toml` with `recurring_from_toml`, decodes every payload
  as the app's `Jobs` first and refuses at start-up when one does not decode; it restarts on
  `Error.Database` with back-off.
- `jobs relay` moves the outbox of the app's database to the queue (`Queue.Db` over the
  `queue.database` setting) in a nested `provide`, 100 rows at a time with a 1 s sleep, and stops on
  `SIGTERM` or `SIGINT`, logging `Info` `stopping` with `signal` when its loop reads it. It keeps a job's own `Options.key`, else writes `vein.outbox:<id>` (35-relay-key).
- `jobs failed` prints a table (the reason cut to 80 bytes at a character boundary, control bytes
  written `?`). `jobs retry` and `jobs discard` take `all` or one id (`Id.parse`; an unknown id prints
  "no failed job <id>" and exits 1, a bad id exits 2) (PF-7).
- `serve --prepare` opens, migrates under the migrator lock and only then starts workers. On SQLite it
  first makes the database's folder. **On PostgreSQL the database must already exist**: `--prepare`
  does not create it (this amends W3-11's "create the database if missing"; `createdb` once).
  On PostgreSQL a second migrator (another `serve --prepare` or `db migrate` on the same database)
  waits for the first to finish, with no time limit: one migrator runs at a time by design, and no
  `lock_timeout` is set (wave 4, ruling L-lock-wait).
- `db check` calls `check_times` per model (W3-21).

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

/// 32 bytes of key material. Not `Show`. Linear through its `Secret` field: a holder consumes it
/// with `MasterKey.wipe` or moves it into `Keys.Live`, which wipes it as the layer is built
/// (ruling P56). The ring `Keys.Live` keeps (one 32-byte HKDF extract per key) and the per-call
/// subkeys are plain bytes for the layer's life, not wiped when it ends (wave 4, WP-43c: a stated
/// limit). The `vein` tool wipes the master key's hex text once it has written or read it
/// (`apps/vein/secrets.blood`, L-random-seam); the kernel's `master_key` does not (Task 11).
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

**Upstream items that mint markup (H13a).** The source is `blood map 'html.*' --sig` at 0.0.23; the same 86 lines at 0.0.25 (wave 3b). At 0.0.30 (2027-01-01) `blood map` prints every item qualified (`pub fn html.attr`), so the `grep 'html\.'` of the re-check matches every line of `html` itself (307); compared item by item, 0.0.30 adds only `html.parse` with its read-only `Tree`, `Node`, `ParseOptions` and `ParseError`, and `Escaper` impls on upstream's own escape markers, none of which mints a sealed value; `http` has the same three sinks, and `md` loses `Out` (its `Renderer` writes into a `Vec<u8>`).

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
| `parse` and `Tree.*` (`attr`, `children`, `find_first`, `has_attr`, `nodes`, `text_content`, `title`, `walk`), `Node`, `ParseOptions`, `ParseError` (0.0.30) | `Tree` / `str` / `u64` | harmless (reads markup; mints no sealed value) |
| `md.to_html`, `md.to_html_with`, `md.HtmlStream.render`, `md.HtmlStream.finish`, `md.Out.finish` (until 0.0.30), `md.Renderer.feed` and `md.Renderer.finish_into` (into a `Vec<u8>`, from 0.0.30) (other first-party packages, H18) | `str` / bytes | harmless (a `str` hole is escaped; making it markup needs `raw_trusted`, which is flagged; the sanitising helper is `vein.view.markdown`) |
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
- Normalisation (wave 4, WP-43c; rulings L-scan-dots and its completion): before matching, each
  code line loses its trailing `//` comment (outside strings); runs of spaces and tabs become one
  space; the space next to a `.` and before a `(` or `:` goes; a line whose first byte is then
  `.` or `{` joins the code line before it (comment and blank lines skipped), and a line ending
  with `.` is joined by the next. A finding names the first line. A `// vein:trusted <reason>`
  covers only what lies on its own physical line. The same holds in template code tags. Blood
  0.0.25 refuses `use` and `import`, so no alias can hide a path.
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
- Character literals in the code rules' reading (wave 4, WP-43c-2, part 1's re-review minor (a)):
  `apps/vein/code_lines.blood`'s `without_comment` reads a character literal (`'x'`, `'\x'`, and
  a longer escape up to its closing quote, at most 12 bytes) as one token: its quote opens no
  string, so a `'\"'` before a trailing `//` comment no longer keeps the comment, and a sink
  after it is a finding again.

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
pub struct Limits {
    pub max_bytes: u64 = 4_194_304
    pub max_depth: u64 = 256
    /// Nodes (elements, text, comments) and attributes together, the root not counted; an
    /// element and its attributes are charged before they are kept (wave 4, L-dom-limits,
    /// L-dom-items). Past it: `TooLarge`.
    pub max_nodes: u64 = 100_000
    /// Attributes on one tag, counted as written (wave 4, L-dom-limits). Past it: `TooLarge`.
    pub max_attributes: u64 = 256
}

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

// Wave 4 (ruling W4-24; `sanitize.blood`; built by WP-41, security-reviewed)
/// `sanitize` with embeds: every element named `tag` is replaced, children and all, by the markup
/// paired in `embeds` with the value of its attribute `attr`, or dropped when no pair matches.
pub fn sanitize_embeds(markup: str, policy: Policy, tag: str, attr: str, embeds: [(str, html.Html)]) -> html.Html
/// Decoded text with one `\n` between block elements; `""` when the markup is refused.
pub fn plain_text(markup: str) -> str

// Wave 5 (rulings W5-9 and L5-lint; `retag.blood`; built by WP-51, security-reviewed)
pub struct Retag { pub from_tag: str, pub from_attr: str, pub to_tag: str, pub to_attr: str }
/// Every element named `rule.from_tag` with a non-empty `rule.from_attr` becomes
/// `<to_tag to_attr="v"></to_tag>` (children dropped); one without it is removed with its
/// children; the rest is written as parsed.
pub fn retag(markup: str, rule: Retag) -> str fails { Error }
```

`retag` (wave 5, ruling W5-9) exists so that `vein.richtext.from_editor` (section 29) can turn the
editor's `<action-text-attachment sgid>` into `<vein-embed ref>` with `vein.dom`'s own parser:
renaming by splitting strings would be a second, weaker parser. The four names travel in a
`Retag` so that every call site names each string (the lead's ruling L5-lint: four or five `str`
parameters in a row draw lint's `swappable_str_params` advice, and an allowance would hide it
everywhere). `retag(markup, Retag { from_tag, from_attr, to_tag, to_attr })` parses `markup` with `parse_fragment` under the default `Limits` and
fails with its `Error` when that refuses it. Each element named `from_tag` whose `from_attr` is
present and not empty is written as `<to_tag to_attr="v"></to_tag>`, `v` being that value
(written escaped), and its children and other attributes are not written; one with the attribute
absent or empty is removed together with everything inside it. Every other node is written as
`Document.to_html` writes it: `retag` does not sanitise, and callers sanitise after (`write` does,
under its policy). Linear in the markup. No tree-builder change comes with it: the tree builder
has no table insertion modes, foster parenting or implied `tbody`, so malformed table markup sent
by hand (`<td>a<td>b`) may nest instead of closing (a stated limit; the sanitiser still applies).
Lexxy 1.0.7 writes every table element closed and `tbody` explicit (wave 5's spike,
`plans/wp/WP-5-spike.md`, finding d). A second stated limit follows from the parser too: a
hand-written `from_tag` element without a non-empty `from_attr` that is never closed holds
everything after it, so `retag` removes the rest of the body with it (Lexxy never writes one).

`sanitize_embeds` and `plain_text` (wave 4, ruling W4-24) exist because `vein.dom`'s tree walk is
private, and splitting sanitised text by hand in `vein.richtext` would be a second, weaker
sanitiser. `sanitize_embeds(markup, policy, tag, attr, embeds)` sanitises `markup` under `policy`
as `sanitize` does; an element named `tag` is not written: in its place goes the `html.Html`
paired in `embeds` with the value of its `attr` attribute, written as given (the caller made it
through the `vein.html` gate), and when no pair has that value the element goes with everything
inside it. An element named `tag` inside another is replaced once, with the outer one; nothing
inside an embed element is ever written (a `<script>` there included). Markup holding no such
element comes out exactly as `sanitize` writes it, and refused markup comes out as text, as from
`sanitize`. Guarantee: the output holds only the policy's elements and attributes and the paired
markup. `plain_text(markup)` is the decoded text of the markup with one `\n` between block
elements (and for a `br`), leaving out what `strip_tags` leaves out; `""` when `parse_fragment`
refuses the markup at the default `Limits`; its result is plain text, never markup. Both are
linear in their input (and, for `sanitize_embeds`, in the pairs and the output), and neither
fails.

What decides an embed (WP-41; ruling L-ref-attr). An element named `tag` is never written, and
neither is anything inside it, whatever the policy lists; it is not unwrapped as another element
the policy leaves out is. It is replaced only when the policy keeps `tag` and keeps `attr` with
the element's value, and a pair has exactly that value as the reader gives it: character
references decoded, and U+0000 (raw or `&#0;`) read as U+FFFD, so a pair's value holding U+FFFD is
matched by either spelling and one holding U+0000 by nothing. Of an element's repeated attributes
the first counts, and of two pairs with one value the first. `tag` and `attr` are matched whatever
their letter case. The value of `attr` is only compared and is never written. The attribute named
`attr` belongs to the embed element alone: it is written on no other element, whatever the policy
lists, so a value of `attr` can stand in the output only inside a pair's own markup. `sanitize` is
unchanged. Sanitising the output again does not return it unchanged.

What `plain_text` writes (WP-41). Block elements are those whose start tag closes an open `p`,
and `tr` and `caption`. Where text follows text across the start or end of one or more of them,
one `\n` stands between; none before the first text or after the last. A `br` writes one `\n`, in
place of a block's. Text that is only white space at such a boundary is left out; other white
space is not collapsed. Apart from white space the result holds what `strip_tags` holds.

Limits and attributes (wave 4, WP-43c; rulings L-dom-limits, L-dom-items, A-11's ruling). A
document past `max_nodes` (nodes and attributes together) or with a tag past `max_attributes`
fails `TooLarge`; `sanitize` answers that by writing the input as escaped text, and
`vein.richtext.write` fails `Markup(TooLarge)`. `sanitize` reads its own first pass with bytes,
nodes and attributes lifted (that output is bounded by what passed the first read). Measured: a
4 MiB input dense with attributes peaks at 18.9 MB to parse (refused) and 27.4 MB to sanitise
(written as text), where it was 181 MB. `sanitize` never keeps the attributes `style`, `srcdoc`,
`formaction`, `srcset`, `ping`, `form`, `formmethod`, `formtarget`, `formenctype` and
`formnovalidate`, nor any name starting `on`, whatever a policy lists (the `form*` names would
attach a stored field or button to the page's own form, or redirect its submission).
`vein.richtext`'s `held` limits take the smaller of each of the four fields and its default.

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
// Not available on generic field types such as `Option<T>` (0.0.22, 0.0.23 and 0.0.25 refuse the attribute).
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
//   applied" }` with the version named; `migrate` and `pending` say so. (Ruling R18 extends the
//   detail with what to do: "... applied (<n>): renumber it to a version above <n>".)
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
/// Runs no statement (no operation yet, or only `execute`s whose `up` is whitespace and `;`);
/// `migrate` skips it (not applied, not recorded, still pending; ruling R18).
pub fn Migration.is_empty(m: Migration) -> bool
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
/// A sealed value is stored as one bytes column (ruling W3-12). It is keyed under
/// `vein.record.sealed:<purpose>` with the purpose as associated data; `open` under another purpose
/// fails `vein.crypto.Error.BadSignature` (bytes too short: `Malformed`). Integrity covers the
/// purpose, not the row (ruling 37-sealed-row): a column writer can swap ciphertexts between rows
/// of one purpose. To bind the value to its row, seal a value that includes the row id. `from_val`
/// reads any `.Bytes` (a `NULL` or text is `Decode`); `open` decides. `Sealed` derives neither
/// `Show` nor `Eq`; a nullable sealed column is `Option<Sealed>`.
impl sql.ToVal for Sealed
impl sql.FromVal for Sealed
impl sql.Param for Sealed
/// `signed_id`'s purpose is `vein.record.signed_id:<model>:<purpose>` (the model name is
/// `vein.model.Named.singular`, so renaming a model invalidates its outstanding signed ids); the
/// payload is the id as 8 big-endian bytes. `require_signed` answers `NotFound` for every failure
/// (another purpose or model, tampered, expired, not a token, a payload that is not 8 bytes, a
/// missing row). A signed id made without an expiry lasts as long as the signing key.

// Extras added in wave 3 (ruling W3-12, P52; files under `pkg/vein/record/extras/`)
/// `enums.blood`. Type attribute keys accepted by `@vein.record.Enum(...)`: `storage` is `"text"`
/// (the variant names, snake-case through `vein.inflect.underscore`: `InReview` is `in_review`) or
/// `"integer"` (their declaration index from 0).
pub struct EnumAttrs { pub storage: str = "text" }
/// An app's payload-free enum stored in one column. The deriver also emits `sql.ToVal`,
/// `sql.FromVal` and `sql.Param` for the enum. Reading is exact: anything else, `NULL` included,
/// is `sql.Error.Decode`. The deriver refuses (`DerivePlan.Refuse`) a payload variant, an unknown
/// `storage`, an enum with no variants, and two variants whose stored text collides (ruling
/// 37-enum-dup). Blood refuses an `Items` plan without declared `outputs`, hence the two lists.
@deriver(vein.record.derive_enum, attrs: vein.record.EnumAttrs,
         outputs: ["default", "impl sql.ToVal for {T}", "impl sql.FromVal for {T}", "impl sql.Param for {T}"],
         uses: [sql.ToVal, sql.FromVal, sql.Param, sql.Val, sql.Error, std.Option, sql.QueryBuilder.push_val])
pub trait Enum {
    fn to_text(x: Self) -> str
    fn from_text(text: str) -> Option<Self>
    fn to_int(x: Self) -> i64
    fn from_int(n: i64) -> Option<Self>
}
pub fn derive_enum(s: std.meta.Schema) -> std.meta.DerivePlan
/// `bulk.blood`. Validates every draft (without normalising, as `create`; a generated
/// `T.insert_all` normalises each draft first), then inserts them in statements of at most 999
/// values, in one transaction when there is more than one statement; one invalid draft fails
/// `Invalid` and inserts nothing. A draft with no columns is `Database(.Usage)`. A unique violation
/// is `Database(.UniqueViolation)` without per-field attribution.
pub fn insert_all<T: Model + sql.Table, D: Draft + vein.model.Validate>(move drafts: Vec<D>) -> u64
    needs { sql.Db, std.sys.Clock } fails { Error }
/// As `insert_all`, but a row whose `unique_by` columns match an existing row updates it: on
/// conflict it sets every draft column outside `unique_by`, `updated_at` from the new row and
/// `lock_version` to the stored version plus one; `created_at` is kept. An empty `unique_by` is
/// `Invalid`; a `unique_by` column the draft does not write is `Database(.Usage)`. `unique_by` is a
/// program constant (names are checked as identifiers, never request data). Duplicate keys within
/// one call are the caller's to dedupe (PostgreSQL refuses a second update of one row in one
/// statement).
pub fn upsert_all<T: Model + sql.Table, D: Draft + vein.model.Validate>(move drafts: Vec<D>, unique_by: [str]) -> u64
    needs { sql.Db, std.sys.Clock } fails { Error }
/// `through.blood`. Rows of `C` linked to owner `id` through the join table `J` that holds both
/// columns: `owner_fk` names the owner, `target_fk` the row of `C`.
pub fn has_many_through<C: sql.Table, J: sql.Table>(owner_fk: sql.Col<i64>, target_fk: sql.Col<i64>, id: i64) -> Relation<C>
/// Rows of `C` whose owner is (`kind`, `id`), for an owner enum stored in two columns.
pub fn has_many_as<C: sql.Table>(owner_kind: sql.Col<str>, owner_id: sql.Col<i64>, kind: str, id: i64) -> Relation<C>
/// `times.blood` (ruling W3-21). Fails `SchemaMismatch { table, detail: "<column> stores a Time
/// but is not an integer column" }` for `created_at` and `updated_at` (models with timestamps)
/// when the database column is not integer-class. Another `Time` field is checked by
/// `check_schema` when it declares `@sql.Table(sql_type: "BIGINT")`: 0.0.23's `sql.ColumnDef`
/// carries the SQL type, not the Blood type, so it cannot name a `Time`. `<app> db check` calls it
/// per model (Task 14). It covers `created_at` and `updated_at` only: any other `Time` field in a
/// TEXT column is not reported and is refused on read (final review D2).
pub fn check_times<T: Model + sql.Table>() needs { sql.Db } fails { Error }
/// `lock()` (`Relation.lock`, `lock.blood`): renders ` FOR UPDATE` after `LIMIT`/`OFFSET` on
/// PostgreSQL (`render_select`: `r.lock && form is .Bare`) and nothing on SQLite; run it inside
/// `sql.tx_write`. PostgreSQL refuses it with `group`/`distinct`. A locked relation's aggregates
/// carry it on their inner select.
```

Wave 3 (W3-12, W3-21; PF-25). The deprecated-accessor lint is a line comment
`// vein:deprecated <reason>` directly above an accessor `fn`; `vein check` (WP-38a) reports every
call site outside `gen/` as a warning that does not fail the check (Blood 0.0.23 has no deprecation
attribute). W3-21 (WP-37): `Time.from_val` reads only integer values again, which retires W2-34's
`.Text` reading; `check_times` is the Model-aware check W2-34 asked for, and the upstream request
("a custom column type cannot declare its SQL type") is in `plans/upstream.md`. WP-37 added
recorded-SQL tests (both dialects) for `has_many_through` and `has_many_as`, and the payload-enum
refusal is a `DerivePlan.Refuse` unit test (PF-25). Every extra above is real (WP-37, merged
2026-12-26). W2-40: `migrate`'s out-of-order check runs after the migrator lock.

Wave 4 (WP-3A-a, Task 6a; rulings W4-32, W4-35, 3A-restrict, 3A-structure, 3A-grouped). Every
PostgreSQL statement of `vein.record` was run on PostgreSQL 19.0 and 15.20 by `tools/vein-pg`.
`destroy` and `Relation.delete_all`: a foreign key that refuses the delete is
`Database(.ForeignKeyViolation)` on every supported server (PostgreSQL 18 and later send SQLSTATE
23001 for an `ON DELETE RESTRICT` key, which `sql.pg` reads as `Constraint`; Vein reads it back).
`Relation.count` on a relation with `group` counts its groups: the subquery selects each group's
smallest key (`MIN(<pk>) AS vein_id`). `Relation.each_batch` on a relation with `group` walks one
row per group, the one with the smallest key, on both dialects. `Relation.group`: on PostgreSQL
`load` of whole rows grouped by a column other than the primary key is refused (42803); SQLite
answers arbitrary rows. `structure()`: on PostgreSQL the script loads into an empty schema (tables
with their keys, identity, defaults and type parameters; foreign keys after the tables; indexes
that back no constraint); views, triggers, functions and `serial` sequences are left out.
`Column.Integer` stays `INTEGER`; no int4 read needed a cast (W4-32).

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
    pub hosts: Vec<str> = []                         // allowed Host values; empty allows any (serve warns beyond loopback)
    pub force_tls: bool = false
    pub trusted_proxies: Vec<str> = []
    pub session_cookie: str = "_session"             // generated apps: `web.session_cookie`; production `__Host-<app>_session` (L-host-cookie)
    pub session_ttl: std.time.Duration = std.time.seconds(1_209_600)   // 14 days
    pub csrf_exempt_prefixes: Vec<str> = []
    pub filter_parameters: Vec<str> = ["password", "token", "secret", "key", "email"]
    pub public_dir: str = "public"
    pub compress: bool = true
    pub content_security_policy: str = "default-src 'self'; script-src 'self' 'nonce-{nonce}'; style-src 'self' 'sha256-WAyOw4V+FqDc35lQPyRADLBWbuNK8ahvYEaQIYF1+Ps='; base-uri 'self'"   // wave 4, L-csp-hash
    pub editor_images: bool = false                  // wave 5, W5-10; settings key `web.editor_images`
    pub locale_sources: Vec<LocaleSource> = [.Param, .Cookie, .Header]
    pub available_locales: Vec<str> = ["en"]
    pub sessions: bool = true                        // false in API-only apps: no session, flash or CSRF
    pub cors: Option<http.CorsConfig> = .None        // cross-origin rules; set in API-only apps
    pub json_errors: bool = false                    // always answer errors as JSON (API-only apps)
    pub diagnostics: bool = false                    // detailed error pages (development)
    pub query_budget: u64 = 1_000_000                // per-request query limit; small in development and test
    pub params: ParamLimits = ParamLimits {}         // parameter tree limits (ruling P50)
    pub drain: std.time.Duration = std.time.seconds(5)
    // `drain` is how long a stopping server finishes the requests in flight. A generated app sets it
    // from its setting `web.drain_ms` (contracts 22); `vein.web` itself reads no setting.
    /// The health probe's path (Kamal's `/up`). Matched exactly, it is exempt from the host guard
    /// and the TLS redirect and still answered with the security headers (ruling W3-26). As built
    /// (Task 16, ruling 39-up-exact): the request path as sent is compared byte for byte (the
    /// query string is not part of it: `/up?probe=1` is the probe; `/up/`, `/UP`, `/%75p`, `//up`
    /// and `/a/up` are not); an empty `health_path` exempts nothing; only steps 1 and 2 of
    /// `before_routing` are skipped (the cross-origin preflight, static files, the method override
    /// and every `finish` step still run).
    pub health_path: str = "/up"
}
/// The exact text of Turbo 8.0.23's progress-bar `<style>` (`ProgressBar.defaultCSS` evaluated;
/// 251 bytes), held to the vendored file by a `tools/vein-check` test (wave 4, L-csp-hash).
pub const TURBO_PROGRESS_BAR_CSS: str
/// Its `style-src` source, the SHA-256 of that text: an app with its own policy carries it.
pub const TURBO_PROGRESS_BAR_STYLE_SOURCE: str = "'sha256-WAyOw4V+FqDc35lQPyRADLBWbuNK8ahvYEaQIYF1+Ps='"
/// The rich-text editor's image source (wave 5, owner decision E10, ruling W5-10).
pub const EDITOR_IMG_SOURCE: str = "img-src 'self' blob:"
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
/// `Visit.open` with its own 413 limit (WP-FIX17, ruling F1-seam; wave 3 Task 21): only the 413 of
/// `Visit.refusal` reads `max_body`; the CSRF body reader, the `_method` override and `params` keep
/// `config.params.max_bytes`. `Visit.open(req, config)` is `open_within(req, config,
/// config.params.max_bytes)`. The generated full `Site.Web` opens the visit with
/// `open_within(req, config, body_limit(req, config))`: 100 MiB for `PUT /vein/files/disk/{token}`
/// (one path segment after the prefix, the shape `Site.Root` routes with its own 100 MiB plan),
/// `params.max_bytes` for every other request.
pub fn Visit.open_within(req: http.Request, config: Config, max_body: u64) -> Visit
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
/// `before_routing`'s steps in order, step 4 (static files) looking only under
/// `config.public_dir`, with no `vein.assets.Manifest` (wave 4, WP-43a; API apps call it).
pub fn before_routing_without_assets(mut req: http.Request, config: Config) -> Option<http.Response>
    needs { std.sys.Fs, std.sys.Clock }
/// Cookies, security headers, error pages, ETag, compression, the request log record.
pub fn finish(move visit: Visit, move reply: http.Response, config: Config) -> http.Response
    needs { vein.crypto.Keys, std.sys.Clock, std.sys.Fs, std.Log, SessionStore }
/// Steps 1 and 2 of `before_routing` alone (lead ruling W1): `config.hosts` not empty and the
/// host not listed → 403; `config.force_tls` and the request not secure → the HTTPS redirect
/// (301 GET/HEAD, 307 otherwise, 400 with no usable host); a request for exactly
/// `config.health_path` passes both. No preflight, no static files. For a request the app's root
/// answers itself (the cable's stream and socket): finish a refusal with `finish_early`.
pub fn guard(req: http.Request, config: Config) -> Option<http.Response>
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
//   request would redirect). The health path is exempt from the redirect (W3-26, Task 16).
// - 39-trusted-doc (Task 16): `serve` also logs one `Warn` on `vein.web.serve` at start when
//   `trusted_proxies` is not empty and the address is not loopback (field `addr`; once per
//   worker): the list is not matched against the peer (P78), so forwarded headers are trusted
//   from every peer and only the proxy may reach the address. CIDR matching is WP-43's.
// - W2-38: the visit's replies get `Cache-Control: private, no-cache` when they set none; a body
//   over `max_bytes` (or over `open_within`'s `max_body`) is refused 413 by `Visit.refusal` before
//   the CSRF 422.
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
// A body is refused past the smaller of two limits (wave 4, ruling L-params-limit-2, which replaces
// L-params-limit's 1 MiB default; audit finding C-6): the route's, which the server checks first
// (`http.Config.max_body`, 1 MiB, which `serve` keeps, unless the route's `http.RoutePolicy` raises
// `max_body`), and `max_bytes` (8 MiB unless lowered). A route that takes more than 8 MiB raises
// both, or opens the visit with `Visit.open_within`. No app changes behaviour.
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
/// `http.serve_file`; refuses traversal. Every reply but the refused-path 404 (bare) carries
/// `Content-Security-Policy: default-src 'none'; sandbox` and `nosniff` (wave 4, audit finding A-8);
/// its six inline types (`image/png`, `image/jpeg`, `image/gif`, `image/webp`, `text/plain`,
/// `application/pdf`) stay, any other is `attachment`. The type comes from the file name, so it is
/// for the app's own files; user uploads go through `vein.storage`.
pub fn send_file(root: str, relative: str, req: http.Request) -> http.Response needs { std.sys.Fs }

/// Run the server for the provided root `http.Exchange`, honouring signals (ruling S4).
/// `workers` above 1: that many processes binding the port with SO_REUSEPORT (one process takes
/// every connection on macOS; Linux spreads them: 200 new connections over 4 workers gave
/// 38 to 59 each, three runs, ruling P41 measured in Task 16). A worker that exits by itself
/// stops the others and `serve` fails `IoError` `Other { code: ESRCH }` ("No such process").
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
    /// How often, in milliseconds, the server calls `http.Ticker.on_tick`; `.None` never calls it.
    /// An app with live updates passes `.Some(100)`, so its `Site.Tick` pumps the cable into
    /// `http.SseHub` (ruling W3-3; passed to `http.ServerConfig.tick_ms` by the private
    /// `server_config_of`).
    pub tick_ms: Option<u64> = .None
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
`Current.remote_addr()` is `""` and the scheme is `http`; with it non-empty, every `X-Forwarded-For`
line is read (name in any ASCII case), joined in order, right to left skipping trusted entries, and
the scheme is the last value of the last `X-Forwarded-Proto` line (wave 4, ruling L-proxy-lines,
audit findings A-1 and A-5); more than 4,096 bytes of either's lines together reads as no address
and plain HTTP. Method override
reads `_method` (`METHOD_FIELD`) from a POST body, URL-encoded or multipart, within the parameter
limits (ruling P77).

`Site.Root` takes the site's `vein.web.Config` (`main` provides `Site.Root(web)`) and calls `guard`
for every request it handles, before the cable's stream and socket routes; a refusal is finished
by `finish_early`, so it is logged with the stream's `s` and the socket's `token` masked (final
review W1). `before_routing` calls `guard` as its first two steps.

Wave 4 (WP-43a, Task 7; rulings L-csp-hash, which REPLACES W4-36, L-hosts-empty, L-hosts-signal).

- **The default policy** is `default-src 'self'; script-src 'self' 'nonce-{nonce}'; style-src
  'self' 'sha256-WAyOw4V+FqDc35lQPyRADLBWbuNK8ahvYEaQIYF1+Ps='; base-uri 'self'`; `{nonce}` is the
  visit's nonce. It stops scripts that are not the app's files and carry no nonce, every inline
  style but Turbo's progress bar (allowed by the hash of `TURBO_PROGRESS_BAR_CSS`, never by a
  nonce), an injected `<base>`, and loads from other origins. It does not stop a form posting to
  another origin: `form-action` is a known gap, left out because apps post to other origins; an
  app that posts only to itself may add `form-action 'self'`. An app with its own
  `content_security_policy` gets no style source by itself: it must carry
  `TURBO_PROGRESS_BAR_STYLE_SOURCE` in `style-src` (and may add `base-uri 'self'`), or Turbo's
  bar is refused. An app's own inline `<style>` stays refused (add its hash, or use a file). A
  Turbo upgrade that changes the bar's CSS fails the `tools/vein-check` test that rebuilds it from
  the vendored file, until the constant and the hash are updated.
- **No `csp-nonce` meta, and no nonce for styles** (W4-36 planned both). Turbo copies the nonce
  of a `csp-nonce` meta onto every script it inserts (turbo-frame responses, turbo-stream
  templates, restored snapshots), so with the meta `script-src` stops guarding anything Turbo
  inserts. Observed in Chromium (the lead's check, 2026-12-28): without the meta, a nonce-less
  script in a turbo-frame response and in a turbo-stream template did not run; with a meta added
  by hand holding the document's nonce, the frame's script ran.
- **Early replies** (`finish_early`, for HTML): `default-src 'self'; script-src 'self'; style-src
  'self' 'sha256-WAyOw4V+FqDc35lQPyRADLBWbuNK8ahvYEaQIYF1+Ps='; base-uri 'self'` (every
  `'nonce-{nonce}'` source removed).
- **The editor's images** (wave 5; owner decision E10, rulings W5-10 and W5-15; built by WP-52;
  security-reviewed). `editor_images` is false by default, and then nothing above changes. When
  it is true, the policy of an HTML reply (the visit's and an early reply's) is the policy it
  would have had, then `"; "`, then `EDITOR_IMG_SOURCE` (`img-src 'self' blob:`), so the default
  becomes `default-src 'self'; script-src 'self' 'nonce-{nonce}'; style-src 'self'
  'sha256-WAyOw4V+FqDc35lQPyRADLBWbuNK8ahvYEaQIYF1+Ps='; base-uri 'self'; img-src 'self' blob:`.
  It is added only as that directive: never to `default-src` or any other, `'self'` kept, and
  `data:` not in it. When `content_security_policy` already names `img-src` (a directive name,
  matched whatever its letter case: the text at the start of the policy or after a `;`, white
  space skipped, up to white space or `;`; a source or a longer name such as `img-src-elem` is not
  one), the policy is left unchanged and `serve` logs one `Warn` on `vein.web.serve` at start,
  "web.editor_images is true but the content security policy already names img-src, so it is left
  unchanged: the editor's preview needs blob: in that img-src" (field `setting=web.editor_images`;
  never the policy's text). The look-up splits on `;` only: a policy written as several
  comma-separated policies is not read for `img-src` after a comma, so there `EDITOR_IMG_SOURCE` is
  appended without the warning (nothing is loosened; the browser may still refuse the preview
  under the app's other policy). An empty `content_security_policy` still sends no header. It is
  app-wide: a policy per page would not hold under Turbo Drive, which keeps the first page's. An
  app that has the editor sets `web.editor_images = true` in `config/app.toml`, and its generated
  `web_config` passes the setting into `Config` (W5-11, W5-15). What the editor still has refused,
  and nothing breaks (measured, `plans/wp/WP-5-spike.md`, finding a; E8 keeps the style rule):
  `style-src-attr` on each edit of a body holding a table (every browser) and of formatted text
  (WebKit, hundreds a session), one per upload-button click, and `img-src data:` once per image
  upload (the placeholder while it uploads shows no image) and once for the code-language
  picker's arrow (gone with the app's `vein/editor.css`, W5-15). No script is refused.
- **`serve`'s start warning for an empty host list**: one `Warn` on `vein.web.serve`, "web.hosts
  is empty, so every Host header is accepted, and the server is reachable beyond loopback"
  (fields `setting=web.hosts`, `addr`; never a value), whenever `config.hosts` is empty and
  `options.addr` is not loopback (`localhost`, `127.*`), in any environment. It misses one case: a
  production server bound to loopback behind a proxy on the same host, whose empty list is just as
  open. `ServeOptions` is unchanged. (An empty list in a later settings layer now clears the list,
  contracts 2.)
- **`finish` step 3**: a 422 reply of `application/problem+json` (upstream's JSON-decode problem)
  becomes `application/json` `{"status":422,"code":"invalid","message":"The record is
  invalid.","errors":{"<field>":["errors.invalid"]}}` when it names a field of 1 to 128 bytes of
  `[A-Za-z0-9_.\[\]]`, else `{"status":422,"code":"invalid_json","message":"The request body is not
  valid JSON.","errors":{}}`; at most 4 KiB of the problem is read; any other reply is untouched.
- **`Visit.refusal`**: 413 for an unsafe method when the buffered body or the head's
  `Content-Length` is over the limit (`config.params.max_bytes`, or `open_within`'s `max_body`).
- **The request record** (contracts 24): no `route` field; `params` masks every `s` on the cable
  stream path and every `token` on the cable socket path whatever `filter_parameters` holds. Every
  reply the generated process root answers itself, and every `MailRelay` answer, is finished by
  `finish_early` and writes one record (contracts 19, 24, 28).

Request log masks (Task 16; contracts 24): `pub fn logged_path(path: str) -> str` in
`vein.web` (public because `vein.web.record` is another package and writes the `vein.error`
record's `route` through it). `serve` trusts `trusted_proxies` as text only (P78): a non-empty
list is not a CIDR check against the connection; the start-up `Warn` above says so (CIDR matching
against the peer is WP-43's, once upstream exposes the peer address). `logged_path` compares
segments percent-decoded and skips empty segments and `.` segments (`.`, `%2e`); the stream-path
test of `logged_params` does the same.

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

A stopping server says so (WP-STOP). `serve` provides a private `std.sys.Signals` layer
(`StopNotice.Signals`) around `run_on_signals`; it delegates every operation and passes every
answer on unchanged. The first signal it reads that is not `SIGHUP` is logged at `Info` on
`vein.web.serve`: `stopping: finishing open requests for up to <n> s` (the drain, `Config.drain`: 5 s by default,
1 s in a generated app's development; whole seconds, or
milliseconds when it is not a whole number of seconds; just `stopping` with a drain of 0), field
`signal` (`SIGINT` or `SIGTERM`). When the server has returned, `Info` `stopped` with `drain_ms`,
the time since that signal on the monotonic clock (0 when it returned without one). The worker
parent logs `Info` `stopping the workers` with `signal` before it passes the signal on; each
worker then logs its own two records. A second signal does not shorten the drain: upstream reads
no signal while draining, and counts a connection that has sent no complete request as in flight
(a browser's spare sockets), so with a browser open a stop waits the whole drain (`plans/upstream.md`; which is why generated apps set a one-second
drain in development, WP-DRAIN).
`stopped` is logged only when the server returns cleanly: a run that fails (a failed bind, a
failed signal read, a route conflict) passes its error on without it.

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
/// request's format; a diagnostic page when `Current.diagnostics()`. With `json_errors` (the app's
/// `Config.json_errors`) every failure answers the JSON shape, `errors` by field for `Invalid`,
/// whatever the format; diagnostics never turn it into HTML (WP-38c).
pub fn reply(move outcome: Result<http.Response, vein.record.Error>, json_errors: bool = false) -> http.Response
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
/// The `csrf-param` and `csrf-token` metas when the page has a token, else nothing; it never
/// writes the nonce (no `csp-nonce` meta: Turbo would copy it onto every script it inserts;
/// wave 4, L-csp-hash, contracts 12). Unchanged from 0.5.0.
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
/// Attributes follow `void_tag`'s rules (a URL attribute the url check refuses is dropped, as are event handlers
/// and URL lists). For a direct upload pass `("data-direct-upload-url", vein.storage.DIRECT_UPLOADS_PATH)`
/// (WP-FIX17, Task 21; `data-direct-upload-url` is an escaped plain value, W3-32).
pub fn Form.file_field(f: Form, field: str, attrs: Vec<(str, str)> = []) -> html.Html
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

// Wave 5 (rulings W5-8, W5-15 and L5-lint; `editor.blood`; built by WP-54)
pub struct EditorField { pub name: str, pub id: str, pub value: str, pub upload_url: str }
/// The rich-text editor for one form field and the files it loads (below).
pub fn rich_text_editor(field: EditorField) -> html.Html needs { vein.assets.Manifest }
```

**The editor helper (wave 5; owner decision E6, rulings W5-8, W5-15 and L5-lint).** A form with a
`rich_text` field writes `rich_text_editor(EditorField { name, id, value, upload_url })` in place
of a `<textarea>` (a struct, so the call site names each string; L5-lint): `value` is the stored body in the editor's form (`vein.richtext.to_editor`, section
29), `upload_url` the direct-upload path (`vein.storage.DIRECT_UPLOADS_PATH`). It writes, one per
line:

1. `<link rel="stylesheet" href="P">` for `vendor/lexxy-variables.css`, `vendor/lexxy-content.css`,
   `vendor/lexxy-editor.css` and `vein/editor.css`, in that order (not `vendor/lexxy.css`, which
   only `@import`s the content and editor files, so linking it as well would load them twice;
   `vein/editor.css` redraws the code-language picker's arrow without a `data:` image);
2. `<script type="module" src="P"></script>` for `vendor/lexxy.js`: a same-origin file, so
   `script-src 'self'` admits it with no nonce, and no inline script is written;
3. `<lexxy-editor class="lexxy-content" name="N" id="I" value="V" data-direct-upload-url="U" data-blob-url-template=":signed_id" remote-images="false" highlight='{"buttons":{"color":[],"background-color":[]}}' headings='["h2","h3","h4"]'></lexxy-editor>`.

The class `lexxy-content` is the one every rule of `lexxy-content.css` is scoped to
(`:where(.lexxy-content)`), and Lexxy's own Rails helper writes it on the element: without it the
editor draws no table grid, no strike-through or underline, no quote bar and no code styling, and
an upload's progress bar is not placed on its figure (the release's browser pass,
`plans/wp/browser-checks-0.7.0.md`; ruling L5-lexxy-content). It is on the editor element only and
is never stored. `N`, `I`, `V` and `U` are escaped attribute values. `U` is written only when it is a path on this
site: it starts with `/`, its second byte is neither `/` nor `\`, it holds no control byte (C0 or
DEL) and no space, and `vein.html.is_safe_url` accepts it (ruling L5-upload-url). Otherwise the
element has `attachments="false"` in place of `data-direct-upload-url` (Lexxy then offers no
upload, so nothing is posted), and the line before it is `<!-- missing asset:
data-direct-upload-url -->`. That guard is for a refused path, and only a hand-written call reaches
it (the generators always pass `DIRECT_UPLOADS_PATH`). An editor written with a refused upload URL
has no uploads; whether Lexxy 1.0.7 keeps the stored embeds of its `value` on import with
`attachments="false"` is untested, and if it drops them a save from that editor drops those embeds.
A field whose text holds embeds must be given a good path (ruling L5-refused-url-embeds). The lines are joined by a newline, with none after the element. Each
`P` is the manifest's path for the
logical name and passes `vein.html.is_safe_url` (a name the manifest lacks, or a path the check
refuses, writes the `<!-- missing asset: NAME -->` comment in that tag's place, as
`stylesheet_link_tag` does). The element's other attributes are the fixed texts above:
no off-site images, no colour highlights (they are written as `style`, which the stored policy
drops), headings `h2` to `h4`. The result is sealed with `html.Html.raw_trusted`, as
`javascript_importmap_tags` is: the ledger allows this one place more (W5-8). The page loads Lexxy
only where a form has an editor; `application.js` does not import it. A Turbo Drive visit to an
editor page runs the module once and defines Lexxy's elements once (spike finding c).

## 14. `vein.cache`

```blood
namespace vein.cache

/// `key_prefix` is Rails' `namespace`, which is a keyword in Blood (WP-02 ruling).
pub struct Config { pub max_entries: u64 = 10_000, pub key_prefix: str = "" }

/// A byte cache. Operations never fail the caller: a backend error is logged and reads as a miss.
/// The seam-level guarantees every layer holds are listed below the block (ruling W3-13).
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
// vein.cache.db:    pub layer vein.cache.db.Store: vein.cache.Store needs { sql.Db, std.sys.Clock, std.Log }
// vein.cache.redis: pub layer vein.cache.redis.Store(config: vein.cache.redis.Config): vein.cache.Store needs { std.sys.Net, std.sys.Dns, std.sys.Poll, std.sys.Clock, std.sys.Random, std.sys.TlsRoots, std.Log }
// vein.cache.redis.Config { pub url: std.Redacted<str> = std.Redacted.new("redis://127.0.0.1:6379"), pub prefix: str = "vein:cache:" }

// Conformance data for store layers (W3-13, PF-9; pkg/vein/cache/conformance/guarantees.blood):
pub enum GuaranteeStep { Write { key: str, value: str, ttl: Option<std.time.Duration> }, Read { key: str, expect: Option<str> }, Increment { key: str, by: i64, ttl: Option<std.time.Duration>, expect: i64 }, Remove { key: str, expect: bool }, Clear }
pub struct Guarantee { pub name: str, pub prefixed: bool = false, pub steps: Vec<GuaranteeStep> }
pub fn store_guarantees() -> Vec<Guarantee>
pub fn check_guarantee(g: Guarantee) -> Vec<str> needs { Store }

pub fn fetch<T: bind.Pack>(key: str, ttl: Option<std.time.Duration>, compute: () -> T from { compute } fails E) -> T
    needs { Store } fails E
pub fn read_as<T: bind.Pack>(key: str) -> Option<T> needs { Store }
pub fn write_as<T: bind.Pack>(key: str, value: T, ttl: Option<std.time.Duration>) needs { Store }
```

`vein.cache.db` also exposes `schema_sql(dialect: sql.Dialect) -> str`. It has no `Config`, because
`vein.cache.db.Store` takes no argument (WP-02 ruling).

Seam-level guarantees (wave 3, ruling W3-13), held by every layer and checked by one conformance
table run against `Store.Memory`, `vein.cache.db.Store` and `vein.cache.redis.Store` (16 rows; against Redis the table
runs scripted in the package tests, which check its commands and its reading of each reply, and by
hand against a real `redis:7`, which checks the semantics):

- counts are ASCII decimal bytes;
- `increment` on a missing key creates it at `by` with `ttl`; on a non-numeric value it counts it
  as 0 and overwrites; arithmetic saturates at `i64` bounds; a count with a sign or leading zeros is read as its
  number (`+007` + 1 = 8);
- a `ttl` of zero or less stores nothing and removes the key (write and increment-create alike);
- every key is stored under the layer's prefix, for the layers that have one (`Store.Memory`'s
  `key_prefix`, `vein.cache.redis.Store`'s `prefix`); `vein.cache.db.Store` takes no argument and stores keys as given,
  so a `vein.cache.db.Store` shared by two apps in one database shares keys (PF-8); the table's prefix rows
  run only where a prefix exists;
- no operation fails the caller: a backend error is logged at `Warn` on `vein.cache` and reads as
  a miss, and `increment` answers `by`. So `vein.cache.db.Store.increment` fails open under
  contention or a database failure (it answers `by`), and a rate limiter built on it permits the
  request (final review).

`vein.cache.redis.Store` implements `increment` with one `EVAL` script so it matches (it canonicalises a signed
or zero-padded count before `INCRBY`, which refuses them). The table is data in one place:
`store_guarantees` in `vein.cache` (`pkg/vein/cache/conformance/guarantees.blood`, compiled into the
package and documented as conformance data for store layers), with the row types `Guarantee` and
`GuaranteeStep` and the walker `check_guarantee`, all `pub` (PF-9): one walker keeps "identical
across the three layers" mechanical, and the hand-run real Redis check needs it from outside the
workspace. Each layer's tests run every row; a row marked `prefixed` runs only where the layer has
a prefix.

`vein.cache.redis` keeps a private `Wire` with one operation, `call`, that connects on demand
(`Wire.Live`/`Wire.Script`, as `vein.mail.smtp`'s; P71); `vein.cable.redis` keeps its own, since
contracts 1 has no edge between them (PF-10). Adapter behaviour (wave 3, WP-36):

- `vein.cache.redis.Store` connects, reads and writes with one-second limits. A failed call is never retried (a
  lost `EVAL` reply must not count twice, IM-7): the connection is dropped and the next call
  connects again. There is no pooling: `Wire.Live` keeps one client, and a burst opens one
  connection per concurrent request.
- `write` with a positive `ttl` sends `PX`, rounded up to whole milliseconds.
- `clear` runs `SCAN MATCH <escaped prefix>*` and `DEL` in batches of 500, and never `FLUSHDB`. An
  empty prefix clears the whole database (documented on the layer).
- A failure log names the operation, the store and a fixed error kind, never the key, the value,
  the URL or the server's words.
- `vein.cache.db.Store` stores keys as given (PF-8: no prefix). A key over 1,024 bytes is a miss and a no-op,
  with no log line. It expires by the app's wall clock, not the database's, and `increment` runs in
  one write transaction. On PostgreSQL, two first increments of one key are made safe by
  `INSERT … ON CONFLICT DO NOTHING` and a locked re-read, which relies on `sql.tx_write` running at
  READ COMMITTED (confirmed on PostgreSQL 15 and 19 by `tools/vein-pg`, WP-3A-a: 16 connections
  making 10 increments each of one missing key counted exactly 160, so concurrent increments never
  lose a step).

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
pub layer Manifest.Embedded(table: Vec<Embedded>): Manifest            // W2-21: a slice cannot be a shareable layer's state on 0.0.22, 0.0.23 and 0.0.25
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
// vein.mail.smtp: pub layer vein.mail.smtp.Delivery(config: vein.mail.smtp.Config): vein.mail.Delivery
//                   needs { std.sys.Net, std.sys.Dns, std.sys.Poll, std.sys.Clock, std.sys.Random, std.sys.TlsRoots }
// vein.mail.smtp.Config { pub host: str, pub port: u16 = 587, pub implicit_tls: bool = false,
//     pub username: str = "", pub password: std.Redacted<str> = std.Redacted.new(""),
//     pub timeout: std.time.Duration = std.time.seconds(30) }
// Wave 3 (Task 20, owner decision F4): the layer is declared in `namespace vein.mail.smtp` as
// `pub layer Delivery(config: Config): vein.mail.Delivery`, so an app that fetches Vein can use it
// (contracts 1, "Namespaces"). A generated mailer's `MailDelivery(production)` delivers through it in
// production, configured by the settings `mail.smtp.host`, `mail.smtp.port` (587), `mail.smtp.implicit_tls`
// (465 turns it on), `mail.smtp.username` and `mail.smtp.password`, read through `vein.Secrets`
// (`smtp_config` in `app/mailers/mail.blood`). With no host set, or a port that is not a number from 1
// to 65535, a production delivery is logged at `Error` and fails; the job stays in `jobs failed`.
// Development writes `.eml` files (`Delivery.File`). `vein.gen.mailer_packages()` is
// `["vein.mail", "vein.mail.smtp"]`.

pub fn deliver(move message: Message) needs { Delivery, std.Log } fails { Error }
```

Wave 4 (WP-43c; rulings W4-37, L-mail-subject, C's question 6). `deliver`'s `vein.mail.deliver`
record carries `to_count`, `transport` and `outcome`, no `subject` (a subject is personal data;
`Delivery.Log`, the development transport, keeps its own `subject` field). `html` stays
`Option<str>`; `vein check` flags an `html:` field in a `vein.mail.Message { … }` literal (brace on
the same or the next line), in `let m: vein.mail.Message = .{ … }`, and a `.html =` assignment
outside `vein.*`, pointing at `with_html`; it does not see a `.{ … }` whose type is only inferred;
`// vein:trusted <reason>` lets its own physical line through. Queued as a job, a message is its
JSON, an attachment's bytes up to four bytes each: under `enqueue`'s one-mebibyte payload limit,
attachments fit up to about 250 KiB in all (a 300 KiB file fails `Encoding`; send large ones with
`deliver` directly).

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
    /// At most `limit` jobs with the same `key` are claimed at once (ruling W3-10).
    pub concurrency: Option<Concurrency> = .None
}
/// A concurrency limit: jobs sharing `key` are claimed at most `limit` at a time. Unlike the
/// de-duplication key, it holds jobs back instead of dropping them (ruling W3-10).
pub struct Concurrency { pub key: str, pub limit: u32 = 1 }
/// A job that failed for good, as `Queue.failed` lists it (ruling W3-10). `job` is the job's
/// name, from its payload.
pub struct Failed { pub id: Id, pub queue: str, pub job: str, pub attempts: u32, pub reason: str, pub failed_at: std.time.Timestamp }

/// A stored job: the JSON of the app's job enum plus scheduling facts.
pub struct Envelope { pub payload: str, pub options: Options }
/// The stored payload is the app's job enum as `std.Json` encodes it: `"Ping"` for a variant
/// without fields, `{"<job>": <args>}` for one with fields. `recurring_from_toml` writes
/// `{"<job>": <args>}`.
/// A job variant that holds its own struct (`Cleanup(Cleanup)`) is stored in std.Json's tuple form,
/// `{"Cleanup":{"0":{...}}}`. The generated `jobs schedule` reads a recurring payload as written
/// first, then in the wrapped form, and refuses at start-up when neither decodes (Task 14).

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
    // Wave 3 (ruling W3-10); in `Queue.Db`, `Queue.Memory` and `Queue.Null`.
    /// Up to `limit` failed jobs in id order, after `after`.
    fn failed(limit: u64, after: Option<Id>) -> Vec<Failed> fails { Error }
    /// Makes failed job `id` ready now with its attempts at 0; `false` when no failed job has it.
    fn revive(id: Id) -> bool fails { Error }
    /// Deletes failed job `id`; `false` when no failed job has it (a ready or running job is
    /// never removed).
    fn remove(id: Id) -> bool fails { Error }
    /// Deletes the failed jobs that failed more than `older_than` ago; answers how many.
    fn trim_failed(older_than: std.time.Duration) -> u64 fails { Error }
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
/// for `Error.Database`. It reads signals between jobs only: when it reads one it logs `Info`
/// `stopping` on `vein.job.work` with `signal`, at most `config.poll` after the signal when idle,
/// and after the job in hand (whose `job performed` record comes first) when one is running.
pub fn work<J: std.Json + std.Storable>(config: WorkerConfig, run: (move J, mut Steps) -> () from { run } fails E)
    needs { Queue, std.sys.Clock, std.sys.Signals, std.Log } fails { Error, E }

/// Claims one job on `queues` and runs it; false when there was none (ruling P82). A failure of
/// `run` retries the job first, then passes through (ruling W2-15). `work` loops over it and a
/// failure of `run`, after the retry is recorded, ends `work`; the caller restarts it.
/// `vein.testing.run_jobs` loops it until false. `Steps` has private fields, so only this package
/// can build the value `run` takes.
pub fn perform_next<J: std.Json + std.Storable>(queues: [str], lease: std.time.Duration, run: (move J, mut Steps) -> () from { run } fails E) -> bool
    needs { Queue, std.sys.Clock, std.Log } fails { Error, E }

/// Resumable steps inside one job (continuations).
pub struct Steps { priv ... }
pub fn Steps.run(mut s: Steps, name: str, body: (mut Cursor) -> () from { body } fails E) needs { Queue } fails { Error, E }
pub struct Cursor { priv ... }
pub fn Cursor.position(c: Cursor) -> Option<i64>
pub fn Cursor.advance(mut c: Cursor, position: i64) needs { Queue } fails { Error }

pub struct Recurring { pub name: str, pub cron: str, pub payload: str, pub options: Options }
/// How often the scheduler looks for due tasks, and how long it keeps failed jobs and its own
/// run records before trimming them (ruling W3-10).
@derive(Copy)
pub struct ScheduleConfig {
    pub poll: std.time.Duration = std.time.seconds(1)
    pub failed_retention: std.time.Duration = std.time.seconds(2_592_000)    // 30 days
    pub runs_retention: std.time.Duration = std.time.seconds(604_800)        // 7 days
}
/// Push each task's job when its cron time comes, until signalled. A fire time is pushed once
/// across every scheduler sharing the database: the run is recorded in `vein_recurring_runs`
/// (`task`, `fire_at`) before the push (ruling W3-10); a failed push removes the run row. A fire
/// time is pushed at most once, except that a push that fails after committing (unknown outcome)
/// is retried and may run twice (final review D6). The loop survives a failed pass (ruling 35-loop): it logs `Warn`
/// on `vein.job`, keeps its plan and retries on the next poll; a failed push is retried by the
/// same scheduler's next pass while that fire time is the latest due, and is not back-filled once
/// a later one is due. Only a signal ends it: the loop ends, after the pass in hand, with one
/// `Info` record `stopping` (field `signal`) on `vein.job.schedule`. Each pass also trims failed jobs and run
/// records older than `config`'s retentions.
pub fn schedule(tasks: [Recurring], config: ScheduleConfig = ScheduleConfig {})
    needs { Queue, sql.Db, std.sys.Clock, std.sys.Signals, std.Log } fails { Error }
/// The tasks of `config/recurring.toml`: `[[task]]` tables with `name`, `cron`, `job`, `args`
/// (an inline table), `queue` and `priority`; at most 1,000 tasks and 64 KiB (ruling W3-25).
pub fn recurring_from_toml(text: str) -> Vec<Recurring> fails { Error }

// The outbox (ruling W3-10; `pkg/vein/job/outbox/outbox.blood`)
pub layer Queue.Outbox: Queue needs { sql.Db }   // push only; every other op fails Failed { message: "the outbox only pushes" }
/// A job waiting in the outbox: its row id and envelope.
pub struct Outboxed { pub id: i64, pub envelope: Envelope }
/// Up to `limit` outboxed jobs, oldest first.
pub fn outbox_take(limit: u64) -> Vec<Outboxed> needs { sql.Db } fails { Error }
/// Deletes the outbox rows `ids`, once their jobs are pushed.
pub fn outbox_done(ids: [i64]) needs { sql.Db } fails { Error }

pub fn schema_sql(dialect: sql.Dialect) -> str
```

Wave 3 (ruling W3-10). New tables `vein_recurring_runs (task TEXT, fire_at BIGINT, PRIMARY KEY
(task, fire_at))` and `vein_job_outbox`; `vein_jobs` gains `concurrency_key TEXT NULL`,
`concurrency_limit INTEGER NULL`. `schema_sql` carries them, so new apps get them through the
generated initial migration's existing `vein.job.schema_sql` step (PF-4). Apps made by v0.1.0 to
v0.3.0 run the job-table statements (the two columns, the index and the two tables) once, by hand,
against each existing database before starting the new worker; they are not a shipped migration,
since migration 1 already carries `schema_sql` and a fresh database would fail on a second
creation (owner Q6, C17; the statements are in `plans/wp/release-notes-0.4.0.md`). `Queue.Outbox` stores each pushed job in
`vein_job_outbox` inside the app's own transaction; `jobs relay` moves the rows to the real queue
with `outbox_take` and `outbox_done`, reading the app's database and pushing into the queue's
through a nested `provide` (probe S13 passed). A relay that stops between the push and
`outbox_done` pushes that job again (at-least-once). The relay keeps the job's own concurrency key,
else `vein.outbox:<id>`; run one relay per outbox. The generated relay's `push_outboxed` stops at the
first failed push, calls `outbox_done` for the ids pushed before it, then reports the error (final
review D7). `Queue.Db.revive` keeps the saved cursor. `schedule`'s loop body is a private function
(one pass at a given time) that tests call directly, including two schedulers against one database
(PF-13). `ScheduleConfig` derives `Copy` (lint `unmarked_copy`), and `Queue.Db` carries the four
new operations as pending bodies too (Task 1b rulings).

Guarantees, stated exactly: at-least-once execution; no ordering guarantee between jobs beyond
priority then id among ready jobs on one queue; a job runs under at most one valid claim at a
time, enforced by the fencing token; a job enqueued inside a transaction on the same database
is visible if and only if that transaction commits, when the `Queue` layer (`Queue.Db` or
`Queue.Outbox`) is provided inside the transaction (`provide { sql.InTx(t.id()),
vein.job.Queue.Db }`): a layer uses the database of the place it is provided. Concurrency limits:
a job is claimed only while fewer than its `limit` jobs sharing its key hold a live claim
(claimed, lease not run out); the claim joins `(SELECT concurrency_key AS busy_key, COUNT(*) AS
busy FROM vein_jobs WHERE concurrency_key IS NOT NULL AND state = 'claimed' AND lease_until >=
<now> GROUP BY concurrency_key) b` and requires `j.concurrency_key IS NULL OR COALESCE(b.busy, 0)
< COALESCE(j.concurrency_limit, 1)` (bsqlite has no correlated subqueries). SQLite: one statement
under the write lock.

The PostgreSQL claim (wave 4, WP-3A-a; rulings W4-34 as built, L-claim-keys, L-extend-live,
L-claim-lock-space, L-claim-promise; it replaces D45's lock statement, whose two faults, keys
appearing after the lock statement and a lock per open key, are gone by construction). On
PostgreSQL a claim is one READ COMMITTED transaction that never waits on another claim and holds
at most one advisory lock. A job with a concurrency key is taken only while that key's live claims
(claimed, lease not run out by the database's clock) are below the job's limit, counted under the
key's lock, however jobs and keys appear meanwhile. Every later write on a claim is fenced by its
token. How: it reads at most eight candidates (`… ORDER BY j.priority, j.id LIMIT 1 FOR UPDATE OF
j SKIP LOCKED`, the busy-key pre-filter above kept); an unkeyed candidate is taken at once; for a
keyed one it tries `pg_try_advisory_xact_lock(1986686818, hashtext(key))` (the two-integer form,
class `JOB_LOCK_CLASS`, apart from the migrator's and the cable's advisory keys), then counts the
key's live claims under that lock. A key whose lock is refused, or found at its limit, is left out
by key for the rest of the claim; after a key found at its limit only jobs without a key are taken,
so a claim never tries a second lock. Two keys with one `hashtext` share a lock, which only makes a
claim skip one needlessly. `extend` refuses a lease that has run out (`LeaseLost`, both dialects);
an `extend` evaluated just before the lease runs out and committed after another claim's count can
still leave both live. On PostgreSQL every time a statement sets or compares is
`clock_timestamp()` (W4-33, as built for every job statement). Not promised: that at most `limit`
jobs of a key are executing (a worker that outlives its lease runs beside its successor); that a
claimable job is claimed on the first poll, or that an empty claim means an empty queue (workers
contending for one key at a limit above 1 take it one claim at a time); anything for a `claim`
called inside a caller's transaction (call it outside one); anything for limits that differ
between jobs of one key. A step whose work between two `Cursor.advance` calls outlasts the lease
fails at that `advance` with `LeaseLost`: its position is saved first (the checkpoint is fenced by
the token only), the job is claimed again after its back-off and resumes from it with one more
attempt counted, so such a step can reach `max_attempts`. Run on PostgreSQL 19.0 and 15.20 by
`tools/vein-pg` (`job.claim_two_workers`: 200 jobs, one key, limit 1, two workers, no breach;
`job.claim_one_lock`, `job.claim_held_key`, `job.claim_full_key`, `job.claim_limit_two`,
`job.extend_lapsed`); D45's first fault was shown on both servers by replaying the old two
statements on two sessions (two live claims at limit 1; `plans/wp/WP-3A.md`).
Recurring: a fire time is pushed at most once across schedulers (the run row is committed first; a
failed push removes it, and the same scheduler's next pass tries that fire time again while it is
the latest due; a push that failed after committing has an unknown outcome and may run twice). Several worker processes over one database
are the scaling path (design C23; ruling S4 ran two over one SQLite file with the one-statement
claim: 1,000 rows, each claimed exactly once). Generated apps (wave 4, WP-43a-wire) pass
`ScheduleConfig { failed_retention, runs_retention }` from the settings `jobs.failed_retention_days`
(30) and `jobs.runs_retention_days` (7), each 1 to 3,650 days, refused at start out of range.
`outbox_take` reads a row's stored `max_attempts` and concurrency limit clamped to `i32::MAX`, so
one row holding a larger value no longer stops the relay on PostgreSQL (WP-43c, C-7).

## 19. `vein.storage`

```blood
namespace vein.storage

pub enum Error { NotFound, Io, TooLarge, Integrity, Unavailable { tool: str }, Timeout, Database(sql.Error), Signature(vein.crypto.Error) }
/// Ruling W3-9: `NotFound` 404, `Signature(_)` 404 (a bad token reveals
/// nothing), `TooLarge` 413, `Integrity` 422, `Unavailable { .. }` 503, `Timeout` 504, `Io` and
/// `Database(_)` 500.
impl http.Status for Error

pub service Blobs {
    fn put(key: str, data: [u8], content_type: str) fails { Error }
    fn get(key: str) -> Vec<u8> fails { Error }
    fn get_range(key: str, from: u64, to: u64) -> Vec<u8> fails { Error }
    fn remove(key: str) fails { Error }
    fn exists(key: str) -> bool fails { Error }
    /// A URL the client can fetch directly, when the backend has one.
    fn url(key: str, expires_in: std.time.Duration) -> Option<str> fails { Error }
    /// Where the browser sends a direct upload of `byte_size` bytes whose SHA-256 is `checksum`
    /// (lowercase hex), valid for `expires_in` (ruling W3-29). `Blobs.Disk` and `Blobs.Memory`
    /// answer `.None`, so `Files.disk_upload` is the target; `vein.storage.s3.Blobs` answers a presigned `PUT`
    /// with a signed `x-amz-checksum-sha256` (base64 of the digest, PF-15).
    fn upload_target(key: str, content_type: str, byte_size: u64, checksum: str, expires_in: std.time.Duration)
        -> Option<UploadTarget> fails { Error }
}
pub layer Blobs.Disk(root: str): Blobs needs { std.sys.Fs }
pub layer Blobs.Memory: Blobs
// vein.storage.s3: pub layer vein.storage.s3.Blobs(config: vein.storage.s3.Config): vein.storage.Blobs needs { http.Client, vein.crypto.Keys, std.sys.Clock, std.Log }
//   (`std.Log` added by Task 7, PF-14; the back-off is in place and needs nothing more, 33-backoff)
// vein.storage.s3.Config { pub endpoint: str, pub signing_region: str = "us-east-1", pub bucket: str,
//     pub access_key_id: str, pub secret_access_key: std.Redacted<str>, pub path_style: bool = false }

@derive(sql.Table, Eq, Show)
@sql.Table(name: "vein_blobs")
pub struct Blob { pub id: i64, pub key: str, pub filename: str, pub content_type: str, pub byte_size: i64, pub checksum: str, pub created_at: i64 }   // created_at: ns since the epoch, as std.time.Timestamp.ns
// `checksum`: the lowercase hex SHA-256 of the bytes (ruling W3-7).

/// Store `data` under a new key and record it. The stored type is `vein.mime.sniff(data)` when it
/// answers; otherwise `content_type` only if it is `text/plain`, `text/csv`,
/// `application/octet-stream`, `application/pdf` or `application/zip`, else
/// `application/octet-stream` (ruling W3-8).
pub fn store(filename: str, content_type: str, data: [u8]) -> Blob needs { Blobs, sql.Db, std.sys.Clock, vein.crypto.Keys } fails { Error }
pub fn attach(record: str, record_id: i64, name: str, blob: Blob) needs { sql.Db, std.sys.Clock } fails { Error }
pub fn attached(record: str, record_id: i64, name: str) -> Vec<Blob> needs { sql.Db } fails { Error }
pub fn detach(record: str, record_id: i64, name: str) needs { sql.Db } fails { Error }
pub fn purge(blob: Blob) needs { Blobs, sql.Db } fails { Error }
/// A signed path under `FILES_PATH` that `Files.show` serves until `expires_in` from now (the
/// clock turns it into `SignOptions.expires_at`, ruling W3-7).
pub fn signed_path(blob: Blob, expires_in: std.time.Duration) -> str needs { vein.crypto.Keys, std.sys.Clock }

pub struct Variant { pub width: u32 = 0, pub height: u32 = 0, pub fit: Fit = .Limit, pub format: str = "" }
@derive(Copy, Eq, Show) pub enum Fit { Limit, Fill, Pad }
/// The digest is the lowercase hex SHA-256 of `"<width>x<height>:<fit>:<format>"` with the fit in
/// lower case; a preview is recorded under `"preview:" + that text`, its still under
/// `"preview:still"`. Sources over 50 MiB or 16,777,216 pixels are `TooLarge`; each side is held
/// at 4,096; `Fill` and `Pad` may enlarge (a `Fill` or `Pad` to 4,096² is bounded but costly, so
/// an app fixes sizes in code rather than taking them from request parameters); a zero side is the
/// source's. Formats: `png`, `jpeg` or `jpg` (quality 82), `webp`; `""` keeps PNG, JPEG or WebP,
/// else PNG.
pub fn variant(blob: Blob, spec: Variant) -> Blob needs { Blobs, sql.Db, std.sys.Clock, vein.crypto.Keys } fails { Error }

// `media/previewer.blood` (ruling W3-7; built by WP-32)
/// What analysis learned about a file: its size in pixels and, for a video, its length. Zero
/// means unknown.
@derive(Copy)
pub struct Metadata { pub width: u32 = 0, pub height: u32 = 0, pub duration_ms: u64 = 0 }
/// Produces a still image for a video or a PDF, and analyses a file.
pub service Previewer {
    fn still(data: [u8], content_type: str) -> Vec<u8> fails { Error }
    fn analyze(data: [u8], content_type: str) -> Metadata fails { Error }
}
pub layer Previewer.Tools(work_root: str): Previewer needs { std.sys.Process, std.sys.Fs, std.sys.Clock, std.Log }   // WP-32, W3-19b: runs under work_root, Log for the failed-tool Debug record
pub layer Previewer.None: Previewer       // `still` and `analyze` fail `Unavailable { tool: "none" }`
/// The size and length of `blob`: an image is probed, a video or PDF goes to `Previewer`.
pub fn analyze(blob: Blob) -> Metadata needs { Blobs, Previewer } fails { Error }
/// A still image of a video or PDF `blob`, as the variant `spec` describes, made through
/// `Previewer` and stored on first request.
pub fn preview(blob: Blob, spec: Variant) -> Blob
    needs { Blobs, Previewer, sql.Db, std.sys.Clock, vein.crypto.Keys } fails { Error }

// `files.blood` (rulings W3-7, W3-8)
/// The path the app mounts `Files` at.
pub const FILES_PATH: str = "/vein/files"
/// Serves blobs by signed path and accepts direct uploads; the app mounts it at `FILES_PATH` in
/// `Site.Web`, so CSRF and the session apply to `direct_upload` (PF-6).
/// WP-31 declares `pub layer Files.Live: Files needs { Blobs, sql.Db, vein.crypto.Keys, std.sys.Clock, std.Log }`.
@derive(http.Api)
pub service Files {
    /// The bytes of the blob a `signed_path` token names. A bad or expired token answers 404.
    @http.get(path: "/{token}/{filename}")
    @http.request(req)
    fn show(token: str, filename: str, req: http.Request) -> http.Response
    /// A redirect to the backend's own URL for the blob (`Blobs.url`), or to `show` when it has none.
    @http.get(path: "/redirect/{token}/{filename}")
    fn redirect(token: str, filename: str) -> http.Response
    /// Step 1 of a direct upload (W3-29): records the blob and answers its key, signed id and
    /// upload target as JSON. `byte_size` 0 answers 422, over 100 MiB 413 (PF-28).
    @http.post(path: "/direct_uploads")
    @http.request(req)
    fn direct_upload(req: http.Request) -> http.Response
    /// The upload target of `Blobs.Disk` and `Blobs.Memory` (W3-29): the bytes of the blob the
    /// token names, checked against its size and checksum (422 when they differ).
    @http.put(path: "/disk/{token}")
    @http.request(req)
    fn disk_upload(token: str, req: http.Request) -> http.Response
}

// `uploads.blood` (ruling W3-29; owned by WP-31b, Task 19, PF-1, PF-2)
/// Where a form's file field points the upload script: the app passes
/// `("data-direct-upload-url", DIRECT_UPLOADS_PATH)` in the field's attributes.
pub const DIRECT_UPLOADS_PATH: str = "/vein/files/direct_uploads"
/// Where and how the browser sends a file's bytes: `PUT` the raw bytes with `headers`, or `POST`
/// a `multipart/form-data` body of `fields` then `file`.
pub struct UploadTarget { pub method: str, pub url: str, pub headers: Vec<(str, str)>, pub fields: Vec<(str, str)> }
/// The blob a form's signed id names (purpose `vein.storage.direct`, valid for one hour). A
/// forged, expired or foreign signed id fails, so nothing is attached.
pub fn blob_from_signed(signed_id: str) -> Blob needs { sql.Db, vein.crypto.Keys, std.sys.Clock } fails { Error }
/// The number of bytes a disk-upload token lets its PUT carry, or .None when it does not verify
/// (the app's Site.Root.check_head reads it before the body).
pub fn disk_upload_bytes(token: str) -> Option<u64> needs { vein.crypto.Keys, std.sys.Clock }

pub fn schema_sql(dialect: sql.Dialect) -> str

// `sweep.blood` (wave 4: W4-41, L-tmp, L-sweep-shared, L-sweep-continue, L-grace-floor,
// L-sweep-lock, L-sweep-cursor; built by WP-43b)
/// The blob with id `id`, or `.None`.
pub fn find(id: i64) -> Option<Blob> needs { sql.Db } fails { Error }
/// Purges `blob` (its row, its variants' rows and records, all their bytes) only when nothing
/// refers to it; answers whether it did.
pub fn purge_if_unattached(blob: Blob) -> bool needs { Blobs, sql.Db } fails { Error }
/// What a clean-up did.
@derive(Copy, Eq, Show)
pub struct Swept { pub removed: u64, pub kept: u64, pub failed: u64, pub last: i64, pub examined: u64 }
/// Removes blobs nothing refers to, older than `older_than` (at least two hours), with their
/// bytes: at most `limit` candidates with an id above `after` a call.
pub fn sweep_unattached(older_than: std.time.Duration, limit: u64 = 500, after: i64 = 0) -> Swept
    needs { Blobs, sql.Db, std.sys.Clock } fails { Error }
/// Removes the `<key>.<n>.tmp` files `Blobs.Disk(root)` left that are older than `older_than`.
pub fn sweep_disk_tmp(root: str, older_than: std.time.Duration) -> Swept needs { std.sys.Fs, std.sys.Clock }
```

Clean-up (wave 4; rulings W4-41, L-tmp, L-sweep-shared, L-sweep-continue, L-grace-floor,
L-sweep-lock, L-sweep-cursor; WP-43b). A blob is *referred to* when an attachment names it or one
of its variants, or when a variant record makes it another blob's variant (its own failed-preview
record does not count).

**`purge_if_unattached(blob)`.** It deletes the blob's row only when nothing refers to it, in one
statement (`DELETE … WHERE id = $id AND NOT EXISTS … RETURNING`). Then it deletes the variants'
records, attachments and rows, and removes all their bytes inside the same write transaction. A
removal that fails rolls the rows back and fails the call, so the purge never leaves bytes without
a row; bytes already gone are not an error. A commit that fails after the bytes went leaves a
byte-less unattached row for the next sweep.

On PostgreSQL (READ COMMITTED) the transaction sets `lock_timeout` to 5 s for itself. It locks the
blob's row (`SELECT … FOR UPDATE`), then, in a second statement, the rows of its variants. A
variant record takes a key-share lock on its parent, so none can be added while the parent is
locked. A write attaching the blob concurrently either commits first and is seen (the blob
stays), or waits and then fails on the foreign key (no attachment to a row that is gone). Without
the lock, the guarded delete would wait on the writer's key lock, delete, and the cascade of
`vein_attachments` would take the new attachment. A writer holding its lock past 5 s makes the
purge fail; nothing is deleted. This is held on PostgreSQL 15 and 19 by `vein-pg`
`storage.sweep_race`, `storage.sweep_race_unlocked` (the witness), `storage.purge_first` and
`storage.lock_timeout`.

On SQLite the write transaction holds the database's write lock, including while `Blobs` removes
the bytes. With a failing remote store (`vein.storage.s3.Blobs`) that lasts until the removal
gives up, up to 90 s, so a job calling it must not retry at once (ruling L-sweep-lock: a stated
limit; no tombstone table this wave).

A row elsewhere that refers to the blob through a foreign key makes the delete fail where foreign
keys are enforced (PostgreSQL, and SQLite: on 0.0.25 `sql.sqlite.Open(path, .{})` and
`sql.sqlite.Memory` enforce foreign keys and run cascades by default, with no pragma; pinned by
`pkg/vein/storage/foreign_keys_tests.blood`, ruling L-fk-default): `ForeignKeyViolation`, or
`Constraint` for an `ON DELETE RESTRICT` key on PostgreSQL 18 and later (ruling 3A-restrict).
Nothing is deleted then. A key declared `DEFERRABLE INITIALLY DEFERRED` refuses only at the
commit, after the bytes were removed: the call fails `Database(Transaction)` and the blob's row
comes back without its bytes. An app's own key to `vein_blobs` declared `ON DELETE CASCADE` or
`ON DELETE SET NULL` does not refuse: the purge then deletes, or blanks, the app's rows. Never
call it inside a caller's transaction.

**`sweep_unattached(older_than, limit, after)`.** One call examines at most `limit` candidates
(500 by default) with an id above `after` (0 by default), oldest id first: blobs nothing refers
to that were created more than `older_than` ago. The grace period is counted from the blob's
creation. A value below two hours, negative included, is read as two hours (a private constant,
`MIN_GRACE_NS`): a direct upload's target and token are valid for one hour. The grace period also
covers an attaching transaction not yet committed: a blob one second younger stays. It purges
each candidate through `purge_if_unattached` and answers `Swept`:

- `removed`: what went.
- `kept`: candidates attached meanwhile, already gone, or held by a reference
  (`ForeignKeyViolation`, or `Constraint` from that `DELETE`). A permanent hold cannot be told
  from a passing one.
- `failed`: any other failure, a deferred key's refusal at commit included. The sweep goes on to
  the next candidate; after three failures in a row it stops. Such a stop leaves `examined` below
  `limit` (unless it fell on the batch's last candidate), so it also ends a caller's
  `examined == limit` walk.
- `last`: the highest id it examined, or `after` when it examined none.
- `examined`: how many candidates it took.

It fails only when it cannot read the batch. Ids strictly rise, so a caller walks the whole table
by calling again with `after = last` while `examined == limit`. Blobs a reference holds are walked
past, not met again, within that walk; the nightly job does this with a cap on rounds. Failures
that are not consecutive are not capped: one call of 500 candidates each waiting the 5 s lock
timeout could take about 40 minutes.

What stays: a blob attached to a record; one rich text embeds (`("vein.richtext", <content id>,
"embeds")`, section 29); one holding a mailbox message (`("vein.mailbox", <message id>, "raw")`,
section 28); every variant of a blob that stays; a blob whose variant is attached.

**`sweep_disk_tmp(root, older_than)`.** Under a `Blobs.Disk` root it removes the regular files
named `<28-character key>.<1 to 20 digits>.tmp` in the two-level key folders (`<root>/<2>/<2>/`,
names of `[a-z0-9]`) whose modification time is more than `older_than` ago. A negative
`older_than` is read as zero. It answers `Swept`:

- `removed`: the files it removed.
- `kept`: such files younger than the grace period.
- `failed`: a folder it cannot list, or a file it cannot stat or remove.
- `examined`: the temporary files it looked at.
- `last`: 0.

A missing root is nothing to do. It enters only entries the listing calls folders, never follows
or removes a symbolic link, and leaves every other file. It fails nothing.

**`find(id)`** answers the blob or `.None`. Bytes that no row names (a `store` whose insert and
byte removal both failed) are found by no sweep: no `Blobs` operation lists keys. Generated full
apps run `sweep_unattached` nightly with a 24-hour grace period, walking with the cursor, and
`sweep_disk_tmp` when they store on disk (built by WP-43a-wire, Task 7b: the `StorageSweep` job,
contracts 22; at most 20 calls of 500, 10,000 candidates a night from the lowest id, no place kept
between nights, ruling L-walk-limit).

What users may be promised: Vein removes a stored file only when nothing is attached to it or to
any of its variants, and only once it is older than the grace period counted from when it was
uploaded: 24 hours in generated apps, at the next nightly run. It removes a file's variants with
it. It removes temporary files that a crashed disk write left behind. It removes an inbound
message 30 days after it was settled, or at most 60 days after receipt if nobody processed it. A
file attached to a record, embedded in saved rich text, or copied from a message onto a record of
the app's is never removed by these jobs. Not promised: that a file detached today is kept for a
further day; that an image uploaded into an editor survives if the text is saved more than a day
later (it is dropped without an error); that bytes left by a failed write are always found (bytes
with no row are not); that clean-up is prompt during a storage outage; that a reference the app
keeps to a blob outside `vein_attachments` protects it.

A PNG source over 16 MiB (wave 4, ruling W4-41; built by WP-43a, Task 7): a variant of a source
whose bytes start with the PNG signature and are over 16,777,216 bytes fails `TooLarge` before it
is decoded (exactly 16,777,216 bytes is decoded; the stored type is not what is judged), because
Blood's `image` package cannot decode such a file (it answers `Malformed`, which reached a user as
`Integrity`; `plans/upstream.md`). The limit is on the file's size, not its pixels; other formats
keep the 50 MiB source limit above. The check is conservative: Task 7 found Blood's own 17.8 MB
PNG decodes on 0.0.25 (the failing files were `ffmpeg`'s, with many `IDAT` chunks).

`Files.show` always sends `X-Content-Type-Options: nosniff`, and `Content-Disposition: inline` only
for `image/png`, `image/jpeg`, `image/gif`, `image/webp` and `application/pdf`; everything else,
every `text/*`, `image/svg+xml` and HTML included, is an `attachment` (ruling W3-8). `inline` needs
a stored type in that list that the sniffer also names from the file's first bytes (31-inline);
every file not served `inline` (an attachment, a declared but unrecognised PDF or image
included) carries `Content-Security-Policy: default-src 'none'; sandbox` and no inline file does
(31-csp; keyed on the disposition, final review); `redirect` sends only an inline file to `Blobs.url` and serves every other type itself
(31-redirect). Bytes the sniffer recognises as HTML or SVG are stored as such and served as an
attachment. `Files.show` and `Files.redirect` answer 404 unless the filename segment is the blob's
own name as `signed_path` writes it (`/`, `\`, control bytes and DEL written `_`, an empty or
all-dots name `file`, then percent-encoded outside `[A-Za-z0-9._-]`); the segment never locates
anything. A signed path lasts at most 7 days. `Blobs.Disk` and `Blobs.Memory` answer `NotFound`
for a key that is not 28 characters of `[a-z0-9]` on every operation; `remove` of a missing key
succeeds; `Blobs.Disk` creates files `0600` and its key folders `0700` and does not `fsync`; its
`put` writes a temporary file `<path>.<n>.tmp` it creates exclusively (16 tries, then `Io`) and
renames it over `<path>`, so two writes of one key at once each write their own file and the last
rename wins (31b-tmp); a crash can leave a `.tmp` file (`sweep_disk_tmp`).
`Files.Live` counts the bytes of whole-file replies being built and answers 503 with
`Retry-After: 1` when a reply would take the count past 256 MiB (31-serve); `disk_upload` reserves
its token's `byte_size` against the same 256 MiB count while it checks and stores the bytes, and
past the cap it answers 503 with `Retry-After: 1` (31b-inflight). That count does not bound the
request body: at 0.0.23 `BodyPlan.Spool` is not built, so the server has read the whole body (up
to 100 MiB) into memory before `disk_upload` runs; the bound on bodies held at once is
`Site.Root.check_head`'s per-process cap on concurrent disk-upload bodies (final review S1: 4, see
below). A single-`Range` reply is not counted; it holds at most its part, under 64 MiB. Peak memory per whole-file request is the file's size (at most
the 100 MiB `store` takes); the count covers reading and building the reply, not the bytes the
server is still writing to a slow client (31-residual: bounded only by the server's connection
limit until `http` can stream a body). The count is per `Files.Live` instance, so the app provides
`Files.Live` once around its serve. `Files` is
mounted in `Site.Web`, not answered in `Site.Root` (PF-6). At 0.0.23 a body plan is a route's
`RoutePolicy` (`check_head` answers only `Proceed`, `ProceedNoContinue` or `Reply`).
`Site.Root.routes` registers `PUT /vein/files/disk/{token}` with `RoutePolicy { max_body:
.Some(104_857_600), body_plan: .Spool { max_bytes: 104_857_600 } }` (a route's `max_body`
overrides `Config.max_body`; `Spool` arrives `Buffered`); `Site.Root.check_head` is that route's
pre-body gate: it answers 404 for a disk token that does not verify (`disk_upload_bytes`) and 422
for a `Content-Length` other than the token's size, before the body, and answers 503 with
`Retry-After: 1` when `MOST_UPLOADS_AT_ONCE` (4) upload bodies are being taken in by the process
(final review S1); `on_send` and `on_close` give the slot back (by request id, upload route
only), and a slot held longer than twice the server's whole-request time is taken back
(`upload_slot_ns()` = 2 × `http.ServerConfig {}.config.idle_ms`, two minutes; WP-43a, replacing
the literal `UPLOAD_SLOT_NS`), because upstream calls neither hook for a request that fails
mid-body; `Site.Root` needs `std.sys.Clock` and adds `nosniff`, `Referrer-Policy` and
`X-Frame-Options` to the heads it sends (`Exchange.on_send`, when absent). From wave 4 (WP-43a):
a `PUT` with a verified token and no `Content-Length` (a chunked body) answers 411 before its body
(a forged token is still 404 first); and every reply the root answers itself (a guard refusal, a
refused socket upgrade or stream, an upload refused before its body: 404, 411, 422, 503) is
finished by `vein.web.finish_early` (`root_outcome` in the generated `Site.Root`) and writes one
`vein.web.request` record with the upload token, the stream's `s` and the socket's `token`
masked; an accepted upgrade or stream writes none.
Task 1b declared `Files` with `@derive(http.Api)` and no layer, and Blood accepted it, so no
fallback was needed. Every storage URL a view writes (`signed_path`, variant paths) goes through a
URL hole of the gate; their values are relative paths of `[A-Za-z0-9._%/?=-]` with no `&`, `,` or
white space, so every token of a `srcset` passes (W3-32).

`Previewer.Tools` (WP-32, rulings W3-19 and W3-19a): it looks each of `ffmpeg`, `ffprobe` and
`pdftoppm` up itself in `/usr/local/bin`, `/opt/homebrew/bin`, `/usr/bin`, `/bin` (that order),
runs it by absolute path with `env: .Some(["PATH=/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin"])`
(no `*_MASTER_KEY`), `timeout_ns` 30 s, stdout to a file in a fresh folder under
the layer's `work_root` (W3-19b; `Stream.File`), the folder removed afterwards; a tool not found fails
`Unavailable { tool: "<name>" }`, and a failed run's output file is never read. `std.sys.Command`
resolves a bare program name on the parent's `PATH`, not `env`'s (Task 1a probe; `plans/upstream.md`
"Command PATH"). Package tests drive it through a private `Tool` service (`Tool.Live`,
`Tool.Script`), as P71.

The rest of `Previewer.Tools` as built (WP-32, rulings 32-needs, 32-flags, 32-fs, 32-scale):

- Only bytes `vein.mime.sniff` names `video/mp4` or `video/webm` (declared `video/*`) reach
  `ffmpeg` or `ffprobe`, and only bytes it names `application/pdf` (declared so) reach `pdftoppm`;
  anything else is `Integrity` for `still` and `Metadata {}` for `analyze`, with no tool run.
- `ffmpeg` and `ffprobe` take, before `-i`, `-protocol_whitelist file` and the demuxer pinned
  from the sniff (`-f mov` for MP4, `-f matroska,webm` for WebM), so they never probe for a
  format and a container cannot name another file or a URL. A file the pinned demuxer refuses
  fails closed (`Integrity`); a valid file that only another demuxer would open is refused too.
- `ffmpeg`'s output takes `-fs 20971520`. `-fs` is checked between packets, so a single `image2`
  frame is written whole: the 20 MiB read cap below is the real bound on a tool's disk writes, not
  `-fs`. `still` of a video is the frame at one second as a PNG.
- The PDF still is `pdftoppm -png -singlefile -r 72 -scale-to 4096 -f 1 -l 1` (longer side 4,096
  pixels); `pdftoppm` has no write cap, so a dense page at that size may pass 20 MiB (`TooLarge`).
  `analyze` of a PDF is a second, unscaled run at 72 dpi (no `-scale-to`), cropped to the page's
  top-left 4,097 × 4,097 (`-x 0 -y 0 -W 4097 -H 4097`, final review S2: a 20,000-point page costs
  78 MB and 0.26 s instead of 1.6 GB and 5.6 s), and answers the first page's size in points; a
  side of 4,097 or more is `TooLarge`; of a video, `ffprobe -print_format json -show_streams -show_format`'s
  first video stream's size and the format's duration (the JSON read is at most 1 MiB).
- Error mapping: a tool that ran and exited with a non-zero code is `Integrity` (it refused the
  input); one that cannot start or dies by a signal is `Unavailable { tool }`; a run over 30 s is
  `Timeout` (the folder is removed all the same). Every output file and captured stdout is read only up to
  20 MiB (PF-17; `TooLarge` past it, files opened `NoFollow`); a clean exit with no output is
  `Integrity`; input over 100 MiB is `TooLarge` before any tool runs.
- The run folder is `<root>/vein-media-<ns>-<try>` (mode `0700`, created new; a taken name is
  skipped, at most 16 tries). `work_root` is refused (`Io`, no tool runs) when empty, starting
  with `-` or holding anything outside `[A-Za-z0-9/._-]`; it is resolved through
  `std.sys.Fs.resolve` (absolute on the system file system; a result still relative is prefixed
  `./`, so no tool argument starts with `-`), must then start with `/` or `./` in the same
  alphabet, and is made if missing. A layer parameter has no default value at Blood 0.0.23, so a
  generated app passes `"tmp"` (its own `tmp/`, ignored by git). `std.sys.temp_dir()` is not used
  because it needs `std.sys.Env`, which `vein.storage`'s ceiling does not grant (W3-19b: the
  storage package never reads the environment).
  The input is the file `input` (mode `0600`, created new); stderr goes to a file in the folder,
  and for a failed run its first 200 printable bytes go to one Debug record (contracts 24); the
  error carries nothing from stderr.
- `Tool.Live` finds a tool in the four folders above without checking their owner or mode (system
  folders; accepted). A folder that cannot be removed is left behind and the run's own result is
  still the one reported.
- `Previewer.analyze` of an image reads at most 1 MiB of it through `image.probe`; `preview` makes
  the still through `Previewer.still`, records it as a variant of the source (`"preview:still"`)
  and answers the variant of that still.
- A still `Previewer.still` failed `Integrity`, `TooLarge` or `Timeout` is recorded as a
  `vein_variant_records` row of the blob whose `variant_id` is the blob itself, digest
  `preview:still:failed:<integrity|too_large|timeout>`, read by that digest prefix (`LIKE
  'preview:still:failed:%'`, WP-43b); every later `preview` of that blob fails
  with the recorded class without asking `Previewer`; `Unavailable` and source-read failures are
  not recorded; `purge(blob)` deletes the row with the blob's other records. A `timeout` row is
  honoured for one hour from its `created_at`; after that the next `preview` asks `Previewer` again
  and the outcome replaces the row — a still is stored and the row deleted, a recorded failure is
  written in its place with a new `created_at`, an outcome that is not recorded leaves the lapsed
  row — so a timeout under temporary load does not disable a blob's preview and a file that truly
  hangs costs one 30-second tool run an hour. `integrity` and `too_large` rows stay until `purge`:
  the same bytes fail the same way (final review S3, ruling S3-expiry; the replace is
  delete-then-insert, best effort, so two racing requests may each run the tool once). A tool run
  (up to 30 s) and an S3 read with retries block the calling thread — on the serving reactor,
  every other request of the worker — so apps make previews and analysis in a job and answer only
  recorded previews from a request. A tool child has no memory limit of its own (only the 30 s
  budget and the 20 MiB output cap).

`vein.storage.s3.Blobs` (WP-33, ruling W3-14) signs with AWS Signature V4 through `vein.crypto.Keys.mac_with`
(the derived signing key chain), hashes payloads with `std.crypto.sha256`, sends
`x-amz-content-sha256` with the payload hash on `PUT`, the empty payload's hash on `GET`, `HEAD`
and `DELETE`, and `UNSIGNED-PAYLOAD` on presigned `GET` URLs; every request signs `host`,
`x-amz-content-sha256` and `x-amz-date` (plus `content-type` on `put`, `range` on `get_range`).
Retries (33-retry): `500`, `502`, `503`, `504`, timeouts, refused (`Connect`) and broken
(`Transport`) connections, at most 3 attempts, with an in-place capped back-off of 100 ms, 200 ms
(cap 1 s; 33-backoff; W3-14 reworded: no `schedule` dependency); a DNS failure is not retried; on
the last attempt a timeout is `Timeout`, any other transport failure `Io`. Every attempt has a 30 s
total timeout (33-timeout), so a large `get` over a slow link fails at 30 s. `NoSuchBucket` is `Io`
for every operation (33-bucket); otherwise 404/`NoSuchKey` is `NotFound` and 413/`EntityTooLarge`
is `TooLarge`. A body read that answers nothing before the body is done is `Io` (33-chunk), also on
an error reply. Bodies are capped (100 MiB `get`, over is `TooLarge`; error bodies 64 KiB). A key
that is empty, over 1,024 bytes, holds a control byte, or has an empty, `.` or `..` segment is
`NotFound`; an endpoint other than `http(s)://host[:port]` (authority lower-cased, 33-host) or a
bucket outside `[a-z0-9.-]{3,63}` is `Io`; both before anything is sent. A header value with CR or
LF is refused; a tab is signed as sent. `exists` answers `false` for 404 and `Io` for 403 (S3's
answer for a missing key without `s3:ListBucket`); a plain `HEAD` has no body, so a missing bucket
cannot be told from a missing key and also answers `false`. `url(key, expires_in)` reads the stored
type with `HEAD` (a missing key is `NotFound`) and presigns a `GET` signing `response-content-type`
and `response-content-disposition` (`inline` for the W3-8 list, else `attachment`, with no
filename; 31-s3, 33-url) with `X-Amz-Expires` clamped to 1..=604,800; S3 cannot send `nosniff`
through presign parameters, so safety rests on the forced `attachment` and the signed type.

### Direct uploads v1

Vein's own protocol (ruling W3-29; owner Q2). The script is `pkg/vein/storage/js/vein_upload.js`
(WP-31b, Task 19; applied), written into full apps as `assets/vein/upload.js` and pinned `vein/upload`.
From wave 5 a second script runs the same protocol for the rich-text editor:
`pkg/vein/richtext/js/vein_editor_upload.js` (rulings W5-5, W5-13; contracts 20 and 29), with its
own copy of the steps below, then a `POST` to `vein.richtext.EMBEDS_PATH`. `vein_upload.js` does
not change, and the server side of this protocol does not change.

1. The script finds `input[type=file][data-direct-upload-url]` (the app passes
   `("data-direct-upload-url", vein.storage.DIRECT_UPLOADS_PATH)` in the field's attributes). On
   form submit it holds the submit, and per file computes SHA-256 with `crypto.subtle.digest` and
   sends `POST <url>` with JSON `{"filename","content_type","byte_size","checksum"}` and the
   `X-CSRF-Token` header from `<meta name="csrf-token">` (sent only when the URL is same-origin).
2. The reply is `{"key":K,"signed_id":T,"upload":{"method":"PUT"|"POST","url":U,"headers":{…},"fields":{…}}}`:
   `PUT` sends the raw bytes with `headers`; `POST` sends `multipart/form-data` with `fields`
   then `file` (an S3-style form). The script uploads with `XMLHttpRequest` (fetch has no upload
   progress) and never adds the CSRF header to a cross-origin `U`. The script refuses a file over
   100 MiB (104,857,600 bytes) before reading or hashing it: `vein:upload:error {status: 413,
   message: "file too large"}`, no request sent.
3. On success it adds `<input type="hidden" name=<the file input's name> value=T>`, disables the
   file input, and submits the form. Events on the input, bubbling, `CustomEvent` with `detail`:
   `vein:upload:start {file}`, `vein:upload:progress {file, loaded, total}`,
   `vein:upload:end {file, key, signed_id}`, `vein:upload:error {file, status, message}`; an error
   re-enables the submit and does not submit.

The request for a target answers 400 for a body that is not one JSON object with the four keys of
their kinds, 413 for a body over 4 KiB or a size over 100 MiB, 422 for a value outside its limits
(size 0 included); unknown keys are ignored. The disk target is `PUT FILES_PATH/disk/<token>` with
the recorded type as `Content-Type`; `disk_upload` answers 404 for a bad token or a gone row, 422
for another length or checksum, 204 when stored. The disk `PUT` passes the visit, so it carries the
CSRF header too. Direct uploads take up to 100 MiB (WP-FIX17, ruling F1-seam): the generated
`Site.Web` opens the visit with `Visit.open_within(req, config, body_limit(req, config))`, which
answers 100 MiB for `PUT /vein/files/disk/{token}` (one segment) and `params.max_bytes` for every
other request, so the visit's 413 no longer refuses an upload over 8 MiB; a `POST` of 8 MiB + 1 to
that path and a `PUT` beside it stay 413. `Site.Root.check_head` answers 404 for a disk token that does not verify and 422
for a `Content-Length` other than its size, before the body. `Blobs.S3.upload_target` (now
`vein.storage.s3.Blobs`) signs `host`, `content-length`, `content-type` (plain media type, else
octet-stream) and `x-amz-checksum-sha256`, and hands back `Content-Type` and
`x-amz-checksum-sha256`; the bucket's CORS must allow them.

Limits as built (31b-from-signed, 31b-type, 31b-quota): `blob_from_signed` cannot check that the
bytes exist (its seam has no `Blobs`), so a form submitted before its upload finished attaches a
byte-less blob and `show` answers 404; checking would need `needs { Blobs, sql.Db,
vein.crypto.Keys, std.sys.Clock }`, a seam change not made. An S3 direct upload is never sniffed,
so its row keeps the W3-8 list type (often `application/octet-stream`, served as an attachment).
In generated full apps `POST /vein/files/direct_uploads` is limited to 60 per hour
(`UPLOAD_TARGETS_PER_HOUR`, in `app/site.blood`): from wave 4 (WP-43a) per signed-in user when the
session's `user_id` is 1 to 20 decimal digits (the authentication generator's shape; cache key
`vein.web.rate:vein.storage.direct_uploads:user:<id>`, 429 with `Retry-After: 3600`), else per
client through `vein.web.rate_limit` (key `vein.storage.direct_uploads`; 429 with `Retry-After`);
the two counts are separate. `Site.Live` needs `vein.web.Current, vein.web.Session,
vein.cache.Store`. Without `web.trusted_proxies` every signed-out client shares one counter, and
the memory cache counts per process, so set trusted proxies in production (Task 16's production
config does).

The blob key is reported in `vein:upload:end`; the server accepts only the signed id
(`blob_from_signed`, purpose `vein.storage.direct`, 1 hour). The blob row is created at step 1;
an upload never finished leaves an orphan row and no bytes (`sweep_unattached` removes it after
the grace period, at least two hours). `direct_upload`
answers 422 for `byte_size` 0 and 413 over 100 MiB (PF-28). `data-direct-upload-url` is not a URL
position for the gate, so the app passes the constant and Vein never writes a request value there
(W3-32).

The lists the script must agree with are `tools/vein-check/js.blood`'s constants (rule
`JsProtocol`, W3-30), copied here:

| Constant | Values |
|---|---|
| `UPLOAD_REQUEST_KEYS` | `filename`, `content_type`, `byte_size`, `checksum` |
| `UPLOAD_REPLY_KEYS` | `key`, `signed_id`, `upload`, `method`, `url`, `headers`, `fields` |
| `UPLOAD_DETAIL_KEYS` | `file`, `loaded`, `total`, `key`, `signed_id`, `status`, `message` |
| `UPLOAD_EVENTS` | `vein:upload:start`, `vein:upload:progress`, `vein:upload:end`, `vein:upload:error` |
| `UPLOAD_TEXTS` | `data-direct-upload-url`, `csrf-token`, `X-CSRF-Token` |
| budget | 6,144 bytes (`allowed_scripts`) |

How `JsProtocol` reads the script (Task 1b ruling 8): every `vein:upload:*` name is an event of the
list and every event appears; every lowercase snake_case name is a protocol key (JavaScript is
camelCase, so a misspelt key is caught); every request, reply and detail key appears as a whole
word; the three texts appear; every non-comment line naming `X-CSRF-Token` has `location.origin`
on it or within the 5 lines above (so the header name sits on a line inside the same-origin
branch, with no `const` alias). The script's form and style are W3-27 (`JsStyle`; contracts 20,
"Vein-authored scripts").

## 20. `vein.cable`

```blood
namespace vein.cable

@derive(Copy) pub enum Error { Closed, Backend, TooLarge, Signature(vein.crypto.Error), Refused }   // Refused: wave 4, L-topic-split

// Wave 4 (WP-43c; ruling L-topic-split): the channel side's own topic space.
pub const CHANNEL_TOPIC_PREFIX: str = "vein.channel:"
/// Publishes `data` (one JSON object) to the sockets following channel stream `stream`, on the
/// topic `CHANNEL_TOPIC_PREFIX + stream`: server code's way to reach them.
pub fn publish_to_channel(stream: str, data: str) needs { PubSub } fails { Error }

pub service PubSub {
    fn publish(topic: str, payload: [u8]) fails { Error }
    /// Messages on `topic` after `cursor`, oldest first, appended to `out`, each with its own
    /// cursor (lead ruling L1: a reader can stop after any message and resume exactly there);
    /// returns the new cursor: the last message's, or `cursor` when there is none. Never waits.
    fn poll(topic: str, cursor: u64, mut out: Vec<Polled>) -> u64 fails { Error }
    /// The cursor a new subscriber starts from.
    fn head(topic: str) -> u64 fails { Error }
}
/// One message `PubSub.poll` answers: its cursor (`id`) and its payload.
@derive(Eq, Show) pub struct Polled { pub id: u64, pub payload: Vec<u8> }
pub layer PubSub.Memory: PubSub
pub layer PubSub.MemoryWith(config: Config): PubSub needs { std.sys.Clock }                    // wave 4, L-cable-config
pub layer PubSub.Db: PubSub needs { sql.Db, std.sys.Clock, std.Log }
pub layer PubSub.DbWith(config: Config): PubSub needs { sql.Db, std.sys.Clock, std.Log }       // wave 4, L-cable-config
// vein.cable.pg (34c-pool, PF-12):
//   pub layer vein.cable.pg.PubSub(config: vein.cable.pg.Config, pool: sql.pg.Pool): vein.cable.PubSub
//     needs { sql.Db, sql.pg.Pg, std.sys.Net, std.sys.Dns, std.sys.Poll, std.sys.Clock, std.sys.Random, std.sys.TlsRoots, std.Log }
//   (`sql.pg.Pool` is a struct, so it is a layer argument and cannot be a `needs` entry)
// vein.cable.redis:
//   pub layer vein.cable.redis.PubSub(config: vein.cable.redis.Config): vein.cable.PubSub
//     needs { std.sys.Net, std.sys.Dns, std.sys.Poll, std.sys.Clock, std.sys.Random, std.sys.TlsRoots, std.Log }
// vein.cable.pg.Config { pub channel: str = "vein_cable", pub retention: std.time.Duration = std.time.seconds(86_400) }
// vein.cable.redis.Config { pub url: std.Redacted<str> = std.Redacted.new("redis://127.0.0.1:6379"), pub prefix: str = "vein:cable:",
//     pub retention: std.time.Duration = std.time.seconds(86_400) }
//   (`url` may embed a password; ruling P33)

// What this process's streams listen to (ruling W3-4; `listeners.blood`). `answer` runs in the
// app's `Site.Root` and `pump` in its `Site.Tick`; `http.SseHub` cannot list its topics, so the
// cable keeps this registry for the tick to read.
/// The topics each open stream listens to, and the streams that asked to resume a topic.
pub service Listeners {
    /// Records that `conn` listens to `topic`, resuming after the cursor `after` when the client
    /// sent `Last-Event-ID`. `false` when a limit of `ListenerLimits` refuses it.
    fn watch(conn: http.ConnId, topic: str, after: Option<u64>) -> bool
    /// Forgets every topic `conn` listens to.
    fn unwatch_all(conn: http.ConnId)
    /// Every topic some stream listens to.
    fn topics() -> Vec<str>
    /// Connections that asked to resume `topic` after a cursor (`Last-Event-ID`); cleared when read.
    fn backlog(topic: str) -> Vec<(http.ConnId, u64)>
}
/// The limits of a listener registry: topics in all, and topics per connection.
@derive(Copy)
pub struct ListenerLimits { pub max_topics: u64 = 10_000, pub max_topics_per_conn: u64 = 32 }
// WP-34a declares: pub layer Listeners.Memory(limits: ListenerLimits): Listeners

// The cable's part of the app's root `http.Exchange` (`Site.Root`, design 7; ruling S4).
/// The path the stream routes answer under; a page subscribes with
/// `STREAM_PATH?s=<signed_stream(name)>` (`stream_path`, ruling W3-4).
pub const STREAM_PATH: str = "/vein/cable/stream"
/// Registers the stream routes on the root exchange's router.
pub fn routes(mut b: http.RouterBuilder) fails { http.RouteConflict }
/// The outcome for a stream route: an SSE stream subscribed in `http.SseHub` for the topic the
/// signed stream name carries, and recorded in `Listeners`. A bad token answers 404 and
/// subscribes nothing (ruling W3-5). `None` for any other route.
pub fn answer(meta: http.RequestMeta, req: http.Request) -> Option<http.Outcome>
    needs { http.SseHub, vein.crypto.Keys, Listeners }
/// Forgets the subscriptions of a stream that closed (from `Exchange.on_close`), in
/// `http.SseHub` and in `Listeners`.
pub fn forget(meta: http.RequestMeta) needs { http.SseHub, Listeners }
/// The read position of each listened topic, kept by the app's `Site.Tick` between pumps.
pub struct Cursors { priv ... }
pub fn Cursors.new() -> Cursors
/// The signed stream name a client subscribes with: `<base64url(name)>--<hex mac>`, made with
/// `Keys.mac` under the purpose `vein.cable.stream`, with no expiry (ruling W3-5).
pub fn signed_stream(name: str) -> str needs { vein.crypto.Keys }
/// The path a page subscribes to stream `name` with: `STREAM_PATH?s=<signed_stream(name)>`
/// (ruling W3-4).
pub fn stream_path(name: str) -> str needs { vein.crypto.Keys }
/// Called from the server tick (`http.Ticker.on_tick`): moves new messages for the topics
/// `Listeners` holds to the connected clients through `http.SseHub`, serving each
/// `Listeners.backlog` first. Never waits.
pub fn pump(mut cursors: Cursors) needs { PubSub, http.SseHub, Listeners, std.Log }
// `config.blood` (wave 4, ruling W4-41): the cable's long-lived settings.
@derive(Copy)
pub struct Config { pub retention: std.time.Duration = std.time.seconds(86_400) }   // 24 hours
pub fn schema_sql(dialect: sql.Dialect) -> str
/// PF-11: `PubSub.Db`'s steps, shared with `vein.cable.pg.PubSub` (same table).
/// Stores one message and answers its id; on every 100th `publishes` it first trims up to 500 rows
/// older than `config.retention` (24 h by default; below zero read as zero) — a failed trim logs
/// `Warn` on `vein.cable` (`op: "trim"`) and the message is still stored. `TooLarge` past 64 KiB
/// or a 512-byte topic; `Backend` on a failed insert.
pub fn store_message(topic: str, payload: [u8], publishes: u64, config: Config = Config {}) -> u64 needs { sql.Db, std.sys.Clock, std.Log } fails { Error }
/// At most 100 messages of `topic` after `cursor`, each with its id, appended to `out`; answers the
/// last id or `cursor` (lead ruling L1).
pub fn read_polled(topic: str, cursor: u64, mut out: Vec<Polled>) -> u64 needs { sql.Db } fails { Error }
/// `read_polled` without the ids (payloads only), same cursor.
pub fn read_messages(topic: str, cursor: u64, mut out: Vec<Vec<u8>>) -> u64 needs { sql.Db } fails { Error }
/// The topic's highest id, or 0.
pub fn newest_message_id(topic: str) -> u64 needs { sql.Db } fails { Error }
```

Wave 3 (rulings W3-4, W3-5, W3-6; WP-34a done in Task 2). The functions above are real; the
layers `PubSub.Memory`, `PubSub.Db` and `Listeners.Memory` are declared by
WP-34a. A stream token is checked with `Keys.mac_matches` (constant time, rotation): a token that
is forged, truncated, signed for another purpose or another name, or longer than 4 KiB answers 404
and subscribes nothing in `Listeners` or the hub (Review Focus 1). `vein.crypto.verify` is not
used: it needs `std.sys.Clock`, which `answer` does not have, and stream names are long-lived page
attributes (Turbo's model), so a leaked page keeps its subscription until the key rotates; a
token cannot be revoked otherwise (release-note known limit).
`SseHub.publish` writes every `\n` in `data` as a new `data:` line and ends the frame with a blank
line (Task 1a probe), so a multi-line Turbo Stream goes out as one frame's `data` unescaped. The
tick runs only when `ServeOptions.tick_ms` is set (W3-3; Task 1a probe: 0 ticks in 800 ms with
`.None`, 9 with `.Some(100)`).

Event ids (lead ruling L1): every frame carries its own message's cursor (`Polled.id`), so a
client that drops anywhere in a batch resumes right after the last message it received. A stream
that sent `Last-Event-ID` leaves the hub for the tick, gets at most 100 messages after its own
cursor with `push_to`, and rejoins the hub once caught up (else it stays in `Listeners.backlog`).
At most 16 streams catch up per tick across all topics; the others wait in the backlog, out of the
hub (34a-catchup). A refused `push_to` stops that stream's batch and leaves it in the backlog
after the last message the hub took (34a-refused, L1); it skips its next turn (L2). When a
catch-up read answers nothing from behind the topic's cursor, `PubSub.head` must answer before the
stream rejoins the hub; that head is one of the tick's 16, and with none left the stream waits in
the backlog for a later tick (WP-43b); a failed head (a Redis back-off window) leaves it in the
backlog (L3). A
stream whose queue is full misses live `publish` frames as the hub's overflow handling decides
(best-effort). Budgets (L2, L6): `pump` reads at most 64 topics per tick, round-robin — topics
read for the first time first, while the tick's 16 `PubSub.head` calls last, then the read topics
in turn; the topics read go to the back and, when all were read, the order still moves on by one,
so the catch-up turns start at another topic every tick; a topic whose head failed is not asked
again for 2 ticks, doubling to 64. Cost: at most 64 polls (with `PubSub.Db`, one indexed query
each) and at most 16 heads per tick in all, plus one poll per catching-up stream; with more
than 64 listened topics a topic is read every `ceil(topics / 64)` ticks.
`vein.cable.pg.PubSub` and `vein.cable.redis.PubSub` are the scale path. `SseHub` writes CR, LF
and CRLF in `data` each as a new `data:` line, so a payload cannot inject a field.

Topics (wave 4, WP-43c; ruling L-topic-split, which REPLACES wave 3's shared-namespace ruling,
under which a channel's `Broadcast` of client JSON reached Turbo event streams of the same name as
markup, audit finding A-2). A channel's stream and a Turbo event stream of the same name are
different topics. The sockets follow, poll and publish the `PubSub` topic `CHANNEL_TOPIC_PREFIX +
stream` for every `Confirm { stream }` and `Broadcast { stream, data }`; a channel stream is 1 to
499 bytes (512 less the prefix), and a longer confirm is rejected `refused`. An event stream reads
the topic of its own name; `answer` refuses (404, as a bad token) a well-signed name that begins
with the prefix; `vein.turbo.stream_from(name)` writes nothing and `vein.turbo.broadcast(name, …)`
fails `Refused` for such a name. Names are compared as raw bytes; nothing truncates.
`publish_to_channel(stream, data)` fails `Refused` for an empty stream or `data` that is not one
JSON object (64 KiB, depth 32), `TooLarge` past 499 bytes, else `PubSub.publish`'s failures.
Messages stored under the old shared names are not migrated (trimmed by age); after the upgrade an
`EventSource` reconnecting with `Last-Event-ID` can still replay channel JSON stored before the
deploy under a shared name, for up to the retention period (24 hours by default), so an app that
had a channel and an event stream of one name clears `vein_cable_messages` at deploy or accepts
that window.

Budget and cap (wave 4, WP-43c; ruling L-cable-budget, audit finding C-1: one signed-in user could
grow the table by about 5 MiB a second for 24 hours through a relaying channel). Each socket hands
`receive` at most 64 KiB of message bytes per one-second window (at least `max_message_bytes`),
beside the 64 messages; a message that would pass it waits in the reader and the socket is not
read until the window ends (no close, no error; no other socket is stalled). A socket is read
while its reader holds less than `max(64 KiB, max_message_bytes + 14)` bytes, so a message of
65,529 to 65,536 bytes no longer stalls its own socket (C's question 8, real, fixed). After each
insert, `PubSub.Db`, `PubSub.DbWith` and `vein.cable.pg.PubSub` (through `store_message`) delete
the topic's rows behind its newest 1,000: `DELETE FROM vein_cable_messages WHERE topic = $1 AND id
<= (SELECT id FROM vein_cable_messages WHERE topic = $2 ORDER BY id DESC LIMIT 1 OFFSET $3)`, 1,000
bound; it runs on every publish (the 100th-publish counter spans topics). A failed cap (wave 4,
WP-43c-2, part 1's re-review minor (d); both layers' docs say so): `PubSub.Db` and `PubSub.DbWith`
log `Warn` (`op: "cap"`) and the message is still stored, on SQLite and on PostgreSQL outside a
caller's transaction; inside a caller's PostgreSQL transaction (`sql.InTx`) the failed statement
aborts it and the caller's commit fails (the message goes with the rest of its work).
`vein.cable.pg.PubSub` runs the cap inside the publish's own transaction, so a failed cap logs the
`Warn`, fails the publish (`Backend`) and stores nothing (the 100th publish's retry runs the cap
again).
`PubSub.Db` on PostgreSQL inside `sql.InTx`: the cap's `DELETE` row-locks a topic's oldest rows
until commit, so two transactions broadcasting on one topic wait on each other, and two on two
topics in opposite orders can deadlock (`vein.cable.pg.PubSub` is not affected).
`vein.cable.redis.PubSub` and `PubSub.Memory` already kept 1,000. A relayed message is stored for
the retention period; catch-up from `Last-Event-ID` reaches at most a topic's newest 1,000.
Measured on PostgreSQL 19.0 (`vein-pg cable.`, 10 of 10; 1,150 publishes leave 1,000 rows); not
run on 15.

`PubSub.Db` (W3-6): table `vein_cable_messages (id <autoincrement key>, topic TEXT NOT NULL,
payload BYTES NOT NULL, created_at BIGINT NOT NULL)`, index `(topic, id)`; `poll` reads at most
100 rows after the cursor; `head` is the highest id; retention 24 h, trimmed in batches of 500 on
every 100th publish (before the insert; a failed trim logs `Warn` and the message is still stored,
34a-trim); a second index on `created_at` serves the trim (34a-index); a payload over 64 KiB fails
`TooLarge`. Guarantee: best-effort; on PostgreSQL concurrent publishers may commit ids out of
order, so a reader may miss a message (reproduced on PostgreSQL 15 and 19, `vein-pg
cable.db_out_of_order`; use `vein.cable.pg.PubSub` there; a generated PostgreSQL full
app provides it over a pool of its own, final review L7). `store_message`, `read_polled` and
`newest_message_id` (above) are `PubSub.Db`'s steps; Task 11's `vein.cable.pg.PubSub` calls them instead of
copying SQL (PF-11).

`vein.cable.pg.PubSub` (WP-34c, 34c-pool, 34c-order) stores with `store_message` inside a transaction holding
a per-topic `pg_advisory_xact_lock`, so per topic ids commit in order (no skipped message), then
`NOTIFY`s the topic after the commit; a failed `NOTIFY` logs `Warn` (`op: "notify"`) and the
message stays (34c-notify). Notifications only mark topics dirty, and `poll` reads a topic only
when it was notified, is new, was asked for from behind, filled a page, or was last read a second
or more ago (the 1 s sweep), so a lost notification delays a message by about a second, never
loses it (34c-sweep). The first `poll` or `head` of each pump pass (a pass ends when a topic is
asked again) takes, without waiting, at most 1,000 notifications; a notification arriving during a
pass is taken at the start of the next (H18, WP-43b). Its listening connection is leased from the `pool` argument for the layer's
lifetime; give it a small pool of its own (`max_size: 1`, a short connect timeout), not the app's
request pool. A failed attempt to listen logs `Warn` (`op: "listen"`) and is retried 5 s after it
returned (stamped after the attempt), doubling to 60 s, reset once listening works; with no free
connection in the pool (`Pool.stats`) no attempt is made (34c-relisten). Known limit: while
PostgreSQL cannot be reached, one attempt per back-off window waits inside the tick until the
connect fails; measured on PostgreSQL 15 and 19 (not asserted by a check): one poll per back-off
window waited the pool's connect timeout (10 s with `sql.pg`'s default) when the server could not
be reached; a restarted server refused connects at once (no poll over 30 ms) and listening resumed
within one back-off window of the server answering (WP-3A-a). Give the cable's pool a short
`connect_timeout` in its URL. That bound holds for a server that refuses or closes connections
only: a server that accepts the connection and then does not answer (a paused one) may stall the
connect too, past the timeout (not measured; wave 4, ruling L-db-hang-scope; the hung-server
limit below). A topic in a log line is its first 64 bytes, every byte outside
printable ASCII written `?` (34c-logtopic). Inside a caller's transaction (`sql.InTx`) the publish
is a savepoint and the topic's `pg_advisory_xact_lock` is held until the caller commits (other
publishers on the topic wait; two transactions publishing on two topics in opposite orders can
deadlock; the `NOTIFY` goes before the caller's commit, so the message arrives by the sweep). The
100th publish's retry without the trim follows any failure, so a commit whose reply was lost
stores the message twice. Run on PostgreSQL 15 and 19 (WP-3A-a): inside a caller's transaction the
topic's lock is held to the caller's commit (a publisher elsewhere waited the whole hold), the
`NOTIFY` is sent before that commit so the message reaches readers by their 1 s sweep, and a
failed 100th publish stores the message once, in a caller's transaction too (a double store needs
a commit whose reply was lost, which was not reproduced). Every 100th publish trims rows older
than `vein.cable.pg.Config.retention` (24 h) through `store_message`. A publish waits for as long
as another transaction holds its topic's lock, with no time limit (wave 4, ruling L-lock-wait): no
`lock_timeout` is set, because the publish may run inside the caller's transaction, where
`SET LOCAL lock_timeout` would change the caller's own lock timeout. So a publisher on a request
path can wait on a long transaction that published on the same topic.

Known limit, a PostgreSQL server that hangs (wave 4, ruling L-db-hang-limit, which closes
L-db-hang, its scope widened by ruling L-db-hang-scope; Task 6b's measured outage; upstream
https://github.com/anomalyco/blood/issues/10933, `plans/upstream.md`): "A PostgreSQL server that
stops answering without refusing connections (a hung server, a network partition) stalls every
process that queries it: Blood 0.0.25's `pg` has no read deadline, so a query waits until the
database answers. In the app's server the worker that runs the query answers nothing meanwhile,
its health check `/up` and the mail relay's route included. `jobs work` (and with it inbound
mail's routing jobs), `jobs schedule`, `jobs relay`, `db migrate` and `serve --prepare` stop where
they are. While a page follows a live update the cable's pump queries every second, so the
server's stall begins at once; otherwise it begins with the first request that reads the
database. It ends the moment the database answers again. A database that refuses or drops
connections does not stall the server: requests that need it fail once the connect fails (500;
at once when it is refused), `/up` keeps answering, and while a page follows a live update the
cable logs its store's failures (at most once per 5 to 60 seconds per operation and topic,
below). A connect timeout bounds only that case: a server that accepts the connection and then
does not answer (a paused one) may stall the connect too (not measured)." Measured in fix part 2's Step A
(PostgreSQL 15.20, `docker pause`, one worker, `sample` stacks): the one blocking call is
`pg.conn_read_exact` → `pg.TcpTransport.read_some` → `read(2)` on the app's request pool, reached
from `Site.Tick` → `vein.cable.pump_topic` → `vein.cable.pg.PubSub.poll` (a stream open, then the
pause), from `vein.cable.first_cursor` → `PubSub.head` (a stream opened during the pause), and
from any request that reads the database (`GET /posts`, no stream). No code change in 0.6.0:
0.0.25 offers no bound, and a thread for the cable alone would leave the first database request
stalling the worker anyway. Measured with `docker stop` (refused connections, a stream open):
`/up` 200 throughout (slowest 11 ms), `GET /posts` 500 in 0.7 ms, and the server whole once the
database is back.

Store failures in the pump are logged sparingly (wave 4, ruling L-cable-warn-rate): a `PubSub`
failure of the pump (`poll`, `head`, a socket's `publish`) is logged `Warn` on `vein.cable`
(`pub/sub failed`, `op`, `topic`, `failures`) at most once per window per operation and topic:
the first at once, then once per window of 50 ticks doubling to 600 (5 to 60 seconds at a 100 ms
tick; `WARN_WINDOW_TICKS`, `WARN_WINDOW_MAX_TICKS` in `streams.blood`), each with the failures since
the last record, this one included; a success writes those still held and ends the count, so the
next failure is written at once. At most 1,000 operation and topic pairs are counted
(`WARN_TRACKED_MAX`); past them a failure is written every time. The window is counted in ticks,
not by the clock. Measured (`docker stop`, 96 s, PostgreSQL 15.20): 6 `op=poll` records
(`failures` 1, 50, 100, 200, 400, then 205 at recovery), where there were 827 in 84 s before.

`vein.cable.redis.PubSub` keeps one sorted set `{<prefix><topic>}` and one never-expiring counter
`{<prefix><topic>}:seq` per topic (a Redis Cluster hash tag: one slot per topic, 34c-hashtag);
`publish` is one atomic `EVAL` (INCR, ZADD, trim to 1,000, PEXPIRE `Config.retention` on the set
only) and is never retried; `poll` is one `EVAL` (`POLL_SCRIPT`) that reads the counter and the
range together; `head` is `GET {<prefix><topic>}:seq`. The counter never expires (34c-counter). A
counter lost alone (an `allkeys-*` eviction) starts again one above the set's highest sequence.
When both keys are lost (`FLUSHDB`, a failover before replication, the set's expiry together with
the counter's eviction), the sequence restarts at 1. A reader whose cursor is above the counter is
then served, by the same `poll`, the messages at or below the counter (all published since the
restart), oldest first, and its cursor moves to the new sequence: none skipped, none read twice.
One `Warn` (`op: "poll"`, `error: "restart"`) is logged each time a reader moves. A client can
take the same branch on purpose: a `Last-Event-ID` forged above the counter replays at most 100 of
the topic's retained messages to it (messages its stream token already lets it read) and logs one
`Warn` per such reconnect. One counter per topic ever published stays for good; run Redis with
`maxmemory-policy noeviction`. Run on Redis 7.4.12 (WP-43b fix round 1). There is no notification
path: `redis.Client.pop_push` pops frames without I/O, but they arrive only while another reply is
read on a subscribed connection (ruling 43b-pop-push). After a
failed call it sends nothing for a window of 1 s doubling to 30 s (reset by a success):
`publish`/`head` fail `Backend` at once and `poll` answers nothing new; one `Warn` per window
(34c-redis-backoff). An empty hash tag (an empty prefix and a topic that is empty or starts with
`}`) gives `CROSSSLOT` on a cluster; documented. Replies of the wrong shape fail `Backend` with a
`Warn` naming a fixed kind (34c-reply).

Guarantees: best-effort fan-out; a subscriber that reconnects resumes from its cursor within the
retention window (`PubSub.Db`), otherwise it starts from now. No delivery guarantee to a
disconnected client beyond that window.

Stream start (known limit, lead ruling L5-stream-window; found at 0.7.0, present since wave 3): "now"
for a stream opened without `Last-Event-ID` is the topic's `PubSub.head` at the first `pump` after
`answer` subscribed it, not when its response head was written. `answer` takes no cursor (it has
no `PubSub`). A message committed in between (up to one tick, 100 ms in a generated app; with
`vein.cable.pg.PubSub` the topic's first head also opens the `LISTEN` connection first) is before
the stream's start and is never sent to it: so a broadcast published after a page rendered and
before its stream's first tick does not reach that page. A client that must not miss it opens the
stream with `Last-Event-ID` at a head it read before (the stream then gets every later message,
whichever comes first; gate 8's broadcast check does this, pgcable-report), or the page reloads.
Taking the cursor at render or subscribe time would change this seam and is not decided.

Retention (rulings W4-41, L-cable-config; WP-43b). `vein.cable.Config.retention` (24 hours; below
zero is read as zero) is housekeeping by wall time; cursors stay sequence numbers (DS-3).

- `PubSub.Db` and `PubSub.Memory` are unchanged (24 hours; never).
- `PubSub.DbWith(config)` is `PubSub.Db` whose every 100th publish trims rows older than
  `config.retention` (the same statement, another bound value).
- `PubSub.MemoryWith(config)` is `PubSub.Memory` that, before every 100th publish, drops each
  topic whose newest message is older than `config.retention`. A dropped topic's `head` is 0 and
  its `poll` answers nothing. Cursors keep growing, so a later message on it has a cursor above
  every earlier one.
- `vein.cable.pg.Config.retention` (24 h) reaches `store_message` the same way (run on PostgreSQL
  15 and 19, `vein-pg cable.retention`).
- `vein.cable.redis.Config.retention` (24 h) is the set's `PEXPIRE`, in whole milliseconds, at
  least one. The 1,000-message trim stays and the counters never expire.

Generated full apps read `cable.retention_hours` (24, 1 to 87,600) into this `Config` and
provide `PubSub.DbWith(vein.cable.Config { retention })` on SQLite and `vein.cable.pg.PubSub(
vein.cable.pg.Config { retention }, cable_pool)` on PostgreSQL (built by WP-43a-wire, Task 7b).

The streams are not a mounted `@derive(http.Api)` service: an `http.App` answers with a buffered
response and cannot hold a stream open (ruling S4). The WebSocket endpoint (wave 3) uses the
same root: `Outcome.Upgrade` answers `101` and `Exchange.on_upgrade` hands the detached
connection to the cable.

### WebSocket endpoint (W3-17)

Spike S12 passed (22 of 22 recorded runs; `tools/vein-upstream/spikes/websocket/README.md`), so
WebSocket channels stay in version 1 and W3-31 is not applied. WP-34b (Task 13) built this seam
and the wire protocol below (as built; `sockets.blood`, `upgrade.blood`, `identity.blood`,
`wire.blood`, `frames.blood`, `protocol.blood`).

```blood
pub const SOCKET_PATH: str = "/vein/cable/socket"
@derive(Copy)
pub struct SocketLimits {
    pub max_sockets: u64 = 1_024          // one more is closed with 1013
    pub max_message_bytes: u64 = 65_536   // a larger message (fragments together) closes 1009
    pub max_subscriptions: u64 = 32       // per socket; one more is rejected
    pub max_queue_bytes: u64 = 262_144    // queued for one socket; past it by its own replies it closes 1008, by broadcasts 1013 ("slow")
    pub idle_ms: u64 = 60_000             // no frame from the client for this long closes 1001
    pub max_per_identity: u64 = 8         // one more for one identity is closed 1013
    pub max_anonymous: u64 = 256          // a quarter of max_sockets; one more anonymous socket is closed 1013
}
pub struct Incoming { pub socket: u64, pub identity: Option<str>, pub id: str, pub channel: str, pub received: Received }
@derive(Eq, Show) pub enum Received {
    Subscribe { params: str },
    Message { data: str, stream: Option<str> },    // stream: the one the subscription was confirmed with (L5)
    Unsubscribe { stream: Option<str> },           // likewise
}
@derive(Eq, Show) pub enum Outgoing {
    /// to Subscribe only; the stream is 1 to 499 bytes (the PubSub topic is CHANNEL_TOPIC_PREFIX + stream, wave 4), chosen by the program —
    /// built only from params the channel has checked, never copied from the client; later
    /// `Message`s and the `Unsubscribe` carry it back (L5)
    Confirm { stream: Option<str> }
    Reject { reason: str }                 // to Subscribe only; wins over Confirm
    Reply { data: str }                    // a JSON object, to this subscription alone
    Broadcast { stream: str, data: str }   // a JSON object, published on the stream
    Close { reason: str, reconnect: bool } // {"op":"close",...} then a close frame 1000
}
pub struct Socket { priv ... }             // one adopted socket, opaque
pub service Sockets {
    fn limits() -> SocketLimits
    fn expect(conn: http.ConnId, identity: Option<str>) -> bool    // from upgrade; false: no room (503)
    fn room() -> bool
    fn adopt(conn: http.ConnId, raw: i32, buffered: Vec<u8>) -> bool  // false: past max_sockets, closed 1013 by the next pump
    fn take() -> Vec<Socket>               // the pump's; put gives back the sockets still open
    fn put(move sockets: Vec<Socket>)
    fn refused() -> Vec<i32>
    fn count() -> u64
    fn hold(stream: str, payloads: Vec<Vec<u8>>)          // broadcasts deferred to the next tick, in order
    fn held() -> Vec<(str, Vec<Vec<u8>>)>
    fn lodge(move fd: std.os.Fd)           // adopt's host descriptor, kept between ticks (Blood 0.0.29)
    fn lend(raw: i32) -> Option<std.os.Fd> // the pump's Wire takes it, then lodges it again or closes it
}
pub layer Sockets.Memory(limits: SocketLimits): Sockets
pub fn upgrade(meta: http.RequestMeta, req: http.Request, allowed_origins: [str]) -> Option<http.Outcome>
    needs { Sockets, vein.crypto.Keys, std.sys.Clock }
pub fn adopt(move detached: http.DetachedConn) -> Option<http.DetachedConn> needs { Sockets }
pub fn pump_sockets(mut cursors: Cursors, receive: (Incoming) -> Vec<Outgoing> from { receive } fails E)
    needs { Sockets, PubSub, std.sys.Net, std.sys.Clock, std.Log } fails { E }
pub fn signed_identity(id: str) -> str needs { vein.crypto.Keys, std.sys.Clock }
```

As built (Task 13; rulings in `plans/wp/WP-34b.md`). `upgrade` answers `None` off `SOCKET_PATH`;
on it, in order: an `Origin` that is not `http://` or `https://` followed by exactly the request's
`Host` (case-insensitive, port included) and not in `allowed_origins` answers 403 (a missing
`Origin` and `null` too); a handshake without `Upgrade: websocket`, `Connection: Upgrade`,
`Sec-WebSocket-Version: 13`, a 16-byte base64 `Sec-WebSocket-Key` or `vein-cable-v1` among the
offered subprotocols answers 400; a `token` that `signed_identity` did not make (or made more than
12 hours ago) answers 403; no room answers 503; else `101` with `Sec-WebSocket-Accept` and
`Sec-WebSocket-Protocol: vein-cable-v1`, the verified identity held in `Sockets` for `adopt`
(`upgrade` needs `{ Sockets, vein.crypto.Keys, std.sys.Clock }`: `vein.crypto.verify` needs the
clock, and the identity has to reach the socket `on_upgrade` adopts). `signed_identity` is
`vein.crypto.sign` under `vein.cable.identity`, expiring 12 hours after the wall clock (so it
needs `std.sys.Clock` too); an empty identity or one over 1,024 bytes gives `""`; the query
parameter is `token` (not `t`, so `vein.web.Config.filter_parameters` masks it in logs), read up
to 4 KiB, matched by its exact name; an absent or empty `token` is an anonymous socket. The app
registers `GET SOCKET_PATH` itself (`RoutePolicy { route_kind: .Upgrade }`; `routes` above
registers only the stream route). Limits at `adopt`, with the verified identity: at most
`max_per_identity` (8) sockets per identity and `max_anonymous` (256, `max_sockets / 4`)
anonymous ones, else the socket is closed 1013; limits per client address are the reverse proxy's
(the server gives the app no peer address, P78). `pump_sockets` provides a private descriptor
service (`Wire.Live`; tests use `Wire.Script`, PF-21) and per tick: closes the refused sockets
with 1013; rejects `refused` every subscription a failed `receive` left unanswered last tick (its
id is free again); reads each socket once without waiting (64 KiB, 1 MiB across sockets, the rest
first next tick), welcoming a new one; decodes frames (unmasked 1002, binary 1003, over the
message limit 1009, fragments not UTF-8 1007, ping answered, close echoed; a control frame that is
not final or carries more than 125 bytes 1002); reads each text message as a protocol frame (a
frame with no `op`, or one that is not a string, or otherwise invalid 1007; unknown `op` 1003);
rejects a reused id or one past `max_subscriptions` without asking the app; hands a `message` or
`unsubscribe` to `receive` with the stream its subscription was confirmed with, from the server's
record, never from the client (a message sent right behind its subscribe gets it once confirmed;
lead ruling L5), so a channel routes by it; hands `receive` at
most 32 messages and 32 KiB per socket (the message reaching the budget included) and 1,024
messages in all, and at most 64 messages per socket per second (a socket at its limit is not read
until its second ends; L6), `receive` running while no socket is held (a failure stops the pump and fails
with it; the sockets stay and the messages read after it that tick are dropped); sends the
broadcasts deferred last tick, then polls at most 64 subscribed streams round-robin (a new stream
from `PubSub.head`, at most 16 heads a tick, a stream whose head failed not asked again for 2
ticks doubling to 64 — confirmed meanwhile but hearing nothing; L6; a payload that is not a JSON object is not for sockets and is skipped), queueing at
most 1 MiB of broadcast frames per tick across all sockets (a payload counts once per
subscription it reaches; the first payload of a tick always goes; the rest is deferred in order
by `Sockets.hold`, a stream with payloads kept is not polled meanwhile, and payloads of streams
no one follows any more are dropped), so the kept payloads are bounded by one poll batch per
stream; the CPU of the fan-out grows with payloads × sockets × subscriptions per socket (documented
on `pump_sockets`); pings every 3 s; closes after `idle_ms`; writes each socket once (the rest
stays queued); a queue that its own replies would take past `max_queue_bytes` closes the socket
1008; one that broadcasts would take past it gets `{"op":"close","reason":"slow","reconnect":true}`
and close 1013, so one slow subscriber is told to come back and a flood of broadcasts does not
evict it for good; a closing socket is closed when its queue is written or after 1 s (the two
closes that drop the queue, 1008 and 1013, can land inside a half-written frame; the client then
sees a broken frame, closes 1006, and reconnects after its back-off as for the others). Answers
that break the protocol are dropped with a `Warn` (`op: "answer"`); no identity, token or content
is logged. The app's channels are `struct Channels` in `app/channels.blood` (`names()`, and
`receive`, a `match` on the channel name; Blood 0.0.23 refuses an enum with no variants, 34b-no-enum);
`app/channels.blood` has the anchors `// vein:channels` and `// vein:channel-arms` (contracts 23).

What S12 established for Task 13: the tick reads each adopted socket with one
`std.sys.Net.recv_upto(fd, mut buf, n)` on a descriptor made non-blocking with
`std.sys.Net.set_nonblocking(fd, true)`; `WouldBlock` is matched as
`std.sys.IoError { kind: .WouldBlock, .. }`. `std.sys.Net.send` on a non-blocking socket can fail
`WouldBlock` after a partial write without saying how much went out, so writes use
`std.sys.Net.send_from(fd, tx, from) -> u64` with a per-socket outgoing queue. A message waits up
to one tick before it is read (generated apps tick every 100 ms). A subscription is authorised by
the identity token (`token`) and the channel's own `subscribed` function, which a generated channel
denies by default (contracts 22); the subscribe frame carries no stream token (PF-20). A foreign `Origin` answers 403 and does not upgrade; a frame over the
limit closes with 1009; a socket whose outgoing queue passes its limit is closed (Review Focus 6).
Package tests run over an in-process connection service with a scripted layer; the loopback
`http.WsConn` run is a recorded integration run (PF-21). From Blood 0.0.29 (upgrade 0.0.30, Task 6) `adopt` lodges the
socket's owned `std.os.Fd` in `Sockets` (`lodge`) and `Wire.Live` borrows it per call (`lend`, then
`lodge` again, or close), since a descriptor number no longer turns back into an `std.os.Fd`
without `std.os.Libc`; a connection of a custom `http.Transport` (no host descriptor: `into_fd`
gives it back) is handed back by `adopt`, so the server closes it through its transport.

### Cable wire protocol v1 (W3-28)

Vein's own protocol (owner Q1). WebSocket subprotocol `vein-cable-v1`; every frame is one UTF-8
JSON object of at most 64 KiB with an `op` field.

- Client to server: `{"op":"subscribe","id":S,"channel":C,"params":{…}}`,
  `{"op":"unsubscribe","id":S}`, `{"op":"message","id":S,"data":{…}}`, `{"op":"pong"}`.
- Server to client: `{"op":"welcome"}`, `{"op":"confirm","id":S}`,
  `{"op":"reject","id":S,"reason":R}`, `{"op":"message","id":S,"data":{…}}`, `{"op":"ping"}`
  (every 3 s), `{"op":"close","reason":R,"reconnect":B}`.
- `S` is a client-chosen id of 1 to 64 bytes `[A-Za-z0-9_-]`; `C` matches
  `[A-Za-z][A-Za-z0-9_]{0,63}`; at most 32 subscriptions per socket.
- The identity token (`signed_identity`) travels as the `token` query parameter of the socket URL
  (so `vein.web.Config.filter_parameters` masks it in logs; valid 12 hours), read by the script
  from `<meta name="vein-cable-token">` at every connect and reconnect (WP-FIX17, ruling cable-token:
  the consumer keeps the path and `open()` builds the socket URL each time, so a reconnect after a Turbo
  visit sends the token of the page now shown). The consumer remembers the token it connected with
  and, on every `subscribe` and every `turbo:load`, closes and reopens the socket at once when the
  page's token differs (another user, or none after sign-out; lead ruling L4); a sign-out in
  another tab or device does not reach an open socket.
- Client behaviour: reconnect after a close or error with back-off 0.5 s doubling to 30 s with
  ±20 % jitter, reset only after 10 s connected (not by `welcome` or `confirm`); a socket with no `ping` for 10 s is treated as dead; every
  live subscription is re-sent after `welcome`; `reconnect: false` stops it.
- A frame with no `op`, or an `op` that is not a string, closes 1007. An unknown `op` from either
  side: the server closes with 1003, the client ignores it. Control frames that are not final or
  carry more than 125 bytes close 1002.
- The server's limits: `SocketLimits` (contracts 20, "WebSocket endpoint"), including 8 sockets
  per identity and a quarter of `max_sockets` for anonymous ones (past them, close 1013). A
  subscriber that cannot keep up with broadcasts gets `{"op":"close","reason":"slow",
  "reconnect":true}` and close 1013.

The script is `pkg/vein/cable/js/vein_cable.js` (WP-34b, Task 13), written into full apps as
`assets/vein/cable.js` and pinned `vein/cable` (final review L4: 6,469 bytes, still within 8 KiB). The lists it must agree with are
`tools/vein-check/js.blood`'s constants (rule `JsProtocol`, W3-30), copied here:

| Constant | Values |
|---|---|
| `CABLE_CLIENT_OPS` | `subscribe`, `unsubscribe`, `message`, `pong` |
| `CABLE_SERVER_OPS` | `welcome`, `confirm`, `reject`, `message`, `ping`, `close` |
| `CABLE_KEYS` | `op`, `id`, `channel`, `params`, `data`, `reason`, `reconnect` |
| `CABLE_TEXTS` | `vein-cable-v1`, `vein-cable-token` |
| budget | 8,192 bytes (`allowed_scripts`) |

How `JsProtocol` reads the script (Task 1b ruling 7, review round 1): an op is the string after one
of `op:`, `"op":`, `'op':`, `op ===`, `op !==`, `op ==`, `op !=` or `case` (so `switch` is used
only on `op`); every op found is in the lists; every client op must be sent; server ops are not
required; `vein-cable-v1` and `vein-cable-token` must appear; comment lines (`//`, `/*`, `*`) are
skipped.

### Vein-authored scripts (W3-22, W3-27, W3-30)

The only Vein-authored JavaScript is `pkg/vein/cable/js/vein_cable.js` (WP-34b) and
`pkg/vein/storage/js/vein_upload.js` (WP-31b), and from wave 5 the editor's upload script
`pkg/vein/richtext/js/vein_editor_upload.js` (WP-53; below), each with `js/SHA256SUMS` and `js/README.md`
(purpose, protocol pointer to these contracts, size budget, how it is checked). Embedded per W3-15
(`pkg/vein/gen/generators/scripts/vein_cable.blood`, `vein_upload.blood`,
`vein_editor_upload.blood`, written by `tools/vein-embed`). **Form:** one ES2017 module each, no
dependencies, no build step, not minified, readable source with a header comment naming the
contracts section; exports only (`vein_cable.js`: `createConsumer(url)`; `vein_upload.js`:
`start(root = document)`, which also runs on import; `vein_editor_upload.js`: `class
DirectUpload`). **Budget:** `vein_cable.js` at most 8 KiB, `vein_upload.js` and
`vein_editor_upload.js` at most 6 KiB each (bytes, as committed).

`tools/vein-check` rules (Task 1b), which pass vacuously until each script exists:

- `ScriptPlace`: a `.js` file under `pkg/`, `apps/` or `tools/` other than the three paths above.
  An example app's own `assets/application.js` is the app's code (Q9) and is not covered.
- `JsStyle` (W3-27): ASCII only, LF endings, final newline, no tab, no trailing space, two-space
  indentation (a line whose first non-space byte is `*` may sit one space in, for block-comment
  star lines), at most 100 columns, the size budget, and none of `FORBIDDEN_JS`: `eval(`,
  `new Function`, `Function(`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`,
  `import(`, `setTimeout("`, `setInterval("` (a token that starts with a letter counts only after a
  byte that does not continue a name).
- `JsProtocol` (W3-30): the agreement checks above.
- `Checksum`: each existing script's line in its folder's `SHA256SUMS`.
- `ScriptOwner` (PF-5): the per-file owners of `pkg/vein/gen/generators/scripts/` in
  `plans/wp_map.yml` (`files.blood`, `hotwire.blood` WP-30; `vein_upload.blood` WP-31;
  `vein_cable.blood` WP-34; `lexxy.blood` and `vein_editor_css.blood` WP-50;
  `vein_editor_upload.blood` WP-53).
- `ForeignNamespace` (Task 20, owner decision F4): in every `.blood` file under `pkg/` (tests
  included, manifests not), a `namespace` line or a qualified item name (`layer`, `fn`, `struct`,
  `enum`, `service`, `const`, `trait`, `bundle`, `type`) that is not the nearest manifest's package
  name or under it. A name whose first segment is capitalised (`Store.Db`, `Wire.Live.read`) is
  relative to the file's namespace and is not read; comments and string literals (plain, block,
  raw: generator templates and goldens) are not code (contracts 1, "Namespaces").

**The third script and the vendored editor (wave 5; owner decisions E1 to E3, rulings W5-2 to
W5-5, W5-13 and W5-15).** `pkg/vein/richtext/js/vein_editor_upload.js` (WP-53) is the third and
last Vein-authored script, with its own `js/SHA256SUMS` and `js/README.md`, embedded as
`pkg/vein/gen/generators/scripts/vein_editor_upload.blood` and written into an app that has the
editor as `assets/vein/editor_upload.js`, pinned `"@rails/activestorage" = "vein/editor_upload.js"`
(Lexxy imports that bare name). Form as above; budget 6,144 bytes. It exports only `class
DirectUpload` with `constructor(file, url, delegate)`, a writable `delegate` (read when it calls,
because Lexxy assigns it after constructing), and `create(callback)`. `create` runs "Direct
uploads v1" (section 19): the SHA-256 of the file and `POST url` with the four keys and
`X-CSRF-Token` (same origin only), the first request's `XMLHttpRequest` handed first to
`delegate.directUploadWillCreateBlobWithXHR(xhr)`; the bytes to the answer's target through an
`XMLHttpRequest` handed first to `delegate.directUploadWillStoreFileWithXHR(xhr)` (Lexxy's
progress bar and abort); then `POST "/vein/richtext/embeds"` with JSON `{"signed_id": S}`, and
`callback(null, {signed_id: url, attachable_sgid: ref, filename, content_type, byte_size,
previewable: false})` from the answer `{ref, url}`, or `callback(error)` on any failure. It
imports nothing (importing `vein_upload.js` would also run its `start()`), so `vein_upload.js`
does not change. The editor element's `data-blob-url-template=":signed_id"` makes the address
Lexxy shows exactly `url` (spike finding b).

The vendored editor is Lexxy (`vendor/lexxy/`, WP-50): `lexxy.js` (the gem's
`app/assets/javascript/lexxy.min.js`, renamed), the gem's four CSS files under their own names
(`lexxy.css`, `lexxy-variables.css`, `lexxy-content.css`, `lexxy-editor.css`), `LICENSE-lexxy`,
`NOTICES` (each bundled library's name, version taken from its npm package, and licence text:
Lexical and its `@lexical/*` packages, DOMPurify, marked, Prism, `@preact/signals-core`, and any
other the bundle carries), `README.md` in `vendor/hotwire/README.md`'s shape and `SHA256SUMS`. It
is embedded as `pkg/vein/gen/generators/scripts/lexxy.blood` (`LEXXY_JS`, one constant per CSS
file, `LEXXY_LICENSE`, `LEXXY_NOTICES`), beside `scripts/vein_editor_css.blood`
(`VEIN_EDITOR_CSS`, the Vein-authored `assets/vein/editor.css` with no `data:` URL, from
`pkg/vein/richtext/css/vein_editor.css` with its own `SHA256SUMS`, which `Checksum` covers; ruling
L5-editor-css), written by `tools/vein-embed`, and pinned `"lexxy" = "vendor/lexxy.js"`. Vendored scripts are not
Vein-authored: `JsStyle` does not read them.

`tools/vein-check` rules, wave 5 (WP-53, W5-13): `ScriptPlace` and `Checksum` know the third
script and `vendor/lexxy/SHA256SUMS`; `JsStyle` holds the third script to 6,144 bytes; `JsProtocol`
has its lists (the upload protocol's keys, equal to `vein_upload.js`'s, a test holds them equal;
the delegate names; the blob keys); `ScriptOwner` rows for `lexxy.blood` (WP-50) and
`vein_editor_upload.blood` (WP-53); a conformance test that the vendored `lexxy.js` still holds
the texts the minified file really has (the lead's ruling L5-surface, accepting W5T1-surface;
spike, "Imports in `lexxy.min.js`"): the dynamic import `import("@rails/activestorage")` as it
appears (double quotes), `.create(`, `directUploadWillCreateBlobWithXHR`,
`directUploadWillStoreFileWithXHR`, and the blob keys it reads, `attachable_sgid`, `signed_id`,
`filename`, `content_type`, `byte_size` and `previewable`; that the stand-in defines `class
DirectUpload`, `create(`, both delegate names and those keys; that its embeds path equals
`vein.richtext.EMBEDS_PATH`; and that every embedded copy equals its source. The constructor call
is minified (`new e(this.file,this.uploadUrl,this)` in 1.0.7: the imported class under a one-letter
name), so `new DirectUpload(` is not in the vendored file and is not held there; WP-53 records the
exact texts it holds in its note. A Lexxy upgrade that moves the held surface fails the gates. The
replay of the stand-in's request sequence (direct upload, then `POST EMBEDS_PATH`) is a test
against a generated app through `vein.testing` (WP-55; the lead's ruling L5-transcript):
`vein.richtext` gains no test dependency.

Fixtures for these rules are in-memory strings in the test source, never `.js` files (PF-24).
Behaviour is tested without a browser (W3-30, owner Q5 (a)): the protocol is data in
`pkg/vein/cable/conformance/protocol_tests.blood` and `pkg/vein/storage/conformance/uploads_tests.blood`,
run against the real server code; a transcript test in Blood replays the exact sequence the script
sends; the checkpoint's manual browser check (Task 17, recorded) covers the rest.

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

pub fn run_jobs<J: std.Json + std.Storable>(run: (move J, mut vein.job.Steps) -> () from { run } fails E) -> u64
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
pub struct Edit { pub path: str, pub anchor: str, pub insert: str, pub optional: bool = false }
/// An `optional` edit whose file or anchor is missing is skipped by `vein generate` (listed as
/// `skip <path> has no line '<anchor>' … add it there by hand: <line>`, or, for an insert of
/// several lines, `… add these lines there by hand:` followed by each line on its own indented
/// line, to paste as printed; ruling L-fw-skip-lines) instead of refusing the
/// plan; `apply_edit` itself still fails `AnchorMissing`. The model generator's `// vein:models`
/// edit is optional (lead ruling G3, so `model` and `scaffold` work in an app made before 0.4.0).
pub struct Plan { pub files: Vec<File>, pub edits: Vec<Edit>, pub notes: Vec<str> }

pub struct Field { pub name: str, pub kind: str, pub nullable: bool, pub references: Option<str> }
pub fn Field.parse(text: str) -> Field fails { Error }          // "title:str", "author:references", "bio:str?"
// kinds: str i32 i64 bool f64 decimal time date bytes json references rich_text (rich_text: wave 4, W4-25)

pub struct AppSpec { pub name: str, pub database: Database, pub api_only: bool, pub vein_source: Source }
@derive(Copy, Eq, Show) pub enum Database { Sqlite, Postgresql }

// Ruling P85: where a generated app finds Vein.
pub const VEIN_REPOSITORY: str = "https://github.com/igbanam/vein.git"
pub const VEIN_VERSION: str = "0.7.0"         // wave 5 (W5-1); 0.6.0 in wave 4 (W4-1); 0.5.0 in wave 3b (B1); 0.4.0 in wave 3 (W3-1); 0.3.0 in wave 2d (H3)
pub const VEIN_TOOLCHAIN: str = "0.0.25"      // the workspace pin; generated manifests, Dockerfile, `vein about`
/// The SHA-256 of Blood's `tools/install/install.sh` at `v${VEIN_TOOLCHAIN}` (wave 4, WP-43a):
/// the generated Dockerfile runs the downloaded installer only when it matches.
pub const BLOOD_INSTALLER_SHA256: str = "274a4dcb8b763c0f565110f77aa764f26b1d46dd071cbed569ecf195ede8adb3"
@derive(Eq, Show) pub enum Pin { Tag { name: str }, Rev { id: str } }
@derive(Eq, Show) pub enum Source { Workspace, Git { url: str, pin: Pin }, Local { dir: str, rev: str } }
pub fn Source.default() -> Source            // Git { url: VEIN_REPOSITORY, pin: Tag { name: "v${VEIN_VERSION}" } }
priv fn check_source(source: Source) fails { Error }   // app() calls it first

// Ruling P87: the contracts 1 graph and the grants derived from it.
@derive(Eq, Show) pub struct PackageRow { pub name: str, pub caps: Vec<str>, pub deps: Vec<str> }
pub fn package_graph() -> Vec<PackageRow>    // public only for tools/vein-check's equality test
priv fn grants_for(direct: [str]) -> Vec<(Vec<str>, Vec<str>)>

pub fn app(spec: AppSpec) -> Plan fails { Error }
pub fn model(app: str, name: str, fields: [Field], version: i64, api_only: bool = false, rich_text_table: RichTextTable = .Absent) -> Plan fails { Error }
pub fn controller(app: str, name: str, actions: [str], api_only: bool = false) -> Plan fails { Error }   // JSON controller and tests when api_only (W2B-5)
pub fn resource(app: str, name: str, fields: [Field], version: i64, api_only: bool = false, rich_text_table: RichTextTable = .Absent) -> Plan fails { Error }     // model + routes, no views
pub fn scaffold(app: str, name: str, fields: [Field], version: i64, api_only: bool = false, rich_text_table: RichTextTable = .Absent) -> Plan fails { Error }
// Wave 4 (Task 5, WP-40g; W4-17, W4-25, L-first-only)
pub fn mailbox(app: str, name: str, pattern: str, version: i64, database: Database = .Sqlite, first: bool = true) -> Plan fails { Error }
pub fn mailbox_packages() -> Vec<str>            // ["vein.mailbox", "vein.mime"]
@derive(Copy, Eq, Show) pub enum RichTextTable { Absent, Present }
pub fn rich_text_packages(api_only: bool) -> Vec<str>   // ["vein.richtext"], and "vein.storage" when api_only
// Wave 5 (Task 7, WP-55; E9, W5-11, W5-15; `generators/editor.blood`)
@derive(Copy, Eq, Show) pub enum EditorFiles { Absent, Present }   // the `vein` tool: does `assets/vendor/lexxy.js` exist?
pub fn editor(app: str, api_only: bool, editor: EditorFiles) -> Plan fails { Error }   // `vein generate editor`
pub fn migration(app: str, name: str, version: i64) -> Plan fails { Error }
pub fn job(app: str, name: str) -> Plan fails { Error }
pub fn mailer(app: str, name: str, actions: [str]) -> Plan fails { Error }
pub fn mailer_packages() -> Vec<str>          // ["vein.mail", "vein.mail.smtp"]: what a mailer adds to package.blood (Tasks 14, 20)
/// The manifest text with `packages` added at `// vein:deps` and `// vein:grants` for `source`;
/// stale grants are replaced, a developer's own grants kept, idempotent. `AnchorMissing` when an anchor is gone.
pub fn package_text(text: str, packages: [str], source: Source) -> str fails { Error }
pub fn channel(app: str, name: str) -> Plan fails { Error }
/// Users migration at `version`; an `--api` app's sessions migration at `version + 1` (`BadName`
/// when there is none). `database` is the app's engine (the tool reads it from `package.blood`): a
/// full app's reset job opens the app's database itself. A full app also needs `mailer_packages()`
/// (the tool adds them). Wave 3, WP-38c, rulings 38c-api and 38c-reset-job.
pub fn authentication(app: str, version: i64, api_only: bool = false, database: Database = .Sqlite) -> Plan fails { Error }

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

**Grants (ruling P87).** Blood 0.0.22, 0.0.23 and 0.0.25 (ruling B10: a generated app's grants are accepted; kept probe F19 `dep_and_grant`: the refusal below, both under 0.0.25) ask for one `Grant` per package an app reaches only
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

**Authentication (wave 3, WP-38c).** A full app gets `app/models/user.blood`,
`app/controllers/{authentication,sessions,passwords}.blood` (the first a request-scoped service,
`user()` and `require()`), `app/mailers/passwords.blood` (through `mailer_plan`; four mailer files
and the preview line replaced), three views plus the mail view, the users migration, edits at
`// vein:jobs` (`PasswordReset { email: str }`), `// vein:job-arms`, `// vein:services`
(`PasswordResets`) and `// vein:layers` (`PasswordResetMail(settings.database.clone())`), and the
app's own tests. An `--api` app gets `User` and `Session` (`token_digest` = hex SHA-256 of
`vein.crypto.token(32)`, 30 days), both migrations and JSON `POST`/`DELETE /session`; it has no
reset. The reset purpose is `priv const RESET_PURPOSE: str = "<app>.password_reset"` (PF-22).
`veincli`: `generate KIND [NAME] [WORDS...]`; `authentication` takes no NAME, other kinds need one
(usage error, exit 2).

**Scripts in the binary (wave 3, rulings W3-15, PF-5).** `pkg/vein/gen/generators/scripts/`
holds one embedded file per script, each owned by the task that owns the script: `hotwire.blood`
(WP-30b: `priv const` byte strings for Turbo, Stimulus and both licences), `vein_cable.blood`
(WP-34b) and `vein_upload.blood` (WP-31b), each written by the Blood program `tools/vein-embed`
(WP-30b created it; kept in the repository; `blood run vein_embed.main -- <source> <namespace.CONST>
[<source> <namespace.CONST> ...] <out>`, one or more pairs then the output file);
they hold constants only. The registry `pub fn script_files(names: [str]) -> Vec<File> fails { Error }`
(`BadName` for an unknown name, `Conflict` for a name given twice; `"turbo"` and `"stimulus"` each
write the script and its `LICENSE-*`; `"vein_upload"` writes `assets/vein/upload.js` alone, no licence file) lives in
`scripts/files.blood` (WP-30b; Tasks 19 and 13 also modify it and
`tools/vein-check/scripts_tests.blood`). Paths in apps: `assets/vendor/turbo.js`,
`assets/vendor/stimulus.js`, `assets/vendor/LICENSE-turbo`, `assets/vendor/LICENSE-stimulus`,
`assets/vein/cable.js`, `assets/vein/upload.js`. A test in `tools/vein-check` asserts the SHA-256
of each embedded script equals its line in `vendor/hotwire/SHA256SUMS` or in the owning package's
`js/SHA256SUMS`. The constants live in `vein.gen` because `veincli` depends on neither
`vein.turbo`, `vein.cable` nor `vein.storage` (section 1).

**Full apps in wave 3 (rulings W3-16, W3-18; owner Q4, Q9).** Generated full apps get live updates
and files by default: `Site.Root`, `Site.Tick`, `http.SseHub.Memory`, `vein.cable.PubSub.Db` (a
PostgreSQL full app: `vein.cable.pg.PubSub(vein.cable.pg.Config {}, cable_pool)` over a pool of its
own, with a `vein.cable.pg` dependency; final review L7),
`vein.cable.Listeners.Memory`, `tick_ms: .Some(100)`; `vein.storage.Blobs.Disk("storage")`,
`vein.storage.Previewer.Tools("tmp")` and `Files` mounted at `FILES_PATH` in `Site.Web` (PF-6);
dependencies `vein.cable`, `vein.turbo`, `vein.storage`. As built (WP-30b, Task 12): the outer
app-lifetime `provide` in `main.blood` holds `http.SseHub.Memory`, `vein.cable.Listeners.Memory`,
`vein.cable.PubSub.Db`, `vein.storage.Blobs.Disk("storage")`, `vein.storage.Previewer.Tools("tmp")`
and `vein.storage.Files.Live`, once around the serve (before `// vein:layers`), and the serve
provides `Site.Web(web)`, `Site.Root` and `Site.Tick` with `options.tick_ms = .Some(100)`.
`Site.Root(config: vein.web.Config)` (needs `{ http.App, http.SseHub, vein.crypto.Keys,
vein.cable.Listeners, std.sys.Clock, std.sys.Random, std.Log }` after the final review; `main`
provides `Site.Root(web)`) first calls `vein.web.guard(req, config)` for every request it handles
and finishes a refusal with `finish_early` (host guard and TLS redirect also for the cable's
routes), then answers the cable stream path and registers `PUT /vein/files/disk/{token}` with a
100 MiB `Spool` plan, whose `check_head` answers 404 for a token that does not verify
(`vein.storage.disk_upload_bytes`) and 422 for another `Content-Length`, and 503 with `Retry-After: 1`
past `MOST_UPLOADS_AT_ONCE` (4) bodies at once in the process, before the body (contracts 19; from
wave 4 also 411 for a verified token with no `Content-Length`); every reply the root answers itself
is finished by `finish_early` and writes one masked request record (wave 4, WP-43a: before, only
the guard's refusals were; an accepted upgrade or stream writes none, and the cable token stays out
of every log) and the root adds `nosniff`, `Referrer-Policy`
and `X-Frame-Options` to the heads it sends through `Exchange.on_send`, when absent; `Site.Tick` (needs `{ vein.cable.PubSub, http.SseHub, vein.cable.Listeners, std.Log }`)
keeps its cursors in a `Shared<Mutex<Cursors>>`. `Site.Live` forwards `GET`, `HEAD`, `POST` and
`PUT` to `Files` (every other method is 405 from the router, with a 404 arm kept as backstop), and
needs `vein.web.Current, vein.web.Session, vein.cache.Store` for the upload-target quota (60 per
hour on `POST /vein/files/direct_uploads`, per signed-in user from wave 4, else per client,
`UPLOAD_TARGETS_PER_HOUR`; contracts 19). The
cable and storage tables are migrations 2 `create_vein_cable_messages` and 3
`create_vein_storage_tables`, written from their `schema_sql`, after the job queue's migration 1
`vein.job` (PF-4); the test provide lists gain `vein.storage.Blobs.Memory` and
`vein.storage.Files.Live`, and (WP-FIX17, Task 21) `vein.storage.Previewer.None`, because the full app's
generated `Site.Web` now needs `vein.storage.Blobs, vein.storage.Previewer` (both are provided once in `main`),
so a controller that calls `store`, `variant`, `preview` or `analyze` compiles without hand wiring. Migration
1 (full and API apps) is `Migration.new(1, "create_vein_jobs").execute(vein.job.schema_sql(..), "DROP TABLE
vein_jobs").execute("", "DROP TABLE vein_job_outbox").execute("", "DROP TABLE vein_recurring_runs")`, one
statement per `down` as for storage, and both app kinds carry a test that rolls every migration back
and migrates again (F4). `Site.Web` opens the visit with `Visit.open_within` (contracts 12; F1). `config/importmap.toml` pins `@hotwired/turbo` and `@hotwired/stimulus`
(Task 12), `vein/upload` (Task 19), `vein/cable` and `channels/consumer` (Task 13); `assets/application.js` imports
both Hotwire modules, `import "vein/upload"` (Task 19) and runs `window.Stimulus =
Application.start()`; `assets/vendor/{turbo,stimulus}.js`, `assets/vendor/LICENSE-*` and
`assets/vein/upload.js` are written from the binary (`script_files`). The generated `.gitignore` gains `/storage/` (anchored since Task 16; where
`Blobs.Disk` keeps files) and `/tmp/` (where `Previewer.Tools` runs its tools). `--api` apps are
unchanged but for migration 1's `down` and its rollback test (their files are otherwise byte-identical,
pinned by three digests, re-recorded by Task 21). The
generated `main.blood` provides app-lifetime layers once, around the whole command `match`, with
`// vein:layers` inside that `provide`; `Jobs` no longer derives `Copy` (W3-18). As built (Task 14, WP-38b): that one `provide` is the one in
`run` (log, `vein.Secrets`, `// vein:layers`); `main` bundles `AppServices` (`// vein:services`) and
`HostServices`; a non-workspace app gets `blood-lint.json` `{"affine": ["<app>.Jobs"]}` and a
`/.vein/` line in `.gitignore`; a full app gets `app/mailers/previews.blood` (a `MailPreview` table,
`// vein:previews`) served at `/vein/mail` and answering 404 unless `Current.diagnostics()`;
`app/jobs.blood` gains `enqueue_in` and `enqueue_outboxed_in` (`Queue.Db` / `Queue.Outbox` inside
`sql.InTx`) and `run_job needs { vein.job.Queue, AppServices } fails { vein.job.Error }`;
`config/recurring.toml` is written in the `[[task]]` shape (sample task `nightly_ping`); the storage migration's `down` is one
statement per table (the migrator runs one statement per `down`), with a rollback test (SQLite;
PostgreSQL is WP-3A's). The `job` generator writes `app/jobs/<name>.blood`, its test and the two
`app/jobs.blood` edits; the `mailer` generator writes the mailer, its templates and tests, adds
`vein.mail` through `package_text` (the `vein` tool then runs `blood pkg lock` for a non-workspace
app), adds a `Delivery` layer at `// vein:layers` and a preview at `// vein:previews`, and is refused
in `--api` apps; `controller(.., api_only)` writes a JSON controller. The generated model's
`T.insert_all` and `T.upsert_all` normalise each draft first. A generated mailer names no
`vein.mail.smtp` (contracts 17). `channel(app, name)` (Task 13, WP-34b;
`generators/channel.blood`) writes `app/channels/<snake>.blood` (`@derive(Copy) pub struct
<Type>Channel {}` with `receive`, `subscribed` and `received`: deny by default, 34b-deny-default —
a page with an identity may subscribe and follows the stream `<snake>`, one without is rejected,
`"sign in first"`; a message does nothing until the app says, and the comment shows the
broadcast), its test through `Channels.receive`, and the page module `assets/channels/<snake>.js`
(imports `channels/consumer`), and edits `// vein:channels` (`"<Type>",`) and
`// vein:channel-arms` (`"<Type>" => <Type>Channel.receive(incoming),`); its notes give the
import-map pin and the import line, since `config/importmap.toml` and `assets/application.js` have
no anchor (34b-js-wiring). The `vein` tool refuses it in `--api` apps (exit 1, "an --api app has
no pages, sockets or channels"). Full apps get `app/channels.blood` (`struct Channels`, `names()`,
`receive`), `assets/vein/cable.js`, `assets/channels/consumer.js`, the pins `vein/cable` and
`channels/consumer` (`application.js` imports neither, so a page opens a socket only when it
imports a channel module), `vein.cable.Sockets.Memory(SocketLimits {})` in the outer provide;
`Site.Root` needs `vein.cable.Sockets` (socket route `0x50CE`, `upgrade` first with
`SOCKET_ORIGINS`, `on_upgrade` → `adopt`); `Site.Tick` needs `vein.cable.Sockets, std.sys.Net,
std.sys.Clock` and calls `pump_sockets` with `Channels.receive`; the app's tests gain three socket
and channel tests. A reverse proxy other than kamal-proxy must forward the original `Host` and
WebSocket upgrades, because the upgrade compares `Origin` with `Host` (a README line follows in the
doc sweep, Task 18). Generated app code uses program-constant purposes it
writes itself (`priv const RESET_PURPOSE: str = "<app>.password_reset"`), never an interpolated
purpose (PF-22).

Final review fix wave, generated app facts. A generated channel routes by the confirmed stream:
`received(identity, stream, data)` (L5; the doc says to build stream names only from checked
params). `config/ci.toml` steps are `run = ["vein", "check"]` and `run = ["vein", "test"]` (the
arrays `vein ci` reads; `apps/vein` tests read the generator's text with `read_ci`; G1).
`config/deploy.yml` has `builder.context: .` (a Git-clone build would lack the git-ignored `gen/`
and `public/assets/`; G2) and a commented `schedule` role (`jobs schedule`); the README adds the
`SITE_URL`/`MAIL_FROM` step and says rate limits count per worker process. `db/seeds.blood`'s
`seed()` is `needs { sql.Db, std.sys.Clock, vein.crypto.Keys } fails { vein.record.Error }`, and
`db seed` / `db reset` open the database, read the key ring from the credentials and provide it,
so `User.register` works in the seeds (G5; the authentication notes say so). `jobs relay`'s
`push_outboxed` stops at the first failed push, deletes the outbox rows pushed before it, then
reports the error (D7). Apps outside the workspace get `{"allow": ["unused_needs",
"unused_fails"], "affine": ["<app>.Jobs"]}` in `blood-lint.json`. `vein generate job` refusals
name their cause (a reserved word, a type the app declares, `Mail`/`Ping`, snake form `job` or
`steps`); the authentication generator's `queue_reset` uses `enqueue_in`, with a note to switch to
`enqueue_outboxed_in` when `queue.database` is set. The generated `AGENTS.md` covers wave 3
(generators job, mailer, channel, authentication, `vein dev`, `vein ci`, `jobs
work|schedule|relay|failed|retry|discard`, `serve --prepare`, `app/channels/`, `app/mailers/`,
`assets/vein/`, `config/recurring.toml`, `storage/`, `Site.Root`/`Site.Tick`). `vein credentials`
warns when a non-empty `VEIN_MASTER_KEY` and `config/master.key` both exist; `vein --help` names
every generator; the reset page answers `Cache-Control: no-store`.

**Deploy files (Task 16, WP-39; `generators/deploy/`, called by `generators/app/deploy_files.blood`).**
`vein new` writes `Dockerfile`, `.dockerignore`, `config/deploy.yml`, `.kamal/secrets` and
`README.md` (the last three are new; `vein new` previously wrote the first and third only). None
holds a master key; a test checks every deploy file of all four app kinds.

- *Dockerfile.* Both stages `debian:trixie-slim` (Debian 13: Blood needs Clang 16+, Debian 12
  ships 14; the build stage installs `clang lld`). Blood's installer is fetched at the toolchain
  tag and, from wave 4 (WP-43a), run only after `sha256sum -c --status` against
  `BLOOD_INSTALLER_SHA256` (the sum covers the installer script only, not what it downloads). The
  run stage installs `ca-certificates tzdata`, creates the system user `app` (uid 1000)
  and runs as `USER app:app` with `VEIN_ENV=production`, `EXPOSE 3000` and `STOPSIGNAL SIGTERM`.
  The binary is `/app/<app>`; `CMD ["./<app>", "serve", "--prepare", "--addr", "0.0.0.0",
  "--port", "3000"]` (an argument array, no shell). It copies `public/`, the config files
  (`app.toml`, `importmap.toml` in a full app, `recurring.toml`, `config/locales`) and, on its own
  line, `config/credentials.enc` as `COPY --chown=root:app --chmod=0640` (`vein` writes it 0600,
  unreadable by `app`; needs BuildKit). Only `db/` (SQLite, `VOLUME /app/db`), `storage/`
  (`VOLUME /app/storage`) and `tmp/` (`Previewer.Tools("tmp")`, the app's scratch) are made and
  owned by `app` (the last two in a full app only; an API-only app on PostgreSQL writes none).
  The master key is never copied.
- *`.dockerignore`.* Keeps `/config/master.key`, `**/.env*`, `/.kamal/`, `/.git/`, `/.blood/`,
  `/.vein/`, `/blood-out`, the binary, `**/*.db`, `**/*.db-wal`, `**/*.db-shm`, `/storage/` and
  `/tmp/` out of the build context (Go globs anchored at the context root, so `**/` where any
  folder is meant).
- *`config/deploy.yml`.* A `web` role (no `cmd`: it runs the image's) and a `jobs` role (`cmd: ./<app>
  jobs work`); `proxy` with `ssl: true`, `app_port: 3000` and `healthcheck.path: /up`;
  `drain_timeout: 5` (equal to the default of the app's `web.drain_ms`, 5000; `vein.gen` repeats
  the number as `DRAIN_SECONDS` and does not compute it from the setting: the comment above it and
  the README say an app that sets `web.drain_ms` in `[production]` changes `drain_timeout` to
  match); `env.clear` `VEIN_ENV`; `env.secret` `VEIN_MASTER_KEY`, and on PostgreSQL
  `<APP>_DATABASE__URL`; `volumes` `<app>_db:/app/db` (SQLite) and `<app>_storage:/app/storage`
  (full app).
- *`.kamal/secrets`.* Committed, references only: `KAMAL_REGISTRY_PASSWORD=$KAMAL_REGISTRY_PASSWORD`,
  `VEIN_MASTER_KEY=$(cat config/master.key)` and on PostgreSQL `<APP>_DATABASE__URL=$<APP>_DATABASE__URL`.
- *`README.md`.* Develop, Secrets (including the `mail.smtp.*` keys; the password belongs in the
  credentials), Deploy (the steps, what `serve --prepare` does on the database, the exact-path
  health probe, the 5-second drain and the setting that changes it (`web.drain_ms`, with
  `drain_timeout` to match), the folders the app can write), Time zones (`UTC` is answered
  by `Zones.System`; a symbolic-link zone name such as `US/Eastern` is refused upstream), and the
  unaudited-cryptography notice. Its kamal-proxy notes: `web.trusted_proxies` is not matched
  against the connection (only kamal-proxy may reach the container's port; publish none); the
  rate limits count by the rightmost `X-Forwarded-For` entry, so a CDN or proxy in front of
  kamal-proxy makes the clients behind one edge share a bucket; with `forward_headers: true`
  (kamal-proxy's default when it does not terminate TLS) a client's `X-Forwarded-Proto` reaches
  the app and `web.force_tls` trusts it, so keep TLS on kamal-proxy (`ssl: true`) or have the front
  layer overwrite the header (ruling 39-trusted-doc, amended).
- *`config/app.toml`* `[production]` (written by `config_files.blood`): `web.trusted_proxies =
  ["172.16.0.0/12"]`, with a comment that the list is not matched against the peer, and the
  `mail.smtp.{host,port,implicit_tls,username}` keys commented out. `[development]` sets
  `web.drain_ms = 1000` (with a comment saying why: a browser's spare connections hold a stop for
  the whole drain); no other section sets it, so `[test]` and `[production]` drain for 5 s.
- *The drain setting (WP-DRAIN).* `Settings` has `drain_ms: u64 = 5000` at the key
  `web.drain_ms`, and `web_config` sets `vein.web.Config.drain` from it through `priv fn
  drain_time(ms: u64) -> std.time.Duration`: a value above `MOST_DRAIN_MS` (600 000, ten minutes)
  is read as ten minutes, 0 is no drain, and a value that is not a `u64` fails the settings at
  start like any other. Full and `--api` apps, both databases. The example follows
  (`examples/blog`).
- *Tests.* `master key` checks treat a value starting with `$` as a reference (`assigns_master_key`)
  and a second check (`holds_key_shape`, 64 hex digits) runs over every deploy file.
- The three `--api` digests were re-recorded (deploy files and `[production]`).

**`api_only` (ruling P91).** The `vein` tool passes `true` to `resource` and `scaffold` when the
app's `package.blood` has no `vein.view` dependency: JSON actions only, no templates.

**`veincli` (ruling P93).** The tool's seam is
`pub fn veincli.run(args: Vec<str>) -> u8 needs { std.sys.Fs, std.sys.Env, std.sys.Process, std.sys.Stdio, std.sys.Clock, std.sys.Random }`
(args without the program name; 0 success, 1 failure, 2 usage error). `veincli.main` only
provides `std.sys.Host` and calls it; a host package (design 9.16, "Installing `vein`") does the
same, because only a root package's `main` may provide `std.sys.Host`.

Wave 4 (WP-44, Task 12; ruling W4-40). The build stamp:
`pub struct veincli.BuildStamp { pub commit: str, pub target: str }` and
`pub fn veincli.run_stamped(args: Vec<str>, stamp: BuildStamp) -> u8 needs { std.sys.Fs, std.sys.Env, std.sys.Process, std.sys.Stdio, std.sys.Clock, std.sys.Random }`
(the arguments, exit statuses and `needs` of `run`). `run` is `run_stamped` with an empty stamp
(`commit: ""`), which is no stamp. With a stamp whose `commit` is not empty, `vein about` prints
one more line, its last: `build <commit, at most its first 12 bytes> <target>`, every byte
outside printable ASCII as `?`; with no stamp it prints what it printed before. A released
`vein` gets its stamp from the `main.blood` of the host package `tools/vein-release` writes (the
full commit, and the target `macos-arm64`, `linux-arm64` or `linux-x86_64`); no file of the
repository is rewritten at build time.

Wave 4 (Task 5, WP-40g; rulings W4-17, W4-25 and L-relay-root, L-recurring-anchor, L-first-only,
L-route-mail, L-worker-store, L-richtext-api, L-pattern-source, L-relay-cap, L-relay-http,
L-setting-typo, L-job-arm). A full app from `vein new` writes `serve_site`'s `provide {
Site.Web(web), Site.Root(web), Site.Tick, // vein:roots }` over lines and ends
`config/recurring.toml` with `# vein:recurring`; `--api` apps are unchanged.

`mailbox(...)` writes, for the app's `first` mailbox (the `vein` tool reads whether
`app/mailboxes.blood` exists), `app/mailboxes.blood`: the relay's process root `pub layer
MailRelay(config: vein.web.Config): http.Exchange needs { http.Exchange, vein.Secrets, sql.Db,
vein.storage.Blobs, vein.crypto.Keys, std.sys.Clock, std.sys.Random, std.Log }` (`std.sys.Random`
added by WP-43a), which answers `POST
vein.mailbox.RELAY_PATH` (its route's own body cap `MOST_MAIL_BYTES`, 104,857,600) and hands every
other request, head, upgrade, pull, pipe, send and close to `Site.Root` unchanged;
`mailbox_config()` reading `mailbox.ingress_password`, `mailbox.max_bytes` (1 to 104,857,600; the
parser's limit follows) and `mailbox.retention_days` (at most 3,650) through `vein.Secrets`, a
value that is set and no whole number read as the default, with one `Warn` record naming its key
(never its value) when `MailRelay` or `Mailboxes.Live` is provided; `route_mail(inbound, entity)`
with `// vein:mailbox-arms` ending `fail .Unrouted`, failing `{ vein.job.Error,
vein.mailbox.Error }`; the service `Mailboxes { deliver(id), sweep() }` and
`Mailboxes.Live(database: str)`, which opens the app's database by engine and
`vein.storage.Blobs.Disk("storage")` per job; `deliver_inbound` and `sweep_mail`. Also its tests
(among them: the relay's head checks and the 100 MiB server cap; the job's states; a sweep that
fails part way keeps the rows it deleted), `db/migrate/<version>_create_vein_inbound_messages.blood`,
and the edits `// vein:jobs` (`Inbound { id: i64 }`, `MailboxSweep`), `// vein:job-arms`,
`// vein:services` (`Mailboxes`), `// vein:layers` (`Mailboxes.Live(settings.database.clone())`),
`// vein:migrations`, and the optional `// vein:roots` (`MailRelay(web)`) and `# vein:recurring`
(`mailbox_sweep`, `30 3 * * *`).

Every mailbox writes `app/mailboxes/<snake>.blood` (`pub struct <Type> {}`,
`<Type>.receive(inbound, entity) needs { sql.Db, vein.storage.Blobs, std.sys.Clock, std.Log }
fails { vein.job.Error }`), its test (routed and settled `delivered`; handed to a mailbox once
across two runs of its job; a message whose envelope names another address is not received
whatever its `To` says; in a SQLite app, the worker's own `Mailboxes.Live` routes a message on a
SQLite file and `Blobs.Disk("storage")` in the test's in-memory file system, fails the job when the
stored bytes are gone, and sweeps a settled message past its retention through the sweep job; a
PostgreSQL app's file says in one comment line that the worker's path through `Mailboxes.Live`
needs the app's server and is proved by running the app), and its arm `if
vein.mailbox.is_for(vein.mailbox.routing_recipients(entity), "<pattern>") { return
<Type>.receive(inbound, entity)? }`. The arm line in `app/jobs.blood` is held by no generated test
(L-job-arm): gate 8 holds it, by posting a relay message to a generated app and running its worker
until the message is `delivered`.

Refusals: `BadField { text: pattern }` for a pattern outside W4-14's limits or L-pattern-source's
bytes (`[A-Za-z0-9._+*@-]`), an empty side or dot piece, or a `*` on the domain side other than the
whole domain or the whole first label; `BadName` for a name the app declares, or a name whose type
or test constants (`<NAME>_MESSAGE`, `<NAME>_MESSAGE_ELSEWHERE`) equal a name
`app/mailboxes.blood` or `app/mailboxes_tests.blood` declares. The `vein` tool refuses a mailbox in
an `--api` app (exit 1), adds `mailbox_packages()` and seals `mailbox.ingress_password` (32 random
bytes, hex) as the first line of the credentials when absent.

A `rich_text` field (W4-25) makes no column: the model gets `<Type>Text` (`vein.web.Params`,
`Named` as the model), one accessor per field `<Type>.<field>(row) ->
Option<vein.richtext.Content> needs { sql.Db } fails { vein.richtext.Error }`,
`<singular>_text(row)`, `<Type>.create_with(draft, text)`, `<Type>.patch_with(row, changes, text)`
and a `destroy` that removes the rich text, each in one transaction; markup over the limits is
`Invalid` on its field. Unless `rich_text_table` is `Present`, the plan adds
`db/migrate/<version + 1>_create_vein_rich_texts.blood` (in an `api_only` app with the stored
files' tables first). A full app's form sends it as a `<textarea>` under the model's key, `show`
writes `vein.richtext.render`; JSON controllers take it as a string and answer it as stored and as
`<field>_html`, an `--api` app's writes inside `provide { vein.storage.Blobs.Memory }`. Refused
fields: `?` on `rich_text`, a name in the model's companions, a column `<field>_html`.

**The editor in an app (wave 5; owner decision E9, rulings W5-4, W5-11 and W5-15; built by
WP-55).** An app gets the editor with its first `rich_text` field, lazily. `model`, `resource` and
`scaffold` have a last parameter `editor_files: EditorFiles` with the default `.Present`, so
existing callers are unchanged; the `vein` tool passes what it reads (whether
`assets/vendor/lexxy.js` exists). With a `rich_text` field, in a full app, with
`EditorFiles.Absent`, the plan also holds the editor's plan (the private `editor_plan`, the same
`editor` writes):

- files: `script_files(["lexxy", "vein_editor_upload"])` (`assets/vendor/lexxy.js`, the four
  `assets/vendor/lexxy*.css`, `assets/vendor/LICENSE-lexxy`, `assets/vendor/NOTICES-lexxy`,
  `assets/vein/editor.css`, `assets/vein/editor_upload.js`), and `app/editor.blood` (the route's
  reply, `editor_embed_reply`) with its 15 tests in `app/editor_tests.blood`, which replay the
  upload script's requests through `vein.testing` (ruling L5-transcript);
- `vein.richtext` in `package.blood` when it is missing;
- edits, each `optional` with a `skip` line naming the text to add in an app without its anchor:
  the pins `"lexxy" = "vendor/lexxy.js"` and `"@rails/activestorage" = "vein/editor_upload.js"`
  at `# vein:pins`; the embed route at `// vein:mounts`, `// vein:site-needs` and
  `// vein:mount-impls` of `app/site.blood`; `web.editor_images = true` in `config/app.toml`'s
  default section; and in `main.blood`, `web.editor_images` read in `Settings` and passed by
  `web_config` into `vein.web.Config.editor_images` (spike finding: an app's policy is built in
  `web_config`, and `web.content_security_policy` is not a setting in 0.6.0).

The route (W5-11): `POST vein.richtext.EMBEDS_PATH`, inside `Site.Web` (so the pipeline's CSRF
check and the session apply: 422 without the session's CSRF token), a JSON body `{"signed_id": S}`
of at most 1 KiB. Every request counts first: 60 an hour (`EMBEDS_PER_HOUR`, as many as the upload
targets) for the session's signed-in user (`user_id`) on
`vein.web.rate:vein.richtext.embeds:user:<id>`, else per client through `vein.web.rate_limit` with
the key `vein.richtext.embeds`; past it 429 with `Retry-After: 3600` (ruling L5-embed-rate). Then
it answers 200 with `vein.richtext.embed_answer(S)`'s JSON (`application/json`, `Cache-Control:
no-store`), 404 for `NotFound`, 413 for a larger body, 422 for any body but a one-member object
`{"signed_id": "<string>"}`, 500 for any other failure; a `GET` (another method) is 405. Nothing
signed is logged. The form's `rich_text` field writes
`vein.view.rich_text_editor(vein.view.EditorField { name, id, value, upload_url:
vein.storage.DIRECT_UPLOADS_PATH })` in place of the `<textarea>`, and the templates' `needs` name
`vein.assets.Manifest`; `new` passes `value: ""`, and `edit` fills it through the model's
`<singular>_text`, which in a full app opens each field with `vein.richtext.to_editor`; `create`
and `update` are unchanged (`write` applies `from_editor` itself, section 29). An `--api` app is
unchanged: no editor, no files, no route.

`editor(app, api_only, editor)` is `vein generate editor`: the editor's plan alone, for an app made
before 0.7.0 that has a `rich_text` field (it never re-runs the field's generator). Refused in an
`api_only` app; with `editor` `Present` it writes nothing and its plan's note says the app has the
editor already (naming `assets/vendor/lexxy.js` and the repair: remove it and run again). It does
not rewrite forms, which are the app's code: the upgrade notes show the swap per field (the form
line, the templates' `needs`, the model's `<singular>_text` through `to_editor`, the edit-form
test's check). `vein.testing`'s `Browser.submit` also sends each named, enabled `<lexxy-editor>` of
a form: its `name`, and its `value` attribute as the initial value (ruling L5-testing-editor). `scripts/files.blood` gains the names
`"lexxy"` and `"vein_editor_upload"`; `ScriptOwner` gives `scripts/lexxy.blood` to WP-50 and
`scripts/vein_editor_upload.blood` to WP-53.

Wave 4 (Task 7, WP-43a; rulings W4-37, L-csp-hash, L-hosts-signal).

- `BLOOD_INSTALLER_SHA256` (above): the generated `Dockerfile` runs the downloaded installer only
  after `sha256sum -c --status` against it; a mismatch fails the build with "error: Blood's
  installer at v0.0.25 is not the script vein <VEIN_VERSION> checked; read the new one before you change the
  SHA-256 above". The sum covers the installer script only, not the toolchain it then downloads.
  The `Dockerfile` also has, after the build line, "# Another blood command (check, test) goes in
  that RUN with &&: in a later RUN it fails, errno 18."
- Reserved words: `provide` and `try` are no longer reserved (they compile on 0.0.25; `is` still
  is).
- `vein new` (full apps) writes `public/favicon.svg`; the layout links it on its own line after
  `<title>`, and each error page (`public/404|409|422|500.html`) in its `<head>`: `<link
  rel="icon" href="/favicon.svg">`. API apps get no icon.
- The generated `config/app.toml` says "A list set in a later layer replaces the earlier list
  whole." and, beside `web.hosts`, "An empty list accepts every host (serve warns of it when bound
  beyond loopback)." (contracts 2 and 12).
- The generated API `Site.Web` calls `vein.web.before_routing_without_assets` (no asset manifest).
- The generated process root finishes every reply it answers itself with `finish_early`
  (`root_outcome`), answers 411 to a verified upload token with no `Content-Length`, holds an
  upload slot `upload_slot_ns()` (twice `http.ServerConfig {}.config.idle_ms`), and counts upload
  targets per signed-in user, else per client (contracts 19); the generated `MailRelay` finishes
  its answers the same way and needs `std.sys.Random` (contracts 28).
- `vein generate channel` adds the page module's pin at `# vein:pins` and its import at
  `// vein:imports` as optional edits (contracts 23); its notes say only that the module is
  imported on every page.

Wave 4 (Task 7b, WP-43a-wire; rulings W4-41, L-cable-config, L-sweep-continue, L-sweep-lock,
L-sweep-cursor, L-grace-floor, L-pending-age, L-worker-store, L-job-arm, L-recurring-anchor,
L-walk-limit, 43aw-*). `vein new` (full apps) writes `app/storage_sweep.blood`: `pub service
StorageSweeps { fn sweep() }`, and `pub layer StorageSweeps.Live(database: str, grace:
std.time.Duration): StorageSweeps needs { HostServices, std.Log }` in a SQLite app (it opens
`sql.sqlite.Open(database, .{})` itself) or `pub layer StorageSweeps.Live(grace:
std.time.Duration): StorageSweeps needs { HostServices, std.Log, vein.Secrets }` in a PostgreSQL
app (a pool on `database_url()`, closed after; Task 6b), with `vein.storage.Blobs.Disk("storage")`
(a comment: an app on another store changes it here and in `serve_site`, and leaves the temporary
files' sweep out); and `pub fn sweep_storage(grace, root, batch, rounds) needs { sql.Db,
vein.storage.Blobs, std.sys.Fs, std.sys.Clock, std.Log }`, outside any transaction: the walk
`vein.storage.sweep_unattached(grace, batch, after)` from `after = 0`, again with `after = last`
while a call examined a whole `batch`, at most `rounds` calls (`SWEEP_BATCH = 500`,
`MOST_SWEEP_ROUNDS = 20`: at most 10,000 candidates a night, from the lowest id, no place kept
between nights); a call that examined fewer than `batch` ends the walk, recording `more` true when
its `failed` is at least 3 (a stop on three failures in a row), else false; a call that fails ends
the walk with its error's kind; then `vein.storage.sweep_disk_tmp("storage", grace)`. Each step is
logged on `<app>.storage` (contracts 24); the job never fails (no immediate retry: the next night
is the retry, 43aw-never-fails). Stated limit (L-walk-limit): an app holding more than 10,000 files
by its own references to `vein_blobs` (not through attachments), older than its orphans, reaches no
orphan until it raises `MOST_SWEEP_ROUNDS` or attaches through `vein.storage`; the record shows
`kept` near `examined` and `more=true`. Its tests `app/storage_sweep_tests.blood` (old unattached
removed with its bytes; young and attached kept; a crashed write's `.tmp` removed; the walk past
failing files, its round cap, `more` after the cap and after a stop on failures; the records'
fields, none naming a key or file name; the settings' ranges; in a SQLite app the job through
`StorageSweeps.Live` on a file database; a PostgreSQL app's file says in one comment line that the
worker's path needs the server). `app/jobs.blood` gains `StorageSweep` and `.StorageSweep =>
StorageSweeps.sweep(),`; `main.blood` gains `StorageSweeps` in `AppServices` and its layer in the
app-lifetime provide; `config/recurring.toml` the task `storage_sweep` (`0 4 * * *`, after the
mailbox's `30 3 * * *`) above `# vein:recurring`.

Every app's `Settings` gains `jobs.failed_retention_days` (30) and `jobs.runs_retention_days` (7),
each 1 to 3,650 (`MOST_DAYS_KEPT`), given to `vein.job.schedule(tasks, schedule_config(settings))`
as `vein.job.ScheduleConfig { failed_retention, runs_retention }` (`days_kept`); a full app's also
`storage.sweep_grace_hours` (24, 2 to 87,600: `LEAST_SWEEP_GRACE_HOURS`, `MOST_HOURS_KEPT`) and
`cable.retention_hours` (24, 1 to 87,600), read with `hours_kept`. `run` calls
`retention_issues(settings)` after decoding and refuses to start with `the settings are not valid:
<key>: from <least> to <most> <unit>` (keys joined with `; `, never a value); a value that is not a
number is refused by the decode, as before. The cable gets its retention (contracts 20).
`config/app.toml`'s `[default]` gains a commented retention block, each line at its default with
its range (full apps: the four keys and `mailbox.retention_days`; `--api` apps: the two jobs'
keys). `work_jobs` calls `work_beside(settings)` for a queue with its own database (43aw-work-beside:
written inline, Blood 0.0.25's `blood build` refuses that nested `provide` with `UseUninit` once an
app has one app-lifetime service more than a new app with a mailer, authentication and a mailbox;
`plans/upstream.md`).

`vein new --api` ends `config/recurring.toml` with `# vein:recurring` (43aw-api-anchor).
`authentication(app, version, api_only: true, database)` also writes `app/session_trim.blood`
(43aw-trim-home): `pub service ExpiredSessions { fn trim() }`, `ExpiredSessions.Live(database: str)`
(SQLite) or `ExpiredSessions.Live` needing `vein.Secrets` (PostgreSQL), and `pub fn
trim_sessions(batch: i64, batches: u64) needs { sql.Db, std.sys.Clock, std.Log }`: `DELETE FROM
sessions WHERE id IN (SELECT id FROM sessions WHERE created_at <= $cutoff ORDER BY id LIMIT
$batch)`, cutoff `now − TOKEN_SECONDS` (what `bearer_session` refuses), each statement a write of
its own outside any transaction, until one deletes fewer than `batch`, at most `batches`
(`TRIM_BATCH = 1_000`, `MOST_TRIM_BATCHES = 100`); logged on `<app>.sessions`; never fails the job;
its tests; the edits `// vein:jobs` (`SessionTrim`), `// vein:job-arms`, `// vein:services`
(`ExpiredSessions`), `// vein:layers` and the optional `# vein:recurring` (`session_trim`, `15 4 * *
*`); the sessions migration indexes `created_at`. A full app's authentication writes no trim (its
sessions are cookies). `mailbox(...)`'s `sweep_mail` no longer fails: it runs
`vein.mailbox.expire_pending` (logged `expired`) then `vein.mailbox.sweep`, each caught, a failure
logged at `Warn` with a fixed kind; `Mailboxes.sweep()` fails only when the database cannot be
opened. Reserved names: job names `StorageSweep`, `SessionTrim`; type names `StorageSweeps`,
`Walked`, `ExpiredSessions`, `SweepTestKeys`, `SweepTestBlobs`, `SweepTestStuckBlobs`,
`SweepTestLines`, `SweepTestLog`, `TrimTestKeys`, `TrimTestLines`, `TrimTestLog`.

Wave 4 (Task 6b, WP-3A-b; rulings L-db-url, rr-park-2, L-gate8-early, L-job-arm, 6b-*). In a
PostgreSQL app the database URL holds the password: no `Settings` field names `database.url` or
`queue.database.url`; `main.blood` has `DEFAULT_DATABASE_URL` (`postgres://postgres@localhost/<app>`),
`database_url() -> std.Redacted<str> needs { vein.Secrets }`, `queue_apart() -> bool`,
`queue_database_url() -> std.Redacted<str>`, and `describe_reached(e, pool)`; every pool is opened
with `open_url(<redacted>.expose())`, the URL never a `str`, a log field or `Show`. The worker
layers take no URL on PostgreSQL (`StorageSweeps.Live(grace)`, `PasswordResetMail`,
`ExpiredSessions.Live`, `Mailboxes.Live`, each needing `vein.Secrets`). A full PostgreSQL app's
cable pool is `sql.pg.Pool.open(cable_pool_config(database_url())?)`: one connection and a 5 s
connect timeout (`CABLE_CONNECT_TIMEOUT_MS`), whatever the URL says (it names `pg.Config`, which
the manifest reaches through `sql.pg`). `serve --prepare` and `db` say what went wrong on
PostgreSQL: a missing database ("… does not exist: create it once (createdb, or CREATE DATABASE as
a user allowed to), then start again"), a refused user or password, an unreachable server, else
`(SQLSTATE <code>)`. The mailbox's `settled` record writes its state as a word
(`state=delivered`). SQLite apps are unchanged.

Wave 4 (WP-43c; rulings W4-37, L-sqlraw-scope, L-scan-dots, L-fixed-keys). `vein check`'s step 5
gains the code rules, read with contracts 5's normalisation (also: a line ending with `.`, or a
`{` line after a type path, joins): a finding for `sql.unsafe_raw`; for `sql.frag`, `sql.exec`,
`sql.exec_script`, `sql.query_as`, `sql.query_one`, `sql.query_opt`, `sql.Db.exec_script`,
`sql.Db.exec` or a builder's `.lit(` given anything but one plain string literal (no `${…}`, no
`$name`); `sql.Db.run` judged on its third (text) argument; a `sql.BatchOp { … sql: … }` literal
judged on its `sql:` value; `vein.crypto.Keys.Fixed` outside `*_tests.blood` and the app root's
`bench.blood`; and a `vein.mail.Message`'s `html` set in a literal or by assignment (contracts 17).
The way out is `// vein:trusted <reason>` at the end of the physical line that holds the call (not
for `Keys.Fixed`); accepted lines are listed as `code rules: trusted at …`, with a count. Test files
are not read by these rules. `tools/vein-check` (`vein_check`) gains `SqlRaw` (`sql.unsafe_raw`, or
a `sql.frag` of anything but one plain literal, in any non-test `.blood` of the tree, unless the
line carries a reason) and `MailboxSecureEq` (`vein.mailbox.authorized` compares the user and the
password through `vein.crypto.secure_eq`, with no `==`, `!=` or `.eq(` on either, no `return`
after the first comparison, and answers `user_ok && password_ok`); its `KeysFixedOutsideTests`
exempts a file named exactly `bench.blood` (WP-43d).

Wave 4 (WP-43c-2, Task 9's fix wave part 2; rulings L-host-cookie, L-params-limit-2,
L-check-boundary, L-cable-budget, L-topic-split, and the audit findings A-3, A-8, A-9, B-5, B-9).
In every generated app:
- **`web.session_cookie`.** `Settings` gains `@config.Config(key: "web.session_cookie") pub
  session_cookie: str = "_session"`, and `web_config` sets `session_cookie:
  settings.session_cookie.clone()`. A full app's `config/app.toml` `[production]` sets
  `web.session_cookie = "__Host-<app>_session"` with a comment that says what the prefix does and
  "Keep web.force_tls on with it: a browser drops a __Host- cookie sent over plain HTTP.";
  development and test set nothing (`_session`). An API app's `Settings` reads the key too (one
  shared `main.blood` text) but its `config/app.toml` names no session cookie. `run` refuses to
  start, after `retention_issues`, when `cookie_name_issues(settings.session_cookie)` is not empty:
  `the settings are not valid: web.session_cookie: a cookie name of 1 to 256 letters, digits and
  the marks an HTTP token allows` (empty, over 256 bytes, or a byte outside RFC 9110's `tchar`:
  `is_token_byte`; the key, never the value). `vein.web` writes the cookie `Path=/`, no `Domain`,
  `Secure` over TLS or with `force_tls`, as the prefix needs (contracts 12).
- **`.gitignore`** lists `.env*` after `config/master.key` (full and API apps; B-5).
- **The scaffold's index-order test** writes `let _ = sql"UPDATE <table> SET created_at =
  created_at + 3600000000000 WHERE id = ${_older.id}".exec()?` (a bound parameter), not
  `sql.exec_script` with interpolation (B-9).
- **`vein generate authentication`** (full apps): `Passwords.Live`'s `edit` reply and `update`'s
  422 reply (the form shown again after a refused password, with the still-valid token) go
  through one helper, `reset_page`, which adds `Referrer-Policy: no-referrer` and
  `Cache-Control: no-store` (A-9); two generated tests hold the 422's headers. The reset job's
  `send_reset_mail` logs `Info` `<app>.passwords: reset mail sent to_count=1` after the mail is
  handed to delivery (contracts 24).
- **The mail preview's HTML part** (`MailPreviews.html_part` in `app/mailers/previews.blood`) is
  answered with `Content-Security-Policy: sandbox` (`finish` keeps a policy already set;
  L-check-boundary, A-3); each mailer's generated tests gain "the <action> mail's preview shows its
  html part under a sandbox policy".
- **The 2 MiB form test**: `app/app_tests.blood` gains "a form of 2 MiB is refused with 413, as the
  server's 1 MiB limit refuses it", run through `http.TestServer` with `Site.Root` (through
  `http.call` the visit's 8 MiB would let it pass); `body_limit`'s doc in `app/site.blood` states
  L-params-limit-2's smaller-of-two rule.
- **The relay's message slot** is `relay_slot_ns()`, twice `http.ServerConfig {}.config.idle_ms`
  (two minutes), as `upload_slot_ns()` is; a generated relay test holds it.
- **`vein generate channel`**: the `received` doc says a `Broadcast` reaches only the sockets
  following that channel stream, never a page's live updates (`vein.cable.CHANNEL_TOPIC_PREFIX`,
  L-topic-split), is stored for `cable.retention_hours` (a topic's newest 1,000 at most) and counts
  against each socket's 64 KiB a second (L-cable-budget), and that server code reaches the
  channel's followers with `vein.cable.publish_to_channel(stream, data)` and a page with
  `vein.turbo.broadcast`.
- **`vein check`** reads a character literal as one token (contracts 5).
- **`vein credentials edit`**: see its paragraph below (L-cred-parent as completed by part 2).
- **`vein_accept --keep`** after a run with `--postgres-url` says that the PostgreSQL apps' `.env`
  files in the kept folder hold the server's password; gate 8's two worker steps of the password
  reset also wait for `reset mail sent` (`reset_sent_words`).

Wave 3 (WP-38a, Task 10). The tool's `Command` (private to `veincli`) gains
`Dev(DevArgs { port: u16 = 3000 })`, `Assets(AssetsCommand { Build, Clean(CleanArgs { keep: u64 = 2 }) })`,
`Credentials(CredentialsCommand { Show, Edit })` (the tool's own enum, not the app binary's `vein.CredentialsCommand`
above) and `Ci`; `NewArgs` gains `offline: bool = false`. As built:

- **`vein dev`.** Polls every 500 ms over `app/`, `db/`, `config/`, `assets/` and `main.blood`
  (SQLite files and names starting with `.` skipped; capped at 20,000 files, said once when reached).
  A change rebuilds with `blood build --dev -o .vein/dev/<app>-dev-<n>` and serves with
  `serve --port N --worker 1`; the new server is started first, and only when its log shows a
  `vein.web.serve … listening` line (30 s) is the old one sent `SIGTERM` and its build removed. A failed
  build, or a new server that does not listen, leaves the old one serving. Builds and
  `server.log` live under `<app>/.vein/dev/`. Limits (documented in the code): an early exit of the new
  server costs the whole 30 s wait; a later crash is not detected; a second `vein dev` in the same app is not
  locked; a `SIGKILL`ed `vein dev` orphans its server; each restart leaves one zombie until `vein dev` ends
  (0.0.23 cannot wait on a detached pid). Servers go through the `Servers` service (`Servers.Live` in `main.blood`).
- **`vein credentials edit`.** The plain file is
  `<base>/vein-credentials/vein-credentials-<16 hex>/credentials.toml` (wave 4, ruling L-cred-parent,
  completed by WP-43c-2; replaces wave 3's `<temp>/vein-credentials-<16 hex>/`): `<base>` is
  `$XDG_RUNTIME_DIR` when it is set and is a private folder of this user's, else `$HOME/.cache`;
  never a shared temporary folder. `$HOME` is never made (a missing one refuses: "set
  XDG_RUNTIME_DIR (to a folder only you can enter) or HOME; nothing was written"); `$HOME/.cache`
  is made alone, mode 0700, when missing; one that is a link, is not a folder, or that a group or
  others can write (`0o022`) is refused, naming the path and what to set; the parent
  `vein-credentials` is made 0700 and refused when it is a link, not a folder, or not private. A
  layer that tracks no mode answers 0, read as private. Run it as yourself, never as root with
  another user's environment (`sudo -E`: no owner is checked, so that user's `XDG_RUNTIME_DIR`
  passes and its owner can read the plain text). The folder mode 0700, the file 0600 (`CreateNew`). The saved text is checked with `vein.key_ring` before
  `credentials_save`; on a refusal the issue is printed (keys, never values) and the editor opens again on the
  same text; unchanged text aborts without saving (exit 1), as do a failing editor and the 20th refusal. An
  unchanged first text writes nothing and succeeds. `config/credentials.enc` is untouched on every failure.
  The editor (`$EDITOR`, split on spaces, default `vi`, the file last; `;` is no shell) runs on its own path
  (`Streams.Terminal`: `spawn_io`, stdio inherited, no process group of its own, no budget, `IoChild.wait`)
  because a `Process.run_status` child gets stdin from `/dev/null` and a budgeted child leads its own
  group. The plain file is zeroed and its folder removed on every exit after the folder is made;
  folders `vein-credentials-*` older than 24 h in the plain parent, and only there, are swept at the start (the owner cannot be checked at 0.0.23;
  an editor left open more than a day can lose its folder to another `edit`). Editor swap and backup
  files are removed but not zeroed: use `EDITOR="vim -n"`.
- **Child environments (PF-18).** `Child.master_keys: MasterKeys { Withheld, VeinOnly }`. No `*_MASTER_KEY`
  reaches any tool child (`blood`, `git`, the editor, each `vein ci` step). The app binary (`app_child`)
  gets `VEIN_MASTER_KEY` only when `config/master.key` is absent.
- **`vein ci`.** `config/ci.toml` is read with `toml.parse`: at most 16 KiB (checked first) and 50 steps,
  `[[step]]` with `name` (1 to 4096 bytes, no control byte) and `run` (1 to 64 words of the same shape);
  unknown keys refused; syntax errors keep their line, structural refusals name the step. Each step has a
  60-minute budget, runs in the app with no master key, and prints `<name> … ok (12.3 s)` or
  `… failed (exit N)`; it stops at the first failure (exit 1). An empty list or a missing file fails.
- **`vein assets build|clean [--keep N]`.** `clean` keeps 2 older digested files per asset by default.
- **`vein new --offline`.** A failed `blood pkg lock` is retried with `blood pkg lock --offline`; the message
  says which one locked ("from the package cache; the first lock failed"), or that the cache does not hold
  every package.
- **The W3-12 warning** (`deprecation.blood`, step 8 of `vein check`). A text search for `<name>(` after a
  non-identifier byte, where the marker sits directly above the `fn` line; warns as
  `path:line: warning: <accessor> is deprecated: <reason>`, never fails. Templates are read with
  `vein.template.tags` and warn at their template line. It misses calls through an alias, reports a
  same-named function of another type, and skips lines that start `fn `, `pub fn ` or `priv fn `, so a call
  inside a one-line fn body is not reported.

## 23. Anchors in generated apps

| File | Anchor comment | Inserted by |
|---|---|---|
| `app/site.blood` | `// vein:mounts` | controller, resource, scaffold (a mount operation) |
| `app/site.blood` | `// vein:mount-impls` | controller, resource, scaffold (its implementation) |
| `app/site.blood` | `// vein:controllers` | controller, resource, scaffold (the layer in the request `provide`) |
| `app/site.blood` | `// vein:site-needs` | controller, resource, scaffold (the service in `Site.Live`'s `needs`) |
| `app/jobs.blood` | `// vein:jobs`, `// vein:job-arms` | job, mailer |
| `app/mailers/previews.blood` | `// vein:previews` | mailer (the file is written by `vein new`, full apps) |
| `db/migrations.blood` | `// vein:migrations` | model, resource, scaffold, migration |
| `main.blood` | `// vein:layers` | generators that add an app-lifetime service; from wave 3 it sits inside the one `provide` around the whole command `match` (W3-18, Task 14) |
| `main.blood` | `// vein:services` | mailer (and any generator adding a layer at `// vein:layers`): the service in `AppServices` |
| `main.blood` | `// vein:models` | model, resource, scaffold, authentication (`check_times` in `db check`); optional — skipped with a note in an app made before 0.4.0 (lead ruling G3) |
| `package.blood` | `// vein:deps`, `// vein:grants` | generators that add a package |
| `app/channels.blood` | `// vein:channels`, `// vein:channel-arms` | channel (W3-17; Task 13). The file is written by `vein new` (full apps). The page module's pin and import go at the two rows below (wave 4, WP-43a) |
| `config/importmap.toml` | `# vein:pins` | channel (WP-43a, H10): the file's last line; `generate channel` adds `"channels/<snake>" = "channels/<snake>.js"`. Written by `vein new` from 0.6.0 (full apps); optional, a `skip` line naming the line in an older app |
| `assets/application.js` | `// vein:imports` | channel (WP-43a, H10): right after `import "vein/upload"`; `generate channel` adds `import "channels/<snake>"`. Written by `vein new` from 0.6.0 (full apps); optional, as above |
| `app/mailboxes.blood` | `// vein:mailbox-arms` | mailbox (W4-17; Task 5): one arm per mailbox in `route_mail`, above the final `fail .Unrouted`. The file is written by the first `generate mailbox`, not by `vein new` |
| `main.blood` | `// vein:roots` | mailbox (W4-17, L-relay-root): a process root that wraps `Site.Root` (`MailRelay(web)`), last in `serve_site`'s provide, after the root it wraps. Written by `vein new` from 0.6.0 (full apps); optional, a `skip` line in an older app |
| `config/recurring.toml` | `# vein:recurring` | mailbox (L-recurring-anchor): the nightly `mailbox_sweep` task (`30 3 * * *`); authentication in an `--api` app (WP-43a-wire): the nightly `session_trim` task (`15 4 * * *`). The file's last line from 0.6.0, in full and `--api` apps (a full app's file also holds `storage_sweep`, `0 4 * * *`, above it); optional, a `skip` line in an older app |
| `config/importmap.toml` | `# vein:pins` | the editor (wave 5, W5-11; WP-55): an app's first `rich_text` field in a full app, or `vein generate editor`, adds `"lexxy" = "vendor/lexxy.js"` and `"@rails/activestorage" = "vein/editor_upload.js"`; optional, a `skip` line naming the two lines in an app without the anchor |
| `app/site.blood` | `// vein:mounts`, `// vein:site-needs`, `// vein:mount-impls` | the editor (W5-11): the embed route `POST /vein/richtext/embeds` (`vein.richtext.EMBEDS_PATH`) inside `Site.Web`, its service in `Site.Live`'s `needs` and its implementation; optional, as above |
| `config/app.toml` | the line `[development]` (no anchor comment): the setting goes before it, so at the end of the `[default]` section | the editor (W5-11): `web.editor_images = true` with its two comment lines; optional, as above |
| `main.blood` | the doc comment of `web.drain_ms` in `Settings` (`/// How long a stopping server finishes the requests in flight, in milliseconds: 0 is no wait,`), and the line `drain: drain_time(settings.drain_ms),` in `web_config` (no anchor comments; ruling L-editor-anchors, W5-15) | the editor: the `Settings` field `editor_images` (`@config.Config(key: "web.editor_images")`, default `false`) before the first, and `editor_images: settings.editor_images,` before the second, so `vein.web.Config` gets the setting; each inserted once, at the anchor's indentation, so a new app (which has both) is unchanged; optional, as above |

The 0.6.0 anchors are optional: an app made before 0.6.0 has none, so `generate mailbox` and
`generate authentication` (`--api`) write what they can and print one `skip` line each with the
text to add. The `// vein:layers` inserts of mailbox, authentication and the session trim differ
by engine (WP-3A-b, L-db-url): `X.Live(settings.database.clone())` on SQLite; `X.Live` (and
`PasswordResetMail`) on PostgreSQL, which read the URL through `vein.Secrets`. A second mailbox adds one
arm at `// vein:mailbox-arms` and no second relay. (W4-17's three `app/site.blood` anchors,
`// vein:root-routes`, `// vein:root-heads` and `// vein:root-handlers`, were never written:
L-relay-root replaced them with the one `// vein:roots`, because the relay needs the credential,
`sql.Db` and `Blobs`, which `Site.Root`'s `needs` and the tests `vein new` writes do not provide.)

The deploy files (`Dockerfile`, `.dockerignore`, `config/deploy.yml`, `.kamal/secrets`, `README.md`;
contracts 22) carry no anchor: a generator never edits them, and `vein new` rewrites them from the
templates. The Dockerfile's own placeholders (`__COPY_GEN__` and the like) are filled at generation
and never appear in the output. A Dockerfile generated by v0.1.0 to v0.3.0 (Debian 12) cannot build
Blood; regenerate or apply the two changes by hand (release notes 0.4.0).

## 24. Log targets

Records go through upstream's `log` package (P89); a generated `main` provides `log.Stderr`, with
format `.Json` in Production (JSON lines) and `.Auto` otherwise (W2B-10). `route` on
`vein.error` is empty today (hand-off WP-23); `vein.web.request` has no `route` field from wave 4
(WP-43a, H24: it was always empty, and the app dispatches after the visit opens, so `finish` cannot
know the route).

| Target | Level | Fields |
|---|---|---|
| `vein.web.request` | Info | `method`, `path`, `status`, `duration_ms`, `request_id`, `params` (filtered); also written by `finish_early` for early replies (W2-32), which from wave 4 covers every reply the generated process root answers itself and every `MailRelay` answer |
| `vein.record.query` | Debug | `sql`, `duration_ms`, `rows` |
| `vein.job.enqueue` | Info | `job`, `queue`, `id`, `run_at` |
| `vein.job.perform` | Info | `job`, `queue`, `id`, `attempt`, `duration_ms`, `outcome` |
| `vein.job.schedule` | Info | `task`, `fire_at` (RFC 3339), `outcome` (`pushed`, `already pushed`, `key held`, `push failed; run record kept`); `stopping` with `signal` (`SIGINT`, `SIGTERM`; WP-STOP) |
| `vein.job.work` | Info | `stopping` with `signal` (`SIGINT`, `SIGTERM`), when the worker's loop reads the signal (WP-STOP) |
| `vein.mail.deliver` | Info | `to_count`, `transport`, `outcome` (no `subject` from wave 4: ruling L-mail-subject) |
| `vein.zone` | Warn | `time zone not loaded; using UTC`: `zone` (the name's first 64 bytes, control characters as spaces; wave 4, C-4), `reason` |
| `<app>.storage` (generated, wave 4, WP-43a-wire) | Info, Warn | `swept` with `op` (`sweep_unattached`: `removed`, `kept`, `failed`, `examined`, `rounds`, `more`; `sweep_disk_tmp`: `removed`, `kept`, `failed`, `examined`), at Warn when any `failed`; Warn `the clean-up of stored files stopped` (`op`, `error`: a fixed kind); Warn `… could not open the database` (`op=sweep`, `error=database`) |
| `<app>.passwords` (generated, `vein generate authentication`; wave 4, WP-43c-2) | Info | `reset mail sent` with `to_count` (1), after the reset mail is handed to delivery; never an address, token or link (an unknown address sends no mail and writes no record) |
| `<app>.sessions` (generated `--api` apps with authentication) | Info, Warn | `trimmed` (`op=trim`, `count`, `batches`, `more`); Warn on failure with `error=database` |
| `<app>.mailbox` (generated) | Info, Warn | `settled` (`op=settle`, `id`, `state` as a word), `received` (`mailbox`, `id`), `swept` (`op=sweep`, `count`, `pending`; Warn when `pending > 0`), `expired` (`op=expire_pending`, `count`; WP-43a-wire); Warn with `error` (a fixed kind) for a failed expiry or sweep, Warn `op=pending` when the stuck count cannot be read; `op=settings key=<key>` for a setting that is not a whole number. Never a key, file name, token, user, message id or address |
| `vein.cache` | Debug | `op`, `key`, `hit` |
| `vein.storage` | Info | `op` (wave 3 adds the value `direct_upload`), `key`, `bytes`; `store`, `variant` and `preview` write no record (their seams have no `std.Log`; 31-log); `Files` logs a server-side failure at Warn with `op` (`show`, `redirect`) and `status`. `Previewer.Tools` writes one Debug record, `op: tool`, `tool`, `stderr` (the first 200 bytes, printable ASCII), for a preview tool that exits non-zero or dies by a signal (WP-32). `vein.storage.s3.Blobs` logs `Io` and `Timeout` at Warn with `op` (`put`, `get`, `get_range`, `remove`, `exists`, `url`), `status` (0 without a reply), `code` and `request_id` (S3's, kept only when `[A-Za-z0-9._-]{1,64}`); never a key, URL, header, signature or credential (WP-33) |
| `vein.cable` | Debug | `op` (`subscribe`, `publish`, `deliver`; wave 3), `topic`, `count` (one record per topic with messages per tick; `count` = messages); Warn: `op` (`head`, `poll`, `trim`, and from wave 4 `cap`: the per-topic 1,000-row cap failed, L-cable-budget), `topic`; the pump's `pub/sub failed` Warn (`op` `poll`, `head`, `publish`) also carries `failures` (the failures since the last record) and is written at most once per window of 5 to 60 seconds per `op` and `topic` (wave 4, L-cable-warn-rate, contracts 20); `vein.cable.pg.PubSub` Warn: `op` (`notify`, `listen`), `store: "pg"`, `topic` (≤64 bytes, non-printable bytes `?`; empty for `listen`); `vein.cable.redis.PubSub` Warn: `op` (`publish`, `poll`, `head`), `store: "redis"`, `error` (a fixed kind; never the URL, a key or a payload) |
| `vein.mailbox` | Info, Warn | Wave 4 (W4-16; built by WP-40): `op`, `id` (the row's id, never the message id), `state`, `bytes`; nothing from the message: no address, subject, message id, header or body. `op` values: `accept` (Info; `id`, `state`, `bytes`), `known` (Info; `id`, `state`, `bytes`), `too_large` and `malformed` (Info; `bytes`), `undone` (Warn; `bytes`), `unknown` (Warn; `bytes`), `purge` (Warn; `id` when a row exists), `refused` (Warn; no other field; written by `note_refused`, ruling L-refused-log). `count` is not a field (ruling L-count): `sweep` and `settle` write no record; `sweep` answers its count to the caller, and the generated sweep job logs it |
| `vein.i18n.missing` | Warn | `locale`, `key` |
| `vein.error` | Error | `request_id`, `error`, `route`; `size` for `CookieOverflow` (WP-23b) |
| `vein.web.serve` | Info, Warn, Error | `addr`, `port`, `worker` (0 for one process); WP-STOP: `stopping: finishing open requests for up to <n> s` (`stopping` with no drain; `signal`) at the first stop signal, `stopped` (`drain_ms`) when the server returns, `stopping the workers` (`signal`) in the worker parent; worker start, exit and wait failures (WP-23b). Task 16: `worker started` (`worker`, `pid`) at Info; `a worker stopped` (`pid`, `exit`) at Info for each child stopped; `a worker exited by itself; the others were stopped` (`pid`, `exit`) at Error, after which `serve` fails `IoError` `Other { code: ESRCH }`; `exit` reads `code N`, `signal N (SIGNAME)` (the eleven signals numbered alike on Linux and macOS), `signal N` or `unknown`; the real pid, never 0; a worker that cannot be signalled is logged with its pid. New Warn (`addr`): `trusted_proxies is set: forwarded headers are trusted from every peer, so only the proxy may reach this address`, when `trusted_proxies` is not empty and the address is not loopback (once per worker process). Wave 4 (L-hosts-signal): Warn `web.hosts is empty, so every Host header is accepted, and the server is reachable beyond loopback` (`setting=web.hosts`, `addr`; never a value), when `hosts` is empty and the address is not loopback |

Request-log masks (Task 16, rulings 31b-logmask and 39-cable-token): `vein.web.logged_path`
(`pub`) writes `[FILTERED]` for the token segment of a `/vein/files` path: the first segment after
it, or the one after `redirect` or `disk`; `direct_uploads` holds none. Segments are compared
percent-decoded with empty ones skipped (so `/vein/%66iles/<t>` and `//vein//files//<t>` are
masked), case kept; the rest of the path is kept as it came. The `s` field of the query string of
`/vein/cable/stream` (the stream token) becomes `[FILTERED]` in `params` in any letter case and
percent-encoding of the key; a bare `s` is replaced whole. The same masks serve `finish` and
`finish_early`, and `vein.web.record`'s `vein.error` record writes its `route` through
`logged_path`. The mask names `/vein/files` and `/vein/cable/stream` itself (`vein.web` does not
depend on `vein.storage` or `vein.cable`) and follows `FILES_PATH` and `STREAM_PATH`. From wave 4
(WP-43a) the `token` field of the query string of `/vein/cable/socket` is masked the same way,
whatever `filter_parameters` holds (so an app that empties the filter list still logs no socket
token). Every reply the generated process root answers itself (a guard refusal, a refused socket
upgrade or stream, an upload refused before its body: 404, 411, 422, 503) and every `MailRelay`
answer (its refusals and its 204, 422 and 500 replies) is finished by `vein.web.finish_early` and
writes one `vein.web.request` record, masked; an accepted upgrade or stream writes none. The
relay's record carries the query string, filtered, and no header (never the `Authorization`).
(Before wave 4 a reply the root answered before `Site.Web` wrote no record, Task 12's known
item.)

Recipient addresses, parameter values matching the filter list, and secrets never appear in
any field. Wave 3 (Global Constraints): secrets, tokens, signed ids, stream names' signatures,
blob keys' tokens, S3 keys, Redis passwords, cookie values and recipient addresses never appear
in an error value, a log field or a message. Wave 4 (Global Constraints) adds: signed embed
references, the relay's password, and a received message's id, subject and addresses (sender and
recipient alike).

## 25. Upstream APIs Vein relies on

WP-02 turns this list into an inventory test that names each symbol, so a toolchain upgrade
that removes one fails to compile. The same list, as data, is what `tools/vein-upstream`
records signatures for (design section 10.8). All were checked for presence in the 0.0.22
packages, and again in the 0.0.23 packages (wave 2c baseline: 0 missing; wave 2d re-recorded it with the `html` row: 527 symbols, 0 missing; wave 3 Task 1 added the S13 fact and `http.ConnId`: 528 symbols, 0 missing, 27 probes; the wave 3 P48 batch for Tasks 8, 9 and 12 added 36: 564 symbols, 0 missing; the wave 3 exit's P48 tail for Tasks 13, 15, 16, 19, 20 and 21 added 57: 621 symbols, 0 missing), and again in the 0.0.25 packages (wave 3b, the port: `plans/upstream/baseline-0.0.25.json`, 639 symbols, 0 missing, 27 probes; the wave 4 exit's P48 commit added 127, of which 55 are service operations moved into the baseline (H12d): 766 symbols, 0 missing, 0 blocked, 27 probes; its fix round added the 6 names the scans match and `std.sync.Atomic.new`: 773 symbols, 0 missing, 0 blocked; its Task 13a tail added `std.text.ascii_lower_str` and `std.text.trim_start`: 775 symbols, 0 missing, 0 blocked). The exact symbol paths are `vein_upstream.symbols()` (`tools/vein-upstream/symbols.blood`);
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
| `yaml` | `Doc` (`parse`, `root_id`, `kind`, `first_child`, `next_child`, `resolve`, `as_str`, `scalar_style`), `NodeId`, `NodeKind`, `ScalarStyle`, `Error` (`vein.i18n`) |
| `cache`, `bind` | `cache.Cache` (`new`, `get_at`, `put_at`, `put_with_ttl`, `remove_at`, `clear`, `with_get_mut_at`), `Config`, `MAX_ENTRIES`, `Error`; `bind.reader`, `finished`, `Reader`, `TooLarge` (`vein.cache`) |
| `http` (wave 2a) | `vein.web`: `Cookie.get`, `Cookie.format`, `SameSite`, `request_header`, `Request.header`, `method`, `path`, `query`, `body_bytes`, `head`, `cors_preflight`, `FileOptions`, `Response.with_header`, `with_added_header`, `header`, `parse_date`, `parse_ip`, `Ip`, `LOOPBACK`, `ServerConfig`, `ServerHandle` (`port`, `release`), `BoundServer.bind`, `WorkerLane.None`, `PipeLane.None`; `vein.testing`: `CookieJar.new`, `cookie_header`, `store_set_cookie`, and `Request.header` |
| `sql` (wave 2a) | `vein.record`: `column`, `frag`, `ident`, `exec`, `ColumnDef`, `Record`, `Update` (`new`, `set`, `where_eq`, `set_count`, `returning_opt`, `exec`), `load_many_chunked_with_key`; `vein.job`: `frag`, `list` |
| `std.json`, `std.Log` (wave 2a) | `json.Bad`, `json.Cursor` (`new`, `field`, `next_field`, `next_elem`, `kind`, `raw`, `as_str`, `opt_str`), `json.Field` (`key_str`), `json.Kind` (`vein.assets` reads its manifest; `vein.job` reads envelopes), `json.encode`, `json.decode` (`vein.job`, `vein.web`), `json.push_str` (`vein.web`, `vein.web.record`); `Log.log` (`vein.job`, `vein.mail`, `vein.web`, `vein.web.record`) |
| `std.sys`, `std.os`, `std.sync`, `std.time`, `std.crypto`, `std.path`, `std.meta`, `std.Redacted` (wave 2a) | `vein.web`: `sys.Signal` (`number`), `sys.spawn_io`, `IoChild` (`pid`, `try_wait`, `close_exit`), `Command`, `SpawnOptions`, `Stream`, `StdinMode`, `Exit`, `path.OsPath.from_str`, and `meta.check_target_non_linear`, `trait_call`, `quote_record`; `vein.mail.smtp`: `Net.close_quiet`, `DnsError`, `Poll.register_fd`, `SocketAddr` (`v4`, `v6`), `Ipv4Addr`/`Ipv6Addr` (`parse`), `Interest` (`of`, `with`), `InterestFlag`, `Token`, `Poller`, `PollEvent`, `IoError.is_interrupted`, `os.Fd.borrow`, `os.BorrowedFd`, `os.Timespec`, `os.EAGAIN`, `sync.Shared.try_unwrap_mutex`, `Redacted.expose`; `vein.assets`: `sys.FileKind`; `vein.job`: `time.format_rfc3339`; `vein.mail`: `time.at_offset`, `os.Errno`; `vein.view`: `time.between`; `vein.record`: `crypto.SipKey.random`, `os.Errno` |
| `tls`, `tls.io` (wave 2a) | `vein.mail.smtp`: `tls.ClientConfig`, `ServerName` (`parse`), `BadServerName`, `TrustStore` (`system`), `Error`; `tls.io.Handshake` (`client`, `drive`, `close`, `wants_write`, `borrow_fd`), `Drive`, `HandshakeError`, `Stream` (`read`, `write`, `flush`, `wants_write`, `borrow_fd`, `shutdown_write`), `Shutdown` (`close`), `Flow`, `Flush` |
| service operations (wave 2a) | Operations of the listed `std.sys` services that the signature baseline cannot record, because `blood show --sig` prints them without `pub` and `parse_signatures` keeps only `pub` lines: `Signals.open`, `wait`, `close`, `Process.kill`, `self_path`, `Net.connect`, `set_nonblocking`, `send_vectored2`, `recv_upto`, `Dns.resolve`, `Poll.open`, `wait`, `close`, `Random.bytes`, `Clock.now`, `Clock.wall`. The inventory calls each, so a removal or re-signing fails to compile; `symbols()` lists the service itself, and the table's reverse check covers the operation by prefix. Users: `vein.web` (`Signals`, `Process`), `vein.mail.smtp` (`Net`, `Dns`, `Poll`, `Random`, `Clock`), `vein.view` (`Clock.wall`) |
| `md`, `decimal` (wave 2a) | `vein.view`: `md.to_html`, `decimal.Rounding`, `Decimal.round_dp` (`round_dp_with` until 0.0.25), `Decimal.to_str` |
| `http`, `std.json` (wave 2b) | `vein.web` (`routes`): `http.ApiContract`, `EndpointContract`, `ApiContract.openapi`; `std.json.Value` (`parse`, `get`; `get` fails with `std.NotFound`, also used by `veincli` for `path.parent`), `json.object`, `ObjectBuilder` (`push`, `finish`) |
| `cli`, `std.sys`, `std.os`, `std.path` (wave 2b) | `veincli`: `cli.report`, `cli.Value` (`@derive(cli.Value)`); `sys.Process.run`, `sys.command`, `Output`, `Nonzero`, `OpenHow` (`CreateNew`), `Env.vars`, `Env.Fixed`, `EnvMap` (`from`, `empty`), the layers `SystemEnv` and `SystemProcess`; `path.join`, `normalize`, `parent`. `veincli` is now also a user of the listed `std.sys.Command`, `Exit`, `Stream`, `FileKind`, `Stat`, `EnvEntryBytes`, `IoKind`, `MemFs`, `path.OsPath` and `OsPath.from_str`, `std.time.Timestamp`, `utc`, `format_civil`, and `cli.Usage`. `vein-accept` (`tools/vein-accept`): `sys.IoChild` (`read_stderr_within`, `wait_within`, `abort`, `close`), `sys.temp_dir`, `os.SIGTERM`, and, as an added user, `sys.command`, `Output`, `Ipv4Addr` |
| service operations (wave 2b) | Also named by the inventory because the baseline cannot record them (printed without `pub`): `Process.run_status` and `Stdio.write_err_bytes` (users `veincli`, and for `run_status` also `vein.storage`; `std.sys.Process` and `std.sys.Stdio` are listed above) |
| `html` (wave 2d) | The markup type: `Html` (`raw_trusted`, `empty`, `concat`, `into_str`, `as_str`) — users `vein.html`, `vein.dom`, `vein.mail`, `vein.web`, `vein.web.record`, `vein.turbo`, `vein.view`; the engine behind the `vein.html` gate (section 5): `Render`, `begin`, `Interpolator` (`lit`, `val`, `finish_strict`), `Error`, `decode_entities_in`, `DecodeContext` (user `vein.html`); `escape_text`, `escape_attr` (`vein.view`); `each`, `when`, the replacements for the removed `vein.html.join` and `when` (ruling H7; named by `vein.html`'s contract tests). Upstream items Vein's tests name only to probe the gate (`Url`, `Attrs`, `attr`, `Css`, `Js`, `Style`, `Srcset`, `is_safe_url`) are not tracked: a removal fails those tests to compile, and none is part of a Vein signature |
| `http` (wave 3) | `vein.cable` (`Listeners.watch`, `unwatch_all`, `backlog`; ruling W3-4): `ConnId` (`@derive(std.Eq, std.Show, std.Hash, Copy) pub struct ConnId { pub slot: u32, pub gen: u32 }` at 0.0.23). `ServerConfig.tick_ms` (W3-3) belongs to the listed `http.ServerConfig`. The symbols Task 13 named are tracked in the "wave 3 exit" row below (`http.WsConn.connect` was used only by Task 13's deleted loopback program, and `std.sys.Net.send` is not called). The `image` symbols and `std.sys.Process.run_status` of Task 9 are tracked in the rows below |
| `http`, `html` (wave 3, Task 8, WP-30a) | `vein.turbo`: `http.Response.html(status: u16, move body: html.Html) -> Response`, `Response.with_content_type`; and as an added user of `html.Html.concat`, `as_str`, `into_str`, `html.decode_entities_in` and `http.Body` |
| `image`, `std.json`, `std.sys` (wave 3, Task 9, WP-32) | `vein.storage` media: `image.decode(bytes: [u8], caps: Caps) -> Image fails { Error }`, `image.probe(bytes: [u8], caps: Caps) -> Option<Header>`, `Image`, `Header`, `Caps` (`max_pixels`, `max_chunks`), `Format` (`mime`), `Error`, `resize_with_cap`, `png_encode`, `jpeg_encode`, `webp_encode`; `std.json.Cursor.opt_field` and `as_u64`; `std.sys.Env.Empty`, and in tests `Env.Fixed` and `EnvMap.from` (`vein.storage` is an added user of both) |
| `http`, `std.sync` (wave 3, Task 12, WP-30b) | The generated apps (`vein.gen`): `RoutePolicy`, `BodyPlan`, `RouterBuilder` (`new`, `add` with a policy, `compile`), `ExchangeHeadVerdict`, `StreamCloseReason`, `At.method`; the generated app tests: `TargetMatch`, `ParamSpan`, `Router.match_target_bytes`, `ConnLimits`, `next_request_with_limits`, `Request.from_wire`, `TestServer` (`new`, `get`). `std.sync.Shared.new_mutex` and `Shared.with_mutex` (users `vein.cable`, `vein.cache`, `vein.cache.redis`, `vein.job`, `vein.mail`, `vein.mail.smtp`, `vein.storage`, `vein.web`, `vein.zone`; the listed `std.sync.Shared` and `Mutex` are their types) |
| service operations (wave 3) | Named by the inventory because the baseline cannot record them (printed without `pub`): `http.Exchange.check_head`, `http.Exchange.routes` (user `vein.gen`; `http.Exchange.handle` is already named by `vein.web`'s row) and, for `vein.storage` (users `vein.storage`, in `Blobs.Disk` and `Previewer.Tools`), `std.sys.Fs.stat_follow_os`, `open_mode_os`, `create_dir_mode`, `remove_tree`, `open`, `read_at`, `stat_fd`, `write_all`, `close` and `resolve` (W3-19b: relative roots resolved through `Fs.resolve`). `std.sys.Fs` and `http.Exchange` are listed above |
| `http`, `std`, `std.json`, `std.os`, `std.sys`, `std.enc`, `std.num`, `std.text`, `std.crypto` (wave 3 exit, the P48 tail for Tasks 13, 15, 16, 19, 20, 21) | `vein.cable` (sockets and the protocol): `http.DetachedConn` (`into_fd`, `id`), `websocket_accept_key`, `WS_OPCODE_TEXT`, `_CONTINUATION`, `_BINARY`, `_PING`, `_PONG`, `_CLOSE`, `WsFrame`, `ResponseHead` (`new`, `with_header`), `InvalidHeader`; `std.os.from_raw`, `into_raw`; `std.json.Doc` (`parse_with`, `parse_bytes_with`, `root`), `DocNode` (`get`, `as_str`, `is_object`, `raw_bytes`), `ParseOptions`, `push_str_with`, `PutStrOptions` (`vein.job` calls `push_str_with` too). `vein.storage` (direct-upload JSON, checksums): `std.json.Doc` (`parse`, `parse_bytes`, `new`), `DocNode` (`as_u64`, `is_number`, `fields`), `DocFields` (`next`), `DocField` (`key_str`), `std.enc.hex_decode_vec` (also `vein.storage.s3`), and `std.crypto.sha256` as an added user (`vein.storage`, `vein.storage.s3`, `vein.gen`). `vein.web`: `std.os.ESRCH` (`serve` fails when a worker exits by itself). Generated apps and their tests (`vein.gen`): `http.FlightId`, `Response.no_content`, `ClientHeaders` (`contains`, `set`), `TestReq` (`put`, `header`, `body_text`), `TestServer.call`, `TestRes`, `std.sys.Clock.TestControl`; `std.num.parse_u64` (also `vein.mail.smtp`, `vein.template`), `std.text.join` (also `vein.cable`, `vein-accept`) and `std.Redacted.new` (also `vein`, `vein.mail.smtp`, `vein.mailbox`). `http.ClientStubCtrl` is named by `vein.storage.s3`'s tests. |
| `std`, `std.text`, `std.hash`, `std.sys`, `sql.pg` (wave 3 final review fix wave, the P48 tail) | The types `std.Map`, `std.Vec` and `std.bytes.of_str` (inventory) are named too. `vein.storage`: `std.Map.get_view` (`Blobs.Memory.get_range` copies only the range); in its tests `std.hash.crc32`, `std.Vec.set`, `std.sys.Clock.Test` (layer) and `std.sys.Clock.Test.advance`. `vein.gen` (generated apps and their tests): `std.Vec.retain` (the upload-slot list in `Site.Root`), `sql.pg.Pool.open_url` and `close` (a PostgreSQL app's own cable pool), `std.text.find_from` and `std.text.from_utf8_lossy` (tests; `vein-upstream` probes use the latter too). `vein-accept`: `std.text.get_view`. `veincli` tests: `std.sys.Stdio.Capture`. Not tracked (everyday std named by the cable part: `std.Map.retain`, `keys_view`, `std.num.min`); `http.Exchange.on_send`, `on_close` and `check_head` and the `http.RequestMeta` fields `request_id` and `start_ns` belong to the listed `http.Exchange` and `RequestMeta` |
| service operations (wave 3 exit) | Named by the inventory because the baseline cannot record them (printed without `pub`): `std.sys.Net.send_from` and `close` (user `vein.cable`; `recv_upto` and `set_nonblocking` are named above), `http.Exchange.on_send` and `on_upgrade` (the generated apps' `Site.Root`), `http.ClientStubCtrl.request_count` (`vein.storage.s3` tests), `std.sys.Clock.TestControl.advance` (generated tests; `TestControl` itself is a `pub` service and is in the baseline) |
| `std.sys`, `std.os` (wave 3 checkpoint fix, WP-STOP, the P48 tail) | New users of listed symbols: `vein.web` (`serve`'s stop notice and its tests): `std.os.BorrowedFd` (the stop notice layer's `poll_fd`), `std.sys.Clock.Test` (layer), `std.sys.Clock.Test.advance` and the new `std.sys.Clock.Test.set_step` (`pub fn std.sys.Clock.Test.set_step(d: std.time.Duration) needs { std.sys.Clock.TestControl }`); `vein.job` (the worker's stopping record): `std.sys.Signal.number` |
| `std.time`, `config` (wave 3 checkpoint fix, WP-DRAIN, the P48 tail) | `std.time.nanos` gains the user `vein.gen` (the generated `main.blood`'s `drain_time`; `examples/blog` writes the same). New: `std.time.millis` (`pub fn std.time.millis(n: i64) -> std.time.Duration`; users `vein.storage.s3` (its back-off), `vein.web` and `blog` (tests)) and `config.Snapshot.decode` (`pub fn Snapshot.decode<C: Config>(s: Snapshot) -> C from {} fails { Error }`; users `vein.gen`, which writes the call into every app's `main.blood`, and `blog`). `std.num.min` is a numeric helper and is not tracked |
| `sql`, `sql.pg`, `pg`, `http` (wave 4 exit, the P48 commit) | `sql.Query` operations `returning_one`, `query_opt`, `query_one`, `returning_opt`, `scalar`, `exec` (users `vein.record`, `vein.cable`, `vein.cache.db`, `vein.job`, `vein.mailbox`, `vein.richtext`, `vein.storage`; `query_one` also `vein.gen`, `vein-accept`, `vein-pg`; `exec` is written by `vein.gen` into the scaffold test); `sql.Tx` (supporting) and `Tx.scalar` (`vein.job`); `sql.scalar`, `exec_script`, `Col.new` (also `vein-pg`); `sql.RecordedCall` (the `Tx*` variants, in tests); `sql.BatchKind`, `BatchOut`, `TxScope` (a test `sql.Db` layer in `vein.mailbox`). `sql.pg.Pooled`, `Pool`, `Pool.open`, `Pool.last_server_error`, `Pg` (users `vein.gen`, `vein.cable.pg`, `vein-accept`, `vein-pg`; `sql.pg.PoolConfig` gains the user `vein.gen`); `pg.Config`, `Config.from_url` (`vein.gen` writes them into a PostgreSQL app's cable pool) and `pg.ServerError` (its `code` field; `vein-pg`, `vein-accept`, `vein.gen`). The `pg` symbols were named through `sql.pg`'s grant (`workspace.blood`) at 0.0.25; from 0.0.26, which refuses a direct reference to a package missing from `deps`, the inventory lists `pg` as a dependency. Its reverse check reads `pg.` as an upstream prefix. `http.Config` (`max_body`, `idle_ms`; `vein.web`, `vein.gen`, `blog`), `next_head`, `Form.get_cloned` (`vein.web`); in generated apps (`vein.gen`): `header_in`, `line_end_of`, `PullStep`, `TestReq.get`, `TestReq.post`, and `std.bytes.Span` (supporting). Fields of listed types are not tracked apart (`http.Request.head`, `.rx`, `RequestHead.headers`, `pg.Config.connect_timeout_ms`) |
| `std`, `std.os`, `std.path`, `std.url`, `std.sync`, `std.tasks`, `std.sys`, `std.text`, `std.perf` (wave 4 exit, the P48 commit) | `vein-release`: `std.os.target`, `host_cpu`, `Os`, `CpuArch`, `std.path.file_name` (also `vein-accept`), `std.sys.Fs.read_regular_bounded_nofollow`. `vein-pg`: `std.url.parse_view`, `decode_component`, `std.sync.Atomic`, `std.tasks.PoolTasks` and `Tasks`. Test layers: `std.sys.Signals.Test`, `Signals.TestControl` (`vein-pg`, `vein.job`, `vein.web`), `std.sys.Env.Test` (`vein`, `vein.cache.db`, `vein.storage`, `veincli`), `std.sys.Random.Fixed` (most packages' tests, generated tests, `blog`); `std.sys.Fs.lstat`, `std.sys.FileTime` (tests). `vein-check`: `std.text.skip_bytes`, `find_byte_from`, `matches_at`, `count`, `with_capacity`, `trim_end`, `trim_bytes`, `find`, `is_ascii_digit`, `std.Set` (`new`, `insert`, `contains`), `std.mem.take`, `std.num.min`, `std.num.max` (the wave 3 rows' "`std.num.min` is not tracked" is superseded: the exit's list names both); `std.text.into_bytes` (`veincli`), `strip_suffix` (`vein.gen`), `std.bytes.starts_with` (`vein.storage`), `std.Map.entries` (`vein.cable`), `std.i64.saturating_sub` (`vein.gen`, `vein.mailbox`), `std.perf.Bencher` and `Bencher.step` (`blog`'s benchmarks) |
| `sql` (wave 4 exit, ruling L-scan-names) | The names `vein check`'s code rules (`apps/vein/code_scan.blood`, user `veincli`) and `vein_check`'s SqlRaw (`vein-check`) match as text are tracked, so a rename upstream fails the inventory instead of silently disabling a scan: `sql.unsafe_raw`, `query_as`, `query_one`, `query_opt`, `BatchOp` (the inventory builds one with its `sql:` field), `Db.exec_script`, and as added users of the listed `sql.frag`, `exec`, `exec_script`, `Db.run`. `sql.Db.exec`, also scanned, does not exist on 0.0.25 (`docs/upgrading-blood.md`, "Names `vein check` scans for that 0.0.25 lacks"). Also `std.sync.Atomic.new` (`vein-pg`), until now covered only by the prefix rule |
| `std.text` (wave 4 exit, the Task 13a tail) | `blog`'s mailbox (`app/mailboxes/comments.blood`) and rich-text body (`app/models/post.blood`): `std.text.ascii_lower_str` (`pub fn std.text.ascii_lower_str(s: str) -> str`; also used before wave 4 by `vein`, `vein.inflect`, `vein.mail`, `vein.mail.smtp`, `vein.mailbox`, `vein.mime`, `vein.storage.s3`, `vein.testing`, `vein-accept`, `vein-upstream`, untracked until now under W1-4) and `std.text.trim_start` (`pub fn std.text.trim_start(s: str) -> str`; new in 13a) |
| service operations (wave 4 exit, ruling H12d) | Now in `symbols()` and recorded in the baseline as `fn …` lines (printed without `pub`): every operation the rows "service operations" above name (wave 2a, 2b, 3, 3 exit), and the wave 4 ones: `sql.Db.begin`, `commit`, `rollback` (`vein.mailbox`, `vein-pg`), `Db.run` (`vein.mailbox`), `Db.dialect`; `sql.pg.Pg.last_server_error` (`vein-pg`); `http.Exchange.pull`, `pipe_chunk`, `on_close` (generated apps); `std.sys.Fs.exists`, `read`, `list`, `stat`, `stat_os`, `set_times`, `symlink`; `std.sys.Env.vars_bytes`; `std.sys.Stdio.eprintln`. The service-prefix rule of the reverse check still covers an operation the table does not name, but a new one is added to `symbols()` so the baseline records its signature |
| `tls`, `crypto`, `std.os` (the port to 0.0.30) | From 0.0.27 `sql.pg`, `redis` and `tls.io` need the service `tls.Tls` (`pub shareable service tls.Tls`), and `sql.pg.Pooled`/`Open` also `crypto.Crypto` (`pub shareable service crypto.Crypto`), which has no default layer. The layers Vein names at the roots of apps and tools (owner decision O2): `tls.Unaudited` (`pub layer tls.Unaudited: Tls`) and `crypto.Unaudited` (`pub layer crypto.Unaudited: Crypto`) where PostgreSQL, Redis or SMTP run, `tls.Disabled` (`pub layer tls.Disabled: Tls`) where nothing needs TLS. Users: `tls.Tls` `vein.mail.smtp`, `vein.cable.pg`, `vein.cable.redis`, `vein.cache.redis`, `vein.gen`, `vein-accept`, `vein-pg`, `blog`; `tls.Unaudited` `vein.mail.smtp`, `vein.cable.redis`, `vein.cache.redis` (their tests), `vein.gen`, `vein-accept`, `vein-pg`, `blog`; `crypto.Unaudited` `vein.gen`, `vein-accept`, `vein-pg`; `tls.Disabled` `vein.mail.smtp`, `vein.cable.redis`, `vein.cache.redis` (their tests), `vein.gen`; `crypto.Crypto` `vein.cable.pg`, `vein.gen`, `vein-accept`, `vein-pg`; `crypto.Error` (supporting, `vein-upstream`). `std.os.Libc`, which `std.os.from_raw` needs from 0.0.29 (both now named only by `vein-inventory`: `vein.cable` stopped using them in the port, ruling R11). Renamed: `yaml.parse` is `yaml.Doc.parse` (0.0.29), `decimal.Decimal.round_dp_with` is `round_dp` (0.0.26), both in the rows above. The users listed are those the port's work packages give them (the port lands in one merge, ruling P48); `std.sys.Random.Fixed` is tracked in the wave 4 exit row. The inventory's reverse check reads `crypto.` as an upstream prefix |
| `schedule`, `redis`, `ratelimit`, `verify` | No symbol is named in any section yet. An implementer who needs an upstream symbol Vein does not yet track names it under "Upstream symbols" in the report: its path, its signature from `blood show --sig`, and the Vein package using it. The lead adds it to this table, to `symbols()` and to the inventory, and re-records the pinned baseline, at merge (ruling P48; `plans/wp/briefs/COMMON.md` states the same rule). |


The inventory and this table agree in both directions (ruling P43), each checked by a test in `tools/vein-upstream/symbols_tests.blood`: forward, table to inventory, "the inventory names every symbol in the table" (every `symbols()` path is named in the inventory); reverse, inventory to table, "the table lists every upstream name the inventory names" (every upstream name the inventory names is in `symbols()`, and so in a row above). A supporting type lists `vein-upstream` as its user when only the inventory needs it. A package is listed as a user only for a symbol one of its signatures names today; planned use is added by the lead, at merge, when a package first calls the symbol (ruling P48, as above). Whenever this table, `symbols()` or the inventory changes, the pinned toolchain's baseline (`plans/upstream/baseline-<pin>.json`) is re-recorded in the same merge; the test "the pinned toolchain's baseline records every tracked symbol and every fact" (`baseline_tests.blood`) fails until it is.

What stays untracked (ruling W1-4, wave 1): the everyday `std` basics, such as `std.Tape` and the
common `std.text` helpers (`from_utf8`, `lower`, `show`, `split_once`), are not listed. They are
used in most files of every package, so a rename or removal upstream fails `blood check` on the
whole workspace at once: the compiler already gives the warning the inventory exists to give, and
listing them would add rows to keep current without adding a check. A `std` name is tracked when
a check other than the compiler rests on it (a scan that matches it as text, ruling L-scan-names),
when a task first brings it into the workspace (`std.text.trim_end` in the P48 commit,
`std.text.trim_start` in the Task 13a tail), or at the lead's direction
(`std.text.ascii_lower_str`, in the same tail). The Task 14 p48-tail review named everyday
`std.text` and `std.Tape` as untracked; they stay so under W1-4.

Wave 4 (WP-43c, H12d): the signature baseline (`tools/vein-upstream/baseline.blood`) now reads a
service operation asked for alone (`fn std.sys.Clock.now() -> u64`, printed without `pub`), so
the "service operations" rows above can move into the baseline once it is re-recorded (at the
wave's exit, with the P48 symbols). Done at the wave 4 exit: the row "service operations (wave 4
exit, ruling H12d)" above.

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

## 28. `vein.mailbox`

Inbound mail (design 9.11; wave 4, rulings W4-7 to W4-17, amended by the lead's rulings
L-refused-log, L-count, L-comments, L-routing, L-sweep-shared, L-accept-then, L-settle-bool,
L-commit-unknown, L-routing-closed and L-domain-literal, then L-pending-age and L-grace-floor
(WP-43b) and, for the app, L-relay-root, L-route-mail, L-worker-store, L-relay-cap, L-relay-http
and L-setting-typo (Task 5); closes open item P35). Opened by wave 4's first task and built by
WP-40 (Task 2), `expire_pending` by WP-43b (Task 8); every signature below is declared in
`pkg/vein/mailbox/` as written. The package gives functions, one table and a log target. It has no `http.Api` service and no
layer: the app owns the route, the job and the routing (W4-7), because the ingress has no session
and no CSRF token, and a package cannot name the app's `Jobs` enum.

```blood
namespace vein.mailbox

// `errors.blood` (W4-10). No variant carries anything from the message (contracts 24).
pub enum Error {
    Malformed(vein.mime.Error)        // the header block does not parse within `Config.limits`
    Storage(vein.storage.Error)       // never `Storage(Database(_))`: that is `Database`
    Database(sql.Error)
    Unrouted                          // what the app's generated `route_mail` fails with
    Unauthorized
    TooLarge
    NotFound
}

// `config.blood` (W4-10)
pub struct Config {
    pub ingress_password: std.Redacted<str> = std.Redacted.new("")   // empty, or over 756 bytes, refuses every message
    pub max_bytes: u64 = 26_214_400                                  // 25 MiB
    pub limits: vein.mime.Limits = vein.mime.Limits { max_bytes: 26_214_400, max_parts: 256, max_depth: 8, max_header_bytes: 262_144 }
    pub retention: std.time.Duration = std.time.seconds(2_592_000)   // 30 days
}

// `relay.blood` (W4-7, W4-8, W4-9, L-refused-log)
pub const RELAY_PATH: str = "/vein/mailbox/relay"
pub fn authorized(authorization: Option<str>, config: Config) -> bool
pub fn note_refused() needs { std.Log }
pub fn refusal(error: Error) -> http.Response

// `schema.blood` (W4-11)
pub fn schema_sql(dialect: sql.Dialect) -> str

// `inbound.blood` (W4-11, W4-13, W4-15)
@derive(Copy, Eq, Show)
pub enum State { Pending, Delivered, Unrouted, Failed }
pub struct Inbound { pub id: i64, pub message_id: str, pub state: State, pub received_at: i64 }   // received_at: ns since the epoch
pub fn load(id: i64) -> Inbound needs { sql.Db } fails { Error }
pub fn Inbound.entity(m: Inbound, config: Config = Config {}) -> vein.mime.Entity needs { vein.storage.Blobs, sql.Db } fails { Error }
pub fn Inbound.raw(m: Inbound) -> Vec<u8> needs { vein.storage.Blobs, sql.Db } fails { Error }
pub fn settle(id: i64, state: State) -> bool needs { sql.Db, std.sys.Clock } fails { Error }

// `accept.blood` (W4-12, L-accept-then, L-commit-unknown)
pub enum Accepted { New(Inbound), Known(Inbound) }
pub fn accept(raw: [u8], config: Config = Config {}) -> Accepted
    needs { vein.storage.Blobs, sql.Db, std.sys.Clock, vein.crypto.Keys, std.Log } fails { Error }
pub fn accept_then(raw: [u8], config: Config, then: (u64, Inbound) -> () from { then } fails E) -> Accepted
    needs { vein.storage.Blobs, sql.Db, std.sys.Clock, vein.crypto.Keys, std.Log } fails { Error, E }

// `headers.blood` (W4-13, L-comments, L-routing, L-routing-closed, L-domain-literal): readers over a parsed entity
pub fn sender(e: vein.mime.Entity) -> Option<vein.mail.Address>
pub fn recipients(e: vein.mime.Entity) -> Vec<vein.mail.Address>
pub fn envelope_recipient(e: vein.mime.Entity) -> Option<vein.mail.Address>
pub fn routing_recipients(e: vein.mime.Entity) -> Vec<vein.mail.Address>
pub fn subject(e: vein.mime.Entity) -> str
pub fn text_body(e: vein.mime.Entity) -> Option<str>

// `routing.blood` (W4-14)
pub fn is_for(recipients: [vein.mail.Address], pattern: str) -> bool

// `sweep.blood` (W4-15, L-sweep-shared, L-pending-age, L-grace-floor)
pub fn sweep(config: Config = Config {}) -> u64 needs { vein.storage.Blobs, sql.Db, std.sys.Clock } fails { Error }
/// Settles as `failed` every `pending` message received more than `config.retention` (at least
/// one day) ago, at most 500 a call; answers the count (ruling L-pending-age).
pub fn expire_pending(config: Config = Config {}) -> u64 needs { sql.Db, std.sys.Clock } fails { Error }
```

Spellings Blood asked for (rulings T1-needs and T1-duration, and WP-40's): the plan wrote `30
days`, which is `std.time.seconds(2_592_000)`; `load`, `Inbound.entity` and `Inbound.raw` carry
the `needs` and `fails` above; `State` derives `Copy, Eq, Show`. `refusal` returns
`http.Response`; `Error` has no `http.Status` impl, because two of the relay's answers (415, 503)
are not errors of this package. `accept_then`'s `then` is given the transaction's id (`u64`), not
a `sql.Tx`, and its failure row `E` is implicit (no `<E>`): Blood 0.0.25 does not let a function
catch around a call that carries a callback's `fails E` ("an open callback failure row cannot be
caught here"), so with `sql.tx_write`, the only source of a `sql.Tx`, a failed commit would leave
the function as a bare `sql.Error`; and a type parameter is not accepted in a `fails` row. The
package therefore opens, commits and rolls back the transaction itself (`sql.Db.begin(.Immediate)`,
`commit`, `rollback`).

**The relay request (W4-8).** `POST RELAY_PATH` with `Content-Type: message/rfc822`, the body the
raw message, and `Authorization: Basic <base64("relay:" + password)>`: the user is `relay`, the
password is `Config.ingress_password`. `authorized(authorization, config)` is true only for the
scheme `Basic` (in any letter case), the user `relay` and the configured password. The
credentials are standard padded base64. The user and the password are compared as SHA-256
digests through `vein.crypto.secure_eq`, both always, so neither the place of the first wrong
byte nor the password's length shows in the time taken. It is false for no header, another
scheme, another user, base64 that does not decode, credentials without a `:`, a header value
longer than 1,024 bytes, and always when the configured password is empty. A configured password
over 756 bytes therefore refuses every request (its header passes 1,024 bytes). It never traps,
and it is pure: the generated root calls `note_refused()` when it answers false, which writes one
`Warn` record on `vein.mailbox` with `op=refused` and no other field.

**Answers (W4-9).** The app's root answers, in this order; `refusal` writes the rows that are an
`Error`, the generated root code the others. A reply `refusal` writes has no body.

| Status | When | Who writes it |
|---|---|---|
| 401, with `WWW-Authenticate: Basic realm="vein.mailbox"` | `authorized` is false (`Unauthorized`); judged in `check_head`, before the body is read | `refusal` |
| 413 | the announced length (`check_head`) or the body is over `Config.max_bytes`, or over the 100 MiB `vein.storage.store` takes (`TooLarge`) | `refusal` |
| 415 | the content type is not `message/rfc822` | the root |
| 503, with `Retry-After: 1` | two message bodies are already being taken in by this process | the root |
| 422 | `Malformed(_)`: the header block does not parse within `Config.limits` | `refusal` |
| 500 | `Storage(_)` or `Database(_)`; also `Unrouted` and `NotFound`, which do not arise while a message is taken in (ruling L-refusal) | `refusal` |
| 204 | the message is stored (`New`), or was stored before (`Known`) | the root |

A 4xx tells a relay to bounce the message, a 5xx to try again. The endpoint has no rate limit of
its own (W4-16): let only the relay reach it; the password is a long random secret.

**The table (W4-11).** `schema_sql(dialect)` creates:

```text
vein_inbound_messages (
  id          <key>,
  message_id  TEXT NOT NULL,
  checksum    TEXT NOT NULL,
  blob_id     BIGINT NOT NULL REFERENCES vein_blobs (id),
  state       TEXT NOT NULL,
  received_at BIGINT NOT NULL,
  settled_at  BIGINT NULL,
  UNIQUE (message_id, checksum)
)
CREATE INDEX vein_inbound_messages_settled ON vein_inbound_messages (settled_at)
```

`state` is one of `pending`, `delivered`, `unrouted`, `failed` (`State`); a row holding any
other text fails `Database(Decode)` when read. `checksum` is the blob's lowercase hex SHA-256.
`message_id` is the first `Message-ID` header's value when it is 1 to 998 bytes and holds no
control byte; otherwise the checksum (a message with no such header included). Times are
nanoseconds since the epoch. The app's generated migration runs it after `vein.storage`'s.
Every statement is pinned for both dialects under `sql.Recorder`, and run on PostgreSQL 19 and
15 by `tools/vein-pg` (WP-3A-a). The statements: the insert (`ON CONFLICT (message_id,
checksum) DO NOTHING RETURNING …`), the two selects (by key, by id), the settling update, the
sweep's select and delete, and the expiry update. No statement reads a table of `vein.storage`'s:
the sweep purges through `vein.storage.purge_if_unattached` (WP-43b).

**Taking a message in (W4-12, L-accept-then, L-commit-unknown).** Both functions begin the same
way, in this order: `raw` longer than `config.max_bytes` fails `TooLarge`; the header block alone
is parsed with `config.limits` (`Malformed(TooLarge)` or `Malformed(BadHeader)`); the bytes are
stored with `vein.storage.store("message.eml", "application/octet-stream", raw)`. Nothing is
stored before both checks pass. The body is not judged: a message whose body `vein.mime` refuses
(no closing delimiter, an unknown transfer encoding, nesting past the limit) is stored, and
`Inbound.entity` fails `Malformed`. A `vein.storage` failure that is a database failure is
`Database`; its `TooLarge` is `TooLarge`.

Then the row is inserted `pending` with the blob attached as `("vein.mailbox", id, "raw")`, both
or neither. When the unique key refuses the row, the answer is `Known` with the row already
there, and the blob this call stored (that one only) is purged; a spare blob that cannot be
purged is logged (`op=purge`) and left to `vein.storage.sweep_unattached`, and the answer is
still `Known`. Otherwise `New`.

`accept_then(raw, config, then)` is what the generated root calls. For a message that is `New` it
runs `then(tx, inbound)` inside the write transaction that inserts the row and the attachment,
and commits; `tx` is that transaction's id. The root enqueues its routing job in `then`, so the
message and its job are kept together or not at all, and a message delivered three times is one
row and one job (no dual write, design 10.2). For `Known`, `then` is not called.

- Before the commit (the transaction cannot be opened, the row cannot be written, `then` fails):
  nothing was committed. The transaction is rolled back, the blob this call stored is purged (its
  row and its bytes; the bytes alone when the purge fails), one `Warn` record `op=undone` is
  written, and the failure is passed on: `then`'s as it is, the database's as `Database`.
- The commit itself fails: it may still have taken effect, so the row is read (this message id
  and checksum), outside the transaction. The row is there: the bytes stay and the answer is
  `New` (what `then` wrote was in that transaction). The row is not there: the blob is purged and
  the failure passed on, as above. The read fails too: the bytes stay (an unattached blob for
  `vein.storage.sweep_unattached` if the row is not there after all), one `Warn` record
  `op=unknown` is written, and the failure is passed on as `Database`.

Guarantee: the message's row, its attachment and what `then` wrote are all kept or none is; no
stored bytes outlive a call that is known to have kept nothing; and bytes that a committed row
may name are never removed.

Limits of `then`: it writes through `provide { sql.InTx(tx) } { … }`; a write made without it
goes outside the transaction and is not rolled back with the message. It must never commit or
roll back the transaction itself. The write transaction is open while it runs: it should do only
what must be kept with the message. `accept_then` must not be called inside a transaction (it
would be a savepoint of the caller's, and the caller's rollback would leave the bytes).

`accept(raw, config)` is for a caller with nothing to keep with the message. Inside a caller's
transaction that later fails, the rows go and the bytes stay with no row to name them, which no
sweep can find: use `accept_then`. A crash between the blob and the row, in either function,
leaves an unattached blob for `vein.storage.sweep_unattached`.

**Reading a message (W4-13, L-comments, L-routing, L-routing-closed, L-domain-literal).**
`load(id)` answers the row (`NotFound` when there is none); `Inbound.raw` the bytes as sent
(`NotFound` when no blob is attached, `Storage` when the store cannot give them);
`Inbound.entity` the bytes parsed with `vein.mime.parse_entity` under `config.limits`
(`Malformed` when they do not parse). Every value read from an entity is the sender's: untrusted.

Address headers (`From`, `X-Original-To`, `To`, `Cc`) are read by one splitter, the same for
every reader:

- A list is split at `,` and `;` outside a quoted string, a comment, a domain literal and `<…>`;
  a `:` there ends a group's name, which is dropped (a group gives its members).
- A quoted string is `" … "`: a backslash takes the next byte with it, and no parenthesis or
  bracket inside it means anything.
- A comment is `( … )` outside a quoted string and a domain literal. Comments nest; a backslash
  inside one takes the next byte with it. A comment is read as one space (a run of comments as
  one): it never gives an address and never joins what stands on its two sides. Comments nested
  more than 8 deep make their header give no address at all. A `)` with no comment open stays in
  its piece, which is then no address.
- A domain literal is `[ … ]` outside a quoted string and a comment. Nothing inside it splits or
  opens anything; a backslash takes the next byte with it. It stays in its piece, and an address
  with a bracket is refused: a literal hides no address and gives none.
- A header that ends inside a comment or a domain literal ends there: it gives the addresses
  complete before the piece the comment or literal opened in, and no other.
- Each piece is parsed by `vein.mail.Address.parse` as it was sent, less its comments; what it
  refuses is skipped (a non-ASCII or bracketed domain, a local part over 64 bytes, more than 1
  KiB). Only then are the display name's encoded words decoded, so an encoded word cannot add an
  address; a control byte a name decodes to becomes a space.
- The whole header is read whatever number of addresses is wanted; no more than 1,025 bytes of a
  piece are copied; time is linear in the header.

`sender` is the first address of the first `From`, or `.None`. `recipients` is what the message
says: every address of every `X-Original-To`, then of every `To`, then of every `Cc`, at most
100, duplicates kept; for the app to read, not for routing. `envelope_recipient` is the first
address of the first `X-Original-To` header and nothing else: `.None` when the message has no
such header or its first one gives no address; a later `X-Original-To` is never read.
`routing_recipients` is what routing reads: when the message has any `X-Original-To` header, the
envelope recipient alone, or an empty list when the first `X-Original-To` gives no address; `To`
and `Cc` are read for routing only when there is no `X-Original-To` header at all, and the answer
is then `recipients(e)`. Routing is `is_for(routing_recipients(e), pattern)`.

Every header named here can be written by the sender unless the relay sets `X-Original-To`
itself, before every other header, and removes any that arrived. An address is a name, never a
credential. `sender` is forgeable.

`subject` is the first `Subject` header with encoded words decoded, or `""`. `text_body` is the
first `text/plain` part that is not sent as `Content-Disposition: attachment` (an entity with no
`Content-Type` is `text/plain`), read as UTF-8, or as ISO-8859-1 when the part says so, a byte
that is not UTF-8 becoming U+FFFD; it looks at most 100 multiparts deep; `.None` for an
HTML-only message. An app that needs another header walks `entity.headers`.

**Routing (W4-14).** `is_for(recipients, pattern)`: a pattern is `local@domain`, compared without
regard to ASCII case; `*` matches any run of characters (none included) within its side of the
`@`. A pattern with more than two `*`, longer than 320 bytes or without exactly one `@` matches
nothing. An address longer than 320 bytes, without exactly one `@`, or with an empty side is
matched by nothing. No regular expressions; the match is linear in the lengths of the pattern and
the addresses (a test holds the count of bytes looked at). The app's routing is generated source
(W4-17), a compile-time table, and asks `is_for(vein.mailbox.routing_recipients(entity), …)`.

**Settling and sweeping (W4-15, L-settle-bool, L-sweep-shared).** `settle(id, state)` records the
state and `settled_at` in one statement and answers whether the row was written: `true` when it
now holds `state` and this call's time, `false` when the message was already `delivered`, which
stays so with its time (a retried job does nothing, and can tell). `NotFound` when there is no
such message. `settle(id, .Pending)` puts a message back to `pending` with no settling time.

`sweep(config)` deletes every settled message (`delivered`, `unrouted`, `failed`) older than
`config.retention`, at most 500 a call, oldest first, and answers the count; a `pending` message
is never swept, however old; a retention below one day (negative included) is read as one day
(ruling L-grace-floor, a private constant `MIN_RETENTION_NS`: a shorter one would let a nightly
job delete, or fail on, a message accepted a moment ago). For each message the row and its own
attachment are deleted in one transaction, and the blob is purged after it through
`vein.storage.purge_if_unattached`, whose delete itself checks that nothing is attached (ruling
L-sweep-shared; an attachment another record makes at any moment is never lost with it): a blob
the app attached to a record of its own stays, with that attachment and its bytes, and the message
still counts. A failure between the transaction and the purge leaves an unattached blob, with its
row and bytes (a failed byte removal rolls the blob's rows back), for
`vein.storage.sweep_unattached` and fails the call. What a purge costs is contracts 19's: on
SQLite the write lock is held while the bytes are removed (up to 90 s with a failing remote
store), on PostgreSQL a blob whose row another transaction holds more than 5 s fails the call, and
a job calling it must not retry at once. Never call `sweep` inside a transaction: it removes bytes
before the caller's commit, and a rollback would bring rows back without their bytes.

`expire_pending(config)` settles as `failed` every `pending` message received more than
`config.retention` ago (below one day read as one day), with its settling time set to now, at
most 500 a call, oldest first. It does so in one statement (`UPDATE … WHERE state = 'pending' AND
id IN (SELECT id … WHERE state = 'pending' AND received_at < ? ORDER BY received_at, id LIMIT
500)`) and answers the count. A message a job settles while the update waits for its row keeps
the job's state, because the outer condition is read again; held on PostgreSQL 15 and 19 by
`vein-pg mailbox.expire_pending`. `sweep` removes such a message a retention period later, so a
message nobody processed is kept at most twice the retention period (60 days by default). A job
that finally settles it overwrites `failed` (`delivered` stays). Neither `settle`, `sweep` nor
`expire_pending` writes a log record (no `std.Log` in their seams).

**Limits.** Every parser of what a message carries (the header block, address headers, encoded
words, recipient patterns, the `Authorization` header) has the limits above, a `fuzz:` test and
one large-input test, and builds linearly. No trap is reachable from a received message.

**Log (W4-16, L-count).** Target `vein.mailbox` (section 24): fields `op`, `id` (the row's id),
`state`, `bytes`; nothing from the message. `op` values: `accept` (Info; `id`, `state`, `bytes`),
`known` (Info; `id`, `state`, `bytes`), `too_large` and `malformed` (Info; `bytes`), `undone`
(Warn; `bytes`), `unknown` (Warn; `bytes`), `purge` (Warn; `id` when a row exists), `refused`
(Warn; no other field). `count` is not written by the package: `sweep` answers its count to the
caller, and the generated sweep job logs it.

**Personal data (design 10.3).** A stored message is personal data: its bytes are a blob, its row
names the blob. Retention is `Config.retention` (30 days) after settling, by `sweep`; generated
apps run it nightly and read `mailbox.retention_days` (W4-17). A message never processed is
settled `failed` by `expire_pending` after the retention and swept a retention later (the nightly
job runs both, WP-43a-wire, Task 7b). A blob left unattached by a failure is removed by
`vein.storage.sweep_unattached`.

**In an app (W4-17 as ruled: L-relay-root, L-route-mail, L-worker-store; built by Task 5,
`vein generate mailbox <Name> <pattern>`; contracts 22 and 23).** Not added by `vein new`. The
relay is a process root of its own, `MailRelay(config: vein.web.Config): http.Exchange` in
`app/mailboxes.blood`, provided after `Site.Root` at `main.blood`'s `// vein:roots`; it answers
`POST RELAY_PATH` and hands everything else to `Site.Root` unchanged. The route's own body cap is
100 MiB (`MOST_MAIL_BYTES`, what `vein.storage.store` takes), which the server enforces before
`check_head` (L-relay-cap: a public number and a second line). Its `check_head` judges, in order
and before the body is read: the host guard (403, never a redirect), the password (`authorized`,
one `Authorization` header only; 401 with `note_refused()`), a `Content-Length` (411 without one
or chunked) of at most `mailbox.max_bytes` (413), the type (415), and two bodies at once per
process (503, `Retry-After: 1`); the configured limit is judged only after the password, so it
never reaches a caller without it. The app cannot see a request's peer (L-relay-http): with
`web.force_tls` on, a relay request that did not arrive as HTTPS is refused 403, also from the
same machine; with it off, plain HTTP is taken in, so a relay posts to an `https://` address, and
uses plain HTTP only on the same host; only the relay should reach the path, and every refused
request writes one `Warn` line. From wave 4's WP-43a every relay answer (its refusals and its 204,
422 and 500 replies) is finished by `vein.web.finish_early` and writes one `vein.web.request`
record holding the query string, filtered, and no header (never the `Authorization`); for it
`MailRelay` needs `std.sys.Random` (the request id). A `mailbox.max_bytes` or `mailbox.retention_days` that is set and
no whole number is read as its default with one `Warn` record naming the key, when the relay and
when the worker start (L-setting-typo). Its slots are given back in `handle`, `on_send` and
`on_close`, and taken back after `relay_slot_ns()`, twice the server's idle time (two minutes; wave
4, WP-43c-2, as the upload slot). It takes a message in with `accept_then(raw, config)
{ tx, inbound => enqueue_inbound(tx, inbound.id)? }`, the enqueue inside `provide {
sql.InTx(tx), vein.job.Queue.Db }`; 204 for `New` and `Known`. The job (`Jobs.Inbound { id }` →
`Mailboxes.deliver`) loads the row (gone: nothing), leaves a `delivered` one, parses the entity
(`Malformed` → `failed`), routes with `route_mail(inbound, entity)` on `routing_recipients`
(`Unrouted` → `unrouted`) and settles `delivered` after `receive`; a mailbox must be idempotent.
The worker's `Mailboxes.Live(database)` opens the app's database itself and provides
`vein.storage.Blobs.Disk("storage")`, with a comment for apps on another store (L-worker-store).
`Jobs.MailboxSweep` (nightly at 03:30 UTC) runs `expire_pending` then `sweep` outside a
transaction (each message's row goes in its own, before its bytes, so a sweep that fails part way
keeps what it deleted), each caught and logged (`expired` with its count; `swept` with `count` and
the messages `pending` for more than an hour, ruling L-count; a failure at `Warn` with a fixed
kind); the job never fails, the next night is the retry (WP-43a-wire, 43aw-never-fails). On
PostgreSQL `Mailboxes.Live` takes no URL and reads it through `vein.Secrets` (L-db-url). The password is 32
random bytes the `vein` tool seals into the credentials; the tool wipes the bytes, their hex text
and both credentials texts it holds. Messages whose job has died stay `pending` until
`expire_pending` settles them (L-pending-age; built by Task 8, wired into the nightly job by Task
7b).

## 29. `vein.richtext`

Rich text (design 9.14; wave 4, rulings W4-18 to W4-25, amended by the lead's rulings
L-to-text, L-embed-cap, L-embed-owner and L-ref-attr; closes open item P35). Opened by wave 4's
first task and built by WP-41 (Task 3); every signature below is declared in
`pkg/vein/richtext/` as written. The package gives functions and one table: sanitised markup keyed by record and name, with stored
files embedded by a signed reference that never expires, rendered through the `vein.html` gate.
Until wave 5 there was no editor: markup arrives from a form field or an API. From wave 5 (owner
decisions E1 to E10, design 14's O4 closed; rulings W5-6, W5-7, W5-11, W5-12 and W5-15) a
generated full app edits a `rich_text` field in Lexxy, vendored, and this package translates
between Lexxy's `<action-text-attachment>` and the stored `<vein-embed ref>` both ways (WP-51;
the editor's four items, `from_editor`, `to_editor`, `embed_answer` and `EMBEDS_PATH`, are built
in `editor.blood`, none pending).

```blood
namespace vein.richtext

// `errors.blood` (W4-18)
pub enum Error { Markup(vein.dom.Error), Storage(vein.storage.Error), Database(sql.Error), NotFound }

// `config.blood` (W4-18)
@derive(Copy)
pub struct Config {
    pub limits: vein.dom.Limits = vein.dom.Limits {}                  // may only tighten (below)
    pub embed_ttl: std.time.Duration = std.time.seconds(3_600)        // 1 hour
}

// `schema.blood` (W4-19)
pub fn schema_sql(dialect: sql.Dialect) -> str

// `embeds.blood` (W4-20, W4-21)
pub fn policy() -> vein.dom.Policy
pub fn embed_ref(blob: vein.storage.Blob) -> str needs { vein.crypto.Keys }
pub fn embed_tag(blob: vein.storage.Blob) -> str needs { vein.crypto.Keys }

// `content.blood` (W4-22)
pub struct Content { pub id: i64, pub body: str, pub updated_at: i64 }   // updated_at: ns since the epoch
pub fn write(record: str, record_id: i64, name: str, markup: str, config: Config = Config {}) -> Content
    needs { vein.storage.Blobs, sql.Db, std.sys.Clock, vein.crypto.Keys } fails { Error }
pub fn write_with(record: str, record_id: i64, name: str, markup: str, policy: vein.dom.Policy, config: Config = Config {}) -> Content
    needs { vein.storage.Blobs, sql.Db, std.sys.Clock, vein.crypto.Keys } fails { Error }
pub fn read(record: str, record_id: i64, name: str) -> Option<Content> needs { sql.Db } fails { Error }
pub fn remove(record: str, record_id: i64, name: str) needs { sql.Db } fails { Error }

// `render.blood` (W4-23)
pub fn render(content: Content, config: Config = Config {}) -> html.Html needs { sql.Db, std.sys.Clock, vein.crypto.Keys }
pub fn to_text(content: Content) -> str needs { sql.Db, std.sys.Clock, vein.crypto.Keys }

// `editor.blood` (wave 5, W5-6; WP-51)
pub const EMBEDS_PATH: str = "/vein/richtext/embeds"
pub fn from_editor(markup: str) -> str fails { Error }
pub fn to_editor(content: Content, config: Config = Config {}) -> str needs { sql.Db, std.sys.Clock, vein.crypto.Keys }
pub fn embed_answer(signed_id: str, config: Config = Config {}) -> str needs { sql.Db, std.sys.Clock, vein.crypto.Keys } fails { Error }
```

Spellings Blood asked for, and what the rulings left unsaid (opening task's rulings T1-needs,
T1-duration and T1-to-text, in the ledger): `1 hour` is `std.time.seconds(3_600)`; `read` and
`remove` read and write the row, so they carry `needs { sql.Db } fails { Error }`; `to_text`
writes an embedded file's name, which is in the blob's row and behind a signed reference, so it
needs what `render` needs (the plan wrote it with no effects). `Error` has no `http.Status` impl:
the package has no `http` dependency (section 1).

**Limits (W4-18).** `Config.limits` may only tighten: a value above `vein.dom`'s default (4 MiB,
256 levels) is clamped to it, because `vein.dom.sanitize` parses at the default limits and cannot
be given others. Content over the limits is refused (`Markup(.TooLarge)`, `Markup(.TooDeep)`).

**The table (W4-19).** `schema_sql(dialect)` creates:

```text
vein_rich_texts (
  id         <key>,
  record     TEXT NOT NULL,
  record_id  BIGINT NOT NULL,
  name       TEXT NOT NULL,
  body       TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  UNIQUE (record, record_id, name)
)
```

The shape of `vein_attachments`: `record` is the model's table name, `name` the field. Times are
nanoseconds since the epoch. Every statement is pinned for both dialects under `sql.Recorder`,
and run on PostgreSQL 19 and 15 by `tools/vein-pg` (WP-3A-a).

**The policy (W4-20).** `policy()` is `vein.dom.Policy.basic()` plus the tags `figure`,
`figcaption` and `vein-embed` and the attribute `ref`. `class` and `id` stay out (W1-16); an app
that wants `class` passes its own policy to `write_with`. From wave 5 (owner decision E4, ruling
W5-7; WP-51) it also keeps tables and code blocks: the tags `table`, `caption`, `colgroup`, `col`,
`thead`, `tbody`, `tfoot`, `tr`, `th` and `td`, and the attributes `colspan`, `rowspan`, `scope` and
`data-language`. `vein.dom.Policy` has one flat attribute list, so those four are allowed on every
element (none can carry script or a URL). Lexxy's table classes and `data-highlight-language` are
dropped on save, so a stored code block keeps its language name, not its colours. Bodies stored
before are unaffected; `render` sanitises under the same policy, so the rendered page shows
tables and plain code blocks.

**Embeds (W4-21).** An embed in stored markup is `<vein-embed ref="R"></vein-embed>`. `R` is
`vein.crypto.sign("vein.richtext.embed", <the blob's id as decimal text>)` with no expiry:
`embed_ref(blob)` answers `R` and `embed_tag(blob)` the whole element, which survives
`vein.dom.sanitize` under `policy()`. A reference signed for another purpose (for example
`vein.storage.direct`) does not verify. A reference is a bearer token and never expires
(ruling L-embed-owner). It lets its holder embed the file into one content while the file is
attached to nothing, and re-embed it into the content it already belongs to; it gives no access
through any other content. Limits: a content rewritten without an embed, or removed, leaves that
file attached to nothing, and until `vein.storage.sweep_unattached` removes it (once the file is
older than the grace period counted from its upload: 24 hours in generated apps; a write attaching
the file at that moment is either seen by the sweep's delete or fails cleanly, contracts 19) the
reference can be used once more; not promised: that an image uploaded into an editor survives if
the text is saved more than a day later (it is then dropped from the saved text without an
error); and two writers who both hold the reference of a new file and write at the
same moment may both attach it (the check reads committed rows and takes no lock). `render` and
`to_text` do not ask whose a blob is: the rule is kept by `write`.

**Writing (W4-22, L-embed-owner, L-embed-cap; W5-6).** `write(record, record_id, name, markup,
config)`, in order: from wave 5 (WP-51), `from_editor(markup)` first, before everything else, so
an editor's `<action-text-attachment sgid>` arrives as a `<vein-embed ref>` and is judged as one
(`write_with` the same; a `from_editor` failure fails `Markup` and stores nothing); markup over the
limits fails `Markup` and stores nothing; it is sanitised
under `policy()` (`write_with`: under the policy given); an embed whose `ref` does not verify,
whose blob does not exist, or whose blob is another's is dropped, and at most 64 files are kept;
a body in which more than 256 embed elements still stand fails `Markup(.TooLarge)` and stores
nothing; the row is inserted or replaced (`updated_at` moves, `created_at` does not); the blobs
attached as `("vein.richtext", <content id>, "embeds")` are made exactly the embeds kept. Writing
a stored body again stores the same body. It runs in the caller's transaction when one is
provided; rolled back, nothing is stored.

An embed is kept only when its reference verifies, its blob has a row, and the blob has no
attachment at all or is attached only as `("vein.richtext", <this content's id>, "embeds")`. A
blob attached to anything else (another content, another name of the same record, a record's
attachment, a mailbox message) is not embeddable, and its embed is dropped. Two caps. Files: the
same reference written twice is one file, attached once; the first 64 different references that
verify are looked up, counted before the lookup, so one whose blob is gone or is another's is
dropped and still uses up its place; the 65th and later are dropped. Elements: at most 256 embed
elements may stand in the stored body; a body with more fails `Markup(.TooLarge)` and stores
nothing. Dropped elements do not count. Only the first 1,024 different references of a body are
checked, and none over 512 bytes; a reference's payload must be the one decimal spelling of a
positive id. The limits bind the stored body as well as the markup given. A kept embed is stored
as `embed_tag` writes it, and a `ref` attribute on any other element is not stored. One
transaction (a savepoint of the caller's) reads the content's id, each blob's row and the count of
its attachments, and writes the row and the attachments. Blobs are read through
`vein.storage.find(id)` (WP-43b); rich text keeps no copy of `vein.storage`'s columns. Its
recorded statements are unchanged (the text is `find`'s). A blob purged after its row was read
fails the attach (`Storage`) on PostgreSQL, with nothing half-written; on SQLite the write lock
keeps a purge out. A database failure while a blob is looked up or counted fails `Database`.
`read` answers the stored content or `.None`. `remove` deletes the row and detaches its blobs;
removing what is not there succeeds. Embeds a rewrite drops become unattached blobs, removed by
`vein.storage.sweep_unattached` after its grace period; attached ones are kept by it.

**Rendering (W4-23).** `render(content, config)`: the body is sanitised again under `policy()`
(a body edited by hand in the table to hold `<script>` emits none), and each embed becomes markup
Vein writes through `vein.html"..."`, by `vein.dom.sanitize_embeds` (section 7):

| The blob's stored type | Markup |
|---|---|
| `image/png`, `image/jpeg`, `image/gif`, `image/webp` | `<figure class="embed"><img src="P" alt="F"></figure>` |
| any other | `<figure class="embed"><a href="P">F</a></figure>` |

`P` is `vein.storage.signed_path(blob, config.embed_ttl)`, written through a URL hole (W2D-3,
W3-32), and `F` the blob's file name, escaped. An embed whose reference does not verify or whose
blob is gone renders nothing, and nothing fails: no `Storage` failure reaches a page for a
missing blob. No variant is made at render; `render` writes nothing. Guarantee: every element of
the output is in `policy()` or is one of the two figures above. A page holding the result must
not be cached for longer than `config.embed_ttl`.

No element `render` writes carries a reference (ruling L-ref-attr): a `vein-embed` is never
written and a `ref` attribute is written on no element. `render` and `to_text` read at most 64
blob rows and never a blob's bytes, and write at most 256 figures or names (ruling L-embed-cap): a
figure is under 3 KiB, so `render` adds at most 768 KiB to a body. A body holding more than 256
embed elements, which `write` never stores, is shown without any of its embeds. When the database
fails while they read, the body is shown without its embeds. `to_text(content)` is the text of the
body with one line break between block elements (`vein.dom.plain_text`) and `[F]` for an embed,
`F` being the file's name with every C0 control byte and DEL written as one space. It is never
`""` for a stored body that holds text or an embed; it is `""` for a body `vein.dom` refuses.

**The editor (wave 5; owner decisions E5, E10; rulings W5-6, W5-12, W5-15; built by WP-51,
security-reviewed).** Three functions and a constant translate between Lexxy and the stored form
and answer the embed route an app mounts (contracts 22, "The editor in an app"):

- `from_editor(markup)` is `vein.dom.retag(markup, vein.dom.Retag { from_tag:
  "action-text-attachment", from_attr: "sgid", to_tag: "vein-embed", to_attr: "ref" })`
  (section 7; ruling L5-lint): an attachment with an `sgid` becomes `<vein-embed ref="sgid"></vein-embed>`
  and every other attribute of it (`url`, `alt`, `caption`, `content-type`, `filename`,
  `filesize`, `presentation`) is dropped, because the blob's row is the truth; an attachment with
  no `sgid` (none arrives under the editor's configuration; a hand-made post can send one) is
  removed with what it holds, not left for the sanitiser to unwrap. It does not sanitise: `write`
  does, after. A reference is then judged by `write` exactly as before (verifies, the blob exists,
  not another's; the 64-file and 256-element caps hold). Fails `Markup` when `vein.dom` refuses
  the markup.
- `to_editor(content, config)` is the stored body in the form the editor opens: the body under
  `policy()`, and each `<vein-embed ref="R">` whose reference verifies and whose blob exists
  written, through `vein.dom.sanitize_embeds`, as `<action-text-attachment sgid="R" url="P"
  content-type="T" filename="F" filesize="N"></action-text-attachment>`, with `P` =
  `vein.storage.signed_path(blob, config.embed_ttl)` and `T`, `F` and `N` (decimal bytes) from the
  blob's row, each escaped. Exactly those five attributes: the spike found each needed and none
  more (`plans/wp/WP-5-spike.md`, finding e). An embed whose blob is gone is left out, as `render`
  leaves it; nothing fails. The result is text for the editor's `value` attribute, which the
  caller writes escaped (`vein.view.rich_text_editor`). It writes nothing. It reads what `render`
  reads and is bound by the same caps.
- `embed_answer(signed_id, config)` answers the JSON `{"ref":"R","url":"P"}` (keys in that order),
  `R` = `embed_ref(blob)` and `P` = `vein.storage.signed_path(blob, config.embed_ttl)`, for a
  `signed_id` that `vein.storage.blob_from_signed` accepts (purpose `vein.storage.direct`, one
  hour); `NotFound` for any other: forged, expired, signed for another purpose (a
  `vein.richtext.embed` reference included) or naming a blob that is gone; `Database` when the
  database fails while the blob's row is read (the generated route answers 500), so an upload is
  not judged bad because the database stumbled. It writes nothing and attaches nothing (the blob
  stays unattached until a `write` keeps its embed). So the reference it hands out outlasts the
  upload id's hour: it embeds the file until the storage sweep removes the unattached blob (24
  hours after its upload in generated apps), still bound by L-embed-owner (one content only). The
  `signed_id` never appears in an error value, a log field or a message (contracts 24). The route
  that calls it (contracts 22, the generated `app/editor.blood`) counts 60 requests an hour per
  signed-in user, else per client, before anything else (429 with `Retry-After: 3600` past it).
- `EMBEDS_PATH` is `"/vein/richtext/embeds"`, the route's path; the editor's upload script posts
  there (`tools/vein-check` holds the script's path equal to it).

The round trip: `to_editor`, then the editor, then `from_editor` and `write` of an unchanged body
stores the same body; a blob purged between opening the editor and saving drops its embed and
nothing else. Captions are not kept in this wave (ruling W5-12): a caption typed on an embedded
file is in the attachment's `caption` attribute, which `from_editor` drops, because a caption
belongs to an embed occurrence, not a blob, and keeping it needs a stored form of its own (a known
limit, on the rich-text page and in the release notes). Not promised, as before: that a file
uploaded into an editor survives if the text is saved more than a day later.

**Personal data (design 10.3).** A body is what a user wrote. It lives as long as its record:
the generated `destroy` calls `remove` (W4-25). There is no separate retention setting.

**In an app (W4-25, L-first-only, L-richtext-api; built by Task 5).** A field kind `rich_text`
for `vein generate model`, `scaffold` and `resource`. It makes no column; it adds the package
and its migration once (`vein_rich_texts`; an `--api` app's first also creates the stored files'
tables), a one-line accessor `<Model>.<field>(row) -> Option<vein.richtext.Content>`, and
`<Model>.create_with`, `<Model>.patch_with` and a `destroy` that write or remove the rich text
in the row's transaction, which `create`, `update` and `destroy` call; a `<textarea>` in the
form (wave 4; from wave 5 the editor, below) and `<%= vein.richtext.render(...) %>` in `show`. API apps accept the markup as a string
field and answer it as stored and rendered (`<field>_html`); an API app keeps no file, so its
writes get a `vein.storage.Blobs.Memory` of their own and no embed is ever kept there.

From wave 5 (E9, W5-11; built by Task 7, WP-55) a full app's form writes
`vein.view.rich_text_editor` in place of the `<textarea>` (the edit form filled from
`to_editor`), and the app's first `rich_text` field also installs the editor: Lexxy's files, the
upload script, the two import-map pins, the embed route answering with `embed_answer`, and
`web.editor_images = true` (contracts 12 and 22). `vein generate editor` installs the same into an
app made before 0.7.0. API apps are unchanged.
