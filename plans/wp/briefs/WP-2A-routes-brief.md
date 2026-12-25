# WP-2A-routes brief: Task 2: the route table (WP-2A)

Branch `w2b/wp-2a-routes`, worktree `../vein.worktrees/wp-2a-routes`, cut from `wave-2b` (trunk `wave-2b`, prefix `w2b`). Merged into `wave-2b` with `--no-ff` by the lead. Starts after Task 1 (WP-2A-open) has merged. Slot 2: Task 2 → Task 4 → Task 9.

The task text below is Task 2 of the plan `docs/superpowers/plans/2026-12-25-vein-wave-2b.md` (untracked; this brief carries what you need). Mechanics are in `plans/wp/briefs/COMMON.md` (the wave 2b conventions at the end).

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2b conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: sections 9.8, 9.16 (`vein routes [--openapi]`), 9.18 (API-only apps), and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: sections 2 (`RoutesArgs`, P84) and 12 (`vein.web`); section 1 for the dependency graph.
4. The WP-2A row of `plans/STATUS.md` (no hand-off on it is this task's).
5. Upstream: `blood show --sig http.ApiContract`, `http.ApiContract.openapi`, `http.openapi`, and the endpoint type the contract holds, at 0.0.22 inside the workspace.
6. Your note `plans/wp/WP-2A-routes.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Scope

`pkg/vein/web/routes.blood` (new) and `routes_tests.blood`; contracts 12 (the two functions). Nothing else. `vein.web` already depends on `http`; no manifest change.

## Rulings that touch this task

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P84 | Contracts 2: `Command.Routes` is `Routes(RoutesArgs)` with `pub struct RoutesArgs { pub openapi: bool = false }` (`routes --openapi`). Done in Task 1. | Design 9.18 needs `vein routes --openapi`. | One kernel type. |
| P90 | WP-2A is cut in nine tasks; this is `routes`. | The WP-2A row's scope. | None. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam other than the two functions this task adds to contracts 12; edit files with the edit tool; tests are sentences, one assert per fact, written first and watched failing; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

## Named risks

1. Ordering: endpoints given out of order must come out sorted by path, then method, deterministically (the generated `main` prints this; tests in generated apps may compare it).
2. A path parameter or a path with characters that need escaping in JSON: `routes_openapi` must return the JSON `http.ApiContract.openapi` produces, not hand-built JSON.
3. Upstream symbols newly named (`http.ApiContract.openapi`, `http.openapi`, endpoint accessors) must be listed in the report (COMMON.md).

---

## The task

### Task 2: The route table (WP-2A-routes)

**Files:** `pkg/vein/web/routes.blood` (new) and `routes_tests.blood`; contracts 12.

**Interfaces:**
- Produces, in `vein.web` (which already depends on `http`): `pub fn routes_text(contract: http.ApiContract) -> str` (one line per endpoint, `METHOD  PATH  service.op`, sorted by path then method) and `pub fn routes_openapi(contract: http.ApiContract, title: str, version: str) -> str` (the JSON `http.ApiContract.openapi` produces). The generated `main` (Task 3) calls them for `routes`.

- [ ] **Step 1: Failing tests:** `routes_text` of a two-endpoint contract equals a fixed two-line text; endpoints given out of order come out sorted; `routes_openapi` contains `"openapi"` and both paths.
- [ ] **Step 2: Implement; run until green. Step 3: Gates 1–3, 6; commit.**

```sh
git add -- pkg/vein/web/routes.blood pkg/vein/web/routes_tests.blood docs/design/2026-12-24-vein-contracts.md plans/wp/WP-2A-routes.md
git commit -m "feat(vein.web): the route table and OpenAPI text for vein routes (WP-2A)"
```
