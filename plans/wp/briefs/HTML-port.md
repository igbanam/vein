# Port brief: Vein onto Blood's first-party `html` (wave 2d Task 2)

`COMMON.md` holds the shared mechanics. Where they differ, the wave 2d lead rulings win: ledger
`## Wave 2d (upstream html, lead)`, H1 (amended) and H4 to H15. The seams are in the amended
contracts: 1, 5, 7, 12 (`vein.web.html`), 13, 16, 17, 22 and 27. Design C3 and 9.4 describe the
gate.

## Header

- Owner decision: "also adopt the first party html from Blood" (2026-12-25). `html` is on the
  approved list (design 5).
- Toolchain: 0.0.23. Upstream is `html` 0.1.0 (`refs/tags/v0.0.23`, commit f3fc22cb). It is pure
  (`caps: []`, no `ffi`), so no package's capability ceiling changes and no grant is needed.
- Branches (H15):
  - Integration branch `w2d/html-port`, cut from `wave-2d` after Task 1 merges.
  - Step 1 commits on it.
  - G1 and G2 are branches `w2d/html-g1` and `w2d/html-g2`, each from `w2d/html-port` after
    step 1, each in its own worktree. They merge back with `--no-ff`.
  - Steps 3 and 4 then commit on `w2d/html-port`.
  - `w2d/html-port` merges into `wave-2d` once, when the whole workspace is green.
- `VEIN_VERSION` becomes `0.3.0` (H3), in step 4.
- Edit tool only, tests first, one assert per fact, commit by explicit paths, never push.

## What "done" means

- Every security test that exists today still passes. "Unchanged" means type renames only:
  `Markup` → `html.Html`, `Markup.raw_trusted` → `html.Html.raw_trusted`, `vein.html.Markup` in
  signatures → `html.Html`, `Hole.write_hole(x, mut b)` → `b.val(x)`. Expected strings do not move.
  There are only two exceptions, both in H6:
  - the `view str` hole becomes `.to_owned()`;
  - the `fuzz:` builder test becomes a native `verify.property`, while the `fuzz:` test keeps
    driving `audit`.
- Gates as in `COMMON.md`, plus: `blood lint pkg apps tools examples` gives 0 findings;
  `blood run vein_check.main` exits 0 with pending 35; `blood run vein_upstream.main -- probes`
  matches; gate 8 is 17/17 at the end.
- Upstream symbols: every `html.*` path the port names (expected: `Html`, `Html.raw_trusted`,
  `as_str`, `into_str`, `empty`, `concat`, `is_empty`, `begin`, `Interpolator`, `.lit`, `.val`,
  `.finish`, `Render`, `decode_entities_in`, `DecodeContext`, `escape_text`, `escape_attr`, `each`,
  `when`, `Url`, `Attrs`) is listed under **Upstream symbols** in the report, with its
  `blood show --sig` at 0.0.23 and the Vein package that uses it. The lead adds them to
  contracts 25, `symbols()`, the inventory and the baseline at merge (P48).

## Step 1: `vein.html` (alone; WP-12's package)

Files: `pkg/vein/html/` (`package.blood`, `markup.blood`, `holes.blood`, `combinators.blood`,
`builder.blood`, `html.blood`, `url.blood` and `scan.blood` unchanged, and every test file).

1. Carry the security tables over first. Rename types in the tests and watch them fail to
   compile:
   - `builder_tests.blood`: 51 tests;
   - `audit_tests.blood`: 10;
   - `contract_tests.blood`: 8;
   - `conformance/positions_tests.blood`: 118 rows;
   - `fuzz_tests.blood`: 3.
2. Add the new tests (H4(5)):
   - **A** refused through `vein.html"..."`, one test per target, each the probe's template:
     `script src`, svg `script href`/`xlink:href`, `base href`, `object data`, `embed src`,
     `iframe src`, `frame src`, `link href`, `meta content`, `p to`.
     Today's tests already cover these; keep them and assert the exact `=""` output.
   - **B**: `javascript:alert(1)` refused in `longdesc`, `usemap`, `lowsrc`, `dynsrc`, `codebase`
     and `manifest`. Assert the exact output `<img longdesc="">`, and so on.
   - **C**: `tel:+15551234` in `href` writes `href=""`, and `is_safe_url("tel:+1")` is false.
   - **Bare upstream record**: one test file `upstream_tests.blood` stating what bare `html"..."`
     writes for one row each of A, B and C, with the exact probe outputs from `plans/upstream.md`.
     Its sentence says it documents upstream, so a change there is noticed.
   - **Decode before the URL scan**: the hole `"'javascript:alert(1)"` in `href` is refused.
     Escaped, it reads `&#39;javascript…`, and without the decode the scan would see `#` first.
   - `html.Url` and `Option<html.Html>` holes in `Text` and in `href`.
