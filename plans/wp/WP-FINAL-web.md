# WP-FINAL-web: final-review fix wave, web and generators (wave 3)

Branch `w3/fw-web`, worktree `../vein.worktrees/w3-fw-web`, cut from `wave-3` at 7129930.

## Read

`AGENTS.md`; `.superpowers/sdd/2026-12-26-vein-wave-3/impl-common.md`; `fixwave-brief.md`
section "FW-web"; the SDD ledger `progress.md` ("FINAL REVIEW webtools", "live" L7, "data" D7,
"storage" S1, and the lead's summary of the generators review).

## Scope

`pkg/vein/web/**`, `pkg/vein/view/**` (untouched), `pkg/vein/gen/**` except
`generators/channel.blood` and `generators/scripts/vein_*.blood`, `apps/vein/**`,
`tools/vein-check/**`, `tools/vein-accept/**`, `AGENTS.md`, their tests. `examples/blog` is not
edited here (FW-examples follows).

## Lead rulings (binding)

Ruling W1: a public `vein.web.guard(req, config) -> Option<http.Response>` (steps 1–2 of
`before_routing`, `/up` exempt) is called by the generated `Site.Root`, which takes the site's
config, before the cable stream and socket routes; refusals go through `finish_early` (lead).
Ruling S1 (web half): `Site.Root.check_head` caps concurrent disk-upload bodies per process
(503 + `Retry-After: 1` before the body), released in `on_send`/`on_close` (lead).
Ruling L7: generated PostgreSQL full apps provide `vein.cable.pg.PubSub`; SQLite apps keep
`PubSub.Db` (lead).
Ruling D7: the generated relay marks the rows pushed before a failure done, then reports the
error (lead).
Ruling W3: the generated `AGENTS.md` covers wave 3 (lead).
Ruling G1: generated `config/ci.toml` uses `run = ["vein", "check"]` / `["vein", "test"]`; gate 8
runs `vein ci` on the blog (lead).
Ruling G2: generated `deploy.yml` sets `builder.context: .`, with a README line (lead).
Ruling G3: the `// vein:models` edit is optional (skipped with a note when the anchor is
missing); `vein generate job` names the real cause when refused (lead).
Ruling G5: `db seed`/`db reset` open the key ring; `seed()` has `needs { sql.Db, std.sys.Clock,
vein.crypto.Keys } fails { vein.record.Error }` (lead).

## Rulings (this part)

Ruling fw-guard-everywhere: `Site.Root.handle` calls `vein.web.guard` for every request, not only
for the cable's two routes — every root route is then covered, including any a later wave adds,
and a site request the guard passes is passed again by `Site.Web`'s `before_routing` (the same
pure check twice, no extra I/O) — cost if wrong: one extra parse of the `Host` header per page.

Ruling fw-upload-slot-age: an upload slot is taken back once it is two minutes old
(`UPLOAD_SLOT_NS`), measured with `RequestMeta.start_ns` (the reactor's own clock, the same source
for both requests). Upstream calls neither `on_send` nor `on_close` for a request that fails
mid-body after `check_head` (`http.Exchange` docs at 0.0.23), so without an age four dropped
uploads would turn every later upload away until a restart; the server gives a whole request
60 seconds to arrive (`http.Config.idle_ms`), so a slot held for two minutes belongs to an upload
that is done or gone — cost if wrong: if a body could take longer than two minutes to arrive
(a raised `idle_ms`), a fifth concurrent upload could be let in while four are still arriving.

Ruling fw-upload-cap: the cap is 4 upload bodies at once per process (the brief's example),
`MOST_UPLOADS_AT_ONCE` in the generated `app/site.blood` — four 100 MiB bodies bound the memory
uploads hold at about 400 MiB per worker while `BodyPlan.Spool` is unbuilt — cost if wrong: a
fifth simultaneous uploader waits a second and retries.

Ruling fw-cable-pool: a PostgreSQL full app's `serve_site` opens a pool of its own for the cable
(`sql.pg.Pool.open_url(settings.database)`, default size) and passes it to
`vein.cable.pg.PubSub(vein.cable.pg.Config {}, cable_pool)`, as the layer's doc asks ("give it
its own pool"). A smaller `max_size` needs a `pg.Config` the app cannot name without depending on
`pg` itself; the pool opens connections lazily and the layer leases one — cost if wrong: none
beyond an unused pool bound.

Ruling fw-seeds-lint: generated apps outside the workspace get `"allow": ["unused_needs",
"unused_fails"]` in `blood-lint.json`, as the workspace's own `blood-lint.json` already allows —
a new app's empty `seed()` names the services G5 rules it has before it uses any, and Blood
0.0.23 has no per-item lint allowance — cost if wrong: an app's own function with a needless
`needs` or `fails` row is not flagged.

Ruling fw-queue-reset: `queue_reset` keeps `enqueue_in`; its doc comment and a generator note say
to switch to `enqueue_outboxed_in` and run `jobs relay` when `queue.database` is set — the
controller has no settings to choose at run time, and making it choose would need a new seam
(`Passwords.Live(settings)`) — cost if wrong: an app that sets `queue.database` and misses the
note queues reset mails where no worker looks.

Ruling fw-ci-gate: gate 8 replaces the blog's `vein check` and `vein test` steps with one
`vein ci` step (which runs both through the generated `config/ci.toml`), with the built `vein`'s
folder first on `PATH` (`path_first`); the API app keeps its two steps — `vein ci` resolves
`vein` on its own `PATH`, which in gate 8 would otherwise find any `vein` installed on the
machine — cost if wrong: none; the same two commands run.

Ruling fw-seed-gate: gate 8 proves G5 end to end: a by-hand edit makes the blog's `seed()`
register a user with `User.register` (once), and `vein db seed` runs after `db migrate` — cost if
wrong: none.

Ruling fw-optional-edit: `vein.gen.Edit` gains `pub optional: bool = false` (seam change in
contracts 12); `apply_plan` skips an optional edit whose file or anchor is missing, lists it in
`Applied.skipped`, and `vein generate` prints `skip <path> has no line '<anchor>', so this was
not added; add it there by hand: <line>` — cost if wrong: none.

Ruling fw-missing-script: a missing Vein-authored script is a `ScriptPlace` finding when its
package's `package.blood` is there (a fixture repository without the package has nothing to read)
— cost if wrong: none.

Ruling fw-dot-segments: `logged_path` and the stream-path test read past `.` segments (`.`,
`%2e`) as they do past empty ones; `..` is not resolved (the brief names `.` only) — cost if
wrong: a request whose path puts `..` before a file token logs that token.
