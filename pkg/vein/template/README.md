# vein.template

## Purpose

The compiler from `.vein` template files under `app/views` to Blood view functions, one generated
file per folder under `gen/views/`. It is pure and used only by the `vein` tool (`vein check`,
`vein build`, `vein dev`). The contract is section 27 of
`docs/design/2026-12-24-vein-contracts.md`; design 9.4.

## Seams

- `Source { path, text }`, `Unit { path, blood, map }`, `Kind` (`Html`, `Text`).
- `compile(app, sources) -> Vec<Unit>`, `kind_of(path)`, `function_name(path)`, `tags(source)`
  (the tokens exactly as `compile` reads them; `Tag`, `TagKind`), `locate(map, line)`,
  `digest(text)`.
- `Error`: `MissingParams { path }`, `BadHeader { path, line }`, `Unclosed { path, line }`,
  `UnsafeHole { path, line, position }`, `BadName { path }`.

## Guarantees

- Syntax: `<%@ params(...) %>` (required, first), `<%@ needs { ... } %>`, `<%@ fails { ... } %>`,
  `<%= expr %>`, `<% statements %>`, `<%# note %>`. A line holding only a `<% %>` or `<%# %>` tag
  emits no text.
- An `.html.vein` template compiles to a function that writes through the `vein.html` gate
  (`vein.html.begin`, `Builder.lit`, `Builder.val`, `Builder.finish`), never upstream's
  `html.begin`, and returns `html.Html`; `.text.vein` and `.md.vein` return `str`.
- A hole in a position the gate refuses is a compile error (`UnsafeHole`, with the template's path
  and line), so it is found before the app runs.
- The line map turns a diagnostic in generated source back into the template's path and line;
  each unit carries its templates' digests for the app's freshness test.
- `tags` is linear and never traps; `vein check`'s template scan reads through it, so the scan and
  the compiler end every tag at the same place.
- A `// vein:trusted <reason>` marker is cut from the emitted code by the same rule `vein check`
  reads; line feeds are kept, so the line map does not move.

## Limits

- A template is at most 1 MiB (`BadHeader`, line 0, past that).
- Template code is Blood: an error in it is reported by `blood check` on the generated file,
  mapped back to the template line by `vein check`.
