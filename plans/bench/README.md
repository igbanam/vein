# Benchmark baselines (design 10.7, ruling W4-39)

`blog.jsonl` was recorded on 2027-01-01 under Blood 0.0.30 (the 0.0.30 port, branch `up30` at
9eeb071; load average 3 to 4.5 on 15 cores, nothing else heavy running), by the command under
"Recording"; two compares right after exited 0 (instructions per iteration within 0.03% of the
baseline). It replaces the wave 4 recording under 0.0.25 (2026-12-29, trunk `wave-4` at a40b05a,
load average 1.9), against which the 0.0.30 build also compared with exit 0 before it was
replaced.

`blog.jsonl` holds the baselines of the four benchmarks in `examples/blog/bench.blood`:

| Benchmark | What it measures | Checksum |
|---|---|---|
| `blog.bench_plain_route` | `GET /` (the home page) through `Site.Web`: guards, visit, request layers, router, view in the layout, finish, log | 200 |
| `blog.bench_database_page` | `GET /posts/{id}`: reads the post and its cover's attachment, renders the post page | 200 |
| `blog.bench_index_of_50` | `GET /posts` with 50 stored posts: one query, 50 partials | 200050 |
| `blog.bench_job_round_trip` | `Jobs.Ping` enqueued in a committed transaction, claimed, performed by `run_job` and completed (`vein.job.perform_next`) | 1 |

All in memory (in-memory SQLite, `std.sys.MemFs`, fixed keys, clock and random source); no port
is opened. A baseline belongs to one machine and target (`aarch64-apple-darwin` here, an Apple
M5 Pro): compare only on the machine that recorded it.

## Comparing (the release candidate's verify)

From the repository root:

```text
blood bench --db <worktree>/.blood/store --hw --samples 30 --min-ms 900 --compare plans/bench/blog.jsonl examples/blog
```

Exit 0: no regression. Exit 2: a regression (`ALERT: BENCH_REGRESSION <name> …`). Exit 1: the
run could not be judged (a benchmark's checksum differs from the baseline's, the baseline file is
missing, or the build failed). What `blood bench` calls a regression is fixed in the toolchain; no
flag sets it. It is the same under 0.0.25 and 0.0.30 (re-checked 2027-01-01 with a throwaway
benchmark slowed on purpose: +1.5% instructions passed, +2.5% printed `inst_watch` and exited 0,
+4% alerted; +48 heap bytes at +1.2% passed, +80 at +2% and +128 at +1.6% alerted; the wall-time
and peak-memory rules were not re-measured, and `blood guide perf` says the same as under 0.0.25):

- instructions per iteration more than 3% above the baseline (2% to 3% prints `inst_watch` and
  exits 0);
- heap bytes per iteration more than 1% and at least 64 bytes above it; buffer copies more than
  0.5% and at least one above it (any, from zero);
- with instructions within 1% of the baseline's, a wall-time ratio whose 95% interval starts
  above 1.10 in the first pass, confirmed by two more passes of that benchmark
  (`wall_suspect …` then `ALERT … [3/3 passes]`, or `cleared … after 3 passes`);
- peak memory more than 10% and at least 4 MiB above it, in three passes of three.

`--hw` is required on both sides: without instruction counts `blood bench` does not judge wall
time at all and judges instructions not at all, leaving only heap bytes, copies and peak memory.

A wall-time alert with instructions, heap bytes and copies unchanged is first re-run once on an
idle machine: measured under load, the medians of three runs differed by up to 33%.

## Recording

On an idle machine, from the repository root, at the commit being released:

```text
blood bench --db <worktree>/.blood/store --hw --samples 30 --min-ms 900 --save plans/bench/blog.jsonl examples/blog
```

`--save` appends a record to the file rather than replacing it, so remove `plans/bench/blog.jsonl`
first (the file holds one record). Then run the comparing command above twice; both must exit 0
before the file is committed.
Re-record when the example changes what a benchmark's page or job does (its checksum changes,
and the compare exits 1), or when the toolchain moves (`docs/upgrading-blood.md`).
