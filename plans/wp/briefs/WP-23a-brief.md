# WP-23a brief: Task 6: `vein.web` before routing and responses (WP-23a)

Branch `w2/wp-23a-before`, worktree `../vein.worktrees/wp-23a-before`, cut from `wave-2a` (trunk `wave-2a`, prefix `w2`). Merged into `wave-2a` with `--no-ff` by the lead. Starts after Task 5 (WP-22) has merged into `wave-2a`.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2a conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.8, 7, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 12; section 1 for the dependency graph and test dependencies.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 2a.
5. The hand-offs on your STATUS row in `plans/STATUS.md`:
   - WP-23a: vein.web before routing. Depends on WP-22. Built in two parts (P72); `plans/wp_map.yml` keeps one `WP-23` entry for WP-23a and WP-23b. Rulings P67 (`origin_of`), P77 (`_method` from the body), P78 (proxy trust), P80. Open item (P41): measure SO_REUSEPORT connection spread for `serve --workers` on Linux before documenting it as the scaling path (WP-23b).
6. Your note `plans/wp/WP-23a.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |
| P67 | Inside `vein.web`, WP-22 provides two private free functions that WP-23 calls: `origin_of(req, config) -> Origin` and `close_visit(move visit, config) -> Closed`. Their shapes are fixed in Task 1. | Three work packages share one package and one hidden state. | The shapes change inside the package only. |
| P77 | Method override reads `_method` from a POST body, URL-encoded or multipart, within the parameter limits. | S2 left "reading `_method` from a form body" to WP-23. | A multipart body is scanned twice (override, then `params`). |
| P78 | Upstream gives an app no peer address. With `trusted_proxies` empty, forwarded headers are ignored, `remote_addr` is `""` and the scheme is `http`. With it non-empty, `X-Forwarded-For` is read right to left skipping trusted entries, and `X-Forwarded-Proto` is believed. | `http.Request` and `http.RequestMeta` carry no peer on 0.0.22 (recorded in `plans/upstream.md`). | An app that sets `trusted_proxies` while directly exposed can be lied to. The generated deploy config sits behind a proxy (D2). |
| P80 | `vein.web` gains `pub const CSRF_FIELD: str = "authenticity_token"`, `CSRF_HEADER: str = "X-CSRF-Token"` and `METHOD_FIELD: str = "_method"`. | The pipeline, the view helpers and the test browser must agree on three names. | Three constants. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from request data; every parser of untrusted input has limits, a fuzz test and a large-input test; SQL values only as bound parameters; keyed cryptography only through `vein.crypto`; no secrets in errors or logs; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

### Task 6: `vein.web` before routing and responses (WP-23a)

Starts after Task 5 has merged.

**Files:**
- Modify: `pkg/vein/web/pipeline/pipeline.blood` (`before_routing` only), `pipeline/responses.blood`
- Create: `pkg/vein/web/pipeline/paths.blood` (the static path rule), `pipeline/headers.blood` (safe header values)
- Test: `pkg/vein/web/pipeline/before_tests.blood`, `responses_tests.blood`, `paths_tests.blood`, `fuzz_tests.blood`

**Interfaces:**
- Consumes: Task 5's `origin_of`; `vein.assets.Manifest.bytes`; `http.serve_file`; `Request.cors_preflight`; `http.Form.parse`; `vein.mime` for a multipart `_method`; `vein.cache.Store.increment`; `Current`.
- Produces: `before_routing`, `redirect`, `redirect_to_host`, `fresh`, `rate_limit`, `send_file`; private `priv fn safe_header_value(text: str) -> str` (CR, LF and NUL removed) and `priv fn static_path(target_path: [u8]) -> Option<str>` for Task 7.

**Decisions:**
- `before_routing` runs in this order and answers the first that applies:
  1. **Host:** `config.hosts` is non-empty and the origin's host is not listed (an entry starting with `.` matches the domain and its subdomains): 403.
  2. **TLS:** `config.force_tls` and the origin is not secure: a redirect to `https://<host><target>`, 301 for `GET` and `HEAD`, 307 otherwise. With no usable host it answers 400.
  3. **Cross-origin preflight:** `config.cors` is set and upstream's `cors_preflight` answers.
  4. **Static files, `GET` and `HEAD` only:** `Manifest.bytes(path)` answering bytes is a 200 with `Cache-Control: public, max-age=31536000, immutable`; otherwise a regular file at the path under `config.public_dir` through `http.serve_file`, with `Cache-Control: no-cache`. Both add `X-Content-Type-Options: nosniff`.
  5. **Method override (P77):** a `POST` whose body has `_method` equal to `put`, `patch` or `delete` in any letter case becomes that method. Anything else is left alone.
