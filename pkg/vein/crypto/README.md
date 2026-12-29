# vein.crypto

**The primitives under this package are unaudited.** They are Blood's own pure-Blood
`std.crypto` (AES-256-GCM, HMAC-SHA-256, HKDF-SHA-256, Argon2id), which upstream labels
unaudited, behind one seam so that an audited backend can replace them in one layer (design 9.3,
D2, R3). Terminate production HTTPS at a reverse proxy you run.

## Purpose

The one cryptographic seam of Vein. Every keyed operation, every secret comparison and every
piece of security-relevant randomness in Vein and in generated apps goes through it: signed and
encrypted messages, sealed bytes, password hashes, random tokens. The contract is section 4 of
`docs/design/2026-12-24-vein-contracts.md`.

## Seams

- `MasterKey`: 32 bytes of key material, not `Show`. `MasterKey.from_hex`, `MasterKey.generate`,
  `MasterKey.from_secret` (HKDF-SHA-256 extract of a secret of at least 32 bytes, salt
  `vein.crypto/v1/secret`; shorter fails `WeakSecret`), `MasterKey.seal` and `MasterKey.open`
  (the kernel's credentials file, before any `Keys` layer exists), `MasterKey.wipe`.
- The service `Keys`: `mac`, `mac_with`, `mac_matches`, `seal`, `open`, `password_hash`,
  `password_verify`, `random`. Layers: `Keys.Live(secrets)` (production; `secrets[0]` signs and
  seals, every entry verifies and opens) and `Keys.Fixed` (deterministic keys and nonces, for
  tests only).
- Messages: `sign` and `verify` (`v1.<payload>.<mac>`, readable by anyone who holds the text),
  `encrypt` and `decrypt` (`v1.<sealed body>`, hidden and authenticated), each bound to a
  `purpose`, with an optional expiry (`SignOptions.expires_at`).
- `token(bytes = 32)`: a random URL-safe token; `secure_eq(a, b)`: comparison without an early
  exit.
- `Error`: `BadSignature`, `Expired`, `WrongPurpose`, `Malformed`, `WeakSecret`.

## Guarantees

- A message made for one purpose is refused for another (`WrongPurpose`); a purpose is part of
  what is authenticated. Purposes inside Vein are program constants starting `vein.`.
- Key rotation: put the new key first in `Keys.Live`'s list and keep the old one; `verify`,
  `decrypt`, `open` and `mac_matches` accept any entry, `sign`, `encrypt`, `seal` and `mac` use
  the first only. `mac_matches` compares every entry in constant time whatever an earlier
  comparison answered.
- `verify` and `decrypt` answer `Expired` from the expiry instant on, and whenever the clock
  reads before the Unix epoch (a clock that cannot be right fails closed).
- Sealed bytes are `0x01`, a 12-byte nonce, the AES-256-GCM ciphertext and its 16-byte tag; each
  purpose has its own subkey (HKDF-SHA-256 expand).
- `password_verify` refuses, without hashing, a stored hash that asks for more than 256 MiB, 10
  passes or 4 lanes, or has a digest under 16 bytes or a salt under 8: a planted hash cannot make
  one login allocate gigabytes. New hashes use OWASP's first Argon2id cost (19 MiB, 2 passes, 1
  lane). A password over 4,096 bytes is hashed as a prefixed SHA-256 of itself.
- Nonces, salts and `random` come from the OS random source (`std.sys.Random`); a failed read
  traps rather than return weak bytes. `token` clamps its entropy to 16 to 1,024 bytes.
- `MasterKey` is linear through its secret: it is wiped by `wipe` or when moved into `Keys.Live`
  (the layer derives its ring and wipes the master keys as it is built).

## Limits

- **Unaudited primitives** (above).
- The ring `Keys.Live` keeps (one 32-byte HKDF extract per key) and the per-call subkeys are
  plain bytes for the layer's life and are not wiped when it ends.
- A message is at most 1 MiB of text: a payload of at most 786,372 bytes signs and 786,376
  encrypts; longer is `Malformed`.
- `password_verify` answers unreadable hash text at once, without hashing: a caller must make
  the unknown-user path cost the same (verify against a dummy hash) so timing does not tell which
  accounts exist. The generated authentication does.
- Random nonces under one key: after very many seals under one key a repeated nonce stops being
  negligible; rotate keys well before that.
- `Keys.Fixed` is deterministic and must never be provided outside tests: `vein check` flags it
  in app code outside `*_tests.blood` and the app root's `bench.blood`.
- A signed message cannot be revoked before its expiry except by rotating the key out of the
  ring.
