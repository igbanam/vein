# WP-DRAIN: the drain is a setting, one second in development (wave 3 checkpoint)

Branch `w3/drain`, worktree `../vein.worktrees/w3-drain`, cut from `wave-3` at c991cbd.

## Read

`AGENTS.md`; `.superpowers/sdd/2026-12-26-vein-wave-3/impl-common.md`; `drain-brief.md` (the
owner's decision of 2026-12-27 and rulings drain-1 to drain-4); `plans/wp/briefs/COMMON.md`;
`plans/wp/WP-STOP.md` (the stop records this builds on, and how its real runs were done); upstream
at 0.0.23 with `blood show` / `blood map`: `std.time.nanos`, `std.time.millis`, `std.num.min`,
`config.Snapshot.from_pairs`, `config.Snapshot.decode`, `vein.settings`.

## Scope

`pkg/vein/gen/generators/app/main_file.blood`, `pkg/vein/gen/generators/app/config_files.blood`,
`pkg/vein/gen/generators/deploy/kamal.blood`, `pkg/vein/gen/generators/deploy/readme.blood`, their
tests (`generators/app_tests.blood`, `generators/app/api_tests.blood`,
`generators/deploy/files_tests.blood`); `examples/blog/main.blood`, `examples/blog/main_tests.blood`
(new), `examples/blog/config/app.toml`, `examples/blog/config/deploy.yml`,
`examples/blog/README.md`; this note. `pkg/vein/web` is not touched: `vein.web.Config.drain` and
its default are as they were. No capability ceiling, seam or dependency changed.

## What shipped, in one paragraph

A generated app (full and `--api`, SQLite and PostgreSQL) and the example read `web.drain_ms`
(`u64`, default 5000) into `Settings.drain_ms`, and `web_config` writes it into
`vein.web.Config.drain` through `drain_time`, which reads anything above `MOST_DRAIN_MS`
(600 000, ten minutes) as ten minutes. The generated `config/app.toml` sets `web.drain_ms = 1000`
in `[development]` with a three-line comment; `[default]`, `[test]` and `[production]` do not set
it. With a browser open, Ctrl-C in development now waits one second, and the server says so:
`stopping: finishing open requests for up to 1 s`. Production is unchanged at 5 s, and
`drain_timeout: 5` in `config/deploy.yml` still matches it.

## Lead rulings

Ruling drain-1: the drain is a setting, `web.drain_ms` (`u64`, default 5000) in the generated
`Settings` of full and `--api` apps, written into `vein.web.Config.drain` by `web_config`; above
600000 is read as 600000; 0 means no drain (lead). Shipped as written.

Ruling drain-2: development is 1 s: `web.drain_ms = 1000` in `[development]` of the generated
`config/app.toml`, with a comment; `[test]` and `[production]` unchanged (lead). Shipped as
written.

Ruling drain-3: the deploy files keep agreeing: `drain_timeout: 5` stays, and the README and the
`deploy.yml` comment say an app that changes `web.drain_ms` in production changes `drain_timeout`
to match; `drain_timeout` is not computed from the setting (lead). Shipped: both texts say it.

Ruling drain-4: the example follows (`examples/blog/main.blood`, `config/app.toml`, their tests);
`vein.web.Config.drain`'s default and `pkg/vein/web` are not changed (lead). Shipped as written.

## Rulings (this part)

Ruling drain-nanos: `drain_time` is `std.time.nanos(std.num.min(ms, MOST_DRAIN_MS) * 1_000_000)`
— `std.time.millis` takes an `i64`, so it would need a cast from the setting's `u64`; with the cap
first the product is at most 6 × 10^11, far inside a `u64`, so there is no cast and no overflow —
cost if wrong: one line in the generated text.

Ruling drain-refused-values: a `web.drain_ms` that is not a `u64` (`-1`, `1.5`, `soon`, 2^64)
stops the app at start with `the settings are not valid: web.drain_ms: expected u64, got
<REDACTED>`, like any other setting of the wrong type; it is not read as 0 or as the default — the
brief asks for no trap on any value a source can give, and a refusal that names the key is the
settings loader's existing answer — cost if wrong: an app with a mistyped value does not start
(seen in a real run below).

Ruling drain-example-tests: the behaviour tests (what `Settings` reads, what `web_config` gives
for 1000, 0, the cap, above it and the largest `u64`, and what the app's own `config/app.toml`
gives in each environment) are in the example, `examples/blog/main_tests.blood`; the generator's
tests pin the same lines as text — a generator test cannot run the text it writes, and the example
is that text for `blog`; gate 8 compiles and tests a freshly generated app of each kind — cost if
wrong: a generated app's own test file does not check its drain setting (it is not added to
`app/app_tests.blood`: the brief names no generated test file, and every app would carry it).

