# Browser checks for v0.7.0 (wave 5, Task 9; ruling W5-14)

This is the release's own browser pass for the Lexxy editor. Playwright drove it against a
`vein new` app built from the wave-5 trunk at 3912e91, with no hand edits to the app. Its shape
follows `plans/wp/browser-checks-0.6.0.md`. A check that was not run is recorded as not run, never
as passed. Scratch folder, written `$S` below:
`/private/tmp/claude-501/-Users-igbanam-projects-igbanam-vein/02dfa0dd-c64e-42fa-a41d-c5c929f1aa27/scratchpad/task9-browser/`.

## Findings

1. **Contradicts the release notes and the site.** The docs say "a table shows no grid lines in
   the editor (Lexxy's stylesheet)". They say it in `release-notes-0.7.0.md` ("Smaller ones"),
   `site/docs/upgrading/index.html:572` and `site/docs/rich-text/index.html:250`. The cause is not
   Lexxy's stylesheet. Every rule in `lexxy-content.css` is scoped to `:where(.lexxy-content)`.
   Lexxy's Rails helper writes `class="lexxy-content"` on `<lexxy-editor>`
   (`lib/lexxy/rich_text_area_tag.rb:12` in the gem, `options[:class] ||= "lexxy-content"`), but
   `vein.view.rich_text_editor` (W5-8) does not, and the page holds no `.lexxy-content` element.
   As served, the editor shows the following in Chromium, Firefox and WebKit:
   - no table grid lines (`td` border `0px none`);
   - no strike-through and no underline: the text carries `lexxy-content__strikethrough` and
     `lexxy-content__underline` but its computed `text-decoration-line` is `none`. Saving still
     stores `<s>` and `<u>`, and the show page draws them. The docs do not mention this.
   - no quote bar, and no code-block background or token colours;
   - attachment figures with `position: static`, so the upload's `<progress>` (which Lexxy places
     `position: absolute`) is drawn near the top of the editor, not on its figure. This is the same
     in Task 0's screenshot.
   
   I added the class in the page, as a probe; the app was not edited. That gave a `1px solid` cell
   border, `line-through`, `underline`, a 4px quote border, the code block's `oklch(0.96 0 0)`
   background with Prism token colours, and `position: relative` figures, in all three browsers.
   Screenshots: `$S/out/<browser>/15-edit-as-served.png` against
   `$S/out/<browser>/15-edit-with-lexxy-content.png`. The same steps with and without the policy
   (`bypassCSP`, `$S/out/{chromium,webkit}/14-control-{csp,nocsp}.png`) show identical missing
   styles, so the policy does not cause them. How many policy reports the class itself would add
   was not measured.
2. **Not in the docs: plain-text paste is read as Markdown and HTML.** The docs say only that
   pasting "from Word or another site was not tried". In Chromium and WebKit (a synthetic
   `paste` with `text/plain`), and in Firefox (a real clipboard write then Cmd+V):
   - `Pasted **stars** and _underscores_.` became `<strong>stars</strong>` and
     `<em>underscores</em>`;
   - `Pasted with <b>tags</b> & an <img src=x onerror=alert(1)> inside.` became `Pasted with
     <strong>tags</strong> &amp; aninside.`. The `<img>` is gone with the space before it, no
     dialog opened and no script ran.
   - Plain text without markup is pasted as written.
   
   Nothing unsafe was stored. But a user who pastes text holding `<…>` or Markdown characters
   gets formatting, or loses text, without asking for it.
3. **Confirmed as documented:**
   - The policy reports in E8 and W5-15 (`style-src-attr` with tables in all three browsers, on
     formatted text in WebKit, and from the upload buttons; `img-src data:` once per image
     upload).
   - The picker's arrow causes no `data:` refusal (`vein/editor.css` works, light and dark).
   - No script is blocked.
   - The `blob:` preview, the round trip, the app-wide `img-src 'self' blob:`, and the embed
     route's 422 / 413 / 405 / 429 with `Retry-After: 3600`.
   
   The counts match Task 0 (a): Chromium and Firefox 190 reports for the same drive (Task 0 had
   182 with a different drive), WebKit about 1,125 `style-src-attr`. The picker's `data:` report
   that Task 0 counted is now 0.

