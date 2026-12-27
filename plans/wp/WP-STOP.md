# WP-STOP: a stopping server says so (wave 3 checkpoint fix)

Branch `w3/stop`, worktree `../vein.worktrees/w3-stop`, cut from `wave-3` at 08f86c0.

## Read

`AGENTS.md`; `.superpowers/sdd/2026-12-26-vein-wave-3/impl-common.md`; `stop-ux-brief.md` (the
owner's request, the lead's measurements and rulings stop-1 to stop-5); `plans/wp/briefs/COMMON.md`;
upstream at 0.0.23 with `blood show`: `std.sys.Signals`, `std.sys.Signal`, `std.sys.Process`,
`std.sys.IoChild.try_wait`, `http.BoundServer.run_on_signals`, `http.LiveServerSignals`,
`http.bound_server_session_loop`, `http.bound_server_turn`.

## Scope

`pkg/vein/web/pipeline/serve.blood`, `pkg/vein/job/worker.blood`,
`pkg/vein/job/recurring/recurring.blood`, `pkg/vein/gen/generators/app/main_file.blood`,
`examples/blog/main.blood` (the relay line and its helper only), their tests, and this note. No
capability ceiling changed; no seam changed; no new dependency.

## What shipped, in one paragraph

A serving process logs `Info` `stopping: finishing open requests for up to 5 s` with
`signal=SIGINT` (or `SIGTERM`) on `vein.web.serve` the moment it reads its first stop signal, and
`Info` `stopped` with `drain_ms` when the server has returned. The worker parent logs `stopping
the workers` with the signal before it passes it on. `vein.job`'s worker and scheduler and the
generated `jobs relay` each log `Info` `stopping` with the signal when their loop reads it.
**Ruling stop-2 (a second Ctrl-C stops at once) did not ship**: the real run the brief requires
failed, so the message does not promise it (see "The run that decided stop-2").

## Lead rulings

Ruling stop-1: `serve` says it is stopping, at the signal, through a private `std.sys.Signals`
layer that delegates to the provided one, provided around `http.BoundServer.run_on_signals`
(lead). Shipped, with the message reworded as the brief orders when stop-2 fails: no "Ctrl-C
again stops now".

Ruling stop-2: a second `SIGINT` while draining stops at once with exit code 130 (lead). **Not
shipped**: the brief's condition ("if the second signal is not seen during the drain, STOP at
stop-1 and stop-3, word the message without 'Ctrl-C again', and report it") applies. I wrote it
(the `StopNow` seam over `std.sys.Process.exit`, the 130 exit, its tests), ran it, saw the second
signal ignored, and removed all of it. No other mechanism was tried.

Ruling stop-3: `serve` logs `Info` `stopped` with `drain_ms` (monotonic clock) when the server
returns (lead). Shipped.

Ruling stop-4: the worker parent logs `Info` `stopping the workers` with the signal before it
passes it on; a second Ctrl-C is passed on again only if the loop allows it simply, else the
workers' message leaves "Ctrl-C again" out (lead). Shipped as the second branch: with stop-2 gone
a second `SIGINT` would do nothing in a worker, so the parent does not pass it on again and no
message says "Ctrl-C again". (I had written the parent's polling wait that passes it on; it was
removed with stop-2, so `stop_children` is unchanged.)

Ruling stop-5: the worker, the scheduler and the generated relay each log one `Info` record at
the stop signal, no force (lead). Shipped, with one difference the lead should see: the worker's
record is `stopping` in both cases, never `stopping: finishing the job in hand` (ruling
stop-worker-wording below).

## Rulings (this part)

Ruling stop-wording: the server's record is `stopping: finishing open requests for up to <n> s`
— the brief's sentence without its second half, because the promise in that half is false at
0.0.23 — a message that promises a second Ctrl-C the server cannot see would be worse than
silence — cost if wrong: one string and its tests change when upstream reads signals while
draining.

