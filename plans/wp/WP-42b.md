# WP-42b: package READMEs and the skill (wave 4 Task 11)

Branch `w4/wp-42b`, cut from `wave-4` at 20f7f72. Brief `plans/wp/briefs/WP-42b-brief.md` with
addenda 2 to 5; dispatch `.superpowers/sdd/2026-12-27-vein-wave-4/task-11-brief.md`.

## What I read

`AGENTS.md`, `plans/wp/briefs/COMMON.md`, the brief and its addenda, the ledger's "Wave 4 (lead)"
section (its two "For the docs and the site" lists are the checklist), the contracts section of
each package as its README was written, and each package's public items (`blood map --sig`) and
`///` docs. Where a contract and the code differ, the README follows the code and the report says
so.

## The headings test

`tools/vein-check/docs_tests.blood`, "every package has a README with the headings": every folder
with a `package.blood` under `pkg/` and `apps/` (32 at 20f7f72, not the plan's 31) has a
`README.md` holding the lines `## Purpose`, `## Seams`, `## Guarantees`, `## Limits`, and
`## Personal data` for the packages in `PERSONAL_DATA_PACKAGES`. Before this branch it found 30
folders with no README and 2 READMEs (job, storage) without the headings.

The folders the test reads: the 32 package folders only. The `tools/vein-*` READMEs are written
too (the task's file list) and their samples are held by the existing sample test, but the
headings test does not read them: a tool is not a package an app fetches.

## Rulings

- Ruling 42b-personal-list: the packages that must carry `## Personal data` are a fixed list in
  the test (`PERSONAL_DATA_PACKAGES`: cable, cable.pg, cable.redis, cache, cache.db, cache.redis,
  gen, job, mail, mailbox, richtext, storage, storage.s3, web) — why: "stores any" is a judgement
  no scan of the code can make; the list is design 10.3's retention table plus the stores that
  hold request data (cache values, job payloads, request records, queued mail) and the generator
  that writes the session and user tables — cost if wrong: a package that starts keeping personal
  data is not caught until someone adds it to the list (a test holds that every listed folder is
  a package).
- Ruling 42b-gen-personal: `vein.gen` carries `## Personal data` though it stores nothing itself
  — why: the files it writes create the `users` and `sessions` tables and the nightly jobs that
  delete what the retention table names; a reader of the generator must find where the app's
  personal data lives — cost if wrong: one more section.
- Ruling 42b-skill-size: the skill's 16 KiB is held by a test (`SKILL_MAX_BYTES`) — why: W4-30
  and the brief's named risk — cost if wrong: none.