3. Implement H5 and H7:
   - `Builder.val<T: html.Render>` renders through a one-hole `html.Interpolator`: data context
     for `Text`, `<p title="…">` for `AttrValue`, cutting the 10-byte prefix and the 2-byte
     suffix with a linear copy. In a URL value it calls `url_hole_allowed` on
     `html.decode_entities_in(text, .Attribute)`.
   - `finish` uses `html.Html.raw_trusted`.
   - Delete `Markup`, `Hole`, `escape`, `empty`, `join`, `when` and `concat`. Move their tests onto
     `html.escape_text`, `html.Html.empty`, `html.each`, `html.when` and `html.Html.concat`, with
     the same expected values.
   - `package.blood` gains `deps: [Dep { name: "html", source: .Blood }]`.
   - A scratch copy built this way passed 71 of 73 tests in Task 1. The other two are H6.
4. Mutation checks (gate 7). Each change below must make the named tests fail; then restore it:
   - Drop the refused-position arm in `val`: the RawText, Tag and AttrUnquoted tests fail.
   - Skip `url_hole_allowed`: "a script url in a link writes nothing" fails.
   - Scan the escaped text instead of the decoded text: the `'javascript:` test fails.
   - Remove `longdesc` from `is_url_attribute`: the B test fails.
   - Call `html.is_safe_url` in place of Vein's rule: the C test fails.
5. `blood test --db … pkg/vein/html/`. Only this package needs to be green at this step. The rest
   of the workspace does not compile until steps 2 to 4 are done.

## Step 2, in parallel

The two groups share no file.

### G1: `vein.dom`, then `vein.richtext`; and `vein.mail`

