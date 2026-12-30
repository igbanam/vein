# WP-51 brief: Task 3: `vein.dom.retag` and `vein.richtext`'s editor functions (WP-51)

Task 3 of wave 5 (`docs/superpowers/plans/2026-12-30-vein-wave-5-editor.md`; its text is below). Branch `w5/wp-51`, worktree `../vein.worktrees/wp-51`, cut from `wave-5` (prefix `w5`). Merged `--no-ff` by the lead. Group A, beside Tasks 2 and 4; needs only Task 1.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 5 conventions", and the markup rules of "Wave 3 conventions").
2. This brief.
3. Your row in `plans/STATUS.md`: WP-51.
4. `plans/wp/ledger.md`, "Wave 5 (lead)": E4, E5, W5-6, W5-7, W5-9, W5-12, W5-15; Task 1's rulings W5T1-files, W5T1-to-editor; the lead's L5-lint and L5-transcript. "Wave 4 (lead)": W4-18 to W4-24 and the lead's rulings L-embed-cap, L-embed-owner, L-ref-attr, L-to-text (what `write`, `render` and `sanitize_embeds` already guarantee); W1-16 (`class` out).
5. `plans/wp/WP-5-spike.md`: finding (d) (the exact markup Lexxy submits: tables, code blocks, attachments) and finding (e) (the five attributes the edit form needs).
6. `docs/design/2026-12-24-vein-contracts.md`: 29 (your package; "The policy", "Writing", "The editor"), 7 (`vein.dom`: `sanitize_embeds`, the new `retag`, the limits), 19 (`vein.storage.blob_from_signed`, `signed_path`, `find`), 4 (`vein.crypto.sign`, `verify`).
7. `docs/design/2026-12-24-vein-design.md`: 9.14.
8. Your note `plans/wp/WP-51.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`.

## The task (the plan's text)

**Files:** `pkg/vein/dom/retag.blood`, `retag_tests.blood`, `pkg/vein/dom/conformance/` (tables), `pkg/vein/richtext/embeds.blood` (policy), `editor.blood`, `editor_tests.blood`, `content.blood` (`write` applies `from_editor`), `conformance/`, `plans/wp/WP-51.md`.

**Interfaces:** Consumes contracts 7 and 29 as Task 1 leaves them. Produces W5-6, W5-7, W5-9 for Tasks 5 and 7.

- **Step 1 (`retag`):** tests: "an element with the attribute becomes the new element with only that attribute"; "its children are dropped"; "an element without the attribute is removed with its children"; "other markup is unchanged"; "markup over the limits fails". `fuzz: any markup is retagged without a trap`; a large-input test at 4 MiB.
- **Step 2 (policy, W5-7):** "a table with caption, colgroup, head, body and foot survives `write`"; "`colspan`, `rowspan`, `scope` survive"; "`pre data-language` survives"; "`class` on a cell does not". Conformance cases for Lexxy's table and code output from Task 0's finding (d).
- **Step 3 (`from_editor` in `write`, Review Focus 1):** on `sql.sqlite.Memory`, `Blobs.Memory`, `Keys.Fixed`: "an attachment whose sgid is a valid embed reference is stored as `vein-embed`"; "a forged sgid stores nothing for it"; "an sgid signed for `vein.storage.direct` stores nothing for it"; "an attachment without sgid holding a script leaves no script"; "10,000 attachments fail `Markup(.TooLarge)`"; "an attachment in a table cell is kept".
- **Step 4 (`to_editor`, Review Focus 3):** "an embed is written as an attachment with sgid, url, content-type, filename, filesize"; "a gone blob is left out"; "`write(from_editor(to_editor(c)))` stores `c.body` unchanged"; "a blob purged after `to_editor` drops only its embed on save".
- **Step 5 (`embed_answer`, Review Focus 2):** "a fresh upload's signed id answers `{"ref":…,"url":…}`"; "a forged, an expired and an embed-signed id fail `NotFound`"; "the reference verifies under `vein.richtext.embed`". Gates 1 to 7. Commit.

## Seams as built by Task 1

