# vein.mail

## Purpose

Outgoing mail for Vein apps: addresses, messages, RFC 5322 encoding (through `vein.mime`), and
the `Delivery` service with development and test transports. Production SMTP is the adapter
`vein.mail.smtp`. Generated mailers build a `Message` and deliver it, usually from a job. The
contract is section 17 of `docs/design/2026-12-24-vein-contracts.md`.

## Seams

- `Address { email, name }` and `Address.parse(text)` (`a@b.example`, `Name <a@b.example>`,
  `"Quoted, Name" <a@b.example>`).
- `Message { from, to, cc, bcc, reply_to, subject, text, html, attachments, headers }`,
  `Message.with_html(m, body: html.Html)`, `Message.encode(m, message_id, date)`; `Header`,
  `Attachment`.
- The service `Delivery` (`deliver`), with the layers `Delivery.File(dir)` (development: `.eml`
  files), `Delivery.Log` (logs, sends nothing), `Delivery.Null`, and `Delivery.Memory` with
  `Delivery.MemoryControl` (`sent`, `clear`) for tests.
- `deliver(message)`: delivers through `Delivery` and writes one record.
- `Error`: `BadAddress { text }`, `Rejected { code }`, `Transport`, `Timeout`, `TooLarge`.

## Guarantees

- `encode` checks every address as `Address.parse` does (a hand-built one is not trusted) and
  writes ASCII only, every line ending in CRLF, no line starting with `.` (a body line's dot is
  `=2E`), no line over 998 bytes (else `TooLarge`); more than 25 MiB is `TooLarge`. `Bcc` is never
  written. A custom header that would override one Vein writes, a routing header (`Received`,
  `Delivered-To`, `X-Original-To`, `Resent-*`, …), a bad name or a control byte in its value is
  skipped.
- `deliver` writes one `Info` record on `vein.mail.deliver` with `to_count`, `transport` and
  `outcome` (`delivered` or `failed`): no subject and no address.
- `Delivery.File` never overwrites a file (each name is new).
- Markup reaches a message through `with_html`, which takes `html.Html`; `vein check` flags an
  `html` field set by hand on a `Message` outside `vein.*`.

## Limits

- **A mail sent through the job queue holds attachments up to about 250 KiB in all.** A queued
  message is its JSON, an attachment's bytes up to four bytes of JSON each, and `enqueue` refuses
  a payload over one mebibyte (`Encoding`; a 300 KiB file fails). Call `deliver` directly for
  larger ones.
- `Delivery.File` writes with the process's umask, so its files may be readable by other users of
  the machine: development only.
- **`Delivery.Log` writes the subject into the log** (cut to 200 characters) with the counts. A
  subject can hold personal data (a name, an order, a reset notice), and a log is kept and shipped
  where mail is not: use it in development only, never in production.
- The multipart boundaries are drawn from the message id: pass a fresh random one per message
  (the layers here and `vein.mail.smtp` do).
- `Message.html` is `Option<str>` (a message is stored as JSON on the queue); `vein check` does
  not see a `.{ … }` literal whose type is only inferred.

## Personal data

Messages hold addresses, names and whatever the app writes. Vein keeps none of them itself:
`Delivery.Memory` holds messages for the test's `provide` only, and `Delivery.File` writes them
into the development folder you name (delete it by hand). A message queued as a job is a row of
`vein_jobs` until its job finishes; a job that fails stays in the failed set until
`jobs.failed_retention_days` (30 by default) passes (see `vein.job`). `deliver`'s record holds no
address or subject; `Delivery.Log`'s record holds the subject (no address), so it lives as long as
the log does: development only.
