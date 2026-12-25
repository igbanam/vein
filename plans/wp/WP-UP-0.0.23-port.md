# WP-UP-0.0.23-port (wave 2c Task 2: port Vein to Blood 0.0.23)

Brief: `plans/wp/briefs/UPGRADE-0.0.23-port.md` (rulings U1 to U12 in the ledger). Branch
`w2c/up-port` from `wave-2c` (49ca3dc). Every `blood` run used `--db <worktree>/.blood/store` (or a
store inside a temporary folder); `ls ~/.cache/blood/v1/ws | wc -l` stayed at 29 for the whole task.

## Findings and what was done

| # | Finding | Done |
|---|---|---|
| 1 | `http.SseHub` gains `is_active`, `claim_reactor(id, move wake)` | No Vein layer; workspace checks clean. No change. |
| 2 | `std.sys.Stdio` gains `write_out_no_sigpipe` | No Vein layer implements it; checks clean. No change. |
| 3 | `derive:http.Api` emits under `<Service>.Http` (U4) | Generators (`site.blood`, `api.blood`, `main_file.blood`, `controller.blood`), their tests and goldens, `vein.web` routes tests and doc, `tools/vein-inventory`, `examples/blog`, the site. `derived_operation_names()` re-probed (below). |
| 4 | `derive:std.Json` calls `std.json_derive_*` | Internal to std. No change. |
| 5-7 | `blog` check, lint, test | `examples/blog` regenerated with the new tool; passes 20/20. |
| 8, 9 | F5, F11 flipped at bf89816 | Probes already use the 0.0.23 names; `-- probes` exits 0. |
| 10 | F1 relaxed (U5) | No `vein.job` change. |
| 11, 11b | Stand-ins sessions/CSRF, HTML escaping (U6) | Kept. |
| 12-26 | Conventions (U7) | `VALUE_FLAGS`, README `BLOOD_TOOLCHAIN_AUTO`, Dockerfile `BLOOD_CPU`; derived `Show` searched (no user-visible text); `vein check` parsing re-checked. |
| U10a | `http.At<X.Routes>` refused | `X.Http.Routes`. |
| U10b | `vein.record.preload` `view_escapes` | Fixed inside `preload`, signature unchanged (below). |
| Release notes | Cache under `v1/ws` | U3 (`tools/vein-accept`), U11 (`tools/vein-upstream`). |

## Rulings

Ruling: `preload` asks the loader for one group under a capture-free key (`one_group`) and files each row under its parent itself, with a `SecureMap<i64, u64>` of entry indexes and `SecureMap.put`/`push_at` — 0.0.23 makes the loader's result borrow whatever `key_of` captures, so the old closure `|k| keyed_parent(k, at)` tied every child row to the local `at`; `move at` is refused (`convention_mismatch`) and `C` has no `Clone` bound. Behaviour is the same (DB order per parent, `i64.MIN` dropped unless asked, one statement per 1,000 ids, keyed map) and `associations_tests` pass unchanged — cost if wrong: one extra small keyed map per `preload`.

Ruling: an action may be named `handle` or `contract`; only `of` is refused — probed on 0.0.23: a service whose operation is `of` is refused (`duplicate output fn X.Http.Url.of`), while `handle`, `contract`, `http`, `routes`, `url`, `client`, `app` and `route` all load (the derive keeps `handle` and `contract` under `X.Http`). A compile proof (`vein generate controller Pages handle contract` in a scratch app) checks, lints 0 and passes its tests. Pinned by tests in `controller_tests.blood` — cost if wrong: a name refused again later.

Ruling: `pkg/vein/testing/browser_tests.blood`'s hand-written `priv layer Demo.App: http.App` is renamed `Demo.Web` — it is no derive output, but its name matched the old-path rule; `Demo.Web` reads like a generated app's `Site.Web`, the other hand-written `http.App` layer — cost if wrong: a test-only name.

Ruling: `VALUE_FLAGS` also gains `--self-profile-trace` — 0.0.23's `--help-all` lists it among the global flags with a value (`--self-profile-trace FILE`); one test per new flag (four) — cost if wrong: none.

Ruling: `tools/vein-accept` gives the host and each app their own store, `<tmp>/stores/<host|blog|blogapi>`, through `BLOOD_DB` in the child's environment (any inherited `BLOOD_DB` dropped; the server child gets none) — a store records the workspace it built (the FX-B `db_note`), and 0.0.23 refuses a `BLOOD_DB` inside the workspace it builds; the stores sit beside `host/` and `apps/`, so removing the temporary folder frees them. Gate 8 left no `v1/ws` entry — cost if wrong: three stores per run instead of one.