## Who ran it, and on what

- Who: a subagent of the lead, on 2026-12-30, with Playwright 1.65.2 (Task 0's install, used
  read-only through `PLAYWRIGHT_BROWSERS_PATH`). Browsers: Chromium 159.0.8154.6, Firefox 159.0
  and WebKit 27.2. No person sat at a browser.
- Build: `blood build --db $S/store veincli.main -o $S/bin/vein`, run in
  `vein.worktrees/wave-5` at `3912e916e648`. `vein about` printed `vein 0.7.0` and `blood
  toolchain 0.0.25`.
- App:
  - `vein new blog --vein-path <wave-5 worktree>` in `$S`, with `BLOOD_DB=$S/blog-store`.
  - `vein generate scaffold Post title:string body:rich_text` was refused, because the kind is
    `str`. `title:str body:rich_text` then wrote the editor files and edits as the release notes
    list them.
  - `vein db migrate` (5 migrations), `vein build` (9 templates, 18 asset files), then `./blog
    serve --addr 127.0.0.1 --port 3961` (development, plain SQLite, memory cache, no
    authentication).
- Scripts in `$S/pw/`:
  - `drive.js`: checks 1 to 6, per browser.
  - `control.js`: with and without the policy.
  - `classprobe.js`: finding 1.
  - `pasteff.js`: Firefox's keyboard paste.
  - `wkload.js`: loads without screenshots.
  - `embeds.js` and `embeds2.js`: check 7.
- Per-browser data is in `$S/out/<browser>/result.json`, with the HTML files (`submitted-new`,
  `stored-1`, `stored-2`, `show-1`, `edit-value-attr`, `editor-value-new`) and the screenshots.
  The server logs are `$S/out/server.log` and `server2.log`: 0 `WARN`, 0 `ERROR`, no signed id
  logged.
- Both server runs were stopped with SIGINT (`stopped drain_ms=0`). Every browser was closed, and
  `pgrep` shows none. `~/.cache/blood/v1/ws` held 7 entries before and 7 after. The trunk worktree
  and the main checkout are unchanged (`git status --short` empty).

## Not run

- An authenticated (signed-in) path: the app has no `vein generate authentication`. The embed
  route's per-user count was therefore not exercised, only the per-client one.
- A production server (digested assets): development only.
- Paste from Word or a web page (`text/html`). Only `text/plain` was pasted.
- How many policy reports `class="lexxy-content"` adds (finding 1), and an upload with that class.
- The upload's progress moving past its first value. Holding the disk `PUT` back showed
  `<progress value=1 max=100>` in all three browsers. The test files are 259 and 583 bytes, so
  the progress is not seen between start and end.
- Safari proper, a screen reader, and mobile browsers.

## 1. `/posts/new`, direct and by a Turbo visit

| | Chromium | Firefox | WebKit |
|---|---|---|---|
| Editors / toolbars / editables (direct) | 1 / 1 / 1 | 1 / 1 / 1 | 1 / 1 / 1 |
| Same after `/posts` → "New post" (Turbo; the `window` marker survives), and again after "All posts" → "New post" | 1 / 1 / 1 | 1 / 1 / 1 | 1 / 1 / 1 |
| `customElements.define` per Lexxy element over the visits | 1 each (14 elements) | 1 each | 1 each |
| `script[src*=lexxy]` on the page | 1 | 1 | 1 |
| Styled: `lexxy-editor` block with 1px border, toolbar `flex`; sheets `lexxy-variables`, `lexxy-content`, `lexxy-editor`, `vein/editor.css` | yes | yes | yes |
| Policy reports on load and Turbo visit | 0 | 0 | 0 |
| Console errors | 0 | 0 | 0 |
| Script blocked | none | none | none |

