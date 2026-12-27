# Browser checks for v0.5.0 (wave 3b, ruling B4)

The 0.5.0 counterpart of `plans/wp/manual-checks-0.4.0.md`: the same sections, run this time by
the lead with a driven browser, on the example app built on Blood 0.0.25. Section numbers below
are that file's. A check that was not run is recorded as not run, never as passed.

## Who ran it, and on what

- Who: the lead, on 2026-12-27, with Playwright driving Chromium. No person sat at a browser.
- What: trunk `wave-3b` at 6c8902a, checked out in a scratch worktree. `examples/blog` built
  with that branch's `vein` on Blood 0.0.25 (`vein build`); the two key files made in a scratch
  app and copied in (section 0 step 2); `db migrate` ("5 migrations applied"), `db seed` ("the
  seeds are loaded"); `./blog serve --addr 127.0.0.1 --port 3940` (development); the browser at
  `http://localhost:3940`.
- The lead's own record: `.superpowers/sdd/2026-12-27-vein-wave-3b/lead-browser-pass.md` in the
  owner's main checkout (git-ignored).

## Not run

- Safari and Firefox: Chromium only.
- A screen reader.
- Section 8, the terminal-editor checks (`vein credentials edit` and Ctrl-C in a real terminal).
- Section 4, Turbo back-navigation after an upload.
- Section 5, previews of a video and a PDF.
- Section 7, two schedulers.
- Sections 11 (`vein ci` in a generated app) and 12 (a real `kamal setup`): the lead's record
  names neither, as run or as not run, so they count as not run here. `vein ci` was run on the
  two upgraded apps (`plans/wp/release-notes-0.5.0.md`); `kamal setup` has never been run.

These remain for a person: Safari, Firefox, a screen reader, the terminal-editor checks, and
sections 4, 5 and 7.

## What passed

**1. The live index.** `/posts` carries `<turbo-stream-source src="/vein/cable/stream?s=…">`. A
post created in a second tab ("Live one") appeared at the top of the first tab's list with no
reload. A stream URL with its last two characters changed answered 404.

**2. A 20 MiB cover with progress events.** `cover-20m.png` (21,668,027 bytes, 2700×2000 RGBA,
PNG compression level 0): events `start` ×1, `progress` ×1 (loaded 21,668,027 of 21,668,027),
`end` ×1, no `error`; `POST /vein/files/direct_uploads` 200, `PUT /vein/files/disk/…` 204, `POST
/posts` 303; the post page shows "Post created.". The upload passed; **the cover is not shown:
finding 1**, so step 6 of the section did not hold for this file.

With a small cover (`cover.png`, 8,022 bytes, 1200×900) steps 6 and 7 held: the cover frame shows
the image at 800 px natural width, with a `srcset` of two `/vein/files/…` paths with `400w` and
`800w`; the image answers 200 with `Content-Disposition: inline; filename="cover.png"; …`,
`X-Content-Type-Options: nosniff` and `Content-Type: image/png`.

**3. A checksum mismatch is refused.** With the request's checksum replaced by zeros: events
`start`, `progress`, `error 422 Unprocessable Content`; `PUT /vein/files/disk/…` 422; no `POST
/posts`; the page stays on `/posts/new` with the submit button enabled; `/posts` lists no
"Tampered".

**6. Channels over WebSocket.** Two signed-in readers (ada, grace) on `/posts/4`, each
"Comments: connected". The socket shows `{"op":"welcome"}` received,
`{"op":"subscribe","id":"s1","channel":"Comments","params":{"post":4}}` sent,
`{"op":"confirm","id":"s1"}` received, and pings answered by pongs. "hello from A" and "and back
from B" appear in both windows as `user 1: …` and `user 2: …`. `<b>bold?</b>` is shown as text
(no `<b>` element). An anonymous reader sees "Sign in to comment.", no form, and opens no socket.

Server restart (SIGINT, 4 s down, started again): both windows logged "Comments: disconnected"
then "Comments: connected" 7.8 s after the first wait began, on a new socket that sent
`subscribe` again by itself and got `confirm`; comments each way arrive after it. While the
server was down the browser logged its own refused WebSocket connections.

**9. Sign out and back in under Turbo, same tab.** After sign-out the post page says "Sign in to
comment." and has no token. After signing in as grace (Turbo visits, no full reload) the page's
token differs from ada's, a new socket subscribed (`s2`), exactly one socket is open, and a
comment sent from that tab arrives as `user 2: now as grace` in both windows.

**10. An anonymous visitor.** `/posts/new` ends at `/session/new`. `POST
/vein/files/direct_uploads` answers 422 without the CSRF token and 403 with it. A `DELETE` of the
post is redirected and the post still answers 200.

**13. Stop lines, with browsers connected** (open event streams and sockets). SIGINT printed
`INFO vein.web.serve: stopping: finishing open requests for up to 1 s signal=SIGINT` and `INFO
vein.web.serve: stopped drain_ms=0`; the process was gone 0.07 s after the signal. Three runs,
the same each time. The lead's record covers the server's stop (step 1) only; it names no run
of `jobs schedule` or `jobs relay` (steps 3 and 4), so those count as not run here.

**The server log over the whole pass:** no `ERROR`; one `WARN` (finding 1); no token outside
`[FILTERED]`.

**The console:** one Content-Security-Policy error on every page load (finding 2), so the
"Console: no errors" lines of sections 1, 2 and 6 did not hold in Chromium. One more, once per
browser session: "Failed to load resource: the server responded with a status of 404" for
`/favicon.ico`, which the browser asks for by itself and neither the example nor a new app has
(the server logs `path=/favicon.ico … status=404`; confirmed by a second run on trunk 59e8d84
that listed every failed request and console error over `/`, `/posts`, sign-in, a new post and
`/vein/mail`: nothing else but these two and the event stream the browser itself aborts when a
page is left). Routed to WP-43 (ship a `public/favicon.ico` in a new app; a `data:` icon would
be refused by the policy). During the restart the browser also logged its own refused
connections. Sections 11 and 12 and steps 3 and 4 of section 13 were indeed not run in this
pass.

## Finding 1: a PNG file over about 16 MiB cannot be shown (not new in 0.5.0)

- Seen: the post page of the 20 MiB cover says "The cover cannot be shown."; the log has `WARN
  blog.posts: cover not shown blob=1 kind=integrity`, 2 ms after the request.
- Cause, measured with a scratch program calling Blood's `image.decode(bytes, Caps { max_pixels:
  16_777_216 })` directly, the same on Blood 0.0.23 and 0.0.25: `image.probe` answers the right
  size and format, and `image.decode` answers `Error.Malformed` when the PNG file is larger than
  about 16 MiB, whatever its pixels.

  | File | Bytes | Pixels | `image.decode` |
  |---|---|---|---|
  | PNG, RGBA, level 0 | 9,029,218 | 1500×1500 | ok |
  | PNG, RGBA, level 0 | 16,699,429 | 2040×2040 | ok |
  | PNG, RGBA, level 0 | 16,853,813 | 2100×2000 | `Malformed` |
  | PNG, RGBA, level 0 | 21,668,027 | 2700×2000 | `Malformed` |
  | PNG, RGB, level 0 | 16,251,636 | 2700×2000 | ok |
  | PNG, RGBA, level 6 | 32,342 | 2700×2000 | ok |
  | PNG, RGBA, level 1 | 111,742 | 2700×2000 | ok |
  | PNG, noise | 8,392,442 | 2400×2400 | ok |
  | JPEG, noise | 20,194,632 | 3000×3000 | ok |
  | JPEG, noise | 35,894,963 | 4000×4000 | ok |

  So the limit is on a PNG's size as a file (between 16,699,429 and 16,853,813 bytes: about
  2^24), not on its pixel count or its decoded size, and JPEG is not affected at 36 MB.
  The files above over the limit are all level 0 (stored, not compressed). A later run on 0.0.25
  added ordinary compressed PNGs (noise at level 6): 16,351,727 bytes decodes; 17,138,993,
  18,335,138 and 22,635,217 bytes answer `Malformed`; 4000×4000 pixels decode at 14,653,944
  bytes. So the limit holds for compressed PNGs too (rows and commands: `plans/upstream.md`).
- What it means in Vein: `vein.storage` accepts an image of up to 50 MiB for variants
  (`MAX_VARIANT_SOURCE`, `pkg/vein/storage/media/variant.blood`) and answers `TooLarge` above
  that or above 16,777,216 pixels. A PNG between about 16 MiB and 50 MiB is stored and served as
  a file, but every variant of it fails `Integrity`, the same answer as a damaged file.
  `plans/wp/manual-checks-0.4.0.md` section 2 step 6 expected the 20 MiB PNG to be shown; it
  cannot be, on either toolchain.
- Routed (ruling B5: recorded, not fixed here): WP-43, to answer something a user can act on for
  a PNG over the limit (a `TooLarge` check on a PNG source's size before decoding, or whatever
  upstream gives); and the upstream entry in `plans/upstream.md`.

## Finding 2: Turbo's progress-bar style is refused by the app's own Content-Security-Policy (not new in 0.5.0)

- Seen: on every page load the console shows "Applying inline style violates the following
  Content Security Policy directive 'default-src 'self''…". The `securitypolicyviolation` event:
  directive `style-src-elem`, blocked `inline`, source `/assets/vendor/turbo.js` line 3577. The
  page holds one `<style>` element, Turbo's `.turbo-progress-bar { position: fixed; … }`, with
  no nonce; the page has no `<meta name="csp-nonce">`. The response header is
  `Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-…'` (no `style-src`, so
  styles fall back to `'self'`; the default of `pkg/vein/web/config.blood`).
