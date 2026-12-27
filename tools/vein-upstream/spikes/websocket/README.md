# Spike S12: a WebSocket read and written from the server tick

> Evidence for ruling S12 at Blood 0.0.23 (wave 3, Task 1, Step 3). Not run by the gates; it
> opens a loopback port, so it is a recorded spike run, not a package test (PF-21). It may stop
> building as Blood changes. Not current guidance.

**Verdict: PASS** (22 of 22 recorded runs in batches A to D, plus 5 earlier runs before the idle phase was added).
WebSocket channels can stay in version 1 (W3-31 does not apply; Task 13 runs).

## Question

Can a detached connection be read and written without blocking from the server tick on 0.0.23,
so that `vein.cable` can drive WebSockets from `Site.Tick` on the same reactor as the app
(design 9.13; owner Q3)? Pass, from the plan: three echoes in order within 1 s; the server keeps
answering plain `GET /up` meanwhile; no reactor stall over 100 ms, measured from the tick
timestamps.

## The package

A standalone package (not a workspace member), pinned to 0.0.23, depending on `http` only.

- `live.blood`
  - `Spike.Root: http.Exchange`, built from spike S4's `Live.Root`: `GET /up` answered inline
    (`200 up`), `GET /ws` registered with `RoutePolicy { route_kind: .Upgrade }` and answered
    `101` with `Sec-WebSocket-Accept` through `Outcome.Upgrade`. `on_upgrade` takes the
    `DetachedConn`, calls `into_fd()`, and hands the raw descriptor (`std.os.into_raw`) and any
    already-buffered bytes to `Sockets.adopt`; it returns `.None` (ownership taken).
  - `Sockets.Live: Sockets needs { std.sys.Net }`: the state is a
    `std.sync.Shared<std.sync.Mutex<Vec<Conn>>>` held by the layer, which both the root and the
    ticker need. `Conn` keeps the raw descriptor, the undecoded bytes, and whether it is
    non-blocking yet.
  - `Sockets.service(now_ms)`, called by the tick: for each socket, rebuilds an `std.os.Fd`
    (`std.os.from_raw`), switches it non-blocking once (`std.sys.Net.set_nonblocking(fd, true)`),
    reads once with `std.sys.Net.recv_upto(fd, mut buf, 4096)` (a `WouldBlock` failure means no
    data; it is matched as `std.sys.IoError { kind: .WouldBlock, .. }`), decodes every whole frame
    with `http.ws_decode_frame(rx, 65_536)`, echoes a text frame unmasked with
    `http.ws_encode_frame(true, WS_OPCODE_TEXT, payload, .None)` and `std.sys.Net.send`, answers a
    ping with a pong and a close with a close (then closes the descriptor), and gives the
    descriptor back (`std.os.into_raw`). It records each tick's `now_ms` gap and the time its body
    ran (`std.perf.now_ns`).
  - `Spike.Tick(limit_ms): http.Ticker` calls `Sockets.service` and stops the server after
    `limit_ms` (2 s). The server is `http.serve_exchange_on(listener, ServeOptions { tick_ms:
    .Some(50) })` with `WorkerLane.None`, `PipeLane.None`, `SseHub.None`.
