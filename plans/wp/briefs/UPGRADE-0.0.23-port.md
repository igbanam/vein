# Upgrade work package brief: Blood 0.0.23 port (wave 2c Task 2)

Filled from `UPGRADE.md`. The pin is workspace-wide, so this one brief covers every package
(plan: one port task on one branch). `COMMON.md` holds the shared mechanics. Where they differ,
this brief's lead rulings (ledger `## Wave 2c (Blood 0.0.23 upgrade, lead)`, U1 to U12) win.

## Header

- Upgrade: Blood `0.0.22` to `0.0.23`. Survey: `plans/upstream/0.0.22-0.0.23/survey.md`,
  as committed after Task 1's fix round 2: **25 findings, 0 blocked** (Break 7, Capability 0,
  FactFlipped 1, StandInOvertaken 2, Convention 15). It was run against the tables and probes
  after step 4, so F5 and F11 no longer flip: their probes already use the 0.0.23 names and pass.
  The new "HTML escaping" stand-in row adds one StandInOvertaken. The U2 re-run before step 4
  (bf89816, 26 findings: FactFlipped 3, StandInOvertaken 1) is the record of the F5/F11 flips;
  rows 8 and 9 below keep them.
- Packages: every package `impact` lists (blog, vein.cable, vein.html, vein.job, vein.mail,
  vein.mailbox, vein.storage, vein.testing, vein.web, veincli), the `Unrouted` line (LEAD, 15), and
  the U10 breaks in `vein.record`, `vein.web` tests and `tools/vein-inventory`. Owning WPs as
  `impact` prints them: WP-03 (blog), WP-34, WP-12 (vein.html), WP-27, WP-28, WP-40, WP-31, WP-2B,
  WP-22, WP-2A, LEAD.
- Branch and worktree: `w2c/<slug>` in `../vein.worktrees/<slug>`, from trunk `wave-2c` after
  Task 1 has merged. This task moves the pin (procedure step 6) on its own branch. The trunk
  moves when the task merges.
- Toolchain for this work: `0.0.23`. The first commit sets `toolchain: "0.0.23"` in
  `workspace.blood` and runs `blood pkg update` (`blood pkg` takes no `--db`).

## Read first

