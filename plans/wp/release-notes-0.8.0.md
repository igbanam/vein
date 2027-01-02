# Vein 0.8.0: what's new, and upgrading from 0.7.0

## What's new

Version 0.8.0 moves Vein from Blood 0.0.25 to Blood 0.0.30 (Blood 0.0.26 to 0.0.29 are skipped;
their changes are all in 0.0.30). It adds no feature. It is the same default stack as 0.7.0
(`plans/wp/release-notes-0.7.0.md`), built on the Blood you get when you install Blood today.

- **The toolchain.** Vein's packages and the `vein` command build on Blood 0.0.30, and the pin is
  exact. `vein new` writes an app pinned `toolchain: "0.0.30"` that fetches Vein at
  `tag: "v0.8.0"`; `vein about` prints `vein 0.8.0` and `blood toolchain 0.0.30`.
- **Why it matters now.** Blood 0.0.30 refuses a folder pinned below 0.0.30. Every `blood`
  command, and so every `vein` command that runs one, stops in an app made by 0.7.0 or earlier
  with

  ```
  blood: ./package.blood pins Blood 0.0.25, which is older than the minimum allowed checkout pin 0.0.30; raise the pin, or set BLOOD_TOOLCHAIN=0.0.25 (or BLOOD_TOOLCHAIN=local) if you trust this checkout; …
  ```

  So the 0.7.0 install recipe and every app made by 0.7.0 stop working for anyone whose Blood is
  0.0.30, unless `BLOOD_TOOLCHAIN=0.0.25` is set for them. The upgrade below moves an app to
  0.0.30. Until you run it, set the variable only for the old app's commands: Blood 0.0.25 cannot
  read 0.8.0's manifests, so with it exported the 0.8.0 install recipe and an upgraded app are
  refused ("Grant has no field 'source'").
- **TLS and cryptography are named at the app's root.** From Blood 0.0.27, a connection that
  speaks TLS needs a `tls.Tls` layer, and `sql.pg` also needs a `crypto.Crypto` layer; neither
  has a default. A generated app provides Blood's pure-Blood layers, `tls.Unaudited` and (for
  PostgreSQL) `crypto.Unaudited`, in `main` (owner decision O2). They are the TLS and
  cryptography that ran implicitly before 0.0.27, now named: nothing is weaker or stronger than
  in 0.7.0, and both stay unaudited (decision D2). `crypto` joins the approved dependencies
  (owner decision O1). A PostgreSQL URL with `sslmode=require`, Redis over `rediss://` and SMTP
  with STARTTLS or implicit TLS start their handshake as before. Tests in the Redis adapters and
  the SMTP adapter (implicit TLS) check it; for PostgreSQL with `sslmode=require` a recorded
  manual run of `tools/vein-pg` saw the handshake start (a full pass needs a certificate the
  machine trusts, ruling R13).
- **What a generator writes changed with Blood.** An app made by 0.8.0 differs from the same app
  made by 0.7.0 in:
  - `package.blood`: the pin and the tags; every grant names its source (`source: .Blood`, or
    Vein's Git URL and package folder), as Blood 0.0.27 requires; `sql.sqlite` asks for
    `.Random`; an app with a mailer depends on Blood's `tls`, and a PostgreSQL app on `pg`, `tls`
    and `crypto` (a grant to a package the app now depends on directly is gone);
  - `main.blood`: `main`'s `provide` and `run`'s `needs` are written over several lines, each
    ending in a new anchor (`// vein:host-layers`, `// vein:run-needs`), where the mailer and
    PostgreSQL put their TLS; a SQLite app's database commands need `std.sys.Random` (SQLite
    seeds `random()` from it, 0.0.27); a PostgreSQL app's commands need `crypto.Crypto` and
    `tls.Tls`;
  - `app/mailers/mail.blood`: `MailDelivery` needs `tls.Tls`;
  - the tests: every test scope with an in-memory SQLite database provides
    `std.sys.Random.Fixed`;
  - `Dockerfile`: Blood's installer at `v0.0.30` and its SHA-256, and the comment on which
    Clang Blood needs (18 or newer for arm64, 16 or newer for x86-64).

  That was measured by generating the same apps with both versions and comparing them
  (`plans/wp/upgrade-0.7.0-to-0.8.0.md`), and it is what the upgrade below changes.

