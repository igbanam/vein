# WP-13 brief: Task 5: `vein.mime` (WP-13)

Branch `w1/wp-13-mime`, worktree `../blood-rails.worktrees/wp-13-mime`, cut from `wave-1` (trunk `wave-1`, prefix `w1`). Merged into `wave-1` with `--no-ff` by the lead.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (wave 1 conventions at the end of its rules).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.14, 11.3, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 6.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 1.
5. Your note `plans/wp/WP-13.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from input; every parser has limits, a property test and a fuzz test; keyed cryptography only in `vein.crypto`; no package README; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

**Files:**
- Modify: `pkg/vein/mime/multipart.blood`, `entity.blood`, `encoding.blood`, `sniff.blood`
- Create: `pkg/vein/mime/headers.blood` (the header block reader, unfolding and parameter parsing shared by parts and entities)
- Test: `pkg/vein/mime/multipart_tests.blood`, `entity_tests.blood`, `encoding_tests.blood`, `sniff_tests.blood`, `conformance/encodings_tests.blood`, `fuzz_tests.blood`

**Interfaces:**
- Consumes: `std.bytes.Span`, `std.bytes.Bytes`, `std.enc` base64 functions (check with `blood map --sig std.enc`), `std.crypto.sha256` for boundaries.
- Produces: contracts 6 complete. Wave 2 uses it for uploads (WP-24) and mail (WP-28).

**Decisions:**
- `parse_multipart` is strict, for HTTP bodies: lines end in CRLF; the boundary is 1 to 70 characters of the RFC 2046 set, else `BadBoundary`; the preamble and epilogue are ignored; a missing closing delimiter is `Truncated`. Limits are checked before allocation: body longer than `max_bytes` is `TooLarge`; more than `max_parts` parts is `TooManyParts`; a header block longer than `max_header_bytes` is `TooLarge`. `Part.body` is a span into the caller's bytes; nothing is copied.
- A header is `name ":" value`, the name made of RFC 7230 token characters, else `BadHeader`. A line that starts with a space or tab continues the previous value, joined by one space. `Part.header` compares names without case and answers the first match.
- `Part.disposition` reads the kind and the `name` and `filename` parameters: quoted strings with `\"` and `\\`, and `filename*=UTF-8''...` percent-decoded, which wins over `filename`. The file name is returned as sent; its doc comment says it is untrusted and never a path.
- `boundary_of` answers `None` unless the type is `multipart/*` with a valid `boundary` parameter, quoted or not.
- `parse_entity` is for mail: lines may end in CRLF or LF; headers are unfolded and otherwise kept as sent; a leaf's body is decoded by its `Content-Transfer-Encoding` (`7bit`, `8bit`, `binary` or absent: as is; `base64`; `quoted-printable`; anything else `BadEncoding`); `multipart/*` nests up to `max_depth`, else `TooDeep`.
- `Entity.encode_into` writes CRLF lines; encodes a leaf by its `Content-Transfer-Encoding` header (base64 in 76-character lines); folds a header line longer than 78 characters at its last space; and replaces every CR, LF and NUL in a header name or value with one space. The boundary is `"vein-" + hex(sha256(seed + level + counter))[0..32]`, and the counter goes up until the boundary appears in no encoded part.
- `encode_word` returns printable ASCII unchanged; otherwise `=?UTF-8?B?...?=` words of at most 75 characters, never splitting a character, joined by a space. `decode_words` decodes `B` and `Q` words in `UTF-8`, `US-ASCII` and `ISO-8859-1`, drops white space between adjacent words, and leaves anything it cannot decode as it was. It never fails.
- Quoted-printable: lines of at most 76 characters with `=` soft breaks; `=`, bytes outside 33 to 126 and trailing spaces or tabs are encoded; CRLF is kept as a line break. Decoding accepts either hex case and answers `BadEncoding` for `=` followed by anything but two hex digits or a line break.
- `sniff` answers from leading bytes only: PNG, JPEG, GIF, WebP, PDF, ZIP, gzip, MP4, WebM, MP3, Ogg, WAV, and for text that starts (after white space and an optional `<?xml ... ?>`) with `<svg` or `<!doctype html` or `<html`: `image/svg+xml` and `text/html`. Anything else is `None`.

- [ ] **Step 1: Write the failing multipart tests**