Ruling: `tools/vein-upstream`'s baseline workspace moves to `<temp>/ws`, beside the store `<temp>/store` (`baseline_root`, `temp_store`) — found while proving U3: 0.0.23 refuses `BLOOD_DB` inside the checkout (the workspace root, git or not: "cache directory … is inside checkout …; choose a directory outside the checkout"), though `--db` on the same path is accepted. Probes (`<temp>/<probe>`) and the survey copy (`<temp>/workspace`) already had the store outside their roots. Upstream report candidate (the flag and the variable disagree) — cost if wrong: one folder level.

Ruling: `vein.gen.package_graph()`'s first-party rows are the 0.0.23 manifests: `http` and `md` depend on the new `html` package, which gets its own row with no capabilities — compared with `blood pkg info` for every row (`ratelimit` through a scratch `blood pkg add`); `html` asks for nothing, so no grant changes. This records upstream's manifests; it adds no Vein dependency and does not touch contracts 1 or the approved list (U6 keeps adopting `html` an owner question) — cost if wrong: a grant computed wrong for an app reaching `html`, which needs none.

Ruling: the reserved-word lists stay as they are — re-run on 0.0.23 with a scratch Blood tool over 141 words in five positions (parameter, `let`, function name, namespace segment, call through a segment): the refused sets equal 0.0.22's, except that `is`, `provide` and `try` now bind as `let` names. They stay reserved, because reading such a name is still refused (`provide` opens a block; `is` is read as a pattern test). Comments in `reserved.blood` and `template/source.blood` re-dated — cost if wrong: three field names refused that could work in some positions.

Ruling: the generated patch comment no longer names a Blood version ("`vein.model.Validate` does not check a `std.FieldPatch` field") — on 0.0.23 the refusal comes from Vein's own deriver ("cannot check this field's type"), not from Blood; golden, generator and `examples/blog` changed together — cost if wrong: one comment line in generated apps.

Ruling: the 0.0.22 statements were re-checked on 0.0.23 and re-dated, except where 0.0.23 behaves otherwise: `Message.encode` now runs under the tape engine (a tape fuzz test calling it passed 7,022 cases), so `smtp/session.blood`, `smtp/fuzz_tests.blood` and `mail/fuzz_tests.blood` say so (the conversation fuzz stays native; the stateful-layer half was not re-probed); `crypto/ring.blood`'s "a layer body does not resolve a method defined in another file" did not reproduce on either release with a `pub` method (a layer `let` step and op both work), so the comment now says that. Confirmed on 0.0.23: `priv` companions file-only, private layers file-only, no `std.Json` for tuples, a generic function cannot catch its callback's `fails E`, no `sql` conversion of decimal or date, the function attribute on a generic field refused, derivers see only their own field attributes, a slice cannot be a `shareable` layer's state, the keyed `std.hash` list, the `blood show --sig` "not found" text, the host package's four grants — cost if wrong: a stale comment.

Ruling: `pkg/vein/dom/tree_tests.blood`'s colliding names are marked "not re-checked on 0.0.23" — whether they still collide under 0.0.23's `std.Map` hash was not measured; the test passes but may no longer be adversarial — cost if wrong: a weaker DoS test (follow-up for the `vein.dom` owner).

Fix round 1 (review): the colliding names were checked by the reviewer and still share one `std.Hash.hash` value on 0.0.23; the comment says so, and a new test asserts one distinct value over all 4,000 names (mutation: one changed byte fails it; restored), so the flooding test cannot go vacuous silently. This supersedes the "not re-checked" ruling above.

Lead ruling U13 (fix round 1): `COMMON.md`'s layer-and-other-file rule stays, marked "(0.0.22; not reproduced on 0.0.23 — keep following it until a probe pins the new behaviour)" — no kept probe pins the 0.0.23 behaviour — cost if wrong: free functions where a method would do. Also recorded in the ledger's Wave 2c section.

Ruling: the README gains one sentence on `BLOOD_TOOLCHAIN_AUTO=1` for scripts and CI (U12: it helps a v0.2.0 user, since 0.0.23's `blood` asks before downloading a toolchain and fails without a terminal); nothing about v0.1.0 apps — cost if wrong: one sentence.

Ruling: the 0.0.23 baseline is recorded in this task (gate R of the port brief) — the pinned toolchain's baseline test fails until it exists; `baseline 0.0.23: 508 symbols asked, 0 missing, 0 blocked, 26 probes, 16 guides` — cost if wrong: the lead re-records at merge.

## Left as they are

- The old-path rule prints exactly the two allowed lines (design F5's parenthesis, contracts 12's note).
- `tools/vein-upstream/spikes/**`, `rehearsal/**`, the historical design lines, the ledger and `plans/`.
- `COMMON.md` line 46: marked per U13 (fix round 1), not deleted.
- The `toolchain: "0.0.22"` parse fixtures in `apps/vein/manifest_tests.blood` and `source_tests.blood` (they test parsing).
- `apps/vein` needs no store handling: its child runner passes `BLOOD_DB` through.
