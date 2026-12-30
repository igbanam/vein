# Vendored Lexxy build

Update only by an owner-approved change (design D3, D10; ruling W5-3). Checksums of the files
it names are in `SHA256SUMS` (this README, being prose, is not among them).

## Source
- Gem: `lexxy` 1.0.7 (newest release on rubygems.org on 2026-12-30; created 2026-12-29T22:21:44Z)
- Gem URL: https://rubygems.org/downloads/lexxy-1.0.7.gem
- Gem SHA-256: 6974a643c25583b8a3eaa0a32abf99f0fabcdc91856a8e534fdfd0eadb8ecc40 (matches the
  rubygems.org API's `sha`); 2,392,576 bytes
- Gem `data.tar.gz` SHA-256: b5905fa4d0e255a00b2bf1172705b816f3cea1b3ef58f7f7c138c508090b1e87
  (matches the gem's `checksums.yaml`)
- Downloaded: 2026-12-30, into an empty folder outside the repository and extracted with `tar`;
  nothing from the gem was run.
- Approved: by the owner on 2026-12-30 (D10, W5-3), after seeing the version, the gem URL, the
  gem SHA-256 and every file's name, size and SHA-256 below and in `SHA256SUMS`.

## lexxy.js
- From: `app/assets/javascript/lexxy.min.js` in the gem, renamed
- Bytes: 831,972
- SHA-256: 12cd5c8b1098228cf2fe20559c8b3c67db71eb0086f4e93bb170ff904a1ee723
- One ES module; no static `import`, one dynamic `import("@rails/activestorage")` (Vein pins
  that name to its own `vein/editor_upload.js`, ruling W5-5).

## lexxy.css, lexxy-variables.css, lexxy-content.css, lexxy-editor.css
- From: `app/assets/stylesheets/` in the gem, under their own names
- `lexxy.css` only `@import`s `lexxy-content.css` and `lexxy-editor.css`; those two each
  `@import` `lexxy-variables.css`. An app links the last three (ruling W5-15), then Vein's own
  `vein/editor.css` (source `pkg/vein/richtext/css/vein_editor.css`, ruling L5-editor-css), which
  redraws the code-language picker's arrow that `lexxy-editor.css` draws with a `data:` image.
- SHA-256s: in `SHA256SUMS`.

## In Vein
- Embedded in `vein.gen` by `tools/vein-embed` as `pkg/vein/gen/generators/scripts/lexxy.blood`
  (`LEXXY_JS`, `LEXXY_CSS`, `LEXXY_VARIABLES_CSS`, `LEXXY_CONTENT_CSS`, `LEXXY_EDITOR_CSS`,
  `LEXXY_LICENSE`, `LEXXY_NOTICES`); `vein.gen.script_files(["lexxy"])` writes them into an app
  as `assets/vendor/lexxy.js`, the four stylesheets under their names, `LICENSE-lexxy` and
  `NOTICES-lexxy`. `blood run vein_check.main` checks every file here against `SHA256SUMS`, and
  `tools/vein-check/scripts_tests.blood` checks each embedded copy against it.
- After an approved upgrade: replace the files, update `SHA256SUMS`, `NOTICES` and this README,
  and re-embed:
  `blood run vein_embed.main -- vendor/lexxy/lexxy.js vein.gen.LEXXY_JS vendor/lexxy/lexxy.css vein.gen.LEXXY_CSS vendor/lexxy/lexxy-variables.css vein.gen.LEXXY_VARIABLES_CSS vendor/lexxy/lexxy-content.css vein.gen.LEXXY_CONTENT_CSS vendor/lexxy/lexxy-editor.css vein.gen.LEXXY_EDITOR_CSS vendor/lexxy/LICENSE-lexxy vein.gen.LEXXY_LICENSE vendor/lexxy/NOTICES vein.gen.LEXXY_NOTICES pkg/vein/gen/generators/scripts/lexxy.blood`.

## License
- Lexxy: MIT, kept as `LICENSE-lexxy` (the gem's `MIT-LICENSE`, "Copyright Jorge Manrubia").
- The libraries bundled in `lexxy.js` (Lexical and sixteen `@lexical/*` packages,
  `@preact/signals-core`, DOMPurify, Babel's helpers inside DOMPurify's build, marked, Prism):
  names, versions and licence texts in `NOTICES`. Versions are those locked in Lexxy's
  `yarn.lock` at tag v1.0.7; licence texts are those in each version's npm package.

Update only by an owner-approved change.
