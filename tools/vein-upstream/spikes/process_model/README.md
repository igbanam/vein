# Spike S4: the process model for web, jobs and live updates

**Question.** Design C23 runs one reactor per process with handlers inline, more processes on
the same socket or queue for throughput, and live updates fed from the server tick. Measured
here: (a) the skeleton as is; (b) two and four processes sharing the port; (c) the same handler
with a 20 ms sleep standing in for a slow database, in (a) and (b); upstream's worker lanes and
whether `sql.Db` can be reached from a worker; whether the root can reach upstream's SSE hub,
the server tick and the WebSocket upgrade; whether two job worker processes claim each row once.

Machine: Apple M5 Pro, 15 cores, macOS (Darwin 27.2), Blood 0.0.22, release builds. Other
agents were building on the same machine during the runs, so absolute numbers are noisy; the
same scenario varied by up to 2x between runs. Rows are compared within a run.

## The package

A copy of the skeleton's request path (`site.blood`: `Post`, `Posts`, `Site`, `Site.Web` with
the controller layers provided per request), with the `vein.*` stand-ins replaced by their
upstream equivalents so the package stands alone (`vein.web.catch_all` by the same routes,
`vein.html` views by `http.HtmlBuf`). `Posts.Live(delay_ms)` sleeps on the reactor thread before
the query; `Site.Web(delay_ms, worker)` writes `X-Worker` so the client sees which process or
reactor answered. `examples/blog` was not edited.

```sh
blood pkg lock                                    # once; package.lock is not kept
blood build process_model.main --release -o /tmp/pm/process_model
cd /tmp/pm
./process_model seed pm.db
./process_model compare pm.db 3301 . [FILTER]     # every web scenario, about 7 minutes
./process_model jobs jobs.db                      # Step 4
blood test                                        # Step 3, in this folder
```

`compare` and `jobs` start the servers, clients and workers as child processes of the same
binary (`std.sys.Process.run_status` with a run budget), wait for them, and delete the
histogram files. Servers stop themselves from their tick after 24 s. Delete `pm.db*` afterwards.

## The load generator

`load.blood`, over upstream's `http.Client.Reactor` (keep-alive pooling; `allow_http`,
`allow_private_ips`, `max_idle_per_host 64`, `max_conns_per_host 64`). Each connection is a
forked task sending `GET /posts/1` back to back for 20 s and timing every request with
`std.perf.now_ns` on the client side into a histogram of 1 µs buckets (exact values kept above
200 ms). Histograms are merged by adding bucket counts across tasks and across client processes;
p50, p95, p99 and max are nearest-rank on the merged histogram. No percentile is averaged.

**One client process cannot drive 64 connections.** Against one server: one client process with
64 connections reached 23,272 req/s; two processes with 32 each, 35,133 together; four with 16
each, 45,233; eight with 8 each, 44,467. So the client is saturated near 23k req/s per process,
and four processes are enough to saturate one server. Every row below uses **4 client processes
x 16 connections = 64 connections**. With the pool's default `max_idle_per_host` (8), 56 of the
64 connections were closed after each request and the client ran out of ephemeral ports
(`connect: 127.0.0.1:3301: Can't assign requested address`); the run raises it to 64.

## Raw numbers (Step 2)

Final run (`compare`, the code as committed). `by worker` counts answers per `X-Worker` value
(the lane rows carry no header and count as 0).

| scenario | requests | req/s | p50 µs | p95 µs | p99 µs | max µs | failed | non-200 | by worker 0/1/2/3 |
|---|---|---|---|---|---|---|---|---|---|
| (a) 1 process, SQLite | 1112116 | 55605 | 1039 | 2011 | 2456 | 6292 | 0 | 0 | 1112116/0/0/0 |
| (b) 2 processes, SQLite | 980935 | 49046 | 1159 | 2293 | 3047 | 16712 | 0 | 0 | 0/980935/0/0 |
| (b) 4 processes, SQLite | 897432 | 44871 | 1215 | 2486 | 3556 | 148731 | 0 | 0 | 0/897432/0/0 |
| (c/a) 1 process, 20 ms | 949 | 47 | 1417721 | 1467827 | 2821898 | 2912195 | 0 | 0 | 949/0/0/0 |
| (c/b) 2 processes, 20 ms | 842 | 42 | 1605078 | 1748333 | 3200558 | 3337359 | 0 | 0 | 0/842/0/0 |
| (c/b) 4 processes, 20 ms | 837 | 41 | 1631661 | 1682037 | 3234512 | 3322427 | 0 | 0 | 0/0/837/0 |
| (d) 1 process, 2 reactors, SQLite | 1244701 | 62235 | 850 | 2182 | 4138 | 76664 | 0 | 0 | 602944/641757/0/0 |
| (d) 1 process, 4 reactors, SQLite | 1237468 | 61873 | 817 | 2342 | 4534 | 164479 | 0 | 0 | 218476/179605/442185/397202 |
| (d) 1 process, 4 reactors, 20 ms | 3160 | 158 | 27769 | 1571518 | 1589638 | 3149499 | 0 | 0 | 775/774/838/773 |
| (d) 1 process, 16 reactors, 20 ms | 12562 | 628 | 56070 | 255916 | 468553 | 532713 | 0 | 0 | 775/792/784/784 |
| (e) 1 process, worker lane x4, 20 ms | 3112 | 155 | 414651 | 472378 | 492829 | 512201 | 0 | 0 | 3112/0/0/0 |
| (e) 1 process, worker lane x16, 20 ms | 11564 | 578 | 103482 | 148420 | 161795 | 180463 | 0 | 0 | 11564/0/0/0 |
| (e) 1 process, worker lane x4, SQLite | 6941 | 347 | 196394 | 265959 | 422268 | 1083689 | 0 | 0 | 6941/0/0/0 |
| (f) 1 process, Exchange root, SQLite | 950865 | 47543 | 1201 | 2362 | 2737 | 25751 | 0 | 0 | 950865/0/0/0 |

