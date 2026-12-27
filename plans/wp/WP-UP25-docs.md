# WP-UP25-docs (wave 3b Task 3: what users read)

Plan: Task 3 of `docs/superpowers/plans/2026-12-27-vein-wave-3b-blood-0.0.25.md` (ruling B3).
Branch `w3b/docs` from `wave-3b` (d517eab; 628a694 merged in for the empty-list test). Toolchain
in force: `blood 0.0.25 (store vintage #e480e909)`; 0.0.23 only to build the released v0.4.0
tool and run its apps. Every scratch folder was outside the repository with its own `BLOOD_DB`
and is deleted. Files: `plans/wp/release-notes-0.5.0.md` (new), `README.md`, `site/**`,
`docs/website.md`, `plans/wp/WP-SITE.md` (appended). No file under `pkg/`, `apps/`, `tools/`,
`examples/`.

## Step 1: the upgrade, as run

The released tool: the README recipe at `tag: "v0.4.0"`, built on 0.0.23 (`blood pkg lock`: 11
verified dependencies; `vein about`: `vein 0.4.0`, `blood toolchain 0.0.23`). The new tool: the
same recipe with `toolchain: "0.0.25"` and, the tag not existing yet, `rev: "d517eab…"` on
`file://<worktree>` with `BLOOD_PKG_ALLOW_LOCAL=1` (a `file://` source two levels down needs it);
`vein about`: `vein 0.5.0`, `blood toolchain 0.0.25`.

Before (0.0.23, `vein` 0.4.0), app `shop` (SQLite) and app `pgshop` (`--database postgresql`),
each: `vein new`, `vein generate scaffold Post title:str body:str`, `generate job Cleanup`,
`generate mailer Notifications welcome`, `generate authentication`; `shop` also `vein db migrate`
(5 migrations). Each: `vein check` "check: ok", `vein test` 115 of 115, `vein ci` "ci: ok (2
steps)".

With Blood 0.0.25 and nothing changed: the old `vein test` and the new `vein check` both show
Blood's sentence ("./package.blood pins Blood 0.0.23, which is older than the minimum allowed
checkout pin 0.0.24; …").

The steps, in the order run (on both apps unless said):

1. `blood --version` → `blood 0.0.25 …` (the variable was never set in these shells).
2. `vein` 0.5.0 on `PATH`; `vein about` → `vein 0.5.0`.
3. `package.blood`: `toolchain: "0.0.23"` → `"0.0.25"`; every `tag: "v0.4.0"` → the new source
   (19 lines in these apps: 18 `vein*` deps and `vein.testing`). In the run: `url: "file://…",
   rev: "d517eab…"`; the published text says `tag: "v0.5.0"`.
4. `blood pkg update` → Blood's packages f3fc22cb → 427981f4, Vein's 266890e → d517eab; a second
   run answers "pkg: update: unchanged". In a copy of `shop`, `blood pkg lock` alone gave the same
   lock ("41 verified dependencies") and `blood check` "ok: check".
5. `blood rewrite --to 0.0.24 --from 0.0.23` → "0 files would change, 5 notes." (four `.close(`
   in `gen/views/*.blood`, one `.send(` at `app/jobs.blood:29:37`, all "may target `http.Pool`").
   Without `--from`: "rewrite: cannot rewrite backwards from 0.0.25 to 0.0.24" (`shop` only).
6. `Dockerfile`: the three installer lines, 0.0.23 → 0.0.25.
7. `vein check` → "check: ok"; `vein test` → 115 of 115; `vein ci` → "ci: ok (2 steps)";
   `vein build` → "build: wrote …". `shop` also: `vein db migrate` → "0 migrations applied";
   `./shop db check` → "the schema is up to date"; `./shop serve` answered `/`, `/posts`,
   `/session/new` and `/up` with 200 from the database the 0.4.0 binary had migrated, and stopped
   on `SIGINT` with `stopped drain_ms=0`.

