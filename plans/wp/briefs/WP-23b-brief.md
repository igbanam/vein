# WP-23b brief: Task 7: `vein.web` finish and serve (WP-23b)

Branch `w2/wp-23b-finish`, worktree `../vein.worktrees/wp-23b-finish`, cut from `wave-2a` (trunk `wave-2a`, prefix `w2`). Merged into `wave-2a` with `--no-ff` by the lead. Starts after Task 6 (WP-23a) has merged into `wave-2a`.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2a conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.8, 7, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 12; section 1 for the dependency graph and test dependencies.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 2a.
5. The hand-offs on your STATUS row in `plans/STATUS.md`:
   - WP-23b: vein.web finish and serve. Depends on WP-23a. Rulings P67 (`close_visit`), P70, P81. Hand-off (P70, replaces the P57 wording): `serve` logs its address at `Info`, and at `Warn` when `config.diagnostics` is on and the address is not loopback; the generated `main` (WP-2A) logs the environment. `plans/wp_map.yml` keeps one `WP-23` entry for WP-23a and WP-23b.
6. Your note `plans/wp/WP-23b.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |
| P67 | Inside `vein.web`, WP-22 provides two private free functions that WP-23 calls: `origin_of(req, config) -> Origin` and `close_visit(move visit, config) -> Closed`. Their shapes are fixed in Task 1. | Three work packages share one package and one hidden state. | The shapes change inside the package only. |
| P70 | `vein.web.serve` cannot see the environment (`vein.web` does not depend on the kernel). It logs its address at `Info`, and at `Warn` when `config.diagnostics` is on and the address is not loopback. The generated `main` (WP-2A) logs the environment. | Replaces the P57 hand-off wording, which asked `serve` for something it cannot know. | One log line moves. |
| P78 | Upstream gives an app no peer address. With `trusted_proxies` empty, forwarded headers are ignored, `remote_addr` is `""` and the scheme is `http`. With it non-empty, `X-Forwarded-For` is read right to left skipping trusted entries, and `X-Forwarded-Proto` is believed. | `http.Request` and `http.RequestMeta` carry no peer on 0.0.22 (recorded in `plans/upstream.md`). | An app that sets `trusted_proxies` while directly exposed can be lied to. The generated deploy config sits behind a proxy (D2). |
| P81 | `vein.web.ServeOptions` gains `worker: Option<u64> = .None` and `worker_args: Vec<str> = []`; the kernel's `ServeArgs` gains `worker: Option<u64> = .None` (`--worker N`, left out of the help text). A process with `worker` set binds with `SO_REUSEPORT` and starts nothing. A process with `workers` above 1 and no `worker` starts each child as its own binary with `worker_args` followed by `--worker <n>`. | `serve` needs neither `std.sys.Env` nor its own arguments, and `std.sys.Command.env` replaces the whole environment, so a child could not be told it is a worker and would start workers itself. | Two fields and one hidden option. With `workers` at 1 nothing changes. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from request data; every parser of untrusted input has limits, a fuzz test and a large-input test; SQL values only as bound parameters; keyed cryptography only through `vein.crypto`; no secrets in errors or logs; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

### Task 7: `vein.web` finish and serve (WP-23b)

Starts after Task 6 has merged.

**Files:**
- Modify: `pkg/vein/web/pipeline/pipeline.blood` (`finish`), `pipeline/serve.blood`
- Create: `pkg/vein/web/pipeline/pages.blood` (error bodies), `pipeline/encode.blood` (ETag and compression), `pipeline/record.blood` (the request log record)
- Test: `pkg/vein/web/pipeline/finish_tests.blood`, `serve_tests.blood`

**Interfaces:**
- Consumes: Task 5's `close_visit` and `Closed`; Task 6's `safe_header_value`; `std.compress.gzip`, `std.compress.zstd`; `std.crypto.sha256`; `std.Log`; `http.CorsConfig`; `http.BoundServer.bind`, `run_on_signals`, `http.ServerConfig` (`reuseport`, `drain_ms`), `http.WorkerLane.None`, `http.PipeLane.None`; `std.sys.Signals`; `std.sys.Process` (`self_path`, `kill`), `std.sys.spawn_io`, `std.sys.IoChild` (`pid`, `close_exit`).
- Produces: `finish` and `serve`. Task 17 is their first caller.

**Decisions:**
- `finish` runs in this order:
  1. `close_visit`. On overflow the reply becomes a bare 500 and one `Error` record goes to `vein.error` with the request id and the size.
  2. Each `Closed.set_cookies` value as a `Set-Cookie` header.
  3. **Error bodies:** a 404, 422 or 500 with an empty body gets one: JSON `{"status": n, "code": "...", "message": "..."}` when the format is `Json` or `config.json_errors` (codes `not_found`, `unprocessable`, `internal_error`); otherwise the file `<public_dir>/<status>.html` when it exists, else a built-in page naming only the status.
  4. **Security headers**, each only when the reply has none: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, `X-Request-Id`; for an HTML reply `Content-Security-Policy` from the configured text with `{nonce}` replaced; `Strict-Transport-Security: max-age=63072000; includeSubDomains` when `force_tls` and the request was secure.
  5. **Cross-origin headers** from `config.cors` and `Closed.origin`, for an allowed origin only.
  6. **ETag:** a 200 reply to a `GET` with a body of at most 1 MiB and no `ETag` gets `W/"<first 16 hex digits of the body's SHA-256>"`; when `Closed.if_none_match` matches it the reply becomes a 304 with no body.
  7. **Compression:** `config.compress`, a body of at least 1,024 bytes, a text-like content type (`text/*`, JSON, JavaScript, XML, SVG), no `Content-Encoding`: `zstd` when the client accepts it, else `gzip`, with `Vary: Accept-Encoding`. The ETag is computed before compression.
  8. **One log record** to `vein.web.request` at `Info`: `method`, `path`, `route` (empty in this wave), `status`, `duration_ms`, `request_id`, and `params`: the query string with each value replaced by `[FILTERED]` when its key contains a `filter_parameters` word, in any letter case. Body parameters are not logged.
- `serve` binds `options.addr:options.port`, logs per P70, provides `http.WorkerLane.None` and `http.PipeLane.None`, and runs `BoundServer.run_on_signals`; `SIGTERM` and `SIGINT` stop accepting and drain for `config.drain` (`ServerConfig.drain_ms`).
- **Workers (P81):** with `options.worker` set, or `workers` at most 1, this process is the server; with `worker` set it binds with `ServerConfig.reuseport: true`. With `workers` above 1 and no `worker`, this process binds nothing: it starts `workers` children through `std.sys.spawn_io`, each `std.sys.Process.self_path()` with `options.worker_args` followed by `--worker` and its index, inheriting the environment and both output streams; on `SIGTERM` or `SIGINT` it sends the same signal to each child's pid with `std.sys.Process.kill` and waits for each to exit. A worker that exits by itself is logged at `Error`; the parent then stops the others and fails with `std.sys.IoError`: restarting is the supervisor's job. An empty `worker_args` with `workers` above 1 is logged at `Warn` and served by one process.
- **P41 stays open:** this machine is macOS, where one process takes every connection. The doc on `ServeOptions.workers` keeps "unmeasured on Linux", and the report records the measurement as blocked.
- `serve` opens a port, so no package test runs it. Its pure parts (address parsing, the worker's argument list, the P70 log decision) are tested; the whole is exercised by hand in Task 17 and by the acceptance tool in wave 2b.

- [ ] **Step 1: Write the failing `finish` tests**

Each test opens a visit, builds a reply, calls `finish` under `provide { vein.crypto.Keys.Fixed, std.sys.Clock.Test, std.sys.Random.Fixed, std.sys.MemFs, SessionStore.Cookie, <a recording std.Log layer> }`:

```blood
test "the session cookie and the queued cookies are sent" { ... }
test "a session that overflowed answers 500 and says so in the log" { ... status 500; no Set-Cookie for the session; one Error record on vein.error with a size field and no session data ... }
test "a bare not-found becomes the app's page, or json for a json request" {
    ... /app/public/404.html exists → its text; Accept: application/json → body contains "\"code\":\"not_found\""; a 404 with its own body is untouched ...
}
test "an html reply carries the security headers and a nonce the page can use" {
    ... Content-Security-Policy contains "nonce-" + the visit's nonce; X-Frame-Options: SAMEORIGIN; a header the action set is not replaced ...
}
test "hsts is sent only over tls with tls forced" { ... }
test "an unchanged page answers not modified" { ... second request with If-None-Match from the first ETag → 304, empty body ... }
test "a large text reply is compressed for a client that accepts it" { ... 2,000 bytes, Accept-Encoding: gzip → Content-Encoding: gzip, Vary: Accept-Encoding, body decompresses to the original; 500 bytes or image/png is left alone ... }
test "the request is logged once with its secrets filtered" {
    ... GET /login?email=a%40b.example&page=2&api_token=abc → one Info record on vein.web.request; params contains "page=2", "email=[FILTERED]", "api_token=[FILTERED]" and neither "a%40b" nor "abc" ...
}
test "a header value cannot carry a line break" { ... a reply whose own header value holds "\r\nSet-Cookie: x" leaves one header ... }
```

Run: `blood test pkg/vein/web/pipeline/finish_tests.blood`. Expected: FAIL.

- [ ] **Step 2: Implement `pages.blood`, `encode.blood`, `record.blood` and `finish`; run until Step 1 passes**

- [ ] **Step 3: `serve`**

Failing tests for the pure parts first (`"127.0.0.1"`, `"::1"` and `"localhost"` are loopback, `"0.0.0.0"` is not; diagnostics on a non-loopback address logs at `Warn`; worker 2's argument list is `worker_args` followed by `--worker`, `2`; a process with `worker` set is never a parent, whatever `workers` says), then implement.

- [ ] **Step 4: Mutation checks (gate 7)**

Remove, one at a time: the parameter filter; the overflow branch; the nonce substitution; `safe_header_value` on written headers. Each must fail a named test. Record each.

- [ ] **Step 5: Gates and commit**

Run gates 1, 2, 3, 6 and 7. Expected: all pass; no `// pending: WP-23` remains.

```sh
git add -- pkg/vein/web/pipeline plans/wp/WP-23b.md
git commit -m "feat(vein.web): finish (cookies, headers, error pages, ETag, compression, log) and serve (WP-23b)"
```

---
