# WP-2A-cli — wave 2b Task 7: the `vein` command, core

Branch `w2b/wp-2a-cli`, cut from `wave-2b` (870f5ea). Brief: `plans/wp/briefs/WP-2A-cli-brief.md`; lead rulings P84 to P95, L1.

## Read

`AGENTS.md`; `plans/wp/briefs/COMMON.md` (wave 2b); design 5 (D9), 9.1, 9.16; contracts 2, 22, 23; `apps/vein` (Task 1); `pkg/vein/gen` (`new_app.blood`, `plan.blood`, `names.blood`, `generators/`); `pkg/vein/credentials.blood`; `pkg/vein/crypto/master_key.blood`; upstream at 0.0.22: `cli` (`parse`, `report`, `@cli.Command` keys incl. `conflicts`, `@derive(cli.Value)`), `std.sys.Fs` (`open_mode_os`, `stat_os`, `exists_os`), `std.sys.MemFs`, `std.sys.Process.run`, `std.sys.Command`, `std.sys.Env.vars_bytes`, `std.time.utc`, `std.time.format_civil`.

## Probes (0.0.22)

- `std.sys.MemFs`: `open_mode_os(.., .CreateNew, 0o600)` works; `stat(..).mode` is `0`; `resolve(".")` answers `"."`. On a real temporary folder the same call gives mode `0o600`. So the mode tests (master key 0600, files 0644/0755) and the symbolic-link test run on a `std.test.TempDir`; every other test runs under `MemFs`.
- A `priv layer Service.Impl` is a file-private companion: only the file that declares it may `provide` it. A `pub layer` declared in a `*_tests.blood` file on a `priv` service is accepted and usable from every test file.
- Test names are package-wide: two files declaring the same test sentence is `duplicate_definition`.

## What this task does

- `main.blood`: `main` provides `std.sys.Host` and calls `run(std.os.args())`; `run` (P93) provides `Planner.Gen` and `Children.Live` and calls `dispatch`, which parses with `cli.parse<Command>` (help 0, usage 2 through `cli.report`) and runs the command. Task 1's `answers` and `refusal` are gone.
- `cli.blood`: `@derive(cli.Command)` tree: `new NAME [--database sqlite|postgresql] [--api] [--vein-tag | --vein-rev | --vein-path] [--force]` (the three source flags `conflicts:` each other), `generate KIND NAME [WORDS...] [--force]`, `views build`, `build [--embed]`, `check`, `test [ARGS...]`, `db` (`vein.DbCommand`), `routes [--openapi]` (`vein.RoutesArgs`), `about`, `dev`, `assets ...`, `credentials ...`, `ci`.
- `apply.blood`: `apply_plan(root, plan, force)`, all or nothing (path rule, symlink check, conflicts, edits through `vein.gen.apply_edit`, then writes: new files `CreateNew` with 0644/0755, replaced and edited files keep their mode, parents created; never deletes).
- `new_cmd.blood`: `vein new` (name shape, non-empty folder, source, plan, secrets, `blood pkg lock`, next steps). `secrets.blood`: `config/master.key` (64 lower-case hex, no line feed, `open_mode_os(.., .CreateNew, 0o600)`) and `config/credentials.enc` (`secret_key_base` of 128 hex digits through `vein.credentials_save`), each only when absent (L1).
- `source.blood`: `choose_source` (P94), workspace membership (`members` globs, `*` one part, `**` any depth, linear DP), `git -C DIR rev-parse HEAD`, and the minimal child runner `Children` (P94; Task 8 replaces it).
- `generate_cmd.blood`: `vein generate` (P90 kinds answer WP-38; fields through `Field.parse`; app name and `api_only` from `package.blood` (P91); version = UTC `YYYYMMDDhhmmss`). `about.blood`: `vein about`. `manifest.blood`: reads an app's `package.blood`. `planner.blood`: the `Planner` seam. `errors.blood`: the package's one `Error` enum.

### Seams for generators that are not merged yet

