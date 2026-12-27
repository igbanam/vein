# Maintaining the website

Vein's website is a static site: plain HTML, CSS and ES modules, with no build step and no
packages. This guide covers the jobs that come up after it ships: recording progress when a wave
lands, adding a page and checking the site before you push. This file is not published.

## Where it lives

- Everything published is in `site/`. Every link inside it is relative, and it makes no request
  to another origin (no fonts, CDNs or analytics).
- `.github/workflows/pages.yml` publishes `site/` to GitHub Pages when `site/` or the workflow
  changes on `release`, or when you run it by hand. It uploads `site/` only.
- One-time settings on GitHub: Settings → Pages → Source is "GitHub Actions", and Settings →
  Environments → `github-pages` → deployment branches must allow `release`. Without the second,
  the first deploy is rejected.
- The site is served at `https://igbanam.github.io/vein/`. Canonical URLs and `og:url` use that
  address.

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
     (`'YYYY-MM-DD'`) and, in its summary, the version tagged on it (`(v0.4.0)`); then set the
     next wave's `status` to `'building'` if work on it has started (leave it `'planned'` when
     no wave is in flight, and say what comes next in the status page's prose);
   - in `PARITY`, change the `status` of each row that landed (for example `'building'` →
     `'built'`), and its `wave` where it names the wave that delivered it.
2. The static wave lists shown without JavaScript, which must match `WAVES`:
   - `site/index.html`, in the `roadmap` section (`<ol class="waves">`);
   - `site/docs/status/index.html`, under "Waves".

   A built wave's meta is `<span>Done </span><time datetime="…">…</time>`; the building wave's is
   "Building now"; a planned wave's is "Planned". Change `data-status` on the `<li>` too.
3. The prose of `site/docs/status/index.html`: the "Building now: wave …" heading and paragraph,
   "What works today" (add a list for the wave that landed) and "Not yet exercised".
4. `site/changelog/index.html`: add an entry for the new wave at the top (newest first). A wave
   being built has the chip `<span class="chip chip--live">Building</span>`; when it lands, its
   chip becomes `<span class="chip">Built</span>`, it drops the `report--live` class, and the text
   says the day it merged into `release`. Update "What comes after wave …" at the end of the list.
5. The landing page, `site/index.html`:
   - `first-pulse`: the status words beside the `vein` command and `vein dev`
     ("Building · wave 2b", "Planned · wave 3");
   - `network`: each tab's `data-status` and hidden "(Built)" or "(Building)" text, and each
     panel's `data-status` and status badge with its line beside it.
6. Inline mentions across the docs pages. Search for the wave that landed and the one that starts:

   ```sh
   grep -rn "wave 2b" site/
   grep -rn "wave 3" site/
   ```

   Look at each hit: future tense ("will", "arrives"), "Building (wave …)" lists at the end of
   pages, and status badges in tables (`site/docs/cli/index.html`, `site/docs/first-pulse/index.html`)
   all need moving on.
7. The version. A wave that lands is tagged, and the tag moves in four places that must agree:
   the install recipe in `README.md`, the same recipe in `site/docs/installation/index.html`
   (`tag: "vX.Y.Z"`, and what `vein about` prints), the list of versions at the top of
   `site/docs/status/index.html` and of `site/changelog/index.html`, and the newest version
   named on the landing page (`site/index.html`, the `strip` line and the `experimental`
   section). Search for the old tag:

   ```sh
   grep -rn "v0.4.0" README.md site/
   ```

   The new pages for a wave (a feature page, the steps in `site/docs/upgrading/index.html`) are
   part of the same change: the site is Vein's documentation, so a wave is not recorded until
   the site says what is in it.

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
     installation page names, except a part marked Planned in the page's own way (a
     `Planned (wave …)` item in its "Built and planned" list, a `Planned` status badge, or the
     word beside the thing itself). So a page may not describe a design that has not shipped
     without marking it, and what is built but not yet run for real (PostgreSQL, a real
     `kamal setup`) is said in plain words where a reader would rely on it. Give every `h2` and
     `h3` an `id`.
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

## Status words and copy rules

The site uses five status words, the same as the parity map in design section 12:

| Word | Means |
|---|---|
| Built | Merged into `release` and in the version named on the installation page (`v0.4.0` now). |
| Building | Work in progress now. |
| Planned | Scheduled for a later wave. |
| Later | An extension point, left for a future decision. |
| Not planned | Left out on purpose, with an alternative. |

When you write for the site:

- quote no performance numbers or speed claims;
- never show something planned as available: describe it in the future tense and mark it
  Building or Planned;
- use the anatomy words (circulation, pulse, vital signs and the like) only as eyebrow labels, not
  in place of plain names;
- demo panels say "Illustrates the design; names may change."

## The hero

The circulation drawing in the `hero` section of `site/index.html` is an inline SVG, and that SVG
is the source of truth: edit it there. It was generated once by a script kept outside the
repository (a copy is at `docs/superpowers/specs/2026-12-25-vein-site-hero-gen.mjs` in the
owner's main checkout, git-ignored). The stage names and the requests shown in the hero live in
`site/assets/js/circulation-model.js`; keep them in step with the SVG's labels.

## Checks before you push

Nothing in the repository checks the site, so check by hand with the local preview:

- Click through every page from the header, the docs sidebar and the pager. Every link opens a
  page and the browser console shows no errors.
- Look at each page you changed in the light and the dark theme (the toggle in the header).
- Look at it at a phone width (about 360 pixels): no sideways scrolling, and the menu opens.
- Turn JavaScript off and reload the landing page and the status page (`/docs/status/`): the
  static wave lists match the map you saw with JavaScript on, and the docs pages still read.
