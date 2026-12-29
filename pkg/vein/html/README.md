# vein.html

## Purpose

The markup gate. `vein.html"..."` is the tagged string every view, template and generated file
writes markup with; it sits in front of Blood's first-party `html` engine and refuses every hole
position that could run or load code. The markup type is upstream's `html.Html`. The contract is
section 5 of `docs/design/2026-12-24-vein-contracts.md`; the position table is design 9.4.

## Seams

- The interpolator `vein.html"..."` (`begin`, `Builder.lit`, `Builder.val`, `Builder.finish`): a
  template's literal text goes through Vein's own position scanner; each hole is any
  `html.Render`, rendered by a one-hole upstream interpolator in its context and self-checked.
- `audit(chunks) -> Vec<Issue>`: the hole positions a template's literal chunks imply; any
  position other than element text or a double-quoted attribute value is an issue. `vein check`
  runs it over every `vein.html` literal in an app.
- `is_safe_url(text)`: true when `text`, as a URL attribute's value, cannot open a scheme other
  than `http`, `https` or `mailto`.
- `Position`, `Issue`.

## Guarantees

- In element text, `str` and numbers are entity-escaped; an `html.Html` hole is copied only when
  its output passes the self-check (it must leave the scanner in element text, and must not open
  `title` or `textarea` without closing it).
- In a double-quoted attribute value every hole is entity-escaped, `html.Html` included. In a URL
  attribute (`href`, `src`, `action`, … and `longdesc`, `usemap`, `lowsrc`, `dynsrc`, `codebase`,
  `manifest`) the value must be relative or `http`, `https` or `mailto`; the scheme is judged on
  the whole value so far, literal text and holes, with character references decoded as a browser
  decodes them; a hole that ends in an unterminated character reference while the scheme is
  undecided is refused. Every URL of `srcset`, `imagesrcset` and `ping` is checked.
- A hole in an `on…` attribute, `srcdoc`, a code-loading target (`script` `src`, `base` `href`,
  `object` `data`, `embed` `src`, `iframe` `src`, `link` `href`, `meta` `content`, SVG animation
  values), an unquoted value, a tag or attribute name, `script` or `style` writes nothing.
- Every rendered hole writes U+0000 as U+FFFD.
- A refused hole is a template bug, not a data condition (positions are fixed by the literal
  text), so `vein check` finds it before the app runs; omission at run time is the second line.

## Limits

- Holes in a `style` attribute are only escaped, and protocol-relative URLs (`//host/…`) pass the
  URL check.
- Inside `svg` and `math`, `title` and `textarea` are ordinary elements.
- The gate judges what passes through `vein.html"..."`. Upstream's own writers (`html"..."`,
  `html.strict`, `html.build`, `html.Buffer`, every `raw_trusted`, a custom `html.Render`) mint
  markup the gate never sees; `vein check` flags each of them in app code and template code tags
  (`// vein:trusted <reason>` on the line opts out). That scan is a text search for the app's own
  author, not a security boundary.
- A hand-written `http.Response` with a `text/html` body bypasses the type: the sealed type covers
  `vein.web.html` and `vein.turbo`, not `http.Response` itself.
- A borrowed `view str` is not an `html.Render`; pass `.to_owned()`.
