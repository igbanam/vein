# Task 0 report: the Lexxy spike (throwaway)

> Wave 5's Task 0 (WP-5-spike), copied by Task 1 (WP-5-open) from the lead's SDD folder
> (`.superpowers/sdd/2026-12-30-vein-wave-5-editor/task-0-report.md`, git-ignored) on 2026-12-30,
> unchanged below this note. The scratch paths are the spike's machine-local folders, kept as
> text; nothing in them is part of the repository. Its amendments to the rulings are W5-15
> (ledger, "Wave 5 (lead)").

Status: DONE_WITH_CONCERNS. All seven findings pass in Chromium, Firefox and WebKit. The
concerns: the policy violations are more varied and more numerous than design 8 and E8 say (they
are not only #1369), and two of them are `img-src data:`, which `img-src 'self' blob:` does not
cover. None of them breaks editing, uploading, saving or the edit round trip. No ruling has to
change for the design to work. W5-8's CSS list and the known-limits text need amending (see
"Ruling changes proposed").

Nothing was committed and no repository file was edited. Scratch folder (kept):
`/private/tmp/claude-501/-Users-igbanam-projects-igbanam-vein/02dfa0dd-c64e-42fa-a41d-c5c929f1aa27/scratchpad/task0/`
(written `$S` below).

## Setup as run

- Toolchain `blood 0.0.25 (store vintage #e480e909)`. `vein` built from the trunk worktree
  `vein.worktrees/wave-5` at `7c27509` (v0.6.0 code) with
  `blood build --db $S/store veincli.main -o $S/bin/vein` (5.6 s wall); `vein about` prints
  `vein 0.6.0`. The worktree and the main checkout stayed clean (`git status --short` empty in
  both). `ls ~/.cache/blood/v1/ws | wc -l`: 7 before, 6 after.
- The app: `vein new spike --vein-path <worktree>` then
  `vein generate scaffold Post title:str body:rich_text` (`title:string` is refused: 0.6.0's kind
  is `str`). The app has its own store (`BLOOD_DB=$S/spike-store`). The first `blood check`
  with the vein store warned that the store belonged to the worktree and was "using its checkout
  root", so every app command after that used `$S/spike-store`. `vein db migrate` applied 5
  migrations, then `blood check` gave `ok: check` and `vein build` succeeded.
- The gem: `https://rubygems.org/downloads/lexxy-1.0.7.gem`, SHA-256
  `6974a643c25583b8a3eaa0a32abf99f0fabcdc91856a8e534fdfd0eadb8ecc40`, 2,392,576 bytes. It was
  downloaded into its own empty folder (`$S/gem-dl/`) and extracted with `tar` (outer tar, then
  `data.tar.gz`). Nothing from it was run. rubygems.org lists 1.0.7 as the newest version
  (created 2026-12-29T22:21:44Z).
