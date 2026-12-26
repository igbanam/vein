# WP-30a brief: Task 8: `vein.turbo` (WP-30a)

Task 8 of `docs/superpowers/plans/2026-12-26-vein-wave-3.md` (the lead gives you the task text). Branch `w3/wp-30a-turbo`, worktree `../vein.worktrees/wp-30a-turbo`, cut from `wave-3` (prefix `w3`). Merged `--no-ff` by the lead. Slot 1, after Task 2.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 3 conventions").
2. This brief.
3. Your row in `plans/STATUS.md`: WP-30 (30a and 30b share it).
4. `plans/wp/ledger.md`: "Wave 2d" (H1 to H20, W2D-1 to W2D-6) and "Wave 3 (lead)".
5. `docs/design/2026-12-24-vein-design.md`: 9.9, 9.4 (markup).
6. `docs/design/2026-12-24-vein-contracts.md`: 16 (unchanged by this wave), 5 (`vein.html`, the gate), 20 (`stream_path`, `PubSub.publish`), 1.
7. `docs/design/2026-12-24-vein-work-packages.md`: WP-30 row (wave 3).
8. Your note `plans/wp/WP-30a.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## Scope and paths

- Modify: `pkg/vein/turbo/frames.blood`, `streams.blood`, `turbo.blood`; tests `frames_tests.blood`, `streams_tests.blood`. Contracts 16 stays as it is.
- Not yours: `scripts/hotwire.blood`, `tools/vein-embed` and the generated apps (Task 12, WP-30b); `pkg/vein/cable` (Task 2).
- Handed over from you: Task 12 uses `vein.turbo` in generated apps; Task 17 uses `stream`, `stream_from` and `broadcast` in `examples/blog`.

## Dependencies

After Task 2 merges (`stream_path`, `PubSub.publish`, `PubSub.Memory` for the broadcast test). Check that contracts 1 lists the `vein.turbo` → `vein.cable` edge; if `tools/vein-check` refuses it, stop and report.

## Seams as built

`vein.turbo` has pending bodies naming WP-30 (six functions of contracts 16; markup type `html.Html`). `vein.cable.stream_path(name) needs { vein.crypto.Keys }` is real after Task 2 (`STREAM_PATH?s=<signed_stream(name)>`, W3-4, W3-5).

## Rulings that bind this task

- **PF-0**: wave 2d is merged. Every function returning markup returns `html.Html`, built with `vein.html"..."` or `html.Html.concat`, `html.each`, `html.when`. No bare `html"..."`, `html.strict"..."`, `html.begin`, `html.build`, `html.Buffer`, `html.Interpolator`, custom `html.Render` impl, `raw_trusted` (H13, H13a). H20: no `// vein:trusted` marker is needed here; if you think you need one, stop and report. `vein.view.tag`/`void_tag` refuse `srcset`, `imagesrcset` and `ping`; you never write those.
- **W3-32**: `frame`'s `src` and `stream_from`'s `src` go through URL holes; values are relative paths of `[A-Za-z0-9._%/?=-]`; every URL value this package writes is pinned to that alphabet (P79: `vein.html.is_safe_url`).
- **PF-16** (replaces the plan's joint test): `frame`/`stream_from` write each attribute value as one whole hole, so there is no literal-`&` joint here. Pin instead: `src` = `&#106;avascript:alert(1)` is refused or dropped; `/a?x=&#106;avascript:1` renders escaped as a relative path; `/a?x=1&y=2` renders with `&amp;`. The joint rule is pinned in Task 17's template.
- **W3-5**: `stream_from(name)` writes `<turbo-stream-source src="<stream_path(name)>">`; the test pins a `src` that starts `/vein/cable/stream?s=`.
- **PF-21**: tests open no port; `broadcast` is checked against `PubSub.Memory.poll` for the exact bytes.
- `broadcast`'s doc states: with `PubSub.Db` on the app database a broadcast inside `sql.InTx` is delivered only if the transaction commits (no dual write, IM-1).

## Probe answer you need

"`http.SseHub.publish` writes every `\n` of `data` as a new `data:` line; a WHATWG client rebuilds the data exactly, so a multi-line Turbo Stream goes out as one frame's `data` unescaped." (task-1a-report, Step 5.) So `broadcast` publishes the stream's bytes as they are.

## Named risks you pin

- Review Focus 10: a hostile target `"><script>` is escaped; a `javascript:` `src` is dropped; the gate refuses `srcset`-style URL lists elsewhere (Task 17), and here every value passes the alphabet pin. A `body` the gate refuses in element text (H5a, unbalanced `html.Html`) renders nothing in the template; the test pins it.
- An invalid frame `id` or attribute name (outside `[A-Za-z][A-Za-z0-9_:-]{0,99}`) drops the attribute; the behaviour is documented and tested.

## STATUS hand-offs this task closes

WP-30 (wave 2d): its seams take `html.Html`, write through `vein.html"..."`, and W2D-3 applies to `frame`/`stream_from` `src` and any URL they build (W3-32). Task 18 confirms the H18 scan: run `blood map 'vein.turbo.*' --sig | grep -- '-> html\.'` and list it in the report.

## Gates and report

Global Constraints of the wave plan apply: toolchain `0.0.23` first on `PATH`; no seam change; no trap on untrusted data; pending rule (no `// pending: WP-30` left in `pkg/vein/turbo/`); commit by explicit paths, never push; name unlisted upstream symbols (P48). Gates: the task's steps and the H13/H13a scan over the package (finds nothing). Report as in COMMON.md.
