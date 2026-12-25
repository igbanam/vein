# WP-22 brief: Task 5: `vein.web` visit, sessions, CSRF (WP-22)

Branch `w2/wp-22-visit`, worktree `../vein.worktrees/wp-22-visit`, cut from `wave-2a` (trunk `wave-2a`, prefix `w2`). Merged into `wave-2a` with `--no-ff` by the lead.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2a conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.8, 7, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 12; section 1 for the dependency graph and test dependencies.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 2a.
5. The hand-offs on your STATUS row in `plans/STATUS.md`:
   - WP-22: vein.web visit, sessions, CSRF. Depends on WP-02, WP-11, WP-12, WP-13, WP-15, WP-19.
6. Your note `plans/wp/WP-22.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |
| P65 | `vein.web.Current` gains `fn param_limits() -> ParamLimits`; `params` and `params_at` gain `needs { Current }`. | `Config.params` (P50) had no path to `params(req)`: an `http.Request` carries no app state. | Two signatures and one operation. |
| P67 | Inside `vein.web`, WP-22 provides two private free functions that WP-23 calls: `origin_of(req, config) -> Origin` and `close_visit(move visit, config) -> Closed`. Their shapes are fixed in Task 1. | Three work packages share one package and one hidden state. | The shapes change inside the package only. |
| P78 | Upstream gives an app no peer address. With `trusted_proxies` empty, forwarded headers are ignored, `remote_addr` is `""` and the scheme is `http`. With it non-empty, `X-Forwarded-For` is read right to left skipping trusted entries, and `X-Forwarded-Proto` is believed. | `http.Request` and `http.RequestMeta` carry no peer on 0.0.22 (recorded in `plans/upstream.md`). | An app that sets `trusted_proxies` while directly exposed can be lied to. The generated deploy config sits behind a proxy (D2). |
| P80 | `vein.web` gains `pub const CSRF_FIELD: str = "authenticity_token"`, `CSRF_HEADER: str = "X-CSRF-Token"` and `METHOD_FIELD: str = "_method"`. | The pipeline, the view helpers and the test browser must agree on three names. | Three constants. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from request data; every parser of untrusted input has limits, a fuzz test and a large-input test; SQL values only as bound parameters; keyed cryptography only through `vein.crypto`; no secrets in errors or logs; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

### Task 5: `vein.web` visit, sessions, CSRF (WP-22)

**Files:**
- Modify: `pkg/vein/web/visit.blood`, `services.blood`, `contract_tests.blood` (the five `.Unwired` request layers and `SessionStore.Unwired` are deleted)
- Create: `pkg/vein/web/visit/state.blood` (`Visit.State` and its private readers), `visit/origin.blood`, `visit/session.blood`, `visit/cookies.blood`, `visit/csrf.blood`, `visit/live.blood` (the five `.Live` layers), `visit/memory.blood` (the five `.Memory` layers), `visit/stores.blood` (`SessionStore.Cookie`, `.Cache`)
- Test: `pkg/vein/web/visit/open_tests.blood`, `session_tests.blood`, `cookies_tests.blood`, `csrf_tests.blood`, `origin_tests.blood`, `flash_model_tests.blood`, `fuzz_tests.blood`

**Interfaces:**
- Consumes: `vein.crypto.encrypt`, `decrypt`, `sign`, `verify`, `token`, `secure_eq`, `Keys.random`; `vein.cache.Store`; `vein.i18n.Tag.parse`, `negotiate`; `http.Request.header`, `method`, `path`, `query`, `body_bytes`; `http.Form.parse`; `vein.mime.boundary_of`, `parse_multipart`; `std.sync.Shared`, `Mutex`.
- Produces: `Visit.open`, `share`, `refusal`, `locale`; the ten request layers; `SessionStore.Cookie`, `SessionStore.Cache`; `origin_of` and `close_visit` exactly as Task 1 froze them. Tasks 6 and 7 call the last two; Tasks 9, 15 and 16 provide the `.Memory` layers.

**Decisions:**
- **Request id:** the `X-Request-Id` header when it is 1 to 64 characters of `[A-Za-z0-9_-]`, else 16 random bytes as hex.
- **Origin (P78):** as ruled. The host is the `Host` header without its port, lower-cased; a host that is not letters, digits, `-`, `.` or a bracketed IPv6 literal is `""`.
- **Format:** the path's extension first (`.json`, `.html`, `.md`, `.txt`, `.turbo_stream`), then the first `Accept` entry with a non-zero `q` that Vein knows (`text/html`, `application/json`, `text/vnd.turbo-stream.html`, `text/markdown`, `text/plain`). No header or `*/*` is `Html`; anything else is `Other`.
- **Session cookie:** named `config.session_cookie`; its value is `vein.crypto.encrypt("vein.web.session", payload, expires_at: now + session_ttl)`. The payload holds the session id, the CSRF secret, the flash for the next request, and the data when the store does not keep it.
- **Stores:** on open, `SessionStore.load(id)` answering `Some` replaces the cookie's data. On close, `SessionStore.save(id, data, ttl)` runs for a changed session; if `load(id)` then answers `None` the data rides in the cookie. `SessionStore.Cookie` keeps nothing (`load` is `None`). `SessionStore.Cache` keeps data under `vein.web.session:<id>`.
- **Lazy sessions:** a request that never writes the session, never sets a flash and never asks for a CSRF token gets no cookie. A session is created when one of those happens: the id is `vein.crypto.token(16)`.
- **A cookie that does not decrypt** (forged, truncated, expired, sealed under a retired key, or longer than 8 KiB) is no session. It is never an error and nothing of it is read.
- **`Session.reset()`** removes the old id from the store, makes a new id and a new CSRF secret, and drops the data. Call sites: sign-in and sign-out (session fixation).
- **Overflow:** a session cookie value longer than 4,000 bytes is not written: `Closed.overflow` is true with the size, and no session cookie is in `set_cookies`.
- **Cookie attributes:** `HttpOnly; SameSite=Lax; Path=/; Max-Age=<ttl seconds>`, plus `Secure` when the origin is secure or `config.force_tls`.
- **`Cookies`:** `get` reads the request (or a value set earlier in this request); `set` queues a `Set-Cookie`; `remove` queues `Max-Age=0`. A name that is not an RFC 6265 token is ignored. Values are percent-encoded outside the cookie-octet set, so a value can never end the header. Signed and encrypted cookies use `vein.crypto.sign` and `encrypt` with the purpose `"vein.web.cookie." + name`; `get_signed` and `get_encrypted` answer `None` for anything that does not verify. Names are program constants; the doc says so.
- **CSRF:** the secret is 32 random bytes in the session. `Csrf.token()` answers `b64url(pad ++ (secret XOR pad))` with a fresh 32-byte pad per call (masking). The check runs in `Visit.open` when `config.sessions` is on, the method is not `GET`, `HEAD` or `OPTIONS`, and the path is under no `csrf_exempt_prefixes` entry: the token comes from the `X-CSRF-Token` header, else the `authenticity_token` field of a URL-encoded or multipart body (within `config.params`); it must unmask to the session's secret under `vein.crypto.secure_eq`. A request with an `Origin` header whose host differs from the request's host fails too. Failure sets `refusal()` to a bare 422.
- **Nonce:** 16 random bytes as base64url, one per request.
- **Flash:** `set` is stored for the next request; `now` lives in this one; `messages()` answers what the previous request set, then this request's `now` entries. What arrived is dropped at close whether or not it was read.
- **Locale:** the first source in `config.locale_sources` that yields a tag in `available_locales`: `Path` (the first path segment), `Param` (the `locale` query parameter), `Cookie` (the `locale` cookie), `Header` (`vein.i18n.negotiate`). Otherwise the first available locale, or `en`.
- **`.Memory` layers:** fixed answers for unit tests: session id `test-session` with data in a `let` step; flash shows `set` and `now` alike; cookies are a plain list (signed and encrypted behave as plain); CSRF token `test-token`, nonce `test-nonce`; `Current` answers `test-request`, `127.0.0.1`, `.Get`, `/`, `localhost`, `.Html`, not secure, no headers, diagnostics off, default limits.
- **`close_visit`** fills `Closed` from the state, releases the mutex, and returns the queued cookies after the session cookie.

- [ ] **Step 1: Write the failing origin, id and format tests**

```blood
test "forwarded headers are ignored unless proxies are configured" {
    let req = get("/", "X-Forwarded-For: 203.0.113.9\r\nX-Forwarded-Proto: https\r\n")
    assert origin_of(req, Config {}).remote_addr == ""
    assert origin_of(req, Config {}).is_secure == false
}
test "the client is the first address a trusted proxy did not add" {
    let config = Config { trusted_proxies: ["10.0.0.1", "10.0.0.2"] }
    let req = get("/", "X-Forwarded-For: 198.51.100.7, 203.0.113.9, 10.0.0.2\r\nX-Forwarded-Proto: https\r\n")
    assert origin_of(req, config).remote_addr == "203.0.113.9"
    assert origin_of(req, config).is_secure
}
test "a host with anything but host characters is no host" { ... "evil.example/x", "a b", "a\r\nb" → "" ... }
test "a request id from the client is kept only when it is plain" { ... "abc-123" kept; "a b", 65 characters, "a\r\nb" replaced by 32 hex characters ... }
test "the format comes from the extension, then the accept header" { ... the table in Decisions ... }
```

`get(path, headers)` is a test-local helper building an `http.Request`. Run: `blood test pkg/vein/web/visit/`. Expected: FAIL.

- [ ] **Step 2: Implement `state.blood` and `origin.blood`; run until Step 1 passes**

- [ ] **Step 3: Write the failing session, cookie and CSRF tests**

Every test opens a visit under `provide { vein.crypto.Keys.Fixed, std.sys.Clock.Test, std.sys.Random.Fixed, SessionStore.Cookie }`, uses the live layers over `visit.share()`, calls `close_visit`, and feeds the returned `Set-Cookie` values to the next request:

```blood
test "a request that touches nothing gets no cookie" { ... close_visit(...).set_cookies.is_empty() ... }
test "a value set in one request is read in the next" { ... }
test "the session cookie is http-only, lax, and secure only over tls" { ... }
test "a forged, truncated or expired cookie is an empty session" {
    ... flip one character; cut the last 10; advance the clock past session_ttl → Session.get("k") is .None and no trap ...
}
test "a cookie sealed under a retired key is an empty session, and under a rotated key still reads" { ... Keys.Live([old]) then Keys.Live([new, old]) then Keys.Live([new]) ... }
test "resetting the session changes its id and forgets its data" { ... }
test "a session too large for a cookie is reported, not truncated" {
    ... Session.set("k", 5,000 bytes) → closed.overflow == true; closed.overflow_bytes > 4000; no session cookie in set_cookies ...
}
test "the cache store keeps the data out of the cookie" { ... SessionStore.Cache over vein.cache.Store.Memory: the cookie value stays under 300 bytes with 3,000 bytes of data ... }
test "a flash set now is seen next request and not the one after" { ... }
test "a signed cookie that was edited reads as absent" { ... }
test "a cookie value cannot end its header" { ... Cookies.set("a", "x; Path=/evil\r\nSet-Cookie: b=c", ...) → one Set-Cookie value with no raw ';', CR or LF from the value ... }
test "an unsafe request without the token is refused with 422" { ... POST with no token → visit.refusal() is .Some(r) and r.status == 422 ... }
test "the token from the form or the header is accepted, and two tokens differ" {
    ... Csrf.token() twice differ; each passes as the authenticity_token field and as X-CSRF-Token ...
}
test "another session's token is refused" { ... }
test "an exempt prefix and a safe method need no token" { ... }
test "a request from another origin is refused even with a token" { ... Origin: https://evil.example ... }
test "the locale follows the configured sources in order" { ... }
```

- [ ] **Step 4: Implement the remaining files; run until every test passes**

- [ ] **Step 5: Model check and fuzz**

- `flash_model_tests.blood`: a `verify` model with actions `set(kind)`, `now(kind)`, `read`, `next_request`, checked against the live layers: a message set in request n is visible in request n + 1 and in no other.
- `fuzz: a cookie header of arbitrary bytes opens a visit without a trap`; `fuzz: origin_of and the format reader never trap on arbitrary headers`; `fuzz: a token of arbitrary text is refused without a trap`.

- [ ] **Step 6: Mutation checks (gate 7)**

Remove, one at a time: the CSRF comparison; the unmasking (compare the raw token); the origin check; the expiry on the session cookie; the percent-encoding of cookie values; the new id in `reset`. Each must fail a named test. Record each.

- [ ] **Step 7: Gates and commit**

Run gates 1 to 7 (gate 5 with tape tests reported blocked). Expected: all pass; no `// pending: WP-22` remains.

```sh
git add -- pkg/vein/web/visit.blood pkg/vein/web/services.blood pkg/vein/web/contract_tests.blood pkg/vein/web/visit plans/wp/WP-22.md
git commit -m "feat(vein.web): visits, sessions, cookies, flash and CSRF (WP-22)"
```

---
