# WP-38a: the `vein` command's dev loop, assets, credentials and CI (wave 3, Task 10)

Branch `w3/wp-38a`, cut from `wave-3` at 5f5d0ea. Brief `plans/wp/briefs/WP-38a-brief.md`; plan
text Task 10 of the wave 3 plan, with PF-0, PF-18 and PF-19.

## Read

`AGENTS.md`; `plans/wp/briefs/COMMON.md` (Wave 3 conventions); the brief; the WP-38 STATUS row;
ledger "Wave 2b (lead)", "WP-2A-cli", "WP-2A-build", H20, W2D-5, "Wave 3 (lead)" (W3-12, PF-0,
PF-18, PF-19); design 9.1, 9.16; contracts 1, 11 (W3-12); work-packages WP-38 and S9/P39.

## Scope

- `apps/vein`: new `dev_cmd.blood`, `watch.blood`, `assets_cmd.blood`, `credentials_cmd.blood`,
  `ci_cmd.blood` (tests beside each); modified `audit.blood` (the W3-12 warning),
  `blood_child.blood` (environment scrub), `new_cmd.blood` (offline lock), `check_cmd.blood`,
  `cli.blood`, `main.blood`, `db_cmd.blood`.
- Handed over (W3-2): `pkg/vein/credentials.blood` (WP-17's `.tmp` hand-off) and
  `pkg/vein/assets/build.blood` (W2-40's `.tmp` and mode doc).

## What was built

- `credentials_save` creates `config/credentials.enc.tmp` with `OpenHow.CreateNew` and mode 0600
  (a file or link already there is refused, never written through) and removes a `.tmp` it could
  not finish (WP-17 hand-off). `vein.assets.build`'s `write_bytes` removes its `.tmp` when
  `close` fails too, and its doc and `build`'s state the final mode: 0644 after the rename, a
  file already there replaced mode included (W2-40 hand-off; the old doc said "a file already
  there keeps its mode", which the rename never did).
- Child environments (PF-18): `Child.drop_master_keys: bool` became
  `Child.master_keys: MasterKeys { Withheld, VeinOnly }`. Every tool child (`blood build`,
  `check`, `lint`, `test`, `pkg lock`, `git`, `$EDITOR`, every `vein ci` step) is `Withheld`;
  `keyless_blood_child` is gone (every `blood_child` is keyless). The app binary
  (`app_child`, used by `db`, `routes`, `check`'s `db check`, and `vein dev`) is `VeinOnly` when
  nothing is at `config/master.key`, else `Withheld`. `child_environment` now always answers the
  scrubbed list (never `.None`, "inherit as is").
- `vein new --offline`: a failed `blood pkg lock` is retried as `blood pkg lock --offline`;
  `locked: blood pkg lock` or `locked: blood pkg lock --offline (from the package cache; the
  network lock failed)` says which one locked; both failing says the cache does not hold every
  package.
- `vein check` step 8: `deprecation_warnings` (`deprecation.blood`), W3-12.
- `vein assets build|clean [--keep N]` (`assets_cmd.blood`), `vein credentials show|edit`
  (`credentials_cmd.blood`), `vein ci` (`ci_cmd.blood`), `vein dev [--port N]`
  (`dev_cmd.blood`, `watch.blood`, `Servers` service with `Servers.Live` in `main.blood`).

## Rulings

- Ruling: the W3-12 scan lives in its own file `apps/vein/deprecation.blood` (tests in
  `deprecation_tests.blood`), called from `check_command` as step 8, rather than inside
  `audit.blood` — `audit.blood` is already 446 lines of markup and anchor checks, and the scan
  reuses `blood_files`, `template_code` and `is_identifier_byte` from it unchanged — cost if
  wrong: one file to fold back.
- Ruling: a `// vein:deprecated` marker counts only on the line directly above the `fn` line
  (after optional `pub `/`priv `); a doc comment goes above the marker. The accessor's call name
  is the part of the declared name after its last `.`; a call is `<name>(` after a byte that is
  not an identifier byte. A text search like the P61 scan: calls through an alias are missed, a
  same-named function of another type and a match in a string literal are reported. A marker
  without a reason shows "no reason given"; a reason is cut at 200 bytes and passed through
  `printable` — W3-12 names no finer rule and a warning never fails the check — cost if wrong:
  a false warning or a missed alias call.
- (Superseded by 38a-toml below.) Ruling: `config/ci.toml` is read by a small hand-written reader of the TOML subset it needs
  (`[[step]]`, `name = "<text>"`, `run = ["<word>", ...]`, basic and literal strings, comments,
  multi-line arrays): `veincli` has no `toml` dependency in contracts 1, and adding one is a
  seam change. Limits: 16 KiB, 50 steps (PF-19), a word or name 1 to 4096 bytes without control
  bytes, at most 64 words per `run`, unknown keys refused with their line — cost if wrong: a
  valid TOML spelling outside the subset (`[[ step ]]`, inline tables, `\u` escapes) is refused
  with its line.
- Ruling: each `vein ci` step has a 60-minute budget, runs in the app with `Withheld` keys and
  `BLOOD_PKG_ALLOW_LOCAL=1` for an app with a `file://` source (a step is usually `vein` or
  `blood`), its output passed through; the result line is `<name> … ok (12.3 s)` (tenths,
  rounded down) or `<name> … failed (exit N)` / `(signal N)`; a step that cannot start shows the
  `vein` error text in the parentheses. An empty step list is a failure — CI that runs nothing
  should not pass — cost if wrong: one more line in `config/ci.toml`.
- Ruling: `vein credentials edit` makes the folder with mode 0700 and the plain file with mode
  0600 (the brief's "folder with mode 0600" cannot be entered by its owner; the file is what
  holds the secret). Folder `<temp_dir>/vein-credentials-<16 random hex>` made with
  `create_dir_mode` (fails if it exists); file created `CreateNew`. The `defer` that overwrites
  the file with zeros (`WriteOnlyNoFollow`, `write_at`, `sync`) and removes the folder is
  registered right after the folder is made, so it runs on every exit after that. An unchanged
  text is not re-sealed. The editor's budget is 24 hours (a timeout that loses a person's edit
  is worse than a long one). Missing credentials start as an empty text. (The "not validated"
  part is superseded by 38a-validate below.)
- Ruling: `vein dev` keeps its builds and the server log in `<app>/.vein/dev/` (not under
  `std.sys.temp_dir()`): `Ctrl-C` ends `vein dev` without a clean-up hook (veincli has no
  `Signals` capability), so a folder under the app is reused and emptied by the next session
  instead of leaking a binary per session in the system temporary folder. Names starting with
  `.` are skipped by every app scan (watch, lint targets, staleness, the markup scan). Each build
  is `blood build <app>.main --dev -o .vein/dev/<app>-dev-<n>`; the release binary `<app>` is
  never touched. **Hand-off to Task 14 (WP-38b): the generated `.gitignore` lists `/.vein/`.**
- Ruling: servers are started with `std.sys.spawn_io` (stdin null, stdout inherited, stderr
  appended to `.vein/dev/server.log`, in `vein`'s own process group) and detached; `vein dev`
  keeps the pid and sends `SIGTERM` with `std.sys.Process.kill`. `Ctrl-C` reaches both through the
  terminal's process group ("Ctrl-C stops both"). A detached child that exits stays a zombie until
  `vein dev` ends (one per restart; reaped by init afterwards) — `IoChild` is linear and cannot be
  kept in a service across calls; the `Servers` service keeps the loop testable — cost if wrong:
  a long session shows one zombie entry per restart in `ps`.
- Ruling: the restart waits for a whole `vein.web.serve … listening` line in the log after the
  byte offset where the new server started (30 s, read every 20 ms); only then `SIGTERM` goes to
  the old pid and the old build is removed. A new server that does not listen in time gets
  `SIGTERM` and its build is removed; the old one keeps serving. The log is passed on to
  standard error every pass (500 ms), at most 1 MiB a pass — cost if wrong: log lines appear up
  to half a second late.
- Ruling: the watch set skips SQLite database files (`*.db`, `*.db-wal`, `*.db-shm`,
  `*.db-journal`, `*.sqlite*`) under `db/` — the running app writes them on every request, which
  would rebuild in a loop — and is capped at 20,000 files; the snapshot is taken before the
  rebuild, so an edit made during a build triggers the next one — cost if wrong: a schema file
  named `*.db` is not watched.
- Ruling: the dev loop exits 1 (after `SIGTERM` to its server) when the app's `package.blood`
  disappears — Blood 0.0.23 refuses a `loop` with no exit, and an app folder that is gone is the
  one condition the loop can act on — cost if wrong: none.
- Ruling: `vein assets clean` keeps 2 older digested files per asset by default (`--keep N`),
  as Rails' `assets:clean` — the brief names the flag, not its default — cost if wrong: one
  default.
- Ruling: a step of `vein dev` that cannot run (a refused template, assets that do not build, a
  failed `blood build`, a server that does not start) prints its reason and
  "…; the running app keeps serving" (or "nothing is serving yet") and the loop goes on — the
  brief: "on a build failure the old keeps serving".

## Fix round 1 (review: 2 Important)

- Ruling 38a-validate (lead): `vein credentials edit` checks the saved text with
  `vein.key_ring` before `credentials_save`; the keys it makes are wiped at once
  (`Vec.drain_with(..) { k => k.wipe() }`). A refusal prints the issue (keys and the kernel's
  fixed messages, never a value: `secret_key_base is missing`, `… shorter than 32 bytes`, or each
  `config.Issue` as `key: message`) and opens the editor again on the same file; a text left
  unchanged after a refusal aborts without saving (exit 1), and so do an editor that fails and
  the 20th refused round (`MAX_EDIT_ROUNDS`, my bound so a broken editor cannot loop forever).
  `config/credentials.enc` is byte-for-byte unchanged on every failure path (tests compare the
  sealed file's text before and after). Mutation: the check dropped → 8 tests fail, the
  "old file unchanged" ones among them.
- Ruling 38a-stdin (lead) — finding: **a child run through `std.sys.Process.run_status` does not
  get the terminal's standard input.** Evidence at 0.0.23 (`blood show` in this workspace):
  `std.sys.SystemProcess.run_status` → `std.run_child(cmd)` → `std.started_child_in(cmd, group)`,
  whose body calls `spawn_child(mut child, cmd, SpawnStdin.Null, group)`: standard input is the
  null device; `std.sys.Command` has no stdin field. Also from `std.run_child`: "A run with a
  budget leads its own process group … A run without one stays in the caller's group, so the
  terminal's Ctrl-C keeps reaching the child" — so a child with a budget (the editor has 24 h)
  is not in the terminal's foreground group either. So `$EDITOR` (`vi`, `vim -n`) started by
  `vein credentials edit` reads `/dev/null`: a terminal editor will not work. **Stop-and-report
  for this point; not changed in this round.** A candidate fix for the lead to rule on:
  run the editor with `std.sys.spawn_io(cmd, SpawnOptions { stdin: .Inherit, stdout: .Inherit,
  stderr: .Inherit, own_group: false, reset_sigpipe: true })` and `IoChild.wait` (no budget, so
  it stays in the foreground group), through a `Children` operation of its own so tests keep the
  recording runner; that trades the 24-hour budget for a working terminal (a GUI editor with
  `--wait` works either way). The same finding means every `blood` child with its 30-minute
  budget runs in its own process group, so a terminal `Ctrl-C` during `vein test` stops `vein`
  but not `blood` (it then runs on until it finishes or its budget ends) — read from the doc
  comment, not tried; wave 2b behaviour, recorded here, not changed.
- Ruling 38a-toml (lead): `veincli` depends on the first-party `toml` package (no capabilities;
  `apps/vein/package.blood`, `tools/vein-check/table.blood` row and a table test), and
  `config/ci.toml` is read with `toml.parse` behind the same limits (16 KiB before parsing, 50
  steps, 1 to 64 words, names and words 1 to 4096 bytes with no control byte). Checked first:
  `toml.parse` documents a nesting cap; a 16,000-byte `x = [[[[…` is refused with a line, no
  trap; the `fuzz:` test (alphabet widened with `{ } = . """ ''' \u0000`, dates, `inf`, hex,
  `[step]`, dotted keys; 80 parts) ran 60 s, 81,597 cases, no trap. Syntax errors keep their
  line and the parser's message (through `printable`, 200 bytes); structural refusals name the
  step (`step 2: an unknown key 'shell' (a step has only name and run)`), since `toml.Value`
  carries no positions. Mutations: step cap, word cap, word length, control bytes — each caught.
- Ruling 38a-minors (lead):
  - `edit` first wipes and removes `vein-credentials-*` folders under the temporary base whose
    modification time is more than 24 hours old (the editor's budget, so no running `edit` can
    still own one); Blood 0.0.23's `std.sys.Stat` has no owner field, so "owned by the current
    user" rests on the 0700 mode and the temporary folder's sticky bit (another user's folder
    cannot be listed or removed and is skipped). A killed `vein credentials edit` leaves its
    plain file (0600 in a 0700 folder) until an `edit` more than a day later. Mutations: age
    check removed → "a folder of an edit that may still be running is left" fails; sweep not
    called → "older than a day … is removed" fails.
  - The stale `credentials.enc.tmp` messages name the file and say "remove it if no other vein is
    running" (`vein new`'s check, and `edit` meeting it in `credentials_save`).
  - `vein dev`'s doc lists its limits: early exit costs the 30 s wait, a later crash is not
    detected, a second `vein dev` in the app is not locked, a `SIGKILL`ed `vein dev` orphans its
    server.
  - The deprecation scan skips lines whose trimmed text starts `fn `, `pub fn ` or `priv fn `
    (test; mutation caught). Consequence: a call inside a one-line function body
    (`fn f() -> u8 { old() }`) is not warned about; three tests moved their calls to their own
    line.
  - `lock_offline` says "(from the package cache; the first lock failed)".
  - Reaching the 20,000-file watch cap is said once (`DevState.watch_cap`, `cap_said`; test with
    a cap of 3; mutation caught).

## Fix round 2

- Ruling 38a-editor (lead): `vein credentials edit` runs the editor as a `Streams.Terminal`
  child (new variant): `Children.Live` runs it with `std.sys.spawn_io` and `terminal_options()`
  (`stdin`, `stdout`, `stderr` `.Inherit`, `own_group: false`, `detached: false`), no budget
  (`timeout_ns` 0, `budget_minutes` 0), and `IoChild.wait`; its environment is still
  `child_environment(.., .Withheld)` (PF-18). The reopen loop of 38a-validate runs every round
  this way. Tests: through the recording runner, the editor child is `.Terminal` with budget 0
  (every round of a refused edit too); `terminal_options()` is pinned field by field. Mutations:
  `own_group: true` and `stdin: .Null` → the two option tests fail; the editor left on
  `.Through` → the two runner tests fail; a 1440-minute budget → "the editor has no budget"
  fails. The 24-hour editor budget is gone; the 24-hour age of `remove_stale_plain` stays as
  `STALE_PLAIN_MINUTES`, so an editor left open more than a day can lose its folder to another
  `edit` started meanwhile (it then saves nothing; documented).
- Ruling 38a-docs (lead): written in the code's docs — stale `vein-credentials-*` folders are
  removed only when older than 24 hours (the owner cannot be checked at 0.0.23;
  `remove_stale_plain`, `edit_credentials`); the deprecation scan does not warn about a call in a
  one-line function body (`deprecation_warnings`); `config/ci.toml` structural refusals name the
  step, since `toml.Value` carries no positions (`read_ci`).
- Found while writing the manual checks: with the editor in the terminal's foreground group, a
  `Ctrl-C` typed into the editor also reaches `vein`, which ends (no `Signals` capability to
  ignore it) and leaves the plain folder; see manual check 5. Not changed.

## Manual checks (owner's checkpoint)

The owner runs these at the checkpoint with the 38a-editor build (fix round 2: the editor runs at
the terminal).

1. `vein new demo --vein-path <checkout>` outside the workspace; `cd demo`.
2. `EDITOR=vi vein credentials edit`: expect `vi` to open `…/vein-credentials-<hex>/credentials.toml`
   showing `secret_key_base = "…"`; add a line `api_token = "x"`, `:wq`; expect
   `credentials: saved config/credentials.enc`; `vein credentials show` shows the new line;
   `ls $TMPDIR | grep vein-credentials` shows nothing.
3. `EDITOR="vim -n" vein credentials edit`: delete the `secret_key_base` line, `:wq`; expect
   `vein: the credentials were not saved: secret_key_base is missing` and vim opening again;
   `:q` without changes; expect exit 1 and `config/credentials.enc` unchanged
   (`shasum config/credentials.enc` before and after).
4. In step 2, press `Ctrl-C` in another terminal against `vein` (`kill -INT <pid>`) while `vi`
   is open; afterwards check that `$TMPDIR/vein-credentials-*` holds a plain file (documented),
   and that a later `vein credentials edit` (after setting the folder's time back a day with
   `touch -t`) removes it.
5. `EDITOR=vi vein credentials edit`, then press `Ctrl-C` inside `vi` (in its own terminal).
   Expected from the design, to confirm: the terminal sends `SIGINT` to the whole foreground
   group, so `vein` (default disposition; `veincli` has no `Signals` capability) ends while `vi`
   (which catches it) stays open; nothing is saved and the plain folder is left until a later
   `edit` more than a day on. Record what happens.
6. Ctrl-C during `vein test` (wave 2b behaviour; record only, nothing changed in this wave): in
   a generated app run `vein test` and press `Ctrl-C` while `blood test` runs. Check with
   `pgrep -fl "blood test"` whether the `blood` child stopped too. By `std.run_child`'s doc at
   0.0.23, a child with a budget (the 30-minute `blood` budget) leads its own process group, so
   the terminal's `SIGINT` may reach `vein` only and `blood test` may run on until it finishes.

## P39 (dev loop measurement)

Run 2026-12-26 10:44, in gate 8's kept `blog` app (`vein` built by gate 8 from this branch,
`BLOOD_DB` in the temporary folder), `vein dev --port 47391`, five one-line edits (a comment
appended to `app/controllers/posts.blood`), each followed by `GET /posts`. Machine not idle:
other slots were running; load averages 10.2 to 10.7 (1 min) during the run (PF-19).

| Edit | Change seen → new server listening | `GET /posts` after |
|---|---|---|
| 1 | 2.1 s | 200 |
| 2 | 2.2 s | 200 |
| 3 | 2.7 s | 200 |
| 4 | 2.1 s | 200 |
| 5 | 2.1 s | 200 |

Median 2.1 s, under the 3 s target. The figure is `vein dev`'s own line ("rebuilt and restarted
in"), from the pass that saw the change to the `listening` record; the poll adds up to 0.5 s
before that, so edit to serving is at most 2.6 s median. First build to serving: about 8 s. The
old server answered until the new one listened (every request 200). The run was stopped as a
terminal's `Ctrl-C` would (SIGINT sent by hand to `vein` and to the server, since a background
shell job has no terminal group); no `blog-dev` process was left.
