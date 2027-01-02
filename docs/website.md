# Maintaining the website

Vein's website is a static site: plain HTML, CSS and ES modules, with no build step and no
packages. This guide covers the jobs that come up after it ships: recording progress when a wave
lands, adding a page and checking the site before you push. This file is not published.

## What the site is for

The site is Vein's marketing site and its documentation at once. The owner, on 2026-12-27: "this
is a marketing site as well. inasmuch as we want to share what's currently obtainable in vein, we
also want to let people know what's possible, and how they could use vein", and "ensure that the
market site sells the promise of what Vein would be built to be". So it does two jobs, and
neither crowds out the other:

1. **Say what is obtainable today**, truthfully: what the version on the installation page gives
   a new app, how to use it, and what to know before relying on it.
2. **Sell the promise**: what Vein is being built to be, what will be possible, and how a person
   could use it. A Blood developer who lands on the site should want to try Vein today and want
   to come back; a Rails developer should see their habits answered.

The line between the two is the status words below. What is built is shown as built. What is
planned is written in the future tense and marked Planned or Later. Nothing planned is shown as
available, and nothing is cut merely because it is not built yet.

Where the ideas come from:

- The owner's brand brief, the original idea (identity, vocabulary, taglines, the site map, the
  "First Pulse" demonstration): `../vein-marketing/brief.md` beside the repository, with its two
  images. It is not in the repository; read it there and never copy its files in.
- The site's approved design (intent, goals, anti-goals, the landing page top to bottom, the
  builder's calls S1 to S7): `docs/superpowers/specs/2026-12-25-vein-site-design.md` in the
  owner's main checkout (git-ignored).
- What Vein does today: the code, a freshly generated app and the `vein` command's own output,
  `examples/blog`, and the release notes under `plans/wp/`.
- What is coming: design section 12 (the parity map), the work packages
  (`docs/design/2026-12-24-vein-work-packages.md`) and `plans/STATUS.md`. A promise that none of
  them holds is not a plan: either leave it out, or say in so many words that it is an intention,
  not a plan (the landing page does this for the brief's CLI greeting, its API reference and its
  showcase).

Builder's call S1 of the site design changed on 2026-12-27. It made "Watch on GitHub" the primary
call to action, because nothing was installable then. Since v0.4.0 installs from a tag, the
primary call is the brief's "Get started", which opens `site/docs/installation/` (a reader can do
nothing else before building `vein`, and that page's next page is First Pulse), with "View on
GitHub" beside it.

## Where it lives

- Everything published is in `site/`. Every link inside it is relative, and it makes no request
  to another origin (no fonts, CDNs or analytics).
- `.github/workflows/pages.yml` publishes `site/` to GitHub Pages when `site/` or the workflow
  changes on `release`, or when you run it by hand. It uploads `site/` only.
- One-time settings on GitHub: Settings → Pages → Source is "GitHub Actions", and Settings →
  Environments → `github-pages` → deployment branches must allow `release`. Without the second,
  the first deploy is rejected.
- The site is served at `https://igbanam.github.io/vein/`, which redirects to
  `https://igbanam.com/vein/` (the account's custom domain, behind a cache). Canonical URLs and
  `og:url` use the first address; the owner decided to leave the redirect as it is (2026-12-27).
- Stylesheets and scripts are cached: the cache in front of the site keeps an asset for about ten
  minutes, and a visitor's browser keeps it for four hours (`cache-control: max-age=14400`,
  measured 2026-12-27). Pages are not cached. So for four hours after a deploy a returning
  visitor can get a new page with an old stylesheet: a page change that only looks right with a
  stylesheet change in the same deploy needs to hold up under the old stylesheet too (an inline
  `style` on the new element is enough), and a script change must work with the old page. Do not
  fetch an asset's plain URL while a deploy is running: the answer is cached. Check a deploy with
  a query string (`components.css?t=<now>`).

## Previewing locally

From the repository root:

```sh
cd site && python3 -m http.server 8000
```