| Package | Call sites (file: references) | Work |
|---|---|---|
| `vein.dom` | `sanitize.blood`: 8, `entities.blood`: 1 (a comment), `package.blood`: 1, `sanitize_tests.blood`: 1, `serialize_tests.blood`: 1 | `sanitize` returns `html.Html` (`raw_trusted` of the serializer's output). Add `html` to the dependencies. H9: run every entity, parse and sanitiser test with `html.decode_entities_in` in place of `entities.blood`. If all pass, switch and delete the table; if any differ, keep the table and name the test in the WP note. |
| `vein.richtext` | `package.blood`: 1, `contract_tests.blood`: 1, `errors.blood` (variant `Markup`, a name, no change), `richtext.blood` (a comment) | Add `html` to the dependencies. Nothing else unless its rendering exists. |
| `vein.mail` | `message.blood`: 2, `package.blood`: 1, `encode_tests.blood`: 8, `contract_tests.blood`: 1 | `Message.with_html(…, body: html.Html)`. Add `html` to the dependencies. |

Tables to carry over first:

- `vein.dom`: `sanitize_tests.blood` (38), `serialize_tests.blood` (7),
  `conformance/bypass_tests.blood` (3) and `conformance/trees_tests.blood` (2).
- `vein.mail`: `encode_tests.blood` (53). The HTML parts must stay byte-identical; escaping is
  byte-equal (Task 1 probe E).

Mutation: in `sanitize`, drop the URL-scheme check for `href`; a bypass test fails.

### G2: `vein.template`; `vein.web`, then `vein.web.record` and `vein.turbo`

| Package | Call sites | Work |
|---|---|---|
| `vein.template` | `compile.blood`: 7, `emit.blood`: 4, `scan.blood`: 6, `errors.blood`: 1, `source.blood`: 1, `package.blood`: 1; tests `compile_tests`: 5, `golden_tests`: 6, `scan_tests`: 5, `fuzz_tests`: 3, `contract_tests`: 1 | H8: generated functions keep `vein.html.begin` / `Builder.*`; the return type becomes `html.Html`. Goldens change only in that type name. `Position`, `UnsafeHole` and `.map` are unchanged. The package does not depend on `html`. |
| `vein.web` | `pipeline/responses.blood`: 1, `package.blood`: 1, `contract_tests.blood`: 1 | `html(status, body: html.Html)`. Add `html` to the dependencies. |
| `vein.web.record` | `diagnostic.blood`: 8, `package.blood`: 1 | Type rename. Add `html` to the dependencies. |
| `vein.turbo` | `streams.blood`: 5, `frames.blood`: 1, `package.blood`: 1, `contract_tests.blood`: 6 | Type rename on `frame`, `stream`, `respond`, `stream_from` and `broadcast`. Add `html` to the dependencies. Stream bodies stay byte-identical. |

Tables to carry over first:

- `vein.template`: `golden_tests.blood` (9) and the template-line error tests (UnsafeHole at the
  template's line).
- `vein.turbo`: `contract_tests.blood` (2).

Mutation: in `vein.template`, skip `audit` in `compile`; the UnsafeHole test fails.

## Step 3: `vein.view`, `vein.testing`, `vein.assets`

These packages need both G1 and G2 merged.

| Package | Call sites | Work |
|---|---|---|
| `vein.view` | `tags.blood`: 32, `form.blood`: 29, `asset_tags.blood`: 15, `page.blood`: 5, `text.blood`: 4 (incl. `vein.dom.sanitize` at `:166`), `fragments.blood`: 2, `package.blood`: 1; tests `conformance/markup_tests`: 15, `page_tests`: 4, `contract_tests`: 4, `fragments_tests`: 5, `tags_tests`: 2 | H10: type rename. `escape(x)` becomes `vein.html"${x}"` (Text) or `html.escape_attr` (attribute text), and `empty`/`concat` become `html.Html.empty`/`concat`. Attribute and URL parameters stay `(str, str)`/`str`, with no `html.Attrs`, `Url` or `Buffer`. P79 keeps `vein.html.is_safe_url`. Add `html` to the dependencies. |
| `vein.testing` | `package.blood`: 1 | No code names markup. It builds again once `vein.dom` and `vein.mail` are ported. The `vein.html` edge stays (contracts 1). |
| `vein.assets` | `package.blood`: 1 | No code change. The edge stays. |

Tables to carry over first: `conformance/markup_tests.blood` (13) and
`conformance/form_markup_tests.blood` (2). Form goldens must be byte-identical, including the CSRF
and method-override fields.

Mutation: in `tag`, drop `is_safe_url`; the `javascript:` link test fails.

## Step 4: `vein.gen`, then `apps/vein`, then `examples/blog`

| Part | Call sites | Work |
|---|---|---|
| `vein.gen` | `graph.blood`: 11, `generators/app/site.blood`: 1 (`LAYOUT_TEXT` `content: vein.html.Markup` → `html.Html`), `generators/app/manifest.blood`: 1, tests `app_tests`: 5, `app/api_tests`: 1 | H12: full apps gain `Dep { name: "html", source: .Blood }` with no grant. Check whether `--api` apps name any `html` symbol; if not, they get no `html`. `package_graph()` adds `html` to the rows contracts 1 lists. `VEIN_VERSION = "0.3.0"`. Compile proof: a scratch app in `examples/zzapp/`, deleted before committing. |
| `tools/vein-check` | `table.blood`: 12, `rules_tests.blood`: 7, `manifest_tests.blood`: 1 | `table.blood` follows contracts 1. `graph_tests` holds it equal to `package_graph()`. |
| `apps/vein` | `audit.blood`: 9, `views_cmd.blood`: 2, `package.blood`: 1, `scaffold_views_tests.blood`: 9, `check_cmd_tests.blood`: 3 | H13: `builder_calls` adds `html"` and `html.strict"`, counted only when the character before them is not `.` or an identifier character; and `html.begin(`, `html.strict.begin(`, `html.build(` and `html.Buffer`. Tests: one finding each for a bare `html"<p>${x}</p>"`, `html.strict"…"`, `html.Html.raw_trusted(…)`, `html.Attrs.new().raw_trusted(…)`, `html.Buffer.new()` and `html.build(`. No finding for `vein.html"…"` or for anything in `gen/`. Mutation: remove `html"` from the list, and the bare-`html"` test fails. |
| `examples/blog` | `gen/views/posts.blood`: 10, `layouts.blood`: 2, `home.blood`: 2, `package.blood`: 1 | Regenerate with the new `vein` (`vein views`, then the generators' layout). Add `html` to `package.blood`. The blog's tests and gate 6 pass. |

## Other files that mention `vein.html` (no change needed)

- `tools/vein-upstream/probes/tagged_string` and `direct_builder` are kept probes of fact F3, with their own types.
- `tools/vein-upstream/calls.blood` (C3) and `spikes/process_model/site.blood` are a call and a
  spike. Leave them.

## Left for Task 3 (exit)

The public site documents the released v0.2.0, so it changes with v0.3.0, not in this port:

- `site/index.html`, `site/docs/views/index.html`, `site/docs/mail/index.html`,
  `site/docs/first-pulse/index.html` and `site/assets/js/demos.js` name `vein.html.Markup`.
  `site/docs/views/index.html` also names `vein.html.join`.
- On release they become `html.Html` and `html.each`. The views page gains one paragraph on the
  gate, and the samples are re-synced with the regenerated blog.

## Can the port be split?

Yes, after step 1:

- **G1** (`vein.dom` → `vein.richtext`, plus `vein.mail`) and **G2** (`vein.template`, plus
  `vein.web` → `vein.web.record`, `vein.turbo`) are independent. They touch disjoint folders, and
  neither group's packages depend on the other's.
- `vein.view` cannot join G2, because it calls `vein.dom.sanitize`. `vein.testing` cannot either,
  because it depends on `vein.dom` and `vein.mail`. Both are step 3.
- `vein.gen`, `apps/vein` and `examples/blog` are sequential (step 4).
- At most three strong sessions run at once (D10): two in step 2, then one.

## Report

Use the `COMMON.md` shape. Add for each step: the counts of carried-over tests (old count → new
count), the new tests by name, the mutation results, and the H9 entity decision with its evidence.
