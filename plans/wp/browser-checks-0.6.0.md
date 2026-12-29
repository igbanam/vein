# Browser checks for v0.6.0 (wave 4, Task 14)

The 0.6.0 counterpart of `plans/wp/browser-checks-0.5.0.md`: the sections of
`plans/wp/manual-checks-0.4.0.md` that passed in 0.5.0, run again, then wave 4's own checks (a to
e), on the example app built from the wave-4 trunk on Blood 0.0.25. Section numbers are those of
`manual-checks-0.4.0.md`. A check that was not run is recorded as not run, never as passed.

## Who ran it, and on what

- Who: a subagent of the lead, on 2026-12-29, with Playwright driving Chromium 159.0.8154.113. No
  person sat at a browser. Each window was a browser context of its own (its own cookies), made
  and closed inside one Playwright call.
- What: trunk `wave-4` at d2c7c30, detached in a scratch worktree. `vein` built from `apps/vein`
  (`blood build veincli.main`) on Blood 0.0.25; `vein about` printed `vein 0.6.0`, `blood
  toolchain 0.0.25`. The two key files were made in a scratch app outside the repository (`vein
  new keysrc --vein-path <worktree>`, then `vein generate mailbox Comments 'comments+*@*'` there,
  so the credentials hold a `mailbox.ingress_password`), copied into `examples/blog/config/` and
  deleted after the pass (section 0 step 2). `vein build` (17 templates, 10 asset files, `build:
  wrote blog`); `db migrate` ("8 migrations applied"); `db seed` ("the seeds are loaded"); `./blog
  serve --addr 127.0.0.1 --port 3950` (development); the browser at `http://localhost:3950`.
- `vein build` in `examples/blog` printed `warning: ignoring ".../.blood" for the workspace store;
  default stores live in the user cache` and made one workspace entry in `~/.cache/blood/v1/ws`
  (7 before, 8 after the build); that entry was removed after the pass (7 again).

## Not run

- Firefox, Safari and WebKit: Chromium only (no other browser installed, none installed for this).
- A screen reader.
- Section 8, the terminal-editor checks.
- Section 4, Turbo back-navigation after an upload.
- Section 5, previews of a video and a PDF.
- Section 7, two schedulers.
- Sections 11 (`vein ci` in a generated app) and 12 (a real `kamal setup`); steps 3 and 4 of
  section 13 (`jobs schedule`, `jobs relay`).

These remain for a person: Safari, Firefox, a screen reader, the terminal-editor checks, and
sections 4, 5 and 7.

## What passed

### The 0.5.0 sections, again on 0.6.0

**1. The live index.** `/posts` carries `<turbo-stream-source src="/vein/cable/stream?s=…">`; the
stream request is an `eventsource` answered 200. A post created in a second window ("Live one")
was at the top of the first window's list 139 ms after the submit, with no reload. The stream URL
with its last two characters changed to `00` answered 404.

**2. A 20 MiB cover with progress events.** `cover-20m.png` (21,668,027 bytes, 2700×2000 RGBA,
PNG level 0): events `start` ×1, `progress` ×1 (21,668,027 of 21,668,027), `end` ×1, no `error`;
`POST /vein/files/direct_uploads` 200 (with `X-CSRF-Token`), `PUT /vein/files/disk/…` 204, `POST
/posts` 303, the post page with "Post created.". The upload passed; the cover frame says "The
cover cannot be shown." (check c, finding 1).

With a small cover (`cover.png`, 8,022 bytes, 1200×900) steps 6 and 7 held: the frame's image has
a `srcset` of two `/vein/files/…` paths with `400w` and `800w` (natural width 800); the image
answers 200 with `Content-Disposition: inline; filename="cover.png"; filename*=UTF-8''cover.png`,
`Content-Type: image/png` and `X-Content-Type-Options: nosniff` (headers read from the image's
response, not by "Open image in new tab").

