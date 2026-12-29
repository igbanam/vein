# WP-4-read-land: Task 13 part c (the site's landing steps for v0.6.0)

Branch `w4/wp-4-read-land`, cut from `wave-4` at fc5cde4. Brief
`.superpowers/sdd/2026-12-27-vein-wave-4/task-13c-brief.md`, items 1 to 13. Two sessions: the
first (stopped at its usage limit) made 0833983..eb1bcf2 and left one edit uncommitted; the
second finished from there. The first session's choices are recovered from its commits, its
diffs and the transcripts it left in its scratch folder (the `vein new`, scaffold,
authentication, migrate, test and dev output; the stream read with `curl`; `serve`, `jobs
schedule` and `jobs work` logs). Rulings marked (1) are the first session's, (2) the second's.

## Rulings

- Ruling 13c-pulse-script (1): the `pulse` script of `tools/vein-check/docs_tests.blood` scaffolds
  `Post title:str body:rich_text`, with two tests ("the pulse script's post keeps its body as a
  rich text", "the scaffold script's post keeps its body in its row"); `scaffold` keeps
  `body:str` — why: First Pulse now scaffolds a rich-text body (the plan), and its samples name
  `generated:pulse:…`, so the script must run the same commands or the samples would be held to
  the wrong code; the concept pages quote the plain scaffold — cost if wrong: the brief gave this
  part the file "for the ceiling only"; a reviewer must accept the script change (the second
  session mutated it back to `body:str`: the rich-text test fails; restored).
- Ruling 13c-terminal-counts (1): the landing terminal shows the first lines of each command and
  one `… N more …` line for the rest, with counts taken from the run (44 more files and 3 notes;
  6 more files; 11 files, 6 edits, 11 notes) — why: `docs/website.md` step 5 (a `…` line keeps
  its counts true) — cost if wrong: a count to correct; the second session re-ran `vein new`,
  the scaffold, authentication and `vein db migrate` and got the same lines and counts.
- Ruling 13c-date (1): wave 4's date is 2026-12-29 in `progress.js`, the two static lists and
  the changelog — why: the brief — cost if wrong: the lead corrects it at the checkpoint if the
  merge into `release` is later.
- Ruling 13c-changelog-ref (1): the wave 4 entry's `report__ref` is "v0.6.0" alone — why: ruling
  release-order; the merge id does not exist yet — cost if wrong: the lead adds it at the
  checkpoint.
- Ruling 13c-next-all-later (1): "Next: after wave 4" (status) and the `coming` section say no
  wave is scheduled and list what is left as Later (the rich-text editor O4, provider webhooks,
  revoking stream names and tokens with the expired-token close, the items waiting on Blood, the
  later decisions, the next Blood) — why: wave 4 is the last wave of the plan, and `plans/STATUS.md`
  and design 12 hold no later wave; ruling 4rs-later uses the same words on the docs pages — cost
  if wrong: status words to change when the owner schedules a wave.
- Ruling 13c-demos-real (1): demos 03, 04 and 07 carry `repo:examples/blog/…` samples and the
  caption "Code from `examples/blog`, as in v0.6.0. The demo simulates it in your browser."; demo
  03's simulation reads `post[title]` with `PostDraft` and `post[body]` with `PostText`, refuses a
  blank body (ruling 13a-body-presence) and uses the example's `MOST_TITLE_BYTES` (10,000 bytes,
  was "120 characters"); demo 07 acts out the example's test "the posts index lists a stored
  post"; demo 04's toggle names the example's real test and app layers — why: the WP-43 row's
  site item; a demo may not show what Vein does not do — cost if wrong: none found; the samples
  are held by the test.
- Ruling 13c-no-new-demo (1): no twelfth demo; the upload demo's form sample (demo 09) is
  re-copied from the example and shows `rich.text_area("body")` — why: an inbound-mail demo would
  act out a relay and a job that the inbound-mail page already shows as code and output, and
  rich text is shown by demo 03 and the form; "Adding a demo" asks for the standard of the others
  — cost if wrong: one demo to add later; the count (eleven, `" / 11"`) did not move.
