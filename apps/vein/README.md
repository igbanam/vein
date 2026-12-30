# vein (the command)

## Purpose

`vein`, the command line of the framework (package `veincli`): it writes new apps and generated
code, compiles templates, checks, tests, builds and runs apps, edits their credentials, and runs
their database and route commands through the app's own binary. It applies `vein.gen`'s plans to
the folder and does the file I/O `vein.gen` does not. The contract is section 22 of
`docs/design/2026-12-24-vein-contracts.md` ("`veincli`"); design 9.16.

## Seams

```text
vein new NAME [--database sqlite|postgresql] [--api] [--vein-tag TAG | --vein-rev SHA | --vein-path DIR] [--force] [--offline]
vein generate KIND [NAME] [WORDS...] [--force]
    KIND: model, controller, resource, scaffold, migration, job, mailer, channel, mailbox, authentication, editor
vein views build
vein check
vein test [WORDS...]
vein build [--embed]
vein dev [--port N]
vein ci
vein assets build | clean [--keep N]
vein credentials show | edit
vein db create | migrate | rollback | seed | reset | check | console
vein routes [--openapi]
vein about
```

- `veincli.run(args) -> u8` and `veincli.run_stamped(args, stamp: BuildStamp)`; `BuildStamp {
  commit, target }`. Exit codes: 0 success, 1 a failure, 2 a usage error.

## Guarantees

- `vein generate` never overwrites a file that differs from what the generator writes unless
  `--force`; an optional edit whose anchor is missing is a `skip` line naming the line to add.
  `vein new --force` never replaces the master key or the credentials.
- `vein check` regenerates views, then runs `blood check`, `blood lint`, the view audit (markup
  minted outside the gate), the schema and anchor checks and the code rules: `sql.unsafe_raw`;
  `sql.frag`, `sql.exec`, `sql.exec_script`, `sql.query_as`, `sql.query_one`, `sql.query_opt`,
  `sql.Db.exec_script`, `sql.Db.exec`, `sql.Db.run`'s text, a `sql.BatchOp { sql: … }` or a
  builder's `.lit(` given anything but one plain string literal; `vein.crypto.Keys.Fixed` outside
  `*_tests.blood` and the app root's `bench.blood`; a `vein.mail.Message`'s `html` set by hand.
  `// vein:trusted <reason>` at the end of the physical line lets that line through (not for
  `Keys.Fixed`) and is listed as `code rules: trusted at …`. Test files are not read by the code
  rules. Code is read without trailing comments, with spacing round `.`, `(` and `:` dropped and
  split paths joined. A character literal (`'x'`, `'\x'`, longer escapes up to their closing
  quote, at most 12 bytes) is one token in the scans: its quote opens no string, so a `'"'` before
  a trailing comment does not hide a sink after it.
- **Child processes** (`blood`, `git`, the editor, each `vein ci` step) get an argument array and
  no `*_MASTER_KEY`; the app binary gets `VEIN_MASTER_KEY` only when `config/master.key` is absent.
- **`vein credentials edit`** writes the plain text under `$XDG_RUNTIME_DIR/vein-credentials/` when
  `$XDG_RUNTIME_DIR` is set and is a private folder (a folder, not a link, its mode giving a group
  and others nothing), else under `$HOME/.cache/vein-credentials/`; the `vein-credentials` folder
  is made 0700 and the file 0600, never in a shared temporary folder. `$HOME/.cache` is made, mode
  0700, when it is missing; `$HOME` itself is never made. It refuses, writing nothing and saying
  what to set: a `$HOME` that does not exist; a `$HOME/.cache` that is a link, is not a folder, or
  that a group or others can write; and neither variable set. The text is checked with
  `vein.key_ring` before it is saved; the plain file is zeroed and its folder removed on every
  exit. The master key's hex text and the credentials texts the tool holds are wiped once read.
- `vein generate mailbox` seals 32 random bytes as `mailbox.ingress_password` into the credentials
  when absent, and wipes the bytes and their hex text; it is refused in an `--api` app (exit 1).
- `vein about` prints the Vein version, the Blood toolchain and where the app finds Vein; a
  released binary prints a fourth line, `build <commit, 12 characters> <target>`.
- `vein ci` reads `config/ci.toml` (at most 16 KiB and 50 steps), runs each step in the app with no
  master key and a 60-minute budget, and stops at the first failure.

## Limits

- `vein dev`: a second `vein dev` in one app is not locked; a `SIGKILL`ed `vein dev` orphans its
  server; Ctrl-C does not wait for the server to stop (Blood 0.0.25 cannot wait on a detached
  process).
- `db console` is not available: use the database's own client.
- Editor swap and backup files are removed but not zeroed: use `EDITOR="vim -n"`.
- `vein credentials edit` checks a folder's mode, not its owner (Blood 0.0.25's `std.sys.Stat` has
  no owner field): run as root with another user's `XDG_RUNTIME_DIR` in the environment
  (`sudo -E`), that folder passes as private and its owner can read the plain text. Run it as
  yourself, never with `sudo -E`. Only a host file system's modes count: under an `std.sys.Fs`
  layer that tracks no mode (`std.sys.MemFs`, in tests) every folder reads as private.
- An app made before 0.6.0 is upgraded by hand; generators print `skip` lines where an anchor is
  missing.