Ruling stop-drain-text: the drain is printed as whole seconds when it is a whole number of
seconds (`5 s`, `1 s`) and as milliseconds otherwise (`500 ms`, `1500 ms`); a drain of 0 logs just
`stopping` — the brief says "whole milliseconds below a second" and is silent about 1.5 s; `1 s`
for 1500 ms would understate the wait — cost if wrong: a wording change.

Ruling stop-once: after the first stop signal the layer logs nothing more, whatever it reads
(`is_first_stop`) — the record is "the server is stopping", and a second one would say nothing
new; at 0.0.23 the server reads no signal after the first anyway — cost if wrong: none.

Ruling stop-hup: `SIGHUP` is never a stop signal and logs nothing here — upstream treats it as a
route reload (`LiveServerSignals.drain`), and `serve` watches only `SIGTERM` and `SIGINT` — cost
if wrong: none while `serve` does not watch `SIGHUP`.

Ruling stop-layer-test: the layer `StopNotice.Signals` keeps its state (`Shared<Mutex<Option<u64>>>`)
and delegates; its `try_recv` body is the free function `read_noting(mut since, w, drain_ms)`,
which the tests drive over `std.sys.Signals.Test` — at 0.0.23 a `priv layer` can be provided only
in the file that declares it ("file-private companion"), so a test file cannot provide it — cost
if wrong: the layer's four delegating operations and its three-line `try_recv` are covered by the
real runs below, not by a unit test.

Ruling stop-no-signal: `stopped` is logged whenever `run_on_signals` returns without failing; with
no stop signal noted `drain_ms` is 0 — upstream returns only after a stop, so this arm is for
safety — cost if wrong: a misleading 0 in a case that does not happen today.

Ruling stop-worker-number: the workers' `stopping` and `stopped` records carry no worker number
(two workers print two identical lines) — the brief fixes the fields; `a worker stopped pid=…`
from the parent already tells them apart — cost if wrong: one more field.

Ruling stop-worker-wording: `vein.job.work` logs `stopping` (field `signal`) when its loop reads
the signal, and never `stopping: finishing the job in hand` — the worker runs one job at a time on
one thread and reads signals only between jobs, so when it reads the signal no job is in hand: it
has just finished. Saying it *at the signal* while a job runs needs a second thread
(`std.tasks`), which `vein.job`'s ceiling (contracts 1: `.Clock, .Process`) does not have; the
brief says to stop and report rather than change a ceiling — cost if wrong: with a slow job the
terminal still shows nothing between Ctrl-C and the end of the job (measured below: 2.5 s of a
4 s job); the lead decides whether that is worth a ceiling change.

Ruling stop-targets: the worker logs on `vein.job.work`, the scheduler on `vein.job.schedule` (its
existing target), the relay on the app's name (its existing target, `NAME`) — each beside the
records the command already writes — cost if wrong: a target rename.

Ruling stop-relay-helper: the generated `main.blood` gets a private `stop_signal(signal) -> str`
(`SIGINT`, `SIGTERM`, else `another signal`) — `vein.job`'s `signal_name` is private and a public
one is a seam change — cost if wrong: six generated lines.

Ruling stop-digests: the three pinned API-app digests in
`pkg/vein/gen/generators/app/api_tests.blood` are re-recorded and their tests renamed ("the stop
fix recorded") — `main.blood` changed for every generated app, by design — cost if wrong: none;
the digests pin the new text.

## The run that decided stop-2

`examples/blog` built with this branch's first draft (the layer ended the process with 130 on a
second `SIGINT`), a TCP connection that sent no bytes (`sleep 30 | nc 127.0.0.1 3922`), `kill
-INT` twice one second apart. The `stopping` line below is the first draft's wording (first
draft, not shipped): the shipped record has no "Ctrl-C again stops now".

```
== serve no-bytes, INT then INT at 1 s: exit code 0 after 5.01 s (from the first signal)
INFO  vein.web.serve: listening addr=127.0.0.1 port=3922 worker=0
INFO  vein.web.serve: stopping: finishing open requests for up to 5 s; Ctrl-C again stops now signal=SIGINT   <- (first draft, not shipped)
INFO  vein.web.serve: stopped drain_ms=5002
```

