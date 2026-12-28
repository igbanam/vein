# WP-42a brief: Task 4: samples and versions held to the code (WP-42a)

Task 4 of wave 4 (`docs/superpowers/plans/2026-12-27-vein-wave-4.md`; its text is below). Branch `w4/wp-42a`, worktree `../vein.worktrees/wp-42a`, cut from `wave-4` (prefix `w4`). Merged `--no-ff` by the lead. Group A, beside Tasks 2 and 3; needs only Task 1.

## Read first, in order

1. `AGENTS.md` (the invariant about the site and the README) and `plans/wp/briefs/COMMON.md` ("Wave 4 conventions").
2. This brief.
3. Your rows in `plans/STATUS.md`: WP-42 (part WP-42a), and WP-44's routed check, which is yours (item 1 below).
4. `plans/wp/ledger.md`: "Wave 4 (lead)": W4-1, W4-2, W4-26, W4-27, W4-28, PF-1, and Task 1's ruling T1-recipe-lines.
5. `docs/website.md` (how the site is maintained; you add the rule to it).
6. `docs/design/2026-12-24-vein-design.md`: 6.4, 9.16 (the recipe); `docs/design/2026-12-24-vein-contracts.md`: 22 (`vein.gen`, the generators your scripts call).
7. Your note `plans/wp/WP-42a.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## The task (the plan's text)

**Files:** `tools/vein-check/samples.blood`, `samples_tests.blood`, `docs_tests.blood`, `tools/vein-check/fixtures/samples/`, every `site/**/index.html` and `README.md` (the `data-sample` attributes and comment lines only), `docs/website.md` (the rule), `plans/wp/WP-42a.md`.

**Interfaces:** Produces the rule of W4-26 and W4-27, which Tasks 11 and 13 write samples under. Inside the checker: `priv fn samples_in_html(text: str) -> Vec<Sample>`, `priv fn samples_in_markdown(text: str) -> Vec<Sample>`, `priv fn slice_mismatch(sample: [str], source: [str]) -> Option<u64>`.

- **Step 1 (readers, test first):** `samples_in_html` on fixtures: a marked Blood sample, an unmarked one, a shell block (ignored), escapes (`&lt;`, `&amp;`, `&quot;`), a `vein-template` sample; `samples_in_markdown` on a fenced block with and without the comment line. A large-input test (a 2 MiB page).
- **Step 2 (`slice_mismatch`):** equal text; a trimmed head and tail; an elision line; a changed line (answers its index); a reordered pair; an elision at the end; common indent removed.
- **Step 3 (generator scripts):** `generated:` sources are produced in the test by fixed scripts of `vein.gen` calls, each a named function in `docs_tests.blood`: `new` (a new full app named `blog`), `new_api`, `pulse` (First Pulse's commands in its order), `auth`, `channel`, `mailer`, `job`. A sample names `generated:<script>:<path>`.
- **Step 4 (the test, Review Focus 5):** "every Blood sample on the site names its source and matches it", the same for `README.md`, for every `README.md` under `pkg`, `apps`, `tools` and for `skills/vein/` when they exist. It prints each `unchecked` sample with its reason and their count. Fixtures prove each failure of Review Focus 5.
- **Step 5 (mark the site):** give every one of the 103 marked-language samples and the README's Blood blocks a source. A sample that matches nothing is either corrected from the code (the code wins) or, where it illustrates the design, marked `unchecked:` with its reason; the report lists every corrected sample with the page.
- **Step 6 (versions, W4-28):** tests "the README's recipe names this version's tag", "the install page's recipe names this version's tag", "the install page prints what `vein about` prints", "the design's recipe names this version's tag".
- **Step 7 (the example against the generator; STATUS WP-43 "a check that the lines the example copies…"):** a test "the example's generated files equal the generator's": for `examples/blog`, every file the `new` script writes either equals the example's file or is in a list in the test with the reason it differs (the example's own features).
- **Step 8:** `docs/website.md` gains the rule and how to run the test; gates 1, 2, 3. Commit.

## What Task 1 left you

- `vein.gen.VEIN_VERSION` is `"0.6.0"` (`pkg/vein/gen/new_app.blood:7`). The three recipes name `tag: "v0.6.0"`: `README.md:117`, `site/docs/installation/index.html:142`, `docs/design/2026-12-24-vein-design.md` (section 9.16, the `Dep { name: "veincli", … }` line and "Replace `v0.6.0` with the release wanted"). The quoted `vein about` output is `vein 0.6.0`: `README.md:147` and the `<pre><code>vein 0.6.0` block under `site/docs/installation/index.html:164` (PF-1). Your Step 6 tests should be green on arrival; write them failing first all the same (against a wrong literal), then make them read the constant.
- Left at `v0.5.0` on purpose, for Task 13 (T1-recipe-lines): the README's status paragraphs and "(`v0.5.0`)" beside `vein new` (`README.md:48`), and the install page's "the tag matching the `vein` you built (`v0.5.0`)" (line 179) and its Vein 0.4 note (line 119). Your version tests must hold the recipe's `tag: "v…"` and the `vein about` block, not every mention of a version on the page: a test that fails on those lines is reading too much. Say in your report what your tests read.
- Counted on the trunk at Task 1: 103 `<code>` blocks with `data-lang="blood"` or `"vein-template"` under `site/**/index.html`. There is no `tools/vein-check/fixtures/` folder yet, and no `README.md` under `tools/`; under `pkg/` only `pkg/vein/job/README.md` and `pkg/vein/storage/README.md` exist (Task 11 writes the rest); `skills/vein/` does not exist (Task 11).
- `site/`, `README.md` and `docs/website.md` are the lead's (`plans/wp_map.yml`); this brief hands you the attributes, the comment lines and the rule, nothing else on those pages. A sample you correct from the code is a change to what users read: list it.

## Rulings that bind this task (quoted)

- **W4-26**: "A drift test compiles every code sample" means: every Blood sample is a verbatim slice of code the gates compile. Each `<pre>` whose `<code>` has `data-lang="blood"` or `"vein-template"` on the site, and each fenced `blood` block in `README.md`, a package README and the skill, names its source. On the site it is `data-sample="<kind>:<where>"` on the `<pre>`; in Markdown it is a comment line `<!-- sample: <kind>:<where> -->` directly above the fence. Kinds: `repo:<path>` (a file in the repository under `pkg`, `apps`, `examples` or `tools`), `generated:<script>:<path>` (a file one of the checker's fixed generator scripts writes, produced in the test by calling `vein.gen`), `unchecked:<reason>` (an illustration; the reason is required).
- **W4-27**: The slice rule: after removing HTML escapes and the common indent, each line of the sample is found in the source in order; a sample line holding only `// ...` (Blood) or `<%# ... %>` (template) stands for any run of source lines; no other line may differ. A sample that names no source, names a missing file, or does not match is a failure naming the page, the sample's first line and the first line that differs.
- **W4-28**: The checker lives in `tools/vein-check` as tests (`samples.blood`, `samples_tests.blood`, `docs_tests.blood`), with `vein.gen` as the test dependency it already is. The same file holds WP-44's routed check: the `tag: "v…"` in `README.md`, `site/docs/installation/index.html` and design 9.16, and what the install page says `vein about` prints, equal `vein.gen.VEIN_VERSION`.
- **W4-1** (the part that is yours): Task 4 adds a test that holds the constant and the three recipes equal.
- **W4-2**: The guide is the site (owner). There is no `docs/guide`.

