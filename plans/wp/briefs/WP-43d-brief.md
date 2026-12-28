# WP-43d brief: Task 10: measurements (WP-43d)

Task 10 of wave 4 (`docs/superpowers/plans/2026-12-27-vein-wave-4.md`; its text is below). Branch `w4/wp-43d`, worktree `../vein.worktrees/wp-43d`, cut from `wave-4` (prefix `w4`). Merged `--no-ff` by the lead. Group D, after Task 8 has merged, beside Tasks 6b and 9 (the audit reads; it does not write while you work).

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 4 conventions"; gates 4 and 5 and what the tape refuses).
2. This brief.
3. Your rows in `plans/STATUS.md`: WP-43d, and the design row WP-43.
4. `plans/wp/ledger.md`: "Wave 4 (lead)": W4-39; "Wave 3b": B15 (the two upstream limits found lifted); the wave 1 and wave 2a notes on fuzz tests cut around host effects.
5. `plans/upstream.md`: "Re-tried on Blood 0.0.25".
6. `docs/design/2026-12-24-vein-design.md`: 10.7 (performance), 11.1; `docs/upgrading-blood.md` (you add the bench line).
7. Your note `plans/wp/WP-43d.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## The task (the plan's text)

**Files:** `examples/blog/bench.blood`, `plans/bench/`, fuzz tests in the packages the tape now reaches (`pkg/vein/web`, `pkg/vein/crypto`, `pkg/vein/record`), `plans/wp/WP-43d.md`, `docs/upgrading-blood.md` (the bench line).

- **Step 1:** confirm with `blood bench --help` and a throwaway benchmark that `--save` and `--compare` apply to `blood bench` and what exit status a regression gives; record it.
- **Step 2:** `pub fn bench_plain_route`, `bench_database_page`, `bench_index_of_50`, `bench_job_round_trip` (each `(mut b: std.perf.Bencher) -> u64`, providing its layers inside, in memory). Choose `--samples` and `--min-ms` so two runs on an idle machine agree; save the baselines; the verify command is written into `COMMON.md` and Task 14.
- **Step 3:** the fuzz tests that were cut around `http.Form.parse`, `std.enc.push_hex`, `std.sys.MemFs` and the sealing path now drive them directly (STATUS WP-43 item 1); `preload`'s key is re-examined against the lifted limit (item 2).
- **Step 4:** the campaign: `blood test --fuzz 300s -k fuzz <folder>` for each of the folders with a `fuzz:` test, three at a time in the background; each folder's cases and result recorded; a failure is reduced with `--replay`, fixed test-first and re-run.
- **Step 5:** gates 1 to 7. Commit.

## What is where today

- `examples/blog/` is the lead's; this task is handed `examples/blog/bench.blood` (new) only, and Task 13 grows the example after you: a benchmark names what the example has today, and says in a comment what it measures so Task 13 can keep it true. `plans/bench/` does not exist; `plans/` is the lead's and this brief hands you that folder.
- The throwaway benchmark of Step 1 lives outside the repository, with its own `BLOOD_DB`, and is deleted (COMMON.md, "Isolation").
- "The verify command is written into `COMMON.md` and Task 14": `plans/wp/briefs/COMMON.md` is the lead's; give the exact line (the command, `--samples`, `--min-ms`, what exit status means a regression) under "Contract text for the lead".
- Folders with a `fuzz:` test at Task 1: 32 (`grep -rl 'fuzz:' --include='*_tests.blood' pkg apps tools examples`, by folder); the two new packages add theirs in Tasks 2 and 3. Three at a time is the strong-session cap applied to machine load; the campaign is yours to run, not to parallelise further.
- A fix the campaign forces may fall in a folder another live task holds (Task 6b: `pkg/vein/gen`, `apps/vein`, `tools/vein-accept`): reduce it, write the failing test in your note, and report it to the lead instead of editing there.

## Rulings that bind this task (quoted)

- **W4-39**: Measurements become gates: four benchmarks (a plain route, a database-backed page, a 50-row index view, a job round trip; design 10.7) in `examples/blog/bench.blood`, baselines saved under `plans/bench/`, and the release-candidate verify runs `blood bench --compare`. Fuzz campaign: 5 minutes per folder with a `fuzz:` test, once, recorded; a finding is fixed before the exit.
- **B15** (wave 3b): two upstream limits were found lifted since 0.0.23: the tape engine now runs `std.enc.push_hex`, `std.sys.MemFs`, `http.Form.parse`, `std.url.encode_component`, `http.serve_file`, `std.sys.Clock.Test` and a layer holding a `Shared.new_mutex` value (only an `html"..."` hole is still refused, and gate 5 still refuses every tape test); and a failing, capture-free callback to `sql.load_many_chunked_with_key` checks.

## Named risks you pin

- A benchmark that is noisy fails a verify for no reason: two idle runs must agree before the baseline is saved, and the note records both runs and the machine.
- A benchmark must measure the thing named (a route through the real pipeline, a page that reads the database, an index of 50 rows, a job pushed and performed), in memory, opening no port.
- Check what B15 says before relying on it: re-run each lifted limit on 0.0.25 in a scratch package first; where the tape still refuses a call, the test stays cut and the note says so.
- A fuzz finding is a defect until shown otherwise: it is reduced, fixed test-first and re-run, or it stops for the lead.

## STATUS items routed to this task (row WP-43; numbered as the report's table numbers them)

1. **H1, from WP-UP25-open (ruling B15):** "the tape engine now runs `std.enc.push_hex`, `std.sys.MemFs`, `http.Form.parse`, `std.url.encode_component`, `http.serve_file`, `std.sys.Clock.Test` and a layer holding a `Shared.new_mutex` value …, so the fuzz tests that were cut around those calls can drive them directly." Where: `pkg/vein/web/pipeline/fuzz_tests.blood:170` to `:173` (cut around `http.serve_file`, driven under `std.sys.MemFs`), the `http.Form.parse` path in `pkg/vein/web/params/fuzz_tests.blood`, the sealing path in `pkg/vein/crypto/` and `pkg/vein/record/` (their `fuzz_tests.blood`). Outside your three packages the same cut exists in `pkg/vein/mail/fuzz_tests.blood:136` (`std.enc.push_hex`) and `pkg/vein/i18n/fuzz_tests.blood:60` (`std.sys.MemFs`): the plan names only `web`, `crypto` and `record`, so list these two in your report as seen and not changed, unless the dispatch gives them to you. Step 3.
2. **H2, from WP-UP25-open (ruling B15):** "a failing capture-free callback to `sql.load_many_chunked_with_key` checks, so `vein.record.preload`'s key that cannot fail can be re-examined." Where: `pkg/vein/record/associations.blood:30` (`preload`), `:44` to `:47` (the key that captures nothing). Step 3.
3. **Work-packages, the WP-43 row:** "longer fuzz campaigns; `blood bench` baselines as regression gates." Steps 1, 2 and 4 (W4-39).

## Gates and report

Global Constraints as in COMMON.md "Wave 4 conventions". Gates 1 to 7 on the touched folders (gate 6, `blood test examples/blog`, must still pass with `bench.blood` in the package). Report as `impl-common.md` says, with: what `blood bench --help` showed and the exit status of a regression; the four baselines and the two agreeing runs; every folder of the campaign with its cases and result; findings and their fixes; "What users see" (nothing is expected; say so, or name it); "Contract text for the lead" (the verify line for `COMMON.md` and Task 14; design 10.7 if the benchmarks differ from its words).

## Addendum 2 (lead, 2026-12-28; overrides the text above where they differ)

- Ruling L-sample-owner: a task whose change breaks a `repo:` or `generated:` sample on the site re-copies that sample's text on the page in its own branch (the sample text only, nothing else on the page) — why: the sample test is a gate on every branch — cost if wrong: site edits outside the lead's hands, limited to quoted code. `blood test tools/vein-check` is a gate on your branch.