`vein.gen.app`'s body (Task 3) and `model`/`controller`/`resource`/`scaffold`/`migration` (Tasks 5, 6) are pending and trap. The command never calls them directly: it builds an `AppSpec` or a `GenerateSpec` and asks the private service `Planner`. `Planner.Gen` (in `main.blood`, provided by `run`) calls `vein.gen`; tests provide `Planner.Fixed(plan, refuse)` (in `planner_tests.blood`), which answers a hand-built plan, or refuses with `BadName { name: refuse }`, and records each request. Tests through `run` (real `Planner.Gen`) only use arguments that stop before the pending bodies: a source `vein.gen.app` refuses first (`--vein-rev release`, `--vein-tag 'v1" }'`), a usage error, or a WP-38/Task 8 command. Children (`git`, `blood`) go through the private service `Children`; tests provide `Children.Recorded(answers)` (in `source_tests.blood`).

## Rulings

Ruling: the generators are reached through a private service `Planner` (`Planner.Gen` calls `vein.gen`; tests provide `Planner.Fixed`) — `vein.gen.app` and the scaffolding generators are pending until Tasks 3, 5 and 6 and trap; the command must be testable now — cost if wrong: one indirection; the end-to-end path is first exercised by Task 9's acceptance tool.

Ruling: the real layers `Planner.Gen` and `Children.Live` are declared in `main.blood`, next to `run` which provides them; the test doubles are `pub layer`s in `*_tests.blood` files — on 0.0.22 a `priv layer S.Impl` can be provided only from its own file, and test files are not part of the built package, so `pub` there does not widen `veincli`'s API — cost if wrong: a later toolchain that refuses a `pub` test layer on a `priv` service moves the doubles into one test file.

Ruling: the minimal child runner (P94) captures the child's stdout, inherits its stderr, and replaces the environment only for a `Local` app (this process's UTF-8 entries plus `BLOOD_PKG_ALLOW_LOCAL=1`); a failure names the command and the exit status, never the environment — Task 8 owns the full runner (`blood_child.blood`) and replaces this one — cost if wrong: an environment entry that is not UTF-8 is dropped for a `Local` app's `blood pkg lock`.

Ruling: `vein new` checks NAME's shape itself (lower-case ASCII letters, digits, `_`, starting with a letter, at most 40 bytes) before reading or writing anything, and leaves reserved words to `vein.gen`'s private `app_name` — NAME becomes a folder path before `vein.gen.app` sees it, and `app_name` is private — cost if wrong: if `vein.gen` changes its rule the two drift; the stricter one wins, and neither lets a path through.

Ruling: the plan path rule is stricter than the brief: besides absolute paths, `..`, backslash and NUL, it refuses `.` and empty parts, `:`, every control byte, and any part that exists under the root as a symbolic link — a generated app never needs them, and a link inside the app would send writes outside it — cost if wrong: a future generator path with `:` would be refused.

Ruling: a plan (from `vein new` or `vein generate`) that writes or edits `config/master.key` or `config/credentials.enc` is refused (`UnsafePath`) — only `ensure_secrets` writes them, once (L1, review focus 5) — cost if wrong: none; `vein.gen` never plans them.

Ruling: `config/credentials.enc` is sealed under the key in the app's `config/master.key` file, not `vein.master_key` (which prefers `VEIN_MASTER_KEY`) — a `VEIN_MASTER_KEY` exported for another app must not seal this one's credentials — cost if wrong: none known.

Ruling: `config/master.key` holds exactly 64 lower-case hex digits and no line feed; `secret_key_base` is 64 random bytes as 128 hex digits — `vein.master_key` trims, and the test pins "64 hex characters" — cost if wrong: none.

Ruling: `vein new` into a folder that is not empty (or a file named NAME) exits 1 (a failure, not a usage error); with `--force` it writes into it (L1) — cost if wrong: a script expecting 2 sees 1.

Ruling: `views build`, `build`, `check`, `test`, `db` and `routes` parse fully and answer "<command> arrives with WP-2A Task 8 (the build pipeline)", exit 1; `dev`, `assets`, `credentials` (edit and show) and `ci` answer "arrives with WP-38" (P90) — no pending function is added, so the pending count falls to 41 and no argument reaches a trap — cost if wrong: none; Task 8 replaces the six answers.