**3. A checksum mismatch is refused.** With the request's checksum replaced by zeros: events
`start`, `progress 8022 8022`, `error 422 Unprocessable Content`; `POST
/vein/files/direct_uploads` 200, `PUT /vein/files/disk/…` 422; no `POST /posts`; the page stays
on `/posts/new` with the submit button enabled; `/posts` lists no "Tampered".

**6. Channels over WebSocket.** Two signed-in readers (ada, grace) on `/posts/5`, each "Comments:
connected". Each socket: `{"op":"welcome"}` received,
`{"op":"subscribe","id":"s1","channel":"Comments","params":{"post":5}}` sent,
`{"op":"confirm","id":"s1"}` received; pings answered by pongs (2 each in the first seconds).
"hello from A" and "and back from B" appear in both windows as `user 1: …` and `user 2: …`.
`<b>bold?</b>` is shown as text (no `<b>` element). An anonymous reader sees "Sign in to
comment.", no form, no token, and opens no socket.

Server restart (SIGINT, 4 s down, started again, with both windows open): each window logged
"Comments: disconnected", then three refused connections of the browser's own
(`net::ERR_CONNECTION_REFUSED`), then a new socket that got `welcome`, sent `subscribe` again by
itself, got `confirm`, and "Comments: connected" 8.3 s after the disconnect. "after restart A"
and "after restart B" arrived in both windows.

