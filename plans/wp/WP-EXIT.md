# WP-EXIT: wave 3 exit preparation, code part (Task 18a)

Branch `w3/exit-code` from `wave-3` at 0c76a51. Brief: Task 18 steps 1 and 2 plus the cleanup
sweep the lead listed. Report: `.superpowers/sdd/2026-12-26-vein-wave-3/task-18a-report.md`.

## Rulings

- Ruling blog-consumer: `examples/blog/assets/channels/comments.js` keeps its own consumer, made
  on the first post page that has a comments section, instead of importing `channels/consumer`.
  Only its comment changes: it now says `vein/cable` reads the token at every (re)connect.
  — The Task 21 fix removed one reason for the workaround (the token read once at import). The
  other reason still holds: `vein_cable.js` opens the socket in the consumer's constructor, and
  `channels/consumer.js` builds it at import. `application.js` imports `channels/comments` on
  every page, so importing the shared consumer would open a socket on every page, signed out
  or not. Anonymous sockets are accepted, up to a quarter of `max_sockets`. That changes what the
  example does. — Cost if wrong: one module keeps 6 lines that a later lazy-consumer helper
  could replace.
- Ruling blog-label: the cover field's label is `f.label("cover")` (it renders
  `<label for="post_cover">`, as the hand-written tag did) and the field is
  `f.file_field("cover", [("accept", COVER_TYPES), ("data-direct-upload-url",
  DIRECT_UPLOADS_PATH)])`. — It writes the same `name`, `id` and attributes as the hand
  `void_tag`. The posts tests that select `input[name="post[cover]"]` pass unchanged. — Cost if
  wrong: the label text comes from i18n (`Cover` by default), not from a literal.
- Ruling upload-variants: the four path variants are generated-app tests over `Site.Web` with
  `http.call`, each with a token that is valid for the exact 8 MiB + 1 body. The test helper
  `upload_token_for` strips `/vein/files/disk/` from the URL `Files` answers. Each variant
  expects 413 from the visit before routing. — With a valid token, the visit's limit is the only
  thing that stops the body. If a variant ever got the 100 MiB limit, the test would answer 204
  (stored) or 404, not 413. — Cost if wrong: none found.
- Ruling csrf-upload: the CSRF test sends the session cookie without `X-CSRF-Token`
  (`cookie_header()`, a new helper in the generated tests) on a token-valid 8 MiB + 1 `PUT` and
  expects 422, the app's CSRF answer (the same status as the existing direct-upload CSRF test).
  — Cost if wrong: none.
- Ruling dev-cap: `vein dev` reads one file past `watch_cap` to learn whether any file was left
  out, keeps the first `watch_cap`, and says "watching only the first N files" only when the
  snapshot held more than N. `snapshot_capped` is unchanged. — Before, an app with exactly N
  files was told some were dropped. — Cost if wrong: one more `stat` per poll at the cap.
- Ruling media-tools: the generated `Dockerfile` keeps its runtime `apt-get` line as it is
  (`ca-certificates tzdata`). The generated README (full apps) and `pkg/vein/storage/README.md`
  say that video and PDF previews need `ffmpeg` and `poppler-utils`, and how to add them. — Image
  variants need no tool. The two packages add a lot to every image, and many apps show no
  previews. Without them a preview fails `Unavailable` (503), and the README says so. — Cost if
  wrong: an app that wants previews in production adds one apt line.
- Ruling api-digests-18a: the three API-app digests in `generators/app/api_tests.blood` are
  re-recorded for the README alone (the line on a reverse proxy other than kamal-proxy, and the
  credentials editor's swap files). Both notes are meant for API apps too. — Cost if wrong: none.