In WebKit, `drive.js` counted 2 `style-src-elem` reports in this step. Both came from Playwright's
screenshots: Playwright injects a `<style>` to hide the caret, and Task 0 saw the same. With no
screenshot, `wkload.js` counted 0 on the direct load and 0 on the Turbo visit, then 1 after a single
screenshot. Chromium and Firefox counted 0 in every case. WebKit's 16 `style-src-elem` reports over
the drive equal its 16 screenshots.

Policy reports over the whole drive, by kind (`result.json`, `violationsByStepKind`):

| Step | Chromium | Firefox | WebKit |
|---|---|---|---|
| typing formatted text, heading, list, quote | 0 | 0 | 320 `style-src-attr` |
| paste (3 pastes) | 0 | 0 | 32 `style-src-attr` |
| code block, language picked | 0 | 0 | 245 `style-src-attr` |
| 3×3 table, 4 cells typed | 81 `style-src-attr` | 81 | 225 |
| image upload | 45 `style-src-attr` + 1 `img-src data:` | same | 125 + 1 `img-src data:` |
| PDF upload | 36 `style-src-attr` | 36 | 100 |
| edit page opened | 9 `style-src-attr` | 9 | 25 |
| each fresh edit page in check 2 | 9 | 9 | 25 |
| `style-src-elem` (Playwright screenshots) | 0 | 0 | 16 |
| **total** | **190** | **190** | **1,142** |

In Firefox the console also logged "Prevented too many CSP reports from being sent". The only
console errors were the policy reports. There was no page error and no failed request apart from
those.

Compared with Task 0 (a) and the release notes: the same kinds, the same sources and the same
order of magnitude. Task 0's "`img-src data:` once per page that shows the language picker" is
gone: 0 in every browser, so `vein/editor.css` holds. Screenshots: `01-direct-new.png`,
`02-turbo-new.png`.

## 2. The code-language picker's arrow, light and dark

Two fresh contexts with `colorScheme` set to `light` and to `dark`, each opening
`/posts/<id>/edit`, clicking into the code block and waiting 600 ms.

| | Chromium | Firefox | WebKit |
|---|---|---|---|
| Picker shown, value `js` (light / dark) | yes / yes | yes / yes | yes / yes |
| Computed `background-image` (both schemes) | `linear-gradient(45deg, transparent 50%, oklch(0.2 0 0) 50%), linear-gradient(135deg, …)` | same | same |
| `img-src data:` refusals (light / dark) | 0 / 0 | 0 / 0 | 0 / 0 |
| Arrow visible in the screenshot | yes / yes | yes / yes | yes / yes |

Lexxy 1.0.7's variables have no dark palette. In dark mode the select keeps `oklch(0.2 0 0)` ink on
a white canvas, so Vein's `currentColor` arrow is dark on white in both schemes. Lexxy's own dark
rule, a white SVG arrow, would have been white on white even without the policy. Screenshots:
`13-picker-light.png`, `13-picker-dark.png`, `13-edit-light.png`, `13-edit-dark.png`, and
`03-code-block.png` in the new form.

## 3. Content, paste, uploads, save

Typed in the Turbo-visited editor in each browser:

- bold, italic, strike-through, underline and inline code;
- `## A heading`, a two-item list and `> quoted`;
- three pastes;
- a code block of two lines with the language set to `js` through the picker;
- a 3×3 table from the toolbar, with 4 cells typed;
- an image (`red-blue.png`, 120×80, 259 B) and a PDF (`spike-doc.pdf`, 583 B) through the
  toolbar's buttons.

During the uploads, the disk `PUT` was held 1.5 s and the server copy's `GET` 3 s.

