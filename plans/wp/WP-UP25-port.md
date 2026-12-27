# WP-UP25-port (wave 3b Task 2: port Vein to Blood 0.0.25)

Brief: `plans/wp/briefs/UPGRADE-0.0.25-port.md` (rulings B1 to B18 in the ledger; the brief wins
over the plan, B18). Branch `w3b/port` from `wave-3b` (dd253e2). From the first commit every
command ran with `~/.blood/toolchains/v0.0.25` first on `PATH` (`blood 0.0.25 (store vintage
#e480e909)`) and `--db <worktree>/.blood/store`; scratch folders were outside the repository with
their own `BLOOD_DB`, and are deleted. `ls ~/.cache/blood/v1/ws | wc -l` was 4 before and 4 after
every gate run.

## Findings and what was done

| # | Finding | Done |
|---|---|---|
| 1–3 | `veincli`: `view_escapes` in `markup_step` | Fixed (ruling below). The literal-markup tests of `apps/vein/check_cmd_tests.blood` pass unchanged. |
| 4 | `vein_accept`: "the host package pins the workspace's toolchain" | `HOST_TOOLCHAIN = "0.0.25"`; the two `toolchain: "0.0.25"` assertions (`steps_tests.blood`). |
| 5 | `vein_check`: "the generator's toolchain is the workspace's pin" | `VEIN_TOOLCHAIN = "0.0.25"`. |
| 6, 7 | `std.sys.Net.set_broadcast`, `derive:std.Json` field tables | No code. Cleared by the baseline (below). |
| 8–16 | Conventions | No code (B8). `VALUE_FLAGS` unchanged: `blood test --help` on 0.0.25 differs from 0.0.23's only by `--read-only-store` in the `global:` line, which takes no value. |
| B1 | The version | `VEIN_VERSION = "0.5.0"`; apps are pinned to the tag `v0.5.0`. |

## Rulings

Ruling: `markup_step` lends the findings to a new `print_findings(lines: Vec<str>) -> bool`, which `findings_step` also calls for its `.Ok` arm, instead of wrapping `scan.findings` in a new `Result` — on 0.0.25 `scan` is a view of the parameter `found`, so any new value holding `scan.findings` is refused (`view_escapes`); taking `scan` apart with a `let` pattern is refused the same way (tried: `findings` "is a borrowed view kept past its lender"), and a `.clone()` would copy every finding for nothing. No output changes: the same lines, in the same order, on the same streams — cost if wrong: none seen; the literal-markup tests and the `vein check` tests of `check_cmd_tests.blood` are the pin.

Ruling: the three settings-list tests (Review Focus 2, B13) are behaviour tests in `examples/blog/main_tests.blood` only; `pkg/vein/gen/generators/app_tests.blood` and `app/api_tests.blood` pin text instead ("a new app reads a list setting as one text first, then item by item", "a new app reads its hosts with that reader", "a new app's settings file says lists merge item by item", "an api app reads its lists with the same reader and its settings file says how they merge") — `vein.gen` is pure (`caps: []`, no `config` dependency) and cannot run the code it writes, so it cannot assert what `web_config(settings, snapshot).hosts` holds; the generated `list_setting` is byte for byte the example's (the golden text in `app_tests.blood` pins it), and the three tests were also copied into a generated PostgreSQL app and a generated `--api` app and passed there (3 of 3 each, prefix changed) — cost if wrong: a generated app's reader could drift from the example's only by changing that golden text.

Ruling: the generated `app.toml` comment and the example's stay as they are ("Lists merge item by item, so set each list in one section only") — the tests show exactly that; see "Step 4" — cost if wrong: none.

Ruling: the 0.0.25 baseline (`plans/upstream/baseline-0.0.25.json`) is recorded in this task — the tool's test "the pinned toolchain's baseline records every tracked symbol and every fact" reads `baseline-<pin>.json` and failed for that reason alone once the pin moved (`std.sys.IoError`); the brief allows it (P48). `baseline 0.0.25: 639 symbols asked, 0 missing, 0 blocked, 27 probes, 17 guides`. No symbol was added, so the exit only has to confirm it — cost if wrong: the exit re-records one file.

