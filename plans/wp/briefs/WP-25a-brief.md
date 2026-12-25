# WP-25a brief: Task 9: `vein.view` pages, tags and text (WP-25a)

Branch `w2/wp-25a-view`, worktree `../vein.worktrees/wp-25a-view`, cut from `wave-2a` (trunk `wave-2a`, prefix `w2`). Merged into `wave-2a` with `--no-ff` by the lead. Starts after Task 5 (WP-22) has merged into `wave-2a`.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2a conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.9, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 13; section 1 for the dependency graph and test dependencies.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 2a.
5. The hand-offs on your STATUS row in `plans/STATUS.md`:
   - WP-25a: vein.view helpers. Depends on WP-22, WP-02, WP-10, WP-12, WP-14a, WP-14b, WP-15, WP-16, WP-18, WP-19. Built in two parts (P72); `plans/wp_map.yml` keeps one `WP-25` entry for WP-25a and WP-25b. Hand-offs: from W1-11, `meta_tag` (P69) and the csrf, stylesheet and importmap tags go through `escape` + `raw_trusted`; from WP-14b, a `strip_tags` conformance test; from WP-15/WP-16, the `l` helper (P69) takes a `Timestamp` and needs `Zone`; from WP-10, `Named` with singular == plural collides for route helpers; from WP-26, helpers for `link href` and `script src` values (P79 `is_safe_url`). Hand-off WP-1B: `Page.new`/`Page.current` must exist before a generated view taking `Page` can be called.