```blood
priv const FORM: str = "--XyZ\r\nContent-Disposition: form-data; name=\"title\"\r\n\r\nHello\r\n--XyZ\r\nContent-Disposition: form-data; name=\"file\"; filename=\"a.txt\"\r\nContent-Type: text/plain\r\n\r\nline1\r\nline2\r\n--XyZ--\r\n"

test "a form body splits into its parts" {
    let body = std.bytes.of_str(FORM)
    let parts = parse_multipart(body, "XyZ")?
    assert parts.len() == 2
    assert parts[0].disposition() is .Some(_)
    assert bytes_of(body, parts[0].body) == std.bytes.of_str("Hello")
    assert bytes_of(body, parts[1].body) == std.bytes.of_str("line1\r\nline2")
    assert parts[1].header("content-type") == .Some("text/plain")
}
test "a part names its field and file" { ... name == .Some("file"), filename == .Some("a.txt") ... }
test "an encoded file name wins over the plain one" {
    // filename="x.txt"; filename*=UTF-8''na%C3%AFve.txt  -> "naïve.txt"
}
test "a body without its closing delimiter is truncated" { ... .Some(.Truncated) }
test "a bare line feed is not a line end in a form body" { ... FORM with "\r\n" replaced by "\n" → an error, not parts ... }
test "limits stop a body before it is read" {
    // max_bytes: 10 → .TooLarge; max_parts: 1 → .TooManyParts; max_header_bytes: 8 → .TooLarge
}
test "a boundary longer than 70 characters or with a bad character is refused" { ... .BadBoundary }
test "the boundary comes from the content type" {
    assert boundary_of("multipart/form-data; boundary=XyZ") == .Some("XyZ")
    assert boundary_of("multipart/form-data; boundary=\"a b\"") == .Some("a b")
    assert boundary_of("text/plain; boundary=XyZ") is .None
    assert boundary_of("multipart/form-data") is .None
}
```

`bytes_of` is a test-local helper that reads a span. Run: `blood test pkg/vein/mime/multipart_tests.blood`. Expected: FAIL.

- [ ] **Step 2: Implement `headers.blood` and `multipart.blood`; run until Step 1 passes**

- [ ] **Step 3: Write the failing encoding, entity and sniff tests**

```blood
test "ascii text needs no encoded word" { assert encode_word("Hello") == "Hello" }
test "a word round-trips through its encoded form" {
    assert encode_word("Olá") == "=?UTF-8?B?T2zDoQ==?="
    assert decode_words("=?UTF-8?B?T2zDoQ==?=") == "Olá"
    assert decode_words("=?ISO-8859-1?Q?Ol=E1?=") == "Olá"
    assert decode_words("=?UTF-8?B?T2w=?= =?UTF-8?B?w6E=?=") == "Olá"
    assert decode_words("=?x-unknown?B?AAAA?=") == "=?x-unknown?B?AAAA?="
}
test "quoted-printable encodes what mail cannot carry" {
    // "a=b" -> "a=3Db"; "é" -> "=C3=A9"; "x " at a line end -> "x=20"; a 100-character line is split with "=\r\n"
}
test "a bad escape is a bad encoding" { ... quoted_printable_decode("=ZZ") → .Some(.BadEncoding) }
test "a header value cannot start a new header" {
    let e = Entity { headers: [Header { name: "Subject", value: "hi\r\nBcc: x@y.example" }], content: .Leaf { body: [] } }
    let out = std.bytes.Bytes.new()
    e.encode_into(std.bytes.of_str("seed"), mut out)
    assert !out.to_str()?.contains("\r\nBcc:")
}
test "an entity round-trips through its encoded form" { ... a two-part multipart with a base64 leaf ... parse_entity(encoded) equals the original ... }
test "nesting deeper than the limit is refused" { ... .Some(.TooDeep) }
test "a boundary that appears in a part is not used" { ... a text leaf whose body holds the first candidate boundary still parses back to the same parts ... }
```

`conformance/encodings_tests.blood`: the `sniff` table (one row of leading bytes per type above, plus plain text and an empty input answering `None`) and at least ten quoted-printable and encoded-word pairs.

- [ ] **Step 4: Implement `encoding.blood`, `entity.blood`, `sniff.blood`; run until every test passes**

- [ ] **Step 5: Property and fuzz tests**

- Property (`seed: 13, trials: 300`): `quoted_printable_decode(encode(x)) == x` for any bytes; `decode_words(encode_word(s)) == s` for any text; `parse_entity(encode(e)) == e` for a drawn entity up to depth 3.
- `fuzz: parse_multipart never traps`, `fuzz: parse_entity never traps`, `fuzz: decode_words and quoted_printable_decode never trap`, `fuzz: boundary_of and the disposition reader never trap`. Each also asserts that every span returned lies inside the input.

- [ ] **Step 6: Mutation checks (gate 7)**

Remove the CR/LF replacement in `encode_into` ("a header value cannot start a new header" fails); remove the part-count limit; remove the depth limit; remove the boundary collision loop. Record each.

- [ ] **Step 7: Gates and commit**

Run gates 1 to 7 (gate 5 applies: this is a codec). Expected: all pass; `pending: 0` for `pkg/vein/mime`.

```sh
git add -- pkg/vein/mime plans/wp/WP-13.md
git commit -m "feat(vein.mime): multipart, entities, encoded words, quoted-printable, sniffing (WP-13)"
```
