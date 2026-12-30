# Upgrading an app made by Vein 0.6.0 to 0.7.0 (the steps as run)

Wave 5, Task 8 part a (WP-5-read), 2026-12-30. This is the upgrade section of
`plans/wp/release-notes-0.7.0.md` and the source the site's "From v0.6.0 to v0.7.0" is written
from (Task 8b). Every step below was run, in this order, on two apps; a step that was not run is
not written here, and "What was run, and what was not" at the end says what was left out.

## The two apps

1. **`oldapp`**, made by the RELEASED `vein` 0.6.0: the macOS arm64 archive of the GitHub release
   `v0.6.0`, downloaded with its `SHA256SUMS` into an empty folder (`vein-0.6.0-macos-arm64.tar.gz:
   OK`); `vein about` printed `vein 0.6.0`, `blood toolchain 0.0.25`, `build f84659361fc3
   macos-arm64`. With a store of its own outside the repository:

   ```sh
   vein new oldapp                    # Vein from tag: "v0.6.0"
   cd oldapp
   vein generate scaffold Post title:str body:rich_text
   vein ci                            # check: ok; passed=129 failed=0; ci: ok (2 steps)
   ```

   Task 7 (WP-55) ran the same steps on an app made the same way; this run repeats them on this
   branch's head.
