# Upgrade work package brief (template)

The lead copies this file to `plans/wp/briefs/UPGRADE-<version>-<package>.md` for each package a
Blood upgrade touches (step 5 of `docs/upgrading-blood.md`), fills in every `<...>`, and deletes
what does not apply. `COMMON.md` holds the mechanics every work package shares; where they differ,
this brief's lead rulings win.

## Header

- Upgrade: Blood `<old>` to `<new>`. Survey: `plans/upstream/<old>-<new>/survey.md`.
- Package: `<vein.package>`, folder `<pkg/vein/...>`. Owning WP: `<WP-nn>` (the owner `impact`
  prints for this package's line, from `plans/wp_map.yml`).
- Branch and worktree: `upgrade-<new>/<package>`, `../blood-rails-upgrade-<package>`.
- Toolchain for this work: `<new>`. Branch from the lead's upgrade branch, where `workspace.blood`
  already pins `<new>` and `blood pkg update` has run; the trunk stays on `<old>` until step 6.

## Read first

1. `docs/upgrading-blood.md` (the procedure and how to read the report).
2. The survey's `survey.md`, the findings listed below in full.
3. The design and contracts sections the lead updated for this upgrade (step 4): `<sections>`.
4. The contracts section of this package: `<contracts N>`.
5. Upstream's release notes summary for `<old>` to `<new>` (step 2), the entries that name a
   symbol this package uses.
6. `COMMON.md`, the Blood skill, `blood guide` topics listed under Convention below.

## Findings assigned to this package

Copy each finding `impact` lists on this package's line, with the lead's decision. Findings on the
`Unrouted` line belong to no package until the lead assigns one here.

| # | Class | Subject | Before | After | Decision |
|---|---|---|---|---|---|
| 1 | `<Break>` | `<std.sync.Mutex.with_try>` | `<old signature>` | `<(absent)>` | Fix: `<what to use instead>` |
| 2 | `<FactFlipped>` | `<F18 sealed_field_read>` | | | Ruling `<ledger line>`: `<what changes>` |
| 3 | `<StandInOvertaken>` | `<static files>` | | `<http.serve_file>` | Delete `<path>`; use `<upstream name>` |

Rules for the implementer:

- Fix every `Break`, `Capability` and `Convention` finding listed. No ruling is needed.
- Apply each `FactFlipped` and `StandInOvertaken` decision exactly as the lead wrote it. If it
  cannot work, stop and report; do not choose another.
- A stand-in that upstream now covers is deleted in this package, not kept beside the upstream
  version, unless the decision says why it stays.
- Anything that would change a D-numbered decision, the approved dependency list, or a seam
  another package depends on: stop and report to the lead.

## Paths owned

- `<pkg/vein/...>` and its tests.
- Nothing else. The tables, probes, design and contracts were updated by the lead in step 4;
  ask the lead if one is still wrong.

## Gates

From the worktree, pinned to `<new>`:

| # | Gate | Command |
|---|---|---|
| 1 | Package tests | `blood test <pkg/vein/...>/` |
| 2 | Types, ownership, lints | `blood check <pkg/vein/...>/ && blood lint <pkg/vein/...>/` |
| 3 | Dependency graph and capability rules | `blood run vein_check.main -- <pkg/vein/...>` |
| 4 | Parsers (if this package parses untrusted input) | `blood test --fuzz 60s -k fuzz <pkg/vein/...>/` |
| 6 | Example app | `blood test examples/blog/` |
| U | The survey's failures for this package are gone | The `Break` lines naming this package from the workspace runs no longer appear in `blood check`, `blood lint pkg apps tools examples`, `blood test` |

A gate that cannot run is reported blocked with the reason, never skipped.

## Report shape

`status, head commit, gate results (1-4, 6, U), findings fixed (n/m) with one line each,
stand-ins deleted, rulings applied, anything stopped on and why, open concerns`. Add the
findings and any ruling to `plans/wp/ledger.md` under `## Upgrade <new>: <package>`.

## Lead's checklist for this package

- [ ] Every finding on this package's `impact` line is in the table above with a decision.
- [ ] Every finding on the `Unrouted` line is assigned to a package's brief, ruled in the ledger,
      or recorded as needing no change.
- [ ] Every C-numbered ruling is written in the ledger before the brief goes out.
- [ ] No D-numbered or dependency-list question is open for this package.
- [ ] Step 4 is merged, so the implementer reads the updated design and tables.
- [ ] Review: the reviewer gets this brief, the survey lines, and the diff.
- [ ] After merge, gate U holds on the trunk: the workspace-run `Break` lines naming this
      package (`<package> (blood check|lint|test)`) no longer appear when `blood check`,
      `blood lint pkg apps tools examples` and `blood test` run under `<new>`. Signature `Break`
      findings stay in a re-run survey from `<old>` (the old signature is still the old one);
      they are cleared by re-recording the baseline under `<new>` in step 7.
- [ ] If this package now uses an upstream symbol Vein did not track, it is in contracts 25,
      `symbols()` and the inventory, and the pinned baseline is re-recorded at merge (ruling P48;
      `docs/upgrading-blood.md`, "Keep the pinned baseline current").