- `main.blood`: per run, a fresh loopback listener (`http.listen(0)`), the server forked, and an
  in-process client on the main task: `http.WsConn.connect("ws://127.0.0.1:<port>/ws", ...)`
  (as S4's client), three `send_text` (`one`, `two`, `three`) each followed by a `GET /up`
  (`http.Client.Reactor`), then `next_event` until three text echoes; then 300 ms holding the
  socket open and idle while asking `GET /up` back to back (so several ticks find nothing to
  read); then `WsConn.close(1000)`. Per run it prints one line and PASS or FAIL against the
  criteria (echoes `one,two,three` in order; `echo_ms` ≤ 1000, from the first send to the third
  echo; every `/up` answered 200; `max_tick_gap_ms` ≤ 100; exactly one close frame answered by
  the server). `WsConn.close` returns nothing, so the client side of the close is not observable;
  the server's count of answered close frames is the check.

```sh
# from a scratch copy of this folder, outside the checkout, with its own store
export PATH=$HOME/.blood/toolchains/v0.0.23:$PATH
export BLOOD_DB=<tmp>/stores/ws
blood pkg lock                     # package.lock is not kept
blood build websocket_spike.main --release -o <tmp>/bin/websocket_spike
<tmp>/bin/websocket_spike 5       # RUNS (default 5)
```

## Runs

Machine: Apple M5 Pro, macOS (Darwin 27.2), Blood 0.0.23, release build, 2026-12-26. Other
agents were building on the machine (load average 5 to 10 during the runs). `ticks` is 41 for a
2 s server at 50 ms. `would_block` counts tick reads that found nothing (the idle phase);
`closes_answered` counts close frames the server answered.

Batch A (`websocket_spike 7`, the code as committed):

| run | echoes | echo_ms | `/up` 200 | `/up` max ms | max tick gap ms | max tick body µs | would_block | closes answered | errors |
|---|---|---|---|---|---|---|---|---|---|
| 1 | one,two,three | 49 | 3786/3786 | 12 | 57 | 37 | 5 | 1 | 0 |
| 2 | one,two,three | 49 | 5817/5817 | 2 | 52 | 22 | 6 | 1 | 0 |
| 3 | one,two,three | 50 | 5269/5269 | 0 | 51 | 32 | 6 | 1 | 0 |
| 4 | one,two,three | 50 | 4928/4928 | 2 | 53 | 23 | 6 | 1 | 0 |
| 5 | one,two,three | 50 | 5397/5397 | 0 | 51 | 35 | 6 | 1 | 0 |
| 6 | one,two,three | 50 | 5420/5420 | 0 | 51 | 35 | 6 | 1 | 0 |
| 7 | one,two,three | 51 | 4977/4977 | 0 | 51 | 61 | 6 | 1 | 0 |

Batch B (`websocket_spike 5`, the same code, rebuilt from the committed files):

| run | echoes | echo_ms | `/up` 200 | `/up` max ms | max tick gap ms | max tick body µs | would_block | closes answered | errors |
|---|---|---|---|---|---|---|---|---|---|
| 1 | one,two,three | 49 | 7523/7523 | 0 | 52 | 21 | 6 | 1 | 0 |
| 2 | one,two,three | 50 | 8219/8219 | 0 | 52 | 26 | 6 | 1 | 0 |
| 3 | one,two,three | 51 | 9057/9057 | 2 | 52 | 44 | 6 | 1 | 0 |
| 4 | one,two,three | 50 | 8161/8161 | 2 | 52 | 23 | 6 | 1 | 0 |
| 5 | one,two,three | 49 | 7145/7145 | 1 | 53 | 21 | 6 | 1 | 0 |

Batch C (`websocket_spike 5`, after review: the verdict also requires `closes_answered == 1`):

| run | echoes | echo_ms | `/up` 200 | `/up` max ms | max tick gap ms | max tick body µs | would_block | closes answered | errors |
|---|---|---|---|---|---|---|---|---|---|
| 1 | one,two,three | 50 | 9057/9057 | 1 | 51 | 54 | 6 | 1 | 0 |
| 2 | one,two,three | 51 | 9382/9382 | 1 | 52 | 57 | 6 | 1 | 0 |
| 3 | one,two,three | 50 | 6491/6491 | 0 | 51 | 68 | 6 | 1 | 0 |
| 4 | one,two,three | 49 | 11034/11034 | 0 | 52 | 38 | 6 | 1 | 0 |
| 5 | one,two,three | 50 | 7933/7933 | 1 | 54 | 69 | 6 | 1 | 0 |

(Run 5 counted 40 ticks.) Batches A and B were judged without the close criterion; every one of
their runs also answered exactly one close. Batch B run 3 and batch C run 1 both answered 9,057
`/up` requests; both figures are as the program printed them (a coincidence, not a copying
error).

Batch D (`websocket_spike 5`, after the second review: a close counts as answered only when
`std.sys.Net.send` of the close frame succeeded; a failed send counts as an error):

| run | echoes | echo_ms | `/up` 200 | `/up` max ms | max tick gap ms | max tick body µs | would_block | closes answered | errors |
|---|---|---|---|---|---|---|---|---|---|
| 1 | one,two,three | 50 | 9700/9700 | 0 | 54 | 56 | 6 | 1 | 0 |
| 2 | one,two,three | 51 | 6066/6066 | 0 | 52 | 63 | 6 | 1 | 0 |
| 3 | one,two,three | 51 | 10332/10332 | 0 | 55 | 45 | 6 | 1 | 0 |
| 4 | one,two,three | 51 | 8580/8580 | 9 | 52 | 55 | 5 | 1 | 0 |
| 5 | one,two,three | 52 | 8611/8611 | 8 | 54 | 45 | 5 | 1 | 0 |

(Every run of batch D counted 40 ticks.)

Earlier (before the idle phase; `/up` asked 4 times; same server code): 5 of 5 PASS, `echo_ms`
49 to 51, max tick gap 51 to 52 ms, max tick body 21 to 80 µs, `would_block` 0.

`echo_ms` ≈ 50 is one tick: the three messages arrive between two ticks and are echoed by the
next one. The worst tick gap over 22 runs was 57 ms (period 50 ms); the worst tick body 69 µs.

## Negative control (the measurement catches a stall)

The same program with `set_nonblocking(fd, false)` (a scratch copy only; not committed): the
tick's `recv_upto` waits on the idle socket, and the run fails:

```
run 1: FAIL echoes=one,two,three echo_ms=50 up=873/874 up_max_ms=30001 ticks=3 max_tick_gap_ms=30001 max_tick_body_us=30001199 ...
```

The whole reactor stopped for 30 s (the client's `/up` timed out), so a blocking read in the tick
is visible in both the tick gap and `/up`.

## What this means for Task 13 (WP-34b)

- The root can own an upgraded socket and the tick can serve it on the same reactor, without a
  second listener or loop (Q3 option (b) is not needed).
- Each read is one `recv_upto` per socket per tick on a non-blocking descriptor; a `WouldBlock`
  failure is matched by pattern. Writes used `std.sys.Net.send`; on a non-blocking socket it can
  send part of the bytes and then fail `WouldBlock` without saying how much went out (its
  documentation), so the cable must write with `std.sys.Net.send_from(fd, tx, from)` and keep an
  outgoing queue per socket (the spike's frames were a few bytes and never hit it).
- Latency is bounded by the tick period: a message waits up to one tick (`tick_ms`, 100 ms in
  generated apps, W3-16) before it is read and answered.
- Not measured here: many sockets, large frames, a client that never reads (Review Focus 6),
  fragmented frames. Upstream has no server-side WebSocket loop; `vein.cable` writes it (contracts
  20, W3-17).