| | Chromium | Firefox | WebKit |
|---|---|---|---|
| Formatting, heading, list, quote in the value | yes | yes | yes |
| Paste, plain text | `<p>Pasted plain line one.</p>` | synthetic event: nothing inserted (a test limit); keyboard paste (`pasteff.js`): inserted | inserted |
| Paste, text holding Markdown and HTML | turned into formatting (finding 2) | same (keyboard) | same |
| Table | 9 cells | 9 | 9 |
| Code block | `data-language="js"` | same | same |
| While the image uploads | figure `attachment--preview`, `<progress 1/100>`, `img` = refused `data:` placeholder (1 `img-src data:` report) | same | same |
| `blob:` preview | `complete`, 120×80, no console error | same | same |
| Server image after | `/vein/files/v1.…/red-blue.png`, `naturalWidth` 120 | same | same |
| PDF | `<progress 1/100>`, then a file card `pdf spike-doc.pdf 583.00 B` | same | same |
| Embed requests | 2 × `POST /vein/richtext/embeds` `{"signed_id":…}` with `X-CSRF-Token`, both 200 | same | same |
| Save | 303 to `/posts/<id>`, "Post created." | same | same |

The stored body, from Chromium (`stored-1.html`; the other two differ only in signed references
and paste text):

```
<p>Plain <strong>bold</strong> and <em>italic</em> and <s>struck</s> and <u>under</u> and <code>inline code</code> end.</p><h2>A heading</h2><ul><li>one</li><li>two</li></ul><blockquote><p>quoted</p></blockquote><p>Pasted plain line one.</p><p>Pasted with <strong>tags</strong> &amp; aninside.</p><p>Pasted <strong>stars</strong> and <em>underscores</em>.</p><pre data-language="js">const x = 1 &lt; 2<br>console.log(x)</pre><p><br></p><p><br></p><figure><table><tbody><tr><th><p>c0</p></th>…</tr>…</tbody></table></figure><vein-embed ref="v1.…"></vein-embed><vein-embed ref="v1.…"></vein-embed>
```

In the editor, strike-through and underline are not drawn and the progress bar sits near the top
(finding 1). Screenshots: `03-code-block.png`, `04-table.png`, `05-during-upload.png`,
`06-blob-preview.png`, `08-server-image.png`, `09-pdf.png`, `$S/out/firefox/16-paste-keyboard.png`.

## 4. Show page, edit, save unchanged

| | Chromium | Firefox | WebKit |
|---|---|---|---|
| Show: h2, strong/em/s/u, list (2), blockquote | yes | yes | yes |
| Show: table (9 cells) | yes | yes | yes |
| Show: `pre data-language="js"` | yes | yes | yes |
| Show: the image as `<figure><img alt="red-blue.png">`, `naturalWidth` 120 | yes | yes | yes |
| Show: the PDF as a link `spike-doc.pdf` → `/vein/files/v1.…/spike-doc.pdf` | yes | yes | yes |
| Edit: Lexxy shows the image (`naturalWidth` 120) and the PDF card (`583.00 B`) | yes | yes | yes |
| Save unchanged: stored body byte-identical (`sqlite3 db/blog.db`, `vein_rich_texts.body`, `stored-1` = `stored-2`) | yes | yes | yes |

Screenshots: `10-show.png`, `11-edit.png`, `12-show-after-edit.png`.

## 5. The `blob:` URL in a new tab

| | Chromium | Firefox | WebKit |
|---|---|---|---|
| How | new page, `goto(blob:…)` | same | `window.open` from the editor page (Task 0 finding 8) |
| Document | `image/png`, body = one `IMG` (120×80), 0 scripts, no text | same | same |

Screenshot: `07-blob-tab.png`.

## 6. `Content-Security-Policy`

The header on `/posts/new` (editor) and on `/posts` (no editor), identical in all three browsers
apart from the nonce:

```
default-src 'self'; script-src 'self' 'nonce-…'; style-src 'self' 'sha256-WAyOw4V+FqDc35lQPyRADLBWbuNK8ahvYEaQIYF1+Ps='; base-uri 'self'; img-src 'self' blob:
```

The index page carries `img-src 'self' blob:` too, so the directive is app-wide (E10, with
`web.editor_images = true` in `config/app.toml`), as the release notes say.

## 7. The embed route

