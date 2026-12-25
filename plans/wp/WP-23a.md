# WP-23a: `vein.web` before routing, redirects, freshness, rate limit and sent files

Task 6 of the wave 2a plan (brief `plans/wp/briefs/WP-23a-brief.md`).

## Read

- `AGENTS.md`, `plans/wp/briefs/COMMON.md`, `plans/wp/briefs/WP-23a-brief.md`, `plans/wp/WP-22.md`.
- Design 7 (the composition root) and 9.8 (`vein.web`), decisions D1 to D12.
- Contracts 12 (`vein.web`), contracts 1 (graph and capabilities).
- Upstream at 0.0.22: `http.serve_file` / `open_static_file` (`server/static.blood`),
  `Request.cors_preflight`, `Response.with_header`, `http.parse_date`, `std.url.encode_component`,
  `vein.cache.Store.increment`, `vein.assets.Manifest`.

## Scope

`pkg/vein/web/pipeline/`: `before_routing` in `pipeline.blood`; `responses.blood`; new
`paths.blood` (the static path rule) and `headers.blood` (safe header values); tests
`before_tests.blood`, `responses_tests.blood`, `paths_tests.blood`, `fuzz_tests.blood`. `finish`
and `serve` keep `// pending: WP-23` for Task 7 (WP-23b).

## Rulings

- Ruling: the static path rule (`static_path`) also refuses a malformed escape (`%zz`, a cut
  `%2`), an empty segment (`//`, a trailing `/`, `/` alone), bytes that are not UTF-8 after
  decoding, and a raw path over 4,096 bytes; one leading `/` is optional, so `send_file`'s
  `relative` reads the same with or without it. — Each is a path a file name never needs and an
  attacker might; "directories are never served" needs the trailing `/` case. — A public file
  whose name is not UTF-8, or a path over 4 KiB, goes to routing (404). The dot rule (brief) also
  means `public/.well-known/` is never served statically; an app serves it from a route.
- Ruling: a path that passes the rule is percent-encoded again (every byte outside `A-Z a-z 0-9
  - . _ ~` and `/`) before it reaches `http.serve_file`, by a private linear encoder
  (`encoded_path`). — `serve_file` decodes its `raw_path` once itself (`server/static.blood`); the
  decoded path passed straight through would be decoded twice (`%252e%252e` → `..`). Upstream
  refuses `..` after its own decoding too, so this is a second guard, not the only one.
  `std.url.encode_component` is refused on the tape VM. — One small encoder.
- Ruling: a public file goes through `http.serve_file` with no index file, no trailing-slash
  redirect and `Cache-Control: no-cache`; upstream's 404 sends the request on to routing, and
  every other upstream answer (200, 206, 304, 412, 413, 416, 500) is sent as is, with `nosniff`.
  — "Directories are never served"; a file that exists answers for itself. — An app route
  cannot shadow a public file.
- Ruling: a digested asset is the `Manifest.bytes("/" + path)` answer (the served paths in
  `vein.assets` start with `/`), sent 200 with the manifest's content type (made safe) and the
  one-year immutable header. A digested file the manifest does not hold in memory is served from
  `public/` with `no-cache`. — The brief's two cases. — Hand-off to WP-26: for digested files on
  disk to get the immutable header, `Manifest.Live` must answer `bytes` for them (or `before_routing`
  learns to ask `Manifest` which served paths are digested).
- Ruling: hosts are compared lower-cased, trimmed and without the port (`host_from`); a missing
  or malformed `Host` reads as `""`, which no entry lists. `.blog.example` lists `blog.example` and
  any name ending in `.blog.example`. — Port and case are not part of a host's identity. — None.
- Ruling: the TLS redirect is `https://<origin host><path>[?<query>]`, the host without its port;
  a target that is not UTF-8 answers 400 like a missing host. HSTS (design 9.8) is a response
  header and belongs to `finish` (Task 7, WP-23b). — A redirect to a non-default port would need
  configuration Vein does not have. — An app behind a TLS proxy on a non-default port redirects
  to 443.