Then open http://localhost:8000/. Links are relative, so the site works from the server's root.
One difference: Python's server does not answer a missing path with the 404 page
(`site/404.html`); GitHub Pages does, under `/vein/`. The 404 page works out its asset paths from
that prefix, so check how it looks at a missing path (for example `/vein/nope` and
`/vein/docs/nope/`) on Pages.

## Recording progress when a wave lands

With JavaScript on, the landing roadmap and the status page render the waves and the Rails parity
map from `site/assets/data/progress.js`. Several other places carry the same facts by hand. Update
all of them in one commit:

1. `site/assets/data/progress.js`:
   - in `WAVES`, set the finished wave's `status` to `'built'` and give it a `date`
     (`'YYYY-MM-DD'`) and, in its summary, the version tagged on it (`(v0.5.0)`); then set the
     next wave's `status` to `'building'` if work on it has started (leave it `'planned'` when
     no wave is in flight, and say what comes next in the status page's prose). When the site
     is written before the wave merges (the landing steps run on the wave's trunk, before its
     checkpoint), the date is the day the merge is expected, and the lead corrects it at the
     checkpoint if the merge is later;
   - in `PARITY`, change the `status` of each row that landed (for example `'building'` →
     `'built'`), and its `wave` where it names the wave that delivered it.
2. The static wave lists shown without JavaScript, which must match `WAVES`:
   - `site/index.html`, in the `roadmap` section (`<ol class="waves">`);
   - `site/docs/status/index.html`, under "Waves".

   A built wave's meta is `<span>Done </span><time datetime="…">…</time>`; the building wave's is
   "Building now"; a planned wave's is "Planned". Change `data-status` on the `<li>` too.
3. The prose of `site/docs/status/index.html`: the heading and paragraph under
   `id="building-now"`, "What works today" (add a list for the wave that landed) and "Not yet
   exercised". The heading reads "Building now: wave …" while a wave is in flight. When none is,
   it reads "Next: …" and says what is planned next and on whose word (after wave 3 it first read "Next:
   Blood 0.0.24, then wave 4", from `plans/wp/STATE.md`; the owner then chose 0.0.25, and after
   wave 3b it reads "Next: wave 4"; after wave 4, the last wave of the plan, it reads "Next:
   after wave 4" and lists what is left, each item Later, from `plans/STATUS.md`; after wave 5,
   which the owner added for the editor, "Next: after wave 5"). Keep the id.
   "Not yet exercised" lists only what the wave's real runs did not reach: take it from the
   runs' reports and the release notes, and drop what a run has now exercised.
4. `site/changelog/index.html`: add an entry for the new wave at the top (newest first). A wave
   being built has the chip `<span class="chip chip--live">Building</span>`; when it lands, its
   chip becomes `<span class="chip">Built</span>`, it drops the `report--live` class, and the text
   says the day it merged into `release`. Its `report__ref` names the release and the merge
   (`v0.5.0, merge 7dfeb7b`); written before the merge exists, it names the release alone
   (`v0.6.0`) and the lead adds the merge id at the checkpoint. Update "What comes after wave …"
   at the end of the list.
