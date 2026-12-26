# WP-38c (wave 3 Task 15): the authentication generator; `vein.web.record` by hand-over

Branch `w3/wp-38c` from `wave-3` at c8a4410. Brief `plans/wp/briefs/WP-38c-brief.md`; plan text
Task 15. Read: AGENTS.md, COMMON.md (wave 3 conventions), the brief, STATUS WP-38, ledger wave 2b,
2d and "Wave 3 (lead)" (W3-2, PF-0, PF-22, Tasks 12 and 14), design 9.16, 9.18, 10.1, 9.3,
contracts 4, 12, 17, 22, 23, 24, `plans/wp/WP-38b.md`.

## Scope

- `pkg/vein/gen/generators/authentication.blood` and its tests: `vein.gen.authentication`.
- `pkg/vein/gen/generators/features.blood`: the `authentication` arm (the `channel` arm stays
  pending for Task 13).
- `apps/vein`: the `authentication` kind of `vein generate`.
- `pkg/vein/web/record/` (hand-over, W3-2): `reply` honours `json_errors`.

## How it was built

Both generated apps were first written by hand in throwaway workspace members
(`examples/zzapp`, `examples/zzapi`, from `vein new` with the Task 14 mailer), made to pass
`blood check`, `blood lint` and their own tests, and mutation-checked (below). The generator's
texts were then transcribed from them; regenerating both apps with the built `vein` and diffing
against the hand copies showed only the order of two constants and the migration versions. The
scratch apps were deleted before every commit. Outside the workspace (a `Local` source at the
committed HEAD, own `BLOOD_DB`, as gate 8 runs apps): `vein new`, `vein generate scaffold Post
title:str body:str`, `vein generate authentication` (locks), `vein db migrate`, `vein check`
(lint 0) and `vein test`: full app 63/63 (5 migrations), `--api` app 37/37 (4 migrations).

## Rulings

Ruling (seam addition, contract text for the lead): `pub fn authentication(app: str, version:
i64, api_only: bool = false) -> Plan fails { Error }` — the brief asks for bearer-token sessions
in `--api` apps and the generator cannot see the app's kind; P91 gave `resource` and `scaffold`
the same trailing flag (and 38b `controller`) — cost if wrong: one parameter.

