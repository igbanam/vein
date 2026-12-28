# WP-42b brief: Task 11: package READMEs and the skill (WP-42b)

Task 11 of wave 4 (`docs/superpowers/plans/2026-12-27-vein-wave-4.md`; its text is below). Branch `w4/wp-42b`, worktree `../vein.worktrees/wp-42b`, cut from `wave-4` (prefix `w4`). Merged `--no-ff` by the lead. Group E, after Task 9 (and so after every task that changes what a package does).

## Read first, in order

1. `AGENTS.md` (the invariant about the site and the README: what is planned is in the future tense and never shown as available) and `plans/wp/briefs/COMMON.md` ("Wave 4 conventions").
2. This brief.
3. Your rows in `plans/STATUS.md`: WP-42b, and the design row WP-42.
4. `plans/wp/ledger.md`: "Wave 4 (lead)": W4-2, W4-26, W4-27, W4-29, W4-30.
5. `docs/website.md` (the sample rule Task 4 added, and how to run its test).
6. `docs/design/2026-12-24-vein-design.md`: 6.4, 9.3, 10.2, 10.3 (the retention table), 11.2 (definition of done for a package); `docs/design/2026-12-24-vein-contracts.md`: each package's section, as you write its README.
7. The notes of the tasks before you, for what they measured: `plans/wp/WP-3A.md` (the claim, the cable on a real server), `WP-40.md`, `WP-41.md`, `WP-43a.md`, `WP-43b.md`, `WP-43c.md`.
8. Your note `plans/wp/WP-42b.md`: create it in your first commit. Do not edit the ledger, STATUS or STATE.

## The task (the plan's text)

**Files:** `README.md` in every package folder under `pkg/` and `apps/`, and in `tools/vein-*`, `skills/vein/SKILL.md`, `tools/vein-check/docs_tests.blood` (the headings test), `pkg/vein/gen/generators/app/deploy_files.blood` (one line of `AGENTS_TEXT`), `plans/wp/WP-42b.md`.

- **Step 1:** the test "every package has a README with the headings" (W4-29), failing for the 29 that lack one.
- **Step 2:** the READMEs, each from the package's `///` docs, its contracts section and its work package's note: purpose, seams, exact guarantees (delivery, ordering, consistency; never a label), limits, and for every store of the retention table its setting, default and deletion path. `vein.crypto`: unaudited. `vein.job` and `vein.cable.pg`: what Task 6a measured, with design 9.10's D45 sentence rewritten to match. `vein.zone`: symlinked zone files are refused upstream, so alias names such as `UTC` may not load on Linux (WP-16's hand-off). `vein.storage`: a whole-file reply is counted only while it is built (31-residual). The two existing READMEs are brought to the shape.
- **Step 3:** `skills/vein/SKILL.md` (W4-30), every Blood sample under W4-26; a generated `AGENTS.md` names it.
- **Step 4:** gates 1, 2, 3. Commit.

## What is where today

- Counted at Task 1: 32 folders with a `package.blood` under `pkg/` and `apps/` (the plan says 31 and "the 29 that lack one"; it was written before the count: trust the test, and say the number it found). Two have a README: `pkg/vein/job/README.md` and `pkg/vein/storage/README.md`. Under `tools/`, the `vein-*` folders at Task 1 are `vein-accept`, `vein-check`, `vein-embed`, `vein-inventory`, `vein-upstream`; Tasks 6a and 12 add `vein-pg` and `vein-release`.
- The headings test is W4-29's: it holds every folder with a `package.blood` under `pkg/` and `apps/`. The task's file list also gives you a README in each `tools/vein-*`; whether the test holds those too is not ruled: write them, and say in your note which folders the test reads.
- `tools/vein-check/docs_tests.blood` is Task 4's file; you add the headings test to it.
- `pkg/vein/gen/generators/app/deploy_files.blood:39` is `AGENTS_TEXT`, the generated app's `AGENTS.md`: one line naming the skill's address at the app's Vein tag (W4-30). Task 6b held the generators before you; a golden test pins the text.
- Design 9.10's D45 sentence is `docs/design/2026-12-24-vein-design.md:1066` ("documented, untested on a server; restructured in WP-3A, ruling D45") and the job README's is `pkg/vein/job/README.md:32`. The README is yours; the design sentence goes under "Contract text for the lead" unless the dispatch gives you the file.
- `skills/vein` is WP-42's in `plans/wp_map.yml`; the folder does not exist yet.

