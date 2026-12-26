# WP-34a brief: Task 2: `vein.cable` core, SSE and signed streams (WP-34a)

Task 2 of `docs/superpowers/plans/2026-12-26-vein-wave-3.md` (the lead gives you the task text). Branch `w3/wp-34a-cable`, worktree `../vein.worktrees/wp-34a-cable`, cut from `wave-3` (trunk `wave-3`, prefix `w3`). Merged into `wave-3` with `--no-ff` by the lead. Slot 1, first of the chain 2 → 8 → 12 → 14 → 15 → 16. Depends on Task 1 only.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 3 conventions" at the end).
2. This brief.
3. Your row in `plans/STATUS.md`: WP-34 (one row for 34a, 34b, 34c; the parts are in its notes).
4. `plans/wp/ledger.md`: sections "Wave 2d" (H1 to H20, W2D-1 to W2D-6) and "Wave 3 (lead)" (W3-1 to W3-32, PF-0 to PF-28, S12, S13).
5. `docs/design/2026-12-24-vein-design.md`: 9.13, 7 (the composition root), 10.4; decisions D1 to D12 in 5.
6. `docs/design/2026-12-24-vein-contracts.md`: 20 (as Task 1 built it), 1 (graph and `sql.sqlite` test dependency), 24 (log targets), 4 (`Keys.mac`, `mac_matches`).
7. `docs/design/2026-12-24-vein-work-packages.md`: the WP-34 row in 6, wave 3, and 7.
8. Your note `plans/wp/WP-34a.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63). Do not edit the ledger, STATUS or STATE.

## Scope and paths

- Modify: `pkg/vein/cable/pubsub.blood`, `streams.blood`, `cable.blood`, and `listeners.blood` (Task 1 created it, PF-1; you modify it).
- Create: `memory.blood` (`PubSub.Memory`), `db.blood` (`PubSub.Db`), `signed.blood` (`signed_stream`, the token reader), tests beside each, `conformance/pubsub_sql_tests.blood`, `fuzz_tests.blood`.
- Not yours: `pkg/vein/cable/js/`, `sockets.blood`, `frames.blood`, `protocol.blood` and `identity.blood` (Task 13, WP-34b); `pkg/vein/cable/pg` and `pkg/vein/cable/redis` (Task 11, WP-34c); `Site.Root`/`Site.Tick` wiring (Task 12).
- Handed over from you: Task 8 calls `stream_path` and `PubSub.publish`; Task 11's `PubSub.Pg` calls the two public functions you write (PF-11); Task 12 provides your layers in generated apps; Task 13 keeps `// vein:` seams of the WebSocket endpoint.

## Seams as built by Task 1b (names and files)