Ruling (seam addition, contract text for the lead): `pub fn reply(move outcome: Result<http.Response,
vein.record.Error>, json_errors: bool = false) -> http.Response` in `vein.web.record` — `reply`
needs only `Current`, which cannot say the app's `json_errors`; an op on `vein.web.Current` would
change a `vein.web` seam and every layer implementing it (six, in four packages' tests); with
`true` every failure answers the JSON shape (with `errors` by field for `Invalid`) whatever the
request's format, and diagnostics never turn it into the HTML page — cost if wrong: callers pass
the setting; the generated `--api` authentication passes `true`; the `--api` resource and
scaffold generators still call it with the default (their `invalid_json` covers the 422; their
other failures get `finish`'s JSON body without diagnostics detail) — a follow-up may pass `true`
there too.

Ruling: the reset mail goes through Task 14's mailer: `mailer_plan(app, "Passwords", ["reset"])`
gives `app/mailers/mail.blood`, the `Jobs.Mail` variant and arm, `vein.mail.Delivery` at
`// vein:services`, `MailDelivery` at `// vein:layers` and its notes; its four files
(`app/mailers/passwords*.blood`, both `reset` templates) and its preview line are replaced by
ones whose `PasswordsMailer.reset(to, link)` carries the link — the stock action takes only the
address — cost if wrong: if the mailer's file names change, `replaced_mailer_paths` must follow
(a golden test pins the shared file as the mailer's own).

Ruling: the link is `"$SITE_URL/passwords/edit?token=<token>"` with `pub const SITE_URL: str =
"http://localhost:3000"` in `app/controllers/passwords.blood` (a plan note says to set it) — a
link built from `Host` is the reset-poisoning hole (`web.hosts` is empty by default); the token
rides in the query, not the path, so the request log masks it (`token` is in
`filter_parameters`; seen as `params="token=[FILTERED]"` in the smoke run) — cost if wrong: a
developer who leaves `SITE_URL` gets links to localhost.

Ruling: the reset mail, link included, is enqueued as `Jobs.Mail(message)` with `enqueue_in` in a
transaction on the app's database — the mailer's design; the worker's `run_job` has neither
`sql.Db` nor `vein.crypto.Keys` (and `main.blood` has no anchor to add them), so the mail cannot
be built at work time; a completed job's row is deleted — cost if wrong: someone who can read the
`vein_jobs` table while the job waits (or a failed job's row, kept 30 days) sees a link that
works until it is used or 15 minutes pass. Production delivery is the 38b stopgap (logged,
`Transport`, kept in `jobs failed`); the flow is tested end to end with the queue (`claim` then
the mail's text part).

Ruling: an unknown address runs `password_verify` against `UNKNOWN_USER_DIGEST =
"$argon2id$v=19$m=19456,t=2,p=1$<16-byte salt>$<32 zero bytes>"`, a program constant at
`vein.crypto`'s live cost — the same Argon2id work as a wrong password, no hash at run time;
the generated tests pin one `password_verify` per failed sign-in for both causes (a counting
`Keys` layer delegating to `Keys.Fixed`) and the constant's cost prefix. Time itself is not
measured: a test cannot provide the real clock (`provide { std.sys.Clock }` is refused in
tests) — cost if wrong: if `vein.crypto`'s live cost changes, the constant must follow, or the
two paths differ in time again (open concern; a `vein.crypto` dummy-digest function would remove
it).

Ruling: sign-in calls `vein.web.Session.reset()` before it sets anything (`start_session`);
`session_reset` (`web/visit/session.blood`) gives a new id and a new CSRF secret and drops the
data, so it also rotates the CSRF secret. The session holds `user_id` and a password mark (the
first 16 hex of the SHA-256 of the digest), so a password change signs other sessions out; the
generated tests pin the new id (a visit opened by hand over `Session.Live`) and that a token from
before sign-in is refused 422 after it — cost if wrong: none.

Ruling: `Authentication` is a request-scoped service (`user()`: the current user; `require()`:
the user or a redirect to `/session/new`) with `Authentication.Live` provided by `Site.Web` at
`// vein:controllers`, before the controllers that need it — Blood has no generic wrapper of
another service, and an op cannot be added to `vein.web.Current`; a controller opts in with
`Authentication.require()?`, as `Sessions.destroy` does — cost if wrong: pages are public until a
developer adds the call (Rails 8 protects every action by default).

Ruling: `Passwords.create` is rate limited as sign-in is (10 per 3 minutes, key
`passwords.create`) and answers the same message for every address — mailbox flooding and
enumeration — cost if wrong: none.

Ruling: a reset sets a password of 12 to 1,024 bytes, typed twice — NIST's 8 is a floor;
`vein.crypto` prehashes beyond 4,096 bytes — cost if wrong: a stricter or looser floor.

Ruling: the limits are per `Current.remote_addr()`, which is `""` without `web.trusted_proxies`
(P78), so every client then shares one budget; a plan note says so — upstream gives no peer
address — cost if wrong: without a proxy, anyone can block sign-in for everyone for 3 minutes.

Ruling: signing out renews the session; with the default `SessionStore.Cookie` a copied cookie
stays valid until it expires (vein.web's documented limit); a plan note names
`SessionStore.Cache` — `main.blood` has no anchor at the session store — cost if wrong: a stolen
cookie outlives sign-out.

Ruling: `--api` tokens: `vein.crypto.token(32)` answered once (201 `{"token": ...}`), its
lowercase hex SHA-256 stored (`sessions.token_digest`, unique); a token works 30 days from its
row's `created_at`; sign-out (204), a password change and a user's deletion delete the rows; a
missing or dead token answers 401 JSON with `WWW-Authenticate: Bearer`; `Authorization` is read
with the scheme in any case and at most 256 token bytes; the sign-in body is JSON
(`@http.body`; a bad body is the derived 422) — cost if wrong: none.

Ruling: an `--api` app gets no password reset — it has no mailer (38b refuses `generate mailer`
there) — cost if wrong: API apps write resets by hand.

Ruling: `vein generate authentication` takes no NAME (usage error otherwise); `GenerateArgs.name`
becomes `= ""` in `apps/vein/cli.blood`, and every other KIND without a NAME is a usage error
"vein generate <kind> needs a NAME" (before, `cli` refused the missing argument) — the gate 8 step
W3-23 adds is `vein generate authentication` — cost if wrong: `--help` shows NAME as optional.

Ruling: the generated tests build users the way `User.register` does (`stored_user`) and test
`end_sessions_of` (the `--api` helper `change_password` and `destroy` call) rather than the public
functions — a public function only tests reach is `unwired_export` outside the workspace (as
38b's enqueue ruling) — cost if wrong: `register` and the `--api` `change_password` are covered
by `blood check` and the helper, not by their own tests.

Ruling: `User` derives no `Show` — `"$user"` would print the digest into a log — cost if wrong:
none.

Ruling: the generated reset-token reader splits its payload in a pure `reset_claim`, which a
`fuzz:` test drives; a fuzz test of `user_for_reset` itself is refused by the tape (the database
is a host effect), so `user_for_reset` has a megabyte-token test and a wrong-purpose test, and the
token text itself is read by `vein.crypto.verify` (fuzzed in `vein.crypto`) — Global, PF-26 —
cost if wrong: none.

## Mutations (each removed, its test failed, restored)

Generated full app (on the hand prototype, identical to the generated text but for constant
order): `Session.reset()` in `start_session` (2 tests: new id, old CSRF token refused);
the unknown-address early return before `password_verify` (call count); the sign-in
`rate_limit` (429); `expires_at: .None` on the reset token (fifteen minutes); the mark check in
`user_for_reset` (works once, cannot set again); the mark check in `session_user` (password
change signs out); `Authentication.require()` in `destroy` (no "Signed out." when nobody is
signed in; password change); a different message for unknown addresses (same message, the
message). Generated `--api` app: the 30-day check; the unknown-address early return; the
session deletion on a password change. `vein.gen`: the `Authentication.Live` edit; the
`--api` version-overflow guard (the test then traps with `integer_overflow`); the filter that
replaces the stock mailer files. `vein.web.record`: `json_errors ||` in `failed` (4 tests).