6. Your note `plans/wp/WP-25a.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |
| P69 | `vein.view` gains `meta_tag(name: str, content: str) -> Markup`, `l(t: std.time.Timestamp, format: str = "default") -> str needs { vein.zone.Zone, vein.i18n.Catalog, vein.i18n.Locale }` and `Form.password_field(f, field, attrs)`. | Hand-offs W1-11, P52 and the wave 1 review (password inputs are never prefilled). | Three functions. |
| P79 | `vein.html` gains `pub fn is_safe_url(text: str) -> bool`: the hole rule's verdict for a whole value. | `vein.view.tag` writes attributes it cannot route through a template hole, and must apply the same rule. | One function. |
| P80 | `vein.web` gains `pub const CSRF_FIELD: str = "authenticity_token"`, `CSRF_HEADER: str = "X-CSRF-Token"` and `METHOD_FIELD: str = "_method"`. | The pipeline, the view helpers and the test browser must agree on three names. | Three constants. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from request data; every parser of untrusted input has limits, a fuzz test and a large-input test; SQL values only as bound parameters; keyed cryptography only through `vein.crypto`; no secrets in errors or logs; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

### Task 9: `vein.view` pages, tags and text (WP-25a)

Starts after Task 5 has merged.

**Files:**
- Modify: `pkg/vein/view/page.blood`, `tags.blood`, `asset_tags.blood`, `text.blood`, `numbers.blood`, `fragments.blood`, `contract_tests.blood` (its `.Unwired` layers go; tests provide the `.Memory` layers)
- Test: `pkg/vein/view/page_tests.blood`, `tags_tests.blood`, `asset_tags_tests.blood`, `text_tests.blood`, `numbers_tests.blood`, `fragments_tests.blood`, `conformance/markup_tests.blood`

**Interfaces:**
- Consumes: `vein.html` (the tagged string, `escape`, `raw_trusted`, `is_safe_url`, `join`, `concat`); `vein.web.Csrf`, `Flash`, `Current`, `CSRF_FIELD`, `METHOD_FIELD`; `vein.assets.Manifest`; `vein.i18n.Catalog`, `Locale`, `l_time`; `vein.zone.local`; `vein.inflect`; `vein.dom.sanitize`, `Policy.basic`; `md`; `decimal.Decimal`; `vein.cache.Store`.
- Produces: everything in contracts 13 except `Form` and `error_messages` (Task 10), plus `meta_tag` and `l`.

**Decisions:**
- **Markup is built two ways only:** the `vein.html"..."` string wherever every hole sits in a position the builder accepts, and `escape` plus `Markup.raw_trusted` for the tags whose values the builder refuses on purpose (`link href`, `script src`, `meta content`, W1-11). Each `raw_trusted` call sits in a function whose every dynamic piece went through `escape` or `is_safe_url` first, and carries a one-line comment saying so.
- **`Page.current()`** takes the token from `Csrf.token()` (which starts a session), the nonce, the flash and the path. `Page.new()` is empty. `fill` replaces a slot; a slot never filled reads as empty markup.
- **`tag(name, attrs, body)` and `void_tag`:** the name must be `[a-z][a-z0-9-]*` and none of `script style iframe object embed base link meta frame frameset applet template`; otherwise the answer is empty markup. An attribute is dropped when its name is not `[A-Za-z_:][A-Za-z0-9_:.-]*`, starts with `on` in any case, or is `srcdoc`; a URL attribute (`href src action formaction poster cite data background`) is dropped when `vein.html.is_safe_url` refuses its value. Values and body text are escaped.
- **`link_to(label, href, attrs)`** escapes the label. **`button_to(label, action, method, page)`** is a `post` form with the CSRF field, a `_method` field for `PUT`, `PATCH` and `DELETE`, and one button.
- **Asset tags:** `stylesheet_link_tag` writes `<link rel="stylesheet" href="...">`; `image_tag` writes `<img src="..." alt="">` (an `alt` given in `attrs` wins); `javascript_importmap_tags(page)` writes the import map in a `<script type="importmap" nonce="...">` with every `<` in the JSON written as `\u003c`, one `<link rel="modulepreload">` per preload, and `<script type="module" nonce="...">import "application"</script>`. A logical name the manifest does not know writes `<!-- missing asset: NAME -->` with the name escaped.
- **`csrf_meta_tags(page)`** writes `<meta name="csrf-param" content="authenticity_token">` and `<meta name="csrf-token" content="TOKEN">`. **`meta_tag(name, content)`** escapes both.
- **`dom_id<T>(id, prefix)`** is `<singular>_<id>`, or `<prefix>_<singular>_<id>`.
- **Text:** `simple_format` escapes, wraps paragraphs split on blank lines in `<p>`, and turns single line breaks into `<br>`. `truncate(text, length, omission)` counts characters and never exceeds `length` including the omission. `pluralize(count, singular)` is `"1 post"`, `"2 posts"` through `vein.inflect`.
- **Numbers:** `number_with_delimiter` groups by three with the locale's `number.format.delimiter` (default `,`). `number_to_currency` uses `number.currency.format.unit` (default `$`), two decimals, the delimiter and `number.format.separator` (default `.`). `number_to_human_size` uses 1,024 steps and at most three significant digits: `0 Bytes`, `1 Byte`, `1.21 KB`, `1.5 MB`.
- **`time_ago_in_words(t)`** follows this table against the clock, with texts from `datetime.distance_in_words.*` and these English defaults: under 30 s "less than a minute"; under 90 s "1 minute"; under 45 min "N minutes"; under 90 min "about 1 hour"; under 24 h "about N hours"; under 42 h "1 day"; under 30 d "N days"; under 45 d "about 1 month"; under 365 d "N months"; else "about N years".
- **`l(t, format)`** is `vein.i18n.l_time(vein.zone.local(t), format)`.
- **`sanitize(html)`** is `vein.dom.sanitize(html, Policy.basic())`. **`markdown(text)`** renders with `md` and sanitises the result the same way. **`cached(key, ttl, body)`** stores the markup's text under `vein.view:<key>`; a hit is trusted as markup this app rendered, and the doc says the cache must not be writable by anything else.

- [ ] **Step 1: Write the golden table and the failing tests**

`conformance/markup_tests.blood`: one row per helper with fixed inputs and the exact markup, written from the Decisions before any run. At least:

```blood
test "a link escapes its label and keeps a safe address" {
    assert link_to("a < b", "/posts/1").as_str() == "<a href=\"/posts/1\">a &lt; b</a>"
    assert !link_to("x", "javascript:alert(1)").as_str().contains("javascript")
}
test "a tag refuses what the template builder refuses" {
    assert tag("script", [], vein.html.escape("x")).as_str() == ""
    assert tag("p", [("onclick", "x()"), ("class", "a\"b")], vein.html.escape("t")).as_str() == "<p class=\"a&quot;b\">t</p>"
    assert tag("a", [("href", "data:text/html,x")], vein.html.escape("t")).as_str() == "<a>t</a>"
}
test "the csrf meta tags name the field and carry the token" { ... page.csrf_token "tok\"en" → content="tok&quot;en" ... }
test "the import map cannot close its script element" { ... a manifest whose JSON holds "</script>" → the import map script's text contains "\\u003c/script" and no "</script" before its own closer ... }
test "a missing asset is a comment, not a broken tag" { ... }
test "truncate counts characters and includes the omission" { assert truncate("naïve café", 8) == "naïve..." }
test "sizes read in bytes, kilobytes and megabytes" { ... 0, 1, 1239, 1_572_864 → "0 Bytes", "1 Byte", "1.21 KB", "1.5 MB" ... }
test "a duration reads as words" { ... one row per line of the table ... }
test "markdown cannot smuggle a script" { ... markdown("<script>alert(1)</script>**b**") has no "<script" and has "<strong>b</strong>" ... }
test "stripped text is escaped when it meets markup" {
    let text = vein.dom.strip_tags("<<b>script>alert(1)</script>")
    assert !vein.html"<p>${text}</p>".as_str().contains("<script")
}
test "a cached fragment is computed once" { ... }
```

Run: `blood test pkg/vein/view/`. Expected: FAIL.

- [ ] **Step 2: Implement the six files; run until every test passes**

- [ ] **Step 3: Property test**

`verify.property(seed: 25, trials: 300)`: for any text as label, attribute value, slot body or meta content, each helper's output parses with `vein.dom.parse_fragment` to exactly the elements the helper writes (no extra element, no attribute starting with `on`).

- [ ] **Step 4: Gates and commit**

Run gates 1, 2, 3 and 6. Expected: all pass. `Form` and `error_messages` keep `// pending: WP-25`.

```sh
git add -- pkg/vein/view/page.blood pkg/vein/view/tags.blood pkg/vein/view/asset_tags.blood pkg/vein/view/text.blood pkg/vein/view/numbers.blood pkg/vein/view/fragments.blood pkg/vein/view/contract_tests.blood pkg/vein/view/page_tests.blood pkg/vein/view/tags_tests.blood pkg/vein/view/asset_tags_tests.blood pkg/vein/view/text_tests.blood pkg/vein/view/numbers_tests.blood pkg/vein/view/fragments_tests.blood pkg/vein/view/conformance plans/wp/WP-25a.md
git commit -m "feat(vein.view): pages, tags, asset tags, text and number helpers (WP-25a)"
```

---