Exit 0 after the whole drain, no `stopped at once` record: the second signal was never read.
The cause is upstream's, read with `blood show http.bound_server_turn` at 0.0.23:

```
r.wait_until(before_ms, wait_cap)?
if !r.is_draining() {
    ServerSignalOps.drain(handle)?
}
```

The server reads its signal watcher only while it is not draining. Once the first stop signal
has started the drain, `LiveServerSignals.drain` (the only caller of `Signals.try_recv`) is not
called again, so no layer over `std.sys.Signals` can see a second signal. The same run with the
shipped code is in the table below (row 7).

## Real runs (2026-12-27, macOS, Blood 0.0.23, `127.0.0.1`, ports 3920 to 3929)

Each process was started in its own process group with the default `SIGINT` disposition, left to
settle, then signalled; "after" is from the first signal to the process's exit.

### `./blog serve` (`examples/blog`, built from this branch)

| # | Open at the signal | Signal | Exit code | After | Before this fix |
|---|---|---|---|---|---|
| 1 | nothing | `INT` | 0 | 0.02 s | 0.01 s, silent |
| 2 | an idle keep-alive connection that got a reply | `INT` | 0 | 0.01 s | 0.02 s, silent |
| 3 | an open event stream (`/vein/cable/stream?s=…`, 200) | `INT` | 0 | 0.01 s | 0.02 s, silent |
| 4 | a connection that sent no bytes | `INT` | 0 | 5.02 s | 5.01 s, silent |
| 5 | a connection that sent half a request head | `INT` | 0 | 5.01 s | 5.02 s, silent |
| 6 | a connection that sent no bytes | `TERM` | 0 | 5.02 s | |
| 7 | a connection that sent no bytes | `INT`, `INT` 1 s later | 0 | 5.02 s | |
| 8 | a connection that sent no bytes | `INT` to the process group | 0 | 5.02 s | |

Row 1:

```
INFO  vein.web.serve: listening addr=127.0.0.1 port=3920 worker=0
INFO  vein.web.serve: stopping: finishing open requests for up to 5 s signal=SIGINT
INFO  vein.web.serve: stopped drain_ms=0
```

Row 4 (what the owner saw as a hang):

```
06:21:43.132344Z INFO  vein.web.serve: stopping: finishing open requests for up to 5 s signal=SIGINT
06:21:48.134549Z INFO  vein.web.serve: stopped drain_ms=5002
```

Row 6: `stopping: finishing open requests for up to 5 s signal=SIGTERM`, then `stopped
drain_ms=5002`. Row 7 (the shipped code): one `stopping … signal=SIGINT`, then `stopped
drain_ms=5003`; the second `SIGINT` changes nothing. Row 8: one `stopping`, `stopped
drain_ms=5002`.

### One Ctrl-C, one `SIGINT` (the process-group runs)

With stop-2 gone a doubled signal could no longer cut a drain short, but the runs were made and
none doubles it:

(a) `serve` alone, `kill -INT -<pgid>`: row 8 above. One `stopping` record, the drain runs.

(b) `serve --workers 2`, a no-bytes connection, `kill -INT -<pgid of the parent>`: exit 0 after
5.01 s. The workers are in their own groups, so only the parent gets the signal and passes it on
once:

```
INFO  vein.web.serve: worker started worker=1 pid=96302
INFO  vein.web.serve: worker started worker=2 pid=96303
INFO  vein.web.serve: workers started workers=2
INFO  vein.web.serve: listening addr=127.0.0.1 port=3925 worker=1
INFO  vein.web.serve: listening addr=127.0.0.1 port=3925 worker=2
06:22:09.105187Z INFO  vein.web.serve: stopping the workers signal=SIGINT
06:22:09.105240Z INFO  vein.web.serve: stopping: finishing open requests for up to 5 s signal=SIGINT
06:22:09.105241Z INFO  vein.web.serve: stopping: finishing open requests for up to 5 s signal=SIGINT
06:22:09.105310Z INFO  vein.web.serve: stopped drain_ms=0
06:22:09.105759Z INFO  vein.web.serve: a worker stopped pid=96302 exit="code 0"
06:22:14.107370Z INFO  vein.web.serve: stopped drain_ms=5002
06:22:14.107918Z INFO  vein.web.serve: a worker stopped pid=96303 exit="code 0"
```

