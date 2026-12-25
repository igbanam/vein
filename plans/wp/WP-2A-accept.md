# WP-2A-accept: the acceptance tool (wave 2b, Task 9)

Branch `w2b/wp-2a-accept`, cut from `wave-2b` at `b003f00`.

## Read

The Task 9 brief (plan header, rulings P85, P86, P93 to P95), `plans/wp/briefs/WP-2A-accept-brief.md`,
`AGENTS.md`, `plans/wp/briefs/COMMON.md`, design 9.16, contracts 1, 12 and 24, and the notes
`WP-2A-cli.md`, `WP-2A-build.md`, `WP-2A-app.md`, `WP-2A-api.md`, `WP-2A-scaffold.md`.

## What was built

`tools/vein-accept` (package `vein_accept`, caps `.Fs, .Env, .Process, .Stdio, .Clock, .Net`, no
dependencies; a tool, so held only to the approved list: no `tools/vein-check/table.blood` row and no
contracts 1 row). Files: `main.blood` (entry, workspace and temporary folder, `Perform.Live`, child
runner), `steps.blood` (arguments, the plan, the step driver), `serve.blood` (the server step),
`steps_tests.blood`, `serve_tests.blood` (48 tests, two of them `fuzz:`).

```text
blood run vein_accept.main [-- [--plan] [--verbose] [--db DIR] [--published (--vein-rev SHA | --vein-tag TAG)]]
```

- Exit 0 when every step passed, 1 when one failed or the run could not be prepared, 2 for a usage
  error. `--published` without a pin, `--vein-rev`/`--vein-tag` without `--published`, both pins,
  a missing value or one starting with `-`, and any other word are usage errors.
- The temporary folder is `<system temp>/vein-accept-<pid>-<clock>` (0700, refused when inside the
  workspace), with `bin/vein` and `apps/<app>`; it is printed first and removed after every run,
  passing or failing, unless `--keep` (then kept and its path printed) — lead ruling W2B-7, fix
  round 1. A folder made only in part is removed before `make_temp` fails.
- One line per step, `ok|FAIL  N/M  title  (duration)`; a failing step's captured output goes to
  standard error, followed by `vein_accept: step N failed: title`; the run stops there.
  `--verbose` prints every step's output (used for the record below).
- Children inherit the environment (nothing is printed from it); `blood build` has 30 minutes,
  each `vein` command 60. The server: started with `serve --addr 127.0.0.1 --port 0`, its port
  read from the `vein.web.serve` `listening` record on its standard error (60 s), each probe a
  plain TCP `GET` with `Connection: close` (10 s, non-blocking reads, 1 MiB kept), then `SIGTERM`
  and exit status 0 expected within 15 s (5 s default drain + 10 s); on any failure or overrun the
  server is killed with `IoChild.abort` (its process group).

## The real run (gate 8, default mode), at fb7b70b

`blood run --db <worktree>/.blood/store vein_accept.main -- --verbose --db <worktree>/.blood/store`:
exit 0 in 1:32 wall.

```text
ok    1/15  vein: blood build veincli.main -o <tmp>/bin/vein  (3.3 s)
ok    2/15  blog: vein new blog --vein-path <worktree>  (14.8 s)      pkg: 35 verified dependencies
ok    3/15  blog: vein generate scaffold Post title:str body:str  (21 ms)
ok    4/15  blog: vein db migrate  (9.9 s)                              2 migrations applied
ok    5/15  blog: vein check  (6.9 s)                                   ok: check / ok: 0 lint findings / the schema is up to date
ok    6/15  blog: vein test  (11.8 s)                                   passed=13 failed=0
ok    7/15  blog: vein build  (362 ms)
ok    8/15  blog: serve --addr 127.0.0.1 --port 0; GET /posts, GET /up; SIGTERM  (67 ms)
ok    9/15  blogapi: vein new blogapi --api --vein-path <worktree>  (11.9 s)   pkg: 31 verified dependencies
ok    10/15  blogapi: vein generate scaffold Post title:str body:str  (24 ms)
ok    11/15  blogapi: vein db migrate  (12.2 s)                         2 migrations applied
ok    12/15  blogapi: vein check  (6.3 s)
ok    13/15  blogapi: vein test  (10.8 s)                               passed=14 failed=0
ok    14/15  blogapi: vein build  (205 ms)
ok    15/15  blogapi: serve --addr 127.0.0.1 --port 0; GET /up; SIGTERM  (55 ms)
vein_accept: every step passed
```