Run with Node's `fetch` and the app's own anonymous session (the cookie and `csrf-token` from
`/posts/new`). The memory cache was reset by restarting the server before the count (`embeds2.js`).

- With no CSRF token, no session or a wrong token: 422 (the "Change rejected" page). These
  refusals are not counted: 5 of them came before the count, and the count still reached 60.
- With the token and a forged signed id: requests 1 to 60 answered 404, and requests 61 and 62
  answered **429** with `Retry-After: 3600`.
- Also seen, in the first run (`embeds.js`):
  - `GET` answered 405;
  - a 2,014-byte body answered 413;
  - `{"signed_id":1}` answered 422;
  - those count against the 60: the 8 editor embeds of the browser runs, plus 413, plus 422,
    plus 50 forged ids gave a 429 on the 51st of that run.
- The server log records only `path=/vein/richtext/embeds status=…`, with `params=""` and no
  signed id.

## Screenshots

All in `$S/out/<browser>/` for `chromium`, `firefox` and `webkit`:

- `01-direct-new.png`, `02-turbo-new.png`, `03-code-block.png`, `04-table.png`;
- `05-during-upload.png`, `06-blob-preview.png`, `07-blob-tab.png`, `08-server-image.png`,
  `09-pdf.png`;
- `10-show.png`, `11-edit.png`, `12-show-after-edit.png`;
- `13-edit-light.png`, `13-edit-dark.png`, `13-picker-light.png`, `13-picker-dark.png`;
- `15-edit-as-served.png`, `15-edit-with-lexxy-content.png`, `17-noshot-then-shot.png`.

Chromium and WebKit also have `14-control-csp.png` and `14-control-nocsp.png`. Firefox also has
`16-paste-keyboard.png`.

The scratch folder named above is outside the repository and is not kept with it; its paths are
recorded as they were.

## Re-run after the fix wave (a96b160)

Ruling L5-lexxy-content adds `class="lexxy-content"` to the `<lexxy-editor>` written by
`vein.view.rich_text_editor`. Checks 1, 2 and 3 were run again on a fresh app with the same drive.
Checks 4 to 6 also ran inside it.

### Setup

- `vein` was built from `w5/fixwave` at `a96b1600760e`
  (`/Users/igbanam/projects/igbanam/vein.worktrees/fixwave`, left unchanged) with
  `blood build --db $R/store veincli.main -o $R/bin/vein`. `vein about` printed `vein 0.7.0`.
  `$R` is `$S/rerun/`, a new scratch folder.
- App, with no hand edits: `vein new blog --vein-path <fixwave>`,
  `vein generate scaffold Post title:str body:rich_text`, `vein db migrate` (5 migrations),
  `vein build`, then `./blog serve --addr 127.0.0.1 --port 3962` (development).
- `/posts/new` now holds `<lexxy-editor class="lexxy-content" name="post[body]" id="post_body" …>`.
- The drive was `$S/pw/drive.js`, copied to `$R/pw/drive.js` with two additions in step 3, so
  the steps and their order are unchanged:
  - the computed content styles, read after both uploads and before the save;
  - the position of the upload's `<progress>` against its figure.
  
  The copy takes one extra screenshot, `09b-before-save.png`.
- The server was stopped with SIGINT (`stopped drain_ms=0`), with 0 `WARN` and 0 `ERROR` in
  `$R/out/server.log`. No browser or server is left (`pgrep` shows none).
  `~/.cache/blood/v1/ws` held 7 entries before and 7 after.

### Check 1: loading `/posts/new` directly and by a Turbo visit

Pass in Chromium, Firefox and WebKit, as in the first run:

- 1 editor, 1 toolbar, 1 editable, `define` once per element, 1 Lexxy script;
- the four stylesheets;
- 0 policy reports and 0 console errors on both loads.

WebKit's 2 `style-src-elem` reports are again its two screenshots. Screenshots:
`$R/out/<browser>/01-direct-new.png` and `02-turbo-new.png`.

### Check 2: the picker's arrow, light and dark

Pass in Chromium, Firefox and WebKit. In both schemes:

- the picker is shown with `js` selected;
- its `background-image` is Vein's two gradients;
- 0 `img-src data:` refusals.

The arrow is visible in all six screenshots (`13-picker-light.png` and `13-picker-dark.png` for
each browser). The picker now sits at the code block's right-hand edge (x ≈ 811 px, against
182 px before). That is Lexxy's own placement (`inset-inline-end`), now that its content styles
apply.

### Check 3: the content styles while editing

The content styles now show in Chromium, Firefox and WebKit, with identical values in all three.
They were read in the new form after typing, the table and both uploads:

| | First run (3912e91) | Re-run (a96b160) |
|---|---|---|
| `lexxy-editor` class | none | `lexxy-content` |
| Strike-through (`text-decoration-line`) | `none` | `line-through` |
| Underline | `none` | `underline` |
| Table cell border | `0px none` | `1px solid` (grid lines; header cells shaded) |
| Quote bar (`border-inline-start`) | `0px` | `4px solid` |
| Code block | no background, no token colours | background `oklch(0.96 0 0)`, Prism token colours (5 colours, e.g. `rgb(215, 58, 73)` for `const`, `rgb(0, 92, 197)` for numbers) |
| Attachment figure `position` | `static` | `relative` |
| Upload `<progress>` (1/100, `PUT` held) | near the editor's top line | inside its own figure (e.g. Chromium: progress top 780, figure 760–805) |

The rest of check 3 passes as before in all three browsers:

- the formatting, the heading, the list and the quote are in the value;
- 9 table cells, and `data-language="js"`;
- the `blob:` preview is complete at 120×80, and the server image after it has `naturalWidth` 120;
- the PDF card;
- the save.

Checks 4 to 6 also pass inside the drive: the show page, the edit page, a byte-identical stored
body after saving unchanged, the `blob:` tab, and the header.

Screenshots in `$R/out/<browser>/`:

- `03-code-block.png`: code colours;
- `04-table.png`: grid lines;
- `05-during-upload.png`: the progress bar on its file;
- `09b-before-save.png`: everything at once, with the image and the PDF card;
- `11-edit.png`.

### Policy reports compared with the first run

The class adds **none**. Per step and kind:

- Chromium: 190 against 190.
- Firefox: 190 against 190.
- WebKit: every `style-src-attr` and `img-src` count is identical (1,125 and 1).
  `style-src-elem` is 17 against 16. The extra report falls in the PDF step, where the copy
  takes the one extra screenshot (`09b`), and Playwright's caret-hiding `<style>` causes one
  report per screenshot (first run, check 1).

| Kind | Chromium | Firefox | WebKit |
|---|---|---|---|
| `style-src-attr` | 189 → 189 | 189 → 189 | 1,125 → 1,125 |
| `img-src data:` (the upload placeholder) | 1 → 1 | 1 → 1 | 1 → 1 |
| `style-src-elem` (screenshots) | 0 → 0 | 0 → 0 | 16 → 17 (+1 screenshot) |
| script blocked | 0 | 0 | 0 |

### Findings of the re-run

1. Finding 1 of the first run is fixed in all three browsers. While editing, the editor now
   shows grid lines, strike-through, underline, the quote bar, code styling, and the upload's
   progress bar on its own file. The docs' sentence "a table shows no grid lines in the editor
   (Lexxy's stylesheet)" is now untrue and should go.
2. This one is cosmetic and is not caused by the class alone. While an image uploads, its figure
   holds only the refused `data:` placeholder, which has no size, so the figure is one line
   high. Lexxy places the progress bar 2ch from the figure's top, so it now covers the file's
   name and size (`05-during-upload.png` in each browser). It lasts only while the upload runs.
   The known-limits text already says the placeholder "has no image".

The fix wave's documents act on both: the grid-lines sentence was removed before this re-run,
and finding 2 is in the release notes' and the rich-text page's known limits. Finding 2 of the
first run (paste read as Markdown and HTML) is documented, not changed (ruling L5-paste-markdown).