- What went into the app:
  - `assets/vendor/lexxy.js`: the gem's `lexxy.min.js`, renamed.
  - The gem's four CSS files under their own names.
  - `assets/vein/editor_upload.js`: a hand-written W5-5 stand-in, 3,214 bytes, that exports only
    `class DirectUpload`. Copy: `$S/spike/assets/vein/editor_upload.js`.
  - Two pins in `config/importmap.toml`: `"lexxy" = "vendor/lexxy.js"` and
    `"@rails/activestorage" = "vein/editor_upload.js"`.
  - `app/controllers/embeds.blood`, with:
    - `POST /vein/richtext/embeds` mounted in `Site` with its controller in `Site.Web`, so CSRF
      and the session apply. The route takes a JSON body of at most 1 KiB (413 above that, 422
      for anything else) and calls `vein.storage.blob_from_signed` (404 when that fails). It
      answers `{"ref":R,"url":P}`, where `R = vein.richtext.embed_ref(blob)` and
      `P = vein.storage.signed_path(blob, 1 h)`.
    - `from_editor`, which uses `vein.dom.sanitize_embeds` to turn
      `action-text-attachment[sgid]` into `<vein-embed ref>`.
    - `to_editor`, which verifies the reference, calls `vein.storage.find` and writes
      `<action-text-attachment sgid url content-type filename filesize>`.
    - `editor_tags`, the W5-8 shape through `raw_trusted`, with three CSS links (see the
      W5-8 change below).
    - `spike_policy()`, which is `vein.richtext.policy()` plus W5-7's tags and attributes. The
      model writes with `write_with(..., from_editor(body), spike_policy())`, and `edit` fills
      the editor with `to_editor`. `render` was left unchanged.
  - The form's `rich.text_area("body")` is replaced by `spike.editor_tags("post[body]",
    "post_body", text.body)`.
- The policy: in 0.6.0, `web.content_security_policy` is not a settings key (the generated
  `main.blood` builds `vein.web.Config` without it, and the `app.toml` line had no effect). The
  workaround was one line in `web_config`:
  `content_security_policy: "${vein.web.Config {}.content_security_policy}; img-src 'self' blob:"`.
  The header served was `default-src 'self'; script-src 'self' 'nonce-…'; style-src 'self'
  'sha256-WAyOw4V+FqDc35lQPyRADLBWbuNK8ahvYEaQIYF1+Ps='; base-uri 'self'; img-src 'self' blob:`.
- The servers:
  - Development, `./spike serve` on port 3917 (asset paths not digested).
  - Production, `VEIN_ENV=production` on port 3918 with `force_tls` off, `hosts=localhost`, no
    trusted proxies and a plain cookie name. Asset paths are digested, e.g.
    `/assets/vendor/lexxy-12cd5c8b1098228c.js`.
- The browsers: npm `playwright@1.65.2`, whose `browsers.json` names chromium 1255 (1.65.0 names
  1254, 1.66.0 names 1259). The run used Chromium 159.0.8154.6 (the installed 1255, symlinked),
  Firefox 159.0 (1572) and WebKit 27.2 (2388). Firefox and WebKit were installed into
  `$S/pw/browsers` in about 21 s.
- The scripts, in `$S/pw/`:
  - `drive.js`: the whole of Task 0 step 2 plus the attribute experiments.
  - `summary.js`.
  - `diag.js` and `diag-webkit.js`: find where each violation comes from by serving the gem's
    unminified `lexxy.js` and recording stacks of inline-style writes.
  - `control.js`: the same edit page with and without the policy, and Turbo's progress bar.
  - `during.js`: the editor during an upload, and the code-language picker.
- Outputs are in `$S/out/<browser>/` (`result.json`, the HTML files, screenshots `01`–`10`) and
  `$S/out/chromium-production/`. All servers and browsers were stopped (`pgrep` shows none).

## Findings a–g

### (a) Violations by kind: counted; more kinds than expected

These are counts for one full run of the drive: two Turbo visits, formatted text, lists, a link,
a divider, a code block, a 3×3 table, an image, a PDF, save, edit, save unchanged, and the
attribute experiments. Each was recorded by a `securitypolicyviolation` listener and matched
against console errors. Chromium development and Chromium production give identical counts.

| Kind | Chromium | Firefox | WebKit | Source (from stacks against the unminified build) |
|---|---|---|---|---|
| `style-src-attr` while a table exists | 180 | 180 | about 200 | Lexxy's table export: `WrappedTableNode.exportDOM().after` does `createElement("figure", …, clonedTable.outerHTML)` (an `innerHTML` set), and the HTML Lexical gives for the table carries inline `style` on the table and its cells. It fires on every value export (each edit) once a table exists: 9 for a 3×3 table on each export, 9 when an edit page with that table opens. |
| `style-src-attr`, formatted text (WebKit only) | 0 | 0 | about 830 | DOMPurify's `_initDocument` (`DOMParser.parseFromString`) parses Lexical's export, which carries `style=` (Lexical's text spans). WebKit applies the page policy to that document; Chromium and Firefox do not. This is #1369's family: one report per styled run on each export, so hundreds while typing. |
| `style-src-attr`, upload buttons | 1 per click | same | same | `#dispatchUploadAttachment` makes the hidden `<input type=file>` with `style: "display: none;"` (through `element.style = …`). Nothing visible results in the screenshots. |
| `img-src data:`, image upload | 1 per image | same | same | `loadFileIntoImage` uses `FileReader.readAsDataURL` for the placeholder while uploading (to "set dimensions and prevent vertical shifting"). The policy refuses it, so the placeholder shows the progress bar, the name and the size, with no image (`$S/out/chromium-during-upload.png`), and Lexxy never learns the width and height. `img-src 'self' blob:` does not cover this. |
| `img-src data:`, code block | 1 per page that shows the language picker | same | same | `lexxy-editor.css` draws the `<select>` chevron with `url("data:image/svg+xml,…")`, so the chevron is missing. |
| `style-src-elem` | 0 | 0 | 9 | Not Lexxy, not Vein: one per Playwright screenshot (Playwright injects a caret-hiding `<style>`); the count equals the number of screenshots. Turbo's progress bar on a slow visit with no editor gives 0 violations in all three browsers (`control.js`), so the hash works. |

