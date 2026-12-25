# WP-24 brief: Task 8: `vein.web` parameters (WP-24)

Branch `w2/wp-24-params`, worktree `../vein.worktrees/wp-24-params`, cut from `wave-2a` (trunk `wave-2a`, prefix `w2`). Merged into `wave-2a` with `--no-ff` by the lead. Starts after Task 5 (WP-22) has merged into `wave-2a` (ruling W2-4: its tests provide `Current.Memory`).

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2a conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.8, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 12; section 1 for the dependency graph and test dependencies.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 2a.
5. The hand-offs on your STATUS row in `plans/STATUS.md`:
   - WP-24: vein.web params. Depends on WP-02, WP-11, WP-12, WP-13, WP-15, WP-19. Hand-off from WP-13 (final review): serve uploads with an allow-listed stored type, `nosniff` and `attachment`.
6. Your note `plans/wp/WP-24.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |
| P65 | `vein.web.Current` gains `fn param_limits() -> ParamLimits`; `params` and `params_at` gain `needs { Current }`. | `Config.params` (P50) had no path to `params(req)`: an `http.Request` carries no app state. | Two signatures and one operation. |
| P77 | Method override reads `_method` from a POST body, URL-encoded or multipart, within the parameter limits. | S2 left "reading `_method` from a form body" to WP-23. | A multipart body is scanned twice (override, then `params`). |
| P80 | `vein.web` gains `pub const CSRF_FIELD: str = "authenticity_token"`, `CSRF_HEADER: str = "X-CSRF-Token"` and `METHOD_FIELD: str = "_method"`. | The pipeline, the view helpers and the test browser must agree on three names. | Three constants. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from request data; every parser of untrusted input has limits, a fuzz test and a large-input test; SQL values only as bound parameters; keyed cryptography only through `vein.crypto`; no secrets in errors or logs; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

### Task 8: `vein.web` parameters (WP-24)

**Files:**
- Modify: `pkg/vein/web/params/params.blood`
- Create: `pkg/vein/web/params/tree.blood` (`ParamTree`), `params/brackets.blood` (the key grammar), `params/decode.blood` (scalar decoders the derive calls), `params/derive.blood`
- Test: `pkg/vein/web/params/tree_tests.blood`, `derive_tests.blood`, `conformance/brackets_tests.blood`, `fuzz_tests.blood`

**Interfaces:**
- Consumes: `Current.param_limits()`, `Current.format()`; `http.Request.query`, `body_bytes`, `header`; `vein.mime.boundary_of`, `parse_multipart`, `Part.disposition`, `sniff`; `std.meta`.
- Produces: `params`, `params_at`, the `Params` derive, `ParamTree`, `Upload`. Task 17 derives `Params` for the post form.

**Decisions:**
- **Sources:** the query string, then the body (`application/x-www-form-urlencoded` or `multipart/form-data`); a body value replaces a query value of the same key. Any other content type contributes nothing.
- **Limits** from `Current.param_limits()`: a body longer than `max_bytes` answers 413; more than `max_keys` pairs or nesting deeper than `max_depth` answers 400. Limits are checked before the tree is built.
- **Keys:** `a` is a value; `a[b]` nests; `a[]` appends to a list; `a[0][b]` is a list of groups keyed by the index text, in order of first appearance. A repeated plain key keeps its last value. A key used both as a value and as a group, or both as a list and as a group, is an issue (`<key>: both a value and a group`). Unbalanced brackets make the whole key a plain name. An empty key is skipped. `+` is a space; percent escapes are decoded; bytes that are not UTF-8 become U+FFFD.
- **The tree** is built without a hash map: pairs are collected, sorted once and grouped, so key flooding costs `n log n` and no key choice can do worse.
- **`@derive(vein.web.Params)`** decodes fields of type `str`, the integer types, `f64`, `bool`, `Option<T>`, `Vec<T>`, a nested struct that derives `Params`, and `Upload`. Undeclared keys are never read. Issues name the path and never the value: `<path>: missing`, `<path>: not a number`, `<path>: not true or false`. `bool` reads `1 true on yes` and `0 false off no` in any case, and an empty value is `false`. An absent or empty `Option` is `None`; an absent `Vec` is empty.
- **Uploads:** a multipart part with a file name. `content_type` is `vein.mime.sniff` of its bytes, or `application/octet-stream`; the client's declared type is not used. `filename` is as sent; its doc says it is untrusted and never a path, and that a stored upload is served back with `send_file`, which decides between showing and downloading by type.
- **Answering issues:** `params` fails with a 400: JSON `{"status": 400, "code": "bad_params", "errors": [...]}` for a JSON request, otherwise the issues as text lines.
- Each call parses the request again; the doc says to call it once per action.

- [ ] **Step 1: Write the bracket table and its failing test**

`conformance/brackets_tests.blood`: rows of (query string, the tree written as sorted `path=value` lines, issues), at least:

```text
a=1&b=2                          -> a=1 | b=2
a=1&a=2                          -> a=2
post[title]=Hi&post[body]=x      -> post.body=x | post.title=Hi
tags[]=a&tags[]=b                -> tags.0=a | tags.1=b
c[0][b]=1&c[0][d]=2&c[1][b]=3    -> c.0.b=1 | c.0.d=2 | c.1.b=3
c[7][b]=1&c[3][b]=2              -> c.0.b=1 | c.1.b=2            (order of first appearance)
a=1&a[b]=2                       -> issue "a: both a value and a group"
a[]=1&a[b]=2                     -> issue "a: both a value and a group"
a[b=1                            -> a[b=1
=1&&x                            -> x=
a%20b=c+d%21                     -> a b=c d!
a=%FF                            -> a=\u{FFFD}
a[b][c][d][e][f][g][h][i][j]=1   -> 400 under the default depth of 8
```

Run: `blood test pkg/vein/web/params/`. Expected: FAIL.

- [ ] **Step 2: Implement `brackets.blood` and `tree.blood`; run until the table passes**

- [ ] **Step 3: Write the failing derive tests**

```blood
@derive(vein.web.Params) priv struct CommentParams { pub body: str }
@derive(vein.web.Params)
priv struct PostParams {
    pub title: str
    pub views: i64
    pub published: bool
    pub summary: Option<str>
    pub tags: Vec<str>
    pub comments: Vec<CommentParams>
    pub cover: Option<Upload>
}

test "a form decodes into its struct" {
    provide { Current.Memory } {
        let p: PostParams = params_at(form("post[title]=Hi&post[views]=3&post[published]=on&post[tags][]=a&post[tags][]=b&post[comments][0][body]=x&post[admin]=1"), "post")?
        assert p.title == "Hi"
        assert p.views == 3
        assert p.published
        assert p.summary is .None
        assert p.tags == ["a", "b"]
        assert p.comments.len() == 1
    }
}
test "issues name the field and never the value" {
    ... post[views]=s3cr3t and no title → 400; the body contains "post.title: missing" and "post.views: not a number" and not "s3cr3t" ...
}
test "an uploaded file carries its bytes and a sniffed type" { ... a PNG sent as text/plain → content_type == "image/png"; filename "../a.png" is returned as sent ... }
test "a body past the size limit answers 413, and too many keys 400" { ... limits through a test Current layer ... }
test "a json request gets its issues as json" { ... }
```

- [ ] **Step 4: Implement `decode.blood`, `derive.blood`, `params` and `params_at`; run until every test passes**

- [ ] **Step 5: Property, large input and fuzz**

- Property (`seed: 24, trials: 300`): a tree drawn up to depth 4, written as a query string and parsed, gives the same tree.
- Large input: 1,000 keys chosen to share a long common prefix parse in time linear in the input (record the time for 1,000 and for the same shape at 100; no bound in the test).
- `fuzz: a query string of arbitrary bytes never traps`; `fuzz: a multipart body of arbitrary bytes never traps`; `fuzz: decoding into PostParams never traps`.

- [ ] **Step 6: Gates and commit**

Run gates 1 to 6. Expected: all pass; no `// pending: WP-24` remains.

```sh
git add -- pkg/vein/web/params plans/wp/WP-24.md
git commit -m "feat(vein.web): bracket parameters, the Params derive and uploads (WP-24)"
```

---
