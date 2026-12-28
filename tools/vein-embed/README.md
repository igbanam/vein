# vein-embed

## Purpose

`vein_embed` writes script files into Blood source as byte-string constants (ruling W3-15), so
`vein new` can write the vendored Turbo and Stimulus builds and the two Vein-authored scripts
without reading files at run time. Its output is committed under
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

- After changing `pkg/vein/cable/js/vein_cable.js` or `pkg/vein/storage/js/vein_upload.js`, update
  its `SHA256SUMS`, re-embed it with this tool, and copy it to `examples/blog/assets/vein/`
  (`AGENTS.md`).
