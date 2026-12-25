# WP-2A-scaffold brief: Task 6: the controller, resource and scaffold generators (WP-2A)

Branch `w2b/wp-2a-scaffold`, worktree `../vein.worktrees/wp-2a-scaffold`, cut from `wave-2b` (trunk `wave-2b`, prefix `w2b`). Merged into `wave-2b` with `--no-ff` by the lead. Starts after Task 5 (WP-2A-model) has merged: `resource` and `scaffold` reuse `model`. Slot 1: Task 3 → Task 5 → Task 6.

The task text below is Task 6 of the plan `docs/superpowers/plans/2026-12-25-vein-wave-2b.md` (untracked; this brief carries what you need). Mechanics are in `plans/wp/briefs/COMMON.md` (the wave 2b conventions at the end).

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2b conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: sections 7, 8 (how an app is written), 9.4 (`vein.html`, `vein.view`), 9.8, 9.15, 9.16, 9.18 (the 422 JSON shape).
3. `docs/design/2026-12-24-vein-contracts.md`: sections 12 (`params_at`, `redirect`), `vein.web.record` (the bridge), 13 (`Form`, `link_to`, `button_to`, `dom_id`), 21 (`vein.testing`), 22, 23, 27 (template syntax).
4. The reference controller, views and tests in `examples/blog/` (WP-03b) and `plans/wp/WP-03b.md`.
5. Task 5's `model` and its note `plans/wp/WP-2A-model.md`; Task 3's `site.blood` anchors.
6. Your note `plans/wp/WP-2A-scaffold.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Scope

`pkg/vein/gen/generators/controller.blood`, `resource.blood`, `scaffold.blood`, `templates.blood`, `controller_tests_file.blood`, and the `controller`/`resource`/`scaffold` bodies in `scaffolding.blood` (signatures are fixed: P91 added `api_only`), tests beside them. `examples/zzapp/` only as a scratch compile proof, deleted before committing.

## Hand-offs this task owns (from the WP-2A row of `plans/STATUS.md`)

- W1-21: `resource`/`scaffold` refuse names whose plural equals the singular; `controller` uses the name given.
- WP-1A: a literal disallowed scheme followed by a hole (templates must not write one — the audit test catches it); the `admin/posts` function/namespace clash (a namespaced controller name must not produce a function and a namespace with one name); call `names_of`/`plan_empty`/`plan_merge`.
- WP-03b: no `fresh` ETag on the index (opt-in; never on pages with a flash); HTML pages never 304 through `finish`'s body ETag; no duplicated error-page constants in generated tests (read a marker from `public/404.html`); no collapsed `catch` blocks.
- Wave 2a final review: drafts carry `Named`/`Fields` (Task 5 writes them; the forms rely on them).

## Rulings that touch this task

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P91 | `resource(app, name, fields, version, api_only: bool = false)` and `scaffold(...)` the same; with `api_only` they write JSON actions only (`@derive(std.Json)` bodies, the 422 JSON shape of design 9.18) and no templates. Pass the flag positionally (0.0.22 refuses `api_only: true` at a call; Task 1 note). | Design 9.18. | One parameter on two functions. |
| P90 | WP-2A is cut in nine tasks; this is `scaffold`. | Scope. | None. |

Global Constraints of the wave plan apply (COMMON.md, wave 2b).

## Named risks

1. Review focus 1: names and fields to refuse (`Posts`, reserved words, `id`, unknown kinds, `../x`, empty) — nothing generated.
2. Review focus 3 (pure side): an anchor edit applied twice; the tool reports `Conflict`/`AnchorMissing` (Task 7) but the plan must be deterministic so a second application is detectable.
3. Templates: every value escaped; holes only in text and quoted attribute positions; URLs only through `link_to`/`button_to`; `vein.html.audit` over each template's chunks reports nothing (mutation: a raw hole in `show` makes the audit test fail).
4. CSRF: a POST without the token after a session exists is refused and writes nothing (generated test).
5. A missing record answers the 404 page, not a 500.

---

## The task

### Task 6: The controller, resource and scaffold generators (WP-2A-scaffold)

**Files:** `pkg/vein/gen/generators/controller.blood`, `resource.blood`, `scaffold.blood`, `templates.blood` (the `.html.vein` texts), `controller_tests_file.blood` (the generated test text), tests.

**Decisions:**
- `controller(app, name, actions)`: a controller service `<Plural>` with one operation per action answering a page from `app/views/<plural>/<action>.html.vein`; edits at `// vein:mounts`, `// vein:mount-impls`, `// vein:controllers`, `// vein:site-needs`. The name is used as given (W1-21).
- `resource` = `model` + a JSON-and-HTML-neutral controller with `index show create update destroy` and routes, no views (contracts 22).
- `scaffold` = `model` + controller `index show new create edit update destroy` + templates `index`, `show`, `new`, `edit`, `form` (partial rendered by `new` and `edit`) + a generated test file. Actions follow the WP-03b reference: `create` and `update` read `params_at<Draft>(req, "<singular>")`; an `Invalid` re-renders the form with 422 and the errors; every other record failure goes through `vein.web.record.reply`; success sets a flash and redirects with `vein.web.redirect`; `destroy` redirects to the index. With `api_only: true` (P91) `resource` and `scaffold` write JSON actions only (`@derive(std.Json)` bodies, the 422 JSON shape of design 9.18) and no templates.
- Templates escape every value (holes in text and attribute positions only), use `Form`, `link_to`, `button_to` (DELETE, same-site action) and `dom_id`.
- The generated test file covers: index lists the record; show escapes markup in a title; create through the form redirects and flashes once; a post without the token is refused after a session exists, and nothing is written; an invalid create answers 422 with the error sentence; update and destroy; a missing record answers the 404 page (marker string).
- `resource`/`scaffold` refuse a name whose plural equals its singular (W1-21); generating into an app where the controller file already exists with other contents is `Conflict` (reported by Task 7 when it applies the plan; the pure generator reports nothing it cannot see).

- [ ] **Step 1: Failing tests:** golden texts for `scaffold("blog", "Post", [title:str, body:str], v)`: the file list, each template's text, the controller's action list, each anchor edit; templates contain no hole in an unquoted attribute or a URL attribute other than through `link_to`/`button_to`; `vein.html.audit` over each template's chunks reports no issue.
- [ ] **Step 2: Implement; run until green. Step 3: compile proof: the scratch app plus the scaffold, templates compiled, `blood check/lint/test` all pass (the generated tests included). Step 4: gates; mutation: emit a raw hole in the show template → the audit test fails; commit.**

```sh
git add -- pkg/vein/gen/generators plans/wp/WP-2A-scaffold.md
git commit -m "feat(vein.gen): the controller, resource and scaffold generators (WP-2A)"
```
