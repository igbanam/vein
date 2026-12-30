# vein.web

## Purpose

The request pipeline of Vein apps over Blood's `http`: one visit per request (session, flash,
cookies, CSRF, the request's facts), the steps before and after routing (host guard, TLS
redirect, cross-origin preflight, static files, method override; cookies, security headers,
error pages, ETags, compression, the request record), parameters decoded into typed structs,
responses, rate limits, and the server itself (`serve`, workers, the tick, the drain). The
contract is section 12 of `docs/design/2026-12-24-vein-contracts.md`; design 9.8.

## Seams

- `Config { hosts, force_tls, trusted_proxies, session_cookie = "_session", session_ttl = 14 days,
  csrf_exempt_prefixes, filter_parameters, public_dir, compress, content_security_policy,
  editor_images = false, locale_sources, available_locales, sessions, cors, json_errors, diagnostics, query_budget,
  params: ParamLimits, drain = 5 s, health_path = "/up" }`.
- `TURBO_PROGRESS_BAR_CSS` and `TURBO_PROGRESS_BAR_STYLE_SOURCE` (the policy's style source);
  `EDITOR_IMG_SOURCE` (`img-src 'self' blob:`, the rich-text editor's image source, wave 5).
- Request-scoped services `Session`, `Flash`, `Cookies`, `Csrf`, `Current`, each with a `Live`
  layer over `Visit.share()` and a `Memory` double; `Visit.open`, `Visit.open_within`,
  `Visit.refusal`, `Visit.locale`; `SessionStore` with `SessionStore.Cookie` and
  `SessionStore.Cache`.
- The pipeline: `catch_all`, `before_routing`, `before_routing_without_assets` (API apps),
  `guard`, `finish`, `finish_early`, `logged_path`; `CSRF_FIELD`, `CSRF_HEADER`, `METHOD_FIELD`.
- Parameters: `@derive(vein.web.Params)`, `params<T>(req)`, `params_at<T>(req, root)`,
  `ParamLimits { max_depth = 8, max_keys = 1,000, max_bytes = 8 MiB }`, `Upload`.
- Responses: `html(status, body)`, `redirect(to)` (same-site only), `redirect_to_host`, `halt`,
  `fresh`, `rate_limit(key, limit, per)`, `send_file(root, relative, req)`.
- `serve(options, config)` with `ServeOptions { addr, port, workers, worker, worker_args, tick_ms
  }`; `routes_text`, `routes_openapi`.
- `Error`: `BadParams { issues }` (400), `Forbidden` (403), `TooLarge` (413), `CookieOverflow`
  (500). A failed CSRF check is answered 422 by `Visit.refusal`.

## Guarantees

- **The policy.** The default `Content-Security-Policy` is `default-src 'self'; script-src 'self'
  'nonce-{nonce}'; style-src 'self' 'sha256-WAyOw4V+FqDc35lQPyRADLBWbuNK8ahvYEaQIYF1+Ps=';
  base-uri 'self'`, `{nonce}` being the visit's. It stops scripts that are not the app's files and
  carry no nonce, every inline style but Turbo's progress bar (allowed by the hash of
  `TURBO_PROGRESS_BAR_CSS`, never by a nonce), an injected `<base>`, and loads from other origins.
  Early replies carry the same policy with every nonce source removed. There is no `csp-nonce`
  meta: Turbo would copy its nonce onto every script it inserts (checked in Chromium: without the
  meta a nonce-less script in a turbo-frame response does not run; with it, it ran).
- **The editor's images.** With `editor_images` true (the setting `web.editor_images`, which an
  app with the rich-text editor sets), an HTML reply's policy, early replies included, is
  `content_security_policy` followed by `; ` and `EDITOR_IMG_SOURCE`, so the editor can show an
  upload from a `blob:` URL the page made. `blob:` is never added to any other directive, and
  `data:` never. When the policy already names `img-src` (a directive at its start or after a
  `;`, white space skipped, any letter case) it is left unchanged and `serve` writes one `Warn` at
  start: `web.editor_images is true but the content security policy already names img-src, so it
  is left unchanged: the editor's preview needs blob: in that img-src` (field
  `setting=web.editor_images`). An empty policy still sends no header. With it false, nothing
  changes.
- Every reply carries `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options`,
  `X-Request-Id`, and HSTS when secure and `force_tls`. Visit replies get `Cache-Control: private,
  no-cache` when they set none.