5. The landing page, `site/index.html`. It is the pitch, so a wave that lands must show there,
   not only in the roadmap. Wave 3 shipped without any of this, and the page went on selling the
   Vein of the wave before. Its sections, in order: `hero`, `strip`, `first-pulse`, `network`,
   `build`, `features`, `roadmap`, `coming`, `vital-signs`, `blood`, `philosophy`,
   `experimental`. "What you can build" comes before the demos on purpose: a visitor learns what
   they can build before touring the mechanisms. Go through it top to bottom:
   - `hero`: the chip (`Experimental · vX.Y.Z`), the sentence under the descriptor that says
     what a new app has, the line under the buttons (the Blood version), and the stage lines in
     `site/assets/js/circulation-model.js`, checked against `Site.Web.handle` in a freshly
     generated app's `app/site.blood`;
   - `strip`: the version;
   - `first-pulse`: the status words, and the terminal. The terminal shows real output: generate
     a scratch app with the new version, run the commands in order, and copy what they print
     into both the static transcript in `site/index.html` and `FIRST_PULSE` in
     `site/assets/js/terminal.js` (the two must match). A line that starts with `…` stands for
     lines left out; keep its counts true. If the new wave adds a step worth showing, add it;
   - `network`: each tab's `data-status` and hidden "(Built)" text, each panel's badge, and each
     panel's output, run again on the generated app's binary. Add a tab when the binary gains a
     command a visitor should know about;
   - `build` ("What you can build"): for each kind of app, move what landed from "Coming" to
     "Today", rewrite "Know first" from the new release notes' known limits, and add a kind of
     app when the wave makes one possible. Its intro and the `experimental` section each carry
     one link to the full list, `docs/upgrading/#known-limits`: keep its text on the version;
   - `features` (the demos): a wave that makes something new possible gets a demo, to the
     standard of the others (see "Adding a demo" below). Update the count in the section's
     heading and in `site/assets/css/demos.css` (`" / 11"` in `.demo__rail .eyebrow::after`),
     re-check the code beside every existing demo against the example app, and give each demo
     the caption that is true of its code (step 5 of "Adding a demo");
   - `coming` ("What is coming"): remove what shipped, and write what is next from
     `plans/STATUS.md` and the work packages, each with why it matters to someone building an
     app. Check it against the "What is coming" sections of the docs pages: same items, same
     status words;
   - `vital-signs`: it says there are no numbers until they are measured. When measurements
     exist, they go there with how they were taken; until then, quote none anywhere. The
     example app's benchmarks (`examples/blog/bench.blood`, since v0.6.0) are regression checks
     against a saved baseline, not figures for an app: quote one only when
     `plans/bench/README.md` says its baseline was measured on an idle machine, and say how;
     while that file says PROVISIONAL, name the benchmarks and quote no number;
   - `experimental` and the footer: the version, and "Built is not the same as proven".
6. The docs pages. Every feature page has the same three fixed parts (see "Adding a docs page"):
   the opening "What you can build with it" paragraph, the "What is built" list (`id="status"`)
   and the closing "What is coming" section (`id="what-is-coming"`). When something planned
   lands, it moves from "What is coming" to "What is built" on its page, in the past or present
   tense, and the body of the page gains the section that teaches it. Then search for inline
   mentions of the wave that landed and the one that starts:

   ```sh
   grep -rn "wave 2b" site/
   grep -rn "wave 3" site/
   ```

   Look at each hit: future tense ("will", "arrives"), `Planned (wave …)` items that are now
   built, and status badges in tables (`site/docs/cli/index.html`,
   `site/docs/first-pulse/index.html`) all need moving on. Three pages carry the pitch and are
   rewritten rather than patched: `site/docs/introduction/` ("What you could build", "What it is
   being built to be"), `site/docs/status/` ("Next: …", with why each planned part matters) and
   the lede of `site/docs/index.html`.
7. First Pulse, `site/docs/first-pulse/index.html`. It is the site's short demonstration of how
   little it takes, and it must work as written. Run it end to end on the new version in a
   scratch app outside the repository, copying each code block from the page, and replace every
   line of output it quotes with what the run printed. If the wave adds something a reader would
   be glad to reach, extend the tutorial to reach it.
8. `README.md`, the repository's front page: "What you get", "A first example" (it follows
   First Pulse), the status paragraph and "What is coming" move with the wave, like the site.
