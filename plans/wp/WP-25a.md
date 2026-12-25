# WP-25a: `vein.view` pages, tags, asset tags, text and number helpers

Task 9 of the wave 2a plan (brief `plans/wp/briefs/WP-25a-brief.md`, task brief
`.superpowers/sdd/2026-12-25-vein-wave-2a/task-9-brief.md`).

## Read

- `AGENTS.md`, `plans/wp/briefs/COMMON.md`, `plans/wp/briefs/WP-25a-brief.md`, `plans/wp/WP-22.md`.
- Design 9.4 (`vein.html` and `vein.view`), 9.9 (`vein.assets`), decisions D1 to D12.
- Contracts 13 (`vein.view`), 14 (`vein.cache`), 1 (graph and capabilities).
- Wave 1 code used: `vein.html` (`escape`, `raw_trusted`, `is_safe_url`, `concat`, the tagged
  string), `vein.dom` (`sanitize`, `Policy.basic`, `parse_fragment`, `strip_tags`), `vein.i18n`
  (`Catalog`, `Locale`, `l_time`, `t_count`), `vein.zone.local`, `vein.inflect.pluralize`,
  `vein.cache.Store`, `vein.web` (`Csrf`, `Flash`, `Current`, `CSRF_FIELD`, `METHOD_FIELD`).

## Scope

`pkg/vein/view/page.blood`, `tags.blood`, `asset_tags.blood`, `text.blood` (not
`error_messages`), `numbers.blood`, `fragments.blood`, `contract_tests.blood` and their tests.
Not `form.blood` or `error_messages` (WP-25b, Task 10): both keep `// pending: WP-25`.

## Rulings