- **CSRF.** An unsafe method without the session's token (form field `authenticity_token` or
  header `X-CSRF-Token`) is answered 422 before dispatch, unless its path starts with a
  `csrf_exempt_prefixes` entry. A body over the limit is answered 413 first, by the buffered body
  or the announced `Content-Length`.
- **Hosts.** A non-empty `hosts` answers 403 to any other `Host`. An empty `hosts` accepts every
  host: `serve` writes one `Warn` on `vein.web.serve` ("web.hosts is empty, so every Host header
  is accepted, and the server is reachable beyond loopback"; fields `setting`, `addr`) when the
  address is not loopback.
- **TLS and proxies.** With `force_tls`, a request that is not secure is redirected (301 GET and
  HEAD, 307 otherwise); `health_path` (`/up`, matched byte for byte) is exempt from the host guard
  and the redirect. With `trusted_proxies` empty, forwarded headers are ignored, the client
  address is `""` and the scheme `http`. With it set (ruling L-proxy-lines), every
  `X-Forwarded-For` line is read, joined in written order as one list, right to left skipping
  trusted entries (at most 32 entries, an address at most 64 bytes); and the scheme is the last
  value of the last `X-Forwarded-Proto` line. Header names match whatever their case. So behind a
  proxy that adds its own line or value after the client's, the proxy's is believed: a client
  cannot choose its address or claim HTTPS. More than 4,096 bytes of either header's lines
  together read as no address and plain `http`. `serve` warns when `force_tls` is on and
  `trusted_proxies` is empty, and when `trusted_proxies` is set and the address is not loopback.
- **The session cookie** is named by `session_cookie` (`_session`; generated apps read
  `web.session_cookie`, and a new app's `config/app.toml` names it `__Host-<app>_session` in
  `[production]`). It is written `HttpOnly; SameSite=Lax; Path=/` with no `Domain`, and `Secure`
  over TLS or with `force_tls`, so a `__Host-` name is kept by browsers when `force_tls` is on: a
  sibling subdomain cannot plant a session. A generated app refuses to start when the name is
  empty, over 256 bytes, or has a byte an HTTP token does not allow (`the settings are not valid:
  web.session_cookie: …`, the key, never the value). Changing the name signs every user out once.
- **`send_file(root, relative, req)`**, for the app's own files: a `relative` path that breaks the
  static path rule (a `..` or dot segment, a backslash, a control byte, an empty segment, a
  folder) is a bare 404. Every other reply carries `Content-Security-Policy: default-src 'none';
  sandbox` and `X-Content-Type-Options: nosniff`, as `vein.storage` gives every stored file, and
  `Content-Disposition: attachment` unless the type is `image/png`, `image/jpeg`, `image/gif`,
  `image/webp`, `text/plain` or `application/pdf`: an HTML or SVG file is downloaded, never shown
  on this origin.
- `redirect(to)` goes to this site only; `redirect_to_host` to a listed host only.
- **Parameters** are parsed within `ParamLimits` (a depth of 8, 1,000 keys); a decoding issue
  answers 400 (`BadParams`) with no value in the message. Method override reads `_method` from a
  `POST` body within the same limits.
- **The body limit** (ruling L-params-limit-2). A body is refused with 413 past the smaller of two
  limits: the route's, which the server checks before Vein sees the request (Blood's
  `http.Config.max_body`, 1 MiB, which `serve` keeps, unless the route's `http.RoutePolicy`
  raises `max_body`), and `Config.params.max_bytes` (8 MiB unless lowered). So with the defaults a form is refused past 1 MiB by the server; a route whose
  policy raises `max_body` takes bodies up to 8 MiB; past 8 MiB it needs `max_bytes` raised too
  (or `Visit.open_within` with its own limit). A query string longer than `max_bytes` answers
  414.
- `finish` answers a 422 of upstream's JSON-decode problem as `application/json`
  `{"status":422,"code":"invalid","message":"The record is invalid.","errors":{"<field>":
  ["errors.invalid"]}}`, or `{"status":422,"code":"invalid_json","message":"The request body is
  not valid JSON.","errors":{}}`.
- **The request record.** `finish` and `finish_early` write one `Info` record on
  `vein.web.request` per request (no `route` field), every parameter named in
  `filter_parameters` masked, and the cable stream's `s`, the socket's `token` and a stored
  file's token masked whatever `filter_parameters` holds.
- `rate_limit` is one atomic `increment` of `vein.web.rate:<key>:<client address>` in
  `vein.cache.Store`; once `key` is seen more than `limit` times from a client within `per`
  (counted from the first hit) it answers 429 with `Retry-After`. `key` must be a program
  constant. A failing cache permits the request (`vein.cache` fails open).
