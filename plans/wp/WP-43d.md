# WP-43d: measurements (wave 4 Task 10)

Branch `w4/wp-43d`, cut from `wave-4` at da9fab3. Brief `plans/wp/briefs/WP-43d-brief.md` (with
addendum 2) and the lead's dispatch (it adds `pkg/vein/mail/fuzz_tests.blood` and
`pkg/vein/i18n/fuzz_tests.blood` to the files; `pkg/vein/gen/**`, `apps/vein/**` and
`tools/vein-accept/**` are another task's). Report:
`.superpowers/sdd/2026-12-27-vein-wave-4/task-10-report.md`.

Machine: Apple M5 Pro, 15 cores, 24 GiB, macOS 27.3.1, Blood 0.0.25 (store vintage #e480e909).
It was not idle: other sessions of the wave ran test suites throughout (load averages 11 to 31
during the benchmark runs). No benchmark was read while this task's fuzz campaign ran.

## Step 1: what `blood bench` 0.0.25 does

Run in a throwaway package outside the repository (its own `BLOOD_DB`, deleted), with a loop
benchmark slowed on purpose, and read against `blood guide perf` and the source of the Blood
checkout on this machine (`compiler/runner/bench.blood`; another commit than the release, so
every number below was also measured on the release):

- `blood bench [-k SUBSTR] [--samples N] [--warmup-ms MS] [--min-ms MS] [--hw] [--compare REF]
  [--save PATH|NAME] [--sums TSV] [--twin NAME] [FILE|DIR|NAME...]`. It runs every public
  `bench_*` function taking `mut b: std.perf.Bencher` and answering `u64`, with no `needs`,
  `fails`, `requires` or type parameters.
- `--save NAME` writes `.blood/bench/NAME.jsonl` in the package; `--save <path>` (a path with a
  `/`) writes that file. `--compare` takes the same two forms. Both leave a `<file>.lock`.
- The answered `u64` is a checksum: a compare whose checksum differs from the baseline's prints
  `CHECKSUM_MISMATCH` and exits 1 (so a benchmark must answer a value that does not depend on
  how many iterations ran). A missing baseline file exits 1.
- A regression exits 2 with `ALERT: BENCH_REGRESSION <name> …`. Measured on the release:
  instructions +2.55% printed `inst_watch … +2.55% insts` and exited 0; +3.13% exited 2; +1.97%
  printed nothing. A baseline edited to be faster in wall time only (instructions unchanged):
  ratio 1.87× exited 2 after `wall_suspect … ci95=[1.817, 1.965] (insts held)` and
  `ALERT … wall ci_lo=1.816x [3/3 passes]`; ratios 1.17× to 1.26× were `wall_suspect` in pass 1
  and either convicted or `cleared … after 3 passes` depending on the passes' noise.
- The thresholds are constants of the toolchain; no flag sets them: instructions +3% (watch from
  +2%); heap bytes +1% and +64 B; buffer copies +0.5% and +1 (any from zero); wall time judged
  only when both sides have instruction counts within ±1% of each other, suspect when the 95%
  interval of the ratio starts above 1.10, convicted only if two more passes agree; peak memory
  +10% and +4 MiB in three passes of three.
- Instruction counts are read only opportunistically without `--hw`: the throwaway's first runs
  had them, its later run and the example's first run did not. Without them wall time is never judged. So both `--save` and
  `--compare` take `--hw`.

## Step 2: the benchmarks

`examples/blog/bench.blood`: `bench_plain_route` (`GET /`), `bench_database_page`
(`GET /posts/{id}`, one post), `bench_index_of_50` (`GET /posts`, 50 posts), `bench_job_round_trip`
(`Jobs.Ping` enqueued with `enqueue_in` in a committed transaction, then `vein.job.perform_next`
with `run_job` on `vein.job.Queue.Db`). The web three go through `Site.Web` by `http.call`, under
the provide list of `app/test_layers.blood`. Checksums 200, 200, 200050 (status × 1,000 + the
posts listed), 1.

Every run (median ns/iter; instructions/iter; heap bytes/iter and buffer copies/iter were the same
in every run: 80,616 B and 26, 216,048 B and 11, 299,889 B and 170, 22,976 B and 0):

| Settings | Run | load | database_page | index_of_50 | job_round_trip | plain_route |
|---|---|---|---|---|---|---|
| default (15 × 5 ms) | 1 | 31 | 34,926; 669,614 | 115,363; 2,535,967 | 78,912; 1,434,652 | 10,892; 215,319 |
| default | 2 | 28 | 65,245; 669,522 | 212,447; 2,535,631 | 140,114; 1,435,281 | 16,744; 215,636 |
| default | 3 | 31 | 39,174; 669,464 | 116,742; 2,536,642 | 72,751; 1,435,375 | 10,074; 215,398 |
| `--samples 30 --min-ms 300` | 1 | 20 | 54,470; 669,502 | 207,580; 2,542,287 | 185,081; 1,437,206 | 19,100; 215,476 |
| same | 2 | 18 | 64,235; 670,665 | 173,218; 2,535,817 | 120,359; 1,437,124 | 18,142; 215,360 |
| same | 3 | 25 | 51,321; 669,552 | 170,516; 2,536,613 | 92,531; 1,435,085 | 12,576; 215,383 |
| `--samples 30 --min-ms 900` | 1 | 26 | 43,846; 670,147 | 138,617; 2,539,413 | 111,730; 1,436,445 | 15,752; 215,405 |
| same | 2 | 18 | 37,980; 669,683 | 124,942; 2,536,736 | 83,975; 1,436,003 | 13,789; 215,427 |
| same | 3 | 19 | 38,859; 669,736 | 134,260; 2,536,262 | 108,332; 1,435,749 | 16,562; 215,407 |
| same, `--save` | | 17 | 37,695; 669,584 | 118,137; 2,536,694 | 82,184; 1,435,513 | 10,135; 215,355 |
| same, `--compare` 1 (exit 0) | | 12 | 65,604; 669,565 | 206,882; 2,539,757 | 130,987; 1,436,380 | 15,789; 215,547 |
| same, `--compare` 2 (exit 0) | | 14 | 34,441; 669,626 | 113,117; 2,536,720 | 72,565; 1,434,696 | 10,234; 215,381 |
| same, `--compare` 3 (exit 0) | | 11 | 47,476; 669,556 | 163,044; 2,536,696 | 84,512; 1,434,435 | 10,471; 215,326 |

Spread of the median over the three runs of one setting (largest ÷ smallest): default 1.87,
1.84, 1.93, 1.66; 30 × 300 ms 1.25, 1.22, 2.00, 1.52; 30 × 900 ms 1.15, 1.11, 1.33, 1.20.
Instructions: at most 0.26% apart in any setting (index 2,535,631 to 2,542,287), against the 3%
threshold. Compare 1 put all four benchmarks under `wall_suspect` (ratios 1.55× to 1.75×, load
12) and the confirmation passes cleared all four; compare 3 had two suspects, cleared.

- Ruling 43d-hw: the verify and the recording both pass `--hw` — without it `blood bench`
  judges neither instructions nor wall time — cost if wrong: a machine without readable
  counters (none here) would fail the coverage check instead of comparing.
- Ruling 43d-samples: `--samples 30 --min-ms 900` (30 batches of 30 ms after warm-up, about
  1 s a benchmark) — of the three settings tried it gave the closest runs under load, and the
  instruction gate does not depend on it — cost if wrong: a slower verify (about 70 s with the
  build) for little; the wall check still varies with load.
- Ruling 43d-provisional: the saved `plans/bench/blog.jsonl` is provisional (README says so);
  the lead re-records it at the exit on an idle machine — cost if wrong: a verify against a
  baseline taken under load is lenient in wall time (instructions are unaffected).
- Ruling 43d-split: each benchmark provides the std layers and calls a function holding those
  services that provides the rest — Blood refuses a non-entry function that provides a layer
  together with the std layer it needs (`plans/upstream.md`, WP-36), and a benchmark may not
  declare `needs` — cost if wrong: none; the same layers as the tests.
- Ruling 43d-unsent: the job benchmark provides a private `PasswordResets.Unsent` that fails a
  send — `run_job` needs `AppServices`, the app's own `PasswordResetMail` needs the host, and
  `Ping` sends no mail — cost if wrong: none for `Ping`; a benchmark of the reset job would need
  the real layer.
- Ruling 43d-checksum: each benchmark answers the last answer's status (the index: status ×
  1,000 + posts listed; the job: 1 when performed) — `blood bench` compares the answer as a
  checksum, so it must not depend on the iteration count, and it proves the page was the one
  meant — cost if wrong: a change to those pages' outcome forces a re-record (exit 1, not 2).
