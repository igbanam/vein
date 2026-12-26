# WP-HTML-fx (code) — wave 2d exit fix wave, code part

Branch `w2d/fx-code` from `wave-2d` at aefda57. Final review "With fixes", 0 Critical.

## Rulings

- Ruling: `vein.template` exposes `pub fn tags(source: Source) -> Vec<Tag> fails { Error }`, with
  `pub enum TagKind { Text, Hole, Code, Comment, Directive }` and `pub struct Tag { pub kind, pub
  body, pub line }`. `Text` tokens are included (with `<%%` read as `<%`), and tag bodies are
  untrimmed. The compiler's `tokenize` is now `lex` plus trimming, so there is one reader. — The
  URL audit needs the text between holes, and the markup scan needs untrimmed bodies to put a
  finding on its own line (a tag that opens with a line feed). `tags` takes a `Source`, not a
  bare `str`, because every `Error` variant names a path. — Cost if wrong: a second reader would
  drift again (W2D-5); the property tests in `scan_tests.blood` and `audit_tests.blood` catch it.
- Ruling: `tags` also refuses a template over 1 MiB (`BadHeader`, line 0), as `scan` does. — It
  keeps the public reader bounded on its own. — Cost if wrong: none; `scan` already refused.
- Ruling: the markup scan judges directive bodies (`<%@ … %>`) as well as holes and code tags.
  Comments and text are not judged. — A `params(...)` default is code (W2D-5). — Cost if wrong:
  a directive that mentions a minting text in a type name would be flagged; none of the
  generated apps does (the full-app tests pass).
- Ruling: a template the compiler's tokenizer refuses (a tag left open, over 1 MiB) is a
  markup-scan finding, `<template error line>; its code was not scanned`. The old reader
  scanned to the end of the text. — It fails closed: the scan never passes code it could not
  read. The view audit reports the same template too, so `vein check` prints two lines for it.
  — Cost if wrong: one duplicate line.
- Ruling (item 2): the fix is in `render_element_text`, which now requires `audit` clean *and*
  the scanner ending in data mode (`ends_in_data`). `audit`'s template-end rule (`end ==
  .Text`) is unchanged: a template whose literal text ends inside `<textarea>` or `<title>` still
  compiles. — What the review found unsafe is an `html.Html` hole that opens `title`/`textarea`
  and makes later literal markup inert text. A template ending inside one only swallows the
  layout that follows (no script), and changing `audit` would change compile results and
  `UnsafeHole` messages for a case with no attack. — Cost if wrong: a template ending in an open
  `textarea` renders the rest of its layout as text; the author sees it at once.
- Ruling (item 6): `ping` moves from `URL_ATTRS` to the refused `CODE_ATTRS` beside `srcset`
  and `imagesrcset`. The alternative, checking each token, was not taken. — `vein.view.tag` has
  no list parser, and `ping` (a tracking-beacon list) has no use in Vein's helpers. — Cost if
  wrong: an app that wants `ping` through `tag` writes it in a template, where the builder checks
  each URL.
- Ruling (item 7): `builder_findings` was dead in production (`check_command` calls
  `markup_scan`); it is deleted. Every test that called it now calls `markup_scan(..)?.findings`,
  and a new test drives `check_command` itself for the `Builder.lit` case. — Changed tests: a
  mechanical rename of the function under test, with the same assertions.
- Changed tests (W2D-5): "a raw string holding the tag end hides code from the scan" (which
  pinned the old disagreement) now asserts that the hidden `html.build` *is* found. It is renamed
  "… no longer hides code from the scan". "a template comment or directive is not scanned" is
  renamed "a template comment is not scanned, nor a directive holding no minting text" (same
  body), because directives are now scanned. The `template_chunks` tests in
  `check_cmd_tests.blood` follow its new `Option<Holes>` result. Reason: ruling W2D-5 makes the
  scan read templates with the compiler's tokenizer.

## Gates (worktree, 0.0.23)

check ok; lint 0; tests 2898/2898; `vein_check` exit 0, pending 35; probes match; fuzz 60 s over
`apps/vein` and `pkg/vein/template`: 9/9 targets pass; gate 8 17/17, exit 0, `~/.cache/blood/v1/ws`
36 → 36.
