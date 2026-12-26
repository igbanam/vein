# WP-HTML-s4: wave 2d Task 2, step 4 (`vein.gen`, `apps/vein`, `examples/blog`)

Branch `w2d/html-s4`, cut from `w2d/html-port` (1198bca; steps 1–3 merged). Brief
`plans/wp/briefs/HTML-port.md`, step 4 and the minting table; rulings H12, H13, H13a, H19, H20 and
W2D-1..4; the hand-offs in `WP-HTML-gate.md`, `-g1`, `-g2` and `-s3`.

## Scope

`pkg/vein/gen/**`, `apps/vein/**`, `tools/vein-check/**`, `examples/blog/**`, the parked G1 doc
minor (`pkg/vein/dom/sanitize.blood`, two dom test comments), H20 in the ledger, and this note.
The root `package.lock` did not change (`html` is already locked).

## What this step did

- `vein.gen` (H12): full apps' `package.blood` gains `Dep { name: "html", source: .Blood }`, after
  `log`, with no grant (`html` has no capabilities). `--api` apps get no `html`, because no API
  file names an `html` symbol (a test pins that). The API variant keeps its `vein.html` dependency,
  as before. The generated layout's `content` parameter is `html.Html`. `VEIN_VERSION = "0.3.0"`.
  `package_graph()` adds `html` to `vein.dom`, `vein.mail`, `vein.web`, `vein.web.record`,
  `vein.view`, `vein.turbo` and `vein.richtext`, at the end of each row, so the breadth-first grant
  order does not move.
- `tools/vein-check`: `table.blood` adds the same seven rows (contracts 1). A test pins exactly
  which rows may depend on `html`. `graph_tests` holds the table equal to `package_graph()`.
- `apps/vein` (H13, H13a, H19, H20): `markup_scan` replaces the P61 text search.
  - It reads every `.blood` file outside `gen/` except the app's manifest, and every line of code
    inside the `<%= %>` and `<% %>` tags of every template under `app/views`. `template_chunks`
    now also returns each tag's code and its line.
  - Flagged texts: the P61 list, then `html.begin`, `html.Interpolator`, `html.build`,
    `html.Buffer`, `html.Tag`, `impl html.Render`, `Render for`, `render_into` and `with_buffer`.
    Then bare `html"` and `html.strict`, which count only when the byte before them is not `.`,
    `"` or an identifier byte. Then a line starting `namespace html` followed by its end, a space,
    a tab or `.`.
  - The opt-out: `trusted_marker_at` is a byte-for-byte mirror of `vein.template`'s.
    - A counted marker with a reason lets the line through and is listed as `path:line: reason`.
    - A counted marker without one is a finding.
    - Text after the marker is not scanned.
  - `vein check` prints `literal markup: trusted at <path>:<line>: <reason>` for each accepted
    marker, then the count, on standard output.
- `examples/blog`: regenerated with the tool built from this branch:
  - `vein new blog --vein-path <worktree>`, run in a clean `examples/blog` (the old tree moved
    aside);
  - `vein generate scaffold Post title:str body:str`;
  - `vein views build`.

  The new migration was replaced by the kept `20261225161522`; the two files differ only in the
  timestamp. `blog_extra_tests.blood` was restored. Against HEAD, the diff is:
  - `package.blood` gains `html`;
  - the layout's `content: html.Html`;
  - `gen/views/*` return `html.Html`;
  - the layout's digest (in `digests.blood` and `layouts.blood`).

  `gen/` carries its markers, and `vein check` in the blog passes.
- `pkg/vein/dom/sanitize.blood`: the `strip_tags` doc now says `vein.html"${…}"` /
  `html.escape_text`, never `html.Html.raw_trusted`. The two dom test comments say "HTML text",
  not "Markup".

## Tests

- `pkg/vein/gen` 434 → 441 `test` blocks (+5 in `app_tests`: html dependency for Git and
  Workspace sources, no `html` grant, layout `content: html.Html`, no file names
  `vein.html.Markup`; +2 in `api_tests`: no `html` dependency, no `html` symbol). The conformance
  table gains 2 rows (layout header, `html` dependency). The version test went from 0.2.0 to
  0.3.0, and the default-source pin from `v0.2.0` to `v0.3.0`. Package run: 420/420.
