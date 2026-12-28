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
- Ruling 43d-bench-keys: `tools/vein-check`'s `KeysFixedOutsideTests` allows `Keys.Fixed` in a
  file named `bench.blood` (exactly that name), as in `*_tests.blood` — a benchmark may not
  declare `needs`, and a function other than `main` or a test may not provide
  `std.sys.Random.Live` (refused `service_wiring`, measured), so every key a benchmark can hold
  is a known one; `Keys.Live` over the fixed random source would pass the rule's text with the
  same public key, which hides it instead of saying it — cost if wrong: a production file named
  `bench.blood` could use the public key unflagged; the lead may prefer to narrow the exemption to
  `examples/blog/bench.blood`. Tests: "Keys.Fixed in a package's benchmark file is allowed, as in
  its tests", "Keys.Fixed in a file whose name only ends in bench is reported".
- Ruling 43d-checksum: each benchmark answers the last answer's status (the index: status ×
  1,000 + posts listed; the job: 1 when performed) — `blood bench` compares the answer as a
  checksum, so it must not depend on the iteration count, and it proves the page was the one
  meant — cost if wrong: a change to those pages' outcome forces a re-record (exit 1, not 2).

## Step 3: the fuzz tests that were cut (STATUS WP-43 items 1 and 2)

B15 re-checked first, in a throwaway package outside the repository (its own `BLOOD_DB`,
deleted): `std.enc.push_hex`, `std.sys.MemFs()`, `std.sys.Clock.Test` with `TestControl.advance`,
a layer holding `Shared.new_mutex`, and `std.url.encode_component` each ran in a `fuzz:` test on
the VM (5 of 5 pass). `http.serve_file` and `http.Form.parse` were checked by the tests below,
which run them on the VM. One more refusal seen: `dbg(...)` in a tape test is a host effect
("host effects require native execution"); the tests here do not use it.

What each cut test now drives (all on the tape; each mutation below was made, watched failing,
and restored):