9. The version. A wave that lands is tagged, and the tag moves in four places that must agree:
   the install recipe in `README.md`, the same recipe in `site/docs/installation/index.html`
   (`tag: "vX.Y.Z"`, and what `vein about` prints), the list of versions at the top of
   `site/docs/status/index.html` and of `site/changelog/index.html`, and the newest version
   named on the landing page (`site/index.html`: the hero's chip, the `strip` line and the
   `experimental` section). Search for the old tag:

   ```sh
   grep -rn "v0.5.0\|wave 4\|Planned (wave 4)" README.md site/
   ```

   (the old tag, the wave that landed and its planned items; for v0.6.0 that was this line).

   Not every hit moves. A mention that says when something arrived stays ("Built (wave 3,
   v0.4.0)", "since v0.4.0", a wave's summary); a mention that means "the current version" moves
   ("None of this is in v0.5.0", "what `vein new` of v0.5.0 writes", a demo's caption). A caption
   or a quoted output may move only after the code or the output was compared again.

   Once the GitHub Release has its archives, move the Homebrew formula too: `version`, the URLs
   and the sums of `Formula/vein.rb` in `igbanam/homebrew-servings`, from the release's
   `SHA256SUMS`. Try it on macOS and in a Linux container.

   The new pages for a wave (a feature page, the steps in `site/docs/upgrading/index.html`) are
   part of the same change: the site is Vein's documentation, so a wave is not recorded until
   the site says what is in it.
10. The upgrade steps (`site/docs/upgrading/index.html`, newest version first, and the release
    notes under `plans/wp/`). They are the steps that were run, in order, on an app made by the
    previous released `vein` (built from the recipe at its tag, in a scratch folder outside the
    repository): a step that was not run is not written, and the section ends with what was run
    and what was not. For v0.6.0 the runs' steps were written to
    `plans/wp/upgrade-0.5.0-to-0.6.0.md`, and the section copies that file. The section's
    "Known limits" (`id="known-limits"`, linked from the landing page) follows the new release
    notes as they stand at the release, and the docs pages' "Before you rely on it" lists carry
    the ones their readers would trip on. The older sections stay below, each under its own `h2`
    with its old id. The Upgrading entry's summary in `site/assets/data/docs-nav.js` and its card
    in `site/docs/index.html` name the new version, word for word alike.
    When the toolchain moves, the pages that tell users to set `BLOOD_TOOLCHAIN` for the old
    version (the install page's note, the README) are rewritten to what is true of the new one;
    for v0.5.0 that was "unset it": an upgraded app is refused while the old value is set. For
    v0.8.0 it was "per command, never exported": an app kept on the old toolchain needs the
    variable, but the old toolchain cannot read the new version's manifests, so an exported value
    breaks the install recipe and every upgraded app.

## Adding a docs page

1. Copy `site/docs/installation/index.html` to `site/docs/<slug>/index.html`.
2. In the copy, change:
   - `<body data-docs data-doc="<slug>">`: the slug must match the folder;
   - the `<title>` (`<Title>: Vein docs`), the description, the `og:` and `twitter:` titles and
     descriptions;
   - the canonical link and `og:url`: `https://igbanam.github.io/vein/docs/<slug>/`;
   - the group name in the `.docs-crumbs` line, keeping its "All docs" link;
   - everything inside `<article class="docs-content">`: exactly one `h1`, then the callout
     (`<aside class="note preview" role="note">`; the class name is historical) with exactly
     this paragraph, then the content:

     ```html
     <p><strong>Experimental:</strong> Vein is early. This page describes the current release unless a part is marked Planned; names may change between versions.</p>
     ```

     The callout is a promise about the page: everything on it is in the version the
     installation page names, except a part marked Planned in the page's own way (an item of
     its "What is coming" section, a `Planned` status badge, or the word beside the thing
     itself). So a page may not describe a design that has not shipped without marking it, and
     what is built but not yet run for real (PostgreSQL, a real `kamal setup`) is said in plain
     words where a reader would rely on it. Give every `h2` and `h3` an `id`.

     A feature page (one that teaches a part of Vein) has this shape, in this order:

     1. one paragraph that says what the part is;
     2. a paragraph that starts `<strong>What you can build with it.</strong>`: concrete things
        a person could make with this part today;
     3. the sections that teach it, in the order a reader with an app from `vein new` meets
        them, with real code;
     4. `<h2 id="before-you-rely">Before you rely on it</h2>` where the part has known limits:
        the ones a reader of this page would trip on, from the release notes;
     5. `<h2 id="status">What is built</h2>`: a list of `Built (wave …)` items, with a
        `Not yet exercised` item where one applies;
     6. `<h2 id="what-is-coming">What is coming</h2>`, last: it opens by saying that none of it
        is in the current version, then lists `Planned (wave …)`, `Later` and `Not planned`
        items, each with why it matters to someone building an app. Every item comes from
        `plans/STATUS.md`, the work packages or design sections 9 to 12; an item that waits on
        Blood says so. If the sources are silent for a page, it has no such section (the
        routing page has none). The landing page links to these sections
        (`docs/<slug>/#what-is-coming`), so keep the id.

     When a planned item lands, it moves from "What is coming" to "What is built".
3. Keep the inline view-transition `<style>` exactly as it is in every head, right after the
   viewport meta:

   ```html
   <style>@media (prefers-reduced-motion: no-preference) { @view-transition { navigation: auto; } }</style>
   ```

   Do not move it into a stylesheet: Chrome then throws an error on navigation.
4. Leave the three empty navs (`docs-sidebar`, `docs-toc`, `docs-pager`); `site/assets/js/docs.js`
   fills them.
5. Add the page to `site/assets/data/docs-nav.js`, in its group and in reading order. The sidebar,
   the pager and the search follow that order.
6. Add the matching card to `site/docs/index.html`, in the same place. Its title and summary must
   match the entry in `docs-nav.js` word for word.

## Adding a landing-level page

A page outside `docs/` (like `site/changelog/index.html`) copies the whole `<head>` from
`site/index.html`. The same rules apply: change the title, description, canonical, `og:url` and
the other `og:` and `twitter:` text, keep the view-transition `<style>` where it is, and add
`../` to each relative path for each level of depth. One `h1` per page.

## Adding a demo

The demos in the `features` section of `site/index.html` are how the site shows a behaviour
instead of describing it. Each is an `<article class="demo">` with three parts: a rail (an
eyebrow, an `h3` and one line), a stage you can poke (`<div class="demo__stage" data-demo="…">`)
and the code beside it. To add one:

1. Find the behaviour in the code first, and run it in a scratch app if it can be run. A demo
   simulates in the browser what Vein does; it may not show what Vein does not do. The four
   added for v0.4.0 name their sources in the comment above each `<article>`.
2. Write the simulation as pure functions in `site/assets/js/demos-model.js` (no DOM), with the
   real limits, statuses and messages as constants.
3. Write the markup: a `data-fallback` paragraph that says what the demo shows (it is what a
   visitor without JavaScript reads), then the controls inside `<div data-ui hidden>`. Use the
   existing parts (`.segmented`, `.toggle`, `.check`, `.input`, `.readout`, `.minitable`,
   `.timeline`, `.meter`, `.browser`, `.compile-error`, `.result-ok`) before adding a style.
   Real buttons and inputs only, so the keyboard works without extra code.
4. Wire it in `site/assets/js/demos.js` and add it to `DEMOS`. Build every output with
   `textContent`; never parse what a visitor types as HTML. Announce results through the
   `role="status"` line with `say`, and stay silent until the visitor acts. Use `wait` for
   pauses, so reduced motion lands every change at once.
5. The code beside it is real: copied from `examples/blog`, a generated app or a package,
   trimmed but not altered, with the file named in the `figcaption` and its source in the
   `<pre>`'s `data-sample` (see "Code samples"; a demo that marks its lines by number counts
   the `// ...` lines too). End the column with a
   `<p class="demo__label">` that is true of that code. For code copied from the current
   version: "Code from `examples/blog`, as in vX.Y.Z. The demo simulates it in your browser."
   (name the generator or the package instead where that is the source; demos 08 to 11).
   "Illustrates the design; names may change." is only for a demo whose code is still the
   design's and not what the example app or the generator has (demos 01 to 07 in v0.4.0; demos
   01, 02, 05 and 06 in v0.6.0, after 03, 04 and 07 moved to `examples/blog` code). When such a
   demo's code is replaced by real code, change its caption too, and lower
   `SITE_UNCHECKED_CEILING` (see "Code samples").
