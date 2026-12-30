# Vein 0.7.0: what's new, and upgrading from 0.6.0

## What's new

Version 0.7.0 is wave 5: a generated app's `rich_text` field is edited in a real editor,
Lexxy (37signals, MIT), in place of a bare `<textarea>`. It
stays on Blood 0.0.25: `vein new` writes an app pinned `toolchain: "0.0.25"` that fetches Vein at
`tag: "v0.7.0"`; `vein about` prints `vein 0.7.0` and `blood toolchain 0.0.25`.

- **The editor.** Lexxy 1.0.7 is vendored from its gem's bundled build (`vendor/lexxy/`: the
  script, its four stylesheets, its licence and the notices of the libraries bundled in it:
  Lexical and the `@lexical/*` packages, DOMPurify, marked, Prism, `@preact/signals-core`), and
  embedded in `vein` like Turbo and Stimulus. It edits headings (h2 to h4), bold, italic, strike,
  underline, inline code, links, lists, quotes, dividers, code blocks with a language, tables, and
  files and images dropped or picked into the text. It shows no off-site image and offers no
  colour highlights. Its page loads it only where a form has an editor (E6): one module script
  and four stylesheets, all same-origin, no inline script, no nonce.
- **With the first `rich_text` field** (E9), `vein generate model`, `resource` and `scaffold` in a
  full app write the editor once: `assets/vendor/lexxy.js`, `lexxy.css`, `lexxy-variables.css`,
  `lexxy-content.css`, `lexxy-editor.css`, `LICENSE-lexxy`, `NOTICES-lexxy`,
  `assets/vein/editor.css`, `assets/vein/editor_upload.js`, `app/editor.blood` and its tests; two
  pins in `config/importmap.toml` (`"lexxy" = "vendor/lexxy.js"`, `"@rails/activestorage" =
  "vein/editor_upload.js"`); the embed route in `app/site.blood`; and `web.editor_images = true`
  in `config/app.toml`. A second field, an `--api` app, or a model without a `rich_text` field
  gets none of it. The scaffold's form writes `vein.view.rich_text_editor` for each rich-text field,
  and its edit form opens the stored body in the editor's form (`vein.richtext.to_editor`).
- **`vein generate editor`** writes the same files and edits into an app made before 0.7.0 (no
  NAME). An app that has the editor (`assets/vendor/lexxy.js` exists) gets a note and nothing
  written; an `--api` app is refused (exit 1); an app missing an anchor gets a `skip` line per
  anchor, with the text to add. It does not rewrite forms: see the upgrade below.
- **Uploads from the editor go through Vein's own direct uploads.** A third Vein-authored script,
  `vein_editor_upload.js` (in an app `assets/vein/editor_upload.js`, at most 6 KiB, no
  dependency), stands in for the `@rails/activestorage` module Lexxy imports. It asks
  `POST /vein/files/direct_uploads` for an upload target, sends the bytes there, then posts the
  signed id to `POST /vein/richtext/embeds`. The CSRF token goes to the page's own origin only.
  A file over 100 MiB is refused before it is read.
- **The embed route** `POST /vein/richtext/embeds` (`vein.richtext.EMBEDS_PATH`, in the
  generated `app/editor.blood`) takes `{"signed_id": S}` with the session's CSRF token and answers
  200 `{"ref":R,"url":P}` (`application/json`, `Cache-Control: no-store`): the reference the saved
  text keeps and the file's signed path. 404 for an id that is forged, expired (after an hour),
  signed for another purpose, or whose file is gone; 413 for a body over 1 KiB; 422 for any other
  body or a missing CSRF token; 429 with `Retry-After: 3600` past 60 an hour (per signed-in user,
  else per client); 500 if the database fails; 405 for another method. It logs no signed id.
