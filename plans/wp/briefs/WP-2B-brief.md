# WP-2B brief: Task 16: `vein.testing` (WP-2B)

Branch `w2/wp-2b-testing`, worktree `../vein.worktrees/wp-2b-testing`, cut from `wave-2a` (trunk `wave-2a`, prefix `w2`). Merged into `wave-2a` with `--no-ff` by the lead. Starts after Tasks 7 (WP-23b) and 12 (WP-27) have merged into `wave-2a`.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2a conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.15, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 21; section 1 for the dependency graph and test dependencies.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 2a.
5. The hand-offs on your STATUS row in `plans/STATUS.md`:
   - WP-2B: vein.testing. Depends on WP-02, WP-12, WP-14a, WP-14b, WP-22, WP-23b, WP-27 (P82 `perform_next`). Names shared with the pipeline: P80.
6. Your note `plans/wp/WP-2B.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |
| P80 | `vein.web` gains `pub const CSRF_FIELD: str = "authenticity_token"`, `CSRF_HEADER: str = "X-CSRF-Token"` and `METHOD_FIELD: str = "_method"`. | The pipeline, the view helpers and the test browser must agree on three names. | Three constants. |
| P82 | `vein.job` gains `pub fn perform_next<J: std.Json>(queues: [str], lease: std.time.Duration, run: (move J, mut Steps) -> () from { run } fails E) -> bool needs { Queue, std.sys.Clock, std.Log } fails { Error, E }`: claim one job and run it; `false` when there was none. A failure of `run` retries the job first, then passes through. `work` loops over it (catching `E`); `vein.testing.run_jobs` loops it until `false`. | `Steps` has private fields, so `vein.testing` could not build the value `run` takes (found in the pre-flight scan). | One function. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from request data; every parser of untrusted input has limits, a fuzz test and a large-input test; SQL values only as bound parameters; keyed cryptography only through `vein.crypto`; no secrets in errors or logs; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

### Task 16: `vein.testing` (WP-2B)

Starts after Tasks 7 and 12 have merged.

**Files:**
- Modify: `pkg/vein/testing/browser.blood`, `reply.blood`, `selection.blood`, `controls.blood`
- Test: `pkg/vein/testing/browser_tests.blood`, `selection_tests.blood`, `controls_tests.blood`

**Interfaces:**
- Consumes: `http.call`, `http.CookieJar` (`cookie_header`, `store_set_cookie`), `http.Response.header`; `vein.dom.parse`, `select`, `text`, `attr`; `vein.job.Queue`, `Queue.MemoryControl`, `perform_next`; `vein.mail.Delivery.MemoryControl`; `vein.web.METHOD_FIELD`.
- Produces: contracts 21 complete. Task 17's tests are written with it.

**Decisions:**
- The browser's site is `http://localhost`. Each request sends the jar's cookies for the path and stores every `Set-Cookie` it gets back, by the jar's own rules (so a `Secure` cookie is not sent back over this plain site, as in a real browser).
- `post(target, form)` sends the pairs URL-encoded. It adds nothing: a test of the CSRF check posts without a token on purpose.
- `submit(form_css, fields)` finds the first matching form in the last reply; collects its controls as a browser would (inputs except unchecked check boxes and radio buttons, buttons left out; the selected or first `option` of each `select`; each `textarea`'s text); replaces values named in `fields` and appends names the form lacks; and sends them to the form's `action` (the last request's path when it has none) by its `method` (`get` puts them in the query). No matching form answers `Reply { status: 0, body: "no form matches <css>" }`.
- `follow()` requests the `Location` of the last reply when it is a 3xx to this site, and otherwise answers the last reply again. It takes one step; a test that expects a chain calls it again.
- `Reply.header` ignores letter case; `Reply.redirect` is the `Location` of a 3xx.
- `select(reply, css)` answers every match in document order; a body or selector `vein.dom` refuses matches nothing. `count` counts; `text` is the first match's text with outer white space removed; `attr` reads the first match.
- `run_jobs(run)` calls `vein.job.perform_next` (P82) over every queue named by a pending job in `Queue.Memory`, with a lease of five minutes, until none is left, including jobs enqueued by the jobs it runs. It answers how many ran. A failure from `run` passes through. After 10,000 jobs it fails `vein.job.Error.Failed { message: "jobs kept enqueuing jobs" }`.
- `sent()` is `Delivery.MemoryControl.sent()`.

- [ ] **Step 1: Write the failing tests**

A test-only `priv layer Demo.App: http.App` with four routes: `GET /form` (a form with a hidden field, a text input, a check box, a select and a textarea), `POST /form` (echoes the body and sets a cookie, then redirects to `/done`), `GET /done` (shows the cookie it received), `GET /loop` (redirects to itself):

```blood
test "a visit keeps its cookies" { ... post then follow: /done shows the cookie value ... }
test "submitting a form sends its hidden fields with the ones given" {
    ... b.get("/form"); b.submit("form#new", [("post[title]", "Hi")]) → the echoed body has the hidden token, post[title]=Hi, the select's first option and the textarea's text, and not the unchecked box ...
}
test "a form that is not on the page answers status 0" { ... }
test "following a redirect takes one step" { ... /loop: follow answers a 3xx again ... }
test "a selection counts, reads text and reads attributes" { ... }
test "a selector the page cannot answer matches nothing" { ... select(reply, "p:hover").count() == 0 ... }
test "running the queue runs what the jobs enqueue too" { ... a job that enqueues one more: run_jobs answers 2 ... }
test "jobs that enqueue for ever are stopped" { ... .Some(.Failed { .. }) ... }
test "sent mail is what the memory delivery kept" { ... }
```

Run: `blood test pkg/vein/testing/`. Expected: FAIL.

- [ ] **Step 2: Implement the four files; run until every test passes**

- [ ] **Step 3: Gates and commit**

Run gates 1, 2, 3 and 6. Expected: all pass; no `// pending: WP-2B` remains.

```sh
git add -- pkg/vein/testing plans/wp/WP-2B.md
git commit -m "feat(vein.testing): the test browser, selections and job and mail controls (WP-2B)"
```

---
