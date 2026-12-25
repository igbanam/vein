# WP-23b: `vein.web` finish and serve

Task 7 of the wave 2a plan (brief `plans/wp/briefs/WP-23b-brief.md`).

## Read

- `AGENTS.md`, `plans/wp/briefs/COMMON.md`, `plans/wp/briefs/WP-23b-brief.md`, `plans/wp/WP-22.md`,
  `plans/wp/WP-23a.md`; the STATUS row (P67, P70, P81, lead ruling W2-23).
- Design 7 (the composition root), 9.8 (`vein.web`), 10 (cross-cutting rules).
- Contracts 12 (`vein.web`), 24 (log targets), 1 (graph and capabilities).

## Scope

`pkg/vein/web/pipeline/`: `finish` in `pipeline.blood`; `serve.blood`; new `pages.blood` (error
bodies), `encode.blood` (ETag and compression), `record.blood` (the request log record); tests
`finish_tests.blood`, `serve_tests.blood`.

## Rulings

- Ruling (lead, W2-23): `finish` also fills a bare 409: JSON code `conflict`, else
  `<public_dir>/409.html`, else the built-in page. — The bridge answers `Stale` with an empty 409.
  — One more status.
- Ruling: a reply is "bare" when its body is empty (`Empty`, `SizedEmpty`, `""`, no bytes) or is
  exactly upstream's own `http.Response.status(n)` text (`Not Found\n`). — `Visit.refusal` (the
  CSRF 422), `before_routing` and every upstream refusal answer `Response.status(n)`; without
  this the CSRF refusal would never get the app's page. — An action that deliberately answers the
  bare reason phrase as text gets the error page instead.
- Ruling: error JSON is `{"status":n,"code":"...","message":"..."}` with the reason phrase as the
  fixed message (`Not Found`, `Conflict`, `Unprocessable Content`, `Internal Server Error`); the
  built-in page shows only `<status> <reason phrase>`; `<public_dir>/<status>.html` is read whole
  with `std.sys.Fs.read` (an app-owned file) and any read failure falls back to the built-in page.
  Error bodies keep the reply's headers (cookies). — Fixed text, no request data. — None.
- Ruling: `finish` cleans the reply it is handed: its content type and each of its own header
  lines lose CR, LF and NUL bytes that are not a line's own `\r\n` (`with_clean_headers`). Every
  header `finish` writes goes through `safe_header_value`; `Set-Cookie` lines are added with
  `with_added_header` (they repeat), every other header replaces. — Upstream refuses an invalid
  value in `with_header` by dropping it, but a raw `headers` string or `content_type` an action
  built by hand is not checked until serialisation. — A header value with a bare LF is joined,
  not split.
- Ruling: the cross-origin headers are written by Vein, not by upstream's `apply_cors`, because
  `Closed` carries the `Origin` value but not the request. Same rules as upstream: an exact match
  in `allow_origins`; `*` only without credentials (answering `*`); `Vary: Origin` on every reply
  under an explicit list, whatever the origin; `Access-Control-Allow-Credentials: true` with
  credentials; `null` and `*` as an origin never match an explicit list; headers already present
  are kept. Preflight-only headers are not added (preflights are answered in `before_routing`). —
  P67 shapes. — A divergence from upstream's rules if upstream changes them.
- Ruling: the ETag is added only to a 200 reply to `GET` whose body has bytes (`Text` or `Bytes`,
  at most 1 MiB) and no `ETag`; `If-None-Match` is read with Task 6's `etag_listed` (4 KiB, 64
  entries, `*`, weak comparison). The 304 keeps the reply's other headers (cookies, security
  headers, `ETag`) and drops its body and content type. — Reuse. — None.
- Ruling: compression applies to any status except 1xx, 204, 206 and 304; text-like means `text/*`,
  `application/json`, `*+json`, `application/javascript`, `application/ecmascript`,
  `application/xml`, `*+xml` (SVG is `image/svg+xml`). `Accept-Encoding` is read up to 4 KiB and
  64 entries; `x-gzip` and `*` mean gzip; a `q` of zero refuses a coding; `zstd` wins over `gzip`
  whatever the order or weights. `Vary: Accept-Encoding` goes on every eligible reply, compressed
  or not, so a shared cache never serves the compressed body to a client that refused it. The
  body is compressed even when that does not shrink it. — The brief's rules plus cache
  correctness. — A client that prefers gzip by weight gets zstd.
- Ruling: the request record's `params` keeps the query's shape (every field, empty ones
  included, keys and unfiltered values as written); a key is compared after `+` and `%XX`
  decoding and lower-casing, so `user%5Bpassword%5D` and `pa%73sword` are filtered; filter words
  are lower-cased; an empty filter word filters every value. `duration_ms` is whole milliseconds
  of `std.sys.Clock.now()` since the visit opened; `route` is `""`; `status` is the final status
  (after a 304 or the overflow 500). — Contracts 24; the key decoding closes an encoding bypass.
  — Keys themselves are logged.