`git status` in each app afterwards: `Dockerfile`, `package.blood`, `package.lock`, nothing else.

Found on the way:

- **`BLOOD_TOOLCHAIN=0.0.23` must be unset.** The stop-gap told v0.4 users to export it and keep
  it set. With it set, the upgraded app is refused: `blood check` → "error: package.lock: `config`
  exceeds its package.blood edge: the ref pin (expected refs/tags/v0.0.23 for toolchain 0.0.23;
  run blood pkg update)"; `vein test` → "refused request: …", `refused=1`. The install recipe at
  0.0.25, by contrast, locks and builds with the variable set (`vein about` → `vein 0.5.0`). So
  step 1 is `unset BLOOD_TOOLCHAIN`, and the install page's note says the same.
- **What a fresh 0.5.0 app differs in.** `vein new shop` by both tools, compared file by file:
  `package.blood` (the `toolchain` line, the tags) and `Dockerfile` (the three installer lines).
  With the four generators run in both: the same two files, and the migrations' timestamps.
- **The pin alone.** A copy of `shop` with only `toolchain: "0.0.25"` (tags left at `v0.4.0`) and
  `blood pkg update`: `vein check` "check: ok", 115 of 115. Not published: the tool and the
  packages are meant to move together.

## Step 3: the site's quoted output, run again on 0.5.0

- The landing page's terminal (`vein new hello`, scaffold, authentication, `db migrate`, `test`,
  `dev`): every line the transcript shows was printed again by 0.5.0 (46 `create` lines at
  `vein new`; 9 files and 3 edits at the scaffold; "5 migrations applied"; 112 of 112; the three
  `dev:` lines), apart from the migration's timestamp. The transcript is unchanged.
- "One binary": `db check`, `routes` (23 lines: the 7 shown and "16 more"), `jobs relay` (the same
  sentence), `jobs work` (`working`, then `stopping signal=SIGTERM`), `serve` (`starting`,
  `listening … worker=0`, a request line). Not run again: a job performed, a recurring task fired,
  a broadcast delivered.
- First Pulse: `vein new blog`, the scaffold's list, "4 migrations applied", 73 of 73 after the
  scaffold, and `picked=112 executed=102 … cached=10` after authentication: each as the page
  quotes.