## Rulings that bind this task (quoted)

- **W4-29**: Package READMEs: every folder with a `package.blood` under `pkg/` and `apps/` has a `README.md` with the headings `## Purpose`, `## Seams`, `## Guarantees`, `## Limits`, and `## Personal data` when the package stores any (design 10.2, 10.3, 11.2). `vein.crypto`'s states that its primitives are unaudited (design 9.3). A test in `tools/vein-check` holds the headings.
- **W4-30**: The skill: `skills/vein/SKILL.md`, at most 16 KiB, how an agent writes a Vein app (the commands, where things live, the rules that differ from Rails, the traps), its samples under W4-26. It is not embedded in the binary: a generated app's `AGENTS.md` names its address at the app's Vein tag.
- **W4-26**: Every Blood sample is a verbatim slice of code the gates compile. Each fenced `blood` block in `README.md`, a package README and the skill names its source: in Markdown it is a comment line `<!-- sample: <kind>:<where> -->` directly above the fence. Kinds: `repo:<path>`, `generated:<script>:<path>`, `unchecked:<reason>` (an illustration; the reason is required).
- **W4-27**: The slice rule: each line of the sample is found in the source in order; a sample line holding only `// ...` stands for any run of source lines; no other line may differ.
- **W4-2**: The guide is the site (owner). There is no `docs/guide`.

## Named risks you pin

- A README states exact guarantees, never a label (DS-1): which anomalies are prevented, per key or global, where a guarantee stops; a README that says "consistent" or "exactly once" without its scope is wrong.
- A README says only what is built at this commit: read the code, not the plan. What is not built is not in "Seams".
- "Personal data" names, for each store: what it holds, the setting, the default and the deletion path (the mailbox's messages, the cable's messages, blobs, sessions, the job tables, the cache).
- The skill is read by agents that will follow it literally: every command in it was run, every sample passes Task 4's test, and it stays under 16 KiB (pin the size in the test).

## STATUS items routed to this task

1. **From WP-16/WP-17 (STATUS row WP-42):** "symlinked zone files are refused upstream (alias names such as `UTC` on Linux; `Zones.System` now answers `UTC` itself)." Where: `pkg/vein/zone/` (its README, new). Step 2.
2. **STATE 7, 31-residual (WP-31):** "whole-file `Files` replies are counted only while built; bytes still being written to slow clients are bounded only by the server's connection limit." Where: `pkg/vein/storage/README.md`, contracts 19. Step 2.
3. **From Task 6a (D45):** design 9.10's sentence and `pkg/vein/job/README.md:32`, rewritten from `plans/wp/WP-3A.md` to what was measured. Step 2.
4. **Work-packages, the WP-42 row:** package READMEs and `skills/vein/SKILL.md`. Steps 1 to 3.

## Gates and report

Global Constraints as in COMMON.md "Wave 4 conventions". Gates 1, 2, 3 (`blood test tools/vein-check pkg/vein/gen`, `blood check`, `blood lint pkg apps tools examples`, `blood run vein_check.main`). Report as `impl-common.md` says, with: the number of READMEs written and the folders the test reads; every `unchecked` sample and its reason; the skill's size; "What users see" (the READMEs are what a user of a package reads; the generated `AGENTS.md` line); "Contract text for the lead" (design 9.10).

## Addendum 2 (lead, 2026-12-28; overrides the text above where they differ)

- Ruling L-sample-owner: a task whose change breaks a `repo:` or `generated:` sample on the site re-copies that sample's text on the page in its own branch (the sample text only, nothing else on the page) — why: the sample test is a gate on every branch — cost if wrong: site edits outside the lead's hands, limited to quoted code. `blood test tools/vein-check` is a gate on your branch.
- **What the documentation must say about a relay** (Task 2's security review; input for the READMEs and for the lead's site task, Task 13): the relay strips any incoming `X-Original-To` and prepends its own; an address is a name, not a credential; the relay's retries must be byte-stable (the same `Message-ID` on different bytes is a second message); the endpoint has no rate limit of its own; size and rate limits belong on the relay; a configured password over 756 bytes refuses every request (the password limit). The relay URL is `https://` or loopback. Also from Task 2: where an operator finds messages settled `unrouted`; and a relay that does not stamp `X-Original-To`: a sender-written `X-Original-To` is then the only routing recipient (`To` and `Cc` are not read, contracts 28), so the message routes on the sender's address, or nowhere when that header gives no address.
