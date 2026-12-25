# WP-2B: `vein.testing` (wave 2a, Task 16)

Branch `w2/wp-2b-testing`, cut from `wave-2a` at 46fbfdc.

## Read

- `AGENTS.md`, `plans/wp/briefs/COMMON.md`, `plans/wp/briefs/WP-2B-brief.md` (Task 16 of the
  wave 2a plan), `plans/wp/WP-27.md` (P82, W2-15), `plans/wp/WP-23b.md`, `plans/wp/WP-22.md`.
- Contracts 21, design 9.15.
- Upstream at 0.0.22: `http.call`, `http.Response` (`status`, `content_type`, `headers`, `body`),
  `http.CookieJar` (`new`, `cookie_header`, `store_set_cookie`), `std.enc.push_percent`
  (`PercentSet.Form`), `std.sys.Clock.wall`.
- `vein.dom` (`parse`, `Document.select`, `text`, `attr`; selector subset: type, `*`, `#id`,
  `.class`, `[attr]`, `[attr=value]`, descendant and child combinators; no comma lists or
  pseudo-classes).
- `vein.job.perform_next`, `Queue.MemoryControl.pending`; `vein.mail.Delivery.MemoryControl.sent`.

## Scope

Done: `Browser` (`new`, `get`, `post`, `submit`, `follow`), `Reply` (`header`, `redirect`),
`select` and `Selection` (`count`, `text`, `attr`), `run_jobs`, `sent`. No `// pending: WP-2B`
remains.

## Rulings
- Ruling: `run_jobs` calls `perform_next` inside `provide { Stopwatch.Zero, std.Log.Null }`
  (a private all-zero `std.sys.Clock` layer) — contracts 21 gives `run_jobs` only
  `needs { Queue, Queue.MemoryControl }`, but P82's `perform_next` needs `std.sys.Clock` and
  `std.Log`; a non-entry function may not provide `std.sys.Clock.Live` without holding the
  service (compiler: `cannot provide layer std.sys.Clock.Live in a non-entry function without
  holding its service`). The job closure keeps the caller's services (pinned by "a job reads the
  caller's clock, not the one its run is timed with") — cost if wrong: `vein.job.perform` records
  are dropped and timed at zero inside `run_jobs`; the alternative is adding
  `std.sys.Clock, std.Log` to the seam's `needs` (a lead decision; every test already provides
  both).
- Ruling: `Browser` gains a private field `at` (the last request's path, without its query) — a
  form with no action and a relative link are read against it — cost if wrong: none; private.
- Ruling: `Selection`'s hidden fields are the parsed document and the matched nodes, not texts
  and attribute lists — `vein.dom` cannot list an element's attributes, only read one by name
  (the ledger left these fields to WP-2B) — cost if wrong: a selection keeps its document.
- Ruling: a field given to `submit` replaces the value of every control of its name — a Rails
  check box is a hidden `0` and a box of the same name, and both must carry the given value —
  cost if wrong: a test cannot set one of several same-named controls on its own.
- Ruling: links read as this site: an absolute path, or `http://localhost` followed by nothing
  or a path; `//host`, `/\host` and any link with a scheme are another site; any other link is
  relative to the folder of the last path. `follow` answers the last reply again for another
  site; `submit` answers status 0 with `form action leaves the site` — cost if wrong: a test of
  an off-site action reads status 0, not a request.
- Ruling: `follow` always requests with `GET`, also after a 307 or 308 — the brief says it
  "requests the Location"; Vein's redirects are 302 and 303 — cost if wrong: a 307/308 chain is
  not re-posted.
- Ruling: `follow` with no reply yet answers status 0 and `nothing to follow`; `submit` with no
  reply yet answers `no form matches <css>` — cost if wrong: none.
- Ruling: a `get` form replaces its action's own query with the fields (as browsers do) and adds
  no `?` when there are none; a form with no action goes to the last path without its query —
  cost if wrong: an action-less post loses the page's query.
- Ruling: what a form sends, beyond the brief: disabled controls and unnamed ones are left out;
  `input` types `submit`, `button`, `reset`, `image` and `file` are left out; a checked box
  without a value sends `on`; a `select` sends one value (also with `multiple`), and nothing when
  it has no option; an option without `value` sends its text with white space collapsed; a
  `textarea` drops one leading newline; a disabled `fieldset` is not honoured — cost if wrong: a
  multi-select or fieldset test needs explicit `fields`.
- Ruling: the cap counts jobs run: with 10,000 run and one still pending, `run_jobs` fails
  `Failed { message: "jobs kept enqueuing jobs" }`; exactly 10,000 succeed — cost if wrong: one
  job either way.
- Ruling: `run_jobs` stops when `perform_next` answers `false` even if jobs are pending (cannot
  happen on `Queue.Memory`, which ignores `run_at`; guards a loop on any other queue) — cost if
  wrong: none.
- Ruling: a reply's body is the response's text, bytes read as UTF-8 with U+FFFD for invalid
  sequences; its `Content-Type` is a header like the others — cost if wrong: a binary body reads
  lossy.

## Mutation checks

| Mutation | Tests that failed |
|---|---|
| unchecked check boxes sent | both "submitting a form ..." tests |
| `//host` read as this site | a protocol-relative redirect is another site and is not followed |
| cookies asked for as `https` | none: the jar refuses a `Secure` cookie set over plain http, so it is never stored; the flag is unobservable through this site |
| a later `selected` option overrides an earlier one | none: no test page has two selected options in one `select` |
