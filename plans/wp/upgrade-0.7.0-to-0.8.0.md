# Upgrading an app made by Vein 0.7.0 to 0.8.0 (the steps as run)

The port to Blood 0.0.30, Task 9, 2027-01-01. This is the upgrade section of
`plans/wp/release-notes-0.8.0.md` and the source of the site's "From v0.7.0 to v0.8.0". Every step
below was run, in this order, on the apps named below. A step that was not run is not written
here, and "What was run, and what was not" at the end lists what was left out.

## The apps

Made by `vein` 0.7.0, built from tag `v0.7.0` of this repository on Blood 0.0.25 (`blood build
--release apps/vein` in a scratch worktree of the tag; `vein about`: `vein 0.7.0`, `blood
toolchain 0.0.25`). Each app was made in a scratch folder with its own `BLOOD_DB`, fetching Vein
from GitHub at `tag: "v0.7.0"` (the released tag):

| App | Made with | Before, on 0.0.25 |
|---|---|---|
| `oldapp` (SQLite) | `vein new oldapp`, `generate scaffold Post title:str body:str`, `generate job Cleanup`, `generate mailer Notifications welcome`, `generate authentication` | `vein ci`: 168 of 168, `ci: ok (2 steps)` |
| `pgapp` (PostgreSQL) | `vein new pgapp --database postgresql`, the same scaffold, mailer and authentication | `vein ci`: 166 of 166 |
| `pgmail` | `pgapp` plus `vein generate mailbox Support "support@*"` | `vein ci`: 230 of 230 |
| `plain` (SQLite) | `vein new plain`, the scaffold only (no mailer) | not run before; after the upgrade below |

The upgrade used `vein` 0.8.0 built from this branch (`blood build --release apps/vein` on
0.0.30; `vein about`: `vein 0.8.0`, `blood toolchain 0.0.30`). The tag `v0.8.0` does not exist
yet, so every `tag: "v0.8.0"` below was run as `url: "file:///<this worktree>", rev: "19e26ba…"`
(with `BLOOD_PKG_ALLOW_LOCAL=1`), as the 0.7.0 and 0.5.0 upgrades did before their tags. A grant
that ends at a Vein package names the same URL without a revision. The release closes that
difference.

To know what 0.8.0 writes, the same apps were also made by `vein` 0.8.0 and compared file by
file with the old ones (below, "What 0.8.0 writes differently").

## Before the upgrade, with Blood 0.0.30 as the default

Blood 0.0.30 refuses any folder pinned below 0.0.30. In `oldapp`, unchanged:

```
$ blood check
blood: ./package.blood pins Blood 0.0.25, which is older than the minimum allowed checkout pin 0.0.30; raise the pin, or set BLOOD_TOOLCHAIN=0.0.25 (or BLOOD_TOOLCHAIN=local) if you trust this checkout; to upgrade, run `BLOOD_TOOLCHAIN=local blood rewrite --to 0.0.30 --from 0.0.25` (see `BLOOD_TOOLCHAIN=local blood guide upgrading`)
```