- `serve` stops on `SIGTERM` or `SIGINT`, finishing the requests in flight for up to `drain`, and
  logs `stopping` and `stopped`.
- No trap is reachable from request data: every parser and helper over request bytes has limits,
  a `fuzz:` test and a large-input test.

## Limits

- **`form-action` is not in the policy** (apps post to other origins): a form injected into a page
  can post to another origin. An app that posts only to itself may add `form-action 'self'`. An
  app with its own `content_security_policy` must carry `TURBO_PROGRESS_BAR_STYLE_SOURCE` in
  `style-src`, or Turbo's bar is refused; its own inline `<style>` stays refused. Never add a
  `csp-nonce` meta or `'unsafe-inline'`.
- The `img-src` look-up splits the policy on `;` only: a policy written as several
  comma-separated policies, with `img-src` after a comma, is not seen as naming it, so
  `EDITOR_IMG_SOURCE` is appended without the warning, and the browser may still refuse the
  editor's preview under the other policy. Nothing is loosened by it.
- The empty-hosts warning misses a production server bound to loopback behind a proxy on the same
  host, whose empty list is just as open: list the hosts in production.
- **`trusted_proxies` is text, not a network check.** Blood's `http` gives the app no peer address,
  so a non-empty list is believed from every peer: only the proxy may reach the address. CIDR
  matching waits on upstream.
- A request body is read whole into memory before the app sees it (`BodyPlan.Spool` is not built in
  Blood 0.0.25).
- **A PostgreSQL server that stops answering stalls every process that reads from it** (rulings
  L-db-hang-limit and L-db-hang-scope). When the server is paused, or a network drops its
  packets, a query waits until the server answers: Blood 0.0.25's `pg` has no read deadline. The
  serving worker that runs the query answers nothing meanwhile, so every request that worker would
  answer waits, `/up` and the mail relay's route included. `jobs work` (inbound mail's routing
  jobs with it), `jobs schedule`, `jobs relay`, `db migrate` and `serve --prepare` stop where they
  are too. While a page follows a live update the cable's pump reads the database on every tick,
  so the server's stall begins at once; otherwise it begins with the first request that reads the
  database. It ends the moment the server answers again. A server that refuses or drops
  connections (stopped) is not affected: `/up` stays fast and a request that needs the database
  fails once the connect fails. A connect timeout bounds only that case: a server that accepts
  the connection and then does not answer may stall the connect too (not measured). Filed
  upstream as https://github.com/anomalyco/blood/issues/10933.
- `send_file` takes the type from the file name's extension (Blood's `http.serve_file`), so a name
  a user chose decides it: a user's HTML saved as `.txt` is shown as text on this origin. Serve
  user uploads through `vein.storage`, which decides the type from the bytes. Under the sandbox
  policy Chromium may not show a PDF inline (reasoned, not run): send PDFs as downloads or store
  them with `vein.storage`.
- A `__Host-` session cookie needs `Secure`: production keeps `force_tls` on with it, or the
  browser drops the cookie and every visitor is signed out.
- A `Memory` cache counts a rate limit per process, and without `trusted_proxies` every signed-out
  client shares one counter.
- A second signal does not shorten the drain; with a browser's spare sockets open, a stop waits the
  whole drain (generated apps use one second in development).
- `Params` cannot decode a `vein.record.Time` (the two packages do not depend on each other).
- With `SessionStore.Cookie` a session cannot be revoked before it expires: use
  `SessionStore.Cache` when sessions must be revocable.

## Personal data

| Store | Setting (default) | Deletion path |
|---|---|---|
| the session (`SessionStore.Cookie`, the default: in the browser's encrypted cookie) | `session_ttl` (14 days) | the cookie expires; a sealed cookie stays valid until then, even after `Session.reset()` |
| the session (`SessionStore.Cache`, under `vein.web.session:<id>`) | `session_ttl`, as the cache value's `ttl` | `Session.reset()` removes it; else the cache's expiry (see `vein.cache`) |
| request records (`vein.web.request` on the log) | `filter_parameters` (`password`, `token`, `secret`, `key`, `email`) masks values | the log's own retention, which the operator runs |
| rate-limit counters | the window `per` | the cache's expiry |

A request record holds `method`, `path` (a stored file's token masked), `status`, `duration_ms`,
`request_id` and `params` with filtered values masked. Add any parameter that holds personal data
to `filter_parameters`. A rate-limit counter's key holds the client's address
(`vein.web.rate:<key>:<address>`).
