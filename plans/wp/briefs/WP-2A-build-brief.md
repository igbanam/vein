# WP-2A-build brief: Task 8: the `vein` command, build pipeline (WP-2A)

Branch `w2b/wp-2a-build`, worktree `../vein.worktrees/wp-2a-build`, cut from `wave-2b` (trunk `wave-2b`, prefix `w2b`). Merged into `wave-2b` with `--no-ff` by the lead. Starts after Task 7 (WP-2A-cli) has merged. Slot 3: Task 7 → Task 8. A second, security-focused reviewer reviews this task (process spawning, environment).

The task text below is Task 8 of the plan `docs/superpowers/plans/2026-12-25-vein-wave-2b.md` (untracked; this brief carries what you need). Mechanics are in `plans/wp/briefs/COMMON.md` (the wave 2b conventions at the end).

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2b conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: sections 9.4 (templates, the view audit), 9.9 (`vein.assets`), 9.16 (`views build`, `build`, `check`, `test`, `db`, `routes`).
3. `docs/design/2026-12-24-vein-contracts.md`: sections 5 (`vein.html` audit, `Builder.lit`), 15 (`vein.assets.build`, `embed_source`), 22, 23 (anchors), 27 (`vein.template.compile`, `locate`, `digest`).
4. Task 7's `apps/vein/` and its note `plans/wp/WP-2A-cli.md` (the minimal runner this task replaces).
5. Upstream: `blood show --sig std.sys.Process.run`, `std.sys.Command`, `std.sys.Output`, `std.sys.Env.vars` at 0.0.22.
6. Your note `plans/wp/WP-2A-build.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Scope

`apps/vein/` only: `views_cmd.blood`, `build_cmd.blood`, `check_cmd.blood`, `test_cmd.blood`, `db_cmd.blood`, `routes_cmd.blood`, `blood_child.blood`, tests beside them; Task 7's `blood pkg lock` and `git rev-parse` calls move onto the new runner.

## Hand-offs this task owns (from the WP-2A row of `plans/STATUS.md` and STATE section 7)

- P61 / WP-12: `vein check` flags `Builder.lit`, `begin` and `finish` (and `raw_trusted`) outside `gen/` and `vein.*`.
- WP-1B: `vein views build` calls `vein.template.compile` and `locate`.
- WP-1A: a literal disallowed scheme followed by a hole is reported by the view audit in `vein check`.
- Wave 2a parked minor (W2-40), for awareness only — it is `vein.assets`'s, not yours: `vein.assets.build` leaves a `.tmp` when `close` fails and an existing file's mode is replaced with 0644. If `vein build` meets it, report it to the lead; do not patch the package.

## Rulings that touch this task

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P86 | The child environment is the inherited one plus `BLOOD_PKG_ALLOW_LOCAL=1` exactly when the app's `package.blood` has a `file://` source (`Local`), with one printed line; otherwise it equals the parent's (an `https://github.com/...` source gets the parent's). | Upstream allows `file://` only under it. | A contributor by hand sees a lock error. |
| P88 | `examples/blog` commits `gen/`; the generated freshness test reads `gen/views/digests.blood`, which `views build` writes. | Gate 6 runs with plain `blood`. | `gen/` diffs in reviews. |
| P92 | No data folder: nothing is read from beside the binary. | Self-contained `vein`. | None. |
| P93 | Commands run inside `veincli.run`'s `needs`. | The seam. | None. |

Global Constraints of the wave plan apply (COMMON.md, wave 2b): no trap reachable from a template, a file the tool reads or a `blood` diagnostic line; never print the environment; a nonzero child exit is reported with the command name and exit status only.

## Named risks

1. The environment leaking into an error or a log line (it may hold `VEIN_MASTER_KEY`; WP-32's hand-off about scrubbing it from child environments is noted for later).
2. `std.sys.Command.env` replaces the whole environment: copy the parent's (`std.sys.Env.vars()`) and add one variable; never set it to only the one variable.
3. Diagnostic rewriting: a malformed or hostile `blood` output line (no line number, a huge number, a path outside `gen/views/`) must not trap; unknown lines pass through unchanged.
4. `check` runs every step and exits 1 when any failed (it does not stop at the first).
5. `views build` removes nothing; a template error prints `path:line: message` and exits 1.

---

## The task

### Task 8: The `vein` command, build pipeline (WP-2A-build)

**Files:** `apps/vein/views_cmd.blood`, `build_cmd.blood`, `check_cmd.blood`, `test_cmd.blood`, `db_cmd.blood`, `routes_cmd.blood`, `blood_child.blood` (running `blood`, `git` and the app binary), tests.

**Decisions:**
- `views build`: reads every file under `app/views/` ending `.html.vein`, `.text.vein`, `.md.vein`; `vein.template.compile(app, sources)`; writes each unit's `blood` and `map` under `gen/views/`; removes nothing; writes a `gen/views/digests.blood` constant table read by the generated freshness test (Task 3/6 tests reference it). A template error prints `path:line: message` and exits 1.
- `build [--embed]`: `views build`; `vein.assets.build("assets", "public", "config/importmap.toml")` (full apps); with `--embed`, `embed_source` into `gen/assets.blood`; then `blood build <app>.main --release -o <app>` with P86's environment.
- `check`: `views build`; `blood check`; `blood lint` (0 findings required); the view audit (`vein.html.audit` over each template's chunks, through `vein.template`); the anchor check (each contracts 23 anchor present exactly once in its file); `<app> db check` through the built binary when a database file exists; diagnostics from `blood` whose path is under `gen/views/` are rewritten to the template path and line with `vein.template.locate`. Exit 1 when any step fails, after running every step.
- `test [ARGS]`: `views build`, then `blood test` with `ARGS`, P86 environment.
- `db SUB` and `routes [--openapi]`: build the app if the binary is older than any source, then run `<app> db SUB` / `<app> routes [--openapi]`, passing stdout and stderr through.
- Child processes: `std.sys.Process.run` with `env` = the inherited environment plus `BLOOD_PKG_ALLOW_LOCAL=1` when P86 applies (copy `std.sys.Env.vars()`), output streamed, a timeout of 30 minutes for builds; a nonzero exit is reported with the command name and exit status, never with the environment. Task 7's `blood pkg lock` and `git rev-parse` move onto this runner.

- [ ] **Step 1: Failing tests:** `views build` over a fixture folder writes `gen/views/posts.blood` and `.map` and the digests table; a template with an unclosed tag prints `posts/show.html.vein:3:` and exits 1; a `blood` diagnostic line `gen/views/posts.blood:41:5: ...` is rewritten through a fixture map to `app/views/posts/show.html.vein:7: ...`; the anchor check reports a missing `// vein:mounts`; the child environment contains `BLOOD_PKG_ALLOW_LOCAL=1` exactly when the manifest has a `file://` source and otherwise equals the parent's (a `https://github.com/...` source gets the parent's). Process-spawning paths are tested through a small injected runner (a private service with a recording layer), not by running `blood`.
- [ ] **Step 2: Implement; run until green. Step 3: Gates; commit.**

```sh
git add -- apps/vein plans/wp/WP-2A-build.md
git commit -m "feat(veincli): views build, build, check, test, db and routes through one child runner (WP-2A)"
```
