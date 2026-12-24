# HANDOVER — Vein (append-only; newest at the bottom)

One bold-dated paragraph per event. Name heads, session ids, numbers, decisions.

**2026-12-24 (lead): day 0.** Design approved; wave 0 started on Blood 0.0.22; repository initialised; trunk branch `wave-0`.

## 2026-12-24 — wave 0 complete

- Merged on `wave-0`: workspace and package skeletons, vein-check, vendored Turbo 8.0.23 and Stimulus 3.2.2 (owner approved), 26 kept probes and the probe runner, language spikes S5–S11, the contract freeze of every package (seven parts), the walking skeleton (examples/blog), runtime spikes S3, S4, S6b, S9, and the upstream tool (tables, baseline 0.0.22, survey, impact, the 0.0.19→0.0.22 rehearsal).
- Trunk green at `ecdd299`: 172/172 tests, lint 0, vein-check 0, pending 278, probes match.
- `blood update`: 0.0.22 is current; no upgrade.
- Design changes made by wave 0 (in the specs and the ledger): the server root is an `http.Exchange` (S4); request state uses one layer per service over a shared visit (P31); a bundle cannot hold a parameterised layer, so tests list their layers (S6a); `sql.Table` cannot hold `std.time.Timestamp` (P32); markup and record failures bridge as designed (F15, F16).
- Waiting for the owner's go-ahead for wave 1 (D8).

## 2026-12-24 — final whole-branch review and fix wave

- Final review in three parts (seams, tooling, spikes): all "Yes with fixes"; one Critical (stale baseline) and 17 Important findings.
- Fix wave in three parallel areas, merged at `02f4aec`:
  - F1, product: `MasterKey.from_secret`/`seal`/`open` and kernel `key_ring` (P44, P54); `Tag.as_str` (P45); pending owners corrected; frozen files moved into the subfolders their WPs own (P46); `vein.record.Time` (P47); `Config.params` (P50); stale design passages; CSRF answers 422 (P52); S9 owner WP-38 (P53); spike READMEs.
  - F2, upstream tool: baseline re-recorded and guarded; pinned toolchain by default; grant refusals become Capability findings; changed refusal reasons and new first-party packages reported.
  - F3, gate: capability ceilings, workspace grants, keyed `std.hash`, mistyped scope exits 2, `verify` as a test dependency, OwnedTwice; COMMON.md upstream-symbol hand-off (P48).
- Trunk green at `02f4aec`: 239/239, lint 0, vein-check 0, pending 289, probes match (toolchain 0.0.22).
- Waiting for the owner's go-ahead for wave 1 (D8).

## 2026-12-24 — wave 0 checkpoint passed

- Owner: go-ahead for wave 1; wave 0 design changes confirmed.
- Owner: the base branch is `release` (versions are tags); `main` dropped. Wave 0 merged into `release` at `5981ff9` (239/239, lint 0, vein-check 0).
- Owner: worktrees are removed as soon as their work is accepted into the release line. All 24 wave 0 worktrees and their branches removed; `wave-0` deleted after merge.
