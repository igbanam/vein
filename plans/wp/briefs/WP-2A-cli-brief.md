# WP-2A-cli brief: Task 7: the `vein` command, core (WP-2A)

Branch `w2b/wp-2a-cli`, worktree `../vein.worktrees/wp-2a-cli`, cut from `wave-2b` (trunk `wave-2b`, prefix `w2b`). Merged into `wave-2b` with `--no-ff` by the lead. Starts after Task 1 (WP-2A-open) has merged; it needs no generator body (it applies whatever `Plan` it is given; tests use hand-built plans). Slot 3: Task 7 → Task 8. A second, security-focused reviewer reviews this task (file writing, the master key, manifest values).

The task text below is Task 7 of the plan `docs/superpowers/plans/2026-12-25-vein-wave-2b.md` (untracked; this brief carries what you need). Mechanics are in `plans/wp/briefs/COMMON.md` (the wave 2b conventions at the end).

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2b conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: sections 5 (D9), 9.1 (credentials, master key), 9.16 (commands; where an app finds Vein; installing `vein`), 10.1.
3. `docs/design/2026-12-24-vein-contracts.md`: sections 2 (`credentials_save`, `master_key`), 4 (`vein.crypto`), 22 (sources, `veincli.run`, P93), 23.
4. `apps/vein/main.blood` (Task 1: `pub fn run`, pending) and `pkg/vein/gen/new_app.blood` (`Source`, `Pin`, `check_source` rules, `VEIN_VERSION`).
5. Upstream: `blood show --sig` for `cli.parse`/`@derive(cli.Command)`, `std.sys.Process.run`, `std.sys.Command`, `std.sys.open_mode_os` (or the call that writes a file with a mode), `std.sys.Fs`, `std.sys.MemFs` at 0.0.22.
6. Your note `plans/wp/WP-2A-cli.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Scope

`apps/vein/` only: `main.blood` (`run` dispatches; `main` provides `std.sys.Host` and calls `run(std.os.args())`; delete Task 1's `answers` stand-in and `refusal`, which only kept `run` wired for `blood lint` while it was pending), `cli.blood`, `apply.blood`, `new_cmd.blood`, `generate_cmd.blood`, `source.blood`, `secrets.blood`, `about.blood`, tests beside each. If `apps/vein/package.blood` needs a dependency or capability outside contracts 1's `veincli` row (`cli` resolves without a `deps` entry on 0.0.22), stop and report.

## Hand-offs this task owns (from the WP-2A row of `plans/STATUS.md`)

- WP-1A: write `config/master.key` with mode 0600.
- WP-03b: no bare master key (it is never printed, logged or put in an error).

## Rulings that touch this task

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P85 | `vein new` with no flag uses `Source.default()`; `--vein-tag` → `Git` at that tag; `--vein-rev` → `Git` at that commit; `--vein-path` → `Workspace` or `Local`. A `BadName` from `vein.gen.app`'s source check is a usage error (exit 2) naming the flag. | Vein is fetched from GitHub (D9). | An unpublished tag fails the lock; `--vein-rev` covers it. |
| P86 | `BLOOD_PKG_ALLOW_LOCAL=1` on `blood` children only for a `Local` app, with one printed line saying so. | Upstream allows `file://` only under it. | A lock error for a contributor by hand. |
| P90 | `generate job|mailer|channel|authentication`, `dev`, `assets`, `credentials edit`, `ci` answer "arrives with WP-38" (or WP-39) and exit 1. | Scope. | None. |
| P93 | `pub fn veincli.run(args: Vec<str>) -> u8 needs { std.sys.Fs, std.sys.Env, std.sys.Process, std.sys.Stdio, std.sys.Clock, std.sys.Random }` (args without the program name; 0 success, 1 failure, 2 usage); `main` only provides `std.sys.Host` and calls it. | A host package must be able to call it. | A short recipe until WP-44. |
| P94 | `vein new` runs `blood pkg lock` (P86 environment for `Local`; skipped for `Workspace`); a failing lock leaves the files, prints the retry command and, for a `Tag` pin, that `--vein-rev` pins a commit instead; exit 1. `--vein-tag`, `--vein-rev`, `--vein-path` are mutually exclusive (exit 2). `--vein-path DIR`: a target that is a member of `DIR`'s workspace gets `Workspace`; any other gets `Local { dir: absolute DIR, rev }` with `rev` from `git -C DIR rev-parse HEAD` (checked as 40 lowercase hex; a dirty tree is not detected; the printed line says the app builds against that commit). Until Task 8 lands, run the children through a minimal runner in `source.blood` that Task 8 replaces. | An app that has not been locked does not build. | One manual `blood pkg lock` after a network failure. |
| L1 | `vein new --force` accepts a non-empty target folder and overwrites files whose contents differ; it never deletes, and never replaces an existing `config/master.key` or `config/credentials.enc` (they are kept; a printed line says so). Without `--force` a non-empty target is refused before anything is written. | Task 10 regenerates `examples/blog` in place; the key must never be regenerated. | One flag's meaning widens. |

Global Constraints of the wave plan apply (COMMON.md, wave 2b): the tool never overwrites a file whose contents differ unless `--force`, and never deletes; no trap reachable from a command-line argument or a file the tool reads; secrets never in an error, a log or a printed line.

## Named risks