Ruling drain-example-file: the example's tests read the real `config/app.toml` (from `.` or
`examples/blog`, as `app/views_fresh_tests.blood` finds its templates), copy it into an in-memory
file system and read it with `vein.settings` under `std.sys.Env.Empty` — so a `.env`, a variable
or a credentials file on the machine cannot change the answer — cost if wrong: `blood test` typed
in a third folder fails "the app's own settings file is found" first, which says why.

Ruling drain-comment: the `[development]` comment is `# How long a stopping server finishes open
requests, in milliseconds. Short here: a browser's / # spare connections hold a stop for the whole
time. Production keeps the default, 5000, which / # drain_timeout in config/deploy.yml matches.`
(three lines; the brief says one or two) — the three facts the brief lists do not fit two lines of
the file's width — cost if wrong: a wording change and the digests.

Ruling drain-deploy-text: the `deploy.yml` comment now reads `After SIGTERM the app itself drains
for web.drain_ms (5000 milliseconds unless [production] of config/app.toml sets it): change both
together.`, and the README bullet `… finishes the requests in flight for 5 seconds
(`web.drain_ms`, 5000 unless it is set); `drain_timeout` in `config/deploy.yml` matches. An app
that sets `web.drain_ms` in `[production]` of `config/app.toml` changes `drain_timeout` to the
same time.` — the old comment named `vein.web.Config.drain`, which an app's owner no longer sets
— cost if wrong: wording.