Totals: Chromium 182, Firefox 182 (Firefox also logs "Prevented too many CSP reports"), WebKit
1,043, of which 1,034 are real. No script was blocked. No `script-src`, `default-src`,
`connect-src` or `font-src` report appeared in any browser. Formatted text, lists, links,
headings, quotes and dividers cause 0 reports in Chromium and Firefox. Plain load and the Turbo
visit cause 0 reports in all three.

Functional effect: none found. Editing, the table, uploads, saving and the round trip all work.
With the policy bypassed (`control.js`, `bypassCSP`) the page looks the same, apart from the
missing chevron and the missing upload placeholder image. The table shows no grid lines in the
editor with or without the policy, so that is Lexxy's CSS, not the policy
(`$S/out/*-control-edit-{csp,nocsp}.png`).

### (b) The template trick works: Lexxy loads exactly `url`

With `data-blob-url-template=":signed_id"` and the stand-in answering `signed_id: url`,
`previewable: false`, the editor image's `src` after the swap is exactly the embed route's
`url`, for example
`/vein/files/v1.LQzL4f…/red-blue.png` (`naturalWidth` 120 in all three browsers). The exported
attachment's `url=` is the same path. Lexxy makes no preview poll: nothing calls `fetch` and no
`preview_status_url` is used.

### (c) The module script runs once after a Turbo visit

The test: `/posts` loaded directly, a `window` marker set, a click on "New post", then
"All posts", then "New post" again. The marker survives, so these were Turbo visits.
`customElements.define("lexxy-editor")` is called once in total, and so is every other Lexxy
element (`lexxy-toolbar`, `lexxy-code-language-picker`, …). The page holds one
`script[src*=lexxy]`. There is no "already defined" error, and the editor accepts typing after
the visit (value `<p>typed after turbo visit</p>`). The import map from the first full load
resolves `lexxy` to the same URL as the body's `<script src>`. In production that URL is
`/assets/vendor/lexxy-12cd5c8b1098228c.js`, so the module map de-duplicates it. Same result in
Chromium, Firefox, WebKit and production.

### (d) What Lexxy's value holds: W5-7 covers it; tables are well formed

The exact HTML Lexxy submitted (Chromium; Firefox and WebKit byte-identical apart from the
signed tokens) is in `$S/out/chromium/submitted-new.html`. Turbo submitted it
`application/x-www-form-urlencoded` under `post[body]`. Elements and attributes:

- `p`, `br`, `strong`, `em`, `s`, `u`, `code` (inline), `h2` (and `h3`/`h4` with this
  `headings`), `ul`, `ol`, `li[value]`, `blockquote`, `a[href]`, `hr`.
- `pre[data-language][data-highlight-language]`, holding text with `<br>` line breaks and no
  Prism spans, even with a language picked: `<pre data-language="js" data-highlight-language="js">`.
- `figure[class="lexxy-content__table-wrapper"] > table > tbody > tr > th[class="lexxy-content__table-cell--header"] | td`,
  with a `<p>` in every cell. Lexxy's default table makes the first row and the first column
  header cells.
- `action-text-attachment[sgid url alt caption content-type filename filesize presentation="gallery"]`,
  empty, at block level. `width` and `height` are missing because the `data:` placeholder never
  loads (see a).

Stored after `from_editor` and `write_with` under the W5-7 policy (`$S/out/chromium/stored-1.html`):
`li value`, `data-highlight-language` and both `class` attributes are dropped. `<figure>` stays
around the table. Each attachment becomes `<vein-embed ref="R"></vein-embed>`.

