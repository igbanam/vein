# Vein: agent guide

Vein is a Rails-like web framework written in Blood. Read this file first, then follow the route.

## Route

- `docs/design/2026-12-24-vein-design.md`: the design. It is the authority.
- `docs/design/2026-12-24-vein-contracts.md`: package seams. Section 1 is the dependency graph
  and capability ceilings.
- `docs/design/2026-12-24-vein-work-packages.md`: how the work is cut, owned and merged.
- `plans/`: the wave plans and their bookkeeping (`plans/STATUS.md`, `plans/wp/`).
- The Blood skill: `skills/blood/SKILL.md` in the Blood checkout. That checkout may be on
  another commit than the pinned toolchain; check any API with `blood show` or `blood map`
  inside this workspace.

## Workflow

- Inner loop: `blood test <path>` on the files you touch.
- Once at the end: `blood check`, `blood lint`, `blood run vein_check.main`.
- `blood lint` with no arguments also reports advice inside fetched first-party packages; our
  own code must lint clean with `blood lint pkg apps tools examples`.

## Branches

- The base branch is `release`. Each wave has a trunk branch cut from `release`; a wave merges into
  `release` (`--no-ff`) after its checkpoint. Versions are released as tags on `release`. There is no `main`.
- Remove a worktree, and delete its branch, as soon as its work has been reviewed and accepted into
  the release line; never keep vetted worktrees around.

## Invariants

- Toolchain pin is exactly `0.0.25`. Check any upstream API with `blood show` or `blood map` inside a project pinned to it; the Blood checkout on this machine is on another commit and is not the reference.
- Dependencies: only `std`, the approved first-party packages in design 5, and the vendored Turbo, Stimulus and Lexxy builds. No `.Git` source, no `ffi`, no `allow_ffi`, no `unsafe`.
- JavaScript: besides vendored Turbo, Stimulus and Lexxy (owner, 2026-12-30, E1 to E3; W5-2), only the three Vein-authored scripts `pkg/vein/cable/js/vein_cable.js`, `pkg/vein/storage/js/vein_upload.js` and `pkg/vein/richtext/js/vein_editor_upload.js` (owner, W3-22 and E3; design 5): one ES2017 module each, no dependencies, no build step, no JavaScript tool, each listed in its folder's `SHA256SUMS`. `blood run vein_check.main` enforces the place, the style (W3-27), the protocol (W3-30, W5-13) and the budgets (8 KiB, 6 KiB, 6 KiB). After changing one, update its `SHA256SUMS`, re-embed it in `pkg/vein/gen/generators/scripts/` and copy it to `examples/blog/assets/vein/`.
- Every item is `pub` or `priv`. Layers are named `Service.Impl` in the service's own package. A separate adapter package (one that Vein apps fetch) names its layer after the service in its own namespace: `vein.cache.db.Store`, like `sql.sqlite.Memory`. A package never declares anything outside its own name or its name's sub-namespaces; Blood refuses that in fetched packages. One `Error` enum per package. No `util`, `helpers` or `misc` folders. Tests are sentences in `*_tests.blood` beside the source.
- The site (`site/`; how to maintain it: `docs/website.md`) is Vein's marketing and its documentation, and `README.md` is its front page (owner, 2026-12-27). They do two jobs at once and neither may crowd out the other: they say truthfully what is in Vein today, and they sell the promise of what Vein is being built to be: what will be possible, and how people could use it (the owner's brand brief and the site's design, named in `docs/website.md`). What is planned is described in the future tense and marked with its status word; it is never shown as available, and never cut just because it is not built yet. A branch that adds, changes or removes something a user sees updates the site and the README in the same branch. A wave's exit runs "Recording progress when a wave lands" in `docs/website.md` and checks that the install recipe (README and `site/docs/installation/`) names the version being released.
- The dependency graph and capability ceilings are exactly the table in contracts 1.
- Tooling is written in Blood. The only shell in this plan is commands a person types.
- No trap reachable from request data: no `v[i]` or unchecked arithmetic on values that come from a request.
- All paths are relative to the repository root. The repository folder is `vein` (renamed from `blood-rails` on 2026-12-25, design D9); nothing here depends on its name.
- Commit by explicit paths. Never `git add -A`, never push.
- Stop and ask the owner before anything that changes the approved dependency list or an owner decision (design 5, D1 to D12).
- **Pending rule** (used from Task 6 on): a function or operation whose real body belongs to a later work package has the comment `// pending: WP-nn` directly above it and the body `assert false` followed by a value of its return type. A deriver that is pending returns `std.meta.DerivePlan.Refuse { field: "", reason: "pending: WP-nn" }`. A layer that is pending is not declared at all.

## Models

- Implementers: a strong model.
- Reviewers: a cheap model.
- At most three strong-model sessions at once.
