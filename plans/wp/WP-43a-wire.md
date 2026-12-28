# WP-43a-wire (wave 4 Task 7b): clean-up and retention wired into generated apps

Branch `w4/wp-43a-wire`, worktree `../vein.worktrees/w4-wp-43a-wire`, base 0061cdd (trunk
`wave-4`). Brief: `plans/wp/briefs/WP-43a-brief.md`, addenda 3 and 4 (the later wins); the plan's
Task 7 Step 8; ledger "Wave 4 (lead)", the entries of Tasks 8, 5 and 7.

## Read

`AGENTS.md`, `plans/wp/briefs/COMMON.md`, the brief and its four addenda, the ledger's Task 8,
Task 5 and Task 7 entries and the rulings they name (L-sweep-continue, L-sweep-lock,
L-sweep-cursor, L-grace-floor, L-pending-age, L-worker-store, L-job-arm, L-recurring-anchor,
L-setting-typo, L-cable-config, 43a-example-new-file), contracts 18 (`ScheduleConfig`), 19, 20,
22, 23, 24 and 28.

Seams checked with `blood show --sig` at 0.0.25 in this worktree before any call was written:
`vein.storage.sweep_unattached(older_than, limit = 500, after = 0) -> Swept`,
`vein.storage.Swept { removed, kept, failed, last, examined }`,
`vein.storage.sweep_disk_tmp(root, older_than) -> Swept`, `vein.mailbox.sweep(config) -> u64`,
`vein.mailbox.expire_pending(config) -> u64`, `vein.cable.PubSub.DbWith(config)`,
`vein.cable.Config { retention }`, `vein.cable.pg.Config { channel, retention }`,
`vein.cable.pg.PubSub(config, pool)`, `vein.job.ScheduleConfig { poll, failed_retention,
runs_retention }`, `vein.job.schedule(tasks, config)`, `vein.job.perform_next`.

## Work

(Filled in as the work lands.)
