# WP-03b brief: Task 17: The example app on the real packages (WP-03b)

Branch `w2/wp-03b-blog`, worktree `../vein.worktrees/wp-03b-blog`, cut from `wave-2a` (trunk `wave-2a`, prefix `w2`). Merged into `wave-2a` with `--no-ff` by the lead. Starts after Tasks 2 to 16 have merged into `wave-2a`.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2a conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 7, 9.15, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 23, 12; section 1 for the dependency graph and test dependencies.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 2a.
5. The hand-offs on your STATUS row in `plans/STATUS.md`:
   - WP-03b: The example app moved onto the real wave 2a packages by hand (P73), as the wave's acceptance; WP-2A regenerates it in wave 2b. Depends on every other wave 2a task.
6. Your note `plans/wp/WP-03b.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |
| P73 | Task 17 moves `examples/blog` onto the real packages by hand, as the wave's acceptance. WP-2A regenerates the app in wave 2b. | Cross-package failures should surface before the generators bake the shapes in. | Some hand-written code is replaced in 2b. |
| P81 | `vein.web.ServeOptions` gains `worker: Option<u64> = .None` and `worker_args: Vec<str> = []`; the kernel's `ServeArgs` gains `worker: Option<u64> = .None` (`--worker N`, left out of the help text). A process with `worker` set binds with `SO_REUSEPORT` and starts nothing. A process with `workers` above 1 and no `worker` starts each child as its own binary with `worker_args` followed by `--worker <n>`. | `serve` needs neither `std.sys.Env` nor its own arguments, and `std.sys.Command.env` replaces the whole environment, so a child could not be told it is a worker and would start workers itself. | Two fields and one hidden option. With `workers` at 1 nothing changes. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from request data; every parser of untrusted input has limits, a fuzz test and a large-input test; SQL values only as bound parameters; keyed cryptography only through `vein.crypto`; no secrets in errors or logs; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

### Task 17: The example app on the real packages (WP-03b)

Starts after Tasks 2 to 16 have merged. `examples/` is the lead's path; this task is dispatched like any other.

**Files:**
- Modify: `examples/blog/package.blood`, `main.blood`, `app/site.blood`, `app/models/post.blood`, `app/controllers/posts.blood`, `app/views/layouts/application.blood`, `app/views/posts/index.blood`, `app/views/posts/show.blood`, `db/migrations.blood`, `blog_tests.blood`
- Create: `examples/blog/app/views/posts/form.blood`, `app/test_layers.blood`, `public/404.html`, `public/422.html`, `public/500.html`
- Delete: `examples/blog/standins.blood`

**Interfaces:**
- Consumes: everything Tasks 2 to 16 produce, and the wave 1 kernel (`vein.Command.parse`).
- Produces: the hand-written reference app WP-2A regenerates in wave 2b, and the wave's acceptance test.

**Decisions:**
- `Post` derives `sql.Table`, `vein.record.Model`, `vein.model.Named` and `vein.model.Fields`, with `created_at` and `updated_at` of type `vein.record.Time`. `PostDraft` derives `vein.record.Draft`, `vein.model.Validate` (title present, at most 120 characters) and `vein.web.Params`.
- `db/migrations.blood` lists one `vein.record.Migration` (`create_table("posts")` with `title`, `body` and `timestamps()`), and carries the `// vein:migrations` anchor.
- `Site.Web` is design 7's layer as written: `before_routing`, `Visit.open`, the refusal check, the five live layers with `Locale.Fixed` and `sql.QueryBudget`, `http.dispatch`, `finish`. `app/site.blood` keeps all four anchors of contracts 23.
- `Posts` answers `index`, `show`, `new`, `create`. `create` reads `params_at<PostDraft>(req, "post")`, creates the post, sets a flash and redirects to it with `vein.web.redirect`; an `Invalid` draft re-renders the form with status 422 and the errors; every other failure goes through `vein.web.record.reply`.
- Views stay hand-written Blood functions in this wave (templates need the `vein` tool, wave 2b), each marked `// stand-in: WP-2A`. The layout uses `vein.view.Page`, `csrf_meta_tags` and the flash. The form uses `vein.view.Form`.
- `main.blood` parses its arguments with `vein.Command.parse` and answers `serve` (through `vein.web.serve` over `http.Exchange.FromApp`, `http.Ticker.None`, `http.SseHub.None`), `db migrate`, `db rollback` and `version`; it carries the `// vein:layers` anchor. For `serve` it copies `ServeArgs.worker` into `ServeOptions.worker` and sets `worker_args` to `["serve", "--addr", <addr>, "--port", <port>]` (P81). Settings stay the constants they are; reading `config/app.toml` is the generator's work.
- `app/test_layers.blood` documents the `provide` list the tests copy (design 9.15).
- No `// stand-in:` marker remains except the `WP-2A` ones on the views.

- [ ] **Step 1: Write the failing acceptance tests**

`blog_tests.blood`, each under the documented test layers with an in-memory database and the migration applied, through `vein.testing.Browser`:

```blood
test "the index lists the posts, newest first" { ... }
test "a post page shows its title, escaped" { ... a title "<b>x</b>" appears as &lt;b&gt;x&lt;/b&gt; ... }
test "creating a post through the form redirects to it and flashes once" {
    ... b.get("/posts/new"); b.submit("form", [("post[title]", "Hello"), ("post[body]", "World")]) → 303; b.follow() shows "Hello" and the flash; a reload does not show the flash ...
}
test "a post without the token is refused before the action runs" { ... b.post("/posts", [("post[title]", "x")]) → 422; the table has no row ... }
test "an invalid post shows the form again with its error" { ... empty title → 422; select(reply, ".errors li").text() == "Title can't be blank"; the body typed is still in the textarea ... }
test "a missing post answers the app's not-found page" { ... 404 and the text of public/404.html ... }
test "a page carries its security headers" { ... Content-Security-Policy with a nonce; X-Frame-Options ... }
test "an unchanged index answers not modified" { ... }
test "one request is logged once" { ... a recording Log layer: one record on vein.web.request ... }
```

Run: `blood test examples/blog/`. Expected: FAIL.

- [ ] **Step 2: Rewrite the app; run until every test passes**

- [ ] **Step 3: Run the binary by hand**

```sh
blood build examples/blog
./examples/blog/blog db migrate
./examples/blog/blog serve --port 4100 &
curl -si http://127.0.0.1:4100/posts | head -20
curl -si http://127.0.0.1:4100/nope | head -5
kill -TERM %1
```

Expected: `db migrate` reports one migration; the first `curl` answers 200 with the headers above; the second 404; the server exits within the drain time with status 0. Record the commands and their output in `plans/wp/WP-03b.md`. This step opens a real port; it is the only place in this wave that does.

- [ ] **Step 4: Gates and commit**

Run: `blood check && blood lint pkg apps tools examples && blood test examples/blog/ && blood run vein_check.main`. Expected: all pass. `grep -rn "stand-in:" examples/blog --include="*.blood"` prints only `WP-2A` lines.

```sh
git add -- examples/blog plans/wp/WP-03b.md
git commit -m "feat(examples): the blog on vein.record, vein.web, vein.view and vein.testing (WP-03b)"
```

---