1. Review focus 2: `--vein-tag 'v1" }'`, `--vein-rev release`, `--vein-path 'a"b'`, a relative `--vein-path` → exit 2, nothing written (the check is `vein.gen.app`'s; the tool maps `BadName` to the flag).
2. Review focus 3: generating twice, or into an app whose anchor was deleted → `Conflict { path }` / `AnchorMissing { path, anchor }`, and the tree unchanged (all or nothing).
3. Review focus 4: `vein new` into a non-empty folder (without `--force`, L1), or a name like `Blog`, `my-app`, `1blog` → refused before writing anything.
4. Review focus 5: the master key written once with mode `0600`, never printed, logged or in an error, not regenerated on a second run or under `--force` (L1).
5. Path safety: a plan path with `..`, an absolute part, a backslash or a NUL refuses the whole plan.
6. A child process's environment printed in an error (never: name the command and the exit status only).
7. Until Task 3 merges, `vein.gen.app` with a valid source traps (its body `app_files` is pending; an invalid source fails `BadName` first). Test the writing path of `vein new` with a plan the test builds (split `new_cmd` so the plan is an input), or rebase onto the trunk once Task 3 has merged; never call the pending body from a test.

---

## The task

### Task 7: The `vein` command, core (WP-2A-cli)

**Files:** `apps/vein/main.blood` (`run` dispatches), `apps/vein/cli.blood` (the `cli` derive of the command tree), `apps/vein/apply.blood` (writing plans), `apps/vein/new_cmd.blood`, `apps/vein/generate_cmd.blood`, `apps/vein/source.blood` (P94 source selection), `apps/vein/secrets.blood` (master key and credentials), `apps/vein/about.blood`, tests beside each.

**Decisions:**
- Commands parsed with `@derive(cli.Command)`: `new NAME [--database sqlite|postgresql] [--api] [--vein-tag TAG | --vein-rev SHA | --vein-path DIR] [--force]`, `generate KIND NAME [FIELDS...] [--force]`, `views build`, `build [--embed]`, `check`, `test [ARGS...]`, `db SUB`, `routes [--openapi]`, `about`, and the P90 commands answering their owner WP. Exit codes: 0 success, 1 a failure, 2 a usage error.
- Applying a plan: every path is relative, has no `..`, no absolute part, no backslash, no NUL (else refuse the whole plan); a file that exists with the same contents is skipped; with different contents it is `Conflict { path }` unless `--force`; edits apply through `vein.gen.apply_edit` (a missing anchor is `AnchorMissing`); nothing is written until every file and edit has been checked (all or nothing); new files are written `0644`, `executable` ones `0755`; parent folders created.
- `vein new`: refuses an existing non-empty target folder (unless `--force`, L1); `app_name` validates the name; source per P94 (no flag → `Source.default()`; `--vein-tag` → `Git` at that tag; `--vein-rev` → `Git` at that commit; `--vein-path` → `Workspace` or `Local`); a `BadName` from the source checks is a usage error (exit 2) naming the flag; writes the plan, then `config/master.key` (32 random bytes hex, mode `0600` through `open_mode_os`) and `config/credentials.enc` (`credentials_save` with a fresh `secret_key_base`) — both only when absent (L1); then `blood pkg lock` (P94, through Task 8's child runner if merged, else a minimal runner in `source.blood` that Task 8 replaces); prints the next steps. A second `vein new` into the same folder without `--force` is refused, so the key is never regenerated.
- Workspace membership for `--vein-path DIR`: the target's absolute path is inside `DIR` and matches a member glob of `DIR/workspace.blood` (`*` one level, `**` any depth). `rev` from `git -C DIR rev-parse HEAD`, checked as 40 lowercase hex.
- `vein generate`: reads the app name from `package.blood`, the current UTC time as `YYYYMMDDhhmmss` for the version; `job|mailer|channel|authentication` answer P90; `resource`/`scaffold` get `api_only = true` when the app's `package.blood` has no `vein.view` dependency (P91).
- `about`: the `vein` version (`vein.gen.VEIN_VERSION`), the Blood toolchain pin, the Vein source of the app (`Git` url and pin, `Local`, or `Workspace`), the app name and database when run in an app.
- Every message names paths, never file contents or secrets.

- [ ] **Step 1: Failing tests** (under `std.sys.MemFs` where the file system is enough; the mode test on a real temporary folder): plan application all-or-nothing on a `Conflict`; `..`/absolute/backslash paths refused; `--force` overwrites; an anchor edit applied once; `vein new` into a non-empty folder refused with nothing written; `vein new --force` into a folder with a `config/master.key` keeps the key byte for byte (L1); `master.key` mode `0600` and 64 hex characters; the key text appears in no printed line; `--vein-tag` and `--vein-rev` together exit 2; `--vein-rev release` exits 2 with nothing written; source selection for no flag (`Source.default()`), a member folder (`Workspace`), a non-member folder (`Local`, rev from a recording runner).
- [ ] **Step 2: Implement; run until green. Step 3: Mutations:** drop the all-or-nothing check → the conflict test fails; write the key `0644` → the mode test fails; let `--force` replace the key → the L1 test fails. **Step 4: Gates; commit.**

```sh
git add -- apps/vein plans/wp/WP-2A-cli.md
git commit -m "feat(veincli): vein new, generate and about, applying plans all or nothing (WP-2A)"
```
