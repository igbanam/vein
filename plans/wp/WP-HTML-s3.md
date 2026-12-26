# WP-HTML-s3: wave 2d Task 2, step 3 (`vein.view`, `vein.testing`, `vein.assets`)

Branch `w2d/html-s3`, cut from `w2d/html-port` (7c5ae9f; steps 1, G1 and G2 merged). Brief
`plans/wp/briefs/HTML-port.md`, step 3; rulings H10, H11, H17, W2D-3.

## Scope

`pkg/vein/view/**` and this note. `vein.testing` and `vein.assets` needed no change (H11, H17):
neither names a markup type, and their `vein.html` edge stays.

## What this step did

- `vein.view` (H10): every `vein.html.Markup` is `html.Html`; `Markup.raw_trusted` is
  `html.Html.raw_trusted`; `vein.html.empty`/`concat` are `html.Html.empty`/`concat`.
- `escape(x)` as element text (the `link_to` label, `Form.label`, `Form.text_area`, `select`
  options, `Form.errors` items) is `vein.html"${x}"`. `escape(x).as_str()` inside an attribute
  value the helper writes itself (`push_attrs`, `push_hidden`, `Form.open`'s action,
  `csrf_meta_tags`, `meta_tag`, `stylesheet_link_tag`, the import map's nonce and preloads) is
  `html.escape_attr(x)`.
- `missing_asset` writes the name inside a comment with `html.escape_text` (see the rulings).
- Attribute and URL parameters stay `(str, str)`/`str`; URLs are still judged by
  `vein.html.is_safe_url` (P79). No `html.Attrs`, `attr`, `Url` or `Buffer`.
- `package.blood` gains `Dep { name: "html", source: .Blood }`. The root `package.lock` does not
  change (`html` is already locked).

## Tests

- Carried over (type renames, `escape("…")` → `vein.html"${"…"}"`): `conformance/markup_tests`
  13 → 13, `conformance/form_markup_tests` 2 → 2, `page_tests` 4 → 4, `contract_tests` 1 → 1,
  `fragments_tests` 5 → 5, `tags_tests` 26 → 28. Every golden expected string is unchanged; the
  form goldens (CSRF and `_method` fields) and `button_to` goldens pass byte for byte.
- Changed: the two `verify.property` tests ("no text given to a helper adds an element or a
  handler", "no model text adds an element or a handler to a form") compare text read back from
  a `vein.html` hole with `as_written(s)` (U+0000 → U+FFFD) instead of `s` (ruling below).
  Attribute comparisons and every element count are unchanged.
- New (2, `tags_tests.blood`): "a link label writes a null character as the replacement
  character", "a tag attribute keeps a null character as it is".
- Totals: `vein.view` 129/129, `vein.testing` 35/35 (its selection and `sent()` tests run on the
  ported `vein.dom` and `vein.mail`), `vein.assets` 79/79. `blood check` ok and `blood lint`
  0 findings on all three.
- Fuzz: `vein.view` has no `fuzz:` test. A scratch `fuzz:` test over the helpers was refused on
  the VM ("host effects require native execution", the H6(b) reason), so instead a scratch
  native `verify.property` with both property bodies ran 180,000 trials (49 s): pass. Not
  committed.

## Mutations

- In `tag` (`is_kept_attr`), a URL attribute kept without `vein.html.is_safe_url`: 5 tests fail,
  among them "a link escapes its label and keeps a safe address" (the `javascript:` link), "a
  tag refuses what the template builder refuses", "a url attribute keeps only a safe address"
  and the golden table. Restored.
- In `push_attrs`, the value written without `html.escape_attr`: 13 tests fail (both property
  tests, both golden tables, the escape tests). Restored.

## Rulings

Ruling: the two property tests compare hole text with `as_written(s)` (U+0000 → U+FFFD) — the
gate's text, RCDATA and quoted-value holes render through upstream `html`, which writes U+0000
as U+FFFD; the old `escape` kept it. A scratch probe of U+0000…U+00FF and ten non-characters and
separators found U+0000 the only difference between `vein.html"${s}"` and `html.escape_text(s)`.
`html.escape_attr`/`escape_text` keep U+0000, so attribute values that helpers write keep it.
Neither form adds an element or a handler (browsers drop U+0000 in body text and read it as
U+FFFD in attribute values). H10 prescribes `vein.html"${x}"` for text, so the bytes follow the
gate — cost if wrong: an app that wanted U+0000 in visible text sees U+FFFD; byte-identical text
would need `html.Html.raw_trusted(html.escape_text(x))` at five sites, a flagged mint each.

Ruling: `missing_asset` escapes the logical name with `html.escape_text`, not a `vein.html` hole
— the name sits inside a comment, where the gate refuses a hole; `escape_text` is byte-equal to the
old `escape` (H7), so `--&gt;` still cannot close the comment — cost if wrong: none.

Ruling: gates ran in a scratch workspace outside the checkout (`pkg/**` only, the release grants,
`BLOOD_DB` beside it, a lock from `blood pkg lock --offline`); `blood check` on that whole
`pkg/**` passes, so every package but `vein.gen`'s consumers builds. In place, `blood check
pkg/vein/view/` still loads `examples/blog`, whose generated views name `vein.html.Markup`, so it
fails until step 4 — cost if wrong: a stale copy; it was refreshed with `rsync --delete` and
diffed against the worktree before each run, and step 4 re-runs everything in place.

## Not done here (other owners)

- Step 4: `tools/vein-check/table.blood` and `vein.gen.package_graph()` do not yet list `html`
  in the `vein.view` row (contracts 1 does).
- Exit (parked from G1): `pkg/vein/dom/sanitize.blood:143`'s doc still says `Markup.raw_trusted`.
- For the lead: the U+0000 → U+FFFD difference is a property of the step 1 gate; contracts 5 /
  13 might say so where they call escaping byte-equal.