Step 8 in full:

```text
listening on 127.0.0.1:62720
GET /posts: 200 with `<h1>Posts</h1>` (23 ms)
GET /up: 200 with `ok` (25 ms)
SIGTERM: exit status 0 after 11 ms
--- the server's standard error ---
2026-12-25T15:57:03.855858Z INFO  blog: starting env=development addr=127.0.0.1 port=0
2026-12-25T15:57:03.858785Z INFO  vein.web.serve: listening addr=127.0.0.1 port=62720 worker=0
2026-12-25T15:57:03.859878Z INFO  vein.web.request: request method=GET path=/posts route="" status=200 duration_ms=0 request_id=… params=""
2026-12-25T15:57:03.882515Z INFO  vein.web.request: request method=GET path=/up route="" status=200 duration_ms=0 request_id=… params=""
```

The first run (at 725dfb3, before the lint fix) passed steps 1 to 4 and failed step 5 (`vein check`):
`blood lint` printed 96 advice lines from fetched packages and no `ok: 0 lint findings` (second
ruling below). With that fixed the whole run passed.

Hand-offs this task owned:

- The grants for a full generated manifest with `test_deps` (`vein.testing` → `sql.sqlite`,
  `vein.job`, `vein.mail`): `blood pkg lock` of the `Local` app passed with no grant error (35
  verified dependencies for `blog`, 31 for `blogapi`), and `vein test` built and ran the tests:
  closed.
- `Wire.Tcp` (P71): the first real-port run — `serve` bound 127.0.0.1 on port 0, answered two
  requests over TCP and drained on `SIGTERM` with exit 0: closed.
- The real SMTP transport: not reached — a wave 2b app has no mailer (P90); it stays with WP-38.
- PostgreSQL statements stay WP-3A's (the run uses SQLite).

Observation (not a failure; for the lead): the `vein.web.request` records log `route=""` for both
`/posts` and `/up`; contracts 24 lists `route` as a field. Not chased here.

## Published mode

Implemented and covered by the dry-run tests (`--published --vein-rev`, `--published --vein-tag`,
the usage errors). Its real run is **blocked: it needs the owner's push** of the wave's commits (or
a tag) to GitHub (P95).

One probe, allowed by the lead, against the already-pushed `68154dea0b671fd1c9325bdb0dcc3d06de7a5901`
to check fetching only: steps 1 to 3 passed — `vein new blog --vein-rev 68154de…` locked from
`https://github.com/igbanam/vein.git` with no environment variable — and step 4 failed as expected,
because that commit predates `vein.RoutesArgs` (`[load] rejected unbound_name: vein.RoutesArgs
(main.blood) at main.blood:294:28`). Not chased.

## Rulings

Ruling: W2B-6 (lead) — `vein check` runs `blood check <app folder>` and `blood lint <app folder>`, and `vein test` runs `blood test <app folder> ARGS...` unless ARGS already name a target (a word that is neither a flag nor the value of a `blood test` flag that takes one) — inside a Blood workspace (`examples/blog`) a bare `blood check`/`lint`/`test` covers every member — cost if wrong: a `blood test` flag that takes a value and is missing from `VALUE_FLAGS` makes its value look like a target, so the folder is not added and the run covers the workspace again.

