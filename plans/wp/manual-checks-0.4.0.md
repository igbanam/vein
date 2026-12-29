# Manual checks for v0.4.0 (wave 3 checkpoint)

Owner checks an agent cannot do: a real browser driving Vein's two scripts (`vein_cable.js`,
`vein_upload.js`) and Turbo (ruling W3-30 (4), owner Q5 (a)), and a real terminal (STATE §6 item
13). Each check has numbered steps and the result to see. Record each result (pass, fail with what
was seen, or not run and why) in `plans/wp/WP-03c.md` under "Manual checks: results", with the
browser and its version (`chrome://version`, `about:support`). A check that was not run is
recorded as not run, never as passed.

What Task 17 already ran without a browser is in `plans/wp/WP-03c.md` ("Automated parts"): the
same flows over `curl` against the built example app (the live index's event stream, a direct
upload, a checksum mismatch, previews through the real tools, two schedulers). The browser checks
below cover what only a browser shows: the scripts' behaviour, Turbo's handling of the streams and
frames, and the console.

## 0. Set up (once)

Use `~/.blood/toolchains/v0.0.23` first on `PATH` in every terminal:
`export PATH=$HOME/.blood/toolchains/v0.0.23:$PATH`.

1. From the repository root, build the `vein` tool:
   `mkdir -p /tmp/vein-0.4.0 && blood build veincli.main -o /tmp/vein-0.4.0/vein`.
2. If `examples/blog/config/master.key` is missing (a fresh clone; the key and
   `config/credentials.enc` are never committed, W2B-8), make the two key files in a scratch app
   and copy them in. Never run `vein new blog --force` inside `examples/`: it replaces the
   example's own files with a bare generated app (no posts, 3 migrations), which an earlier form
   of this step did.
   1. `mkdir -p /tmp/vein-0.4.0/keys && cd /tmp/vein-0.4.0/keys`
   2. `BLOOD_DB=/tmp/vein-0.4.0/keys-store /tmp/vein-0.4.0/vein new keysrc --vein-path <absolute path of this repository>`
   3. `cp keysrc/config/master.key keysrc/config/credentials.enc <repository>/examples/blog/config/`
   4. Back in the repository: `git status --short examples/blog` prints nothing (both files are
      git-ignored). If it lists files, run `git checkout -- examples/blog`.
3. `cd examples/blog`, then `/tmp/vein-0.4.0/vein build` (writes `./blog`; do not set `BLOOD_DB`
   to a folder inside the checkout, `blood` refuses it).
