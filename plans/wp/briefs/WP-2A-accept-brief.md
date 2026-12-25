# WP-2A-accept brief: Task 9: the acceptance tool (WP-2A)

Branch `w2b/wp-2a-accept`, worktree `../vein.worktrees/wp-2a-accept`, cut from `wave-2b` (trunk `wave-2b`, prefix `w2b`). Merged into `wave-2b` with `--no-ff` by the lead. Starts after Tasks 6 (WP-2A-scaffold) and 8 (WP-2A-build) have merged. Slot 2: Task 2 → Task 4 → Task 9.

The task text below is Task 9 of the plan `docs/superpowers/plans/2026-12-25-vein-wave-2b.md` (untracked; this brief carries what you need). Mechanics are in `plans/wp/briefs/COMMON.md` (the wave 2b conventions at the end).

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2b conventions at the end; gate 8).
2. `docs/design/2026-12-24-vein-design.md`: sections 9.16 (the acceptance tool and its two modes; where an app finds Vein), 9.17, 9.18, 10.4 (`SIGTERM`, drain).
3. `docs/design/2026-12-24-vein-contracts.md`: sections 1 (a row for the tool if it needs one), 12 (`vein.web.serve`, the `listening` record), 22.
4. `apps/vein/` after Tasks 7 and 8; their notes.
5. `plans/upstream.md`, "Facts: an app outside any workspace fetching Vein from GitHub (F-P85)".
6. Your note `plans/wp/WP-2A-accept.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Scope

`tools/vein-accept/` (new: `package.blood`, `main.blood`, `steps.blood`, tests); `tools/vein-check/table.blood` row and contracts 1 row for the tool only if `vein-check` requires one (tools are held to the approved list only, `rules.blood`). A failure inside a package or `apps/vein` is reported to the lead with a reproduction, never patched here.

## Hand-offs this task owns (from STATE section 7 and the WP-2A row)

- Wave 2b acceptance is the first run of `Wire.Tcp` and the real SMTP transport (P71). A generated app has no mailer in wave 2b (P90), so SMTP is not exercised: record it as not reached, with the reason. PostgreSQL statements stay WP-3A's.
- Task 1 / Task 3 open question: the grants a generated app needs for its `test_deps` (`vein.testing` reaches `sql.sqlite`, `vein.job`, `vein.mail`) were never locked; the default mode's `Local` app is the first `blood pkg lock` of a full generated manifest — if it fails on a grant, report it with the printed `blood` message.

## Rulings that touch this task

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P95 | Two modes. Default (gate 8, run by the trunk verifier): the flow with `--vein-path <workspace>` from a temporary folder outside the workspace (`Local` source; committed `HEAD`). `--published (--vein-rev SHA \| --vein-tag TAG)`: the same flow with the default `Git` source on GitHub (network); the owner runs it after pushing, at the wave checkpoint; agents record it as blocked until then. | Agents never push. | Gate 8 does not cover GitHub fetching; the checkpoint run does. |
| P86 | The `Local` app needs `BLOOD_PKG_ALLOW_LOCAL=1` on `blood` children; the `vein` tool sets it (Task 8), not this tool. | Upstream rule. | None. |
| P94 | `vein new` runs `blood pkg lock`. | An unlocked app does not build. | One manual lock. |
| P93 | Build `vein` the way a user does where possible: from `apps/vein` inside the workspace (`blood build veincli.main`), into a temporary folder. | `veincli.main` provides `Host` as a root. | None. |

Global Constraints of the wave plan apply (COMMON.md, wave 2b). The tool is the one place a real (loopback) port is opened; it binds only `127.0.0.1`.

## Named risks

1. A step that hangs (server never answers, never exits): every child has a timeout; the server is killed if it outlives the drain time; the tool still exits nonzero.
2. Leftover processes or folders after a failure: the server is always signalled; temporary folders are named in the output so a person can inspect them.
3. Port selection races: port 0 with the bound port read from `serve`'s `listening` record if it reports it; otherwise bind-and-close, accepting a small race.
4. The environment or the master key printed in a step's output (print the child's stderr only on failure, and never the environment).
5. `--published` run by an agent: it needs the owner's push; record blocked, do not attempt.

---

## The task

### Task 9: The acceptance tool (WP-2A-accept)

**Files:** `tools/vein-accept/package.blood`, `main.blood`, `steps.blood`, tests; `tools/vein-check/table.blood` row and contracts 1 row for the tool if needed.

**Decisions (design 9.16, P95):** builds the `vein` binary from `apps/vein` into a temporary folder; in a fresh temporary folder outside the workspace runs `vein new blog` with the mode's source flags (default: `--vein-path <workspace>`; `--published`: `--vein-rev SHA` or `--vein-tag TAG` as given), `vein generate scaffold Post title:str body:str`, `vein db migrate`, `vein check`, `vein test`, `vein build`; starts `./blog serve --addr 127.0.0.1 --port P` where P is a free loopback port (port 0 with the bound port read from the `vein.web.serve` `listening` record if `serve` reports it; otherwise a port found free by binding and closing a socket first), requests `GET /posts` and `GET /up` with a plain TCP client or `http.call` over the socket, expects 200 and the scaffold's index heading, sends `SIGTERM` and expects exit 0 within the drain time; then the same for `vein new blogapi --api` with `GET /up`. Prints one line per step with its duration and stops at the first failure with the step's stderr. Exit 0 only when every step passed. The default mode is gate 8 (`blood run vein_accept.main`), run by the trunk verifier from now on.

- [ ] **Step 1: Failing test:** the step list and order for a dry run (`--plan`) equal the list above in both modes; `--published` without `--vein-rev`/`--vein-tag` is a usage error; a fake runner failing step 3 stops the run and exits 1.
- [ ] **Step 2: Implement. Step 3: Run it for real** (`blood run vein_accept.main`) on the merged trunk inside the worktree; record every step's output in the WP note; any failure in a package is reported to the lead with a reproduction, not patched in the tool. `--published` is recorded as blocked (needs the owner's push). **Step 4: Gates (8 included); commit.**

```sh
git add -- tools/vein-accept plans/wp/WP-2A-accept.md
git commit -m "feat(vein-accept): the acceptance tool, local and published modes (WP-2A)"
```
