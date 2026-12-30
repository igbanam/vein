# vein.richtext

## Purpose

Rich text on a record: sanitised markup kept per record and name in one table, with stored files
embedded by a signed reference, rendered through the `vein.html` gate and turned into plain text.
Markup arrives from a form field or an API; the package also translates between the stored form
and the Lexxy editor's (`from_editor`, `to_editor`, `embed_answer`: wave 5). In an app, the field
kind `rich_text` (`vein generate model`, `scaffold`, `resource`) wires it, and in a full app the
form writes the editor (`vein.view.rich_text_editor`) and the app's first such field installs it
(the embed route at `EMBEDS_PATH` in the generated `app/editor.blood`). The editor's upload
script, `js/vein_editor_upload.js`, and its stylesheet, `css/vein_editor.css`, live here and are
embedded in `vein.gen`. The contract is section 29 of `docs/design/2026-12-24-vein-contracts.md`;
design 9.14.

## Seams

- `Config { limits: vein.dom.Limits = {}, embed_ttl = 1 hour }` (`Copy`).
- `schema_sql(dialect)`: `vein_rich_texts (… UNIQUE (record, record_id, name))`.
- `policy()`: `vein.dom.Policy.basic()` plus `figure`, `figcaption`, `vein-embed` and the
  attribute `ref`, and the tables and code blocks: `table`, `caption`, `colgroup`, `col`,
  `thead`, `tbody`, `tfoot`, `tr`, `th`, `td` and the attributes `colspan`, `rowspan`, `scope`,
  `data-language`.
- `EMBEDS_PATH` (`/vein/richtext/embeds`); `from_editor(markup) -> str fails { Error }`,
  `to_editor(content, config) -> str`, `embed_answer(signed_id, config) -> str fails { Error }`.
- `embed_ref(blob)`, `embed_tag(blob)`: the signed reference, and the element
  `<vein-embed ref="R"></vein-embed>`.
- `Content { id, body, updated_at }`; `write(record, record_id, name, markup, config)`,
  `write_with(…, policy, config)`, `read`, `remove`.
- `render(content, config) -> html.Html`, `to_text(content) -> str`.
- `Error`: `Markup(vein.dom.Error)`, `Storage(vein.storage.Error)`, `Database(sql.Error)`,
  `NotFound`.

## Guarantees

- **Sanitised on write and on render.** `write` refuses markup past the limits
  (`Markup(TooLarge)` or `Markup(TooDeep)`, nothing stored), sanitises it under `policy()`, and
  upserts the row; writing a stored body again stores the same body. `render` sanitises the body
  again, so a body edited by hand to hold `<script>` emits none. Every element `render` writes is in
  `policy()` or is one of Vein's two figures.
- `Config.limits` may only tighten: each of `vein.dom.Limits`' four fields is the smaller of the
  value given and the default (4 MiB, 256 levels, 100,000 nodes and attributes, 256 attributes a
  tag).
- **Embeds.** A reference is `vein.crypto.sign("vein.richtext.embed", <blob id>)` with no expiry.
  On write an embed is kept only when its reference verifies, its blob exists (read through
  `vein.storage.find`), and the blob is attached to nothing or only to this same content; anything
  else is dropped. At most 64 different files are kept and at most 256 embed elements may stand
  (more fails `Markup(TooLarge)`). The kept blobs are attached as `("vein.richtext", <content id>,
  "embeds")`, exactly the embeds kept, so the storage sweep keeps them.
- A copied reference embeds nothing in another content: a file moves into rich text once, when
  new.
- `render` turns an image embed (PNG, JPEG, GIF, WebP) into `<figure class="embed"><img src="P"
  alt="F"></figure>` and any other into `<figure class="embed"><a href="P">F</a></figure>`, `P`
  being `vein.storage.signed_path(blob, embed_ttl)` through a URL hole and `F` the escaped file
  name. An embed whose blob is gone renders nothing and fails nothing; `render` writes nothing and
  never reads a blob's bytes. It adds at most 768 KiB to a body.
- `to_text` is the body's text with one line break between block elements and `[F]` for an embed
  (control bytes in the name as spaces); `""` only for a body `vein.dom` refuses.
- **The editor.** `write` and `write_with` apply `from_editor` first: an
  `<action-text-attachment sgid="R">` becomes `<vein-embed ref="R">` and is then judged as any
  embed (verifies, the blob exists, not another's, the 64-file and 256-element caps); its `url`,
  `caption`, `filename` and other attributes are dropped, and one without an `sgid` is removed with
  what it holds. `to_editor` writes the body under `policy()` with each embed whose file exists as
  `<action-text-attachment sgid url content-type filename filesize>`, as text for the editor's
  `value` attribute (the caller escapes it); writing what it answers back unchanged stores the
  same body. `embed_answer` turns an upload's signed id (`vein.storage.direct`, one hour) into
  `{"ref":"R","url":"P"}`; any other id fails `NotFound`, which carries nothing of the id, and a
  database that fails while the file's row is read fails `Database` (the generated route answers
  500). It writes and attaches nothing.
- `write` runs in the caller's transaction when one is provided (a savepoint); rolled back, nothing
  is stored. The generated model writes the row and its rich text in one transaction.

## Limits

- **A reference is a bearer token that never expires.** While its file is attached to nothing, its
  holder can embed it into a content they may write. A content rewritten without an embed, or
  removed, leaves the file unattached until `vein.storage.sweep_unattached` removes it (once the
  file is older than the grace period counted from its upload: 24 hours in generated apps), and
  meanwhile the reference can be used once more.
- **An image uploaded for an editor must be saved within the grace period**: a file uploaded more
  than a day before the text is saved may be swept first, and its embed is then dropped from the
  saved text without an error. So the reference `embed_answer` hands out outlasts the upload id's
  hour: it stays usable until the sweep removes the unattached file, still bound by the rule that a
  file moves into one content only.
- An `<action-text-attachment>` without a non-empty `sgid` that is never closed holds everything
  after it, so `from_editor` removes the rest of the body with it. Lexxy never writes one.
- Two writers who both hold the reference of a new file and write at the same moment may both
  attach it (the check reads committed rows and takes no lock).
- A page holding `render`'s output must not be cached longer than `embed_ttl` (the signed paths
  expire).
- A body holding more than 256 embed elements (never stored by `write`, only by hand) is shown
  without any of its embeds; when the database fails during `render`, the body is shown without
  its embeds.
- `class` and `id` are not kept; an app that wants `class` passes its own policy to `write_with`.
  So the editor's table classes go, and a code block keeps its language name
  (`data-language`), not its highlighting (`data-highlight-language`).
- **Captions are not kept**: a caption typed on an embedded file in the editor is dropped on save.
- Malformed table markup sent by hand (`<td>a<td>b`) may nest instead of closing: `vein.dom` has
  no table insertion modes. The editor writes every table element closed.
- An `--api` app keeps no file: its writes get a `Blobs.Memory` of their own, and no embed is ever
  kept there.
- `to_text` needs `sql.Db`, `std.sys.Clock` and `vein.crypto.Keys` (it verifies each reference
  before it reads a file name).

## Personal data

A body is what a user wrote, and its embedded files are stored files.

| Store | Setting (default) | Deletion path |
|---|---|---|
| `vein_rich_texts` rows | none: as long as the record | the generated `destroy` calls `remove` in the record's transaction; `remove` deletes the row and detaches its files |
| embedded files | kept while embedded; once detached, `storage.sweep_grace_hours` (24, counted from the upload) | the nightly `StorageSweep` (`vein.storage.sweep_unattached`) |

Database and storage backups keep bodies and files until the backups expire.