2. **`examples/blog`**, the repository's example: made by `vein new blog` and grown by hand since
   wave 1. Its post's body has been rich text since 0.6.0, with by-hand code of its own around it
   (the cover embedded at the body's head; uploads for a signed-in reader only). It is a workspace
   member (no pin), so steps 1 to 3 do not apply to it.

The upgrade was made against Vein at commit `1f8a85a` (the wave-5 trunk with every build task
merged, plus this task's example and gate 8 commits; the `vein` used is built from the same code).
Where a step below says `tag: "v0.7.0"`, the run used `url: "file://<this worktree>", rev:
"1f8a85a…"` in its place, as the 0.6.0 upgrade did before its tag existed; the release closes that
difference.

## Required for every app: three steps

### 1. Rebuild `vein`

Build `vein` from the README recipe, which names `tag: "v0.7.0"` (the toolchain stays `0.0.25`;
the grants are unchanged), and put it on your `PATH`. `vein about` prints `vein 0.7.0`.

### 2. Raise the pin, update the lock

Change `tag: "v0.6.0"` to `tag: "v0.7.0"` on every `vein*` dependency of `package.blood`, the
`vein.testing` line under `test_deps` included (18 lines in `oldapp`), then:

```sh
blood pkg update
```

It moved every `vein*` package (`~ vein.web (f84659361fc3 -> 1f8a85ac8bc8)` and so on). (With a
`file://` source, `BLOOD_PKG_ALLOW_LOCAL=1` is needed for a `blood` command you type yourself.)

### 3. Check and test

```sh
vein ci
```

`oldapp`: `check: ok`, `passed=129 failed=0`, `ci: ok (2 steps)`, with no change to the app's
code. Nothing else changes for an app: there is no migration, and an app without the editor keeps
0.6.0's policy header (`web.editor_images` is false). **An app without a `rich_text` field is done
here.**

## An app with a `rich_text` field: the editor

### 4. `vein generate editor`

```sh
vein generate editor
```

On `oldapp`:

```
  create  assets/vendor/lexxy.js
  create  assets/vendor/lexxy.css
  create  assets/vendor/lexxy-variables.css
  create  assets/vendor/lexxy-content.css
  create  assets/vendor/lexxy-editor.css
  create  assets/vendor/LICENSE-lexxy
  create  assets/vendor/NOTICES-lexxy
  create  assets/vein/editor.css
  create  assets/vein/editor_upload.js
  create  app/editor.blood
  create  app/editor_tests.blood
  edit    config/importmap.toml
  edit    app/site.blood
  edit    config/app.toml
  edit    main.blood
  same    package.blood
  note    the editor (Lexxy) loads only on a page whose form writes vein.view.rich_text_editor; uploads go through the direct uploads, then POST /vein/richtext/embeds (app/editor.blood), which needs the session's CSRF token
  note    a form written before the editor keeps its <textarea>. For each rich_text FIELD of a model SINGULAR: …
```

`examples/blog` printed the same 16 lines and the same two notes. Neither printed a `skip` line:
an app made by 0.6.0 has every anchor the editor needs (`# vein:pins`, `// vein:mounts`,
`// vein:site-needs`, `// vein:mount-impls`, `[development]` in `config/app.toml`, and in
`main.blood` the `web.drain_ms` setting's doc line and `drain: drain_time(settings.drain_ms),`),
the example's hand-changed `app/site.blood` included. What it adds:

- Lexxy and its notices under `assets/vendor/`, Vein's upload script and stylesheet under
  `assets/vein/`;
- the two pins in `config/importmap.toml`, with three comment lines:
  `"lexxy" = "vendor/lexxy.js"` and `"@rails/activestorage" = "vein/editor_upload.js"`;
- the embed route `POST /vein/richtext/embeds` in `app/site.blood` (its mount, `sql.Db,
  std.sys.Clock, vein.crypto.Keys,` in `Site.Live`'s needs, its one-line implementation), with its
  reply and its 15 tests in `app/editor.blood` and `app/editor_tests.blood` (`EDITOR_TESTS_TEXT`
  has held 15 since 4f12bf6; this record said 14 until Task 8b's fix round counted them);
- `web.editor_images = true` at the end of `[default]` in `config/app.toml`, with two comment lines;
- the setting `web.editor_images` in `main.blood`'s `Settings` (with its doc comment) and
  `editor_images: settings.editor_images,` in `web_config`.

`package.blood` already names `vein.richtext` in an app with a `rich_text` field (`same`).

`vein ci` passes before the hand swap (`oldapp`: `passed=144 failed=0`, `ci: ok`): the forms
still write their `<textarea>`. Running `vein generate editor` again prints `note    the app has
the editor already (assets/vendor/lexxy.js): nothing was written; to write what is missing,
remove that file and run it again`, exit 0.

### 5. The hand swap, for each `rich_text` field

`vein generate editor` does not rewrite forms. For each `rich_text` field (here `body` of `Post`):

1. `app/views/posts/form.html.vein`: swap the field's line

   ```
   <%= rich.text_area("body") %></p>
   ```

   for

   ```
   <%= vein.view.rich_text_editor(vein.view.EditorField { name: "post[body]", id: "post_body", value: text.body.clone(), upload_url: vein.storage.DIRECT_UPLOADS_PATH }) %></p>
   ```

2. `form.html.vein`, `new.html.vein` and `edit.html.vein`: the `needs` line becomes

   ```
   <%@ needs { vein.i18n.Catalog, vein.i18n.Locale, std.Log, vein.assets.Manifest } %>
   ```

   (without it `vein check` refuses the form: `service_wiring: this call needs
   vein.assets.Manifest`, as Task 7's run saw).

3. `app/models/post.blood`: `post_text` opens the field in the editor's form, so an embedded file
   survives an edit (the editor drops an embed it is given in the stored form):

   ```
   pub fn post_text(row: Post) -> PostText needs { sql.Db, std.sys.Clock, vein.crypto.Keys } fails { vein.record.Error } {
   ```

   and

   ```
   PostText { body: if body is .Some(c) { vein.richtext.to_editor(c) } else { "" } }
   ```

4. `app/controllers/posts_tests.blood`: the edit form's check reads the editor's value, not a
   textarea's text:

   ```
   assert vein.testing.select(_form, "lexxy-editor[name=\"post[body]\"]").attr("value") == .Some("<p>Before</p>")
   ```

On `oldapp` the swap is 5 files, 7 insertions and 7 deletions. Then:

```sh
vein ci
```

`oldapp`: `ok: 0 lint findings`, `check: ok`, `passed=144 failed=0`, `ci: ok (2 steps)`. Served
(`vein db migrate`, `vein build`, `./oldapp serve`): `GET /posts/new` 200 with
`<lexxy-editor name="post[body]"` and `<script type="module" src="/assets/vendor/lexxy.js">`, and
the header `Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-…'; style-src
'self' 'sha256-WAyOw4V+FqDc35lQPyRADLBWbuNK8ahvYEaQIYF1+Ps='; base-uri 'self'; img-src 'self'
blob:`; `POST /vein/richtext/embeds` without a session's CSRF token 422.

### 6. When your app differs from what 0.6.0 wrote

Two things found on `examples/blog`, which the four steps above do not cover; an app made by
0.6.0 and left as generated (like `oldapp`) needs neither.

- **Uploads for signed-in users only.** If your app refuses upload targets to anonymous visitors
  (0.6.0's notes recommend it; the example's `upload_refusal` in `app/site.blood` does), the
  generated `app/editor_tests.blood` visits anonymously and gets no upload target: on the example
  three of its tests failed (`the editor's upload sequence is answered end to end` with `"" !=
  "PUT"`, `the embeds route answers 404 for an embed reference in place of a signed id`, `the
  embeds route writes no signed id into the log`) and two passed without uploading anything (the
  CSRF and the expired-id tests). Give the five tests that upload a signed-in visit: the example
  writes `let visit = signed_in_headers()?` (its helper in `app/app_tests.blood`, which signs in
  through the sign-in form and returns the `Cookie` and `X-CSRF-Token` lines) for `let visit =
  visit_headers()`, and `editor_upload_target(signed_in_headers()?, …)` in the CSRF test. After
  it, all of the example's 15 passed (the same 15 tests the generator writes).
- **Your own code that reads the form's text.** After step 5.3, `<singular>_text` gives the
  editor's form: each embed is `<action-text-attachment sgid="…" …></action-text-attachment>`,
  not `<vein-embed ref="…"></vein-embed>`, and so is what the form sends back. `vein.richtext.write`
  takes either; code of yours that looks for `<vein-embed` in that text must also take the
  attachment, or translate first with `vein.richtext.from_editor(markup)`. On the example, the
  cover swap (`without_head_embed` in `app/models/post.blood`, which takes off the embed at the
  body's head) did not find the attachment, so a new cover left two figures: four tests failed
  (`a new cover sent with the body as the form holds it leaves one figure in the body`, `2 != 1`,
  and three like it). It now also takes off an `<action-text-attachment ` head element up to its
  first `</action-text-attachment>`, with two tests; after it, every test passed.

On the example, after steps 4 to 6 and `vein views build` (the example commits `gen/`): `blood
test examples/blog` 404 of 404.

## What was run, and what was not

Run: on `oldapp`, every step above, `vein ci` after steps 3, 4 and 5, `vein generate editor` a
second time, and the server's editor page and header; on `examples/blog`, steps 4 to 6 and its
tests. Gate 8 (`tools/vein-accept`) runs the editor in a NEW app made by this branch, end to end
on its server (a file uploaded through the editor's requests, embedded, stored, shown, opened for
editing): 36 of 36 steps that run passed.

Not run: the tag (the run used `rev:` on a local Git source); a browser on an upgraded app (the
release's browser pass, W5-14, runs on a new app); PostgreSQL (`oldapp` is SQLite; the editor
adds no SQL, and gate 8's PostgreSQL steps were blocked in this run, no server given); an app
with more than one `rich_text` field (the swap is per field; the needs lines per template); an
app with its own `content_security_policy` naming `img-src` (then add `blob:` to that `img-src`
yourself; `serve` warns at start); an app with the anchors removed (Task 7's run gave 7 `skip`
lines, each with its text); `--api` apps (they get no editor; `vein generate editor` refuses
them).
