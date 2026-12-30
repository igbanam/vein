# vein-embed

## Purpose

`vein_embed` writes script files into Blood source as byte-string constants (ruling W3-15), so
`vein new` can write the vendored Turbo, Stimulus and Lexxy builds and the three Vein-authored
scripts without reading files at run time. Its output is committed under
`pkg/vein/gen/generators/scripts/`.

## Seams

```text
blood run vein_embed.main -- <source> <namespace.CONST> [<source> <namespace.CONST> ...] <out>
```

Paths are read from the working directory. Exit codes: 0 when written, 1 when a file cannot be
read or written or is too large, 2 for a usage error.

## Guarantees

- Each source becomes one byte-string constant in `<out>`; the same input writes the same bytes.

## Limits

- After changing `pkg/vein/cable/js/vein_cable.js`, `pkg/vein/storage/js/vein_upload.js` or
  `pkg/vein/richtext/js/vein_editor_upload.js`, update its `SHA256SUMS`, re-embed it with this
  tool, and copy it to `examples/blog/assets/vein/` (`AGENTS.md`). The editor's script is
  embedded as `vein.gen.VEIN_EDITOR_UPLOAD_JS` in
  `pkg/vein/gen/generators/scripts/vein_editor_upload.blood`.
- The vendored Lexxy is re-embedded into `lexxy.blood` only after an owner-approved upgrade
  (`vendor/lexxy/README.md` gives the command). After changing
  `pkg/vein/richtext/css/vein_editor.css`, update its `SHA256SUMS` and re-embed it:
  `blood run vein_embed.main -- pkg/vein/richtext/css/vein_editor.css vein.gen.VEIN_EDITOR_CSS pkg/vein/gen/generators/scripts/vein_editor_css.blood`.
