# HANDOVER — Vein (append-only; newest at the bottom)

One bold-dated paragraph per event. Name heads, session ids, numbers, decisions.

**2026-12-24 (lead): day 0.** Design approved; wave 0 started on Blood 0.0.22; repository initialised; trunk branch `wave-0`.

## 2026-12-24 — wave 0 complete

- Merged on `wave-0`: workspace and package skeletons, vein-check, vendored Turbo 8.0.23 and Stimulus 3.2.2 (owner approved), 29 kept probes and the probe runner, language spikes S5–S11, the contract freeze of every package (seven parts), the walking skeleton (examples/blog), runtime spikes S3, S4, S6b, S9, and the upstream tool (tables, baseline 0.0.22, survey, impact, the 0.0.19→0.0.22 rehearsal).
- Trunk green at `ecdd299`: 172/172 tests, lint 0, vein-check 0, pending 278, probes match.
- `blood update`: 0.0.22 is current; no upgrade.
- Design changes made by wave 0 (in the specs and the ledger): the server root is an `http.Exchange` (S4); request state uses one layer per service over a shared visit (P31); a bundle cannot hold a parameterised layer, so tests list their layers (S6a); `sql.Table` cannot hold `std.time.Timestamp` (P32); markup and record failures bridge as designed (F15, F16).
- Waiting for the owner's go-ahead for wave 1 (D8).
