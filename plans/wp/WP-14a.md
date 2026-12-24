# WP-14a: `vein.dom` parser, selectors and serializer

Wave 1, Task 6. Branch `w1/wp-14a-dom`. The sanitiser is WP-14b (Task 7, ruling P62).

## Read

- `AGENTS.md`, `plans/wp/briefs/COMMON.md`, `plans/wp/briefs/WP-14a-brief.md`.
- Design 9.14 and 11.3; contracts 7 (`vein.dom`).
- The Blood skill (`skills/blood/SKILL.md`, `references/language.md`, `references/traps.md`);
  `std` signatures checked with `blood map --sig` and `blood show --docs` at 0.0.22.

## Scope

- `parse`, `parse_fragment`, `Document.select`, `Document.text`, `Document.attr`,
  `Document.to_html`.
- For WP-14b, private accessors in the same package: `Document.root`, `Document.children`,
  `Document.tag`, `Document.attrs`, `Document.text_of`.
- Left pending (`// pending: WP-14`): `Policy.basic`, `Policy.strict`, `sanitize`, `strip_tags`.

## Decisions

The tree-building rules are the brief's Decisions, pinned by `conformance/trees_tests.blood`.
The choices the brief leaves open are below.

- Storage: the document is a flat node table in creation order. Nodes are only ever appended
  under the open element, so creation order is document order (pre-order), and every subtree is
  a contiguous index range `[node, end)`. `text`, `select` and `to_html` walk index ranges with an
  explicit stack; nothing recurses on the input.
- Adjacent text is one text node (`a</x>b` is the text `ab`).
- Comments: `<!--` runs to the first `-->` after it, or to the end. Other `<!...>` and `<?...>`
  (including `<![CDATA[...]]>`) are bogus comments that run to the first `>`, as in the HTML
  standard. The abrupt forms `<!-->` and `<!--->` are not special-cased; this keeps
  write-then-read stable.
- `</` followed by `>` is dropped; `</` followed by anything but a letter is a bogus comment; `</`
  at the end is text.
- A tag still open at the end of the input (`<p class="x`) is dropped, as in the standard.
- Named references need their `;`; numeric references take it when present. A numeric reference
  with no digits stays as written.
- The leading newline right after `<textarea>` is dropped, as in the standard.
- Implied ends search the open elements from the top: a new `p`, block element, `li`, `dd` or `dt`
  closes an open `p`, stopping at `button`, `table`, `td`, `th`, `caption`, `template`; `li`
  closes an open `li`, stopping at `ul`, `ol`, `menu`; `dt`/`dd` close an open `dt` or `dd`,
  stopping at `dl`; `option` closes an open `option`, stopping at `select`, `datalist`,
  `optgroup`.
- Depth: an element whose depth (the synthetic root is depth 0) would exceed `max_depth` fails
  `TooDeep`. Void elements count; text and comments do not.

## Rulings

Ruling: a `NodeId` carries the document's 32-bit stamp (a hash of the input) added to its index, and belongs to a document when `raw - stamp` (wrapping) is below the node count — the contract fixes `NodeId` to `priv raw: u32` and Blood 0.0.22 offers no capability-free process counter, so a document can only be recognised by a stamp derived from its own input — an id from a different document is accepted with probability about n / 2^32 (n the node count), and an id from a document parsed from the same text is accepted, which is harmless because the trees are identical.

Ruling: a document holds at most `2^32 - 1` nodes; more is `TooLarge` — the index must fit the `u32` in `NodeId` — none at the default `max_bytes` (4 MiB).