- **The static path rule** (`static_path`): percent-decode once; refuse (answer `None`, so routing gets the request) a path with a `..` segment, a segment starting with `.`, a backslash, a NUL, a control byte, or an empty result. Directories are never served.
- **`redirect(to, status)`:** `to` must start with one `/` and not `//` or `/\`, or be an `http` or `https` URL whose host equals `Current.host()`; it must hold no control byte. Anything else redirects to `/`. A status outside 301, 302, 303, 307 and 308 is 303.
- **`redirect_to_host(to, allowed_hosts, status)`:** an `http` or `https` URL with no user-info whose host, lower-cased, is listed. Otherwise `Error.Forbidden`.
- **`fresh(etag, modified)`:** for `GET` and `HEAD`, from `Current.header`: `If-None-Match` (a weak comparison against each listed tag, or `*`) decides when present; otherwise `If-Modified-Since` against `modified`. A match is a 304 carrying the `ETag`.
- **`rate_limit(key, limit, per)`:** one `Store.increment("vein.web.rate:" + key + ":" + Current.remote_addr(), 1, .Some(per))`; a result above `limit` fails with a 429 and `Retry-After: <seconds of per>`. One atomic operation, no read before the write. The window starts at the first hit. With no client address the key is shared by every client; the doc says so.
- **`send_file(root, relative, req)`:** the static path rule on `relative`, then `http.serve_file`, with `X-Content-Type-Options: nosniff`. A refused path is a bare 404. The reply carries `Content-Disposition: attachment` unless its content type is one of `image/png`, `image/jpeg`, `image/gif`, `image/webp`, `text/plain` or `application/pdf`: a stored upload that is HTML or SVG is downloaded, never rendered on this origin (the WP-13 hand-off).
- Every header value this package writes passes through `safe_header_value`.

- [ ] **Step 1: Write the failing path and response tests**

```blood
test "a path that climbs, hides or carries a control byte is not a static path" {
    for bad in ["/../etc/passwd", "/a/../../b", "/%2e%2e/secret", "/a/%2E%2E/b", "/.env", "/a/.git/config", "/a\\b", "/a%00b", "/a%0d%0ab", ""] {
        assert static_path(std.bytes.of_str(bad)) is .None
    }
    assert static_path(std.bytes.of_str("/assets/app-1a2b.css")) == .Some("assets/app-1a2b.css")
    assert static_path(std.bytes.of_str("/a%20b.txt")) == .Some("a b.txt")
}
test "a redirect stays on this site" {
    provide { Current.Memory } {
        assert redirect("/posts/1").header("Location") == .Some("/posts/1")
        assert redirect("/posts/1").status == 303
        for bad in ["//evil.example", "/\\evil.example", "https://evil.example/", "javascript:alert(1)", "/a\r\nSet-Cookie: x=y", ""] {
            assert redirect(bad).header("Location") == .Some("/")
        }
        assert redirect("http://localhost/ok").header("Location") == .Some("http://localhost/ok")
        assert redirect("/x", 999).status == 303
    }
}
test "a redirect to another host needs that host listed" {
    assert redirect_to_host("https://pay.example/x", ["pay.example"])?.header("Location") == .Some("https://pay.example/x")
    for bad in ["https://evil.example/", "https://pay.example@evil.example/", "//pay.example/x", "ftp://pay.example/"] {
        assert (try redirect_to_host(bad, ["pay.example"])).err() is .Some(.Forbidden)
    }
}
test "a sent file is a download unless its type is safe to show" {
    ... under std.sys.MemFs: /up/a.png → no Content-Disposition; /up/a.html and /up/a.svg → "attachment"; all three carry nosniff; "../secret" → 404 ...
}
test "a matching validator answers not modified" { ... If-None-Match: W/"abc" and "abc" both match etag "abc"; "*" matches; a newer If-Modified-Since matches ... }
test "the limit refuses the request after the last allowed one" {
    provide { std.sys.Clock.Test, vein.cache.Store.Memory(vein.cache.Config {}), Current.Memory } {
        rate_limit("login", 2, std.time.seconds(60))?
        rate_limit("login", 2, std.time.seconds(60))?
        let third = try rate_limit("login", 2, std.time.seconds(60))
        assert third.err() is .Some(a) && a.answer.status == 429
        assert third.err()?.answer.header("Retry-After") == .Some("60")
        std.sys.Clock.TestControl.advance(std.time.seconds(60))
        rate_limit("login", 2, std.time.seconds(60))?
    }
}
```

Run: `blood test pkg/vein/web/pipeline/`. Expected: FAIL.

- [ ] **Step 2: Implement `paths.blood`, `headers.blood`, `responses.blood`; run until Step 1 passes**

- [ ] **Step 3: Write the failing `before_routing` tests**

Under `provide { std.sys.MemFs, std.sys.Clock.Fixed, <a test Manifest layer> }`:

```blood
test "a host that is not listed is refused" { ... hosts ["blog.example", ".blog.example"]: "blog.example" and "www.blog.example" pass; "evil.example" and "blog.example.evil.example" answer 403 ... }
test "plain http is redirected to https when tls is forced" { ... GET → 301 to https://blog.example/p?q=1; POST → 307; no host → 400 ... }
test "a digested asset is served for a year" { ... Cache-Control contains "immutable"; nosniff present ... }
test "a public file is served and revalidated" { ... /robots.txt from public/ → 200, Cache-Control: no-cache ... }
test "a static request never leaves the public folder" {
    ... write /app/secret.txt beside /app/public: "/../secret.txt", "/%2e%2e/secret.txt" and "/.env" answer .None (routing), not the file ...
}
test "a post that names another method becomes that method" { ... _method=patch, _method=DELETE, a multipart body with _method=put → req.method() is the new one; _method=get and a GET with _method are unchanged ... }
test "a preflight is answered when cross-origin rules are set" { ... }
test "an ordinary request passes through" { ... .None ... }
```

- [ ] **Step 4: Implement `before_routing`; run until every test passes**

- [ ] **Step 5: Fuzz**

`fuzz: static_path never traps and never answers a path with a dot-dot segment`; `fuzz: redirect never writes a Location outside this site`; `fuzz: before_routing never traps on arbitrary heads and bodies`.

- [ ] **Step 6: Mutation checks (gate 7)**

Remove, one at a time: the `..` rule; the dotfile rule; the percent-decoding before the check; the `//` rule in `redirect`; the user-info rule in `redirect_to_host`; the host guard; the attachment rule in `send_file`. Each must fail a named test. Record each.

- [ ] **Step 7: Gates and commit**

Run gates 1 to 7. Expected: all pass; `finish` and `serve` keep `// pending: WP-23`.

```sh
git add -- pkg/vein/web/pipeline/pipeline.blood pkg/vein/web/pipeline/responses.blood pkg/vein/web/pipeline/paths.blood pkg/vein/web/pipeline/headers.blood pkg/vein/web/pipeline/before_tests.blood pkg/vein/web/pipeline/responses_tests.blood pkg/vein/web/pipeline/paths_tests.blood pkg/vein/web/pipeline/fuzz_tests.blood plans/wp/WP-23a.md
git commit -m "feat(vein.web): before routing, redirects, freshness, rate limit and sent files (WP-23a)"
```

---