Earlier runs of the same code before lint-only edits (req/s; p50/p99 µs):

| scenario | run 1 | run 2 | run 3 |
|---|---|---|---|
| (a) 1 process, SQLite | 44868; 1203/4442 | 56703; 1011/2247 | 28101 and 38445 (interleaved with f) |
| (b) 2 processes, SQLite | 47217; 1178/2800 | 57218; 1004/2251 | |
| (b) 4 processes, SQLite | 45144; 1230/3832 | 55759; 1033/2293 | |
| (c/a) 1 process, 20 ms | 48; 1397353/2784655 | | |
| (c/b) 2 / 4 processes, 20 ms | 42 / 41 | | |
| (d) 2 reactors, SQLite | 71336; 745/3432 | 67100; 820/3281 | |
| (d) 4 reactors, SQLite | 61969; 792/5198 | 63921; 825/3987 | |
| (d) 4 / 16 reactors, 20 ms | 161 / 659 | | |
| (e) lane x4 / x16, 20 ms | 164 / 640 | | |
| (e) lane x4, SQLite | 490; 137140/319667 | 304; 207843/499967 | |
| (f) Exchange root, SQLite | | | 36430 and 41713 (interleaved with a) |

The first full run, before rows (d) to (f) existed: (a) 36293 req/s, p50/p99 1308/9282 µs;
(b) 2 processes 35852, 1391/7385; (b) 4 processes 43422, 1270/4175; (c) 47, 47 and 47 req/s;
again every multi-process run answered from one process.

### Processes sharing the port (b, c/b)

Each `serve` process binds with `std.sys.ListenOptions { reuse_port: true }` and serves through
`http.serve_on`. On this macOS kernel **every connection went to one process** in every
multi-process run (the `by worker` column). With four processes bound 0.3 s apart, 20 of 20
fresh `curl` connections went to the last one to bind (`20 X-Worker: 3`). So on macOS N
processes on one port give no more throughput than one, slow database or not. Linux spreads
`SO_REUSEPORT` connections across the sockets; that could not be measured on this machine.

### A slow database (c)

A 20 ms sleep on the reactor thread caps one reactor at 50 req/s (measured 47 to 48), and every
connection waits for every other: p50 1.4 s for 64 connections.

### Several reactors in one process (d)

`serve-reactors` forks N tasks; each provides its own `sql.sqlite.Open` and `Site.Web` and runs
`http.serve_on` on the same listener. This compiles (a forked task may open its own `sql.Db`
layer) and works on macOS: on SQLite, 2 reactors gave 1.1 to 1.6 times one reactor; with
20 ms, 16 reactors gave 628 to 659 req/s (16 x 50 = 800 at most). Accepts are uneven (one
reactor took 442,185 requests, another 179,605) and a connection stays on its reactor, so a
blocked reactor makes its connections wait: p95 0.26 to 1.6 s with 20 ms.

### Worker lanes (e)

The direct form is refused. A `WorkerHandler` layer that needs `sql.Db`, compiled in a scratch
copy of this package (`direct.blood`):

```
[check] rejected layer_service_mismatch: this layer implements `shareable service http.WorkerHandler`, whose ops parallel workers may call at once, but it needs `sql.Db`, which a worker cannot forward: mark `sql.Db` `shareable` too, or drop `shareable` from the service (process_model.Lane.Direct) at direct.blood:4:1
```

Needing the controllers instead (`needs { Posts }`, where `Posts.Live` needs `sql.Db`):

```
[check] rejected layer_service_mismatch: this layer implements `shareable service http.WorkerHandler`, whose ops parallel workers may call at once, but it needs `process_model.Posts`, which a worker cannot forward: mark `process_model.Posts` `shareable` too, or drop `shareable` from the service (process_model.Lane.Controllers) at direct.blood:4:1
```

