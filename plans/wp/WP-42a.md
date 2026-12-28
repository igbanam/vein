# WP-42a: samples and versions held to the code (wave 4, Task 4)

Branch `w4/wp-42a`, from `wave-4` at 66ada54. The checker is tests in `tools/vein-check`:
`samples.blood` (the readers, the slice rule, the version readers; pure), `samples_tests.blood`
(their tests, on `fixtures/samples/`), `docs_tests.blood` (the generator scripts, the tests that
read the site, the READMEs and the skill, the version tests, the example against the generator).
The rule as a writer meets it is in `docs/website.md`, "Code samples".

## What the tests hold

- Every `<pre>` on the site whose `<code>` has `data-lang="blood"` or `"vein-template"` (117
  after fix round 1: 82 held, 35 unchecked), the `blood` fence of `README.md`, every `blood` fence of a `README.md` under `pkg`,
  `apps`, `tools`, and of `skills/vein/*.md` when it exists: each names a source and is a slice
  of it (W4-26, W4-27).
- Every `tag: "v…"` in `README.md`, `site/docs/installation/index.html` and the design; the
  install page's quoted `vein about` output (three lines); the README's "`vein about` prints
  `vein X`" (W4-28). Nothing else on those pages is read for a version.
- Every file `vein new blog` writes for a workspace member is `examples/blog`'s file, or is on
  the list `example_changes()` with why and with the count of generator lines the example's file
  lacks.

## Rulings

- Ruling (changed in fix round 1, on the lead's resolution of the review's first finding): the
  slice rule matches part by part behind one indent for the whole sample — a sample is cut at
  its elision lines; each part must stand in the source as adjacent lines, the parts in order
  without overlap; every source line is the same indent (blanks only) and then the sample line;
  blank lines match blank lines; trailing blanks never count on either side. The indent is one
  of those the sample's first real line stands behind in the source, each tried — why: W4-27
  "no other line may differ"; a part re-nested in the source must fail — cost if wrong: one
  sample (landing demo 08) had to show its first part four columns in.
- Ruling (fix round 1): a code block whose `figcaption` names a file ending `.blood` or `.vein`
  and whose `<code>` has no `data-lang` is a failure (`unlabelled_code`) — why: a block is a
  sample by its `data-lang`, so one without it was held by nothing (the review's second
  finding) — cost if wrong: a block with no caption, or a caption that names no file, can still
  be added unmarked; the test cannot tell such a block from command output.
- Ruling: an elision is a line that is exactly `// ...` or `<%# ... %>` once trimmed; a comment
  that says more (`// ... the rest is omitted`) is an ordinary line — why: W4-27 "a sample line
  holding only `// ...`" — cost if wrong: the four such comments the site had are now bare
  `// ...` lines and say less.
- Ruling: either elision form is accepted in either language — why: `slice_mismatch(sample,
  source)` takes no language (the plan's signature) — cost if wrong: a Blood sample could elide
  with a template comment; nobody would write that by accident.
- Ruling: a signature shown without its body is written as the source's line with its brace,
  `// ...` and the closing brace — why: the source line ends in ` {`, so the bare signature is
  not a line of the source and W4-27 allows no other difference — cost if wrong: seven samples
  grew by two lines each; a ruling that lets a sample line omit a trailing ` {` would undo it.
- Ruling: three scripts beyond the plan's seven: `new_pg` (`vein new blog --database
  postgresql`), `scaffold` (`new` + the scaffold; First Pulse before sign-in) and `auth_api`
  (`new_api` + authentication) — why: two samples quote a PostgreSQL app's `main.blood`; First
  Pulse's first samples, and the pipeline and routing pages, show the app before
  `vein generate authentication` edits `app/site.blood`; `auth_api` is listed for Task 11 and 13
  (no sample uses it yet) — cost if wrong: three functions; `pulse` is still the three commands.
- Ruling: the scripts make apps with `vein.gen.Source.default()` (the Git source at this
  version's tag), as a user's app is; the example test alone uses `.Workspace` — why: a sample
  shows what a user gets; `examples/blog` is a workspace member — cost if wrong: a sample that
  quoted a `package.blood` would move with the version (none does).
- Ruling: the scripts apply a plan as `vein` does (files, then edits through
  `vein.gen.apply_edit`, an optional edit without its anchor skipped) and add the mail packages
  to `package.blood` after `mailer` and a full app's `authentication`; they do not run what
  `vein new` does besides the plan (the master key, the credentials, the lock) — why: no file
  written, no network — cost if wrong: a sample of `package.lock` or of the credentials could
  not be `generated:` (none is).
- Ruling: the site's unchecked samples have a ceiling in the test (`SITE_UNCHECKED_CEILING`,
  35 after fix round 1); the README, the package READMEs and the skill are printed and counted, with the
  README pinned at none — why: the brief asks that the count "cannot grow unseen", and a line
  printed by a passing test is seen only with `--show-output` — cost if wrong: a branch that
  adds an honest illustration must raise one constant.
- Ruling: a sample has one source; code from two files is two samples — why: W4-26 gives
  `data-sample` one `<kind>:<where>` — cost if wrong: none now: the three two-file samples
  (jobs, live-updates, testing) were split in fix round 1, on the lead's grant.
- Ruling: the upgrade page's four Blood samples are `unchecked` ("an upgrade step for an older
  app, as that version's release notes give it") although two of them match what the generator
  writes today — why: an upgrade step is a record of what was run; holding it to today's
  generator would force someone to rewrite history when the generator moves — cost if wrong:
  a mistyped upgrade step is not caught.
- Ruling: the landing page's demos 01 to 07 are `unchecked` as one group, by their own caption
  ("Illustrates the design; names may change.") — why: the caption is the page's statement
  that the code is not the example's; `docs/website.md` says such a demo's caption changes when
  its code is replaced by real code — cost if wrong: twelve samples unheld.
- Ruling: the version tests read every `tag: "` in the three files (two each in the README and
  the install page, one in the design), and fail when a file names none — why: the second one
  in each page is the sentence that names the recipe's tag again (T1-recipe-lines moved it with
  the recipe) — cost if wrong: a page that quotes another version's tag on purpose in that
  spelling fails; write it another way.
- Ruling: the example test counts, for each listed file, the generator's lines that are not
  lines of the example's file, and holds the count exactly — why: STATUS asks that "the lines
  the example copies from the generator stay equal to it", and a list of exempt files alone
  would exempt exactly the files that copy — cost if wrong: a deliberate change to a listed
  file's generator text needs the count changed with it.
- Ruling: the readers take a page of at most 8 MiB and a sample of at most 400 lines; over
  either is a fault, not a longer read — why: every parser has explicit limits — cost if wrong:
  none today (the largest page is 150 KiB, the longest sample 49 lines).

## For the lead

- The corrected samples, the unchecked list and what the tests read are in the task report
  (`.superpowers/sdd/2026-12-27-vein-wave-4/task-4-report.md`).
- A sample's `<pre>` now carries `data-sample`; nothing in `site/assets/` reads it.
- The landing page's channel demo marks lines by number: its `// ...` took the place of the
  blank line between the two functions, so no line moved.