- First Pulse, end to end (review round): the whole page as written, on `vein` 0.5.0 built from
  the branch's head and Blood 0.0.25, each hand-written block taken from the page's own HTML.
  `vein new blog` (46 creates), the scaffold's 13 lines, `db migrate` ("4 migrations applied"),
  73 of 73, `generate authentication` (14 creates, 6 edits, 11 notes), "1 migration applied",
  the seeds ("the seeds are loaded", twice), the guard on five actions: `vein test` → `picked=112
  … passed=106 failed=6` (the six tests that write a post; four print `303 != 200`, one fails on
  a token it never got, one on a 303 that led elsewhere); with `signed_in_browser` in the eleven
  places, 112 of 112; the partial, the index, `Post.create` and `seed_post`: `vein check` →
  "check: ok", `vein test` → `picked=112 executed=102 passed=112 … cached=10`. `vein dev`: the
  five lines the page shows ("compiled 15 templates … (0 files written, 15 unchanged)", "assets: 9
  files (307373 bytes)"). With curl: anonymous `GET /posts/new` → 303 to `/session/new`; a wrong
  password and an unknown address → "Try another email address or password."; sign-in → 303; a
  signed-in `POST /posts` → 303 to `/posts/1`, and the stream opened from the index's
  `turbo-stream-source` printed the three lines the page shows (`id: 1`, the `prepend` of
  `post_1`); asked again with `Last-Event-ID: 0` it sent the same event. No figure on the page
  differed. One sentence changed: the six failures do not all say `303 != 200` (four do).
- "One binary", the rest (review round), on that app: `serve`'s `POST /posts … status=303` and
  `DEBUG vein.cable: deliver op=deliver topic=posts count=1`; with the sample task set to every
  minute, `jobs schedule` → `scheduling env=development tasks=1`, `recurring task fired
  task=nightly_ping … outcome=pushed`; `jobs work` → `job performed job=Ping queue=default id=1
  attempt=1 … outcome=ok`, `stopping signal=SIGTERM`. As the tabs show (they leave out
  timestamps and durations, and the tab's fire time is the earlier run's).

## Rulings

Ruling: the upgrade steps begin with `unset BLOOD_TOOLCHAIN` — measured: an upgraded app is refused while the stop-gap's variable is set — cost if wrong: one harmless line for a user who never set it.

Ruling: the site and the notes publish `blood pkg update` for the lock, and mention `blood pkg lock` as also run — it is upstream's order ("compiler, notes, lockfile, rewrites, checks") and what both apps ran — cost if wrong: none; both gave a working lock.

Ruling: `blood rewrite` is published as a dry run only, with `--apply` named as Blood's advice and marked not run — nothing would change in generated code, so there was nothing to apply — cost if wrong: a user with their own renamed Blood API reads Blood's notes for one flag.

Ruling: the install page's stop-gap note (`#newer-blood`) is replaced by a note with a new id, `#from-vein-0-4`, and the README's paragraph by "If you have an app made by Vein 0.4" — the old id's meaning ("your Blood is newer") is no longer what the note says; a link to the old id lands at the top of the same page — cost if wrong: an outside link loses its place on the page.

Ruling: on the upgrading page the new section comes first (`#from-0-4-0`), the 0.4.0 steps keep their id (`#to-0-4-0`) under the heading "To v0.4.0, from v0.1.0 to v0.3.0", and "Before you start" becomes an `h3` inside it (same id) — the newest upgrade is the one most readers need, and "Before you start" speaks of the old steps only — cost if wrong: one heading level.

Ruling: an app made by 0.1.0 to 0.3.0 is told that going straight to 0.5.0 was not run — it was not, and the 0.4.0 steps were written and run on 0.0.23 — cost if wrong: an owner of such an app has to try it.

Ruling: mentions of `v0.4.0` that say when a thing arrived stay ("Built (wave 3, v0.4.0)", "since v0.4.0", "the last four arrived with v0.4.0"); mentions that mean the current version move to `v0.5.0` (the "None of this is in …" lines, "what `vein new` of … writes", the demo captions) — the captions' code is the example's and the generator's, which 0.5.0 did not change (Task 2: the example differs in its Dockerfile and tests only) — cost if wrong: a caption names a version whose code was compared by diff of the generators' output, not line by line against the page.

Ruling: settings lists are written as how settings work, not as news of 0.5.0, in a new `#lists` part of the-app page and one paragraph on the deployment page; the upgrading page and the notes say only that they read as before — the lead's instruction; the behaviour is the same on 0.0.23 and 0.0.25 — cost if wrong: none.

Ruling: the S3 limit now says its run was on Blood 0.0.23 and was not repeated on 0.0.25 — true, and a reader of "Known limits in 0.5.0" would otherwise take it as a 0.5.0 run — cost if wrong: none.

Ruling: `docs/website.md` gains step 10 (the upgrade steps are the ones run on an app made by the previous released tool; what to do with a `BLOOD_TOOLCHAIN` note when the toolchain moves) and a rule for which `v0.4.0` mentions move — B3 is a standing rule, and this task had to work both out — cost if wrong: a paragraph to trim.

## Checks

- A script kept outside the repository (Node 24) over the 28 pages: markup balanced; one `h1`
  each; every `h2` and `h3` of a docs article has an id (the wave list's `h3`s have none, as
  before); no duplicate id; every relative link and anchor resolves; the two static wave lists
  equal `WAVES` (9 waves, 3b after 3); `docs-nav.js` equals the 24 cards; the README's
  `package.blood` and `main.blood` are character-identical to the install page's (673 characters
  for `package.blood`), and the two commands too. `node --check` on `terminal.js`,
  `circulation-model.js`, `progress.js`, `docs-nav.js`.