Ruling: tests and fixtures that hold the version or the pin move with them, and the tests that name who recorded a value are renamed — `apps/vein` (`about_tests`, `main_tests`, `new_cmd_tests`, the `v0.4.0` fixture manifests of `generate_cmd_tests`), `pkg/vein/gen` (`new_app_tests`, `app_tests`, `deploy/files_tests`, the four "row is its 0.0.25 manifest" tests of `graph_tests`, re-read with `blood pkg info` on 0.0.25), `tools/vein-accept/steps_tests` — so the exit's grep for `0.0.23` and `v0.4.0` finds only history. Comments that say "an app made before 0.4.0" or "the 0.4.0 release notes" are history and stay — cost if wrong: a rename.

Ruling: comments that state a limit "on 0.0.22 and 0.0.23" are left as they are (brief, item 5): I re-checked none of them, and adding "and 0.0.25" would claim a measurement I did not make. The two I did re-read say so: `pkg/vein/gen/graph.blood` (first-party rows, compared with `blood pkg info` on 0.0.25, `ratelimit` included) and `pkg/vein/html/upstream_tests.blood` (4 of 4 pass on 0.0.25) — cost if wrong: comments that name an older release for a limit that still holds.

Ruling: `COMMON.md` says the default store is never freed "measured on 0.0.23", not "on 0.0.23 and 0.0.25" — the brief re-tried only the refusal of a `BLOOD_DB` inside the checkout on 0.0.25, and the sentence should claim only that — cost if wrong: one clause.

## Goldens and digests re-recorded

