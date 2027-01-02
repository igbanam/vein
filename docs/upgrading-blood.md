# Upgrading Blood

Blood keeps no backward compatibility, so Vein carries a tool whose only job is to follow it
(design 10.8, decision D7). This is the procedure the lead runs, the exact commands, the rule for
who decides what, and how to read the tool's report. Work-packages section 9 says who does each
step.

## When

At the end of a wave (decision D6), or when the owner asks. Never during a wave.

## What the tool knows

`tools/vein-upstream` reads four tables kept beside it, changed in the same commit as the design
text they mirror:

| Table | File | Each row says |
|---|---|---|
| Facts | `facts.blood` | A fact (F1 to F19, S5 to S11), its kept probe under `probes/<name>/`, and the outcome expected today. |
| Calls | `calls.blood` | A design call (C1 to C23), the facts it rests on, and the Vein packages it shapes. |
| Stand-ins | `stand_ins.blood` | Something Vein wrote only because Blood lacked it, and the words that would reveal an upstream equivalent. |
| Symbols | `symbols.blood` | An upstream symbol Vein relies on (contracts 25) and the Vein packages that use it. `tools/vein-inventory` names every one in compiling Blood. |

Outside `tools/vein-upstream`, `pkg/vein/gen/graph.blood` copies each first-party package's
capabilities and dependencies (generated apps' grants, ruling P87). `tools/vein-check` checks
its Vein rows against `table.blood`, but nothing checks its first-party rows: at every upgrade,
compare them with what `blood pkg add <name>` prints on the new toolchain.

A **baseline** (`plans/upstream/baseline-<version>.json`) records, for one toolchain: the
signature of every symbol, what each upstream derive emits for a sample type
(`derive:<trait>`), the capabilities each first-party package the inventory depends on asks for,
every probe's verdict, a SHA-256 of each `blood guide` topic and of `blood --help-all`, and the
list of Blood's own packages with their descriptions (the list `blood guide packages` ends
with). A value that could not be captured because the tool run failed starts with `blocked:`; it
is never compared.

**Keep the pinned baseline current.** `survey` can only compare what the older baseline
recorded: a tracked symbol or fact it lacks is listed as Blocked ("not in the <v> baseline ...
re-record"). So whenever `symbols()`, the facts or `tools/vein-inventory` change, re-record the
pinned toolchain's baseline in the same merge (`blood run vein_upstream.main -- baseline`, then
commit `plans/upstream/baseline-<pin>.json`). The lead does this at merge (ruling P48): an
implementer who needs a new upstream symbol names it in the report, and the lead adds it to
contracts 25, `symbols()` and the inventory and re-records. The test "the pinned toolchain's
baseline records every tracked symbol and every fact" (`baseline_tests.blood`) fails until it is
done. Capture is deterministic: two runs under the same toolchain write identical files.

### Names `vein check` scans for that the pinned Blood lacks

The code rules (`apps/vein/code_scan.blood`) and `vein_check`'s SqlRaw match these names as text;
every one that exists is tracked in `symbols()` (ruling L-scan-names). These do not exist on 0.0.25
or on 0.0.30:

- `sql.Db.exec` (`statement_sinks`; `blood show sql.Db.exec`: not found on both).

## The procedure

Run every command from the repository root (or any folder under it), with
`$HOME/.blood/bin` on `PATH`.

1. **Is there a new release?** `blood update`. If the version did not change, write "no new
   Blood release" in the checkpoint report and stop.
