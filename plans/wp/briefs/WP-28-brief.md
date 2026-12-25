# WP-28 brief: Task 13: `vein.mail` (WP-28)

Branch `w2/wp-28-mail`, worktree `../vein.worktrees/wp-28-mail`, cut from `wave-2a` (trunk `wave-2a`, prefix `w2`). Merged into `wave-2a` with `--no-ff` by the lead.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2a conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.11, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 17; section 1 for the dependency graph and test dependencies.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 2a.
5. The hand-offs on your STATUS row in `plans/STATUS.md`:
   - WP-28: vein.mail core. Depends on WP-02, WP-12, WP-13. Hand-offs from WP-13 (final review): dot-stuffing and line limits for 7bit/8bit/binary bodies; a fresh random boundary seed per message; `encode_word` for non-ASCII header values.
6. Your note `plans/wp/WP-28.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from request data; every parser of untrusted input has limits, a fuzz test and a large-input test; SQL values only as bound parameters; keyed cryptography only through `vein.crypto`; no secrets in errors or logs; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

### Task 13: `vein.mail` (WP-28)

**Files:**
- Modify: `pkg/vein/mail/message.blood`, `delivery.blood`
- Create: `pkg/vein/mail/address.blood`, `encode.blood`
- Test: `pkg/vein/mail/address_tests.blood`, `encode_tests.blood`, `delivery_tests.blood`, `fuzz_tests.blood`

**Interfaces:**
- Consumes: `vein.mime` (`Entity`, `Content`, `Entity.encode_into`, `encode_word`, `parse_entity` in tests); `vein.html.Markup.into_str`; `std.sys.Fs`, `Clock`, `Random`; `std.Log`.
- Produces: `Address.parse`, `Message.with_html`, `Message.encode`, `Delivery.File`, `.Log`, `.Null`, `deliver`. Task 14 sends `Message.encode`'s bytes.

**Decisions:**
- `Address.parse` accepts `a@b.example`, `Name <a@b.example>` and `"Quoted, Name" <a@b.example>`. The address has one `@`, a local part of 1 to 64 bytes and a domain of 1 to 255, and no space, control byte, `<`, `>`, `,` or `;`. A display name has no control byte. Anything else is `BadAddress { text }` with the text cut to 100 characters.
- `Message.encode(message_id, date)` checks every address the same way (a hand-built `Address` is not trusted), then writes headers in this order: `Date`, `From`, `To`, `Cc`, `Reply-To`, `Subject`, `Message-ID`, `MIME-Version`, then the message's own headers. `Bcc` is never written. A custom header whose name is one of those, or `Bcc`, `Content-Type` or `Content-Transfer-Encoding`, is skipped.
- The subject and display names go through `vein.mime.encode_word`. No recipient at all (`to`, `cc` and `bcc` empty) is `BadAddress { text: "" }`.
- **Structure:** text only is `text/plain`; HTML only is `text/html`; both is `multipart/alternative` (text first); inline attachments wrap the HTML in `multipart/related`, each with a `Content-ID`; other attachments wrap everything in `multipart/mixed`.
- **Bodies are never sent raw:** text parts are `quoted-printable`, attachments `base64`. So no body line can start with a dot, exceed the line limit or carry a bare line break; the wave 1 hand-off on dot-stuffing is met by construction.
- The boundary seed is the message id, which `deliver`'s layers make from random bytes. An encoded message over 25 MiB is `TooLarge`.
- `Delivery.File(dir)` writes `<dir>/<wall nanoseconds>-<8 random hex digits>.eml`, creating the folder, with the id `<16 random hex digits@<the From domain>>`. `Delivery.Log` logs one `Info` summary. `Delivery.Null` does nothing.
- `deliver(message)` calls `Delivery.deliver` and logs `vein.mail.deliver` with `to_count`, `subject`, `transport` and `outcome`. No address is logged.

- [ ] **Step 1: Write the failing address and encode tests**

```blood
test "an address reads with or without a name" {
    assert Address.parse("a@b.example")?.email == "a@b.example"
    assert Address.parse("Ada Lovelace <ada@b.example>")?.name == "Ada Lovelace"
    assert Address.parse("\"Lovelace, Ada\" <ada@b.example>")?.name == "Lovelace, Ada"
    for bad in ["", "a", "a@", "@b", "a@b@c", "a b@c.example", "a@b.example\r\nBcc: x@y.example", "<a@b.example", "a@b.example, c@d.example"] {
        assert (try Address.parse(bad)).err() is .Some(.BadAddress { .. })
    }
}
test "a subject cannot start a header" {
    let bytes = message(subject: "Hi\r\nBcc: spy@evil.example").encode("<id@b.example>", date)?
    assert !text_of(bytes).contains("\r\nBcc:")
}
test "a hand-built address with a line break is refused" { ... Address { email: "a@b.example\r\nBcc: x@y" } as recipient → .Some(.BadAddress { .. }) ... }
test "blind copies are never written" { ... bcc set → the bytes have no "Bcc" and no bcc address ... }
test "text and html travel as alternatives, text first" { ... parse_entity(bytes): multipart/alternative with two leaves in that order ... }
test "an attachment wraps the message as mixed and round-trips its bytes" { ... a 3-byte attachment [0, 255, 46] comes back equal ... }
test "a body line of a single dot is not sent raw" { ... text ".\r\n.\r\n" → no line of the encoded bytes is exactly "." ... }
test "a message with no recipient, or past the size limit, is refused" { ... }
test "non-ascii names and subjects are encoded words" { ... subject "Olá" → the Subject line contains "=?UTF-8?B?" ... }
```

Run: `blood test pkg/vein/mail/`. Expected: FAIL.

- [ ] **Step 2: Implement `address.blood`, `encode.blood`, `Message.with_html`; run until Step 1 passes**

- [ ] **Step 3: Deliveries**

Failing tests first: `Delivery.File` under `std.sys.MemFs` writes one `.eml` that parses back to the message's subject; `deliver` logs one record on `vein.mail.deliver` with `to_count` 2 and neither address; a failing delivery logs `outcome` `failed` and passes the error on; `Delivery.Memory` keeps what was sent (existing test stays). Then implement.

- [ ] **Step 4: Property and fuzz**

- Property (`seed: 28, trials: 200`): for any subject, names and text body, `parse_entity(encode(m))` gives back the same subject (after `decode_words`) and body, and the bytes have no header line the message did not ask for.
- `fuzz: Address.parse never traps`; `fuzz: encode never traps on arbitrary field text and never writes a bare CR or LF in a header`.

- [ ] **Step 5: Mutation checks and gates**

Remove the address check inside `encode` (the hand-built address test fails); remove the `Bcc` skip. Record both. Run gates 1 to 7. Expected: all pass; no `// pending: WP-28` remains.

```sh
git add -- pkg/vein/mail/message.blood pkg/vein/mail/delivery.blood pkg/vein/mail/address.blood pkg/vein/mail/encode.blood pkg/vein/mail/address_tests.blood pkg/vein/mail/encode_tests.blood pkg/vein/mail/delivery_tests.blood pkg/vein/mail/fuzz_tests.blood plans/wp/WP-28.md
git commit -m "feat(vein.mail): addresses, message encoding and the file, log and null deliveries (WP-28)"
```

---
