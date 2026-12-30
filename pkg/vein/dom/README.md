# vein.dom

## Purpose

An HTML parser, tree, CSS selectors, serializer and sanitiser in Blood. Apps and tests read
markup with it (`vein.testing`'s assertions, selectors over a response), and markup from users is
cleaned with it before it is stored or shown (`vein.view.markdown`, `vein.richtext`). The contract
is section 7 of `docs/design/2026-12-24-vein-contracts.md`.

## Seams

- `Limits { max_bytes = 4 MiB, max_depth = 256, max_nodes = 100,000, max_attributes = 256 }`.
- `parse(html, limits)`, `parse_fragment(html, limits)` → `Document`; `Document.select(css)`,
  `Document.text(node)`, `Document.attr(node, name)`, `Document.to_html()`; `NodeId`.
- `Policy { tags, attrs, schemes }` with `Policy.basic()` (formatting, links, lists, images;
  `href`, `src`, `alt`, `title`, `width`, `height`, `cite`, `datetime`, `lang`, `dir`; schemes
  `http`, `https`, `mailto`) and `Policy.strict()` (text only).
- `sanitize(html, policy) -> html.Html`, `strip_tags(html) -> str`.
- `sanitize_embeds(markup, policy, tag, attr, embeds) -> html.Html` and `plain_text(markup) -> str`
  (wave 4, for `vein.richtext`).
- `Retag { from_tag, from_attr, to_tag, to_attr }` and `retag(markup, rule) -> str fails { Error }`
  (wave 5, for `vein.richtext.from_editor`).
- `Error`: `TooLarge`, `TooDeep`, `BadSelector`.

## Guarantees

- `sanitize`'s output holds only the policy's elements and attributes, and URLs only of the
  policy's schemes. It never keeps the elements `script`, `style`, `iframe`, `object`, `embed`,
  `base`, `meta`, `link`, `template`, `noscript`, `svg`, `math`, `form`, `frame`, `frameset`,
  `applet`, `portal`, `xmp`, `plaintext`, `noembed`, `noframes`, nor the attributes `style`,
  `srcdoc`, `formaction`, `srcset`, `ping`, `form`, `formmethod`, `formtarget`, `formenctype`,
  `formnovalidate`, nor any attribute starting `on`, whatever a policy lists.
- Markup past the limits fails `TooLarge` (or `TooDeep`); `sanitize` answers that by writing the
  whole input as escaped text, so refused markup is shown, never trusted.
- `max_nodes` counts nodes (elements, text, comments) and attributes together, each charged before
  it is kept, so memory follows the limit: a 4 MiB input dense with attributes peaks at 18.9 MB to
  parse (refused) and 27.4 MB to sanitise (written as text).
- `sanitize_embeds` writes, in place of every element named `tag`, the markup paired with its
  `attr` value (made by the caller through the gate), or nothing when no pair matches; nothing
  inside an embed element is ever written, and the attribute `attr` is written on no element.
  Markup with no such element comes out exactly as `sanitize` writes it.
- `plain_text` is decoded text, one `\n` between block elements and for a `br`, `""` when the
  markup is refused; it is never markup.
- `retag` writes every element named `from_tag` with a non-empty `from_attr` as
  `<to_tag to_attr="v"></to_tag>` (the value escaped, nothing else of the element or inside it),
  removes one without it together with its content, and writes every other node as
  `Document.to_html` does. It fails with the parser's `Error` under the default limits. It does
  not sanitise: callers sanitise its output.
- Every parser and builder is linear in its input; none traps (fuzz and large-input tests).
  Text and attribute values write U+0000 as U+FFFD.

## Limits

- Not a full HTML5 tree builder: it is enough to sanitise, select and test; markup that browsers
  repair in unusual ways may come out shaped differently from a browser's tree.
- `class` and `id` are not in `Policy.basic()`; a policy of your own may list them.
- Sanitising `sanitize_embeds`' output again does not return it unchanged.
- No table insertion modes, foster parenting or implied `tbody`: malformed table markup
  (`<td>a<td>b`) nests instead of closing, in `retag` as in `parse`.
- A hand-written `from_tag` element without `from_attr` that is never closed holds everything
  after it, so `retag` removes the rest of the body with it.
- Markup over 4 MiB, 256 levels, 100,000 nodes and attributes, or 256 attributes on one tag is
  refused (written as text by `sanitize`).