- **Translation both ways** (E5, contracts 29). `vein.richtext.write` and `write_with` take
  Lexxy's `<action-text-attachment sgid>` and store it as `<vein-embed ref>`
  (`vein.richtext.from_editor`, built on the new `vein.dom.retag`); `vein.richtext.to_editor`
  writes each stored embed whose file still exists as Lexxy's attachment (`sgid url content-type
  filename filesize`; the `url` lasts `embed_ttl`, an hour). Saving what the editor was given,
  unchanged, stores the same body; a file removed while the editor was open loses only its own
  embed.
- **Stored rich text keeps tables and code blocks** (E4): `table caption colgroup col thead tbody
  tfoot tr th td`, with `colspan`, `rowspan` and `scope`, and `pre data-language`; `render` shows
  both.
- **The policy** (E10): in an app with the editor (`web.editor_images = true`), every page's
  `Content-Security-Policy` ends with `img-src 'self' blob:`, so the editor can show an image from
  the browser's memory while it uploads it:
  `default-src 'self'; script-src 'self' 'nonce-…'; style-src 'self'
  'sha256-WAyOw4V+FqDc35lQPyRADLBWbuNK8ahvYEaQIYF1+Ps='; base-uri 'self'; img-src 'self' blob:`.
  The setting defaults to false and nothing else changes: an app without the editor keeps 0.6.0's
  policy. An app's own policy that already names `img-src` is left as it is, and `serve` warns at
  start that the editor's preview needs `blob:` in it. The `img-src` look-up splits the policy on
  `;` only: in an app policy written as several comma-separated policies, an `img-src` after a
  comma is not seen, so `img-src 'self' blob:` is appended without the start-up warning and the
  browser may still refuse the preview under the app's other policy. Nothing is loosened.
- **`vein.testing`'s browser submits an editor's value**: `Browser.submit` sends each named,
  enabled `<lexxy-editor>` of the form with its `value`, as it sends a textarea's text.
- **The example app** (`examples/blog`) writes its posts in the editor, moved by the upgrade steps
  below; its cover is still embedded at the body's head.
- **Checks**: `tools/vein-check` holds the third script to the JavaScript rules (place, style,
  protocol, the 6 KiB budget) and the vendored Lexxy to the surface the stand-in answers (its
  `import("@rails/activestorage")`, the delegate calls and the blob keys) and the example's copies
  of the editor's files to their sources; gate 8 checks the editor in a new SQLite full app end to
  end (its files and setting absent before the first `rich_text` field and present after, the
  page's policy, a file embedded through the editor's requests, stored, shown and opened again).
  Gate 8's PostgreSQL full app has no editor steps.

## Upgrading an app made by 0.6.0

The full record, with every command and its output, is `plans/wp/upgrade-0.6.0-to-0.7.0.md`; the
site's upgrading page is written from it. In short:

1. Rebuild `vein` from the README recipe (`tag: "v0.7.0"`); `vein about` prints `vein 0.7.0`.
2. Raise the pin: `tag: "v0.6.0"` → `tag: "v0.7.0"` on every `vein*` line of `package.blood`,
   then `blood pkg update`. `vein ci` passes with no other change; an app without a `rich_text`
   field is done here.
3. An app with a `rich_text` field: `vein generate editor`, then, for each such field, the hand
   swap (the form line; the `needs` line of `form`, `new` and `edit`; the model's `<singular>_text`
   through `vein.richtext.to_editor`; the edit-form test's check), then `vein ci`. As run on an
   app made by the released 0.6.0 with `generate scaffold Post title:str body:rich_text`: no `skip`
   line, the swap 5 files and 7 lines, `vein ci` 144 of 144.
4. Where the app differs from what 0.6.0 wrote (found moving `examples/blog`): an app whose
   upload targets are for signed-in users only gives the generated editor tests that upload a
   signed-in visit; code of the app's own that looks for `<vein-embed` in the form's text also
   takes Lexxy's `<action-text-attachment>`, or translates first with
   `vein.richtext.from_editor`.

## Known limits in 0.7.0

New in 0.7.0:

- **Captions are not kept** (W5-12): a caption typed on an embedded file is dropped on save, with
  the attachment's `alt` and `presentation`. A caption belongs to one use of a file, not to the
  file, and keeping it needs a stored form of its own.
- **The policy reports Lexxy's inline styles; nothing is blocked** (E8, W5-15). Measured in
  Chromium, Firefox and WebKit (Task 0): the browser's console reports a `style-src-attr`
  violation on each edit of a body that holds a table (all three), on each edit of formatted text
  (WebKit only, and many: the release's browser pass counted about 1,140 in WebKit against 190 in
  Chromium and Firefox for the same session of typing, pasting, a code block, a table and two
  uploads, in line with Task 0's count), and once per click of an upload button; and an
  `img-src data:` report once per image upload (the placeholder shown while it uploads has no
  image, so Lexxy does not learn its size). No script is blocked and editing, uploading, saving
  and editing again all work. The policy stays strict: no `'unsafe-inline'` style, no `data:` in
  `img-src`. The code-language picker's arrow is redrawn without a `data:` image
  (`assets/vein/editor.css`).
- **Pasted plain text is read as Markdown and HTML** (ruling L5-paste-markdown), so text can
  change on paste: `**x**` becomes bold and `_x_` italic, and tags in the pasted text are read as
  markup, the unsafe ones dropped with what they held (`<img src=x onerror=…>` vanished; nothing
  unsafe was stored and no script ran). Text without such characters is pasted as written. Lexxy's
  Markdown option stays on, because the typing shortcuts depend on the same option. Seen in
  Chromium, Firefox and WebKit by the release's browser pass.
- **Pasting from Word or another site was not tried** (only plain text was pasted). What was observed: Lexxy's own formatted
  text and tables carry inline `style` in the editor, which the policy reports
  (`style-src-attr`) without breaking anything, and a save keeps only what stored rich text allows
  (the tags above, links), dropping `class`, `style` and other attributes. What pasted markup does
  in the editor, and how many reports it causes, is unmeasured.
- **Hand-written table markup may nest**: Lexxy writes every table with `tbody` and every element
  closed, and that is kept as written. Markup written by hand (through `write`, an API app or a
  seed) that leaves table end tags or `tbody` implied is read by Vein's parser without HTML's
  table rules, so one element may nest inside another where a browser would close it first
  (contracts 7).
- **A never-closed attachment without `sgid` removes the rest of the body**: an
  `<action-text-attachment>` without a non-empty `sgid` is removed with everything inside it, and
  one that is never closed holds everything after it. Lexxy never writes one; hand-written markup
  can lose its tail this way.
- **Images lost if a draft waits past the nightly clean-up**: a file uploaded into the editor is
  attached only when the text is saved. If the text is saved more than 24 hours after the upload
  (the clean-up's grace period), the file may have been removed by `StorageSweep` first, and its
  embed is dropped without an error. The reference the embed route gives lasts until then, not an
  hour.
- **The embed route counts 60 an hour**, per signed-in user, else per client (and, with no trusted
  proxy, every anonymous client shares one count): a user embedding more than 60 files in an hour
  is refused (429) until the hour is out. Like direct uploads, the route needs no signed-in user;
  require one in your app if uploads are for signed-in users only, as the example does.
- **The route reads up to the server's 1 MiB body limit before refusing a body over 1 KiB** (413),
  as direct uploads do.
- **`vein.testing` submits an editor's initial `value`**, the stored body as the page wrote it; a
  real Lexxy submits what was typed. Tests of typing belong to a browser.
- **Browsers**: Lexxy 1.0.7 under Vein's policy was run in Chromium 159, Firefox 159 and WebKit
  27.2 for the spike (Task 0, on a hand-built 0.6.0 app; all seven findings passed in all three:
  the policy reports counted, the template that hands Lexxy the file's path, one load across Turbo
  visits, the saved markup, the attributes the edit form needs and the unchanged round trip, the
  direct-upload script leaving the editor's form alone, the upload's `blob:` preview). The
  release's own browser pass (W5-14, `plans/wp/browser-checks-0.7.0.md`) ran the editor of a newly
  generated app in Chromium 159, Firefox 159 and WebKit 27.2, and all seven of its checks passed
  in all three. It found the editor drawing no table grid, strike-through, underline, quote bar or
  code styling, because the element lacked Lexxy's `lexxy-content` class; that was fixed before
  the release (`rich_text_editor` writes the class, ruling L5-lexxy-content), and checks 1 to 3
  were run again on the fixed build (a96b160) in all three browsers: the styles show, and the
  class adds no policy report. Checks 4 to 7 ran on 3912e91; a class on the editor element does
  not touch them. Not run: Safari
  itself, mobile browsers, a screen reader, a signed-in writer, a production build.
- **Smaller ones**: the toolbar's paint-bucket button opens an empty panel (colours are turned
  off; Lexxy 1.0.7 cannot hide the button); while an image uploads, its progress bar covers the
  file's name and size (the refused `data:` placeholder leaves the box one line tall), only until
  the upload ends; a stored code block keeps its language name, not its colours; a body a few bytes under
  4 MiB may be refused after the translation escapes it; `vein generate editor` decides an app has
  the editor by `assets/vendor/lexxy.js` alone (remove it and run again to write what is missing).

Found at this release, not new in it (present since live updates were built, wave 3):

- **A broadcast just after a page rendered can miss it** (ruling L5-stream-window, contracts 20
  "Stream start"): a page's stream starts at the topic's head as of the first tick after it
  connected, not as of the render. A broadcast published in between (up to 100 ms, plus opening
  the cable's `LISTEN` connection on PostgreSQL when the process is not listening yet) never
  reaches that page; later ones do, and a reload shows the change. A client can send
  `Last-Event-ID` with an id read before it connected to get everything after it. Gate 8's
  broadcast check lost this race intermittently (v0.6.0 and 0.7.0's candidate alike, on
  PostgreSQL 15 and 19) and now opens its stream that way (`pgcable-report.md`).

Every limit of 0.6.0 is kept (`release-notes-0.6.0.md`, "Known limits in 0.6.0").
