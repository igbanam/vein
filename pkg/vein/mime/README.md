# vein.mime

## Purpose

MIME for Vein: `multipart/form-data` bodies, mail entities (parsed and encoded), RFC 2047 encoded
words, quoted-printable and content-type sniffing from leading bytes. Uploads, outgoing mail,
inbound mail and stored files all read through it. The contract is section 6 of
`docs/design/2026-12-24-vein-contracts.md`.

## Seams

- `Limits { max_bytes = 16 MiB, max_parts = 256, max_depth = 8, max_header_bytes = 8,192 }`.
- `boundary_of(content_type)`, `parse_multipart(body, boundary, limits)` → `Vec<Part>`;
  `Part.header`, `Part.disposition` (`Disposition { kind, name, filename }`).
- `parse_entity(bytes, limits)` → `Entity { headers, content }`, with `Content.Leaf { body }` or
  `Content.Multipart { subtype, parts }`; `Entity.encode_into(entity, boundary_seed, out)`.
- `encode_word`, `decode_words`, `quoted_printable_encode_into`, `quoted_printable_decode`.
- `sniff(bytes) -> Option<str>`: a content type from the leading bytes.
- `Error`: `TooLarge`, `TooManyParts`, `TooDeep`, `BadBoundary`, `BadHeader`, `BadEncoding`,
  `Truncated`.

## Guarantees

- Every parser takes explicit limits and fails with an `Error` past them; none traps on its
  input (each has a `fuzz:` test and a large-input test).
- `sniff` judges bytes only, never a declared type or a file name; `vein.storage` keeps the type
  it answers.

## Limits

- The default header block is 8 KiB. Inbound mail passes larger limits (`vein.mailbox.Config`
  uses 256 KiB of headers and 25 MiB of message).
- A part's body is a span of the input: the whole body is in memory while it is parsed.
