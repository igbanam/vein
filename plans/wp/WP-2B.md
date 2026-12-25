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
