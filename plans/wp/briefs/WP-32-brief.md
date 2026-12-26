# WP-32 brief: Task 9: `vein.storage` media: variants, previews, analysis (WP-32)

Task 9 of `docs/superpowers/plans/2026-12-26-vein-wave-3.md` (the lead gives you the task text). Branch `w3/wp-32-media`, worktree `../vein.worktrees/wp-32-media`, cut from `wave-3` (prefix `w3`). Merged `--no-ff` by the lead. Slot 2, after Task 3.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 3 conventions").
2. This brief.
3. Your row in `plans/STATUS.md`: WP-32.
4. `plans/wp/ledger.md`: "Wave 2d" and "Wave 3 (lead)" (read W3-19 and W3-19a together).
5. `docs/design/2026-12-24-vein-design.md`: 9.12, 10.1, 10.4.
6. `docs/design/2026-12-24-vein-contracts.md`: 19, 25 (`image`, `std.sys.Command`), 1.
7. `docs/design/2026-12-24-vein-work-packages.md`: WP-32 row (wave 3).
8. Your note `plans/wp/WP-32.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## Scope and paths

- Modify: `pkg/vein/storage/media/variant.blood`, `previewer.blood`.
- Create: `media/tools.blood` (`Previewer.Tools`, a private `Tool` service with `Tool.Live` and `Tool.Script`), `media/raster.blood` (crop and pad over `image.Image.pixels`), `media/probe_output.blood` (bounded `ffprobe` JSON reader), tests beside each, `media/fuzz_tests.blood`.
- Not yours: `blob.blood`, `blobs.blood`, `files.blood`, `uploads.blood` (Tasks 3 and 19). WP-32 adds nothing to `vein_upload.js`.
- Handed over: Task 12 provides `Previewer.Tools` in generated apps (PF-3); Task 17 shows a variant.

## Seams as built by Task 1b

In `media/previewer.blood`: `Previewer.analyze(data, content_type) -> Metadata fails { Error }` is declared; `Previewer.None.analyze` really fails `Unavailable { tool: "none" }` (keep it). `pub fn analyze(blob) -> Metadata needs { Blobs, Previewer } fails { Error }` and `pub fn preview(blob, spec) -> Blob needs { Blobs, Previewer, sql.Db, std.sys.Clock, vein.crypto.Keys } fails { Error }` are pending WP-32 (2 markers; both go). `Metadata` is `@derive(Copy)` with `width`, `height`, `duration_ms`. `Previewer.Tools` is an undeclared pending layer: you declare it. The `vein_variant_records` table comes from Task 3's `schema_sql`; if it is not on the trunk when you start, stop and report.

## Dependencies

After Task 3 (`Blob`, `store`, `Blobs`, the variant table). Task 12 needs you merged (PF-3).

## Rulings that bind this task

- **W3-19** (as amended): `ffmpeg`, `ffprobe`, `pdftoppm` run with `env: .Some(["PATH=/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin"])` and nothing else (no `*_MASTER_KEY`), `timeout_ns` 30 s, stdout to a file in a fresh folder under `std.sys.temp_dir()` (`Stream.File`), the folder removed afterwards, argument arrays only. Missing tool: `Unavailable { tool: "<name>" }`.
- **W3-19a (lead)**: `std.sys.Command` resolves a bare program name on the parent's `PATH`, not on `env`'s. `Previewer.Tools` looks each tool up itself in `/usr/local/bin`, `/opt/homebrew/bin`, `/usr/bin`, `/bin` (that order), runs it by absolute path, and still passes `env` = exactly W3-19's `PATH`; not found → `Unavailable { tool }`. A tool installed elsewhere is `Unavailable` (W3-19 as written cannot start any tool). A failed run's output file is never read (the folder is removed). Tests: `Tool.Script` sees the absolute path and the exact `env`.
- **PF-17**: the "too large source" test uses a source the decoder refuses (a source over the 16,777,216-pixel cap, `PixelLimit` → `TooLarge`; the plan's 50,001×1 case hits no rule); the 20 MiB cap applies to every file a tool writes and to captured stdout.
- **PF-18**: "no `*_MASTER_KEY` in a child environment" binds your tool children. **PF-21**: package tests drive `Tool.Script`, not a real tool; the real run is a recorded gate.
- **PF-26**: the `ffprobe` JSON reader gets a large-input test and a `fuzz:` test. **W3-25** has no effect here. **W3-8** limits what you `store` (via Task 3's `store`).
- `variant` limits: source over 50 MiB `TooLarge`; each side at most 4,096; `resize_with_cap(.., 16_777_216)`; a unique-violation race loads the existing record and purges the duplicate blob.

## Probe answers you need (`task-1a-report.md`, Step 5)

- `image.Image.pixels`: "`image.decode` always answers 8-bit RGBA: 4 bytes per pixel, row-major from the top-left, no row padding, `pixels.len() == w * h * 4`, pixel (x, y) at `(y * w + x) * 4`. A PNG without alpha decodes with alpha 255; RGBA keeps its alpha; grey decodes to R = G = B with alpha 255. The source's channel count and alpha are only in `image.probe`'s `Header`."
- Tools: "`ffmpeg -nostdin -v error -ss 1 -i <in> -frames:v 1 -f image2 -c:v png <out>` writes the PNG byte for byte as the shell does (2,421 bytes, identical)"; "`Stream.File` carries binary stdout intact"; "`ffprobe -v error -print_format json -show_streams -show_format <in>` with `stdout: .File { path }` is byte-identical to the shell's (2,625 bytes)"; "`pdftoppm -png -singlefile -r 72 -f 1 -l 1 <in> <outprefix>` works on a hand-written one-page PDF and writes `<outprefix>.png` (144 × 72 at 72 dpi)".
- Finding (W3-19a): "`std.sys.Command.program` given as a bare name is looked up on the calling process's `PATH`, not on `env`'s; … and the `Stream.File` target was created (empty) anyway."

Spike source: `tools/vein-upstream/spikes/wave3_probes/` (README holds inputs and commands).

## Named risks you pin (Review Focus 5)

A tool that hangs (`Timeout`), writes more than 20 MiB (`TooLarge`), is missing (`Unavailable`); a child environment that inherits the parent's. Mutation: pass the inherited environment (the `env` test must fail). A nonzero exit is `Unavailable { tool }` with nothing from stderr in the error (the first 200 bytes go to a `Debug` record only). Input is written to the temporary folder with mode 0600. `analyze` converts `format.duration` with checked arithmetic.

## STATUS hand-offs this task closes

WP-32 row: scrub `*_MASTER_KEY` from child environments, for the preview tools (Task 10 does `blood test`, `blood pkg lock` and the app binary). Also the WP-32 work-packages row: analysis through `ffprobe`, time and size limits, blocked-gate reporting when tools are absent.

## Review

A second, security-focused reviewer reads this task (tools, paths, environment).

## Gates and report

Global Constraints of the wave plan apply: toolchain `0.0.23` first on `PATH`; no seam change; no trap on a tool's output or an uploaded file; pending rule; commit by explicit paths, never push; name unlisted upstream symbols (P48; 1a named `std.sys.Process.run_status`, `image.decode`, `image.probe`). Gates 1 to 7 and the recorded real run: one video and one PDF through `Tool.Live` (the tools are installed under `/opt/homebrew/bin`), output dimensions in your note. Report as in COMMON.md.