- `tools/vein-check` 96 → 97 ("exactly the rows that name an html symbol may depend on the
  first-party html package").
- `apps/vein` 418 → 453: new `audit_tests.blood` (35 tests).
  - Tables of 30 minting lines and 19 harmless lines.
  - Every minting text found in a `.blood` file and in a template code tag.
  - Not flagged: the gate, literal template text, comments and directives, `gen/`, and the
    generated full app (Workspace and Local sources).
  - The manifest is left out, but a nested `package.blood` is scanned.
  - The opt-out: reason, no reason, only white space, inside a string, not the last `//`, a
    minting text in the reason, in a template. `vein check` prints file:line and reason, prints
    the count, and passes.
  - H20 agreement: 12 marker rows compiled by `vein.template.compile`, plus a `fuzz:` test with
    random bodies.
  - Changed: three version strings (`vein 0.3.0`, the `v0.3.0` default pin); the old P61 test's
    input text `vein.html.Markup` became `html.Html` (type rename only).
- Workspace: `blood check` ok; `blood lint pkg apps tools examples` 0; `blood test` 2867/2867;
  `vein_check.main` exit 0, pending 35; `vein_upstream.main -- probes` "every probe matches its
  fact"; blog 20/20.
- Fuzz 60 s: `apps/vein` 6 tests (114,640 / 127,220 / 81,824 / 23,558 / 37,931 / 100,883 cases;
  the last is the scan–compiler agreement); `pkg/vein/gen` 1 test (116,568 cases). No failures.
- Gate 8 `vein_accept.main`: 17/17, exit 0. `ls ~/.cache/blood/v1/ws | wc -l` was 35 before and
  after. The first run failed at step 7 (see the rulings) and the fix is 2ce9674.

## Mutations (each restored)

- `html"` removed from the bare list: 6 tests fail (both bare tests, the table, the file and
  template "every minting text" tests, and the template hole test).
- `.vein` templates skipped: 5 tests fail (every template finding and listing test).
- A marker accepted without a reason: 3 tests fail (no reason, only white space, no reason in a
  template).
- The quote-parity check dropped in `trusted_marker_at`: 3 tests fail (inside a string, not
  counted, and the compiler-agreement table).

## Rulings

Ruling: `html.begin`, `html.build` and `with_buffer` are matched without the brief's trailing `(`.
Why: Blood's trailing-closure call `html.build { b => … }` and `i.with_buffer { b => … }` has no
paren, and `html.build` and `with_buffer` take a closure (`blood map 'html.*' --sig`). Cost if
wrong: a false positive on a name that starts with one of those texts (none upstream).

Ruling: a bare `html"` or `html.strict` does not count after `"`, as well as after `.` or an
identifier byte. Why: `Dep { name: "html" }` and any string `"html"` would otherwise be findings,
and a real interpolator cannot follow a closing quote directly. Cost if wrong: `"…"html"…"` is not
valid Blood, so none.

Ruling: the app's root `package.blood` is not scanned.
- Why: gate 8's first run failed step 7 on a Local-source app. Its Vein dependency path
  `path: "pkg/vein/html" }` reads as a bare `html"`. The manifest is data that the toolchain reads,
  not code that can mint markup.
- A `package.blood` below the root is still scanned (test).
- Cost if wrong: none for markup. A string elsewhere that ends in `html"` (say `"a/html"`) is
  still a false positive, the cost H13 names; `// vein:trusted <reason>` silences it.

Ruling: `trusted_marker_at` is mirrored into `apps/vein`, not shared from `vein.template`.
- Why: making the compiler's function public would change contracts 27 in a package outside this
  step's scope.
- Instead, the scan's tests compile each row (and random `fuzz:` bodies) with
  `vein.template.compile` and require the compiled hole to be exactly what the scan predicts. The
  two rules cannot drift without a test failing.
- Cost if wrong: two copies to read. The agreement tests catch a change to either.

Ruling: the template tag reader stays `template_chunks`' (`"` strings with `\` escapes). The
compiler's lexer also knows char literals, raw strings, block strings and `${}` holes.
- The two readers find the same tag ends for real templates. A template built to make them
  disagree (for example `'"'` in a code tag) can end a tag early for the scan, which then misses
  code.
- That is an app author evading their own check, which P61's text search (aliases, strings) never
  claimed to stop.
- Cost if wrong: such a template passes `vein check`. Reusing the compiler's tokens would close it;
  that needs a public `vein.template` API (owner of contracts 27).

Ruling: the count line is printed only when at least one marker was accepted, after one line per
marker (`literal markup: trusted at <path>:<line>: <reason>`). Why: a "0 accepted" line on every
clean check is noise; the per-marker lines are what H20 asks for. Cost if wrong: one more line.

Ruling: a marker counts as accepted (and is listed) only when it silences a flagged text. Why: a
marker on a harmless line lets nothing through. Cost if wrong: unused markers are not reported.
A reasonless marker is a finding on any non-comment line.

Ruling: the regenerated blog's migration is the kept `20261225161522` (the brief), and
`db/migrations.blood` names it. Why: the generator's output differs only in the timestamp
(diffed). Cost if wrong: none.

## Not done here (other owners)

- Contracts 27 does not yet describe the H20 strip (G2's note); design 10.1 and contracts 5 could
  name the manifest exception and the `"` boundary.
- The public site still documents v0.2.0 (left for Task 3).
- Upstream symbols this step names: none new. `apps/vein` and `vein.gen` name only `html.Html` (in
  generated text) and no `html.*` call.
