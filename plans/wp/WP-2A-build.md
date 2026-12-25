# WP-2A-build — wave 2b Task 8: the `vein` command, build pipeline

Branch `w2b/wp-2a-build`, cut from `wave-2b` (cd45a1c). Brief: `plans/wp/briefs/WP-2A-build-brief.md`; lead rulings P84 to P96, L5 (arrived during the task).

## Read

`AGENTS.md`; `plans/wp/briefs/COMMON.md` (wave 2b); design 9.4, 9.9, 9.16; contracts 5, 15, 22, 23, 27; `plans/wp/WP-2A-cli.md`; `apps/vein`; upstream at 0.0.22: `std.sys.Process.run`/`run_status`, `std.sys.Command` (`env` replaces the whole environment; `timeout_ns`), `std.sys.Output` (`timed_out`), `std.sys.Stream`, `std.sys.Exit`, `std.sys.Env.vars`, `std.sys.Env.Fixed`/`EnvMap.from`, `std.sys.Stdio.write_err_bytes`, `vein.template.compile`/`locate`/`digest`, `vein.html.audit`/`is_safe_url`, `vein.assets.build`/`embed_source`.

## Probes (0.0.22)

- `blood check` writes diagnostics to standard error as `[check] rejected <kind>: ... at <path>:<line>:<col> (expr N)`, then ` --> <path>:<line>:<col>`, then an excerpt with the generated line number in its gutter. `blood lint` prints findings on standard output as `<symbol>: advice lint[<rule>] ...` and exits **0** with advice; a clean run prints `ok: 0 lint findings`.
- `vein.assets.embed_source(public, ns)` emits `namespace <ns>` and `pub fn embedded() -> Vec<vein.assets.Embedded>` (plus a private `embedded_bytes_of`). L5's function name matches.
- End to end (real processes, a scratch app with a template whose code tag has a type error): `vein check` printed `... at app/views/posts/show.text.vein:3 (expr 7)` and ` --> app/views/posts/show.text.vein:3`, ran lint and the anchor check after `blood check` failed, and exited 1.

## What this task does