- `listeners.blood`: `pub service Listeners { watch, unwatch_all, topics, backlog }` with no layer yet; `@derive(Copy) pub struct ListenerLimits { max_topics = 10_000, max_topics_per_conn = 32 }`. You declare `Listeners.Memory(limits: ListenerLimits)`.
- `streams.blood`: `STREAM_PATH`; `stream_path` is pending WP-34 (you write it; its only marker in this package). `answer` `needs { http.SseHub, vein.crypto.Keys, Listeners }`, `forget` `needs { http.SseHub, Listeners }`, `pump` `needs { PubSub, http.SseHub, Listeners, std.Log }`.
- `http.ConnId` (`{ slot: u32, gen: u32 }`, derives `Eq, Show, Hash, Copy`) is the connection key in `Listeners`; it is in `tools/vein-upstream/symbols.blood`.
- `package.blood` already has `sql.sqlite` as a test dependency (W3-25; test caps `.Clock, .Fs, .Stdio` plus the package's own).
- No WebSocket seam exists in the trunk yet (W3-17 is applied for Task 13). When you finish, no `// pending: WP-34` is left in `pkg/vein/cable/`.

## Dependencies

Task 1 only (PF-3). `http.SseHub` has no operation that lists topics, which is why `Listeners` exists (W3-4).

## Rulings that bind this task

- **W3-3**: `tick_ms` is real in `vein.web`; `Site.Tick` runs only when it is set (probe below).
- **W3-4**: the `Listeners` registry; `answer`, `forget`, `pump` gain `Listeners`; `STREAM_PATH` and `stream_path(name) needs { vein.crypto.Keys }`.
- **W3-5**: signed names use `Keys.mac` with purpose `vein.cable.stream`, no expiry: `<base64url(name)>--<hex mac>`, checked with `Keys.mac_matches`. A bad token answers 404 and subscribes nothing.
- **W3-6**: `PubSub.Db` table `vein_cable_messages (id, topic, payload, created_at)`, index `(topic, id)`; `poll` reads at most 100 rows; retention 24 h, trimmed in batches of 500 on every 100th publish; payload over 64 KiB is `TooLarge`; the README and docs state the best-effort guarantee and the PostgreSQL out-of-order caveat (use `PubSub.Pg` there). Cursor is the id, never a wall-clock time (DS-3).
- **W3-25**: `sql.sqlite` is a test dependency of this package.
- **PF-1**: you modify `listeners.blood`; Task 1 made it.
- **PF-11**: write `PubSub.Db`'s store and read steps as two `pub fn`s in `vein.cable` (names and signatures your choice, listed in your note; the lead adds them to contracts 20 at merge). Task 11 calls them.
- **PF-26**: the stream token reader gets an explicit large-input test (4 KiB limit) and a `fuzz:` test.
- **PF-0**: markup rules (H13/H13a) do not arise here; there is no markup in this package.
- Global rules: no secrets, signatures or tokens in errors or logs (contracts 24); `Debug` record per tick with messages (`op: "deliver"`, `topic`, `count`); `Warn` on `vein.cable` for a `PubSub` failure; the pump never waits.

## Probe answers you need (`task-1a-report.md`, Step 5)

- "With `http.BoundServer.bind(http.ServerConfig { tick_ms: .None })` and `BoundServer.run`, `http.Ticker.on_tick` ran 0 times in 800 ms; with `tick_ms: .Some(100)` it ran 9 times. `Site.Tick` never runs unless `ServerConfig.tick_ms` is set (W3-3)."
- "`http.SseHub.publish(topic, SseFrame { event: "probe", id: "7", data: "one\ntwo\n\nfour\n" })` is written as `event: probe\nid: 7\ndata: one\ndata: two\ndata: \ndata: four\ndata: \n\n`: every `\n` in `data` starts a new `data:` line (empty lines included; a trailing `\n` gives a final empty `data: ` line), and the frame ends with a blank line. A WHATWG client rebuilds the data exactly, so a multi-line Turbo Stream goes out as one frame's `data` unescaped. The response head is `200`, `Content-Type: text/event-stream`, `Cache-Control: no-cache`, `X-Accel-Buffering: no`, `Connection: close`."

## Named risks (Review Focus) that you pin

- Review Focus 1: a stream token that is forged, truncated, signed for another purpose or another name, or longer than 4 KiB answers 404 and nothing is subscribed in `Listeners` or the hub. Test it and mutation-check it: accept a token without `mac_matches` (the forged-token test must fail); drop the per-connection limit (its test must fail). Record both in your note.
- Pin also: a reconnecting stream gets its backlog (at most 100 per connection per tick); a topic `Listeners` no longer lists is dropped from `cursors`; a `Last-Event-ID` that is not a `u64` is ignored, not a trap.

## STATUS hand-offs this task closes

None are written on the WP-34 row beyond its dependencies. You deliver what WP-30's row waits for ("Starts after WP-34's SSE endpoint merges"): `stream_path` and `PubSub.publish` that Task 8 consumes.

## Review

A second, security-focused reviewer reads this task (signed streams, token reader, limits).

## Gates and report

Global Constraints of the wave plan apply (the lead gives them with the task text): toolchain `0.0.23` first on `PATH` (U15); no seam change (a signature that cannot work is a stop-and-report); no trap reachable from request data; fuzz test and large-input test for each parser of untrusted input; SQL values only as bound parameters, statements pinned for both dialects under `sql.Recorder`; no port and no shared database in package tests; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols under "Upstream symbols" (P48). Gates: the task's steps and gates 1 to 7. Report: the shape in COMMON.md.