- The recipe, built for real: see Step 1 (`rev:` in place of the tag).
- Not done: any look at a page in a browser (the lead's pass).

## The real runs put into what users read (task "notes", 2026-12-27)

Branch `w3b/notes` from `wave-3b` (a86582c). No code: no file under `pkg/`, `apps/`, `tools/`,
`examples/` or `site/assets/`. Sources: the lead's browser pass
(`plans/wp/browser-checks-0.5.0.md` is its record in the repository) and the Linux runs
(`plans/wp/WP-39.md`, "Real runs on Blood 0.0.25"). Each fact was read in those two records;
where a page states Vein's behaviour it was read in the code too: `MAX_VARIANT_SOURCE` (50 MiB),
`MAX_VARIANT_PIXELS` (16,777,216) and `image_failure` (every `image` failure but `PixelLimit` is
`Integrity`) in `pkg/vein/storage/media/variant.blood`; the default policy `default-src 'self';
script-src 'self' 'nonce-{nonce}'` in `pkg/vein/web/config.blood`; `COVER_UNAVAILABLE` and the
`cover not shown` warning in `examples/blog/app/controllers/posts.blood`; the one `RUN blood
build` line of `examples/blog/Dockerfile`. Nothing was run again: no browser, no Docker.

What changed:

- Linux: the deployment page's note and its "Before you rely on it" bullet describe the 0.0.25
  runs and what has never been run; the status page says it under wave 3b and in "Not yet
  exercised"; the install page's Requirements say arm64 was run and x86-64 was not.
- Finding 3 (a second `blood` command in a later image layer): the deployment page
  (`#one-blood-command`), the known limits (notes and upgrading page), `plans/upstream.md`.
- Finding 1 (a PNG file over about 16 MiB): the files page (variants, "Before you rely on it",
  a Planned item), the known limits, `plans/upstream.md`.
- Finding 2 (Turbo's progress-bar style and the policy): the security page (`#csp-turbo`, a
  Planned item), the live-updates page (`#progress-bar`), the known limits.
- The record: `plans/wp/browser-checks-0.5.0.md` (new); four dated notes in
  `plans/wp/manual-checks-0.4.0.md`; "Real runs on 0.5.0" in the release notes.

Ruling: the two upstream entries sit above "Re-tried on Blood 0.0.25", with a sentence there saying they are not in its table — that section is the file's last by its own header, and neither entry was part of the re-try — cost if wrong: two entries to move.

Ruling: the deployment page says `kamal config` was run for v0.4.0 and not again for v0.5.0 — the 0.0.25 runs did not repeat it, and the old note read as if they had — cost if wrong: none; it is what the two records say.

Ruling: the deployment note says the generated `config/deploy.yml` builds for `amd64` while only arm64 was run — a reader deploying with Kamal builds on the architecture nobody tried, and the page already showed `arch: amd64` — cost if wrong: one sentence to cut.

Ruling: the status page says the example app's own tests were not run on Linux, beside "What you can try" naming Linux for them — what ran on Linux was a generated app's 112 tests — cost if wrong: one clause; the claim under "What you can try" stays as the lead ruled.

Ruling: the Planned items for findings 1 and 2 name WP-43's options as options ("which of the two is not decided", "neither is chosen yet") — the lead routes both to WP-43 without choosing — cost if wrong: reworded when WP-43 decides. They rest on the lead adding the three findings to STATUS WP-43 (text in the task's report).

Ruling: the landing page is unchanged — its Linux line stays by the dispatch, and its "Know first" lines and `coming` section were not given the three findings; they link to the full list — cost if wrong: the lead adds a line there at the wave's exit (`docs/website.md`, step 5).