- `blood_child.blood`: `Child` (program, argv, cwd, `allow_local`, `Streams` `Through|KeepOut|KeepBoth`, budget in minutes), `Finished` (status, kept streams), the private service `Children` with `run(child) -> Finished`; `run_ok` turns a nonzero exit into `Failed` naming the command line and exit status; `run_child` (behind `Children.Live`) uses `Process.run_status` with `child_environment` (P86) and the timeout; `blood_child` (30 minutes), `git_head_child` (1 minute). Task 7's `blood pkg lock` and `git rev-parse` go through it.
- `views_cmd.blood`: `views build` (templates under `app/views`, `compile`, units + maps + `gen/views/digests.blood`, L5's `gen/assets.blood`), written through Task 7's `apply_plan` with `force`.
- `build_cmd.blood`: `build [--embed]`, assets, `embed_source`, staleness (`binary_is_stale`), `ensure_built`. `test_cmd.blood`, `db_cmd.blood`, `routes_cmd.blood`.
- `check_cmd.blood`: every step, then exit 1 if any failed. `diagnostics.blood`: location rewriting through `vein.template.locate`; `lint_clean`. `audit.blood`: anchor check (contracts 23), view audit, URL-scheme audit, P61 literal-markup scan.
- `manifest.blood`: `has_file_source`, `has_assets`, and `open_app` (shared by `generate` and the build commands).

## Rulings

Ruling: L5 (lead) — `views build` writes `gen/assets.blood` (`namespace <app>`, `pub fn embedded() -> Vec<vein.assets.Embedded>`, an empty list) for an app with a `vein.assets` dependency, and nothing for an app without; `build --embed` replaces it with `vein.assets.embed_source("public", <app>)` after `vein.assets.build`; written only when it differs; `build --embed` in an app without `vein.assets` exits 1 — the lead's ruling; `embed_source` already emits `pub fn embedded()` — cost if wrong: Task 3's `main.blood` must name `<app>.embedded()`.

Ruling: `gen/views/digests.blood` is `namespace <app>.views`, `pub struct TemplateDigest { pub path: str, pub digest: str }` and `pub fn template_digests() -> Vec<TemplateDigest>`, rows in path order, paths relative to `app/views`, digests from `vein.template.digest` — the plan names the file but not its shape; Task 3/6's freshness test must read exactly this — cost if wrong: one function in the generated test.

Ruling: P86 is decided per app from `package.blood`: any dependency line whose `url:` starts with `file://` sets `has_file_source`; then every `blood` child (`check`, `lint`, `test`, `build`) gets `.Some(parent's UTF-8 entries minus any BLOOD_PKG_ALLOW_LOCAL, then BLOOD_PKG_ALLOW_LOCAL=1)`, and one line says so; otherwise `env` is `.None` (inherited exactly). The app binary always inherits as is — `Command.env` replaces the whole environment, so `.None` is the only way to "equal the parent's" byte for byte — cost if wrong: a non-UTF-8 entry is dropped for a `Local` app's `blood` children.

Ruling: the runner answers a nonzero exit as data (`Finished`), and `run_ok` makes it a failure — `vein test`, `db` and `routes` pass the child's own exit status through (`blood test` 1, a usage error 2), and `check` keeps going after a failing step — cost if wrong: none.

Ruling: no child message ever includes the environment; a failure names the command line with each argument through `printable`, and the exit status or signal; a timeout says "did not finish within N minutes and was stopped" (`IoKind.TimedOut` or `Output.timed_out`) — security focus — cost if wrong: none.

Ruling: budgets: `blood` children 30 minutes; `git rev-parse` 1 minute; the app binary none (`db console` waits for a person) — the plan's 30 minutes is for builds — cost if wrong: a hung `<app> db migrate` hangs `vein db` until interrupted.

Ruling: `vein check`'s `blood check` and `blood lint` output is captured (both streams) and printed after rewriting, on the stream it came from; `blood test`, `blood build` and the app binary stream straight through (`Stream.Inherit`) — rewriting needs the whole text, and `check` is not interactive — cost if wrong: `vein check` shows `blood`'s output only when each step ends.

Ruling: diagnostic rewriting matches `gen/views/<unit>.blood:<line>[:<col>]` anywhere in a line, not preceded by a name byte; unit bytes `a-z 0-9 _ /`, parts not empty (so no `..`), at most 255 bytes; line and column 1 to 19 digits; maps are read only for units the output names, from `gen/views/<unit>.map` (a path built from a unit name that cannot climb); the replacement is `app/views/<template>:<line>` with the template through `printable`; anything else stays as it is. The excerpt gutter (`8 |`) is left with the generated number — it is not a location — cost if wrong: the gutter number disagrees with the rewritten location (cosmetic).

Ruling: `blood lint` passes `vein check` only when its output has the line `ok: 0 lint findings` — `blood lint` exits 0 with advice (probed) — cost if wrong: a reworded summary line upstream fails every `vein check` until this changes.

Ruling: the view audit compiles each `.html.vein` template alone through `vein.template.compile` (which runs `vein.html.audit` over its chunks), so each refused template is reported, and adds the URL-scheme rule the compiler leaves to run time (WP-1A hand-off): a hole in a URL attribute value whose literal text before it, in the same value, already opens a scheme other than `http`/`https`/`mailto` (`is_safe_url` false, the text holding `:` or `&`) — `vein.template` has no chunk API, so `audit.blood` re-splits template text at `<%= %>` (`template_chunks`, string-aware) — cost if wrong: the splitter and the compiler's scanner disagree on an exotic template; the run-time builder stays the second check.

Ruling: P61's scan is a text search over `.blood` files outside the app's top-level `gen/` (names starting with `.` skipped, links not followed, 32 folders deep) for `vein.html.begin(`, `Builder.lit`, `Builder.finish`, `.lit(` and `raw_trusted`, `//` comment lines skipped — Blood has no call-graph API for a tool — cost if wrong: an alias escapes it; a string literal holding `.lit(` is a false finding.

Ruling: the anchor check: each contracts 23 anchor stands alone (trimmed) on exactly one line of its file; `app/site.blood`, `db/migrations.blood`, `main.blood` and `package.blood` must exist; `app/jobs.blood` and `app/mailers/previews.blood` are checked only when present — `--api` apps and apps before WP-38's job/mailer generators may lack them — cost if wrong: an app that deleted `app/jobs.blood` is not told.

Ruling: `vein check` runs `<app> db check` only for a SQLite app whose `db/<app>.db` exists (Task 3's file name), building the binary first when stale; a PostgreSQL app is skipped — "when a database file exists" — cost if wrong: PostgreSQL schemas are not checked by `vein check`.

Ruling: the binary is stale when it is missing or older (modification time) than any `*.blood`, `*.vein` or `package.lock` under the app (dot names skipped, links not followed, 32 deep); something other than a file at `<app>` is a failure — "older than any source" — cost if wrong: a changed `config/*.toml` does not rebuild (it is read at run time anyway).

Ruling: `views build` writes through `apply_plan(root, plan, force: true)` — the files under `gen/` belong to the tool, and `apply_plan` already refuses absolute paths, `..`, control bytes and any symbolic link on the way, never deletes, and leaves identical files alone; unit paths are also checked to be `gen/views/*.blood` first — security focus, reuse — cost if wrong: none.

Ruling: template walking skips dot names, does not follow symbolic links (each skipped link is named on standard error), and stops at 32 folders deep (a failure); a template that is not UTF-8 is a failure naming it; a refused template prints `app/views/<path>:<line>: <message>` (line 0 of `BadHeader` is "template too large") and nothing is written — Task 7's path rules; the brief's `path:line:` format — cost if wrong: none.

Ruling: the build commands run in the app found in this process's folder, resolved (`Fs.resolve(".")`), so the binary path given to the runner is absolute — `std.sys.Command` looks a bare name up on `PATH` — cost if wrong: none.

Ruling: one file beyond the task's list each: `diagnostics.blood` (location rewriting), `audit.blood` (anchor, view and markup checks) — `check_cmd.blood` would hold three concerns — cost if wrong: none.

## Hand-offs

- Task 3/6 (generated freshness test): read `<app>.views.template_digests()` from `gen/views/digests.blood` (shape above) and compare with `vein.template.digest` of each file under `app/views`.
- Task 3 (`main.blood`, L5): `gen/assets.blood` declares `<app>.embedded()` in the app's own namespace (`namespace <app>`), as `embed_source` emits.
- Task 9 (acceptance): the first run of `vein build`, `vein db migrate` and `vein check` on a generated app; `Children.Live` has only been run here on a scratch package.
- WP-32: scrubbing `VEIN_MASTER_KEY` from child environments is not done; the app binary needs it, `blood` children inherit it.

## Left out

- `vein check` does not run the "schema check" beyond `<app> db check`.
- Diagnostic excerpt gutters keep generated line numbers.