- Ruling 13c-seventh-card (1): "What you can build" gains "An app that takes mail in" (Today:
  `vein generate mailbox`, the relay route, routing by recipient; Know first: Vein checks no
  sender, a retried job can hand a message twice) — why: step 5 (`build`) adds a kind of app the
  wave makes possible; the brief names it — cost if wrong: one card.
- Ruling 13c-vitals (1): `vital-signs` names the four benchmarks and marks each "Checked, not
  quoted"; it quotes no number — why: `plans/bench/README.md` says PROVISIONAL (recorded under
  load); Task 14 re-records them on an idle machine (item 13) — cost if wrong: none; a number can
  be added once that file says idle.
- Ruling 13c-limits-grouped (1): the upgrading page's "Known limits in 0.6.0" is grouped by area
  (`h3`s: PostgreSQL, stopping, uploads and files, rich text, inbound mail, the proxy, the cable,
  jobs and keys, the browser, the image, not built and never run, cryptography), then "Lifted in
  0.6.0" — why: the notes' list is long and a reader looks for their area — cost if wrong: an
  order to change; every item of the notes is there (checked one by one by the second session).
- Ruling 13c-parity-notes (1, one changed by 2): PARITY rows that cover more than was tried got
  notes (SMTP: TLS never run; Docker: built for three app kinds from a local source, `kamal setup`
  never; Structured event reporting: `std.Log` records, no second bus, design C12); Mailbox,
  rich text, storage (`3 · 4`) and the generators (`2b · 3 · 4`) built. The Console row's note
  said "Blood has no REPL to build one on"; the second session replaced that with design 12's own
  alternative ("Run one-off code as a script with blood run") — why: a row of the map is Built only
  if all of it is in Vein; the REPL sentence had no source in design 12 (it stands on the-app and
  introduction pages, 13b's) — cost if wrong: one note.
- Ruling 13c-hero-view (2): the hero's view stage in `circulation-model.js` reads
  `views.posts.show(_page, post, _body_text)`, as a rich-text scaffold's `show` writes it (checked
  in a freshly generated 0.6.0 app) — why: step 5 checks the stages against the generated app — cost
  if wrong: none; the hero's caption says it illustrates the design.
- Ruling 13c-limits-on-pages (2): the release notes' limits that a page's reader would trip on were
  added where 13b's lists lacked them: inbound mail (Vein checks no SPF, DKIM or DMARC; the
  example's `From` trust and the retried comment) and rich text (a direct upload is
  `application/octet-stream` until its bytes arrive, so an early embed renders as a link) — why:
  item 12 — cost if wrong: two list items on 13b's pages.
- Ruling 13c-coming-metrics (2, kept from 1; fix round 1): the landing `coming` lists "Metrics
  and tracing exporters" among the later decisions; in fix round 1 the status page's "Later, by a
  decision of its own" gained the same item in the words of the landing, pipeline and the-app pages
  — why: design 9 names them as extension points outside the approved list, and `docs/website.md`
  wants the same items with the same status words — cost if wrong: none.
- Ruling 13c-browsers (1): the status page says what was checked in a browser was checked in
  Chromium, Safari and Firefox not tried — why: the brief ("unless Task 14 runs them") — cost if
  wrong: Task 14 changes the line if it runs them.

## The runs behind the landing's claims (fix round 1)

Every comment in `site/index.html` and `site/assets/js/terminal.js` that says something was run
on v0.6.0 rests on one of these runs.

**The scratch app.** It lived outside the repository with its own `BLOOD_DB`, on 2026-12-29. The
`vein` used was built from the trunk at fc5cde4; the trunk's later commits (47e9a24, d2c7c30)
change only `tools/vein-upstream`. Steps:

1. `vein new blog --vein-path <this worktree>`, then
   `vein generate scaffold Post title:str body:rich_text`, then `vein generate authentication`,
   then `vein db migrate`. These printed the lines and counts of the landing terminal: 44 more
   files and 3 notes; 6 more files and 3 notes; 11 files, 6 edits and 11 notes;
   `views: compiled 14 templates into gen/views (16 files written, 0 unchanged)` and
   `6 migrations applied`.
2. First Pulse's own edits, copied from the page:
   - the seed;
   - `Authentication` in `Posts.Live`'s needs, and `Authentication.require()` at the head of
     `new` and `create`;
   - the `post` partial and the listening index;
   - the broadcasting `Post.create_with`.
