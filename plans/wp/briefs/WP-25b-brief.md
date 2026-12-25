# WP-25b brief: Task 10: `vein.view` forms and error messages (WP-25b)

Branch `w2/wp-25b-forms`, worktree `../vein.worktrees/wp-25b-forms`, cut from `wave-2a` (trunk `wave-2a`, prefix `w2`). Merged into `wave-2a` with `--no-ff` by the lead. Starts after Task 9 (WP-25a) has merged into `wave-2a`.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2a conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.9, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 13; section 1 for the dependency graph and test dependencies.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 2a.
5. The hand-offs on your STATUS row in `plans/STATUS.md`:
   - WP-25b: vein.view forms. Depends on WP-25a. Hand-off from WP-12: password fields are never prefilled from `Fields.field_text` (`Form.password_field`, P69). `plans/wp_map.yml` keeps one `WP-25` entry for WP-25a and WP-25b.
6. Your note `plans/wp/WP-25b.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |
| P69 | `vein.view` gains `meta_tag(name: str, content: str) -> Markup`, `l(t: std.time.Timestamp, format: str = "default") -> str needs { vein.zone.Zone, vein.i18n.Catalog, vein.i18n.Locale }` and `Form.password_field(f, field, attrs)`. | Hand-offs W1-11, P52 and the wave 1 review (password inputs are never prefilled). | Three functions. |
| P80 | `vein.web` gains `pub const CSRF_FIELD: str = "authenticity_token"`, `CSRF_HEADER: str = "X-CSRF-Token"` and `METHOD_FIELD: str = "_method"`. | The pipeline, the view helpers and the test browser must agree on three names. | Three constants. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from request data; every parser of untrusted input has limits, a fuzz test and a large-input test; SQL values only as bound parameters; keyed cryptography only through `vein.crypto`; no secrets in errors or logs; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

### Task 10: `vein.view` forms and error messages (WP-25b)

Starts after Task 9 has merged.

**Files:**
- Modify: `pkg/vein/view/form.blood`, `text.blood` (`error_messages`)
- Test: `pkg/vein/view/form_tests.blood`, `errors_tests.blood`, `conformance/form_markup_tests.blood`

**Interfaces:**
- Consumes: `vein.model.Fields`, `Named`, `Errors`, `Kind.key`; `Catalog.lookup`, `Catalog.fallbacks`, `Locale.current`; `vein.inflect.humanize`; Task 9's helpers.
- Produces: `Form` complete with `password_field`; `error_messages`.

**Decisions:**
- A field is named `<param_key>[<field>]` and has the id `<param_key>_<field>`.
- `Form.open(action, method, attrs)` writes `<form action="..." method="post" accept-charset="UTF-8">` (or `method="get"`); for `PUT`, `PATCH` and `DELETE` a hidden `_method`; for every method but `GET` the hidden `authenticity_token` from the page. `enctype="multipart/form-data"` comes from `attrs`; the doc on `file_field` says so.
- **Labels and messages read the catalog without logging a miss:** `Catalog.lookup` over the locale and its fallbacks, then a default. A label is `attributes.<param_key>.<field>`, else `humanize(field)`. A submit label is `helpers.submit`, else `Save <human name>`.
- `text_field`, `text_area`, `hidden_field` and `select` take their value from `Fields.field_text`. `password_field` never writes a value. `check_box` writes a hidden `0` then a checkbox `1`, checked when the text is `true`. `select(choices)` marks the choice whose value equals the field's text.
- A field with an error gets `aria-invalid="true"`.
- `error_messages(errors)` answers one sentence per issue, `<Label> <message>`, in issue order. Messages come from `errors.messages.<name>` (the last segment of `Kind.key`) with these defaults: `blank` "can't be blank"; `too_short` "is too short (minimum is %{count} characters)"; `too_long` "is too long (maximum is %{count} characters)"; `invalid` "is invalid"; `taken` "has already been taken"; `not_in_list` "is not included in the list"; `out_of_range` "is out of range"; `mismatch` "doesn't match". A `Custom` key is looked up as written and falls back to the key.
- `Form.errors()` is empty markup with no issues, else `<div class="errors"><ul><li>...</li></ul></div>` with each sentence escaped.

- [ ] **Step 1: Write the golden table and the failing tests**

```blood
@derive(vein.model.Fields, vein.model.Named)
priv struct Post { pub title: str, pub body: str, pub published: bool, pub password: str }

test "a form opens with its method override and its token" {
    let page = vein.view.Page { csrf_token: "tok" }
    let f = Form.new(page, post, vein.model.Errors.new())
    assert f.open("/posts/1", .Patch).as_str() == "<form action=\"/posts/1\" method=\"post\" accept-charset=\"UTF-8\"><input type=\"hidden\" name=\"_method\" value=\"patch\"><input type=\"hidden\" name=\"authenticity_token\" value=\"tok\">"
}
test "a get form carries no token" { ... }
test "a text field carries the model's value, escaped" { ... title "a\"b" → value="a&quot;b" name="post[title]" id="post_title" ... }
test "a password field is never prefilled" { ... post.password "hunter2" → the output has no "hunter2" and no value attribute ... }
test "a check box sends 0 when it is clear" { ... }
test "a select marks the current choice" { ... }
test "a field with an error says so" { ... errors on title → aria-invalid="true" ... }
test "errors read as sentences in the reader's language" {
    ... Blank on title, TooShort{min:3} on body: defaults give ["Title can't be blank", "Body is too short (minimum is 3 characters)"]; a catalog with errors.messages.blank = "não pode ficar em branco" and attributes.post.title = "Título" under pt gives "Título não pode ficar em branco" ...
}
test "a missing translation logs nothing" { ... a recording std.Log layer has no records ... }
test "the error list escapes its messages" { ... a Custom key "<b>" appears as &lt;b&gt; ... }
```

Run: `blood test pkg/vein/view/`. Expected: FAIL.

- [ ] **Step 2: Implement `form.blood` and `error_messages`; run until every test passes**

- [ ] **Step 3: Gates and commit**

Run gates 1, 2, 3 and 6. Expected: all pass; no `// pending: WP-25` remains.

```sh
git add -- pkg/vein/view/form.blood pkg/vein/view/text.blood pkg/vein/view/form_tests.blood pkg/vein/view/errors_tests.blood pkg/vein/view/conformance/form_markup_tests.blood plans/wp/WP-25b.md
git commit -m "feat(vein.view): forms and error messages (WP-25b)"
```

---
