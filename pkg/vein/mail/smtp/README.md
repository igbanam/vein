# vein.mail.smtp

## Purpose

SMTP delivery for `vein.mail`: the production transport of generated mailers. The contract is
section 17 of `docs/design/2026-12-24-vein-contracts.md`.

## Seams

- `pub layer vein.mail.smtp.Delivery(config: vein.mail.smtp.Config): vein.mail.Delivery`, needing
  `std.sys.Net`, `std.sys.Dns`, `std.sys.Poll`, `std.sys.Clock`, `std.sys.Random` and
  `std.sys.TlsRoots`.
- `Config { host, port = 587, implicit_tls = false, username = "", password: std.Redacted<str>,
  timeout = 30 s }`. A generated app reads `mail.smtp.host`, `mail.smtp.port`,
  `mail.smtp.implicit_tls` (port 465 turns it on), `mail.smtp.username` and `mail.smtp.password`
  through `vein.Secrets`.

## Guarantees

- One connection per message.
- **TLS is required** unless the host is `localhost`, `127.0.0.1` or `::1`: with `implicit_tls`
  the connection is secured before the greeting; otherwise the server must offer STARTTLS, and
  everything it said before the upgrade is forgotten. A server that does not offer or refuses
  STARTTLS gets nothing more and the delivery fails `Transport`. The certificate is verified for
  the host against the system trust roots; a host that is not loopback must be a DNS name.
- Credentials are sent only when `username` is set and only on a secure wire (or to a loopback
  host): `AUTH PLAIN` when offered, else `AUTH LOGIN`, else `Transport`. A username or password
  holding NUL, CR or LF fails before anything is sent.
- Each address of `to`, `cc` and `bcc` is named once in the envelope; blind copies never appear in
  the message. A message larger than the server's `SIZE` is `TooLarge` before it is offered.
- A 4xx reply is `Rejected { code }` and transient (retry later); 5xx is permanent. A step past
  `timeout` is `Timeout`; the reply to the final `.` may take up to ten minutes. Errors carry a
  reply code at most: nothing the server says, no address and no credential.

## Limits

- A loopback server that offers STARTTLS is not upgraded, so credentials sent to it travel in the
  clear.
- Run against a real server (`mailpit` on loopback) in plain SMTP only: **a successful STARTTLS
  upgrade and implicit TLS have never been run against a real server**; they are held by scripted
  tests only.
- The TLS is Blood's pure-Blood `tls`, unaudited.
- Name resolution is outside `timeout`.
- In production with no `mail.smtp.host`, or a port that is not 1 to 65535, a generated app's
  delivery is logged at `Error` and fails; the job stays in `jobs failed`.