Ruling: `vein check` runs `blood lint` on the app's own sources (`lint_targets`: each top-level `*.blood` file but `package.blood`, and each top-level non-dot folder holding a `.blood` file, in name order, relative to the app folder; the folder itself when there is none) instead of on the package — found by the first real run: in an app outside the workspace, `blood lint`, `blood lint .` and `blood lint <app folder>` all report 96 advice lines from the fetched packages (`.blood/pkgs/...`: `http`, `regex`, `bsqlite`, `tls`, `md`, and Vein's own `vein.job`, `vein.record`, `vein.view`, `vein.web`) and no `ok: 0 lint findings` line, so `vein check` failed on a freshly generated app; `blood lint app db gen main.blood` reports 0 and still reports advice planted in `app/` (probed). `blood lint` refuses a folder without `.blood` files (`error: not found: public`), hence the filter — cost if wrong: a source folder whose only `.blood` files sit more than 32 folders deep is not linted.

Ruling: "the same for `vein new blogapi --api`" is the whole flow (new, scaffold, db migrate, check, test, build, serve) with only `GET /up` probed — the `--api` scaffold is product code that should be generated, checked and tested too; design 9.16 names only `/up` for it — cost if wrong: two steps more than a minimal reading (about 25 s).

Ruling: the server's start, its requests and `SIGTERM` are one step (`Serve`), its parts reported as lines in the step's output — the `IoChild` handle is linear and must be consumed (waited or aborted) on every path; keeping it inside one function guarantees the server is never left running (named risk 2) — cost if wrong: a failing request is reported on the serve step's line rather than its own.

Ruling: port 0, the bound port read from the `vein.web.serve` `listening` record (`port=N`, or `"port":N` for JSON), which `serve` reports (contracts 24, `run_server`) — no bind-and-close race — cost if wrong: a change to the record's text breaks the step (it fails, never passes wrongly).

Ruling: `--db DIR` is passed only to the tool's own `blood build veincli.main` (so it shares the worktree's store); the `vein` children and their `blood` children use each app's own default store — `vein` takes no store flag, and a user's app has none — cost if wrong: each app compiles its dependencies once per run (about 15 s each here).

Ruling: W2B-7 (lead, fix round 1) — the temporary folder is removed after a failing run as well as a passing one, after the failing step's output, the server's log and the folder's path are printed, unless `--keep` is given (then it is kept and its path printed); a folder `make_temp` made only in part is removed before it fails. The decision is the pure `cleanup(passed, keep)`, tested for all four cases — disk space is limited and a failing gate run left gigabytes of app stores behind — cost if wrong: inspecting a failure means re-running with `--keep`.

Ruling: fix round 2 — `cleanup(keep)` takes only the flag (the run's outcome never changes the decision); `remove_folder` answers whether the folder is gone, "removed the temporary folder …" is printed only then, and a failed removal prints the reason and the path on standard error; `final_status(status, removed)` makes a run whose steps all passed exit 1 when its folder was left behind (a failing run keeps its status) — review — cost if wrong: none. `MemFs.remove_tree` cannot fail (a missing path counts as removed), so the failing removal is tested through `final_status`.

Ruling: fix round 2 — `make_temp` resolves the workspace path (`Fs.resolve`) as it resolves the system temporary folder before `inside_workspace` compares them, so a workspace reached through a symbolic link cannot hide a temporary folder inside it; a workspace that cannot be resolved fails the run — review — cost if wrong: none.

Ruling: fix round 1 — the server's standard error is drained before each probe (`drain_stderr`: zero-wait reads, at most 64, kept up to 1 MiB and dropped after), so a server that logs a lot cannot block on a full pipe while a probe waits for it — review (minor) — cost if wrong: none. Not unit-tested: it needs a live child process; the real run exercises it.

Ruling: fix round 1 — `make_temp`'s refusal of a folder inside the workspace is the pure `inside_workspace(dir, workspace)`, tested (inside, equal, beside, a sibling whose name starts like the workspace's); `make_temp` itself is not unit-tested, because it reads the real system temporary folder (`std.sys.temp_dir`, `Fs.resolve`) — cost if wrong: none.

Ruling: `--verbose` prints every step's output (the record in this note was made with it); without it only a failing step's output is printed — risk 4: nothing but the children's own output is printed, never the environment — cost if wrong: none.
