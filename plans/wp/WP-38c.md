# WP-38c (wave 3 Task 15): the authentication generator; `vein.web.record` by hand-over

Branch `w3/wp-38c` from `wave-3` at c8a4410. Brief `plans/wp/briefs/WP-38c-brief.md`; plan text
Task 15. Read: AGENTS.md, COMMON.md (wave 3 conventions), the brief, STATUS WP-38, ledger wave 2b,
2d and "Wave 3 (lead)" (W3-2, PF-0, PF-22, Tasks 12 and 14), design 9.16, 9.18, 10.1, 9.3,
contracts 4, 12, 17, 22, 23, 24, `plans/wp/WP-38b.md`.

## Scope

- `pkg/vein/gen/generators/authentication.blood` and its tests: `vein.gen.authentication`.
- `pkg/vein/gen/generators/features.blood`: the `authentication` arm (the `channel` arm stays
  pending for Task 13).
- `apps/vein`: the `authentication` kind of `vein generate`.
- `pkg/vein/web/record/` (hand-over, W3-2): `reply` honours `json_errors`.

## Rulings

(Each as `Ruling: what — why — cost if wrong`; filled in as the work goes.)