**9. Sign out and back in under Turbo, same tab.** The example has no sign-out control on its
pages, so the sign-out was a Turbo-submitted form (`DELETE /session` with the page's token). Every
step stayed in the same document (a marker set on `window` survived). After sign-out the post page
says "Sign in to comment." and has no token. After signing in as grace and a Turbo visit to the
post, the page's token differs from ada's (whole 81-character tokens compared), a new socket
subscribed (`s2`), exactly one socket is open, and "now as grace" arrives as `user 2: now as
grace` in both windows. Step 4 did not hold as written: finding 3.

**10. An anonymous visitor.** `/posts/new` and `/posts/5/edit` end at `/session/new`. `POST
/vein/files/direct_uploads` answers 422 without the CSRF token and 403 with it. A `DELETE` of
the post is redirected and the post still answers 200.

**13. Stop lines.** Four stops, each printing `INFO vein.web.serve: stopping: finishing open
requests for up to 1 s signal=SIGINT`, then `INFO vein.web.serve: stopped drain_ms=…`:

| Pages open at the signal | `drain_ms` | Process gone after |
|---|---|---|
| none (step 2) | 0 | 0.07 s |
| two post pages, each with a socket | 0 | 0.04 s |
| an index page (event stream) and a post page (socket) | 1001 | 1.04 s |
| the same two, still reconnecting after a restart | 0 | 0.02 s |

So the 1 s wait of step 1 was seen once (0.5.0 saw only `drain_ms=0`). `jobs work`, stopped by
SIGINT during check e, printed `INFO vein.job.work: stopping signal=SIGINT` and was gone at once.

### Wave 4's own checks

**a. A clean console.** Over `/`, `/posts`, a post page (anonymous and signed in), `/session/new`,
the sign-in, `/posts/new`, a post created, `/vein/mail` and `/vein/mail/passwords/reset`:
`securitypolicyviolation` events: 0 on every page. The response header is
`Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-…'; style-src 'self'
'sha256-WAyOw4V+FqDc35lQPyRADLBWbuNK8ahvYEaQIYF1+Ps='; base-uri 'self'`, and every full page holds
Turbo's `<style>` `.turbo-progress-bar { … }`, now allowed. Every page links `<link rel="icon"
href="/favicon.svg">`, which answered 200 each time; the browser asked for no `/favicon.ico` on
these pages (the server log's only `/favicon.ico` lines are a `curl` of the checker's own and
finding 2). Every console message and failed request over these pages:

- `log: Comments: connected` on a signed-in post page;
- `error: Failed to load resource: … 404` for `/posts/x`, on the post whose body held the test
  markup `<img src="x" onerror=…>` of check d (the sanitiser keeps `src="x"`, a relative path);
- the `/vein/cable/stream?s=…` event stream, `net::ERR_ABORTED` when `/posts` is left (the
  browser's own abort).

Nothing else.

**b. Turbo's progress bar on a slow visit.** With Chromium's network throttled (CDP
`Network.emulateNetworkConditions`, 2.5 s latency, 50 kB/s), a click from `/posts` to `/posts/1`
took about 2.9 s. From 0.55 s the page held `.turbo-progress-bar` with `position: fixed`, `top:
0px`, `height: 3px`, `background-color: rgb(0, 118, 255)`, `z-index: 2147483647`, its width
growing from 128 px and running to the full width as the page arrived, then fading out
(screenshot `b-progress-bar.png`: a blue bar at the top). Policy violations: 0.

**c. A PNG over 16 MiB as a cover.** The 20 MiB cover of section 2: the cover frame says "The
cover cannot be shown." (unchanged from 0.5.0); the log now has `WARN blog.posts: cover not shown
blob=4 kind=too_large` (0.5.0: `kind=integrity`). The post's body, which embeds the same file,
shows the whole original PNG (finding 1). A small PNG cover is still shown with its `srcset`
(section 2 above).

**d. A rich-text body.** Post "Rich one", cover `cover.png`, body:

```
<h2>Rich heading</h2><p>Para with <strong>bold</strong>, <em>em</em> and <a href="https://example.com/x" onclick="alert(1)">a link</a>.</p><script>window.__pwned=1</script><img src="x" onerror="window.__pwned=2"><ul><li>one</li><li>two</li></ul><blockquote>quoted</blockquote>
```

Stored in `vein_rich_texts` as `<vein-embed ref="…"></vein-embed>` followed by the sanitised
markup. The post page's body, as the server sends it:

```
<dd class="body"><figure class="embed"><img src="/vein/files/…/cover.png" alt="cover.png"></figure>
<h2>Rich heading</h2><p>Para with <strong>bold</strong>, <em>em</em> and <a href="https://example.com/x">a link</a>.</p><img src="x"><ul><li>one</li><li>two</li></ul><blockquote>quoted</blockquote></dd>
```

The heading, emphasis, link, list and quote render; the `<script>` element is gone with its
content; `onclick` and `onerror` are gone (the link keeps its `href`, the image its `src="x"`); no
dialog opened. The cover is embedded at the body's head as a figure; the cover frame above shows
its `400w`/`800w` variants.

**e. Inbound mail.** With `/posts/5` open in a signed-in window: one relay request, `POST
/vein/mailbox/relay`, `Content-Type: message/rfc822`, Basic auth `relay:<password>` (the password
read from `vein credentials show` into a shell variable and handed to `curl` on standard input,
never printed), a 295-byte message from `grace@example.com` to `comments+5@blog.example` (also as
`X-Original-To`). The answer: `204 No Content`, no body. The server logged `INFO vein.mailbox:
message stored op=accept id=1 state=pending bytes=295`. `./blog jobs work` then logged `received
mailbox=comments id=1`, `comment sent id=1 post=5`, `settled op=settle id=1 state=delivered` and
`job performed job=Inbound … outcome=ok`. The open page added `user 2 (by mail): hello from the
mailbox` under Comments with no reload (the same document; the socket received
`{"op":"message","id":"s1","data":{"by":"user 2 (by mail)","text":"hello from the mailbox"}}`).

A wrong password answered `401 Unauthorized` with `WWW-Authenticate: Basic realm="vein.mailbox"`
and `Content-Length: 0`, and wrote one `WARN vein.mailbox: relay refused op=refused` (plus its
request line).

**The server log over the whole pass** (585 lines over four server runs): 2 `ERROR`, both
`vein.error: record failure … error=NotFound`, from the checker's own visits to posts that did
not exist (`/posts/1` before any post, `/posts/999`); 2 `WARN`, `cover not shown … kind=too_large`
(check c) and `relay refused op=refused` (check e). No token, password or mail address outside
`[FILTERED]`: upload paths and file tokens are `[FILTERED]` (14 times), the stream's query is
`params="s=[FILTERED]"`, no line holds an `@`, and the mailbox and job lines name rows by id only.

## Finding 1: a PNG cover over 16 MiB says "cannot be shown" while the body shows the same file whole

- Seen: post "Big cover" (the 21,668,027-byte PNG). The cover frame says "The cover cannot be
  shown."; the body's embed directly below is `<figure class="embed"><img
  src="/vein/files/…/cover-20m.png">`, which the browser downloaded whole (200) and drew at its
  natural 2700 px, wider than the page's 48rem body (screenshot `c-big-cover.png`). With the
  small cover the embed is drawn at its natural 1200 px too.
- Cause: the frame shows variants, and a PNG over 16 MiB now fails `TooLarge` (W4-38), as
  `site/docs/files/` says ("a cover frame built like the example's says 'The cover cannot be
  shown.'"). The embed renders the original file, by design ("No variant is made when rendering",
  `site/docs/rich-text/`), and the example's stylesheet has no rule for `figure.embed img`.
- What a user can act on: the developer gets `kind=too_large` in the log, which names the cause;
  the reader of the page sees the same words as in 0.5.0, while the picture is shown below them.
- Not routed by this pass; for the lead: whether the example's frame says why (too large) or
  stops showing the frame when the body embeds the cover, and whether the example's stylesheet
  bounds `figure.embed img` (for example `max-width: 100%`).

## Finding 2: Vein's development error page has no icon, so Chromium asks for `/favicon.ico`

- Seen: on `/posts/1` before any post existed, the development page "NotFound … The action failed
  with vein.record.Error.NotFound (status 404)" (`pkg/vein/web/record/diagnostic.blood`) has no
  `<link rel="icon">`; Chromium asked for `/favicon.ico` and logged "Failed to load resource: …
  404"; the server logged `path=/favicon.ico status=404`.
- Scope: development only, on an error page. The pages of check a, the layout and the example's
  four `public/` error pages link `/favicon.svg`.
- Not routed by this pass; small: the diagnostic page could link `/favicon.svg` as the layout
  does.

## Finding 3: after sign-out in the same tab the script opens a socket with no token (not new in 0.6.0)

- Seen: signed in on `/posts/5`, then signed out under Turbo and back on the post: the first
  socket sent `unsubscribe`, closed, and a new socket opened at once without a `token` parameter;
  the server answered `{"op":"welcome"}` and pinged it (3 pings in 10 s); it subscribed nothing
  and stayed open until the next sign-in replaced it. A fresh anonymous page opens no socket
  (section 6).
- `manual-checks-0.4.0.md` section 9 step 4 expects "the socket closes and no new one opens".
  `pkg/vein/cable/js/vein_cable.js` says what it does: "a different token in the page (another
  user, or none after sign-out) closes the socket and opens a new one at once". The script and the
  example's channel modules are unchanged since `v0.5.0` (`git log v0.5.0..` lists no commit), so
  0.5.0 behaved the same; its record did not run step 4.
- Effect: one idle anonymous socket per signed-out tab that had a consumer, counted against the
  cable's anonymous limit; no identity is attached to it.
- Not routed by this pass: either the check's step 4 is reworded to what the script does, or the
  script opens no socket when the page has no token.

## Where users read this

- Finding 1: `site/docs/files/` ("Image variants", "Before you rely on it") and
  `site/docs/rich-text/` ("Embedding files"); the example's `README.md` ("Rich text and comments
  by mail"). Neither says that the embed draws the original at its natural size.
- Finding 2: not on the site.
- Finding 3: `pkg/vein/cable/js/vein_cable.js`'s header comment; `site/docs/live-updates/` and the
  example's `README.md` ("A reader's page carries a cable identity token") do not mention the
  anonymous socket.
- What 0.6.0 lifted and this pass saw hold in Chromium (the policy's style hash with Turbo's bar,
  the icon): "Known limits in 0.6.0" in `plans/wp/release-notes-0.6.0.md` and
  `site/docs/upgrading/`.