3. `vein db seed` printed `the seeds are loaded`.
4. `./blog serve --port 3917` on 127.0.0.1. It was stopped after the checks:
   `vein.web.serve: stopped drain_ms=0`.

**Demo 11: sign-in.** Run with curl. Each POST carried the form's `authenticity_token` from
`GET /session/new` and its cookie. Cookie values are shown as `…`.

```
$ curl -i -X POST http://127.0.0.1:3917/session  (session[email]=nobody@example.com, an unknown password, the form's token)
HTTP/1.1 303 See Other
Location: /session/new
Set-Cookie: _session=…; Path=/; Max-Age=1209600; SameSite=Lax; HttpOnly
  flash on the next GET /session/new: Try another email address or password.
  then GET /posts/new with that cookie -> 303 http://127.0.0.1:3917/session/new
$ curl -i -X POST http://127.0.0.1:3917/session  (session[email]=ada@example.com, a wrong password, the form's token)
HTTP/1.1 303 See Other
Location: /session/new
Set-Cookie: _session=…; Path=/; Max-Age=1209600; SameSite=Lax; HttpOnly
  flash on the next GET /session/new: Try another email address or password.
  then GET /posts/new with that cookie -> 303 http://127.0.0.1:3917/session/new
$ curl -i -X POST http://127.0.0.1:3917/session  (session[email]=ada@example.com, a right password, the form's token)
HTTP/1.1 303 See Other
Location: /
Set-Cookie: _session=…; Path=/; Max-Age=1209600; SameSite=Lax; HttpOnly
  then GET /posts/new with that cookie -> 200
$ curl -i http://127.0.0.1:3917/posts/new  (no cookie)
HTTP/1.1 303 See Other
Location: /session/new
session cookie before sign-in (sha1 prefix) 7e7a9044, after 3598efa3
try 1: HTTP/1.1 303 See Other
… tries 2 to 6 the same
try 7: HTTP/1.1 429 Too Many Requests Retry-After: 180
… tries 8 to 11 the same
```

Four POSTs to `/session` came before try 1: the three above and the cookie check. So try 7 was
the eleventh in the window. Everything the demo shows matches this run, and nothing in the demo
changed:

- an unknown address and a wrong password both get `303 See Other`, `Location: /session/new`
  and the flash "Try another email address or password.";
- the right password gets `303`, `Location: /`, and a new session cookie (its value changed);
- the eleventh try is turned away with 429 and `Retry-After: 180`;
- an anonymous visitor to a guarded page is redirected to `/session/new`.

**Demo 8 and First Pulse's stream.** Run with curl while a post was created as Ada:

```
$ curl -N http://127.0.0.1:3917/vein/cable/stream?s=…   (the index page's signed stream; listening while a post is created)
POST /posts as ada@example.com (post[title]=Hello, post[body]=<p>The <strong>first</strong> post.</p>): 303 http://127.0.0.1:3917/posts/1
id: 1
data: <turbo-stream action="prepend" target="posts"><template><li id="post_1"><a href="/posts/1">Hello</a></li>
data: </template></turbo-stream>

$ curl -N -H 'Last-Event-ID: 0' http://127.0.0.1:3917/vein/cable/stream?s=…   (a reconnect that saw nothing)
id: 1
data: <turbo-stream action="prepend" target="posts"><template><li id="post_1"><a href="/posts/1">Hello</a></li>
data: </template></turbo-stream>

$ curl -N -H 'Last-Event-ID: 1' (a reconnect that saw id 1): 0 data lines
GET /posts/1 body: <p>The <strong>first</strong> post.</p>
```

It matches First Pulse's quoted event. **The second window:** Chromium (Playwright) had
`/posts` open, showing `["Hello"]`, while a second post was made with curl (`303 …/posts/2`).
The list became `["Second", "Hello"]` with no reload and no console error.

**"One binary" panels.**
- `serve`, `jobs work` and `jobs schedule`: the lines shown are those of the first session's
  run, in its scratch logs (`serve.log`, `work.log`, `sched.log`): the same text, with
  timestamps, durations and request ids left out.
