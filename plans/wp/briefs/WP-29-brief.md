# WP-29 brief: Task 14: `vein.mail.smtp` (WP-29)

Branch `w2/wp-29-smtp`, worktree `../vein.worktrees/wp-29-smtp`, cut from `wave-2a` (trunk `wave-2a`, prefix `w2`). Merged into `wave-2a` with `--no-ff` by the lead. Starts after Task 13 (WP-28) has merged into `wave-2a`.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (the wave 2a conventions at the end).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.11, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 17; section 1 for the dependency graph and test dependencies.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 2a.
5. The hand-offs on your STATUS row in `plans/STATUS.md`:
   - WP-29: vein.mail.smtp. Depends on WP-02.
6. Your note `plans/wp/WP-29.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |
| P71 | `vein.mail.smtp` talks through a private service `Wire` (`send`, `line`, `secure`); tests provide a scripted `Wire` layer. The real TCP and TLS layer is covered by a gate recorded as blocked (no SMTP server here). | `std.sys.Net` has only `Net.Live` on 0.0.22, and package tests open no port. | The transport is first exercised in wave 2b's acceptance run. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from request data; every parser of untrusted input has limits, a fuzz test and a large-input test; SQL values only as bound parameters; keyed cryptography only through `vein.crypto`; no secrets in errors or logs; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

### Task 14: `vein.mail.smtp` (WP-29)

Starts after Task 13 has merged.

**Files:**
- Create: `pkg/vein/mail/smtp/wire.blood` (the private `Wire` service and `Wire.Tcp`), `session.blood` (the conversation), `reply.blood` (reply parsing), `layer.blood` (`Delivery.Smtp`)
- Test: `pkg/vein/mail/smtp/session_tests.blood`, `reply_tests.blood`, `fuzz_tests.blood`

**Interfaces:**
- Consumes: `vein.mail.Message.encode`, `Delivery`, `Error`; `tls` and `tls.io` (client handshake, `std.sys.TlsRoots`); `std.sys.Net`, `Dns`, `Poll`, `Clock`, `Random`; `std.enc` base64.
- Produces: `pub layer vein.mail.Delivery.Smtp(config: vein.mail.smtp.Config): vein.mail.Delivery needs { std.sys.Net, std.sys.Dns, std.sys.Poll, std.sys.Clock, std.sys.Random, std.sys.TlsRoots }`, and inside the package:

```blood
priv service Wire {
    fn send(bytes: [u8]) fails { vein.mail.Error }
    fn line() -> str fails { vein.mail.Error }          // one reply line without its CRLF; Timeout or Transport
    fn secure(host: str) fails { vein.mail.Error }      // upgrade this connection to TLS, verifying `host`
    fn is_secure() -> bool
}
priv fn converse(config: Config, message: vein.mail.Message, message_id: str, date: std.time.Timestamp)
    needs { Wire } fails { vein.mail.Error }
```

**Decisions:**
- The conversation: read the greeting (220); `EHLO [127.0.0.1]`; read the extensions (`STARTTLS`, `AUTH` mechanisms, `SIZE`).
- **TLS is required** unless `config.host` is `localhost`, `127.0.0.1` or `::1`. With `implicit_tls` the connection is secured before the greeting. Otherwise the server must offer `STARTTLS`: send it, expect 220, `Wire.secure(config.host)`, and say `EHLO` again, forgetting everything the server said before. A server that does not offer it, or refuses it, ends the delivery with `Transport`. Nothing after this point is sent in the clear.
- **Credentials** are sent only when `username` is non-empty and the wire is secure (or the host is a loopback name): `AUTH PLAIN` when offered, else `AUTH LOGIN`, else `Transport`. A 535 is `Rejected { code: 535 }`.
- `MAIL FROM:<from>`, one `RCPT TO:<...>` for each distinct address in `to`, `cc` and `bcc`, `DATA`, the encoded message with CRLF line ends and a leading dot doubled on any line that starts with one, `.`, then `QUIT` (a failure of `QUIT` is ignored).
- A message larger than the server's `SIZE` is `TooLarge` before `MAIL FROM`.
- **Replies:** a reply is one or more lines `NNN-text` ending with `NNN text`. A line over 4,096 bytes, more than 100 lines, or a code that is not three digits is `Transport`. A 4xx or 5xx where success was expected is `Rejected { code }`; the doc says 4xx is transient.
- **Nothing the server says and nothing secret is put in an error or a log**: errors carry the code only.
- `Wire.Tcp` resolves the host, connects with `config.timeout`, and reads and writes with the same limit per step (`Timeout`). `Delivery.Smtp` provides it around `converse`, making the message id from 16 random bytes and the date from the clock.
- Gate "the real transport delivers to an SMTP server" is recorded as blocked: no server here, and package tests open no port.

- [ ] **Step 1: Write the failing conversation tests**

A test-only `priv layer Wire.Script(move steps: ...)` checks each line the client sends against the script and answers the scripted replies; it records whether `secure` was called and fails the test on a line the script did not expect:

```blood
test "a message is delivered over starttls with plain auth" {
    ... script: 220 / EHLO → 250-STARTTLS, 250 AUTH PLAIN LOGIN / STARTTLS → 220 / (secure) / EHLO → 250 AUTH PLAIN / AUTH PLAIN <b64> → 235 / MAIL FROM → 250 / RCPT TO ×2 → 250 / DATA → 354 / body, "." → 250 / QUIT → 221 ...
}
test "a server without starttls gets no message and no password" {
    ... 250 AUTH PLAIN only → .Some(.Transport); the script saw no AUTH and no MAIL FROM ...
}
test "a refused starttls ends the delivery" { ... STARTTLS → 454 → .Some(.Transport) ... }
test "what the server offered before tls is forgotten" { ... AUTH offered only before STARTTLS, none after → .Some(.Transport), no credentials sent ... }
test "login auth is used when plain is not offered" { ... }
test "a wrong password is rejected with its code" { ... .Some(.Rejected { code: 535 }) ... }
test "each recipient is named once, blind copies included" { ... to a, cc a, bcc b → RCPT TO twice ... }
test "a line starting with a dot is doubled" { ... }
test "a temporary and a permanent refusal carry their codes" { ... 451 after DATA; 550 after RCPT ... }
test "a message past the server's size is too large before it is offered" { ... SIZE 1000 ... }
test "a loopback host may be used without tls" { ... host "localhost" ... }
```

Run: `blood test pkg/vein/mail/smtp/`. Expected: FAIL.

- [ ] **Step 2: Implement `reply.blood` and `session.blood`; run until Step 1 passes**

- [ ] **Step 3: Implement `wire.blood` (`Wire.Tcp`) and `layer.blood`**

`blood check` must pass. Write one seam test that names `Delivery.Smtp` inside a `provide` without calling it.

- [ ] **Step 4: Fuzz and mutation checks**

- `fuzz: a reply of arbitrary bytes is parsed or refused, never a trap`; `fuzz: converse against a script of arbitrary replies never traps and never sends credentials on an insecure wire` (the script layer asserts `is_secure()` whenever it sees `AUTH`).
- Mutations: allow `AUTH` without TLS; keep the pre-TLS extension list; drop the dot doubling. Each must fail a named test. Record each.

- [ ] **Step 5: Gates and commit**

Run gates 1 to 7; report the real-transport gate as blocked. Expected: the rest pass.

```sh
git add -- pkg/vein/mail/smtp plans/wp/WP-29.md
git commit -m "feat(vein.mail.smtp): the SMTP conversation with required TLS and auth (WP-29)"
```

---
