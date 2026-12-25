# WP-2A-blog brief: Task 10: the example app regenerated (WP-2A)

Branch `w2b/wp-2a-blog`, worktree `../vein.worktrees/wp-2a-blog`, cut from `wave-2b` (trunk `wave-2b`, prefix `w2b`). Merged into `wave-2b` with `--no-ff` by the lead. Starts after Tasks 2 to 9 have merged, alone.

The task text below is Task 10 of the plan `docs/superpowers/plans/2026-12-25-vein-wave-2b.md` (untracked; this brief carries what you need). Mechanics are in `plans/wp/briefs/COMMON.md` (the wave 2b conventions at the end).

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2b conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: sections 6.5, 7, 8, 9.16, 9.17.
3. `plans/wp/WP-03b.md` (the hand-written reference app, its acceptance tests and the hand run of its Step 3) and `examples/blog/` as it is now.
4. The notes of Tasks 3, 6, 7, 8, 9 (`plans/wp/WP-2A-app.md` … `WP-2A-accept.md`).
5. Your note `plans/wp/WP-2A-blog.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Scope

`examples/blog/` (replaced by generator output, plus `blog_extra_tests.blood`) and `plans/wp/WP-2A-blog.md`. The lead hands `examples/blog` over (wp_map note). `.gitignore` is lead-owned: P88 needs its `/examples/*/gen/` line changed so `examples/blog/gen/` can be committed — check that the lead has done it on the trunk before you start; if not, stop and report.

## Hand-offs this task owns

- WP-03b (reference app): the generated app replaces the hand-written skeleton; none of the WP-03b lapses (`sql.frag`, `fresh` ETag with a flash, private logger, bare master key, duplicated error-page constants, collapsed `catch`) may come back.
- P41 (open item): `serve --workers 2` is repeated in the hand run; connection spread is measured on Linux later (not here).

## Rulings that touch this task

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P88 | `examples/blog` commits its `gen/` folder; its generated freshness test fails when a template changes without `vein views build`. | Gate 6 runs with plain `blood`. | `gen/` diffs in reviews. |
| L1 | `vein new --force` into the existing `examples/blog` overwrites files whose contents differ, never deletes, and keeps an existing `config/master.key` and `config/credentials.enc`. | Regeneration in place must not regenerate the key. | One flag's meaning widens. |
| P85 | `--vein-path <workspace>` from inside `examples/` gives the `Workspace` source: name-only Vein deps, no grants, no `toolchain` line. | The app is a workspace member. | None. |

Global Constraints of the wave plan apply (COMMON.md, wave 2b).

## Named risks

1. Files the generator does not write but the old app had (hand-written views, `standins`): delete them deliberately (`vein` never deletes), and list every deleted path in the note.
2. The master key: kept byte for byte through the regeneration; never printed in the note or the report.
3. Tests lost in the move: the WP-03b acceptance tests the generated tests do not cover move to `blog_extra_tests.blood` (security headers, `finish_early` on a static file, one request log record, the 405).
4. The freshness proof: edit a template without `vein views build` → the freshness test fails; revert; record both runs.

---

## The task

### Task 10: The example app regenerated (WP-2A-blog)

**Files:** `examples/blog/` (replaced by generator output), `plans/wp/WP-2A-blog.md`.

**Decisions:** run the built `vein` from the trunk: `vein new blog --vein-path <workspace> --force` inside `examples/` (the `Workspace` source), `vein generate scaffold Post title:str body:str`, `vein views build`; commit `gen/` (P88). Keep the WP-03b acceptance tests that the generated tests do not cover as `examples/blog/blog_extra_tests.blood` (the security headers, `finish_early` on a static file, one request log record, the 405); delete the hand-written views and `standins`. `blood test examples/blog/` passes; the freshness test fails when a template is edited without `vein views build` (prove once, revert). The hand run of WP-03b Step 3 (`serve`, `curl`, `SIGTERM`, `--workers 2`) is repeated and recorded.

- [ ] **Steps:** regenerate; `blood check`, `blood lint pkg apps tools examples`, `blood test examples/blog/`, full `vein_check.main`, gate 8; the freshness proof; the hand run; commit.

```sh
git add -- examples/blog plans/wp/WP-2A-blog.md
git commit -m "feat(examples/blog): regenerate the example app with vein new and vein generate scaffold (WP-2A)"
```

Deleted files are staged by explicit path (`git rm -- <path>`), never with `git add -A`.
