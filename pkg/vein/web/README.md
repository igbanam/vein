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
  locale_sources, available_locales, sessions, cors, json_errors, diagnostics, query_budget,
  params: ParamLimits, drain = 5 s, health_path = "/up" }`.
- `TURBO_PROGRESS_BAR_CSS` and `TURBO_PROGRESS_BAR_STYLE_SOURCE` (the policy's style source).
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
  address is `""` and the scheme `http`. `serve` warns when `force_tls` is on and
  `trusted_proxies` is empty, and when `trusted_proxies` is set and the address is not loopback.
- `redirect(to)` goes to this site only; `redirect_to_host` to a listed host only.
- **Parameters** are parsed within `ParamLimits` (a depth of 8, 1,000 keys); a decoding issue
  answers 400 (`BadParams`) with no value in the message. Method override reads `_method` from a
  `POST` body within the same limits.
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
- The empty-hosts warning misses a production server bound to loopback behind a proxy on the same
  host, whose empty list is just as open: list the hosts in production.
- **`trusted_proxies` is text, not a network check.** Blood's `http` gives the app no peer address,
  so a non-empty list is believed from every peer: only the proxy may reach the address. CIDR
  matching waits on upstream.
- A request body is read whole into memory before the app sees it (`BodyPlan.Spool` is not built in
  Blood 0.0.25).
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