## Named risks you pin (Review Focus 5)

**A sample that drifts.** A line changed in `examples/blog` that a site page quotes; a Blood sample with no `data-sample`; a `generated:` sample after a generator changes; the README's tag after `VEIN_VERSION` moves. Expected: `blood test tools/vein-check` fails naming the page and the line. Pinned here, each by a fixture.

Also: the readers parse pages and READMEs, which are repository files, but they are parsers all the same: linear, with a large-input test, no trap on a page cut mid-tag; a `repo:` path may not leave the repository (no `..`, no absolute path) and may name only `pkg`, `apps`, `examples` or `tools`; an `unchecked:` with an empty reason is a failure; the test prints the unchecked count so that it cannot grow unseen.

## STATUS items routed to this task

1. **From the v0.4.0 release (STATUS row WP-44):** "a check that the README's install recipe and status name `VEIN_VERSION`'s tag (wave 3 shipped the tag with a README still naming `v0.3.0`; no gate reads the README), and the same for the site's recipe." Where today: `README.md:117`, `site/docs/installation/index.html:142`, design 9.16; nothing in `tools/vein-check` reads them. Step 6 (W4-28). The README's "status" wording is Task 13's to write; your test holds the recipe and the `vein about` line.
2. **From the site work (STATUS row WP-43):** "a check that the lines the example copies from the generator stay equal to it." Where today: `examples/blog/` against the `new` script of `vein.gen` (for example `examples/blog/main.blood:81`, `list_setting`, a copy of `pkg/vein/gen/generators/app/main_file.blood:302`); no test compares them. Step 7.
3. **Work-packages, the WP-42 row:** "A drift test compiles every code sample", as W4-26 reads it. Steps 1 to 5.

## Gates and report

Global Constraints as in COMMON.md "Wave 4 conventions". Gates 1, 2, 3 (`blood test tools/vein-check`, `blood check`, `blood lint pkg apps tools examples`, `blood run vein_check.main`) and the site checks of `docs/website.md`. Report as `impl-common.md` says, with: every corrected sample and its page; every `unchecked` sample, its reason and the count; what the version tests read; "What users see" (corrected samples).