2. **Survey, on a branch.**

   ```sh
   blood run vein_upstream.main -- survey --to <new>
   blood run vein_upstream.main -- impact
   ```

   `survey` loads the baseline of the pinned toolchain (`--from FILE` names another), captures a
   new one under `<new>`, lists the public names of `std` and of each first-party package the
   inventory depends on under both toolchains, compares (including Blood's package list, so a
   new first-party package is matched against the stand-ins too), and then runs `blood check`,
   `blood lint pkg apps tools examples` and `blood test` on a temporary copy of the workspace
   pinned to `<new>`. If `blood pkg update` on that copy is refused because the new release
   needs a new or wider grant, each grant asked for is a `Capability` finding, the grant is
   added to the copy, and the survey goes on. It writes
   `plans/upstream/<old>-<new>/survey.json` and `survey.md`. It takes several minutes and needs
   the network for `blood pkg update`. Exit status: 0 no findings, 1 findings, 3 nothing found
   but something blocked, 2 usage or I/O error.

   `impact` reads the latest survey (the one reaching the highest version; `--survey <old>-<new>`
   names another) and prints one upgrade work item per Vein package: the package, its folder,
   the work package that owns the folder in `plans/wp_map.yml` (the entry listing the longest
   path above it), then the subjects of the findings that touch it. It always ends with an
   `Unrouted` line: findings that reach no package (a flipped fact no call or reach row routes,
   a Convention finding, a workspace-wide break). Unrouted findings are the lead's (`LEAD` in
   `plans/wp_map.yml`) to classify and assign by hand.

   Then read upstream's release notes for every version in between, quoting each "Breaking
   changes" entry; the tool cannot read prose. Read also what the new toolchain ships for
   people who upgrade (each of these is there on 0.0.25 and on 0.0.30):
   `~/.blood/toolchains/v<new>/share/migrations/` holds `UPGRADE.md` (the release's notes),
   `api-diff.txt` (the public API against the release before it) and the rewrite rules, one
   `to-<version>.blood` file per release that has any (0.0.25 ships `to-0.0.24.blood` and none
   of its own; 0.0.30 ships `to-0.0.24.blood` and `to-0.0.26.blood` to `to-0.0.30.blood`, whose
   header comments are each release's notes); and `blood guide upgrading` gives upstream's order: compiler, notes, lockfile,
   rewrites, checks.

   Check also the names `vein check` scans for that the pinned Blood lacks (the list under "Names
   `vein check` scans for that the pinned Blood lacks", above): if a later toolchain adds one,
   track it (ruling L-scan-names).
3. **Classify and decide**, finding by finding, by this rule:

   | Finding | Who decides |
   |---|---|
   | `Break`, `Capability`, `Convention` | Fixed without asking. |
   | `FactFlipped` that overturns a C-numbered call | The lead rules, writes the ruling in `plans/wp/ledger.md`, and reports it at the checkpoint. |
   | `StandInOvertaken` | The lead rules whether the stand-in goes (step 5) and records it. |
   | Anything touching a D-numbered decision (D1 to D12) or the approved dependency list (design 5) | The owner, before anything changes. |

   A capability finding that can only be met by changing the approved dependency list, or a
   stand-in that could only be replaced by adding a dependency, is an owner question.

   Before classifying, run upstream's rewrite rules as a dry run, on a scratch copy of the
   workspace outside the repository (for example from `git archive`), with its own `BLOOD_DB`
   and after `blood pkg update` under the new toolchain:

   ```sh
   blood rewrite --to <new> --from <old>
   ```

   Its default is a preview (it prints the diffs and writes nothing); `--apply` writes. When
   the new release ships no rules of its own, `--to` names the last release that does (wave 3b
   ran `--to 0.0.24 --from 0.0.23` for the move to 0.0.25). Read what it prints; do not obey
   it. What wave 3b learned (ledger, rulings B2, B9 and B11):

   - "the tool changes nothing in Vein but the pin line, and no rule applies to Vein's code":
     it printed "1 file would change, 114 notes. Nothing written", and no `.Rename` old name
     occurs in Vein.
   - Its notes go by method name and are guesses: "All 114 notes are guesses by method name
     ("receiver dot call `.close(...)` may target `http.Pool.close`")", and "None is real".
     A note is a place to read, not a change to make.
   - When a version is skipped, the tool's own pin edit is not used: "it would write 0.0.24,
     and the port sets 0.0.25 by hand". The pin moves by hand, in the first commit of the
     port's branch (step 6).
   - A rename the tool misses costs little: "`blood check` on 0.0.25 finds a rename the tool
     did not".

   For 0.0.30 (`--to 0.0.30 --from 0.0.25`, on a `git archive` copy after granting what
   `blood pkg update` asked for): 3 files would change, the pin and two renames (`yaml.parse` →
   `yaml.Doc.parse`, `round_dp_with` → `round_dp`), and it missed the second rename at
   `pkg/vein/view/numbers.blood:45`, which `blood check` found; its 3,687 notes were 52 subjects,
   and none of the other 306 rename rules names anything Vein uses (the plan's compatibility
   check, `plans/upgrade-0.0.30.md`). Run before the grants name their source, the command stops
   at the manifest (`Grant needs a field 'source'`); run without `--from` after the pin moved,
   it finds nothing to do.
4. **Documents lead code.** Update the design (facts, calls), the contracts, the four tables and
   the probes first, so that `blood run vein_upstream.main -- probes --toolchain <new>` exits 0
   against the new facts.
5. **One upgrade work package per affected package** (brief: `plans/wp/briefs/UPGRADE.md`), with
   the normal gates. Implementers branch from the lead's upgrade branch, which already pins
   `<new>`; the trunk moves only in step 6. When upstream now ships something Vein wrote, Vein's version is deleted in
   the same work package; if Vein's differs in a way the design needs, the lead records why it
   stays.
6. **Move the pin.** Set `toolchain:` in `workspace.blood`, run `blood pkg update`, merge the
   upgrade work packages, and run the trunk gates and (from the end of wave 2) the acceptance
   tool. The pin is also the constant `vein.gen.VEIN_TOOLCHAIN` (generated manifests, Dockerfiles
   and `vein about` read it; a test checks it against `workspace.blood`), and is written out, as
   text, in `AGENTS.md` (Invariants),
   `plans/wp/briefs/COMMON.md:17` (and its line 19) and work-packages section 9 (its first
   line, and line 30 of that document); change them in the same commit. The tool's tests read
   the pin from `workspace.blood`. The pin is `0.0.30` since the port for Vein 0.8.0 (wave 5b,
   2027-01-01; it was `0.0.25` from wave 3b, 2026-12-27). A `blood` refuses a checkout pinned
   below its oldest allowed pin (0.0.24 for 0.0.25; 0.0.30 for 0.0.30 itself), so the pin moves in
   the first commit of the port's branch, before `blood pkg update`, and the commands before and
   after it run from the old and the new toolchain's own folder (`~/.blood/toolchains/v<version>`
   first on `PATH`). From 0.0.27 every `Grant` names its `source`: `.Blood` when `via` ends at a
   first-party package, `.Git { url, path }` (Vein's URL and the package's folder, no revision)
   when it ends at a Vein package; and a grant to a package that is also a direct dependency is
   refused. That reaches `workspace.blood`, the probes' manifests, the survey's workspace copy,
   the install recipe (README, the installation page, `tools/vein-release`'s `host_manifest`,
   `tools/vein-accept`), the acceptance adapters app and every generated manifest
   (`vein.gen`'s `grant_line`).
   The acceptance tool's host and adapters packages pin it too (`HOST_TOOLCHAIN` in
   `tools/vein-accept/steps.blood`), as do the generated and the example's `Dockerfile`. The
   generated `Dockerfile` also runs Blood's installer only when its SHA-256 is
   `vein.gen.BLOOD_INSTALLER_SHA256` (`pkg/vein/gen/new_app.blood`, beside `VEIN_TOOLCHAIN`): read
   `tools/install/install.sh` at the new tag, record its `sha256sum` there, and re-record the
   golden texts that quote it (`pkg/vein/gen/generators/deploy/files_tests.blood`). The
   spikes under `tools/vein-upstream/spikes/` pin the
   toolchain they were measured on and are left as they are.

   Re-check, at every upgrade, three things no table covers: `vein check`'s `ok: 0 lint findings`
   line and the diagnostic format it parses from `blood check`/`blood lint`; `VALUE_FLAGS` in
   `apps/vein/test_cmd.blood` (the `blood test` flags that take a value); and the reserved
   words, the words Blood refuses with `syntax_error` as a parameter name or a `let` name
   (`reserved_words` in `pkg/vein/gen/reserved.blood`) and as a function name, a namespace
   segment or a call (`is_keyword` in `pkg/vein/template/source.blood`). The comment above
   each list says how its check is run: a scratch package outside the repository with one file
   per word and position, checked under the old and the new toolchain; compare the refused
   sets with each other and with the two lists, and re-date the comments. For 0.0.23: the
   workspace cache moves to `<cache>/v1/ws/`, and `git worktree remove` does not free it, so
   delete the old worktrees' entries by hand when disk is short. Done for 0.0.23 (wave 2c,
   2026-12-25): the pin moved, the output `vein check` parses is unchanged, and `VALUE_FLAGS`
   gained `--trace`, `--slot`, `--store-branch` and `--self-profile-trace`. Done for 0.0.25 (wave
   3b, 2026-12-27; 0.0.24 was skipped): the pin moved; the `ok: 0 lint findings` line is
   unchanged, but a lint finding now starts with its place (`path:line:col:`) where 0.0.23 wrote
   the symbol (ruling B12). `vein check` needed no change for it: `lint_clean`
   (`apps/vein/diagnostics.blood`, called from `check_cmd.blood`) matches only the
   `ok: 0 lint findings` line, and `rewrite_line` (the same file) already took a
   `gen/views/<unit>.blood:<line>[:<column>]` place wherever it stands in a line; that file is
   byte for byte `v0.4.0`'s. Tests that pin the new form were added
   (`apps/vein/check_cmd_tests.blood`, commit f333f08). `VALUE_FLAGS` is unchanged (the
   one new flag, `--read-only-store`, takes no value). The reserved words (152 candidates, run
   under 0.0.23 and 0.0.25 on 2026-12-27): the refused sets are the same under both in every
   position the lists are built from (parameter name, `let` name, function name, namespace
   segment, call). The function-name set is `is_keyword`'s 26 words; `reserved_words` is the
   parameter-name set (26 words) and `Self`, `is`, `provide` and `try`, as it was on 0.0.23.
   One thing differs beside them: 0.0.25 accepts reading a variable named `provide` or `try`,
   which 0.0.23 refused, and that refusal was the reason given for keeping those two words.
   Neither list was changed: the two words stay refused in 0.5.0, which changes nothing a
   generator accepts (ruling fr-reserved), and whether to drop them is WP-43's. Done for 0.0.30
   (the port for Vein 0.8.0, 2027-01-01; 0.0.26 to 0.0.29 were skipped): the pin moved; the
   `ok: 0 lint findings` line, the `blood check` rejection lines and the lint finding's
   `path:line:col:` form are byte for byte 0.0.25's (scratch packages under both toolchains), so
   `vein check` needed no change. `VALUE_FLAGS` is unchanged: the one new `blood test` flag,
   `--offline`, takes no value (a test pins it). The reserved words: 152 candidates
   (`plans/upstream/reserved-word-candidates.txt`, rebuilt for this run from the sources WP-1A and
   WP-1B name, since the 0.0.25 run's list was not kept, plus twelve words of the releases since),
   eight positions, the refused sets identical under 0.0.25 and 0.0.30; both lists unchanged and
   their comments re-dated. 0.0.30's lint has new and wider rules (`enum_none_variant`,
   `bool_param_flag` on `priv` functions, `trivial_alias`, `forwarding_twin`, `too_many_params`,
   `result_str_return`, `banned_knob_name`): the findings in Vein were fixed, but for
   `trivial_alias` and `forwarding_twin`, which `blood-lint.json` allows workspace-wide because
   `vein.record.belongs_to` and `vein.web.params` are contract API and the file cannot allow one
   symbol (ledger).

   Since wave 2d (Blood's `html` behind the `vein.html` gate), also re-check, at every upgrade:

   - **Who mints `html` types.** For `html` itself and for each approved first-party package
     that depends on `html` (at 0.0.25 and 0.0.30: `md`, `http`), run, in a project pinned to the
     old and then the new toolchain, `blood map '<pkg>.*' --sig`, strip the package qualifier
     from each item (0.0.30 prints every item qualified, `pub fn html.parse(…)`, where 0.0.25
     printed `pub fn parse(…)` inside its package, so a plain `grep 'html\.'` now matches every
     line of `html`), compare the two lists item by item, and review every line that carries an
     `html.` type, not only return types (`-> html.` misses a sealed value reached through a
     parameter, a field or a trait). A new
     item that mints or carries markup is a new row of the minting table in contracts 5
     (flagged, unless `vein.view` gives it a sanitising helper; ruling H18), and a package that
     newly depends on `html` joins this list.
   - **The scan's list.** The flagged texts in `apps/vein/audit.blood` (`markup_scan`) against
     that table: a new flagged item needs its text added, with a row in `audit_tests.blood`.
   - **The marker rule.** `// vein:trusted <reason>` (H20) is read by two copies of one rule,
     `trusted_marker_at` in `pkg/vein/template/scan.blood` and in `apps/vein/audit.blood`; if the
     new release changes Blood's comment or string syntax (a new string form, a new comment
     form), both copies, the agreement tests and design 10.1 move together.
   - **The gate's record of bare upstream.** `pkg/vein/html/upstream_tests.blood` records what a
     bare `html"..."` writes for the cases the gate refuses (H16); a failure there means upstream
     changed, which is recorded in the ledger. Relaxing the gate is never automatic (H4).

   Benchmarks (design 10.7, ruling W4-39): before the pin moves, run the compare of
   `plans/bench/README.md` under the old toolchain (it must exit 0); after it moves, run it under
   the new one and record the four rows' instructions, heap bytes and medians beside the old in
   the ledger (a new compiler changes instruction counts, so a change here is the toolchain's,
   not Vein's), then re-record `plans/bench/blog.jsonl` with that README's recording command on
   an idle machine. Also re-read what the new `blood bench` calls a regression (`blood guide
   perf`, and a throwaway benchmark slowed on purpose) and correct that README if it moved.

   Stores (rulings U3, U11; durable): a tool or test that starts `blood` in a temporary folder
   passes `BLOOD_DB` pointing to a folder beside that workspace, inside the temporary folder
   (for example `<tmp>/stores/<name>` beside `<tmp>/apps/<name>`), so removing the temporary
   folder frees it. Never a folder inside the checkout or inside the workspace it builds (0.0.23,
   0.0.25 and 0.0.30 refuse `BLOOD_DB` there, though `--db` is accepted), never a store another
   workspace used (from 0.0.26 an explicit `BLOOD_DB` or `--db` bound to another workspace exits
   2: "BLOOD_DB '…' belongs to workspace '…' (running in '…'); use a fresh --db or run `blood
   load .` … to rebind it", measured on 0.0.30; 0.0.25 warned and used the other workspace's
   root), and never the default store:
   default stores under `<cache>/v1/ws/` are never freed (measured on 0.0.23). Check `ls ~/.cache/blood/v1/ws | wc -l`
   before and after a gate run; it must not grow.
7. **Record.** `blood run vein_upstream.main -- baseline` writes the new
   `plans/upstream/baseline-<new>.json` (the command runs under the workspace pin unless
   `--toolchain` names another, and prints the toolchain it used). Add a dated HANDOVER entry, and put "what changed in
   Blood, what Vein changed in response, what was ruled" in the checkpoint report.

If upstream removes something Vein relies on with no replacement, stop and bring the owner the
options.

## Reading the report

`survey.md` starts with the two versions and the number of findings, then one section per class
that has any, in this order, each opening with what to do:

| Class | Means | `before` / `after` | `touches` |
|---|---|---|---|
| `Break` | A symbol removed or re-signed, a derive that emits something else, or a package that no longer checks, lints or tests clean under the new toolchain. Signatures are compared with the declared name cut to its last segment, the layout of a broken parameter list (`( a, b, )`) and an `= @intrinsic(..)` body ignored: 0.0.30's `blood show --sig` prints `pub fn http.Response.text(` where 0.0.25 printed `pub fn Response.text(`. A derive the newer toolchain could not capture is Blocked, never a Break. | The old signature; the new one, or `(absent)`. For a workspace run: "passed", then the first line naming the package. | The Vein packages that use the symbol, or the failing package. |
| `Capability` | A first-party package asks for other capabilities, or the workspace copy needs a grant it lacks (`workspace grant via [..]`). A grant that asks for `allow_ffi` or `allow_callbacks` has a subject starting `OWNER QUESTION`: it goes to the owner before anything changes (design 5). | The two `caps:` lists; for a grant, the workspace's grant on the same path (empty when none) and the grant asked for. | The Vein packages using any of its symbols. A grant touches none: it is the lead's (`workspace.blood`). Check the ceilings of contracts 1. |
| `FactFlipped` | A kept probe changed outcome, or is still refused but no longer with the fact's diagnostic (or newly with it). | Outcome and diagnostic, before and after. | The C-numbered calls resting on the fact, the packages those calls shape, and the packages `fact_reach()` (in `calls.blood`) names for the fact; `all Vein packages` reaches every package under `pkg/vein`. |
| `StandInOvertaken` | A public name new in the target, or a first-party package new in the target (by name or description), matches a stand-in's watch word. | The matching names; a package shows as `package <name> (<description>)`. | The package holding the stand-in. A match is a lead to read, not proof. |
| `Convention` | A guide topic or `blood --help-all` text changed, or a topic was added or removed. | The two SHA-256 digests; `(absent)` on the side that lacks the topic. | Nothing; read the topic with `blood guide <topic>`. |

A final **Blocked** section lists what could not be compared: a probe that could not run, a
signature, capability or guide whose tool run failed, a toolchain whose public names could not
be listed, a tracked symbol, fact or package list the older baseline never recorded (re-record
it), a workspace copy whose packages could not be fetched even with the grants asked for, and a
`check`, `lint` or `test` run on the copy that timed out or never started. A blocked line is
never a change. Fix the cause (install the toolchain, restore the network) and run the survey again; if
it cannot be fixed, record the survey as blocked in the ledger. Never fake a result.

`survey.json` holds the same findings and blocked lines for tools.

## Other commands

| Command | Does |
|---|---|
| `blood run vein_upstream.main -- probes [--toolchain V]` | Runs every kept probe and compares it with its fact. 0 all match, 1 a difference, 3 a probe blocked, 2 usage or I/O error. |
| `blood run vein_upstream.main -- baseline [--toolchain V] [--out FILE] [--symbols FILE]` | Captures and writes a baseline (pretty-printed JSON, so diffs are readable). 0 written; 1 no symbol found, nothing written; 3 `blood pkg update` failed so every signature is blocked, nothing written; 2 usage or I/O error. |

`probes` and `baseline` run under the workspace pin unless `--toolchain` names another version,
and print `toolchain: <version>` first. An I/O error names the path and why.

`--symbols FILE` (for `baseline` and `survey`) and `--stand-ins FILE` (for `survey`) replace the
built-in tables with JSON arrays of the same shape:
`[{ "path": "sql.sqlite.Memory", "used_by": ["vein.testing"] }]` and
`[{ "name": "static files", "package": "vein.web", "watch": ["serve_file"] }]`.

## The rehearsal

The tool's own acceptance test replays the move from 0.0.19 to 0.0.22 with tables standing for
what Vein relied on at 0.0.19 (`tools/vein-upstream/rehearsal/`). Both toolchains must be
installed (`ls ~/.blood/toolchains`).

```sh
blood run vein_upstream.main -- baseline --toolchain 0.0.19 \
    --symbols tools/vein-upstream/rehearsal/symbols.json \
    --out tools/vein-upstream/rehearsal/baseline-0.0.19.json
blood run vein_upstream.main -- survey --from tools/vein-upstream/rehearsal/baseline-0.0.19.json --to 0.0.22 \
    --symbols tools/vein-upstream/rehearsal/symbols.json --stand-ins tools/vein-upstream/rehearsal/stand_ins.json
blood run vein_upstream.main -- survey --to 0.0.22
```

The baseline takes the same `--symbols` table as the survey: a symbol is a break only when the
older baseline recorded it.

Expected from the second command (`plans/upstream/0.0.19-0.0.22/survey.md`):

- `Break` `std.sync.Mutex.with_try`: removed.
- `Break` `sql.sqlite.Memory`: now `needs { std.sys.Clock }`.
- `FactFlipped` F18 `sealed_field_read`: reading another package's `priv` field passed at 0.0.19
  and is refused at 0.0.22.
- `FactFlipped` F17 `static_file`: refused at 0.0.19 (`http.Precondition` and `http.serve_file`
  did not exist) and passes at 0.0.22. This is correct, and the other face of the next finding.
- `StandInOvertaken` static files: `http.serve_file` appeared.
- `Convention` findings for the guide topics whose text changed between the two releases.

Under 0.0.19 the real inventory does not load (it names `http.serve_file`), so its derive
expansions are recorded `blocked:` and listed in the Blocked section; signatures are read with a
stub inventory and are unaffected. F14 `watch_dep` is blocked under 0.0.19 (that release
refuses the `watch` tree for another reason). The rehearsal's 0.0.19 baseline was recorded
before baselines held the package list, so the second command also lists "first-party package
list: not in the 0.0.19 baseline" as Blocked; re-record it with the first command to clear that
line. Expected from the third command: no findings, exit 0.