- `db migrate`: from step 1 above.
- `db check`, `jobs relay` and `routes` were run again on this app's binary:
  - `db check` printed `the schema is up to date`;
  - `jobs relay` printed `blog: jobs relay has nowhere to move jobs: queue.database is not set, so the queue is in the app's database: enqueue with enqueue_in, inside the transaction`;
  - `routes` printed 23 lines. The seven shown are among them, and "… 16 more routes" is
    correct (7 + 16 = 23).
- The panels say `hello`, the app's name in the first session's run.

## The version grep (item 6)

`grep -rn "v0.5.0\|wave 4\|Planned (wave 4)" README.md site/` after this part: no `Planned (wave 4)`
is left. Every hit kept says when something arrived or names the old version on purpose:

- `README.md:83` ("v0.6.0 (wave 4) adds …") and `:90` (v0.5.0 (wave 3b) moved …): the history.
- `site/index.html:234` ("Built · wave 4", First Pulse's rich-text field): when it arrived.
- `site/index.html:424, 1061, 1307, 1431`: HTML comments recording what was checked on which
  version, and the source of the `coming` section.
- `site/index.html:1417`, `site/docs/status/index.html:131`, `site/assets/data/progress.js:32`:
  wave 3b's summary "(v0.5.0)".
- `site/changelog/index.html:88-89` and `site/docs/status/index.html:108`: the list of versions.
- `site/changelog/index.html:105-106`, `site/docs/status/index.html:239`,
  `site/docs/upgrading/index.html:102-127, 244`: "an app made by v0.5.0" and the step changing
  `tag: "v0.5.0"`: the upgrade from that version.
- `site/changelog/index.html:150-181`, `site/docs/status/index.html:216-224`,
  `site/docs/upgrading/index.html:248-305`, `site/docs/the-app/index.html:307`: wave 3b's entry,
  list and upgrade section.
- `site/changelog/index.html:402`, `site/docs/status/index.html:255` ("What comes after wave 4",
  "Next: after wave 4"), `site/index.html:1431`: after the last wave.
- `site/docs/status/index.html:264`: the moves so far (v0.5.0 for 0.0.25).
- `site/docs/upgrading/index.html:462, 481`: limits of v0.5.0 kept, and what v0.5.0 answered.
- `site/docs/first-pulse/index.html:137, 457, 483`: when the field arrived; "v0.5.0 showed an
  error and a 404 here".
- Every `Built (wave 4, v0.6.0)` item on the feature pages, and `progress.js:98, 118` (`3 · 4`,
  "in wave 4"): when it arrived.

Moved by this part: the rails-to-vein PostgreSQL line ("that work is planned for wave 4" → run on
19 and 15 for v0.6.0).

## The hand-offs from 13b

- `site/index.html` old 346 (`serve --prepare` creates the database): now "A SQLite file is
  created if it is missing; a PostgreSQL database must exist already, and the app says so in words
  when it does not" (0d5ca27); no other page says `serve --prepare` creates a PostgreSQL database.
- Old 427 ("There is no rich-text field yet"): gone; the card says what the field does (0d5ca27).
- Old links 1387 and 1394: `docs/rich-text/#what-is-coming` and `docs/inbound-mail/#what-is-coming`
  (eb1bcf2).
- "Moving an app to v0.5.0" in `docs-nav.js` and the docs index: "Moving an app to v0.6.0, step by
  step, and the known limits of that version.", the two word for word alike (af96ed1).
- `terminal.js:7` and `circulation-model.js:58`: v0.6.0 (0d5ca27).

## `docs/website.md` corrections (item 7)

Step 1: the date when the site is written before the merge. Step 3: "Next: after wave 4" after the
last wave; "Not yet exercised" from the runs. Step 4: the changelog's `report__ref` before the merge
(the release alone). Step 5 `vital-signs`: the benchmarks' rule (PROVISIONAL means no number).
Step 9: the grep also finds the wave that landed and its planned items. Step 10: the upgrade file,
the known limits section and the Upgrading entry's summary. "Adding a demo": which demos are still
the design's in v0.6.0, and the ceiling. Status words: Built names `v0.6.0`. Copy rules: what is
built but not proven in v0.6.0. Code samples: the `scaffold` and `pulse` scripts.
