# WP-41 brief: Task 3: `vein.richtext` and `vein.dom`'s two functions (WP-41)

Task 3 of wave 4 (`docs/superpowers/plans/2026-12-27-vein-wave-4.md`; its text is below). Branch `w4/wp-41`, worktree `../vein.worktrees/wp-41`, cut from `wave-4` (prefix `w4`). Merged `--no-ff` by the lead. Group A, beside Tasks 2 and 4; needs only Task 1.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 4 conventions", and the markup rules of "Wave 3 conventions").
2. This brief.
3. Your row in `plans/STATUS.md`: WP-41.
4. `plans/wp/ledger.md`: "Wave 4 (lead)": W4-4, W4-18 to W4-25, and Task 1's rulings T1-contracts-7, T1-needs, T1-duration, T1-to-text, T1-files; "Wave 2d" (H9, H13, W2D-3, W2D-4) and W1-16.
5. `docs/design/2026-12-24-vein-contracts.md`: 29 (your package), 7 (`vein.dom`, with the two new functions), 5 (`vein.html`, the gate), 19 (`vein.storage`: `Blob`, `attach`, `attached`, `detach`, `signed_path`, `sweep_unattached`), 4 (`vein.crypto.sign`, `verify`), 1.
6. `docs/design/2026-12-24-vein-design.md`: 9.14, 9.12, 10.1, 10.3.
7. Your note `plans/wp/WP-41.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## The task (the plan's text)

**Files:** `pkg/vein/dom/sanitize.blood`, `pkg/vein/dom/sanitize_tests.blood`, `pkg/vein/dom/conformance/`, `pkg/vein/richtext/**` (`content.blood`, `embeds.blood`, `render.blood`, `schema.blood`, tests, `conformance/`), `plans/wp/WP-41.md`.

**Interfaces:** Consumes contracts 7 and 29 (the plan says "9" for `vein.dom`; it is section 7, ruling T1-contracts-7). Produces W4-18 to W4-24 for Task 5.

- **Step 1 (`vein.dom.sanitize_embeds`, test first):** with `Policy.basic()` plus `vein-embed`/`ref`: an embed with a pair is replaced by the pair's markup; one without is dropped with its children; an embed nested in an embed is replaced once; a `<script>` inside an embed never appears; markup with no embed equals `sanitize`'s output; 1,000 embeds against 64 pairs is linear (a large-input test). `fuzz: sanitize_embeds never emits a tag outside the policy or the pairs`.
- **Step 2 (`vein.dom.plain_text`):** a table: paragraphs, a list, `<br>`, nested blocks, entities, refused markup (`""`). Sanitising then `plain_text` never contains `<`.
- **Step 3 (schema and references):** recorded statements for both dialects; `embed_ref` verifies under `vein.richtext.embed` and not under `vein.storage.direct`; `embed_tag` is `<vein-embed ref="…"></vein-embed>` and survives `sanitize` with `policy()`.
- **Step 4 (`write`, Review Focus 2):** on `sql.sqlite.Memory`: a body is stored sanitised; writing it again stores the same body; a forged reference, a reference for a purged blob and the 65th embed are dropped; one byte over `limits.max_bytes` fails `Markup(.TooLarge)` and stores nothing; the blobs attached under `("vein.richtext", id, "embeds")` are exactly the embeds kept, before and after a rewrite that removes one; inside a rolled-back transaction nothing is stored.
- **Step 5 (`render`, `to_text`, `read`, `remove`):** an image embed renders `<figure class="embed"><img …>` whose `src` passes `vein.html.is_safe_url` and verifies as a signed path; another type renders a link; a blob purged after the write renders nothing and fails nothing; `render` of a body edited by hand in the table to hold `<script>` emits none; `to_text` writes `[cover.png]` for an embed. A property: for any body, every element in `render`'s output is in `policy()` or is one of Vein's two figures.
- **Step 6:** gates 1 to 7 on `pkg/vein/dom` and `pkg/vein/richtext`. Commit.

## Seams as built by Task 1

Every signature of contracts 29 is declared in `pkg/vein/richtext/` and checks; `vein.dom`'s two are in `pkg/vein/dom/sanitize.blood` (after `strip_tags`). The 12 functions are pending stubs (`// pending: WP-41`): in the package `schema_sql` (`schema.blood`); `policy`, `embed_ref`, `embed_tag` (`embeds.blood`); `write`, `write_with`, `read`, `remove` (`content.blood`); `render`, `to_text` (`render.blood`); in `vein.dom`, `sanitize_embeds` and `plain_text`. Real already: `Error`, `Config`, `Content`, `contract_tests.blood` (4 tests), and the two names in `pkg/vein/dom/contract_tests.blood`. The manifest has `vein.crypto`, no `vein.record`, and `sql.sqlite` as a test dependency (W4-4). The package has no `http` dependency: no `http.Status` impl. Remove each marker as you build its function.

Spellings fixed by Task 1 (do not change them without a stop-and-report): `embed_ttl` defaults to `std.time.seconds(3_600)`; `read` and `remove` have `needs { sql.Db } fails { Error }`; **`to_text` has `needs { sql.Db, std.sys.Clock, vein.crypto.Keys }`** (T1-to-text: `[F]` is the blob's file name, read from its row behind a verified reference; the plan wrote it with no effects, and the lead may still rule otherwise: check the ledger before you build it). The pending `policy()` answers `Policy.strict()` only to have a value.

`raw_trusted` stays where the ledger allows it: `vein.dom`'s `sealed` (`pkg/vein/dom/sanitize.blood:126`). `vein.richtext` mints no markup itself: its figures are `vein.html"..."` templates, its URL goes through a URL hole (W2D-3, W3-32), and the embeds reach the page through `sanitize_embeds`.

## Rulings that bind this task (quoted)

- **W4-18**: Shape: functions and one table. `Error` becomes `{ Markup(vein.dom.Error), Storage(vein.storage.Error), Database(sql.Error), NotFound }`; `Config` becomes `@derive(Copy) { limits: vein.dom.Limits = vein.dom.Limits {}, embed_ttl: std.time.Duration = 1 hour }`. `Config.limits` may only tighten: a value above `vein.dom`'s default is clamped to it. (The types are done by Task 1; the clamp is yours.)
- **W4-19**: The table: `vein_rich_texts (id <key>, record TEXT NOT NULL, record_id BIGINT NOT NULL, name TEXT NOT NULL, body TEXT NOT NULL, created_at BIGINT NOT NULL, updated_at BIGINT NOT NULL, UNIQUE (record, record_id, name))`; `pub fn schema_sql(dialect: sql.Dialect) -> str`.
- **W4-20**: The policy: `pub fn policy() -> vein.dom.Policy` is `Policy.basic()` plus the tags `figure`, `figcaption`, `vein-embed` and the attribute `ref`. `class` and `id` stay out (W1-16).
- **W4-21**: An embed in stored markup is `<vein-embed ref="R"></vein-embed>`. `R` is `vein.crypto.sign("vein.richtext.embed", <blob id as decimal text>)` with no expiry: `pub fn embed_ref(blob: vein.storage.Blob) -> str needs { vein.crypto.Keys }` and `pub fn embed_tag(blob: vein.storage.Blob) -> str needs { vein.crypto.Keys }`. On write an embed whose `ref` does not verify, or whose blob does not exist, is dropped; at most 64 embeds are kept.
- **W4-22**: Writing: `pub fn write(record: str, record_id: i64, name: str, markup: str, config: Config = Config {}) -> Content needs { vein.storage.Blobs, sql.Db, std.sys.Clock, vein.crypto.Keys } fails { Error }` (and `write_with(..., policy: vein.dom.Policy, config)`): refuse over the limits (`Markup`), sanitise, drop bad embeds, upsert the row, and make the blobs attached as `("vein.richtext", content id, "embeds")` exactly the embeds kept. It runs in the caller's transaction when one is provided. `pub fn read(record: str, record_id: i64, name: str) -> Option<Content>`; `pub fn remove(record: str, record_id: i64, name: str)` deletes the row and detaches its blobs. `pub struct Content { pub id: i64, pub body: str, pub updated_at: i64 }`.
- **W4-23**: Rendering: `pub fn render(content: Content, config: Config = Config {}) -> html.Html needs { sql.Db, std.sys.Clock, vein.crypto.Keys }`. The body is sanitised again, and each embed becomes markup Vein writes through `vein.html"..."`: for `image/png`, `image/jpeg`, `image/gif`, `image/webp`, `<figure class="embed"><img src="P" alt="F"></figure>`; for any other type, `<figure class="embed"><a href="P">F</a></figure>`, where `P` is `vein.storage.signed_path(blob, config.embed_ttl)` and `F` the file name. An embed whose blob is gone renders nothing. No variant is made at render. `pub fn to_text(content: Content) -> str`: the text with one line break between block elements and `[F]` for an embed.
- **W4-24**: `vein.dom` gains two functions in `sanitize.blood` (WP-41 implements, security-reviewed): `pub fn sanitize_embeds(markup: str, policy: Policy, tag: str, attr: str, embeds: [(str, html.Html)]) -> html.Html` (sanitises; every element named `tag` is replaced by the markup paired with its `attr` value, or dropped when no pair matches) and `pub fn plain_text(markup: str) -> str` (decoded text, one `\n` between block elements, `""` when refused). Both linear; neither fails.

W4-25 (the `rich_text` field kind) is Task 5's; it calls `write`, `read`, `remove` and `render` as they are declared.

## Named risks you pin (Review Focus 2)

**Rich text that tries to escape.** An embed reference signed for another purpose, for a blob that was purged, repeated 1,000 times; a `<vein-embed>` holding a `<script>`; markup one byte over the limit; content sanitised twice. Expected: only policy tags and Vein's own figures come out of `render`; `write` twice gives the same body; no `Storage` failure reaches a page for a missing blob.

Also: `sanitize_embeds` is on the security boundary: the paired markup is the only text it writes that the policy did not judge, so nothing from `markup` may reach the output inside a replaced element, and the `attr` value is only ever compared, never written; a signed reference never appears in an error or a log line (contracts 24); a file name `F` is the uploader's text and is escaped by the gate in both figures; the 64-embed cap bounds the reads `render` makes.

## STATUS items routed to this task

1. **Hand-off, wave 2d (STATUS row WP-41):** "its seams take `html.Html`, must write through `vein.html"..."`, and W2D-3 applies to any URL it builds." Where: `pkg/vein/richtext/render.blood:15` (`render`, pending) returns `html.Html`; the figures are yours to write through the gate, `P` through a URL hole.
2. **STATE 7, P35** ("contracts sections for vein.mailbox and vein.richtext"): closed by contracts 29 (Task 1). Yours: anything the section has wrong goes under "Contract text for the lead".
3. **STATE 6 item 1, O4 (the editor):** answered by the owner for this wave: no editor (W4-3). Nothing to build; do not add a script, and do not propose candidates.

## Review

A second, security-focused reviewer reads this task (the `vein.dom` additions and the package).

## Gates and report

Global Constraints as in COMMON.md "Wave 4 conventions". Gates 1 to 7 on `pkg/vein/dom` and `pkg/vein/richtext`; report the `pending:` count (the 12 of `WP-41` gone). Report as `impl-common.md` says, with "What users see" (the policy, the limits, `embed_ttl` and the caching rule) and "Contract text for the lead".

## Addendum (lead, 2026-12-28)

- Ruling L-to-text: T1-to-text stands. `to_text` has `render`'s `needs`, as contracts 29 has it. Build it so.