- `pkg/vein/dom/retag.blood`: `pub struct Retag { pub from_tag: str, pub from_attr: str, pub to_tag: str, pub to_attr: str }` (real) and `pub fn retag(markup: str, rule: Retag) -> str fails { Error }`, pending (`// pending: WP-51`). Named in `pkg/vein/dom/contract_tests.blood`. The struct is the lead's ruling L5-lint (five `str` parameters in a row drew lint's `swappable_str_params` advice; no allowance is added): do not change it; if lint flags a seam, report it.
- `pkg/vein/richtext/editor.blood`: `from_editor`'s body is `vein.dom.retag(markup, vein.dom.Retag { from_tag: "action-text-attachment", from_attr: "sgid", to_tag: "vein-embed", to_attr: "ref" })` (L5-lint; contracts 29). `pub const EMBEDS_PATH: str = "/vein/richtext/embeds"` (real; a contract test holds it); `pub fn from_editor(markup: str) -> str fails { Error }`, `pub fn to_editor(content: Content, config: Config = Config {}) -> str needs { sql.Db, std.sys.Clock, vein.crypto.Keys }` and `pub fn embed_answer(signed_id: str, config: Config = Config {}) -> str needs { sql.Db, std.sys.Clock, vein.crypto.Keys } fails { Error }`, all three pending (`// pending: WP-51`). Named in `pkg/vein/richtext/contract_tests.blood`.
- `write` and `write_with` are unchanged: making them apply `from_editor` first is yours (contracts 29 already states it as this wave's behaviour). `policy()` is wave 4's: growing it is yours.
- No manifest change: `vein.richtext` already depends on `vein.dom`, `vein.storage` and `vein.crypto`. It has no `http` dependency: `embed_answer` builds its JSON with `std` (and escapes `R` and `P` as JSON strings), and the app's route turns `NotFound` into 404 (Task 7).
- Not yours: `pkg/vein/richtext/js/` (Task 5's, by the map). `vein.richtext` gains no test dependency in this wave (L5-transcript).

## Rulings that bind this task (quoted)

- **W5-6** (spelling per L5-lint): `from_editor(markup)` = `vein.dom.retag(markup, vein.dom.Retag { from_tag: "action-text-attachment", from_attr: "sgid", to_tag: "vein-embed", to_attr: "ref" })`; `write` and `write_with` apply `from_editor` before everything else; `to_editor` writes the body under `policy()`, each `<vein-embed ref=R>` whose blob exists as `<action-text-attachment sgid="R" url="P" content-type="T" filename="F" filesize="N"></action-text-attachment>` through `vein.dom.sanitize_embeds`, `P` = `vein.storage.signed_path(blob, config.embed_ttl)`; a gone blob is left out; `embed_answer` answers `{"ref":"R","url":"P"}` (JSON, keys in that order) for a `signed_id` that `vein.storage.blob_from_signed` accepts, `NotFound` otherwise. W5-15 confirms the five attributes exactly: no more, none fewer.
- **W5-7**: `policy()` gains the tags `table caption colgroup col thead tbody tfoot tr th td` and the attributes `colspan rowspan scope data-language` (flat list, allowed on every element).
- **W5-9** (the names in `rule: Retag`, L5-lint): `retag` parses under the default limits; each element named `from_tag` with a non-empty `from_attr` becomes `<to_tag to_attr="v"></to_tag>` (its children dropped); one without it is removed with its children; everything else is serialised as parsed (not sanitised; callers sanitise after). Linear. No tree-builder change: malformed table markup may nest; recorded in contracts 7 as a limit.
- **W5-12**: captions are not kept in this wave: a caption typed on an embedded file (Lexxy's `caption` attribute) is dropped on save.
- **W5T1-to-editor** (Task 1): `to_editor` answers text for an attribute value, escaped by its caller; `embed_answer` writes nothing and attaches nothing (the blob is attached by the `write` that keeps its embed).

## Named risks you pin (Review Focus 1 and 3, and 2 for `embed_answer`)

1. **Hostile editor markup.** An `<action-text-attachment>` with a forged `sgid`, one signed for `vein.storage.direct`, one with no `sgid` holding `<script>`, 10,000 of them, one nested in another, one inside a table cell. Expected: no script out, forged and sgid-less removed, the 64-file and 256-element caps hold, no trap.
2. **The embed route abused** (your part): a forged, expired or `vein.richtext.embed`-signed `signed_id` fails `NotFound`; nothing signed in an error value or a log line.
3. **The edit round trip.** `to_editor` then `from_editor` then `write` of an unchanged body stores the same body; a blob purged between opening the editor and saving drops its embed and nothing else.

Also: `retag` is on the security boundary. Its output is not sanitised, so its only callers write it through `write`'s sanitiser; the value of `from_attr` is written escaped and nothing else of the element survives; it is linear and has a `fuzz:` test and a 4 MiB test. The `ref` attribute stays on the embed element alone (L-ref-attr).

## Review

A second, security-focused reviewer reads this task (`retag`, `from_editor`, `to_editor`, `embed_answer`, the grown policy).

## Gates and report

Global Constraints as in COMMON.md "Wave 5 conventions". Gates 1 to 7 on `pkg/vein/dom` and `pkg/vein/richtext`; report the `pending:` count (6 to 2: the four `WP-51` gone). Report as `impl-common.md` says, with "What users see" (tables and code blocks kept, captions dropped, the round trip) and "Contract text for the lead".
