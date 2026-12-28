# WP-43a: routed fixes (wave 4 Task 7)

Branch `w4/wp-43a`, cut from `wave-4` at 5aea9d5. Brief `plans/wp/briefs/WP-43a-brief.md` (with
both addenda: Step 8 is Task 7b's). Report: `.superpowers/sdd/2026-12-27-vein-wave-4/task-7-report.md`.

## Rulings

### Step 1 (W4-36, the policy header)

- Ruling 43a-nonce-meta: `csrf_meta_tags` writes the `csrf-param`/`csrf-token` pair when the page
  has a token and `<meta name="csp-nonce">` when it has a nonce, independently; a page with neither
  writes nothing — why: the nonce exists in a visit whether or not sessions are on, and Turbo needs
  it either way; `Page.new()` still writes nothing — cost if wrong: an app without sessions that
  calls `csrf_meta_tags` gets one meta line it did not get before.
- Ruling 43a-style-src: the default policy is `default-src 'self'; script-src 'self'
  'nonce-{nonce}'; style-src 'self' 'nonce-{nonce}'`; no `'unsafe-inline'`. An early reply gets
  `style-src 'self'` through the existing `without_nonce` (no new code) — why: W4-36 — cost if
  wrong: an inline `<style>` of the app's own needs `nonce="<%= page.nonce %>"` (it was refused
  before too, by `default-src 'self'`); a `style` attribute stays refused.
- Ruling 43a-example-count: the generated home-page test gains 4 lines (the nonce check), so
  `tools/vein-check`'s listed count for `app/app_tests.blood` moves 10 → 14 with the reason —
  why: `examples/blog/app/app_tests.blood` is the lead's — cost if wrong: none.

### Step 2 (the favicon)

- Ruling 43a-favicon: full apps get `public/favicon.svg`, a 32×32 rounded square in `#e60026`
  with a white "V" branching like a vein, drawn for this task (no script, no link, no `url(`;
  under 1 KiB). API apps get none (they serve no HTML). The layout links it on its own line
  after `<title>`; each error page carries the link inside its one-line `<head>` — why: one
  changed line per error page — cost if wrong: none; an app replaces the file.
- Ruling 43a-example-new-file: `tools/vein-check`'s example test lets a generated file that
  `examples/blog` does not have yet stand when it is listed with every one of its non-blank
  lines missing (`public/favicon.svg`, 1); any other count, or no listing, is still a fault (a
  test holds both) — why: the example is the lead's and a new generated file could otherwise not
  be listed at all — cost if wrong: one branch in the checker; the lead copies the file in
  Task 13 and takes the entry off.
- The layout (1 line) and the four error pages (1 line each) are listed as not yet copied.