What compiles (`lane.blood`): a `Lane.Site` worker handler that needs only `std.sys.Fs` and
`std.sys.Clock` and provides `sql.sqlite.Open`, the controllers and `Site.App` inside each
request, behind an `http.Exchange` root that routes every path with `BodyPlan.Worker`. Opening
SQLite per request is the cost: 4 workers serve 304 to 490 req/s on SQLite (8 to 13 ms per
request) and 155 to 164 req/s with 20 ms (4 to 6 ms over the sleep). With 16 workers and 20 ms
the lane is the fairest model measured (578 to 640 req/s, p99 117 to 162 ms), because requests
queue for any free worker instead of waiting behind one reactor.

### The exchange root (f)

The `Live.Root` exchange of Step 3 over the same `Site.Web`, served by `serve_exchange_on`:
36,430 to 47,543 req/s against 28,101 to 56,703 for the plain `http.App` root across the runs,
within the spread.

## Step 3: live updates from the root

An `http.App` root cannot serve a live stream. `App.handle` answers a buffered `http.Response`;
`serve_with` and `serve_on_signals` need `App` but not `SseHub`; upstream's dispatch for the
`App` path delivers no hub frames (`AppDispatchOps.deliver` in `server/app_service.blood`
returns an empty list). The tick of `serve_with` is a closure the app can run, but there is no
connection for it to publish to.

The root that can is an `http.Exchange` (`live.blood`): `Live.Root` registers the app's routes
(`http.App.routes`), `/live` with `add_stream`, and `/ws` with `RouteKind.Upgrade`. `/live`
subscribes the connection in `http.SseHub` and returns `Outcome.Sse`; `/ws` answers `101` with
`Sec-WebSocket-Accept` through `Outcome.Upgrade`, and `on_upgrade` receives the detached
connection and writes one text frame; everything else is `Outcome.Reply(http.App.handle(mut req))`.
The tick is the `http.Ticker` service that `serve_exchange_on` and `BoundServer.run_on_signals`
call: `Live.Pump` publishes one event per tick while anyone listens.

`live_tests.blood`, `blood test` in this folder:

```
ok listed=0 picked=3 executed=3 passed=3 failed=0 skipped=0 refused=0
```

- "the root exchange streams two events fed from the server tick": `http.Client.open` on
  `/live`, two distinct `data: tick n` lines read with `Client.read_body`.
- "the same root still answers the app's routes": `/up` answers 200 through `App.handle`.
- "the same root upgrades a WebSocket and owns the connection": status line
  `HTTP/1.1 101 Switching Protocols`, then a frame decoded by `http.ws_decode_frame` reading
  `hello from the root`.

No second listener is needed.

## Step 4: job workers

`jobs` creates 1,000 rows in one SQLite file (`sql.sqlite.Open`, WAL), starts two `claim`
processes at once, and checks the table. Each worker loops on the S8 claim statement
(`UPDATE jobs SET claimed = 1, worker = $w, claims = claims + 1 WHERE id = (SELECT id FROM jobs
WHERE claimed = 0 ORDER BY id LIMIT 1) RETURNING id`, `busy_ms: 5_000`) and sleeps 2 ms per
job so the two overlap.

```
worker 0 (claimed, failed statements | stderr): 501 0 |
worker 1 (claimed, failed statements | stderr): 499 0 |
rows 1000, unclaimed 0, claimed other than once 0, by worker 0: 501, by worker 1: 499, wall 1439 ms
```

Five runs with the 2 ms of work: 501/499, 501/499, 500/500, 501/499, 500/500; never a row
claimed twice or left unclaimed, never a failed statement. Without the work (three runs) one
worker often finished before the other started (986/14, 49/951, 0/1000), also with every row
claimed once. Also found: `sql.exec_script` refuses a recursive `WITH ... INSERT` with
`Error.Usage`, so the rows are inserted one statement each.

## Answer

- **Web:** C23 stands. One reactor per process with handlers inline is the default; on SQLite
  it served 28k to 57k req/s at p99 2.2 to 18 ms with 64 connections. `--workers N` (N
  processes, `SO_REUSEPORT`) is the scaling path for Linux; on macOS it adds nothing, because
  the kernel gives every connection to one process. A blocking database caps one reactor at
  1/latency (47 req/s at 20 ms); in-process reactors and worker lanes both raise that (to 628
  and 578 req/s) but each needs the server, not `main`, to open the database layers, which is a
  seam change not made for version 1.
- **Jobs:** C23 stands. Two worker processes over one SQLite file with the one-statement claim
  took every row exactly once.
- **Live updates:** the root must be an `http.Exchange`. From it the SSE hub, the server tick
  (`http.Ticker`) and the WebSocket upgrade are all reachable on the same listener; the
  `http.App` root cannot reach any of them. The app's `Site.Web` stays an `http.App` under the
  exchange; the exchange costs nothing beyond the run-to-run spread.