Not seen in this configuration: `thead`, `tfoot`, `caption`, `colgroup`, `col`, `colspan`,
`rowspan`, `scope`, `img`, `span`, `style`. Merged cells, through Lexxy's table tools, were not
exercised.

Tables do not rely on implied end tags: every `tr`, `th` and `td` is closed and `tbody` is
explicit. So no `vein.dom` work package is needed (design 7).

### (e) What the edit form must give Lexxy: W5-6's list exactly

Each variant was set through `editor.value = …` and the result inspected; the data is in
`result.json` under `variants`.

| Attribute left out | Image (`image/png`) | File (`application/pdf`) |
|---|---|---|
| none (W5-6's `sgid url content-type filename filesize`) | shown as an image | shown as a file card: icon, name, "583.00 B" |
| `url` | `img src="null"`, a request to `/posts/N/null` (404), broken image | still a card; the export loses `url` |
| `content-type` | shown as a file card, not an image | card |
| `filename` | image shows; the caption label and the type class become `unknown` | card says "unknown" |
| `filesize` | no visible change | the size is missing from the card |

`previewable` is not needed: Lexxy previews any `image/*` except SVG. Lexxy's export adds
`alt=""`, `caption=""` and `presentation="gallery"` on its own. W5-6's five attributes are all
needed and nothing has to be added.

The round trip passed in every browser. Edit page → save unchanged stored a body byte-identical
to the first save (`storedSame: true`; `stored-1.html` = `stored-2.html`). The rendered show page
has the image (`naturalWidth` 120) and the PDF link.

### (f) `vein_upload.js` does not seize the editor's form

At save, the form holds 0 `input[type=file][data-direct-upload-url]`. Lexxy's own file input is
in the form but has no `name` and no `data-direct-upload-url`. No `vein:upload:*` event fired,
and the form submitted normally through Turbo. The stand-in's requests were
`POST /vein/files/direct_uploads` (the four keys), the disk `PUT`, and
`POST /vein/richtext/embeds {"signed_id":…}`, each carrying `X-CSRF-Token`.

### (g) The `blob:` preview shows, and the tab shows only the image

With the server copy held back 3 s, the editor image is `blob:http://localhost:3917/<uuid>`,
`complete`, 120×80, with no console error, in all three browsers (`04-blob-preview.png`).

Opened in a new tab, it gives in Chromium and Firefox a browser image document holding one
`<img>` and 0 scripts (`05-blob-tab.png`). In WebKit, `page.goto(blob:)` from an unrelated page
fails with "WebKitBlobResource error 1"; opened with `window.open` from the page it shows only
the `<img>`, with 0 scripts (`$S/out/webkit-blob-tab-via-open.png`).

Lexxy revokes the `blob:` URL as soon as the server copy loads, so the URL lives only for that
moment.

## Gem files

From `lexxy-1.0.7.gem` (`data.tar.gz`), as `size  SHA-256`:

| File | Bytes | SHA-256 |
|---|---|---|
| `app/assets/javascript/lexxy.min.js` (the one to vendor; the spike's `assets/vendor/lexxy.js` has the same SHA-256) | 831,972 | `12cd5c8b1098228cf2fe20559c8b3c67db71eb0086f4e93bb170ff904a1ee723` |
| `app/assets/javascript/lexxy.min.js.br` | 210,623 | `6c6b249c9e387e50912b60d5958d264436b680f6885eb40fb70a05fc37f98832` |
| `app/assets/javascript/lexxy.min.js.gz` | 256,693 | `16fb9ae65f06cd6a8b18d13cba6eb800dde8040843d5c9922adf4747ebd1ba6e` |
| `app/assets/javascript/lexxy.js` (unminified) | 1,311,323 | `69389d7d7791b2d6ea626751f9e35d3740560b6106ecf5da88a38a461fe40ebe` |
| `app/assets/javascript/lexxy.js.br` | 301,285 | `54f51e78b50faadc97eacef219e6e3f3e2daf3473ce15eacef8e8b70f582a3d1` |
| `app/assets/javascript/lexxy.js.gz` | 372,402 | `f94b5a29963422293c90f2f7a050653adcfd2d769c80376e808380fc615fb304` |
| `app/assets/javascript/lexxy.js.map` | 3,116,452 | `8a6cf57edc022daccce369acb38be08f32ec02b3d888863afde4e82cd92da23c` |
| `app/assets/stylesheets/lexxy.css` | 67 | `340cd4805763af49bc44a8547fa4fec7b284a55b8aee45b2c8016f95f0a5a478` |
| `app/assets/stylesheets/lexxy-variables.css` | 3,544 | `37ae0c15bd09b3293820948d24a3114a0cf6db9dbb07f0cca2ad61b367acc09f` |
| `app/assets/stylesheets/lexxy-content.css` | 12,045 | `11c862182e9f762eb8b5092f316b435678039a717df8c7dfe6a47f802fce88e7` |
| `app/assets/stylesheets/lexxy-editor.css` | 34,985 | `5a1f878ddbf9149891612cd9b75a627d9f3c3c685a59bef142b8c1b5110fb3f4` |
| `MIT-LICENSE` ("Copyright Jorge Manrubia") | — | `0f49a7faacbb216dfad40aa649bba6825b0ab886c31ddcad2737c2465de68507` |

Vein's digested asset name `lexxy-12cd5c8b1098228c.js` is the first 16 hex digits of that
SHA-256. Task 2 recomputes every checksum before showing the owner anyway (D10).

The gem holds four CSS files, not three:

- `lexxy.css` is only `@import url("lexxy-content.css"); @import url("lexxy-editor.css");`.
- `lexxy-content.css` and `lexxy-editor.css` each start with `@import url("lexxy-variables.css")`.
- Vein's asset build rewrites these `@import`s to the digested absolute paths, e.g.
  `@import url("/assets/vendor/lexxy-variables-37ae0c15bd09b329.css")`. That is why the digest
  of the content and editor files differs from their SHA-256.

The rest of the gem is Ruby (`lib/`), two ERB partials, a Rakefile and `config/ci.rb`; none of
it is needed.

Imports in `lexxy.min.js`:

- No static `import … from`.
- Exactly one dynamic `import("@rails/activestorage")`, then `new e(this.file,this.uploadUrl,this)`.
- The file ends in a named `export{…}` list (`ActionTextAttachmentNode`, `configure`,
  `highlightCode`, …).
- No `import.meta` and no `//# sourceMappingURL`.

Bundled libraries (from the gem's `lexxy.js.map` sources):

- `lexical` 0.53.0 and 14 `@lexical/*` packages: selection, extension, utils, html, list, a11y,
  link, clipboard, dragon, plain-text, rich-text, history, code-core, markdown, table,
  code-prism.
- `prismjs`: its banner says "@license MIT".
- `dompurify` 3.4.17: "Apache license 2.0 and Mozilla Public License 2.0".
- `marked`.
- **`@preact/signals-core`**: not named in design 3 or W5-3. `NOTICES` must carry it as well.

Only DOMPurify and Prism carry banners in the minified file. Task 2 must get the versions of
marked, Prism and the signals library from the npm `@37signals/lexxy@1.0.7` lock or
`package.json`, not from the bundle.

## Extra findings

1. **Network.** Lexxy made no request the design did not expect, in any browser. There was no
   other origin, no font, no Prism autoloader XHR and no preview-status poll. Beyond the app's
   own pages and assets, the only requests were the protocol's three and a `GET blob:` (the
   local preview). `/posts/N/null` appeared only in the variant with `url` left out, which
   `to_editor` never writes, because a gone blob is left out whole.
2. **`web.content_security_policy` is not a setting in 0.6.0.** An app changes it only in
   `main.blood`'s `web_config`, so W5-10's settings key `web.editor_images` is the right shape.
   Task 7 must add it to `web_config` in the generated `main.blood` (`@config.Config(key:
   "web.editor_images")`). An app made by 0.6.0 needs that line by hand, or `vein generate
   editor` edits it.
3. **The stand-in.** Lexxy constructs `DirectUpload(file, url, this)` and only then assigns
   `upload.delegate`, so the stand-in must read `this.delegate` when it calls, not keep the
   constructor's. W5-5's "a writable `delegate`" is right. The spike stand-in (3,214 bytes,
   comments included) fits W5-5's 6,144-byte budget with room to spare.
4. **The `highlight` setting.** `highlight='{"buttons":{"color":[],"background-color":[]}}'`
   leaves the paint-bucket button in the toolbar, opening an empty panel. No `style` reached a
   saved body. This is cosmetic. Lexxy 1.0.7 has no documented option that hides the button.
5. **No table grid lines in the editor**, with or without the policy (Lexxy CSS); cosmetic. The
   rendered page shows the table as Vein's own unstyled markup.
6. **Code blocks.** The language picker's values are `plain bash c clike cpp css diff go html
   java js json kotlin markdown objc php powershell py ruby rust sql swift typescript xml`. These
   are what `data-language` can hold. A new code block defaults to `data-language="plain"`.
7. **Caption (W5-12).** Lexxy keeps a caption in the attachment's `caption` attribute.
   `from_editor` drops it, as W5-12 says.
8. **WebKit and `blob:` tabs.** WebKit refuses a `blob:` navigation from an unrelated page
   (Playwright's `newPage`). The browser pass (W5-14) should open the tab with `window.open`
   from the page in WebKit.
9. **Trusted Types.** Lexxy creates a Trusted Types policy named `lexxy` only when the page
   enforces Trusted Types. Vein's policy does not, so nothing is logged.

## Ruling changes proposed

- **W5-8 (CSS links).** The gem has four CSS files: `lexxy.css` (an aggregator of two
  `@import`s), `lexxy-variables.css`, `lexxy-content.css` and `lexxy-editor.css`. Write three
  `<link>`s, in this order: `vendor/lexxy-variables.css`, `vendor/lexxy-content.css`,
  `vendor/lexxy-editor.css`, which is what the spike did and it worked in development and in
  production. Do not write "a link per Lexxy CSS file", because a link to `lexxy.css` as well
  would load everything twice. Alternatively write one link to `lexxy.css`, since the asset
  build rewrites its `@import`s, at the cost of a sequential `@import` chain. W5-3 and W5-4
  still vendor and embed all four files unchanged, and the app gets all four.
- **W5-3 (NOTICES).** Add `@preact/signals-core` to the bundled libraries (with Lexical and the
  `@lexical/*` packages, DOMPurify 3.4.17, marked and Prism), and take the versions from the npm
  package's lock, not from the bundle.
- **E8, design 8 and the known-limits text (no change to W5-10).** Replace "Lexxy logs a
  `style-src-attr` violation when its value is read (#1369)" with what was measured:
  - `style-src-attr` on every edit while the body holds a table (all browsers; one per table
    element and cell for each export);
  - in WebKit, on every edit of formatted text (hundreds per session);
  - one per click of an upload button;
  - `img-src data:` once per image upload (the placeholder during upload shows no image) and
    once when the code-language picker shows (its chevron is missing).
  
  Nothing breaks. Do **not** add `data:` to `img-src`; `'self' blob:` stays exactly as E10 says.
  The security page and the release notes name these.
- **W5-6 and W5-7: no change.** W5-6's five attributes are exactly the ones Lexxy needs, and
  W5-7's list is enough: Lexxy emits no table element or attribute outside it. Optional and not
  required: `value` (on `li`) is dropped, which loses nothing today because Lexxy numbers items
  in sequence.
- **W5-9: no change.** Lexxy's tables close every element and write `tbody`, so no tree-builder
  work is needed.
- **W5-5: no change** (confirmed by running it in three browsers).
- **W5-11 / Task 7, a note rather than a change.** The generated `main.blood`'s `web_config`
  needs the `editor_images` field read from `web.editor_images`. That is where a 0.6.0 app's
  policy is built, and the policy cannot be set from `config/app.toml` today.

## Blockers

None.

## Not run

- Merged table cells (`colspan`/`rowspan` through Lexxy's table tools), header toggles,
  `thead`, and paste from Word or other sites: not exercised.
- Mentions and prompts: not configured, as the design says.
- An attachment nested inside a table cell or a list item: not tried. Lexxy puts uploads at
  block level.
- Video uploads, and files over 8 MiB or 100 MiB: not tried.
- Uploads after a Turbo visit, as opposed to after a direct load: not tried separately. The
  session's CSRF token does not change between pages.
- A real server-side CSP report endpoint: Vein's policy has no `report-uri`. Violations were
  counted in the page.
- Firefox and WebKit were run against the development server only; Chromium against both.