4. `./blog routes` lists the `/posts` routes (if it lists only `/`, `/up` and the `/vein/...`
   routes, the example's files were replaced: see step 2.4, then build again).
   `rm -f db/blog.db && ./blog db migrate && ./blog db seed` (expect `5 migrations applied`, then
   `the seeds are loaded`: two development readers, `ada@example.com` / `ada-reads-the-blog` (user
   1) and `grace@example.com` / `grace-reads-the-blog` (user 2); `db/seeds.blood`). Do not use
   `db reset` (finding F4 in `plans/wp/WP-03c.md`).
5. Make the test files (in `/tmp/vein-0.4.0`):
   - a 20 MiB image: `ffmpeg -f lavfi -i testsrc=size=2700x2000 -frames:v 1 -pix_fmt rgba -compression_level 0 /tmp/vein-0.4.0/cover-20m.png`
     (about 21.6 MB; check with `ls -l`);
   - a 7.5 MiB image: `ffmpeg -f lavfi -i testsrc=size=1400x1400 -frames:v 1 -pix_fmt rgba -compression_level 0 /tmp/vein-0.4.0/cover-7m.png`;
   - a small image: `ffmpeg -f lavfi -i testsrc=size=1200x900 -frames:v 1 /tmp/vein-0.4.0/cover.png`;
   - a video: `ffmpeg -f lavfi -i testsrc=duration=3:size=640x480:rate=25 -pix_fmt yuv420p /tmp/vein-0.4.0/clip.mp4`;
   - a PDF: any one-page PDF, copied to `/tmp/vein-0.4.0/paper.pdf`.
6. Start the server: `./blog serve --addr 127.0.0.1 --port 3000` (development: assets from disk).
   Leave the terminal open; its log is needed below.
7. Open `http://localhost:3000/posts` (use `localhost`, not `127.0.0.1`, in both browsers:
   `crypto.subtle`, which the upload script needs, exists only in a secure context, and
   `http://localhost` is one). Since the final review (W2) creating, editing and deleting a post
   and requesting an upload target need a signed-in reader: in each browser open
   `http://localhost:3000/session/new` and sign in as `ada@example.com` / `ada-reads-the-blog`
   before sections 1 to 5 (section 6 signs in its own readers). Section 9 checks the anonymous
   case.

Run sections 1 to 6 and 9 in Chrome, then again in Firefox (sections 10 to 12 need no second
browser). Firefox was not installed on the machine
Task 17 ran on (so neither browser check was run by an agent): install it with
`brew install --cask firefox`. If you prefer not to install it, Chrome plus Safari is an accepted
alternative (ruling 17-firefox): run the sections in Safari instead and record "Safari" with its
version (Safari → About Safari); in Safari turn on the developer tools first (Settings → Advanced
→ "Show features for web developers").

## 1. The live index (Turbo Streams over SSE; rulings W3-4, W3-5, W3-23)

1. Window A: `http://localhost:3000/posts`. Open the developer tools, Network tab, filter `stream`:
   one request to `/vein/cable/stream?s=…`, type `eventsource`, status 200, still pending.
2. Console of window A: no errors. (Note, 2026-12-27: one Content-Security-Policy error per page
   load, about Turbo's inline style, is expected until finding 2 of
   `plans/wp/browser-checks-0.5.0.md` is fixed; so is one 404 for `/favicon.ico` per browser
   session, which a new app does not have.)
3. Window B (a second window of the same browser): `http://localhost:3000/posts/new`, title
   `Live one`, body `x`, no cover, **Create Post**.
4. Expected in window A, without a reload: `Live one` appears at the top of the list within about
   a second. In the Network tab, the stream request's EventStream (Chrome) or Response (Firefox)
   shows one message holding `<turbo-stream action="prepend" target="posts">`.
5. Expected in the server log: no `Warn` or `Error` lines; no request line for the stream at all
   (`Site.Root` answers streams and writes no log line), so the token is nowhere in the log.
6. Tampered stream token: in window A's console,
   `new EventSource(document.querySelector("turbo-stream-source").src.slice(0, -2) + "00")`, then
   look at the Network tab: that request answers 404 (a bad token subscribes nothing, W3-5).

## 2. A 20 MiB cover with progress events (W3-29, W3-30 (4))

Finding F1 in `plans/wp/WP-03c.md` (a 413 for a `PUT` over 8 MiB) was fixed by Task 21
(`Visit.open_within`), so run this section as written with the 20 MiB file. The example now needs a
signed-in reader for every post write and upload target (final review W2): sign in first (section
0 step 7), or the form redirects to the sign-in page. Past 100 MiB the script refuses a file
itself (`vein:upload:error`, status 413, "file too large", no request sent); that is not checked
here.

1. Window A: `http://localhost:3000/posts/new`.
2. In the console, type this one line (it logs every upload event):
   `["start","progress","end","error"].forEach(n => document.addEventListener("vein:upload:" + n, e => console.log(n, e.detail.loaded ?? "", e.detail.total ?? "", e.detail.status ?? "", e.detail.message ?? "")))`
3. Title `Big cover`, body `x`, Cover: `/tmp/vein-0.4.0/cover-20m.png`. **Create Post**.
4. Expected in the console: one `start`; several `progress` lines with `loaded` growing to
   `total` (about 21,600,000); one `end`; no `error`. (Throttle the network in the Network tab,
   "Fast 4G", if the upload is too fast to see more than one `progress`.)
5. Expected in the Network tab, in order: `POST /vein/files/direct_uploads` 200 (request header
   `X-CSRF-Token` present), `PUT /vein/files/disk/…` 204 or 200, then the form's `POST /posts`
   303 and the post page.
6. Expected on the post page: a `Post created.` flash; the cover frame loads by itself (Network:
   `GET /posts/<id>/cover?frame=cover&v=<n>` 200) and shows the image at most 400 px wide; the
   `<img>` has a `srcset` of two `/vein/files/…` paths with `400w` and `800w`.
   (Note, 2026-12-27: with the 20 MiB PNG this step cannot hold. The frame says "The cover
   cannot be shown.": a PNG file over about 16 MiB cannot be decoded, finding 1 of
   `plans/wp/browser-checks-0.5.0.md`. To see a cover, use a JPEG or a PNG under 16 MiB, such as
   `cover.png`.)
7. Right-click the image, "Open image in new tab": it is shown (not downloaded). In the Network tab
   the image's response has `Content-Disposition: inline…` and `X-Content-Type-Options: nosniff`.
8. Console: no errors. (Note, 2026-12-27: but for the one policy error per page load of
   section 1 step 2.)

## 3. A checksum mismatch is refused (W3-29, Review Focus 9)

1. Window A: `http://localhost:3000/posts/new`, and the console listener of 2.2 again.
2. In the console, type this one line (it replaces the checksum the script sends with zeros):
   `{const s = XMLHttpRequest.prototype.send; XMLHttpRequest.prototype.send = function (b) { if (typeof b === "string" && b.includes('"checksum"')) { const j = JSON.parse(b); j.checksum = "0".repeat(64); b = JSON.stringify(j) } return s.call(this, b) }}`
3. Title `Tampered`, body `x`, Cover: `/tmp/vein-0.4.0/cover.png`. **Create Post**.
4. Expected: the console shows `start`, `progress`, then `error … 422 …`; the Network tab shows
   the `PUT /vein/files/disk/…` answered 422; the form is not submitted (no `POST /posts`), and the
   **Create Post** button is enabled again.
5. Reload the page (the override is gone). `http://localhost:3000/posts` lists no `Tampered`.

## 4. Turbo back-navigation after an upload (Task 19 hand-off)

1. Window A: `http://localhost:3000/posts/new`; title `Back nav`, body `x`, Cover:
   `/tmp/vein-0.4.0/cover.png`; **Create Post**; the post page shows.
2. Press the browser's Back button.
3. Expected: the new-post form is shown from Turbo's snapshot. Note what it shows: the file input
   enabled or disabled, and whether a hidden `post[cover]` input is still in the form (Elements
   tab). Then choose `/tmp/vein-0.4.0/cover.png` again and submit with title `Back nav 2`.
4. Expected: a second post `Back nav 2` with its own cover, no `error` event, no console error. If
   the snapshot kept the disabled input or the old hidden signed id, record exactly what happened
   (a known risk from the Task 19 review, not a pass or fail by itself).
5. Also try a submit button outside the form: in the Elements tab add `id="f"` to the form and,
   after it, `<button form="f">Outside</button>`; choose a file and click **Outside**. Expected:
   the upload runs first (events in the console), then the form is submitted once.

## 5. Previews of a video and a PDF (Task 12 hand-off; W3-19b)

1. Create a post `Clip` with Cover `/tmp/vein-0.4.0/clip.mp4`, then a post `Paper` with Cover
   `/tmp/vein-0.4.0/paper.pdf`.
2. Expected on each post page: the cover frame shows a still (the video's first frame; the PDF's
   first page), no "The cover cannot be shown." note.
3. Expected on disk, in `examples/blog`: `tmp/` exists; no `vein-media-*` folder is left in
   `tmp/` after the page has loaded; `storage/` holds the files.

## 6. Channels over WebSocket: a comment both ways, and a server restart (W3-17, W3-28, W3-30 (4))

The example's `Comments` channel (`app/channels/comments.blood`, `assets/channels/comments.js`):
a signed-in reader's post page carries `<meta name="vein-cable-token">` and a comments section;
the page module opens one socket on the first such page and subscribes to that post's comments.

1. Window A (a normal window): `http://localhost:3000/session/new`, sign in as `ada@example.com` /
   `ada-reads-the-blog`. Window B (a private window, so it has its own cookies): sign in as
   `grace@example.com` / `grace-reads-the-blog`.
2. In window A create a post `Talk` (no cover). Open `http://localhost:3000/posts/<its id>` in both
   windows and reload each once (the socket takes the token of the first post page it sees).
3. Expected in each window: a "Comments" heading with a text field; the console shows
   `Comments: connected`; the Network tab (filter `WS`) shows `/vein/cable/socket?token=…` with
   status 101, and in its Messages: `{"op":"welcome"}` received, `{"op":"subscribe","id":"s1",
   "channel":"Comments","params":{"post":<id>}}` sent, `{"op":"confirm","id":"s1"}` received, then a
   `{"op":"ping"}` received and a `{"op":"pong"}` sent every 3 seconds.
4. In window A type `hello from A` and press **Send**. Expected: both windows add
   `user 1: hello from A` under Comments within a second. In window B send `and back from B`:
   both add `user 2: and back from B`.
5. Send `<b>bold?</b>` from A: both windows show it literally, as text (no bold).
6. Server restart: in the server's terminal press Ctrl-C, then start it again
   (`./blog serve --addr 127.0.0.1 --port 3000`) within about 10 seconds.
   Expected in each window: `Comments: disconnected`; the browser's own lines for the refused
   connection attempts while the server is down (record them; they are not the script's errors);
   then a new socket with status 101, `welcome`, the `subscribe` sent again by itself, `confirm`, and
   `Comments: connected`. Send a comment each way again: both arrive (step 4).
7. Anonymous reader: a third window (private, not signed in) on the same post shows "Sign in to
   comment." and opens no socket (Network, `WS`: nothing).
8. Console in windows A and B over the whole section: no errors from `vein/cable.js`,
   `channels/comments.js` or Turbo. (Note, 2026-12-27: but for the one policy error per page
   load of section 1 step 2, whose source is `vendor/turbo.js`.)

What Task 17 checked without a browser (`plans/wp/WP-03c.md`): the same subscribe, both-ways
comments, anonymous reject, a foreign `Origin` and a tampered token (both 403) over a real loopback
socket. What only this section checks: the client script's reconnect, back-off and resubscription,
its ping/pong, and the page module.

## 7. Two schedulers push each fire time once (W3-10, design 9.10)

Task 17 ran this one itself (`plans/wp/WP-03c.md`, "Automated parts"); repeat it at the
checkpoint only if the scheduler changed after Task 17.

1. In `config/recurring.toml`, change the `cleanup` task's cron to `* * * * *` (every minute).
2. Two terminals in `examples/blog`: `./blog jobs schedule` in each.
3. Wait two full minutes, then stop both (Ctrl-C).
4. `sqlite3 db/blog.db "SELECT count(*) FROM vein_jobs WHERE payload LIKE '%Cleanup%'"`:
   expected `2` (once per minute, never once per process); each terminal's log shows, per minute,
   `outcome=pushed` in one and `outcome="already pushed"` in the other.
5. Put the cron back to `0 * * * *`; `git diff config/recurring.toml` shows nothing.

## 8. The terminal checks (STATE §6 item 13)

STATE §6 item 13 lists them; run them at the same checkpoint: (a) `EDITOR=vi vein credentials
edit`; (b) `EDITOR="vim -n"` with `secret_key_base` deleted; (c) Ctrl-C against `vein` while `vi`
is open; (d) Ctrl-C typed inside the editor; (e) Ctrl-C during `vein test`. Steps and expected
results are in STATE §6 item 13 and `plans/wp/WP-38a.md` ("Manual checks").

## 9. Sign out and back in under Turbo: the socket reopens with the new token (L4)

`vein_cable.js` remembers the token it connected with and, on every `subscribe` and `turbo:load`,
reopens the socket when the page's `<meta name="vein-cable-token">` differs. It has no JavaScript
test runner, so this is its only check. Chrome is enough; Firefox or Safari if time allows.

1. Window A: signed in as `ada@example.com`, on `http://localhost:3000/posts/<a post id>` (the
   section 6 post `Talk`). Network tab, filter `WS`: one `/vein/cable/socket?token=…`, status 101.
   Note the first characters of `token`.
2. Sign out with the page's own control (a Turbo visit, no full reload), then sign in as
   `grace@example.com` / `grace-reads-the-blog` and open the same post (Turbo visits again).
3. Expected: the Network tab lists a second socket request whose `token` differs from step 1, status
   101, and the first one is closed (a close frame, not still open); the Messages of the new socket
   show `welcome`, `subscribe`, `confirm`. Send a comment: it shows as `user 2: …` (Grace's own
   identity), never `user 1`.
4. Sign out and stay signed out on a post page: Expected: the first socket sends `unsubscribe` and
   closes, and a new socket opens at once without a `token` parameter (the page has no token now,
   and the script reopens on a changed token, as its header says); the server answers `welcome`
   and pings it, and nothing is subscribed on it (no `confirm`). It stays open until the next
   sign-in replaces it. A fresh anonymous page, loaded rather than reached by sign-out, opens no
   socket (the section 6 step 7 result). (Reworded in wave 4, ruling L-fw-cable-anon: this step
   used to expect that no new socket opens; the browser pass of 0.6.0, finding 3, saw the script
   do what its header says, unchanged since 0.5.0.)
5. Console: no errors.

## 10. An anonymous visitor cannot write or request an upload target (W2)

Window C: a private window, not signed in.

1. `http://localhost:3000/posts/new`, `http://localhost:3000/posts/<id>/edit` and a `DELETE` (the
   post page's delete control, if shown) all end at the sign-in page (a redirect) or are refused;
   no post is created, changed or deleted (`http://localhost:3000/posts` is unchanged).
2. In the console of window C:
   `fetch("/vein/files/direct_uploads", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({filename: "a.png", content_type: "image/png", byte_size: 10, checksum: "0".repeat(64)})}).then(r => console.log(r.status))`.
   Expected: 422 (no CSRF token). Run it again with the page's token added to the headers
   (`"X-CSRF-Token": document.querySelector('meta[name="csrf-token"]').content`): expected 403
   (the example's `Files` mount refuses an anonymous caller's upload request; it is the upload
   script's `fetch`, so there is no sign-in redirect). Never 200; no `vein_blobs` row appears
   (`sqlite3 db/blog.db "SELECT count(*) FROM vein_blobs"` unchanged).
3. The same as a signed-in reader (window A) does work (sections 2 to 5).

## 11. `vein ci` in a generated app (G1)

The generated `config/ci.toml` runs `["vein", "check"]` and `["vein", "test"]`; an older
`run = "vein check"` string is refused by `vein ci`.

1. In an empty folder: `/tmp/vein-0.4.0/vein new ciapp --vein-path <absolute path of this
   repository>` (as in section 0 step 2: before the tag is published a plain `vein new` would ask
   GitHub for `v0.4.0` and fail to lock; use a `BLOOD_DB` of its own outside the checkout),
   `cd ciapp`. After the tag is pushed, a plain `vein new ciapp` must work too.
2. `PATH=/tmp/vein-0.4.0:$PATH /tmp/vein-0.4.0/vein ci`. Expected: `check … ok` and `test … ok`
   lines, exit 0. Delete the folder afterwards.
3. In `examples/blog`: the same command passes (the blog's own `ci.toml` is the array form).

## 12. A real `kamal setup` against a throwaway host (G2; owner, if you have one)

Optional, needs a host you can throw away. It is the one check that would have caught the missing
`builder.context` (Kamal built from a Git clone that lacked the git-ignored `gen/` and
`public/assets/`).

1. Run this one after `v0.4.0` is pushed (the image fetches Vein from GitHub at the app's tag, so
   an app made with `--vein-path` cannot build in Docker). In a fresh app from a plain
   `vein new` : `vein build`, set `servers`, `registry` and
   `proxy.host` in `config/deploy.yml`, put the master key into `.kamal/secrets`'s source, commit
   the app in a local repository.
2. `kamal setup`. Expected: the image builds from the app folder (no "gen/ not found" or missing
   asset error), the container starts, `serve --prepare` migrates, `/up` answers 200, and the site
   loads over the proxy.
3. Record the host kind and Kamal's version; or record "not run: no host".

## 13. A stopping command says so (WP-STOP)

A stop must not look like a hang. Messages below are exact; the time stamps differ.

1. With the server of section 0 step 6 running (`./blog serve --addr 127.0.0.1 --port 3000`) and a
   browser tab open on `http://localhost:3000/posts`, press Ctrl-C once. Expected at once:
   `INFO  vein.web.serve: stopping: finishing open requests for up to 1 s signal=SIGINT`. Then,
   within about 1 second, `INFO  vein.web.serve: stopped drain_ms=…` (about 1000 when the browser
   holds a spare socket) and the prompt. The 1 s is `web.drain_ms = 1000` in `[development]` of
   `config/app.toml`; remove that line and the same check says `up to 5 s` and waits about 5000
   (the default). The wait is upstream's drain (it counts a browser's spare sockets as open
   requests); pressing Ctrl-C again changes nothing: no new line, the same wait
   (`plans/upstream.md`). A production check, if wanted: `VEIN_ENV=production ./blog serve --addr
   127.0.0.1 --port 3000` (it needs `vein assets build` first) says `up to 5 s`.
2. With no browser tab open (close it, or stop before opening one) both lines appear together,
   the second with `drain_ms=0`.
3. In `examples/blog`, `./blog jobs schedule`, then Ctrl-C: one record,
   `INFO  vein.job.schedule: stopping signal=SIGINT`, within about a second, then the prompt.
4. `./blog jobs relay` needs `queue.database.path` set (the example leaves it empty, and the
   command then refuses with "jobs relay has nowhere to move jobs"): set it to a file path in
   `config/app.toml` for this check (undo it afterwards; `git diff config/app.toml` shows nothing),
   then Ctrl-C:
   one record, `INFO  blog: stopping signal=SIGINT`, within about a second.

## 14. Clean up

Stop the server (Ctrl-C), `rm -rf /tmp/vein-0.4.0`, and in `examples/blog` remove `db/blog.db*`,
`storage/`, `tmp/` and `./blog` (none is committed).
