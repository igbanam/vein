# WP-38a: the `vein` command's dev loop, assets, credentials and CI (wave 3, Task 10)

Branch `w3/wp-38a`, cut from `wave-3` at 5f5d0ea. Brief `plans/wp/briefs/WP-38a-brief.md`; plan
text Task 10 of the wave 3 plan, with PF-0, PF-18 and PF-19.

## Read

`AGENTS.md`; `plans/wp/briefs/COMMON.md` (Wave 3 conventions); the brief; the WP-38 STATUS row;
ledger "Wave 2b (lead)", "WP-2A-cli", "WP-2A-build", H20, W2D-5, "Wave 3 (lead)" (W3-12, PF-0,
PF-18, PF-19); design 9.1, 9.16; contracts 1, 11 (W3-12); work-packages WP-38 and S9/P39.

## Scope

- `apps/vein`: new `dev_cmd.blood`, `watch.blood`, `assets_cmd.blood`, `credentials_cmd.blood`,
  `ci_cmd.blood` (tests beside each); modified `audit.blood` (the W3-12 warning),
  `blood_child.blood` (environment scrub), `new_cmd.blood` (offline lock), `check_cmd.blood`,
  `cli.blood`, `main.blood`, `db_cmd.blood`.
- Handed over (W3-2): `pkg/vein/credentials.blood` (WP-17's `.tmp` hand-off) and
  `pkg/vein/assets/build.blood` (W2-40's `.tmp` and mode doc).

## Rulings

(Filled as the work goes; each `Ruling: what — why — cost if wrong`.)

## P39 (dev loop measurement)

(Recorded at the end, with the machine load beside the numbers, PF-19.)