| Where | Was cut around | Now | Mutation caught |
|---|---|---|---|
| `pkg/vein/web/pipeline/fuzz_tests.blood` | `http.serve_file` under `MemFs` (drove the steps of `before_routing`) | "fuzz: before_routing never traps on arbitrary heads and bodies, files included": `before_routing` itself; half the cases try all 15 file targets (`file_targets()`: plain, climbing, escaped, decorated) under the default settings; asserts no control byte in `Location`, never the file outside the public folder, a public file's bytes only to a `GET`, and the files exist | `serve_file` rooted at `/app` instead of `config.public_dir` |
| `pkg/vein/web/visit/fuzz_tests.blood` | the visit's lock, `Clock.Test` | "fuzz: a visit opened with its lock on an arbitrary cookie header never traps and keeps no session" (`Visit.open`, the five request layers, `close_visit`) | — (a no-trap test; its session facts are the round trip's) |
| same | the session's seal (WP-22 deferred minor "fuzz never reaches sealing") | "fuzz: session entries the tape chose are sealed into the cookie, read back next request, and lost when it changes or expires" | the session sealed with no expiry |
| same | `http.Form.parse` (WP-22's `form_field`) | "fuzz: form_field reads the first value of a well-formed field as http.Form.parse does" (76,962 cases agreed in 20 s) | `form_decode` keeping `+` |
| `pkg/vein/web/params/fuzz_tests.blood` | upstream's request reader | "fuzz: a whole request reads into params or is refused 400, 413 or 414, never traps": a parsed request through `request_tree` and `params_at` | `collect_form`'s `max_keys` check removed |
| `pkg/vein/crypto/keys_tests.blood` | sealing (native property only) | "fuzz: a seal of arbitrary bytes opens to them under a rotated ring, and never with a bit flipped" (`Keys.Live`, `Random.Fixed`) | the purpose left out of the subkey; the ring opened under its first key only |
| `pkg/vein/crypto/messages_tests.blood` | sealing and `Clock.Test` | "fuzz: a message reads back until its expiry and not from it, and never with a bit flipped" | the expiry check skipped |
| `pkg/vein/record/extras/fuzz_tests.blood` | the sealing path | "fuzz: a sealed value of arbitrary bytes reads back from its column under its purpose only", "fuzz: stored bytes the tape chose read as a sealed value that never opens" | the purpose left out of `Sealed`'s key and associated data |
| `pkg/vein/mail/fuzz_tests.blood` | `std.enc.push_hex` (encode was native only) | "fuzz: encode never traps on arbitrary field text and writes only sendable messages" (the native property's draws; the property stays) | `Bcc` let through as a custom header |
| `pkg/vein/i18n/fuzz_tests.blood` | `std.sys.MemFs` | "fuzz: a locale folder of arbitrary files loads through the file system or fails, never traps" (`Tables.load_dir` over 1 to 3 drawn files) | a trap injected in `load_dir`'s per-file loop |

Two mutations survived, both behind a second guard: letting a `POST` reach the public files
(upstream's `serve_file` answers it without the bytes) and removing `static_path`'s dot-segment
rule (upstream's `serve_file` refuses `..` itself). `static_path`'s own fuzz test holds that rule;
the whole-path test holds the outcome. Two facts the new tests pin about upstream's reader: it
refuses a header only for a control byte in it, and it refuses a malformed `%` escape in a
request target (the params test encodes `%`; malformed escapes reach the collector through the
body).

- Ruling 43d-folders: the cut `before_routing` fuzz test is replaced by the whole one (it drove a
  subset of the same steps); every other new test sits beside the cut one, which stays (they
  reach text upstream's reader refuses), and the native properties keep their fixed seeds — cost
  if wrong: a few seconds more per gate run.
- Ruling 43d-preload (item 2): `vein.record.preload` keeps its key that captures nothing.
  Re-tried on 0.0.25 by editing it in place: a key capturing `at` is refused `view_escapes`
  ("`kept` borrows `at`", the U10b reason), a key capturing `at` and failing `block_expand`;
  B15's lift covers only a failing key that captures nothing, and the key needs `at`. The comment
  at the call says so — cost if wrong: none; `keyed_parent` keeps filing a non-integer key under
  `i64.MIN`.

## Step 4: the campaign (2026-12-28, 10:57 to 14:28, on 8a40924's tests)

`grep -rl 'fuzz:' --include='*_tests.blood' pkg apps tools examples` gives 34 folders and 125
`fuzz:` tests. `blood test` on a package folder runs its sub-folders too, so the campaign ran 23
units (each package once; `pkg/vein/cable` covers `cable/pg` and `cable/redis`, `pkg/vein/storage`
covers `media` and `s3`, `pkg/vein/mail` covers `smtp`, `pkg/vein/job` covers `recurring` and
`steps`, `pkg/vein/gen` covers `generators`, `pkg/vein/web` covers `params`, `pipeline`, `visit`,
`examples/blog` its two folders). `--fuzz 300s` is a budget per test, so every test had 5 minutes.
Three queues ran at once, each on its own copy of the store (`.blood/store-campaign-a/b/c`,
deleted after). Every unit exited 0; no finding, so nothing was reduced or fixed.

| Unit | Tests | Result | Cases per test |
|---|---|---|---|
| `pkg/vein/web` | 18 | 18 passed | cookie header 50,272; multipart 26,932; query string 144,865; token 67,414; visit with its lock 18,861 (re-run 23,966); whole request 59,587 (re-run 50,154); before_routing with files 67,621 (re-run 88,226); chosen_coding 993,566; PostParams 109,768; filtered_query 137,309; form_field vs Form.parse 948,969; origin_of 52,395; redirect 740,686; session round trip 3,815; static_path 295,334; log, cable token 285,871; log, files token 797,345; stable problem 127,871 |
| `pkg/vein/mailbox` | 15 | 15 passed | 464,099; 580,782; 323,103; 229,721; 486,771; 1,251,921; 277,645; 314,242; 467,515; 2,157,214; 955,489; 403,761; 2,036,628; 825,456; 425,696 (in name order) |
| `pkg/vein/cable` (+ `pg`, `redis`) | 9 | 9 passed | channel message 1,046,181; frame 422,681; identity 459,270; origin 4,997,280; query 472,815; stream token 450,270; pg notifications 79,767; redis reply 1,280,757; redis member 5,534,804 |
| `pkg/vein/storage` (+ `media`, `s3`) | 16 | 16 passed | Range 1,359,966; crop/pad 903,225; duration 4,655,675; exact duration 5,907,650; filename 639,723; variant plan 15,154,974; blob tokens 487,123; disk tokens 996,516; probe JSON 2,659,334; probe bytes 2,177,178; request reader 1,789,721; stored type 747,530; s3 key 1,298,173; s3 type 1,458,773; s3 endpoint 2,808,848; s3 error body 282,510 |
| `apps/vein` | 11 | 11 passed | 626,176; 303,893; 194,768; 1,417,459; 454,375; 455,067; 305,656; 114,974; 204,813; 357,539; 437,228 (in name order) |
| `pkg/vein/dom` | 6 | 6 passed | node id 246,839; parse 144,348; plain_text 83,873; sanitize 53,644; sanitize_embeds 37,786; select 226,644 |
| `pkg/vein/crypto` | 5 | 5 passed | message with expiry 6,898; seal under a rotated ring 2,797; open 1,752,399; password_verify 660,871; verify/decrypt 395,623 |
| `pkg/vein/html` | 1 | passed | 212,379 |
| `pkg/vein/turbo` | 1 | passed | 645,385 |
| `tools/vein-embed` | 1 | passed | 545,275 |
| `pkg/vein/record` | 6 | 6 passed | sealed value 6,505; signed id 304,975; signed payload 374,295; enum integer 8,178,788; stored bytes never open 27,606; enum text 4,873,456 |
| `pkg/vein/i18n` | 5 | 5 passed | Tag.parse 3,446,306; locale file 679,163; locale folder 201,831; negotiate 762,242; t_with 1,005,480 |
| `pkg/vein/job` (+ `recurring`, `steps`) | 5 | 5 passed | 633,471; 262,773; 456,187; 1,737,994; 11,824,062 |
| `pkg/vein/mail` (+ `smtp`) | 4 | 4 passed (2 smtp `property` tests skipped: "not a seeded test") | Address.parse 2,785,830; encode 32,320; builders 96,521; smtp reply 515,976 |
| `pkg/vein/mime` | 4 | 4 passed | 217,397; 76,758; 146,151; 232,656 |
| `pkg/vein/gen` (+ `generators`) | 3 | 3 passed | 391,183; mailbox pattern 5,562; manifest 194,446 |
| `tools/vein-accept` | 3 | 3 passed | 409,672; 523,799; 674,746 |
| `tools/vein-check` | 3 | 3 passed | 304,520; 181,635; 152,726 |
| `pkg/vein/assets` | 2 | 2 passed | 795,148; 871,488 |
| `examples/blog` | 2 | 2 passed | 1,627,428; 1,028,824 |
| `pkg/vein/richtext` | 2 | 2 passed | 991,668; 12,010,921 |
| `pkg/vein/template` | 2 | 2 passed | 398,287; 96,962 |
| `pkg/vein/cache/redis` | 1 | passed | 764,999 |

The web unit's build started at 10:57, before 0c53c2d (11:03) changed three of its tests, so
those three were run again at 300 s each on the final text (the "re-run" counts above; all pass).
The slow tests (a session round trip in 5 minutes: 3,815 cases; a rotated-ring seal: 2,797) are
the ones that run AES-GCM and HKDF on the VM.