The worker holding the connection drains for the 5 s; the other stops at once. `kill -TERM` to
the parent with nothing open: exit 0 after 0.01 s, `stopping the workers signal=SIGTERM`, two
`stopping … signal=SIGTERM`, two `stopped drain_ms=0`, two `a worker stopped`.

(c) `vein dev --port 3929` in `examples/blog`, a no-bytes connection, `kill -INT -<pgid>` (the
server shares `vein dev`'s group):

```
before: 1 server process(es)
vein dev exit code 130
+1 s … +4 s: 1 server process(es)
+5 s: 0 server process(es)
```

`vein dev` ends at once with 130 (it does not watch `SIGINT`; its own exit is out of scope). The
server gets one `SIGINT` and drains for the 5 s after `vein dev` has gone, unseen: `vein dev`
relays the server's output, so the `stopping` and `stopped` records are written to a reader that
has left. With `SIGINT` ignored in `vein dev` (how a background job of a non-interactive shell
starts) the same run showed the server's side: one `stopping … signal=SIGINT`, then `stopped
drain_ms=5004`. Finding for the lead (not fixed here): under `vein dev` a Ctrl-C returns the
prompt at once while the old server keeps the port for up to 5 s.

### The other long-running commands (a generated SQLite app at this branch's head)

Idle, and the worker with a 4 s job in hand (claimed about 1.5 s before the signal). "Before" is
the same app built from the trunk.

| Command | Signal | After | Before: printed at the signal | Now |
|---|---|---|---|---|
| `jobs work`, idle | `INT` | 0.51 s (0.03 to 0.51 s, up to `poll` = 1 s) | nothing | `vein.job.work: stopping signal=SIGINT` |
| `jobs work`, a 4 s job in hand | `INT` | 2.53 s | nothing (`job performed` at the job's end) | `job performed …`, then `vein.job.work: stopping signal=SIGINT`, both at the job's end |
| `jobs work`, a 4 s job in hand | `TERM` | 2.52 s | nothing | the same, `signal=SIGTERM` |
| `jobs schedule`, idle | `INT` / `TERM` | 0.52 s | nothing | `vein.job.schedule: stopping signal=SIGINT` / `SIGTERM` |
| `jobs relay`, idle (`queue.database.path` set) | `INT` / `TERM` | 0.52 s / 0.54 s | nothing | `stopapp: stopping signal=SIGINT` / `SIGTERM` |

```
06:35:34.840783Z INFO  stopapp: working env=development
06:35:38.858679Z INFO  vein.job.perform: job performed job=Ping queue=default id=1 attempt=1 duration_ms=4010 outcome=ok
06:35:38.858695Z INFO  vein.job.work: stopping signal=SIGINT
```

None of the three said anything before; each now says it once. The worker with a job in hand
still shows nothing until the job ends (ruling stop-worker-wording).

## `exit` and `defer`

Nothing in this branch calls `std.sys.Process.exit`: stop-2 did not ship, so no `defer` is
skipped. Every stop still returns through `serve`, closing the signal watcher and whatever the
app's `main` defers.

## Tests added

`pkg/vein/web/pipeline/serve_tests.blood` (13): the first interrupt logs that the server is
stopping, with the signal and the drain time; a termination signal logs that the server is
stopping, with its name; a hangup logs nothing and is not a stop signal; every answer of the
signal read is passed on unchanged; the stopping record is logged once, whatever signals follow
the first; an interrupt after a hangup is the first stop signal; the stopping message gives the
drain in seconds, in milliseconds, or not at all; a server with no drain logs only that it is
stopping; the time of the first stop signal is kept, not a later one's; a server that returns
logs that it stopped and how long the stop took; a server that returns without a stop signal logs
that it stopped in no time; the worker parent logs that it is stopping the workers, with the
signal; no stop record carries a path, an address or a secret.

`pkg/vein/job/worker_tests.blood` (5): the worker logs that it is stopping, once, with the signal
that stopped it; a termination signal is named in the worker's stopping record; the worker's
stopping record comes after the record of the job in hand; the worker's stopping record carries
no payload and no path; the signals a stopping command names are SIGINT and SIGTERM.

`pkg/vein/job/recurring/schedule_tests.blood` (1): the scheduler logs that it is stopping, once,
with the signal that stopped it.

`pkg/vein/gen/generators/app_tests.blood` (3): the relay logs that it is stopping, once, with the
signal that stopped it; the relay logs that it is stopping before it returns; the relay names the
two signals it watches. `examples/blog/app/jobs_tests.blood` (1): the relay names the signal that
stopped it. The three API-app digests are re-recorded.

The tests of stop-2 (a second interrupt ends through the seam with 130; a second termination
signal does not; an interrupt before any stop signal is the first) were written and passed
against the first draft, and were removed with the code. The `serve` tests were written before
the code but first run against it (the layer's file privacy forced a rewrite before a first run);
their guards are the mutations below. The worker, scheduler and relay tests were watched failing.

## Mutations (each removed, its test failed, restored)

| Guard | Mutation | Test that failed |
|---|---|---|
| `is_first_stop`: `!stopping` | removed | the stopping record is logged once…; the time of the first stop signal is kept… |
| `is_first_stop`: `signal != .Hup` | removed | a hangup logs nothing…; an interrupt after a hangup is the first stop signal |
| `read_noting` answers what it read | answers `.None` | every answer of the signal read is passed on unchanged |
| `stopping_message`: no drain | guard removed | the stopping message gives the drain…; a server with no drain logs only that it is stopping |
| `log_stopped`: `since ?? now` | `since ?? 0` | a server that returns without a stop signal logs that it stopped in no time |
| worker: `log_stopping` call | removed | the four worker record tests |
| scheduler: `log_stopping` call | removed | the scheduler logs that it is stopping… |
| generated relay: the `stopping` line | removed | the relay logs that it is stopping, once…; …before it returns |

Not mutation-checked by a unit test: the `log_stopping_workers` call in `supervise_workers` and
the `provide { StopNotice.Signals(..) }` in `run_server` (both need real processes); the runs
above show both.

## Review round (approved with minors)

- Minor 2: the layer's read → note → write-back is now the free function `read_keeping(first, w,
  drain_ms)` over the shared state, with `kept_since(first)`; the layer's `try_recv` is one call.
  Three tests pin it (the shared state keeps the time of the first stop signal; …keeps no time
  before a stop signal, and the first one's after a later signal; a server that stopped reports
  the time since the signal its shared state kept). They were watched failing against
  `read_keeping` without the write-back (which is also the mutation: write-back removed → all
  three fail), then passed with it. Ruling stop-layer-test's cost shrinks to the layer's four
  delegating one-line operations.
- Minor 1: `stopped` is logged only when the run returns cleanly; a failed run passes its error on
  without it. Behaviour kept; said in `serve`'s and `run_server`'s doc comments.
- Minor 6: the first draft's log line is labelled above.
- Real run after the round (`./blog serve --port 3921`, a no-bytes connection, `kill -INT`): the
  two records, `stopped drain_ms` about 5000 (lines in the report's follow-up).

## Left out, and why

- Stop-2, as above.
- Any change to the drain, its default, or which connections count as open (out of scope; the
  lead records the upstream behaviour).
- `vein dev`'s own exit (out of scope; the finding is under (c)).
- A worker number on the workers' records (ruling stop-worker-number).
