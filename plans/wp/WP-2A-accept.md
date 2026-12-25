# WP-2A-accept: the acceptance tool (wave 2b, Task 9)

Branch `w2b/wp-2a-accept`, cut from `wave-2b` at `b003f00`.

## Read

The Task 9 brief (plan header, rulings P85, P86, P93 to P95), `plans/wp/briefs/WP-2A-accept-brief.md`,
`AGENTS.md`, `plans/wp/briefs/COMMON.md`, design 9.16, contracts 1, 12 and 24, and the notes
`WP-2A-cli.md`, `WP-2A-build.md`, `WP-2A-app.md`, `WP-2A-api.md`, `WP-2A-scaffold.md`.

## Rulings

Ruling: W2B-6 (lead) — `vein check` runs `blood check <app folder>` and `blood lint <app folder>`, and `vein test` runs `blood test <app folder> ARGS...` unless ARGS already name a target (a word that is neither a flag nor the value of a `blood test` flag that takes one) — inside a Blood workspace (`examples/blog`) a bare `blood check`/`lint`/`test` covers every member — cost if wrong: a `blood test` flag that takes a value and is missing from `VALUE_FLAGS` makes its value look like a target, so the folder is not added and the run covers the workspace again.