1. `docs/upgrading-blood.md` (procedure; steps 5 to 7 are this task's).
2. `plans/upstream/0.0.22-0.0.23/survey.md`, and upstream's v0.0.23 release notes ("Breaking
   changes", quoted below and in `.superpowers/sdd/2026-12-25-vein-wave-2b/upgrade-survey-report.md`).
3. The design and contracts sections the lead updated in Task 1 (step 4): design 3 (F1, F5), 6.2,
   7, 8, 9.16 (`vein routes`), contracts 12 (`Site.Http.contract()`).
4. Ledger rulings U1 to U12.
5. `COMMON.md`, the Blood skill, and `blood guide` topics `language`, `packages`, `testing`,
   `effects` and `bytes` under 0.0.23.

## Running `blood` in this wave

- Every `blood` command takes `--db <worktree>/.blood/store` right after the verb, except
  `blood pkg ...`, which refuses it.
- Default toolchain on this machine is 0.0.23. While anything still pins 0.0.22, run it with
  `PATH=$HOME/.blood/toolchains/v0.0.22:$HOME/.blood/bin:$PATH BLOOD_TOOLCHAIN=0.0.22`.
  Do not rely on `BLOOD_TOOLCHAIN` alone inside a `blood run` program: its `blood`
  grandchildren ignore it (U8, `plans/upstream.md`). Once the pin is 0.0.23 the plain
  `PATH=$HOME/.blood/bin:$PATH` is right.
- Do not change the default toolchain or run `blood update`.
- After any run that starts `blood` in temporary folders under 0.0.23, list `~/.cache/blood/v1/ws/`.
  Entries whose `origin` file names a temporary path that no longer exists were left by that run.
  Remove only those (U11 makes the tools stop leaving them).

## Findings and decisions

`Break`, `Capability`, `Convention`: fix without asking. `FactFlipped`, `StandInOvertaken`: apply
the ruling exactly; if it cannot work, stop and report.

| # | Class | Subject | Before | After | Decision |
|---|---|---|---|---|---|
| 1 | Break | `http.SseHub` (vein.cable) | `claim_reactor(_reactor_id: u64) -> bool` | adds `fn is_active() -> bool`; `claim_reactor(_reactor_id: u64, move wake: OffloadWake) -> bool` | Vein implements no `SseHub` layer (the copy checks clean under 0.0.23). No code change. Confirm that `vein.cable`, `vein.web` (`pipeline/serve.blood`, `contract_tests.blood`) and the generated `Site.Root`/`Site.Tick` still check, and that contracts 26's `symbols()` row is unchanged until step 7 re-records it. |
| 2 | Break | `std.sys.Stdio` (vein.testing, veincli) | 8 operations | adds `write_out_no_sigpipe(bytes) fails { IoError }` | No Vein layer implements `Stdio` (checks clean). No code change. Re-record in step 7. |
| 3 | Break | `derive:http.Api` (vein.web, vein.cable, vein.storage, vein.mailbox) | items at `<Service>.X` | items at `<Service>.Http.X` | Ruling U4. Rename every use: `Site.App` → `Site.Http.App`, `X.Routes` → `X.Http.Routes`, `X.handle` → `X.Http.handle`, `X.contract()` → `X.Http.contract()`, `X.Url`/`X.Client`/`X.Route` → `X.Http.…`. Sites: `pkg/vein/gen/generators/app/site.blood` (lines 33, 45, 53, 92), `app/api.blood` (157, 172), `app/main_file.blood` (421, 423), `pkg/vein/gen/generators/controller.blood:63-64` (the mount edits write `${service}.Routes` and `${service}.handle`) and its tests (`controller_tests`, `scaffold_tests`, `conformance/app_files_tests`), `pkg/vein/testing/browser_tests.blood` (`Demo.App`), `pkg/vein/web/routes_tests.blood` (37 `RoutedSite`, 43 `RoutedNotes.Routes`, 59 `RoutedSite.contract()`), `pkg/vein/web/routes.blood` (doc comment), `tools/vein-inventory/inventory.blood:40` (`Samples.Routes`; 0.0.23 reports the refusal at the service, line 37). Finish with the grep rule under "Old derived paths". Re-probe `derived_operation_names()` (`pkg/vein/gen/generators/controller.blood:15`: `handle`, `contract`, `of`). Under 0.0.23, find which action names still clash with what the derive emits, and pin the answer with a test. |
| 4 | Break | `derive:std.Json` (vein.mail, vein.job, vein.web, vein.testing) | inline parser | calls `std.json_derive_*` | Internal to std. No code change (the copy's tests pass under 0.0.23). Re-record in step 7. |
| 5–7 | Break | `blog (blood check|lint|test)` | passed | `unknown layer blog.Site.App` | U4. Regenerate `examples/blog` with the new `vein` exactly as WP-2A-blog did (`vein new blog --vein-path <workspace> --force`, `vein generate scaffold Post title:str body:str`, `vein views build`). Keep `blog_extra_tests.blood`, its names moved. |
| 8 | FactFlipped (bf89816 only) | F5 `controller_state` (C2, vein.web) | Passes | Refused: unknown layer `Site.App` | U4: C2 stands. Probe, fact and design updated in Task 1. Nothing more. |
| 9 | FactFlipped (bf89816 only) | F11 `pre_routing` (Unrouted) | Passes | Refused: unknown layer `Site.App` | U4: as 8. |
| 10 | FactFlipped | F1 `stored_closure` (C13, vein.job) | Refused (second-class) | Refused (only `fn(T) -> R`, capture-free) | U5: C13 stands; no `vein.job` change. Probe, fact and design updated in Task 1. |
| 11 | StandInOvertaken | sessions and CSRF (vein.web) | | `tls.Session.peer_closed` | U6: false match; keep `vein.web`'s sessions and CSRF. |
| 11b | StandInOvertaken | HTML escaping (vein.html) | | `package html (entities and escaping)` | U6: keep `vein.html` under C3; no code change. Adopting upstream's `html` is an owner decision on the dependency list (STATE §6 item 9). The watch words matched only this package, not noisily. |
| 12–26 | Convention | guide topics overview, std, language, ownership, effects, bytes, packages, concurrency, testing, ui, perf, ffi, naming, traps; `help-all` | | | U7: the list under Conventions below. |
| U10a | Break (hidden by 5–7) | `pkg/vein/web/routes_tests.blood` (37, 43, 59), `tools/vein-inventory/inventory.blood:40` | checks | `unsupported construct: variant_type` | U4 names: `http.At<X.Http.Routes>`. |
| U10b | Break (hidden by 5–7) | `vein.record.preload` (`pkg/vein/record/associations.blood:44`) | checks | `view_escapes`: `kept`, `children`, `out` borrow local `at` | `sql.load_many_chunked_with_key` returns `from { key_of }`. The closure `\|k\| keyed_parent(k, at)` captures `at`, so the map borrows it. Fix inside `preload` without changing its signature (contracts 9); `kept.row.clone()` alone does not work (`C` has no `std.Clone` bound). If nothing works, stop and report: that is a seam question for the lead, and an upstream report candidate (a `u64` capture making a view). `associations_tests` must pass unchanged. |

Rules for the implementer: as `UPGRADE.md`. Anything that would change a D-numbered decision, the
approved dependency list, or a seam another package depends on: stop and report to the lead.

## Conventions (U7): what to change

1. `apps/vein/test_cmd.blood` `VALUE_FLAGS`: add `--trace` (0.0.23: `--trace TEST|TOKEN` takes a
   value) and `--slot` (new global flag, `--slot NAME`); add `--store-branch` (a global flag with a
   value that was missing). The array length changes; add one test per new flag.
2. Derived `Show` now writes `Status.Open`, not `Open` (`blood guide language`). The workspace's
   tests pass under 0.0.23 without change (2696 of 2699 on a copy, the 3 failures being the
   expected pin and baseline tests and the scratch `preload` stand-in). Still, search the
   generators for `"${...}"` of a derived-`Show` enum in text users or generated files see
   (messages, `vein about`, `vein routes`), and pin any you find with a test.
3. README install recipe: 0.0.23's `blood` asks before downloading a missing toolchain and fails
   without a terminal unless `BLOOD_TOOLCHAIN_AUTO=1`. Add one sentence for a v0.2.0 user who
   builds `vein` in a script or CI (U12: only if it helps a v0.2.0 user). The generated Dockerfile
   already runs `blood toolchain install __TOOLCHAIN__` and needs no change (the installer URL
   `.../v0.0.23/tools/install/install.sh` answers 200, checked).
4. Generated Dockerfile comment: from 0.0.23 a native build targets `x86-64-v3` (AVX2) on x86-64
   unless `BLOOD_CPU` is set (`blood guide perf`). Add a comment line naming `BLOOD_CPU=generic`
   for hosts without AVX2. Do not change the default.
5. No change, recorded: the `priv` visibility wording (COMMON.md's two `priv` rules stay true);
   labelled arguments filling one struct parameter; `?` on `Result` needing the same `E`; values
   freed after their last use (`TempDir` is linear); test attributes `@tag`, `@skip`,
   `@timeout`, `@target`; `verify.breaks(.., .{ .. })` (already the form used); the `caps`
   wording (every Vein package declares `caps`); the new `rewrite` verb; cancellation stopping
   socket waits (gate 8 covers serve shutdown); `push_byte` on `str` being ASCII-only (the same
   on 0.0.22, probed: a lead audit item, not part of this upgrade).
6. `vein check` parsing: `ok: 0 lint findings` and the `--> path:line:col` lines are unchanged
   under 0.0.23 when piped (probed). Re-check with a generated app (Review Focus 2).

## Release notes (v0.0.23 "Breaking changes"): what to change

| Item | Vein | Task 2 |
|---|---|---|
| Workspace cache moved to `<cache>/v1/ws/<key>/f36/`; `rm -rf .blood` and `git worktree remove` do not free it. | Every worktree and every temporary folder `blood` runs in leaves an entry. | U3: `tools/vein-accept` sets `BLOOD_DB=<temp>/store` in the environment of every child it starts (host `blood pkg lock`/`build`, and `vein`, whose own `blood` children inherit it; `vein` needs no change because its child runner passes the environment through). U11: the same for `tools/vein-upstream` (`run_probe`, `workspace_breaks`, `names_under`/`prepare`). Test that the environment carries the entry. After gate 8, `v1/ws/` has no new entry (Review Focus 3). `.gitignore`'s `.blood/` stays. |
| Minimum checkout pin is 0.0.23. | A fresh Blood refuses apps made by `vein` v0.1.0 (pinned 0.0.22) unless `BLOOD_TOOLCHAIN=0.0.22` is set. `vein`'s child runner passes `BLOOD_TOOLCHAIN` through unchanged (`apps/vein/blood_child.blood:129`, checked). The 0.0.22 rehearsal and spikes are left as they are (the tool sets `BLOOD_TOOLCHAIN` for its children). | Nothing beyond the pin move (below) and U1: the v0.2.0 README recipe pins 0.0.23. U12: the README says nothing about v0.1.0 apps (owner: v0.2.0 makes it unnecessary; recorded in STATE §6 item 9). |
| Git deps: receipt domains bumped, `replace` refs disabled; run `blood pkg fetch` once. | The Vein workspace has no `.Git` source. Generated apps outside it do, and lock fresh. | None. A new v0.2.0 app locks fresh, so no README line is needed (U12). |
| Uncaught `main` errors print only the type name. | Every Vein `main` returns `u8` and prints its own errors (`apps/vein`, `tools/*`, generated `main`, `examples/blog`). | None. |
| Linker `rpath`: relative rpaths refused. | No FFI. | None. |
| External namespaces: add `namespace <pkg>` where a file omits it. | Every `.blood` file has a `namespace` line (checked). | None. |
| Scoped dot-calls: list sibling packages in `deps` or `test_deps`. | The copy checks clean under 0.0.23. | None; contracts 1 unchanged. |
| Non-zero `SpanId`, `TraceId`, `SpanContext`. | Vein only passes `SpanContext` through test `Log` layers; nothing treats zero as "none". | None. |
| Cache vintage (`CACHE_FORMAT` 36 and so on). | | None. |
| A program `blood run` starts cannot switch toolchains (found here; U8). | Gate 8 under `blood run`. | None after the pin move; keep `plans/upstream.md`'s entry. |

## Pin texts to move together (procedure step 6)

- `workspace.blood`: `toolchain: "0.0.23"`, then `blood pkg update`.
- `pkg/vein/gen/new_app.blood`: `VEIN_TOOLCHAIN = "0.0.23"` (read by generated manifests, the
  Dockerfile installer tag, `vein about`); `VEIN_VERSION = "0.2.0"` (U1), so `Source.default()`
  pins `v0.2.0`. Update the tests that pin either value.
- The other U1 sites: `pkg/vein/gen/new_app.blood:45` (doc comment `v0.1.0`),
  `new_app_tests.blood:24, 32` (and the test name at 31), `generators/app_tests.blood:100, 170`
  (and the doc comment at 104 and the expected line at 181), `contract_tests.blood:23`. Leave
  `new_app_tests.blood:68` (`v0.1.0-rc_1` is a tag-syntax case, not the version).
- `tools/vein-check/graph_tests.blood` "the generator's toolchain is the workspace's pin": no
  edit; it must pass.
- `tools/vein-accept/steps.blood`: `HOST_TOOLCHAIN = "0.0.23"`, its comment ("on Blood 0.0.22") and
  `steps_tests.blood:234`. Re-probe the four grants `blood pkg add` prints under 0.0.23.
- `AGENTS.md` Invariants: "Toolchain pin is exactly `0.0.23`".
- `plans/wp/briefs/COMMON.md` lines 17, 19 and 55 (`0.0.22` → `0.0.23`).
- `docs/design/2026-12-24-vein-work-packages.md` line 30 and section 9's first line (269).
- Design: line 6 (Toolchain), 291 (layout: pin "0.0.23"), 1086 (9.16 recipe: `toolchain:
  "0.0.23"`, `tag: "v0.2.0"`), and D6's number ("The toolchain is Blood 0.0.23"; the rule
  itself is unchanged, as D6 prescribes). The historical lines (9, 83 to 86, F17, F18, 803,
  1279, 1308, 1422) stay as they are.
- `README.md` lines 12 and 34 and the recipe's `tag: "v0.1.0"` → `"v0.2.0"` (line 37); lines 67-68
  and 82 ("Until the tag `v0.1.0` is published …") → the `v0.2.0` wording.
- Present-tense 0.0.22 statements: recheck each under 0.0.23 and re-date it ("on 0.0.22 and
  0.0.23"), or correct it if 0.0.23 behaves otherwise. Do not replace them blindly.
  - Contracts ~105 (first-party manifests), ~197, ~541 (generic field attribute), ~1077 (W2-21,
    slice as shareable layer state), ~1425 (P87 grant wording).
  - `pkg/vein/gen/graph.blood:25, 109` and `pkg/vein/gen/graph_tests.blood:4`, with the test
    names at 83 and 87 ("http's/log's row is its 0.0.22 manifest"), after comparing the rows with
    `blood pkg info` under 0.0.23.
  - The "Callable only from this file on 0.0.22" comments in `pkg/vein/gen/names.blood:16` and
    `plan.blood:191, 197`; 0.0.23's `priv` rule says a `priv fn T.f` is still file-only.
  - Other "on 0.0.22" comments that a grep for `0\.0\.22` in `pkg`, `apps`, `tools` (outside
    `spikes/`, `rehearsal/`) turns up, such as `vein.crypto/ring.blood:27` and the
    `vein.record`/`vein.mail` notes.
- `docs/upgrading-blood.md` step 6: note done for 0.0.23 (the cache note stays).
- The website (`site/docs/installation`, `site/docs/status`: Blood 0.0.22; `site/index.html`
  (6 old-name hits, `Posts.Url.edit` at ~420-483), `site/docs/routing`, `pipeline`,
  `rails-to-vein`, `views`, `first-pulse` and `site/assets/js/demos.js`: `Site.App`,
  `Posts.Routes`, `Posts.Url`, `Posts.handle`, `Site.contract`) with the U4 names.
- `pkg/vein/gen/graph.blood` first-party rows: compare with what `blood pkg add <name>` prints
  under 0.0.23 (procedure "What the tool knows").
- Not moved: `tools/vein-upstream/spikes/*` and `rehearsal/*` (measured on their toolchains).

## Old derived paths (the last step before the gates)

The rule matches only the paths the derive emitted before 0.0.23: a capitalised service name, or
the generator's `${service}`, followed directly by `.Url`, `.Routes`, `.Route`, `.Client`, `.App`,
`.contract(` or `.handle(`. The names before the dot are never `Http`, `Web`, `Exchange`, `App`,
`Root` or `Tick`. So it does not match the new names (`Site.Http.App`, `Posts.Http.Routes`,
`Posts.Http.Url.edit`, `Site.Http.contract()`, `Posts.Http.handle(`) nor the names that stay
(`http.App`, `http.App.handle(`, `http.Exchange.handle(`, `Site.Web.handle(`). Checked with
`rg -P -c` on those nine strings: 0 hits.

```sh
rg -P -n -g '!tools/vein-upstream/spikes/**' \
  '(\b(?!(?:Http|Web|Exchange|App|Root|Tick)\b)[A-Z][A-Za-z0-9_]*|\$\{service\})\.(?:(?:Url|Routes|Route|Client|App)\b|(?:contract|handle)\()' \
  site pkg apps tools examples docs
```

Today (72d1528) this prints 73 lines (79 with the spikes). Two are allowed text describing
0.0.22 or v0.1.0: design F5's parenthesis (`docs/design/2026-12-24-vein-design.md:94`) and
contracts 12's "(`Site.contract()` before Blood 0.0.23, ruling U4)"
(`docs/design/2026-12-24-vein-contracts.md:913`). The other 71 move to `X.Http.…`. Re-run until
it prints exactly those two lines.

Allow-list: `http.App`, `http.App.handle`, `http.Exchange.handle`, `Site.Web.handle`, `Site.Root`
and `Site.Tick` (the rule does not match them), the two lines above, and, outside the searched
folders or excluded, `tools/vein-upstream/spikes/**` (pinned 0.0.22), the ledger, `plans/` and
`plans/upstream/`. List anything else you leave, and why, in the task note.

## Paths owned

The whole workspace for the port, except what Task 1 already updated (the tables, probes, design
facts and contracts text named above): ask the lead if one is still wrong. `plans/wp/ledger.md`,
`plans/STATUS.md` and `plans/wp/STATE.md` are the lead's; rulings go in the task note.

## Gates

From the worktree, pinned to `0.0.23` (plain `PATH=$HOME/.blood/bin:$PATH`, `--db` everywhere):

| # | Gate | Command |
|---|---|---|
| 1 | Tests | `blood test` |
| 2 | Types, ownership, lints | `blood check` and `blood lint pkg apps tools examples` (0 findings) |
| 3 | Graph and capabilities | `blood run vein_check.main` (exit 0, pending 35) |
| 6 | Example app | `blood test examples/blog/` |
| 8 | Acceptance | `blood run vein_accept.main` (both apps; no new `v1/ws/` entry afterwards) |
| P | Probes | `blood run vein_upstream.main -- probes` exits 0 under the new pin |
| U | The survey's failures are gone | `blood check`, `blood lint pkg apps tools examples`, `blood test` show none of the `blog` lines nor U10a/U10b |
| R | Step 7 | `blood run vein_upstream.main -- baseline` writes `plans/upstream/baseline-0.0.23.json`; `baseline_tests` "the pinned toolchain's baseline records every tracked symbol and every fact" passes |

A gate that cannot run is reported blocked with the reason, never skipped.

## Report shape

`status, head commit, gate results (1, 2, 3, 6, 8, P, U, R), findings fixed (n/m) with one line
each, stand-ins deleted (none expected), rulings applied (U1, U3, U4, U5, U7, U10, U11, U12), anything
stopped on and why, open concerns`. Rulings of the task go in its note as `Ruling: what — why —
cost if wrong`.

## Lead's checklist

- [x] Every finding on each `impact` line is in the table above with a decision.
- [x] Every finding on the `Unrouted` line (14 guide topics, `help-all`; F11 at bf89816) is assigned above.
- [x] Every C-numbered ruling is in the ledger before the brief goes out (U4 C2, U5 C13).
- [x] No D-numbered or dependency-list question is open (U6 notes upstream `html` for the owner if it is ever wanted).
- [ ] Step 4 is merged (Task 1), so the implementer reads the updated design and tables.
- [ ] Review: the reviewer gets this brief, the survey lines, and the diff.
- [ ] After merge, gate U holds on the trunk, and the baseline is re-recorded under 0.0.23 (step 7).
