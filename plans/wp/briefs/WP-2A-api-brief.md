# WP-2A-api brief: Task 4: the app generator, `--api` (WP-2A)

Branch `w2b/wp-2a-api`, worktree `../vein.worktrees/wp-2a-api`, cut from `wave-2b` (trunk `wave-2b`, prefix `w2b`). Merged into `wave-2b` with `--no-ff` by the lead. Starts after Task 3 (WP-2A-app) has merged: it varies Task 3's files. Slot 2: Task 2 → Task 4 → Task 9.

The task text below is Task 4 of the plan `docs/superpowers/plans/2026-12-25-vein-wave-2b.md` (untracked; this brief carries what you need). Mechanics are in `plans/wp/briefs/COMMON.md` (the wave 2b conventions at the end).

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2b conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: sections 9.18 (API-only apps; D12), 6.5, 7, 9.8, 9.16.
3. `docs/design/2026-12-24-vein-contracts.md`: sections 12 (`vein.web` config: `sessions`, `json_errors`, `cors`), 22, 23.
4. Task 3's generator under `pkg/vein/gen/generators/app/` and its note `plans/wp/WP-2A-app.md`.
5. Task 2's `vein.web.routes_openapi` (for `/openapi.json`).
6. Your note `plans/wp/WP-2A-api.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Scope

`pkg/vein/gen/generators/app/api.blood` (or variants inside the Task 3 files) and tests beside them. `examples/zzapp/` only as a scratch compile proof, deleted before committing.

## Hand-offs this task owns

- WP-03b (reference app): no collapsed `catch` blocks, no duplicated error-page constants in tests, no bare master key — the same rules as Task 3 apply to the `--api` variant of `main` and the tests.
- Wave 2a final review (W2-32): the `--api` `Site.Web` calls `finish_early` too.

## Rulings that touch this task

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P85 | Sources and grants as in Task 3. An `--api` app's direct deps differ (no `vein.view`, `vein.assets`), so its grants differ: compute them with `grants_for`, never copy the full app's. | Vein is fetched from GitHub. | A lock failure. |
| P87 | `grants_for(direct deps in manifest order)`. | One source of truth. | Two tables kept equal by a test. |
| P91 | `resource` and `scaffold` take `api_only`; the `vein` tool passes `true` when the app's `package.blood` has no `vein.view` dependency. This task's manifest therefore must not name `vein.view`. | The pure generator cannot read the app. | One parameter on two functions. |
| P92 | No Turbo, Stimulus, import map or assets in an `--api` app. | Design 9.18. | None. |

Global Constraints of the wave plan apply (COMMON.md, wave 2b).

## Named risks

1. `/openapi.json` reachable in production: it must be mounted behind a development check, and a test must show it is absent otherwise.
2. CSRF or sessions left on by default in an API app, or `cors` open to every origin: allowed origins are commented out, not `*`.
3. Errors answered as HTML: `json_errors = true`; a missing path answers JSON.
4. Grants copied from the full app instead of derived.

---

## The task

### Task 4: The app generator, `--api` (WP-2A-api)

**Files:** `pkg/vein/gen/generators/app/api.blood` (or variants inside the Task 3 files), tests beside them.

**Decisions (design 9.18):** no views, layouts, templates, assets, import map or Turbo; `vein.view`, `vein.assets` are not dependencies; sessions, flash and CSRF off (`config.sessions = false`); `cors` on in `config/app.toml` with commented allowed origins; errors always JSON (`json_errors = true`); `/openapi.json` served in development from the contract; `home` answers JSON `{"name": "<app>"}`; tests assert JSON bodies; `public/` keeps `robots.txt` only.

- [ ] **Step 1: Failing tests:** the `--api` file list (no `app/views/`, no `assets/`, no `config/importmap.toml`); `package.blood` lacks `vein.view` and `vein.assets`; `app.toml` sets `sessions = false`, `json_errors = true` and has a `[default.cors]` table; `site.blood` mounts `/openapi.json` behind a development check.
- [ ] **Step 2: Implement; run until green. Step 3: compile proof as in Task 3 for an `--api` app. Step 4: gates; commit.**

```sh
git add -- pkg/vein/gen/generators plans/wp/WP-2A-api.md
git commit -m "feat(vein.gen): the --api app generator (WP-2A)"
```