- Ruling: an overflowing session writes one `Error` record on `vein.error` with `request_id`,
  `route` (the path), `error` = `CookieOverflow` and `size` (the sealed value's length); the reply
  is replaced by `http.Response.status(500)`, which step 3 then fills with the 500 page. The
  session cookie's removal line (Task 5) and the other queued cookies are still sent. — Design
  9.8 ("answers 500 and logs the size"); `size` is a field contracts 24 does not list yet. — The
  lead adds `size` to the `vein.error` row.
- Ruling: `serve` logs on the target `vein.web.serve` (`listening` with `addr`, `port` and
  `worker`, 0 for a single process; the worker start, exit and wait failures). — Contracts 24 has
  no target for the server. — The lead adds a row.
- Ruling: `serve` binds an IPv4 address or `localhost` only (`http.ServerConfig.addr` is a `u32`);
  any other address, `::1` included, logs at `Error` and fails `IoError` `Invalid`. `::1` still
  counts as loopback for the P70 decision. — Upstream's `BoundServer.bind` has no IPv6 form on
  0.0.22. — An app configured with an IPv6 address cannot start.
- Ruling: the signal watcher is opened before the bind (and closed by `defer`), because the
  bound server is linear and must reach `run_on_signals` on every path. `drain_ms` is
  `config.drain` in whole milliseconds, 0 when not positive. — Compiler rule. — None.
- Ruling: the worker parent starts each child with `stdin` from the null device, both output
  streams inherited, in its own process group (so a terminal's `SIGINT` reaches only the parent,
  which forwards it once), and polls: `Signals.wait` for 200 ms, then `try_wait` on each child. A
  child that exited by itself is logged at `Error` with its exit, every other child gets
  `SIGTERM` and is waited for (`close_exit`), and `serve` fails `IoError { kind: Other { code: 0 },
  path: <program> }`. On `SIGTERM` or `SIGINT` the same signal goes to each child. A failed
  `kill` (the child already gone) is logged at `Debug`, a failed wait at `Warn`. A child that
  fails to start stops the ones already started. — P81 and the brief. — A parent killed with
  `SIGKILL` leaves its workers running (their own group); the supervisor must stop the group.
- Ruling: the `filtered_query` and `chosen_coding` readers have a fuzz test each
  (`fuzz_tests.blood`) and a large-input test (`finish_tests.blood`). — Global constraints. — None.

## Open item P41

Not measured: this machine is macOS, where one process takes every connection (spike S4). The doc
on `ServeOptions.workers` says the Linux spread is unmeasured (P41 still open).

## Mutation checks (gate 7)

Each guard removed alone, `blood test pkg/vein/web/pipeline/`, then restored (tree clean after).

| Mutant | Failing tests |
|---|---|
| M1 the parameter filter (`is_filtered_key` forced false) | "the request is logged once with its secrets filtered"; "a filtered key is found through its escapes and brackets"; "a long query is filtered in one pass"; "fuzz: filtered_query never traps and never keeps a filtered value" |
| M2 the overflow branch removed | "a session that overflowed answers 500 and says so in the log" |
| M3 the nonce substitution removed (policy written as configured) | "an html reply carries the security headers and a nonce the page can use" |
| M4 `safe_header_value` keeps every byte | "a header value cannot carry a line break"; "a header value loses its line breaks and nul bytes" (Task 6) |
| M5 (extra) key not decoded before the filter | "a filtered key is found through its escapes and brackets" |
| M6 (extra) HSTS without the secure check | "hsts is sent only over tls with tls forced" |
| M7 (extra) the CORS allowlist check | "an allowed origin gets the cross-origin headers and another does not" |
| M8 (extra) the reply's own headers not cleaned | "a header value cannot carry a line break" |
| M9 (extra) error body on any body (bare check removed) | "a bare not-found becomes the app's page, or json for a json request" |
| M10 (extra) the worker rule (`worker` set) removed | "a process with worker set is never a parent, whatever workers says" |

## Left out

- `serve` is not run by any package test (it opens a port); Task 17 runs it by hand.
- Preflight-only CORS headers in `finish` (preflights are answered in `before_routing`).

## Follow-up (W2-29)

- `supervise`: a failed `Signals.wait` is a stop request (logged once at `Error`, children stopped, the error returned); decision in `wait_decision`, tested.
- `stop_children` skips the child whose exit `first_exit` already observed (its pid may be reused).
- A 304 carries `Vary: Accept-Encoding` when compression is on and the type is compressible (`with_compression_vary` runs before the ETag step).
- `chosen_coding`: a coding named with `q=0` stays refused whatever `*` says (`gzip;q=0, *` none; `zstd;q=0, *` gzip).
- `filtered_query`: a bare field whose decoded key holds a filter word is logged `[FILTERED]`; other bare fields stay as written.
- Compression cap: a body above 8 MiB is sent uncompressed (still `Vary`).
- Docs: `Config.filter_parameters` (paths are not filtered), `Config.compress` (BREACH), `ServeOptions.workers` (SIGKILL of the parent leaves workers), `finish` (overflow 500 keeps other cookies).
- Mutations (each restored): `q=0` precedence dropped fails the gzip tests; bare-field filter dropped fails the `passwordX` test.
- `first_exit` records a child as reaped only when `try_wait` read its exit (`reaped_pid`, tested); a failed poll still ends supervision but the child is signalled.

## Final review fixes

- W2-32: `finish_early(req, reply, config)` in `pipeline/early.blood` — absent security headers, `X-Request-Id` (the visit's `request_id_from` rule, else 16 random bytes), HSTS when forced and secure, CSP for HTML with `'nonce-{nonce}'` removed, one `vein.web.request` record (`log_request_fields`, shared with `finish`). `needs` gained `std.sys.Random` beyond the ruling's `{ Clock, Log }` (fresh id). Seam test's `one_visit` calls it.
- W2-31: `serve` logs `Warn` on `vein.web.serve` when `force_tls` has no trusted proxy (`tls_redirects_everything`, tested); `Config.force_tls` doc names health probes.
- W2-38: `finish` adds `Cache-Control: private, no-cache` when absent (a 304 keeps its page's own; `finish_early` adds none).