6. Update the count in the section's heading and in `demos.css`, then try it in both themes,
   at phone width, with the keyboard, and with reduced motion.

## Status words and copy rules

The site uses five status words. The site's parity map (`PARITY` in
`site/assets/data/progress.js`) takes its rows from the parity map in design section 12, which
marks each row by its delivery wave (1 to 5), X (an extension point) or N (a non-goal); the
site's map adds a status word and a note per row, and may name more waves than the design's
row where later waves added to it (the Tooling row). Built, Later and Not planned are the site's
words for a delivered row, X and N:

| Word | Means |
|---|---|
| Built | Merged into `release` and in the version named on the installation page (`v0.7.0` now). |
| Building | Work in progress now. |
| Planned | Scheduled for a later wave. |
| Later | An extension point, left for a future decision. |
| Not planned | Left out on purpose, with an alternative. |

When you write for the site:

- quote no performance numbers or speed claims;
- never show something planned as available: describe it in the future tense and mark it
  Building or Planned;
- never cut something merely because it is not built yet: say it is coming, where it is planned
  (the wave) and why it matters. On a docs page that is the "What is coming" section; on the
  landing page, the "Coming" line of a "What you can build" card and the `coming` section;
- promise only what design section 12, the work packages or `plans/STATUS.md` hold. Not there:
  no promise. An idea from the brand brief that no work package holds is written as "an
  intention, not a plan", or left out;