Checks: a script kept outside the repository (Node 24) over the seven changed pages: markup
balanced, one `h1` each, every `h2` and `h3` of the article has an id (the status page's nine
wave-list `h3`s have none, as before), no duplicate id, every relative link and anchor resolves
(the new anchors `#one-blood-command`, `#csp-turbo`, `#progress-bar`, `#limit-png`, `#limit-csp`,
`#limit-image-layer` among them). `blood run vein_check.main` exit 0. Not done: any look at a
page in a browser.

## Final review fix wave

Branch `w3b/fix` (2026-12-27), after the final review's part 1 (the port): documents, records
and comment text only; no behaviour changes. The list is in the ledger, "Final review
(2026-12-27)".

- `docs/upgrading-blood.md`: step 2 reads `share/migrations/` and `blood guide upgrading`
  (both confirmed on 0.0.25: the folder holds `UPGRADE.md`, `api-diff.txt` and
  `to-0.0.24.blood`; the guide topic prints); step 3 runs `blood rewrite` dry on a scratch copy
  and quotes B9; the re-check list gains the reserved words; the lint sentence for 0.0.25 is
  exact (`lint_clean` and `rewrite_line` are in `apps/vein/diagnostics.blood`, which has no
  difference from `v0.4.0`; `check_cmd.blood` calls `lint_clean`).
- The reserved-word check on 0.0.23 and 0.0.25: a scratch package outside the repository with
  its own `BLOOD_DB`, deleted afterwards; 152 words, eight files a word; `blood check` run in a
  loop, each file refused with `syntax_error` recorded and moved aside until none was left.
  The same refused sets under both toolchains in the positions the two lists name. One
  difference beside them (reading a variable named `provide` or `try`), written out in the
  ledger.
- The generated test comment about `http.Router` loses its version, in the generator and in the
  example; `COMMON.md:65` says "at the pinned toolchain".
- Records: STATUS (three rows done, two WP-43 items), STATE (item 17), HANDOVER, the ledger.

Ruling: the comment in `pkg/vein/gen/reserved.blood` is not re-dated and no list is changed — the dispatch says a difference stops the item, and the comment's reason for keeping `is`, `provide` and `try` ("reading such a name is still refused") is no longer true for two of them on 0.0.25 — cost if wrong: one comment that still ends at 0.0.23 until the lead rules.

The lead ruled (fr-reserved, ledger): the two words stay for 0.5.0, the comment now says what 0.0.25 does (re-dated, comment text only), and dropping them is WP-43's.

Ruling: the comment in `pkg/vein/template/source.blood` is re-dated — its three positions (function name, namespace segment, call) gave the same sets under both toolchains, and the function-name set is exactly `is_keyword`'s 26 words — cost if wrong: none; it is what was measured.

Ruling: the two `let` forms were measured apart — `let <word> = 1` (the comment's form) fails later with `untyped_literal` for every word, which is not a syntax refusal, so a second file binds `let <word>: i64 = 1` and reads it — cost if wrong: none; both are recorded.

Ruling: owner item 17 tags `v0.5.0` on the head of `release` after the changelog commit, not on the merge commit as earlier releases did — the dispatch's order puts the merge id into the changelog before the tag, and the push must publish a site that names it — cost if wrong: the tag is one commit past the merge.

Gates on Blood 0.0.25: `blood check` ok; `blood lint pkg apps tools examples` 0 findings;
`blood test pkg/vein/gen` 816 of 816 (the first run, on a new store, timed out one 30-second
performance test, "a manifest of a hundred thousand dependency lines reads in one pass", 815
of 816; the second run executed that one test and it passed); `blood test examples/blog` 214 of 214; `blood test pkg/vein/template`
102 of 102; `blood run vein_check.main` exit 0, pending 0. Cache entries 4 before and 4 after.
