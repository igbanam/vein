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
- For WP-14b, private free functions in the same package: `root(d)`, `children(d, n)`, `tag(d, n)`,
  `attrs(d, n)`, `text_of(d, n)` (see the hand-off below; ruling W1-12).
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
- The newline right after `<textarea>` or `<pre>` is kept (the standard drops it); dropping it would
  need the serializer to write it back to keep write-then-read stable.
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

Ruling: the five tree accessors for WP-14b are free private functions `root(d)`, `children(d, node)`, `tag(d, node)`, `attrs(d, node)` and `text_of(d, node)` in `document.blood`, with the parameters and results the brief names, instead of `priv fn Document.root(d)` and so on — on 0.0.22 a private companion is visible only in its own file (probed: calling `priv fn Document.root` from a sibling file fails `dot_call` / `trait_impl`), so WP-14b's `sanitize.blood` could not call the companion forms; free `priv fn`s resolve across files of the package — WP-14b calls `tag(d, n)` instead of `d.tag(n)`; if the lead prefers other names, it is a rename inside the package.

Hand-off to WP-14b (Task 7): the accessors are free functions. `Document.tag(n)` (and `d.tag(n)`, `d.children(n)` and so on) call syntax does not exist; write `tag(d, n)`, `children(d, n)`, `attrs(d, n)`, `text_of(d, n)` and `root(d)`.

## Gate notes

- Gate 5 (`BLOOD_RT_SCRUB=1 BLOOD_RT_NOCACHE=1 blood test --release`): the three `fuzz:` tests take
  `mut t: std.Tape`, which runs on the VM, and the toolchain refuses them under allocator checks
  ("allocator checks require native execution"). Every other test runs and passes. Recorded in
  `plans/upstream.md`.

## Final fix wave (FA)

- Ruling: the tree builder's `Open.nearest` drops a name when its last open element closes, so it holds at most `max_depth` names (I-1, HashDoS) — why: element names are attacker-chosen and `std.Map` hashes are predictable; `std.SecureMap` needs a capability `vein.dom` does not have (`caps: []`) — cost if wrong: up to `max_depth` (256) colliding open names still share a bucket, O(256) per lookup at worst. Regression tests: the map is empty after the last close; 20,000 elements built from 4,000 embedded colliding 24-byte names sanitise. Review probe (20,000 colliding names): 2,409 ms before, 533 ms after (non-colliding names: 834 ms before, 531 ms after).
- `Document.select` doc: never pass a selector built from request data.