Ruling drain-digests: the three pinned API-app digests in
`pkg/vein/gen/generators/app/api_tests.blood` are re-recorded and their tests renamed ("the drain
setting recorded") — four files changed for every generated app, by design: `main.blood`,
`config/app.toml`, `config/deploy.yml`, `README.md` — cost if wrong: none; the digests pin the new
text. The deploy goldens in `generators/deploy/files_tests.blood` (the `deploy.yml` and README
texts) carry the same two changes.

## Real runs (2026-12-27, macOS, Blood 0.0.23, `127.0.0.1`, ports 3920 to 3928)

`examples/blog` built from this branch at a210e7c (`blood build blog.main`), run in
`examples/blog` as `blog serve --prepare --addr 127.0.0.1 --port <port>`. The no-bytes connection
is WP-STOP's (`sleep 30 | nc 127.0.0.1 <port>`), opened one second before the signal. "After" is
from the signal to the process's exit. `config/master.key` and `config/credentials.enc` came from a
scratch app outside the repository (`vein new keysrc --vein-path <this worktree>`, its own
`BLOOD_DB`); they, `db/blog.db` and `public/assets/` were removed afterwards.

| # | Environment | `web.drain_ms` | Open at the signal | Signal | Exit code | After |
|---|---|---|---|---|---|---|
| 1 | development | 1000 (`config/app.toml`) | a connection that sent no bytes | `INT` | 0 | 1.01 s |
| 2 | development | 1000 | nothing | `INT` | 0 | 0.00 s |
| 3 | production | 5000 (the default) | a connection that sent no bytes | `INT` | 0 | 5.01 s |
| 4 | production | 5000 | a connection that sent no bytes | `TERM` | 0 | 5.01 s |
| 5 | production | 5000 | nothing | `INT` | 0 | 0.00 s |
| 6 | development | 0 (`BLOG_WEB__DRAIN_MS=0`) | a connection that sent no bytes | `INT` | 0 | 0.02 s |
| 7 | development | 2500 (`BLOG_WEB__DRAIN_MS=2500`) | a connection that sent no bytes | `TERM` | 0 | 2.51 s |
| 8 | development | 18446744073709551615 (the variable) | nothing | `INT` | 0 | 0.01 s |
| 9 | development | -1 (the variable) | (did not start) | | 1 | |

Row 1 (development; what the owner asked for):

```
2026-12-27T09:27:39.413772Z INFO  blog: prepared migrations=5
2026-12-27T09:27:39.423335Z INFO  blog: starting env=development addr=127.0.0.1 port=3920
2026-12-27T09:27:39.424389Z INFO  vein.web.serve: listening addr=127.0.0.1 port=3920 worker=0
2026-12-27T09:27:40.468257Z INFO  vein.web.serve: stopping: finishing open requests for up to 1 s signal=SIGINT
2026-12-27T09:27:41.469413Z INFO  vein.web.serve: stopped drain_ms=1001
```

Row 3 (production: `VEIN_ENV=production`, and nothing else set but what the example needs to
start there: the two credentials files above and `vein assets build`, since production reads
`public/assets/.manifest.json`; `--addr 127.0.0.1` on the command line keeps `[production]`'s
`0.0.0.0` off the network):

```
{"ts":"2026-12-27T09:30:04.858158Z","level":"info","kind":"event","target":"blog","msg":"starting","fields":{"env":"production","addr":"127.0.0.1","port":3921}}
{"ts":"2026-12-27T09:30:04.859612Z","level":"info","kind":"event","target":"vein.web.serve","msg":"listening","fields":{"addr":"127.0.0.1","port":3921,"worker":0}}
{"ts":"2026-12-27T09:30:05.948674Z","level":"info","kind":"event","target":"vein.web.serve","msg":"stopping: finishing open requests for up to 5 s","fields":{"signal":"SIGINT"}}
{"ts":"2026-12-27T09:30:10.94991Z","level":"info","kind":"event","target":"vein.web.serve","msg":"stopped","fields":{"drain_ms":5001}}
```

Row 4: the same with `"signal":"SIGTERM"`, `"drain_ms":5001`. Row 5: `stopping: finishing open
requests for up to 5 s`, then `stopped` with `drain_ms` 0. Row 2: `stopping: finishing open
requests for up to 1 s signal=SIGINT`, then `stopped drain_ms=0`.

Row 6 (0 is no drain; the open connection does not hold the stop):

```
2026-12-27T09:28:40.386311Z INFO  vein.web.serve: stopping signal=SIGINT
2026-12-27T09:28:40.386405Z INFO  vein.web.serve: stopped drain_ms=0
```

Row 7: `stopping: finishing open requests for up to 2500 ms signal=SIGTERM`, then `stopped
drain_ms=2500`. Row 8 (the cap; no trap): `stopping: finishing open requests for up to 600 s
signal=SIGINT`, then `stopped drain_ms=0`. Row 9: `blog: the settings are not valid: web.drain_ms:
expected u64, got <REDACTED>`, exit code 1, nothing listening.

The generated app was also read: `vein new keysrc` (the scratch app above, built by this branch's
`vein`) has the setting in `main.blood` (lines 26, 54 to 57, 69, 75), `web.drain_ms = 1000` in
`[development]` of `config/app.toml`, and the new comment and README sentence.

Not run: a slow request in flight at the stop in development (ruling drain-2's stated cost: a
request that takes more than a second is cut); `vein dev` (its Ctrl-C finding in WP-STOP (c) is
unchanged in kind: the old server now holds the port for up to 1 s instead of 5 s in an app with
the development value).

## Tests added (29)

`pkg/vein/gen/generators/app_tests.blood` (9): a new app's settings read the drain time from
web.drain_ms; a new app's drain time is five seconds unless it is set; a new app's web settings
take the drain from the setting; a new app reads a drain above ten minutes as ten minutes; a
postgresql app's settings read the drain time too; development stops after one second; only
development sets the drain time; development says why its drain time is short and what production
keeps; a postgresql app's development stops after one second too.

`pkg/vein/gen/generators/app/api_tests.blood` (5): an api app's settings read the drain time,
five seconds unless it is set; an api app's web settings take the drain from the setting; an api
app reads a drain above ten minutes as ten minutes; an api app's development stops after one
second and no other section sets it; an api postgresql app has the drain setting and the
development value. The three API-app digests are re-recorded (ruling drain-digests).

`pkg/vein/gen/generators/deploy/files_tests.blood` (2): the kamal file names the setting its
drain time must match; every deploy readme says an app that changes its drain time changes
kamal's to match. The `deploy.yml` and README goldens carry the new texts.

`examples/blog/main_tests.blood` (13, new file): the settings read the drain time from
web.drain_ms; the drain time is five seconds unless it is set; a drain setting of 1000 is a drain
of one second; a drain setting of 0 is no drain; a drain setting of ten minutes is kept; a drain
setting above ten minutes is read as ten minutes; the largest number a setting can hold is read
as ten minutes, without a trap; a drain setting that is no whole number of milliseconds is
refused; the app's own settings file is found; in development the app drains for one second; in
production the app drains for the default five seconds; in test the app drains for the default
five seconds; only the development section of the app's settings file sets the drain time.

All were watched failing first: the 16 generator tests failed on the old text; the example's were
refused (`no drain_ms field on blog.Settings`) before the field existed.

## Mutations (each made, its tests failed, restored)

| Guard | Mutation | Tests that failed |
|---|---|---|
| example `drain_time`: the cap (`std.num.min`) | `std.time.nanos(ms * 1_000_000)` | a drain setting above ten minutes…; the largest number a setting can hold… (`trap: integer_overflow in blog.drain_time`) |
| generator `drain_time`: the cap | the same | a new app reads a drain above ten minutes…; an api app reads a drain above ten minutes…; the three digests |
| example `web_config`: `drain` from the setting | `drain_time(5000)` | a drain setting of 1000…; …of 0…; …of ten minutes…; …above ten minutes…; the largest number…; in development the app drains for one second |
| generator `web_config`: `drain` from the setting | the same | a new app's web settings take the drain…; a postgresql app's settings read…; an api app's web settings take…; an api postgresql app has…; the digests |
| example `Settings`: the default 5000 | 4000 | the drain time is five seconds unless it is set; in production…; in test… |
| generator `Settings`: the default 5000 | 4000 | a new app's settings read…; a new app's drain time is five seconds…; an api app's settings read…; the digests |
| generator `app.toml`: the line is in `[development]` only | a second line in `[default]` | only development sets the drain time; a postgresql app's development stops after one second too; an api app's development stops after one second and no other section sets it |
| generator `app.toml`: the development line | removed | development stops after one second; development says why…; only development sets…; the postgresql and api development tests |
| example `app.toml`: the line is in `[development]` | moved to `[default]` | in production the app drains for the default five seconds; in test…; only the development section of the app's settings file sets the drain time |

## Left out, and why

- Any change to `vein.web.Config.drain`, its default, or `pkg/vein/web` (ruling drain-4).
- Computing `drain_timeout` from the setting (ruling drain-3).
- A drain test in a generated app's own `app/app_tests.blood` (ruling drain-example-tests).
- A second Ctrl-C that stops at once (WP-STOP's stop-2; upstream reads no signal while draining).
