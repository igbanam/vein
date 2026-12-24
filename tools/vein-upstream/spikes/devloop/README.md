# Spike S9: the dev loop (WP-04, Task 11)

> Evidence for ruling S9 at Blood 0.0.22. Not run by the gates; may stop building as pkg/ and examples/ change. Not current guidance.

## Question

How long does the dev loop take: notice a change by polling, rebuild with `blood build --dev`,
restart? Pass: median under three seconds from saving a one-line edit in the skeleton to the
first successful response (work packages 5).

## Method

`devloop_spike` is a standalone package (not a workspace member). Blood 0.0.22.

- `devloop_spike stage ROOT DIR` copies `pkg/` and `examples/blog` into a new workspace at
  `DIR` (a workspace cannot name members outside its folder; see `../embed/README.md`).
- `devloop_spike run DIR PORT EDITS DB`:
  1. removes `blog.db` (and `-wal`, `-shm`), runs `blood --db DB build --dev blog.main`, then
     `blog db migrate`, and starts `blog serve PORT` as a child process (own process group);
  2. waits until `GET /posts` answers 200;
  3. for each edit: changes `<h1>Posts</h1>` to `<h1>Posts!</h1>` (and back on the next edit)
     in `blog/app/views/posts/index.blood`, then runs the watcher loop. The loop sleeps 300 ms,
     then reads the modification time of every `.blood` file under `blog/` with
     `std.sys.Fs.list` and `std.sys.Fs.stat`, until the snapshot differs. It rebuilds with
     `blood build --dev` while the old server keeps serving, stops the old server
     (`IoChild.abort`), starts the new binary, and polls `GET /posts` over a raw TCP socket every
     5 ms until a 200 answer contains the edited heading.
  4. stops the server and restores the view.

  The edit is written just after a poll, so detection always waits a full interval (the worst
  case; on average a save lands mid-interval, about 150 ms sooner). `total` runs from the
  write to the first response that shows the edit.
- Port 3123 (3000 is held by an unrelated process on this machine). After every run,
  `lsof -iTCP:3123 -sTCP:LISTEN` and `pgrep -fl "blog serve"` found nothing left running.
- The poll and measurement code makes the program longer than the brief's 40 lines; the watcher
  itself (snapshot, compare, rebuild, restart) is the loop in `run` plus `snapshot`, `walk`,
  `rebuild` and `start`.

Commands, from this folder (`R` is the repository root, `S` a scratch folder):

```sh
blood build devloop_spike.main -o $S/devloop_spike
$S/devloop_spike stage $R $S/app
$S/devloop_spike run $S/app 3123 10 $S/db
```

The machine was shared throughout: load average about 12 during run 1, and 19 to 24 during
run 3 (15 cores; an unrelated process at about 370% CPU and other agents' `blood` builds). Run 1
had no `kill_ms` column; it was added for runs 2 and 3.

## Raw numbers (ms)

Run 1 (load about 12):

| edit | detect | build | restart | total |
|---|---|---|---|---|
| 1 | 309 | 1532 | 551 | 2393 |
| 2 | 311 | 1654 | 303 | 2269 |
| 3 | 311 | 1761 | 305 | 2378 |
| 4 | 310 | 1894 | 300 | 2505 |
| 5 | 309 | 2263 | 313 | 2886 |
| 6 | 307 | 1772 | 400 | 2480 |
| 7 | 320 | 2477 | 312 | 3110 |
| 8 | 307 | 1569 | 307 | 2184 |
| 9 | 311 | 4107 | 313 | 4732 |
| 10 | 309 | 1984 | 308 | 2602 |

Run 2:

| edit | detect | build | kill | restart | total |
|---|---|---|---|---|---|
| 1 | 311 | 3948 | 1 | 315 | 4575 |
| 2 | 314 | 2437 | 1 | 342 | 3094 |
| 3 | 313 | 1681 | 1 | 291 | 2286 |
| 4 | 309 | 1634 | 0 | 293 | 2237 |
| 5 | 311 | 1825 | 0 | 297 | 2434 |
| 6 | 314 | 4126 | 1 | 300 | 4741 |
| 7 | 310 | 2463 | 1 | 318 | 3092 |
| 8 | 319 | 2772 | 1 | 383 | 3475 |
| 9 | 311 | 2459 | 1 | 325 | 3096 |
| 10 | 311 | 1600 | 0 | 300 | 2212 |

Run 3 (load 19 to 24):

| edit | detect | build | kill | restart | total |
|---|---|---|---|---|---|
| 1 | 313 | 6067 | 2 | 335 | 6717 |
| 2 | 323 | 2431 | 1 | 323 | 3078 |
| 3 | 308 | 2550 | 2 | 322 | 3181 |
| 4 | 312 | 2783 | 1 | 369 | 3465 |
| 5 | 314 | 2780 | 1 | 321 | 3416 |
| 6 | 313 | 2904 | 1 | 313 | 3532 |
| 7 | 315 | 2858 | 1 | 390 | 3564 |
| 8 | 310 | 2891 | 1 | 338 | 3540 |
| 9 | 310 | 3646 | 1 | 322 | 4279 |
| 10 | 314 | 2739 | 1 | 303 | 3357 |

`restart` includes `kill`, and covers stopping the old server, starting the new one and the
first good answer.

## Medians and spread (ms)

| | detect | build | restart | total median | total min to max |
|---|---|---|---|---|---|
| run 1 | 310 | 1833 | 310 | 2493 | 2184 to 4732 |
| run 2 | 311 | 2448 | 308 | 3093 | 2212 to 4741 |
| run 3 | 313 | 2821 | 323 | 3499 | 3078 to 6717 |
| all 30 | 311 | 2461 | 314 | 3095 | 2184 to 6717 |

Killing the old server takes about 1 ms. The new server needs about 300 ms from spawn to its
first answer, every time. The `--dev` build is 60 to 90% of the total and is what the machine
load moves.

## Answer

Borderline, and not reliably under three seconds on this machine: the median was 2.49 s in the
least loaded run and 3.09 s and 3.50 s in the next two (3.10 s over all 30 edits); single edits
took up to 6.7 s. Best case is about 2.2 s (0.3 s poll + 1.6 s build + 0.3 s restart). Taken as
failed, so the fallback applies: `vein dev` keeps the old process serving until the new binary
is ready, and polls only `app/`, `config/` and `db/`. The loop measured here already keeps the
old server up through the build, so the remaining gap is the ~0.3 s between kill and the new
server's first answer. Closing that needs the new process to bind before the old one stops
(port reuse or a hand-over).

S9 failed as measured; WP-38 implements the hand-over in `vein dev` and re-measures against the
3 s target on an idle machine (P39).

This spike's watcher polls every `.blood` file under `blog/`, while `vein dev` polls only
`app/`, `config/` and `db/`, so the measured detection is slightly pessimistic.

Side note: after a server is killed, `blog.db-shm` stays behind; deleting only `blog.db` and
migrating again fails with `Error.Busy`. Remove all three files together.