(exit 2), and 0.7.0's `vein check` prints the same sentence and `vein: check failed: blood
check, blood lint`.

### Keeping a 0.7.0 app as it is, for now

With `BLOOD_TOOLCHAIN=0.0.25` set, in a copy of `oldapp`, with the 0.7.0 `vein` first on `PATH`:
`blood --version` prints `blood 0.0.25 (store vintage #e480e909)`, and `vein ci` passes 168 of
168 (`ci: ok (2 steps)`). The toolchain must be installed (`blood toolchain install 0.0.25`; a
version that is not installed is refused: "toolchain 0.0.29 is not installed; run `blood
toolchain install 0.0.29`", measured with 0.0.29).

Keep the variable to that app's commands. **Do not export it in the shell where you build
`vein` 0.8.0 or work on an upgraded app.** Blood 0.0.25 cannot read 0.8.0's manifests:

- the 0.8.0 install recipe (below) with `BLOOD_TOOLCHAIN=0.0.25` set: `blood pkg lock` answers
  `pkg: ./package.blood: 11:61: Grant has no field 'source'`;
- an upgraded app with it set: `blood check` answers `error: …/package.blood: 40:52: Grant has
  no field 'source'`, and `vein check` ends `vein: check failed: blood check, blood lint`.

## The steps

### 1. Unset the variable, check your Blood

```sh
unset BLOOD_TOOLCHAIN
blood --version
```

`blood 0.0.30 (#76630ce8, store vintage #0a10e4f8)`. Remove the variable from your shell's
start-up file and your CI too, if you set it there.

### 2. Rebuild `vein`

From the README recipe: `toolchain: "0.0.30"`, `tag: "v0.8.0"`, and each of its four grants
naming its source. Built in a scratch folder (with `rev:` on `file://` for the tag, as above):
`blood pkg lock` → `pkg: 11 verified dependencies`; `blood build veinhost.main -o vein` →
`ok: built veinhost.main -> vein`; `vein about` → `vein 0.8.0`, `blood toolchain 0.0.30`.

### 3. `package.blood`

1. `toolchain: "0.0.25"` → `toolchain: "0.0.30"`.
2. `tag: "v0.7.0"` → `tag: "v0.8.0"` on every `vein*` dependency, `vein.testing` under
   `test_deps` included (19 lines in `oldapp`).
3. Every `Grant` names its source (Blood 0.0.27). A grant whose `via` ends at one of Blood's
   packages gets `source: .Blood`:

   ```
   Grant { via: ["http", "schedule"], source: .Blood, caps: [.Clock] }
   ```

   A grant that ends at a Vein package gets Vein's Git URL and that package's folder, with no
   tag. `vein new` writes one in an app without a mailer:

   ```
   Grant { via: ["vein.testing", "vein.mail"], source: .Git { url: "https://github.com/igbanam/vein.git", path: "pkg/vein/mail" }, caps: [.Clock, .Fs, .Random] }
   ```

   Written as `.Blood` by mistake, `blood pkg update` refuses it and prints the right line
   ("transitive dependency 'vein.mail' [test] (source changed: .Blood -> .Git { url: …, path:
   "pkg/vein/mail" }) … grants: Grant { … }").
4. `sql.sqlite` asks for `.Random` (0.0.27): add it to the `sql.sqlite` dependency and to the
   grant that ends at `bsqlite`:

   ```
   Dep { name: "sql.sqlite", source: .Blood, caps: [.Clock, .Fs, .Random, .Stdio] }
   Grant { via: ["sql.sqlite", "bsqlite"], source: .Blood, caps: [.Clock, .Fs, .Random, .Stdio] }
   ```

   (In a PostgreSQL app `sql.sqlite` is a test dependency and the grant is
   `["vein.testing", "sql.sqlite", "bsqlite"]`: the same edit.)
5. **An app with a mailer** (`generate mailer` or `generate authentication`): add Blood's `tls`
   before `// vein:deps`, and remove the grant that ends at `tls` (Blood 0.0.30 refuses a grant
   to a direct dependency):

   ```
   Dep { name: "tls", source: .Blood, caps: [.Fs] }
   ```

   Left in, `blood pkg update` answers: "`tls` exceeds its package.blood edge: a direct
   dependency's authority stays on its Dep edge, not a grant; remove Grant { via: ["http", "tls"],
   source: .Blood, caps: [.Fs] } from grants".
6. **A PostgreSQL app**: add `pg`, `tls` and `crypto` (the last is new to Vein in 0.8.0, approved
   by the owner, decision O1), and remove the grants that end at `tls` and at `pg`:

   ```
   Dep { name: "pg", source: .Blood, caps: [.Clock, .Fs, .Net, .Random] }
   Dep { name: "tls", source: .Blood, caps: [.Fs] }
   Dep { name: "crypto", source: .Blood }
   ```

   (An `--api` PostgreSQL app made by 0.8.0 depends on `tls` and `crypto`, not on `pg`; no
   `--api` app was upgraded here.)

### 4. Update the lock

```sh
blood pkg update
```

It moved every `vein*` package to the new commit and Blood's packages to 0.0.30's (`~ yaml
(427981f4d5a5 -> c28f09053cb2)` among them). Run before steps 3.3 and 3.4 it stops at the first
grant: `pkg: ./package.blood: 39:9: Grant needs a field 'source'`, then at the capability:
"authority approval required … transitive dependency 'bsqlite' (via sql.sqlite -> bsqlite)
requires caps: [.Random]".

### 5. Blood's migration rules (a dry run)

```sh
blood rewrite --to 0.0.30 --from 0.0.25
```

In `oldapp`: `0 files would change, 334 notes.` The notes are eight subjects, each repeated at
every place that might be concerned. Only two need a change in generated code, and steps 6 and 7
make them: `sql.sqlite.Memory` and `sql.sqlite.Open` now need `std.sys.Random`. The others: a
query on a missing table, column or index fails `sql.Error.Usage`, not `NotFound` (Vein answers
the same 500 as before); `sql.Db` gains `begin_with_foreign_keys` (matters only to a `sql.Db`
layer of your own without `..`); `@derive(sql.Table)` and `@derive(config.Config)` refuse a
type parameter no field uses; `http.SocketTransport.write` takes a `std.os.Fd` (a guess by
method name; a generated app does not call it). `--from 0.0.25` is needed: without it, once the
pin has moved, the command answers `0 files would change.` Run before step 3.3, it stops at the
first grant (`rewrite: ./package.blood: 41:9: Grant needs a field 'source'`, in `pgapp`).

### 6. `main.blood`

1. **SQLite apps: `std.sys.Random` for the database commands** (`sql.sqlite.Open` needs it,
   0.0.27). In every `needs { … }` of `main.blood` that reads `std.sys.Fs, std.sys.Clock` without
   `std.sys.Random` after it, add it there: `std.sys.Fs, std.sys.Clock, std.sys.Random`. In
   `oldapp` that is nine lines (`prepare`, `work_jobs`, `work_beside`, `schedule_jobs`,
   `relay_jobs`, `relay_once`, `relay_batch`, `failed_jobs`, `act_on_failed`; `database` and
   `seed_database` have it already). Without it, `blood check` refuses each with a message that
   points elsewhere: "cannot provide layer `sql.sqlite.Open` in a non-entry function without
   holding its service: declare `needs { sql.sqlite.Sqlite, sql.Db }` on this function". Adding
   `std.sys.Random` is the fix; the needs the message names are not.
2. **Every app: the two anchors 0.8.0's generators use.** Replace `main`'s
   `provide { std.sys.Host } {` and `run`'s signature with:

   ```
       provide {
           std.sys.Host,
           // vein:host-layers
       } {
   ```

   ```
   priv fn run(command: vein.Command) -> u8
       needs {
           HostServices,
           // vein:run-needs
       }
   {
   ```

   Without them, a `vein generate mailer` run later writes everything else and prints
   `skip    main.blood has no line '// vein:host-layers', so this was not added; add it there by
   hand: tls.Unaudited,` and the same for `// vein:run-needs` and `tls.Tls,`. With them (run on
   `plain`) it adds both lines itself, and `vein ci` passes 126 of 126.
3. **An app with a mailer**: `tls.Unaudited,` above `// vein:host-layers` and `tls.Tls,` above
   `// vein:run-needs`. SMTP's TLS (STARTTLS, or implicit TLS on port 465) is the app's one
   `tls.Tls` layer, at the root (decision O2: Blood's pure-Blood, unaudited TLS, the same one that
   ran implicitly before Blood 0.0.27).
4. **A PostgreSQL app**: `tls.Unaudited,` and `crypto.Unaudited,` above `// vein:host-layers`
   (`sql.pg` needs `tls.Tls` and `crypto.Crypto`); `crypto.Crypto,` and `tls.Tls,` as two new
   lines at the end of `HostServices`; and `crypto.Crypto, tls.Tls, ` after every
   `std.sys.TlsRoots, ` in a `needs` (13 lines in `pgapp`). A PostgreSQL app with a mailer
   adds `tls.Tls,` above `// vein:run-needs` too; its `tls.Unaudited` line is already there.
   To find the `needs` lines still to change, run in the app's folder:

   ```
   grep -n 'std\.sys\.TlsRoots,' main.blood | grep -v 'TlsRoots, crypto\.Crypto, tls\.Tls' | grep -v 'TlsRoots, std\.sys\.Signals'
   ```

   It lists every line naming `std.sys.TlsRoots,` without `crypto.Crypto, tls.Tls` after it,
   leaving out `HostServices`' own line (`std.sys.TlsRoots, std.sys.Signals`), which does not
   change. Before the edit it lists the 13 lines; after it, nothing (checked on an app `vein new
   --database postgresql` 0.8.0 made, and on the same file with the edit undone).

### 7. An app with a mailer: `app/mailers/mail.blood`

`MailDelivery`'s `needs` gains `tls.Tls` after `std.sys.TlsRoots`:

```
pub layer MailDelivery(production: bool): vein.mail.Delivery needs { std.sys.Fs, std.sys.Net, std.sys.Dns, std.sys.Poll, std.sys.Clock, std.sys.Random, std.sys.TlsRoots, tls.Tls, std.Log, vein.Secrets } {
```

Without it: "layer `vein.mail.smtp.Delivery` needs `tls.Tls`, which nothing provides here".

### 8. Tests

1. **`std.sys.Random.Fixed` beside `sql.sqlite.Memory`.** In every test file, a one-line
   `provide { … }` that names `sql.sqlite.Memory` and no `std.sys.Random` layer gets
   `std.sys.Random.Fixed, ` just before `sql.sqlite.Memory`:

   ```
   provide { std.sys.Clock.Fixed, vein.crypto.Keys.Fixed, std.sys.Random.Fixed, sql.sqlite.Memory } {
   ```

   In `oldapp` and `pgapp`: 30 lines in four files (`app/app_tests.blood` 3,
   `app/controllers/authentication_tests.blood` 9, `app/jobs_tests.blood` 2,
   `app/storage_sweep_tests.blood` 16). Each line is then exactly what 0.8.0 writes. The
   `provide` blocks written over several lines already hold `std.sys.Random.Fixed`; leave them.
   Nothing in these scopes drew randomness before (there was no `std.sys.Random` layer in them),
   so a fixed one changes no test. Where a test of your own already provides a `std.sys.Random`
   layer, keep that one.
2. **A PostgreSQL app with a mailbox** (run on `pgmail`): in `app/mailboxes_tests.blood`, the
   test "a mailbox setting that is not a whole number is named in one warning when the worker
   starts" provides `Mailboxes.Live`, which now needs `sql.pg`'s TLS and cryptography. The test
   never connects, so give it the layers that refuse:

   ```
   provide { RelayLog, vein.Secrets.Memory([("mailbox.max_bytes", "25MB")]), tls.Disabled, crypto.Unaudited, Mailboxes.Live } {
   ```

   Never put `tls.Disabled` in `main`: it fails every TLS connection (`tls.Error.Disabled`).

### 9. The `Dockerfile`

Replace the comment line naming `vein 0.7.0` and the installer's `RUN` (five lines) with 0.8.0's:

```
# pins, run only if it is the script whose SHA-256 vein 0.8.0 holds for that tag, and asked for
# that version (with no version it installs the latest release).
RUN curl -fsSL https://raw.githubusercontent.com/anomalyco/blood/v0.0.30/tools/install/install.sh -o /tmp/install.sh \
 && (echo "aa370ee4ec5204e7c76273840e27af55ca55a72f8171f29de323aae0ad6a2a6e  /tmp/install.sh" | sha256sum -c --status - \
     || (echo "error: Blood's installer at v0.0.30 is not the script vein 0.8.0 checked; read the new one before you change the SHA-256 above" >&2; exit 1)) \
 && sh /tmp/install.sh --version 0.0.30 \
 && /root/.blood/bin/blood toolchain install 0.0.30
```

The SHA-256 is that of `tools/install/install.sh` at Blood's tag `v0.0.30`, checked again for
this record (`shasum -a 256`). The image was not built.

The comment on Clang above the first `FROM` changed too (only a comment: Debian 13 ships Clang 19,
which is new enough either way); to match a new app, make its three lines 0.8.0's:

```
# Debian 13: Blood needs Clang 18 or newer to build for arm64 and Clang 16 or newer for x86-64
# (Debian 12 ships 14, Debian 13 ships 19). Both stages use one release, so the binary finds the
# glibc it was built against.
```

### 10. Check, test, serve

```sh
vein ci
```

| App | `vein ci` after the upgrade |
|---|---|
| `oldapp` | `ok: 0 lint findings`, `check: ok`, 168 of 168, `ci: ok (2 steps)`; `blood test` 168 of 168; `blood lint` `ok: 0 lint findings` |
| `pgapp` | 166 of 166, `ci: ok (2 steps)`; `blood test` 166 of 166; `blood lint` 0 findings |
| `pgmail` | 230 of 230, `ci: ok (2 steps)` |
| `plain` | 123 of 123, `ci: ok (2 steps)` |

There is no migration in this release. `oldapp`'s development database, migrated by the 0.7.0
binary on 0.0.25 (`5 migrations applied`), was copied in: `vein db migrate` → `0 migrations
applied`, `./oldapp db check` → `the schema is up to date`, and `./oldapp serve` answered `/up`,
`/`, `/posts` and `/session/new` with 200 and stopped on `SIGTERM` (`stopped drain_ms=0`).

## What 0.8.0 writes differently

`vein new` and the same generators, run by 0.7.0 and by 0.8.0, compared file by file (the lock,
the keys, `gen/` and the migrations' timestamps aside). After the steps above, `oldapp`'s and
`plain`'s `package.blood` are byte for byte 0.8.0's (with the same source); `pgapp`'s differs only
in where the `vein.mail` and `vein.mail.smtp` lines stand among the dependencies. `main.blood` differs only in the doc comment above
`HostServices` (0.8.0's names the two anchors). The rest:

- `Dockerfile`: the installer lines (step 9) and the comment on Clang (Blood 0.0.30 needs 18 or
  newer to build for arm64, 16 or newer for x86-64); and, for an app whose Vein is a `file://` source,
  the note in place of `RUN blood pkg fetch` (not a difference for an app at a tag).
- `AGENTS.md`: the link to the Vein skill names `v0.8.0` (change it by hand if you like); and a
  note for an app whose Vein is a `file://` source.
- `app/mailers/mail.blood`: the doc comment above `MailDelivery` gains a sentence about TLS.

## When your app differs from what 0.7.0 wrote

Not run here (no such code in the apps above); what Blood and Vein changed that reaches it:

- **Your own jobs** given to `vein.job.work`, `perform_next` or `run_jobs` must be `std.Storable`
  (hold no borrow; Blood 0.0.26). Generated `Jobs` enums are.
- **Your own `provide` of `sql.sqlite.Open` or `sql.sqlite.Memory`** outside a test needs
  `std.sys.Random` on the enclosing function (as step 6.1), and inside a test a
  `std.sys.Random` layer (as step 8.1).
- **Redis or S3, or any TLS of your own** (`vein.cache.redis`, `vein.cable.redis`, an
  `http.Client`): the same `tls.Tls` at the root (`tls.Unaudited`), as the mailer.
- **A `vein.cable.Sockets` layer of your own**: the service gained two operations, `lodge` and
  `lend`; a layer without `..` must implement them.
- **A `sql.Db` layer of your own without `..`**: `begin_with_foreign_keys` (step 5).
- **Code that matches `sql.Error.NotFound` for a missing table**: it is `sql.Error.Usage` now.

## What was run, and what was not

Run: every step above, in order, on `oldapp`, `pgapp` and `pgmail`; steps 1 to 4, 6.1, 6.2 and 8
on `plain`, then `vein generate mailer` with and without the anchors; the keep-as-is run with
`BLOOD_TOOLCHAIN=0.0.25`; the refusals quoted. The same edits were then made by a script on fresh
copies of `oldapp` and `plain` (168 of 168, 123 of 123).

Not run:

- **The tag.** `rev:` on a local Git source stood for `tag: "v0.8.0"`; the owner's acceptance run
  against the published tag closes this.
- **PostgreSQL against a server.** The upgraded apps' tests need none. Gate 8 ran new 0.8.0 apps
  on PostgreSQL 19 and 15 (82 of 82 each), and an upgraded `pgapp` differs from a new one only in
  the order of two dependency lines and one doc comment.
- **A PostgreSQL URL with `sslmode=require`, Redis over `rediss://`, and SMTP.** The Redis
  adapters' and the SMTP adapter's own tests (SMTP: implicit TLS only, ruling R14) show that each
  starts a TLS handshake under `tls.Unaudited` (a ClientHello on the wire) and fails closed under
  `tls.Disabled`; PostgreSQL has no such test, but `tools/vein-pg` with `sslmode=require` against
  PostgreSQL 19 with a self-signed certificate reached the handshake (the server logged "alert
  bad certificate": the client refused the unknown certificate, as 0.0.25 does). A full pass with
  a certificate the client trusts was not run (ruling R13).
- **`blood rewrite … --apply`**: nothing to apply in generated code.
- Building the image from the edited `Dockerfile`; a deploy.
- An `--api` app, an app with a channel or stored files of its own, S3, Redis.
- An app made by 0.6.0 or earlier taken straight to 0.8.0: take it to 0.7.0 first
  (`upgrade-0.6.0-to-0.7.0.md`, under `BLOOD_TOOLCHAIN=0.0.25`), then follow these steps.