- a row of the parity map is Built only if all of what it names is in Vein. Where a design row
  covers more than was tried, split it or say in its note what has never been tried;
- say what is built but not proven where a reader would rely on it (in v0.7.0: S3 against MinIO
  only, no real `kamal setup`, x86-64 Linux under emulation only, SMTP's TLS never run,
  unaudited cryptography, the editor's paste from Word or another site never tried, and its
  released build run in Chromium 159, Firefox 159 and WebKit 27.2 only, by the release's browser
  pass (`plans/wp/browser-checks-0.7.0.md`; Safari proper, mobile browsers and a screen reader
  never); and the limits that were found, such as a
  hung PostgreSQL server stalling every process that queries it);
- make no promise of production readiness. Vein and Blood are experimental and the site says so
  near the top and in full in the `experimental` section;
- use the anatomy words (circulation, pulse, vital signs and the like) only as eyebrow labels, not
  in place of plain names. No horror or medical imagery, no blood drops, no heartbeat monitors;
  crimson is one vivid path through a monochrome system, not the theme;
- a demo's caption says whose code is beside it: "Illustrates the design; names may change."
  where it is the design's, "Code from `examples/blog`, as in vX.Y.Z. …" where it is copied
  from the current version (see "Adding a demo"). Output shown as a command's
  output is what the command printed, shortened at most, and says so.

## Code samples

A test holds every Blood sample to the code (rulings W4-26 and W4-27 in `plans/wp/ledger.md`).
A sample is a `<pre>` whose `<code>` has `data-lang="blood"` or `data-lang="vein-template"` on
the site, or a fenced block opened with three backquotes and `blood` (or `vein-template`) in
`README.md`, in a `README.md` under `pkg/`, `apps/` or `tools/`, and in `skills/vein/`. Every
sample names where it comes from:

- on the site, `data-sample="<kind>:<where>"` on the `<pre>`;
- in Markdown, the comment line `<!-- sample: <kind>:<where> -->` directly above the fence, with
  no line between them.

There are three kinds:

| Kind | Means |
|---|---|
| `repo:<path>` | A file of the repository under `pkg`, `apps`, `examples` or `tools`, by its path from the root: `repo:examples/blog/app/models/post.blood`. |
| `generated:<script>:<path>` | A file a generator writes: `generated:scaffold:app/models/post.blood`. The scripts are fixed runs of the generators, made in memory by the test (`tools/vein-check/docs_tests.blood`); each is listed below. |
| `unchecked:<reason>` | An illustration that no file holds. The reason is required and says why: "illustrates the design, as the demo's caption says", "an upgrade step for an older app". |

The scripts, all for an app named `blog`:

| Script | The commands |
|---|---|
| `new` | `vein new blog` |
| `new_api` | `vein new blog --api` |
| `new_pg` | `vein new blog --database postgresql` |
| `scaffold` | `new`, then `vein generate scaffold Post title:str body:str` (a post whose body is a column of its row, as the concept pages quote it) |
| `pulse` | `new`, then `vein generate scaffold Post title:str body:rich_text`, then `vein generate authentication` (First Pulse's three commands since v0.6.0) |
| `auth` | `new`, then `vein generate authentication` |
| `auth_api` | `new_api`, then `vein generate authentication` |
| `channel` | `new`, then `vein generate channel Comments` |
| `mailer` | `new`, then `vein generate mailer Welcome hello` |
| `job` | `new`, then `vein generate job Cleanup` |

A code block that shows Blood or a template must say so: a block whose `figcaption` names a
file ending `.blood` or `.vein` and whose `<code>` has no `data-lang` fails the test, because
without the attribute it would be no sample and nothing would hold it. Attribute values may be
in double or single quotes.

The slice rule: a sample must be a slice of its source. After the HTML escapes and the indent
all its lines share are removed, the sample's lines must stand in the source as they are, next
to each other and in order. You may leave out lines at the head and the tail, and anywhere you
put a line that holds only `// ...` (in a template, `<%# ... %>`): that line stands for any run
of source lines. Nothing else may differ. Two things about white space:

- one indent holds for the whole sample. You may move the whole sample left (cut it out of a
  nested block and drop the block's indent), but every line keeps its depth against the others,
  across a `// ...` too: a line the source nests eight columns deeper than the sample's first
  line is eight columns deeper in the sample;
- white space at the end of a line never counts, in the sample or in the source. This is meant:
  an editor that trims a line's end must not fail a page.

So:

- copy, do not retype: a renamed variable, a joined line or a rewritten comment fails;
- where you drop lines in the middle, put `// ...` there, and nothing after the dots (a comment
  such as `// ... the rest is omitted` is a line like any other, and fails);
- to show a function's signature without its body, keep the line as the source has it, brace
  included, and put `// ...` and the closing brace under it;
- a sample has one source. Code from two files is two samples.

Mark a sample `unchecked` only when it is an illustration and no file could hold it. The test
prints each unchecked sample with its reason and counts them, and the site's count has a ceiling
in the test (`SITE_UNCHECKED_CEILING`): lower it when a sample gains a source; raising it is a
decision a review sees. When the example app or a generator changes, the test fails naming the
page, the sample's first line and the line that differs: copy the sample again from the code.
The code wins.

Run it from the repository root. A branch that changes only the site or a README must run it
too:

```sh
blood test tools/vein-check
blood test --show-output tools/vein-check/docs_tests.blood
```

The second prints the unchecked samples. The same tests hold the version (ruling W4-28): every
`tag: "v…"` in `README.md`, in `site/docs/installation/index.html` and in design 9.16, and what
the install page and the README say `vein about` prints, must equal `vein.gen.VEIN_VERSION`.
They read the recipe and the quoted output only, not every mention of a version on a page. And
one test holds `examples/blog` to the generator: every file `vein new` writes is the example's
file byte for byte, or is on the list in the test with why it differs.

## The hero

The circulation drawing in the `hero` section of `site/index.html` is an inline SVG, and that SVG
is the source of truth: edit it there. It was generated once by a script kept outside the
repository (a copy is at `docs/superpowers/specs/2026-12-25-vein-site-hero-gen.mjs` in the
owner's main checkout, git-ignored). The stage names and the requests shown in the hero live in
`site/assets/js/circulation-model.js`; keep them in step with the SVG's labels.

## Checks before you push

A test holds the site's code samples and the version in its install recipe to the code: run
`blood test tools/vein-check` (see "Code samples"). Nothing else in the repository checks the
site, so check the rest by hand with the local preview:

- Click through every page from the header, the docs sidebar and the pager. Every link opens a
  page and the browser console shows no errors.
- Look at each page you changed in the light and the dark theme (the toggle in the header).
- Look at it at a phone width (about 360 pixels): no sideways scrolling, and the menu opens.
- Turn JavaScript off and reload the landing page and the status page (`/docs/status/`): the
  static wave lists match the map you saw with JavaScript on, and the docs pages still read.
  On the landing page the terminal shows its whole transcript, every tab panel of "One binary"
  is open, and each demo shows the sentence that says what it does.
- Poke every demo you changed: each control, with the mouse and with the keyboard, and once
  with reduced motion on.
- Read the landing page top to bottom as a visitor would. Could a Blood developer tell, from
  this page alone, what they can build today, how to start, and what is coming?