| Where | What moved | Why |
|---|---|---|
| `pkg/vein/gen/generators/app/api_tests.blood`: the three API digests (tag source, PostgreSQL, local source) | `c5b714a6…` → `12231001…`; `c6cb12ae…` → `18911f10…`; `90569559…` → `43bc5814…` | `package.blood` (`toolchain: "0.0.25"`; `tag: "v0.5.0"` at the tag source) and `Dockerfile` (the installer's tag and the two versions). Nothing else: `git diff dd253e2 -- pkg/vein/gen ':!*_tests.blood'` is the two constants and one comment. |
| `pkg/vein/gen/generators/deploy/files_tests.blood`: the two golden Dockerfiles | three lines each | The installer URL `…/blood/v0.0.25/tools/install/install.sh`, `--version 0.0.25`, `toolchain install 0.0.25`. |
| The same file, `tag_source()` | `v0.5.0` | B1. |
| `examples/blog/Dockerfile` | the same three lines | The example is a workspace member: it has no `toolchain:` line and no lock of its own, so the Dockerfile is its only pin text. Nothing else in the example is written differently by the generators. |

No golden or digest moved because of the JPEG rounding change (B14).

## Step 4: lists in layered settings

Tests, in `examples/blog/main_tests.blood`, through `vein.settings(.Production, ".", "BLOG_")` over
an in-memory file system and a fixed environment:

- "a list set in the environment's section replaces the default section's items one by one":
  `[default] web.hosts = ["a.example", "b.example", "c.example"]`, `[production] web.hosts =
  ["p.example"]` → `["p.example", "b.example", "c.example"]`.
- "a list set only in the default section is kept" → `["a.example", "b.example", "c.example"]`.
- "a list from a variable replaces both sections' lists": `BLOG_WEB__HOSTS=x.example,y.example` →
  `["x.example", "y.example"]`.

All three passed on 0.0.25 with no code change, as B13 measured: Blood 0.0.24's change to `config`
does not reach an app. Watched failing: with the first test's expected value set to the plan's
`["p.example"]` it fails; with `list_setting`'s whole-text branch disabled the third fails; both
restored. **For Task 3:** the-app and deployment pages keep "lists merge item by item"; a later
section replaces only the items it sets and keeps the earlier tail; a `<PREFIX>_WEB__HOSTS`
variable replaces the whole list.

## Step 5: tool output Vein parses, run on 0.0.25

A scratch package `zzf` (and the same on 0.0.23, pinned 0.0.23, for comparison):

| Run | 0.0.25 | Vein |
|---|---|---|
| `blood lint`, one finding | `a.blood:3:1: advice lint[unused_needs] (zzf.idle): \`needs { std.sys.Clock }\` is never used: …`, exit 0. On 0.0.23 the line starts `zzf.idle: advice …`. | `lint_clean` looks only for the `ok: 0 lint findings` line, so it is unaffected. New rows: "lint output with a finding in the path:line:col form is not clean", "vein check exits 1 when lint has a finding in the path:line:col form". |
| `blood check`, one error | `[check] rejected type_mismatch: expected \`u64\`, found \`str\` (zzf.bad) at a.blood:8:5 (expr 0)`, ` --> a.blood:8:5`, two source lines, `error: 1 definition(s) refused`; exit 1. Byte for byte the same on 0.0.23. | No change. |
| `blood lint` on a file that does not check | The same `[check] rejected` lines, **exit 1 on both toolchains** (the brief's table says exit 0; measured otherwise, and it changes nothing: `vein check` has already failed at `blood check`, and reports a non-zero lint as "ended with exit status 1"). | No change. |
| Clean | `ok: check`; `ok: 0 lint findings`; exit 0. | No change. |
| `blood --version` | `blood 0.0.25 (store vintage #e480e909)` | A row in "the toolchain version drops only a leading v". `vein about` prints `vein 0.5.0` and `blood toolchain 0.0.25` from the constants. |
| An unknown `blood-lint.json` key | `lint: invalid …/blood-lint.json: field \`bogus\`: expected a known field, found Token.Str at 1:15 (byte 14)`, exit 2. | A generated app's file (`allow`, `affine`) lints with 0 findings (below). |
| A lint finding in a compiled view, end to end | In the generated PostgreSQL app, with `<%@ needs { std.sys.Clock } %>` added to `app/views/posts/show.html.vein` and `unused_needs` taken out of `blood-lint.json`: `blood lint` prints `gen/views/posts.blood:69:1: advice lint[unused_needs] (pgapp.views.posts.show): …`; `vein check` prints `app/views/posts/show.html.vein:1: advice lint[unused_needs] (pgapp.views.posts.show): …`, then "vein: blood lint reported findings; vein check needs 0", exit 1. | `rewrite_line` maps the new prefix as it is. New test "a lint finding in a compiled view names the template line". |

## Step 6: derives and grants in fetched apps (Review Focus 1)

Vein as a Git source (`file://` at the branch's commit), built by this branch's `vein`:

- **Gate 8** (`blood run vein_accept.main`): 26 of 26 steps, "every step passed", with no generator
  change. Its steps 4 to 6 are the adapters' fetch smoke (the six adapter packages: lock and
  `blood check`), so no separate hand run was needed; steps 7 to 19 are a full SQLite app (scaffold,
  job, mailer, authentication, `vein ci`, a served page and a stream), 20 to 26 an `--api` app.
- **By hand, `--api`:** `vein new apiapp --api --vein-path <worktree>`, `generate scaffold Post
  title:str body:str`, `generate authentication`, `db migrate` (4 migrations), `vein check`
  ("check: ok"), `vein test` (42 of 42), `vein ci` ("ci: ok (2 steps)").
- **By hand, PostgreSQL:** `vein new pgapp --database postgresql --vein-path <worktree>`, the same
  scaffold and authentication, `vein ci`: 112 of 112, "ci: ok (2 steps)", no server.

Grants as `vein new` wrote them, none edited, none added by a generator: API SQLite — `http→schedule`
`[.Clock]`, `http→tls` `[.Fs]`, `http→tls.io` `[.Fs, .Net]`, `sql.sqlite→bsqlite` `[.Clock, .Fs,
.Stdio]`, `vein.testing→vein.mail` `[.Clock, .Fs, .Random]`, `vein.web→vein.assets` `[.Fs]`,
`vein.zone→time` `[.Fs]`; PostgreSQL full — the three `http` grants, `sql.pg→pg` `[.Clock, .Fs,
.Net, .Random]`, `vein.testing→sql.sqlite→bsqlite` `[.Clock, .Fs, .Stdio]`, `vein.testing→vein.mail`,
`vein.zone→time`. No ceiling of contracts 1 is touched.

## Checks no table covers

- Who mints `html` types, the scan's list, the marker rule: nothing to add to the minting table of
  contracts 5 (Task 1's comparison of `blood map … | grep 'html\.'` on both toolchains; contracts 5
  now says the 86 lines are the same at 0.0.25).
- `pkg/vein/gen/graph.blood`'s first-party rows: `ratelimit` on 0.0.25 is `deps: []`, `caps: []`,
  `allow_ffi: false`, equal to its row; `http`, `md`, `html`, `log` re-read for the four renamed
  tests. The comment at `graph.blood:25` says 0.0.25.
- `blood rewrite` was not run on the workspace (B9).

## Pin texts moved

`workspace.blood`, `package.lock` (24 dependencies, f3fc22cb → 427981f4), `AGENTS.md`,
`plans/wp/briefs/COMMON.md` (the toolchain lines, the temporary-workspace rule, the wave 3 PATH
line, and a new "Wave 3b conventions" section), `script/reviewer_prompt.md`, work-packages (line 30
and section 9), design (line 6, D6, the tree in 6, the 9.16 recipe: `toolchain: "0.0.25"` and
`tag: "v0.5.0"`, which still said `v0.3.0`; R1), contracts (the `html` paragraph and the graph
paragraph of section 1, the minting source line of section 5, `VEIN_VERSION` and `VEIN_TOOLCHAIN`
in section 23), `docs/upgrading-blood.md` (step 6: the pin since wave 3b and the minimum-pin rule;
the `html` dependents line; the stores paragraph). Not touched: `README.md`, `site/**`, the release
notes (Task 3); the ledger, STATUS, STATE (lead).

## Gates (0.0.25, at f333f08, the last commit that changes code)

| Gate | Result |
|---|---|
| `blood check` | `ok: check` |
| `blood lint pkg apps tools examples` | `ok: 0 lint findings` |
| `blood test` | `ok … picked=5469 … passed=5469 failed=0 skipped=0 refused=0` (5,459 on 0.0.23, plus 10 new) |
| `blood run vein_check.main` | exit 0, `pending: 0` |
| `blood run vein_upstream.main -- probes` | "every probe matches its fact", exit 0 |
| Gate 8, `blood run vein_accept.main` | 26 of 26, "every step passed", exit 0 (also at 6f2e137) |
| Fuzz, `blood test --fuzz 60s -k fuzz pkg apps tools examples` (all 32 folders with a fuzz test) | `ok … picked=92 executed=92 passed=92 failed=0 skipped=2 refused=0`; the two skipped are `vein.mail.smtp`'s native properties ("not a seeded test") |
| Scrubbed release (`BLOOD_RT_SCRUB=1 BLOOD_RT_NOCACHE=1 blood test --release` over cable, storage, job, cache, web, turbo, record, `apps/vein`) | `picked=2743 executed=2683 passed=2683 failed=0 skipped=0 refused=60`, exit 2. On 0.0.23: 2,680 passed, 60 refused, exit 2. The same 60 tape tests are refused; the 3 more passes are this task's new `veincli` tests. |
| `ls ~/.cache/blood/v1/ws \| wc -l` | 4 before, 4 after |

## Upstream symbols

None new.

## Left for others

- Task 3: the settings result above; `vein about` prints `vein 0.5.0`, `blood toolchain 0.0.25`.
- Task 4: "Done for 0.0.25" in `docs/upgrading-blood.md`; confirm the baseline; the stale-text grep.
- The brief's Step 5 row "`blood lint` on a file that does not check … exit 0 on both" is exit 1
  on both.
