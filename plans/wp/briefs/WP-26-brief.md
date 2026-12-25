# WP-26 brief: Task 11: `vein.assets` (WP-26)

Branch `w2/wp-26-assets`, worktree `../vein.worktrees/wp-26-assets`, cut from `wave-2a` (trunk `wave-2a`, prefix `w2`). Merged into `wave-2a` with `--no-ff` by the lead.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2a conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.10, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 15; section 1 for the dependency graph and test dependencies.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 2a.
5. The hand-offs on your STATUS row in `plans/STATUS.md`:
   - WP-26: vein.assets. Depends on WP-02, WP-12. Hand-off from W1-11 (helpers for `link href` and `script src` values) is met in WP-25a (`meta_tag`, `link_to`, `is_safe_url`, P79); nothing is left for WP-26.
6. Your note `plans/wp/WP-26.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from request data; every parser of untrusted input has limits, a fuzz test and a large-input test; SQL values only as bound parameters; keyed cryptography only through `vein.crypto`; no secrets in errors or logs; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

### Task 11: `vein.assets` (WP-26)

**Files:**
- Modify: `pkg/vein/assets/build.blood`, `table.blood`, `services.blood`
- Create: `pkg/vein/assets/layers.blood` (`Manifest.Dev`, `.Live`, `.Embedded`), `styles.blood` (`url(...)` rewriting), `importmap.blood`, `types.blood` (content types by extension)
- Test: `pkg/vein/assets/build_tests.blood`, `layers_tests.blood`, `styles_tests.blood`, `importmap_tests.blood`

**Interfaces:**
- Consumes: `std.sys.Fs`; `std.crypto.sha256`; the `toml` reader; `std.json`.
- Produces: contracts 15 complete, `Manifest.Embedded` included (spike S3 passed). Task 6 calls `Manifest.bytes`; Task 9 calls `path`, `importmap_json`, `preloads`.

**Decisions:**
- `build(source_dir, public_dir, importmap_path)` walks `source_dir` in sorted path order, skipping names that start with `.` and anything that is not a regular file (symbolic links are not followed). Each file is written to `<public_dir>/assets/<path>/<stem>-<digest>.<ext>`, the digest being the first 16 hex digits of the SHA-256 of the bytes written. The result is the same bytes for the same input.
- Stylesheets are written after everything else. Each `url(...)` whose target is a relative path to a known asset is replaced by that asset's served path; `data:`, `http:`, `https:`, `//` and absolute targets are left as they are; an unknown relative target is left and counted in a note. A stylesheet's digest is taken after rewriting. Stylesheets that reference each other in a cycle fail `BadManifest`.
- The manifest is `<public_dir>/assets/.manifest.json`: `{"files": {logical: served}, "importmap": {...}, "preloads": [...]}`, keys sorted. Its name starts with a dot, so the static rule never serves it.
- The import map file is TOML: `[imports]` maps a module name to a logical asset; `preload = [names]` lists modules to preload. A module that names no known asset fails `BadImportmap { at: <line> }`. `importmap_json()` is `{"imports": {name: served}}`.
- `clean(public_dir, keep)` removes digested files the manifest no longer names, keeping the `keep` newest by modification time for each logical name.
- `Table.load(public_dir)` reads the manifest; a missing or malformed one is `BadManifest`.
- `Manifest.Live(table)` answers `path`, `importmap_json` and `preloads` from the table and `None` for `bytes` (the files are on disk, served by the pipeline).
- `Manifest.Dev(root)` takes the app's root: sources under `<root>/assets`, the import map at `<root>/config/importmap.toml`. `path(logical)` is `/assets/<logical>` for a file that exists; `bytes(served)` reads that file on every call; nothing is cached.
- `Manifest.Embedded(table)` answers from the given entries; two reserved logical names carry the rest: `vein:importmap` (the JSON) and `vein:preloads` (one name per line). `embed_source(public_dir, namespace)` writes Blood source for `pub fn embedded() -> Vec<vein.assets.Embedded>` in that namespace, entries in sorted order, bytes as byte-string literals.
- A logical or served name with a `..` segment, a backslash or a NUL is unknown to every layer.
- Content types: `css js mjs json map svg png jpg jpeg gif webp ico woff woff2 txt html xml`; anything else is `application/octet-stream`.

- [ ] **Step 1: Write the failing build tests**

Under `provide { std.sys.MemFs }` with `/app/assets/app.css` (`body { background: url("img/bg.png") }`), `/app/assets/img/bg.png`, `/app/assets/application.js` and `/app/config/importmap.toml`:

```blood
test "each file is written under a name that carries its digest" {
    let built = build("/app/assets", "/app/public", "/app/config/importmap.toml")?
    assert built.files == 3
    let table = Table.load("/app/public")?
    ... provide { Manifest.Live(table) }: Manifest.path("img/bg.png") starts with "/assets/img/bg-" and ends ".png" with 16 hex digits between ...
}
test "a stylesheet points at the digested image" { ... the written css contains the served path of img/bg.png and not "img/bg.png\"" ... }
test "building twice writes the same names" { ... }
test "a changed file gets a new name and clean removes the old one" { ... keep 0 ... }
test "dotfiles and links are not assets" { ... }
test "an import that names no asset is a bad import map with its line" { ... .Some(.BadImportmap { at: 3 }) ... }
test "the import map lists served paths" { ... importmap_json contains "\"application\":\"/assets/application-" ... }
```

Run: `blood test pkg/vein/assets/`. Expected: FAIL.

- [ ] **Step 2: Implement `types.blood`, `styles.blood`, `importmap.blood`, `build.blood`, `table.blood`; run until Step 1 passes**

- [ ] **Step 3: Write the failing layer tests, then implement `layers.blood`**

```blood
test "the dev manifest serves the source as it is now" { ... edit the file between two bytes() calls: the second answer has the new bytes ... }
test "the live manifest leaves bytes to the pipeline" { ... bytes(...) is .None ... }
test "the embedded manifest answers from its table" { ... }
test "embedded source is the same text for the same files" { ... embed_source twice equal; contains "pub fn embedded()" ... }
test "a name that climbs is unknown to every layer" { ... "../config/credentials.enc", "a\\b", "a\0b" → .None from path and bytes ... }
```

- [ ] **Step 4: Prove the embedded source compiles**

Once: write `embed_source`'s output for the three files into a scratch package inside the worktree, `blood check` it, call `embedded()` in one test and assert the entry count; record it in the WP note; delete the package.

- [ ] **Step 5: Gates and commit**

Run gates 1, 2, 3 and 6. Expected: all pass; no `// pending: WP-26` remains.

```sh
git add -- pkg/vein/assets plans/wp/WP-26.md
git commit -m "feat(vein.assets): build, digests, manifests and the import map (WP-26)"
```

---