Ruling: `vein generate` checks KIND and the fields before reading `package.blood` (usage errors first); a controller's words after NAME are its actions; `migration` takes NAME only (more words are a usage error) — cost if wrong: one message order.

Ruling: `manifest.blood` reads `package.blood` line by line, in the shape `vein new` writes (one `Dep` per line; a line starting with `//` skipped; the first Vein dependency decides the source) — it is not a Blood parser — cost if wrong: in a hand-reformatted manifest where `Dep { name: "vein.view" ... }` spans lines, `vein generate` would treat the app as API-only; `about` would show the source as unknown.

Ruling: three files beyond the task's list: `errors.blood` (the package's one `Error`), `planner.blood` (the seam), `manifest.blood` (shared by `generate` and `about`) — cost if wrong: none.

### Fix round 1 (reviews of Task 7)

Ruling: the secret files get their own checks before anything is written: the "no symbolic link under the root" walk runs on `config/master.key`, `config/credentials.enc` and `config/credentials.enc.tmp` (so `config` itself is checked even when the plan writes nothing under it); a symbolic link at the app folder `NAME` itself is refused (`lstat`, a dangling link counts), `--force` or not; and when the credentials are to be written, any `config/credentials.enc.tmp` (of any kind) is refused, because `vein.credentials_save` writes that name with `Fs.write`, which follows a link — security review — cost if wrong: a leftover `.tmp` from a crashed save needs removing by hand.

Ruling: `config/credentials.enc` without `config/master.key` is refused ("config/credentials.enc exists without config/master.key; restore the key or remove the credentials file yourself"); a new key is never generated to orphan existing credentials, and neither file is replaced (L1) — task review — cost if wrong: none.

Ruling: an existing `config/master.key` whose mode grants anything to group or others is kept (L1) with one warning line on stderr naming the path and the expected mode 0600, never its contents — cost if wrong: none.

Ruling: `--vein-path DIR` is resolved with `std.sys.Fs.resolve` (symbolic links, e.g. macOS `/tmp` → `/private/tmp`) before the membership check, and the target is resolved through its nearest existing parent; `Local { dir }` is the resolved folder. A DIR that cannot be resolved is a usage error — cost if wrong: an app's manifest names the real folder, not the link the user typed.

Ruling: `vein generate` refuses a `package.blood` whose package name is not an app name (`is_app_name`) before any generator runs; `package_name` skips `//` lines as `read_manifest` does; `refused_value` blames NAME first when `vein.gen` refuses the app name; the `Local` line prints DIR and the commit through `printable`.

## Hand-offs

- Task 3 (`app` generator): the generated `package.blood` must keep one `Dep` per line (`apps/vein/manifest.blood` reads it line by line; `manifest_tests.blood` pins the shape with `GENERATED_APP`).
- Task 8 (build pipeline): `Children.run` (in `source.blood`) returns only stdout and takes no environment or stdio options beyond `allow_local`; Task 8 replaces it with `blood_child.blood` and widens it (environment per P86, streamed output, timeout). Task 8 also replaces the six "arrives with WP-2A Task 8" answers in `main.blood` `dispatch`.
- `vein` kernel owner (`pkg/vein/credentials.blood`, not changed here): `credentials_save` writes `config/credentials.enc.tmp` with `Fs.write`, which follows a planted symbolic link. It should create the temporary file new (`open_mode_os(.., .CreateNew, 0o600)`, refusing anything already there) before renaming. `veincli` works around it by refusing any existing `.tmp`.

## Left out

- Applying a plan is all or nothing up to the writes: every check happens first, but an I/O failure in the middle of writing stops at that file and leaves the files before it (no rollback; the tool never deletes).
- Between the symbolic-link check and a write, a link swapped in by another process is not seen for a replaced or edited file (`Fs.write` follows it); new files use `CreateNew`, which refuses anything already at the path.
- No end-to-end run of `vein new` with a real plan or a real `blood pkg lock` here: Task 9's acceptance tool does it once Tasks 3 and 8 have merged.