- Ruling: the method override reads the first `_method` field of a URL-encoded body (through the
  visit's `form_field`) or the first non-file `_method` part of a multipart body (`vein.mime`,
  `config.params.max_bytes`, `config.params.max_keys` parts); an empty body, a body over
  `max_bytes` and any other content type are not read. The value is compared in any letter case
  but not trimmed. It runs before `Visit.open`, so the CSRF check sees the new method (all three
  are unsafe methods). — P77 and the brief. — A multipart body is parsed twice (P77's stated cost).
- Ruling: `redirect` accepts an absolute URL with the scheme in any case, compares its host with
  `host_from` (port and case ignored) against `Current.host()`, and refuses user-info (`@` in the
  authority) as `redirect_to_host` does; with `Current.host()` `""` no absolute URL passes. The
  Location is written as given (not normalised). — A same-site URL with a port is still this site;
  `@` is how off-site URLs hide. — A same-host URL on another port passes.
- Ruling: `redirect_to_host` compares the listed hosts lower-cased (port ignored) and maps its
  `status` as `redirect` does (outside 301, 302, 303, 307, 308 → 303). — Same contract shape. — None.
- Ruling: `fresh` quotes a bare `etag` (`abc` → `"abc"`), reads at most 4,096 bytes and 64
  entries of `If-None-Match`, and compares `If-Modified-Since` to the second. A present
  `If-None-Match` decides even when it does not match (RFC 9110). The 304 carries `ETag` only; no
  `Last-Modified` (the brief names only `ETag`). — Bounded like every reader here. — None.
- Ruling: `rate_limit` refuses when the count is above `limit` (so `limit` requests pass);
  `Retry-After` is `per` in whole seconds rounded up (`0` for a span that is not positive). With
  `vein.cache.Store.Null` every count is 1, so only a `limit` of 0 refuses. — The brief's test. — An
  app on `Store.Null` has no rate limit, silently.
- Ruling: `send_file` decides the attachment from the reply's content type, which upstream takes
  from the file name (or sniffs, `scriptable: false`); `Content-Disposition` is the bare value
  `attachment` (no file name). A 404 is `text/plain`, so it carries none. — No request data in the
  header. — Browsers save the download under the URL's last segment.
- Ruling: `before_routing` is cut into `guard_reply` (steps 1 to 3), `asset_reply`, `public_reply`
  and `override_method`. — The tape VM refuses `http.serve_file` (`plans/upstream.md`), so the tape
  test drives every step but the file read; a `verify.property` test runs `before_routing` itself
  under `std.sys.MemFs`. — None.

## Mutation checks (gate 7)

Each guard removed alone, `blood test pkg/vein/web/pipeline/`, then restored (the tree is clean
after each run).

| Mutant | Failing tests |
|---|---|
| M1 the `..` rule (`segment == ".."` removed) | none: an equivalent mutant, because a `..` segment also starts with `.` and the dotfile rule refuses it |
| M1b the `..` and dotfile rules together | "a path that climbs, hides or carries a control byte is not a static path"; "a path with an encoded backslash, slash, delete byte or a broken escape is not a static path"; "a path without its leading slash reads the same"; "a refused sent file is a bare 404"; "a static request never leaves the public folder"; "fuzz: static_path never traps and never answers a path with a dot-dot segment" |
| M2 the dotfile rule (`starts_with(".")` removed, `..` kept) | "a path that climbs, hides or carries a control byte is not a static path"; "a static request never leaves the public folder" |
| M3 percent-decoding before the check (bytes copied raw) | "a path is decoded only once"; "a path that climbs, hides or carries a control byte is not a static path"; "a path that is not text is not a static path"; "a path with an encoded backslash, slash, delete byte or a broken escape is not a static path" |
| M4 the `//` rule in `redirect` (only `/\` refused) | "a redirect stays on this site" |
| M5a the user-info rule in `url_host` deleted | none: `host_from` refuses `@` as a second guard, so no URL with user-info gets a host |
| M5b user-info read as browsers do (host after the last `@`) | "a redirect refuses a url that hides another host"; "a redirect to another host compares hosts without case or port" |
| M6 the host guard | "a host that is not listed is refused"; "a host guard runs before static files" |
| M7 the attachment rule in `send_file` | "a sent file is a download unless its type is safe to show" |
| M8 (extra) re-encoding before `serve_file` | "a static path is encoded back segment by segment for upstream" |
| M9 (extra) `safe_header_value` | "a header value loses its line breaks and nul bytes" |

## Left out

- HSTS when `force_tls` is set (design 9.8): a header on every response, so `finish` (WP-23b).
- `Last-Modified` on `fresh`'s 304.

## Fix round 1

- **W2-22 (lead ruling):** a public file under `assets/` named `<stem>-<16 lowercase hex>.<ext>` is served `Cache-Control: public, max-age=31536000, immutable`, passed through `FileOptions.cache_control` (no header overwrite). Every other public file keeps `no-cache`.
- `tls_redirect`: 400 unless the path starts with `/` (`*`). The parser turns absolute-form targets into paths, so only `*` is reachable; tested through `OPTIONS *`.
- `host_listed`: `.example.com` no longer lists `..example.com` (`under_suffix`).
- Comments on the `..` rule (`paths.blood`) and the `@` check (`responses.blood`): kept as second guards.
- Docs: `redirect` (other port counts as this site), `rate_limit` (`key` is a program constant), `Config.hosts` (no port; `.well-known/` goes through a route).
- Fuzz property test: half the draws use `hosts: []` and `force_tls: false`; seed kept.
- Mutation: immutable branch forced to `no-cache` fails "a public file named by its digest under assets is cached for a year"; TLS path check removed fails "a target that is not a path is not redirected to a location".

## Final review fixes

- W2-22 completed (final review C 1, 2): immutable only when the LAST segment under `assets/` is `<stem>-<16 lowercase hex>` with an optional `.<ext>` (nested and extensionless names included), for `asset_reply` and `public_reply`; a `Manifest.Dev` name answers `no-cache`. Test fixture renamed to a 16-hex digest. Mutation: `is_digested_asset` accepting any name fails the `Manifest.Dev` test.
- W2-33: `rate_limit` doc says without a trusted proxy every client shares one counter per key; documented, not logged.