What you may notice after the upgrade:

- **Fixed: an empty migration no longer fails every migrating test.** A migration with no operations yet (as `vein generate migration` writes it) is skipped by `db migrate` and the tests: not applied, not recorded, still pending, named in one line; filled in, it applies like any other (ruling R18). In an app made by 0.7.0, two generated tests still fail while a migration is empty: "rolling every migration back ..." compares `migrate` with `migrations().len()` (compare with what the first `migrate` returned instead), and the full app's seeds test asserts `pending(...)` is empty (assert that `migrate` has nothing left to apply instead).
- **A query on a table that does not exist** fails `sql.Error.Usage`, where it failed
  `NotFound` (SQLite's report changed in Blood 0.0.27; `NotFound` is now for missing rows only).
  `vein.record` passes it on as `Error.Database(Usage)`. The page or the JSON a user gets is the
  same 500 as before; only the logged name differs (`Database.Usage`).
- **Jobs you write must hold no borrow.** The job type given to `vein.job.work`, `perform_next`
  or `run_jobs` must be `std.Storable` (Blood 0.0.26). A generated `Jobs` enum is.
- **`vein.cable.Sockets` gained two operations**, `lodge` and `lend`, which keep each socket's
  file descriptor (Blood 0.0.29 hands a detached connection's descriptor over as a `std.os.Fd`).
  A `Sockets` layer of your own must implement them. As before, `let_go` leaves a socket's
  descriptor to the process's exit.
- **A `sql.Db` layer of your own** without `..` must implement `begin_with_foreign_keys`
  (Blood 0.0.27); generated apps have none.
- **S3 needs TLS at the root.** `vein.storage.s3.Blobs` talks to the bucket through
  `http.Client.Live`, which needs a `tls.Tls` layer since v0.8.0 (Blood 0.0.30): an app that
  uses it provides `tls.Unaudited` in `main`, as Redis and the mailer do.

What did not change, though Blood's release notes may make you ask:

- **No migration.** `vein db migrate` answers `0 migrations applied`, and the upgraded binary
  serves the database the old one made (run on a SQLite app).
- **The output `vein check` reads** (`ok: 0 lint findings`, the diagnostic lines), the flags
  `vein test` passes through, and the words a generator refuses as names are the same on 0.0.30
  (checked; `plans/wp/ledger.md`).
- **Who may write markup.** Blood 0.0.30 adds a read-only HTML parser to `html` (`html.parse`,
  `Tree`); it writes no markup, and `vein.html`'s gate and the list of what may mint markup are
  unchanged (contracts 5).

## Upgrading an app made by 0.7.0

The full record, with every command and its output, is `plans/wp/upgrade-0.7.0-to-0.8.0.md`; the
site's upgrading page is written from it. The steps were run on apps made by the released
`vein` 0.7.0 (SQLite with a scaffold, a job, a mailer and authentication, 168 tests; PostgreSQL
with the same, 166 tests, and again with a mailbox, 230; SQLite with a scaffold only, 123), and
each app's `vein ci` passed after them on Blood 0.0.30. In short:

1. `unset BLOOD_TOOLCHAIN`; `blood --version` starts `blood 0.0.30`.
2. Rebuild `vein` from the README recipe (`toolchain: "0.0.30"`, `tag: "v0.8.0"`, grants with a
   source); `vein about` prints `vein 0.8.0`.
3. `package.blood`: the pin and the tags; `source:` on every grant; `.Random` on `sql.sqlite` and
   on the `bsqlite` grant; with a mailer, the `tls` dependency (and no grant ending at `tls`);
   with PostgreSQL, `pg`, `tls` and `crypto` (and no grant ending at `tls` or `pg`).
4. `blood pkg update`.
5. `blood rewrite --to 0.0.30 --from 0.0.25` (a dry run: `0 files would change`; its notes are
   read, not obeyed).
6. `main.blood`: `std.sys.Random` in the SQLite database commands' `needs`; the two anchors; with
   a mailer `tls.Unaudited` and `tls.Tls` at them; with PostgreSQL `tls.Unaudited`,
   `crypto.Unaudited`, and `crypto.Crypto, tls.Tls` in `HostServices` and the commands' `needs`.
7. With a mailer, `tls.Tls` in `MailDelivery`'s `needs`.
8. Tests: `std.sys.Random.Fixed` before `sql.sqlite.Memory` in each one-line `provide` that has
   no `std.sys.Random` layer; a PostgreSQL app with a mailbox gives one test `tls.Disabled,
   crypto.Unaudited`.
9. `Dockerfile`: Blood's installer at `v0.0.30`, with its SHA-256 (and, to match a new app, the
   comment on Clang).
10. `vein ci`.

Without the two anchors of step 6, a `vein generate mailer` run later prints two `skip` lines
naming the lines to add by hand (`tls.Unaudited,` and `tls.Tls,`).

An app made by 0.6.0 or earlier: upgrade it to 0.7.0 first (under `BLOOD_TOOLCHAIN=0.0.25`),
then follow these steps. Going straight to 0.8.0 was not run.

## Real runs on 0.8.0

On the release candidate (branch `up30`), 2027-01-01:

- **Gate 8**: eight generated apps (SQLite and PostgreSQL, full and `--api`, with every
  generator, the editor and a mailbox among them) check, pass their tests and build with
  `--release`.
- **Acceptance** (`tools/vein-accept`) against PostgreSQL 19 and 15 in Docker: 82 of 82 steps
  each, among them the install recipe, a served SQLite app, a PostgreSQL app's live broadcast
  through `vein.cable.pg`, the mailbox relay, a reset mail sent by the worker and
  `serve --prepare`.
- **`tools/vein-pg`** against PostgreSQL 19 and 15: 50 of 50 checks each. With `sslmode=require`
  against a server with a self-signed certificate, the client ran the TLS handshake and refused
  the certificate (the server logged "alert bad certificate"), as 0.7.0 does; with
  `tls.Disabled` it sent no handshake at all. A full pass over TLS, with a certificate the
  machine trusts, was not run (ruling R13).

Not run: a browser on 0.8.0 (no code a browser runs changed: the JavaScript files and their
sums are unchanged); Linux (no archive was built for the candidate); building a generated
`Dockerfile`; `kamal`; Redis and S3 against a server.

## Known limits in 0.8.0

Every limit of 0.7.0 is kept (`release-notes-0.7.0.md`, "Known limits in 0.7.0", and the 0.6.0
list it keeps). Blood 0.0.30 lifts none of the upstream limits behind them: each was tried again
(`plans/upstream.md`, "Re-tried on Blood 0.0.30"). Among them, still: a PostgreSQL server that
hangs stalls every process that queries it (`pg` has no read deadline,
[anomalyco/blood#10933](https://github.com/anomalyco/blood/issues/10933)); `web.trusted_proxies`
is not matched against the peer; upload bodies are held in memory; a stop waits the whole drain
with a browser open; a PNG over about 16 MiB written as many chunks has no variants.

New in 0.8.0:

- **The TLS and the cryptography stay unaudited, and are now named as such**: `tls.Unaudited`
  and `crypto.Unaudited` in `main` are Blood's "not for production" layers (decision D2 already
  said Vein's cryptography is unaudited). A TLS server certificate is checked against the
  machine's trusted roots: a PostgreSQL server with a certificate from a private CA is refused
  unless the machine trusts that CA (as in 0.7.0).
- **Keeping an old app on 0.0.25 needs `BLOOD_TOOLCHAIN=0.0.25` per command**, not exported:
  exported, it breaks the 0.8.0 recipe and upgraded apps (above).
