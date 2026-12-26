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
- Ruling: `config/ci.toml` is read by a small hand-written reader of the TOML subset it needs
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
  is worse than a long one). Missing credentials start as an empty text. The edited text is not
  validated (a broken `secret_key_base` shows up at the app's next start) — cost if wrong: a
  user can save credentials the app refuses; they run `edit` again.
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
