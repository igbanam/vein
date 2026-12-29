# vein.assets

## Purpose

The asset pipeline of Vein apps, with no JavaScript tooling: fingerprinted files, a manifest, an
import map for ES modules, and three ways to serve them (from disk in development, from the built
folder, or compiled into the binary). The contract is section 15 of
`docs/design/2026-12-24-vein-contracts.md`.

## Seams

- The service `Manifest` (`path`, `bytes`, `importmap_json`, `preloads`) with
  `Manifest.Dev(root)`, `Manifest.Live(table)` and `Manifest.Embedded(table)`; `Table.load`,
  `Embedded`.
- `build(source_dir, public_dir, importmap_path) -> Built`, `clean(public_dir, keep)`,
  `embed_source(public_dir, namespace)`.
- `Error`: `Io`, `BadManifest`, `BadImportmap { at }`.

## Guarantees

- `build` writes each file as `<stem>-<16 hex digits of its SHA-256>.<ext>` under
  `public/assets/`, rewrites a stylesheet's relative `url(...)` to known assets to their served
  paths (digest taken after rewriting), resolves the import map, and writes
  `.manifest.json` with keys sorted. The same input writes the same bytes.
- Every file is written to a `.tmp` and renamed into place, mode `0644` (less the umask): a crash
  leaves the old file whole.
- Names starting with `.` and anything that is not a regular file are skipped; symbolic links are
  never followed. A logical name that climbs (a NUL, a backslash, an empty, `.` or `..` segment,
  or one starting with `.`) is unknown to every layer.
- `Manifest.Dev` reads the file and the import map on every call and caches nothing; it follows no
  symbolic link at the file or any folder on the way.

## Limits

- Folders nest at most 32 deep; stylesheets referencing each other in a cycle fail `BadManifest`.
- An unknown relative `url(...)` target is left as written, and the count is not reported.
- `build` leaves older digested files; `clean(public_dir, keep)` removes all but the `keep` newest
  per logical name.
- No bundling, minifying or transpiling: modules are served as written and loaded through the
  import map.