- Effect: a console error on every page of every full app, and Turbo's progress bar (shown on a
  visit that takes more than half a second) has no style. Nothing else is refused.
- Routed (not fixed here: it changes a security header and needs its own review): WP-43, with
  two options: give Turbo the nonce (`<meta name="csp-nonce">` in the layout helper and
  `style-src 'self' 'nonce-…'`), or serve the progress-bar rule from the app's stylesheet and
  tell Turbo not to add its own.

## Finding 3: a second `blood` command in a later image layer fails on Blood 0.0.25

From the Linux runs of the same day (`plans/wp/WP-39.md`, "Real runs on Blood 0.0.25"), not from
the browser; recorded here because the lead routed the three together.

- Seen: `error: cannot inspect "/root/.cache/blood/v1/ws/<id>" (errno 18)`, exit 2, for a `RUN
  blood check` or `RUN blood test` added after the generated Dockerfile's `blood build` line,
  and for any `docker run` of the build stage. The generated Dockerfile runs one workspace
  command and is not affected.
- Cause as measured there: Blood 0.0.25 records the workspace folder's identity in its cache,
  and on overlayfs the folder's identity changes between layers.
- Workarounds that worked: one `RUN` joined with `&&`, or `rm -rf /root/.cache/blood/v1/ws`
  first. Not measured on 0.0.23.
- Routed: the deployment page and the known limits tell users; the upstream entry in
  `plans/upstream.md`; WP-43 by the lead's routing (whether the generated Dockerfile says so in
  a comment is open: ruling 39-linux-second-command).

## Where users read this

- Finding 1: `site/docs/files/` ("Image variants", "Before you rely on it", "What is coming").
- Finding 2: `site/docs/security/` ("Headers, hosts and redirects", "What is coming") and
  `site/docs/live-updates/` ("What a new app ships").
- Finding 3: `site/docs/deployment/` ("The Dockerfile", "Before you rely on it").
- All three: "Known limits in 0.5.0" in `plans/wp/release-notes-0.5.0.md` and on
  `site/docs/upgrading/`.