- Ruling: `tag` and `void_tag` refuse, besides the brief's list, `noscript xmp plaintext noembed
  noframes portal` (raw-text or never-kept elements in `vein.html` and `vein.dom`); they drop the SVG
  animation attributes `to from values by` with `srcdoc`; and the URL attributes are the builder's
  full list of 17 (`href src action formaction poster cite data background ping manifest
  xlink:href longdesc usemap lowsrc dynsrc codebase imagesrcset`), compared without regard to case.
  — "A tag refuses what the template builder refuses": a `tag` output can sit inside an `svg` in a
  template, where `<set to="javascript:...">` rewrites a link. — An app cannot write those elements
  or attributes through `tag`; it writes them as template literals.
- Ruling: `button_to` with `GET` or `HEAD` is a `get` form with no token; `PUT`, `PATCH`, `DELETE`
  write `_method` in capitals; `OPTIONS` and `CONNECT` post with the token and no override; the
  action is a builder hole, so a refused address writes `action=""`. — A token in a query string
  leaks through logs and `Referer`; capitals match `http.Method`'s names. — **Hand-off WP-23a:**
  method override must accept `PUT`/`PATCH`/`DELETE` in capitals (Rails' readers upcase; comparing
  case-insensitively is safest).
- Ruling: `csrf_meta_tags` writes nothing when the page has no token (`Page.new()`, an app without
  sessions). — Rails writes nothing when protection is off; an empty `csrf-token` misleads
  scripts. — A layout that expects the tags in a mailer gets none.
- Ruling: an asset path the manifest gives that `vein.html.is_safe_url` refuses is treated as
  missing (comment); a preload it refuses is left out; `image_tag` ignores a `src` in `attrs`; the
  import-map output puts each tag on its own line. — Every dynamic piece behind `raw_trusted` goes
  through `escape` or `is_safe_url` (the brief's rule). — None in practice: manifests hold `/assets/`.
- Ruling: `markdown` uses `md.to_html` (`Options.plain()`: raw HTML is escaped, shown as text, not
  rendered), then `sanitize`. The brief's expectation that `markdown("<script>alert(1)</script>**b**")`
  contains `<strong>b</strong>` cannot hold under CommonMark: a line starting `<script>` is an HTML
  block (type 1) that runs to the end of the line, so `**b**` there is never emphasis, with or without
  `unsafe_html` (probed). The test keeps the brief's input and its "no `<script`" assertion, and checks
  emphasis after inline raw HTML on `"x <script>alert(1)</script>**b**"`. — No renderer can give the
  expected value. — Users who type `<b>` in Markdown see it literally.
- Ruling: `simple_format` counts `\r\n` and a lone `\r` as one newline, writes `<br>` with no newline
  after it, joins paragraphs with `\n`, drops newlines before the first and after the last character,
  and answers `<p></p>` for empty text. — Deterministic markup; Rails' `<br />\n` differs only in
  bytes a browser ignores. — Golden strings change if Rails' exact bytes are wanted.
- Ruling: `truncate` counts Unicode scalar values (not grapheme clusters); when the omission alone is
  `length` characters or more, the answer is the omission's first `length` characters. — "Never
  exceeds `length`". — A combining mark can be cut from its base.
- Ruling: `number_to_currency` rounds half away from zero, writes `-$5.10` for negatives and no sign
  for an amount that rounds to zero, and cuts (does not round) an amount too large to rescale. Every
  number setting is looked up in the current locale, then its fallbacks. — Rails' defaults; the
  overflow is above 7.9e26. — None.
- Ruling: `number_to_human_size` rounds half up and, from 1,000 of a unit, to tens ("1020 KB"), with
  exact integer arithmetic; units are fixed English (`Bytes KB MB GB TB PB EB`) since the seam has no
  catalog. — Rails' output. — Locales cannot rename units until the seam gains `needs`.
- Ruling: `time_ago_in_words` uses the absolute distance (future reads like past), rounds half up,
  counts years as whole 365-day years, and asks the catalog through `t_count` only when the locale or
  a fallback has the key (its plural form or `other`), so the English defaults never log a missing
  key. — The brief's table with English defaults. — None.
- Ruling: `cached` treats a stored value that is not UTF-8 as a miss, stores nothing when `body`
  fails, and does not guard against two requests missing together. — Simple and safe. — A slow
  fragment can be computed twice under load.
- Ruling: test layers are per file: `Manifest.Table` (`asset_tags_tests`), `Manifest.Golden`
  (conformance) and `Manifest.Seam` (`contract_tests`). — On 0.0.22 a `priv layer` in one test file
  is not bound in another (free functions and types are). — Three small copies.
- Ruling: `contract_tests`' `Post` answers `Named` as the deriver would (`post`, `posts`); its
  `Fields` bodies still trap for WP-25b. The `.Unwired` request and manifest layers are gone. — The
  `dom_id` tests need a real `Named`. — None.

## Mutation checks (gate 7)

Each guard removed alone; the named tests failed; the guard restored (tree clean afterwards).

| Guard removed | Failing tests |
|---|---|
| M1 refused-tag list (`tag`/`void_tag`) | "a tag refuses what the template builder refuses"; "a tag that runs or loads code writes nothing"; golden table |
| M2 tag-name pattern `[a-z][a-z0-9-]*` | "a tag name outside lower-case letters, digits and dashes writes nothing" |
| M3 `on…` attribute refusal | "an event handler is dropped whatever its case"; "a tag refuses what the template builder refuses"; "a link keeps its address before the other attributes"; "an image keeps its own source and refuses handlers"; golden table |
| M4 `srcdoc` and animation attributes | "srcdoc and the animation values are dropped"; golden table |
| M5 attribute-name pattern | "an attribute name outside the allowed characters is dropped"; golden table |
| M6 URL attribute `is_safe_url` check | "a url attribute keeps only a safe address"; "a tag refuses what the template builder refuses"; "a link escapes its label and keeps a safe address"; "a void tag writes no closing tag"; golden table |
| M7 attribute value escaping | "a value that is not a url is only escaped"; "no text given to a helper adds an element or a handler" (property); four more |
| M8 import-map `<` → `\u003c` | "the import map cannot close its script element"; "every less-than sign in the import map is written as an escape" |
| M9 `link_to` label escaping (extra) | "a link escapes its label and keeps a safe address"; property; golden table |
| M10 `meta_tag` content escaping (extra) | "a meta tag escapes its name and content"; property; golden table |

## Left out

- `form.blood` and `error_messages` (WP-25b): still `// pending: WP-25` (14 pending in `vein_check`).
- `l` adds nothing over `vein.i18n.l_time(vein.zone.local(t), format)`.

## Fix round 1

- W2-24: `button_to` fails closed. An action `vein.html.is_safe_url` refuses answers empty markup for every method; the CSRF token field is written only for a same-site action (one leading `/`, not `//` or `/\`, or a relative address with no scheme or authority). Other actions get no token field and still the `_method` field. Round 2: an action with a control byte (below 0x20 or 0x7F) anywhere is refused (empty markup); one with a leading space is not same-site (no token).
- W2-25: `_method` values are lowercase (`put`, `patch`, `delete`); the pipeline accepts any case.
- Change 1: `button_to` empty for `javascript:`; no token for `https://evil.example/x` and `//evil.example/x`; token and `delete` for `/posts/1`.
- Change 2: tests that pinned `DELETE`, `PUT`, `PATCH` now pin lower case (unit and golden table).
- Change 3: `tag` and `void_tag` refuse `srcset`, `imagesrcset`, `xml:base` and `is`; `style` stays, documented as escaped and not validated.
- Change 4: `markdown` doc says raw HTML is shown as text and the result is sanitised with `Policy.basic`.
- Change 5: private helper comments use `//` in `tags.blood`.
- Hand-off for WP-25b: `Form.open` must apply the same same-site rule for its token field (W2-24).

## Final review fixes

- `cached` doc: a cached fragment must not hold `Form.open`, `button_to`, `csrf_meta_tags` or `javascript_importmap_tags` (per-visitor token, per-request nonce).
- `javascript_importmap_tags` writes `import "application"` only when the import map has an `"application":` entry (two tests); doc says so.
