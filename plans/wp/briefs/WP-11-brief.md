# WP-11 brief: Task 3: `vein.crypto` (WP-11)

Branch `w1/wp-11-crypto`, worktree `../blood-rails.worktrees/wp-11-crypto`, cut from `wave-1` (trunk `wave-1`, prefix `w1`). Merged into `wave-1` with `--no-ff` by the lead.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (wave 1 conventions at the end of its rules).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.3, 11.3, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 4.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 1.
5. Your note `plans/wp/WP-11.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |
| P55 | `vein.crypto.Keys` gains `fn mac_matches(purpose: str, data: [u8], tag: [u8]) -> bool`: constant time, true when `tag` is the MAC of `data` under any entry of the rotation list. | `mac` answers under the first secret only, so `verify` could not accept a token signed before a rotation. | One more operation on every `Keys` layer. |
| P56 | `vein.crypto.MasterKey.wipe(move k: MasterKey)` is the consuming call contracts 4 promised. `Keys.Live` keeps its frozen signature and moves its secrets into a plain derived ring in its first `let` step. | Probed on 0.0.22: a `shareable` layer whose state is `Vec<MasterKey>` is refused (`layer_service_mismatch`: not `Shareable` and `Portable`); the `let` form checks and runs. | None; the signature is unchanged. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from input; every parser has limits, a property test and a fuzz test; keyed cryptography only in `vein.crypto`; no package README; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

**Files:**
- Modify: `pkg/vein/crypto/master_key.blood`, `messages.blood`, `contract_tests.blood` (delete `Keys.Unwired`; the seam test provides `Keys.Fixed`)
- Create: `pkg/vein/crypto/ring.blood` (`priv struct KeyRing` and subkey derivation), `live.blood` (`Keys.Live`), `fixed.blood` (`Keys.Fixed`), `password.blood` (the Argon2id hash text), `codec.blood` (URL-safe base64 without padding, strict decode)
- Test: `pkg/vein/crypto/master_key_tests.blood`, `keys_tests.blood`, `messages_tests.blood`, `password_tests.blood`, `conformance/vectors_tests.blood`

**Interfaces:**
- Consumes: `std.crypto.hkdf_sha256_extract(salt, ikm) -> [u8; 32]`, `hkdf_sha256_expand(prk, info, len) -> Vec<u8> fails { HkdfError }`, `hmac_sha256(key, data) -> [u8; 32]`, `ct_eq(a, b) -> bool`, `aes_gcm_seal(key, nonce, aad, plain, mut out) fails { AeadError }`, `aes_gcm_open(key, nonce, aad, sealed, mut out) fails { AeadError }`, `argon2id(password, salt, mem_kib, iterations, parallelism, out_len) -> Vec<u8> fails { Argon2Error }`, `Secret.new`, `Secret.with_bytes`, `Secret.wipe`; `std.sys.Random.bytes(n) -> Vec<u8> fails { std.os.Errno }`; `std.sys.Clock.wall() -> std.time.Timestamp`.
- Produces: contracts 4 complete: `MasterKey.from_hex`, `generate`, `from_secret`, `seal`, `open`, `wipe`; `pub layer Keys.Live(move secrets: Vec<MasterKey>): Keys needs { std.sys.Random }`; `pub layer Keys.Fixed: Keys`; `sign`, `verify`, `encrypt`, `decrypt`, `token`, `secure_eq`. Task 10 calls the `MasterKey` functions; wave 2 provides `Keys.Fixed` in tests.

**Decisions (the formats are the contract of this package; pin each with a test):**
- Subkeys: `prk = hkdf_sha256_extract("vein.crypto/v1", master)`; the MAC key for a purpose is `hkdf_sha256_expand(prk, "mac/" + purpose, 32)`, the sealing key `hkdf_sha256_expand(prk, "seal/" + purpose, 32)`.
- `KeyRing` holds one `prk` per secret as plain bytes. `Keys.Live`'s first step is `let ring: KeyRing = KeyRing.of(secrets)`, which drains the vector with `Vec.drain_with` and wipes each master key (P56). An empty list is a programming error: `KeyRing.of` traps on it with `assert`.
- `seal` output: byte `0x01`, a 12-byte nonce, then ciphertext and 16-byte tag. `Keys.Live` draws the nonce from `std.sys.Random`. `open` answers `Malformed` for input shorter than 29 bytes or another first byte, tries each ring entry in order, and answers `BadSignature` when none opens.
- `mac` uses the first ring entry. `mac_matches` compares against every entry with `std.crypto.ct_eq` and does not stop at the first match.
- `MasterKey.seal` and `open` use the same format and derivation with one key and an empty `aad`.
- `MasterKey.from_hex`: exactly 64 hex digits, else `Malformed`. `from_secret`: fewer than 32 bytes is `WeakSecret`; the key is `hkdf_sha256_extract("vein.crypto/v1/secret", secret)`.
- A signed token is `"v1." + b64(body) + "." + b64(mac)`, where `body` is the first 8 bytes of `sha256(purpose)`, then `expires_at` in nanoseconds as 8 big-endian bytes (0 for none), then the payload; `mac = Keys.mac("vein.crypto.sign", "v1." + b64(body))`. `b64` is URL-safe base64 without padding.
- An encrypted token is `"v1." + b64(Keys.seal("vein.crypto.encrypt", body, []))` with the same `body`.
- `verify` and `decrypt` check in this order: shape, version and canonical base64 (`Malformed`; a segment with `=`, `+`, `/`, white space or non-zero trailing bits is not canonical); the MAC or the seal (`BadSignature`); the purpose tag (`WrongPurpose`); expiry (`Expired` when `now >= expires_at`).
- `token(bytes)` is `b64(Keys.random(min(bytes, 1024)))`. `secure_eq` is `std.crypto.ct_eq`.
- Passwords: `"$argon2id$v=19$m=19456,t=2,p=1$" + b64std_nopad(salt) + "$" + b64std_nopad(hash)`, 16-byte random salt, 32-byte hash. `password_verify` reads the parameters from the text, refuses `m > 262144`, `t > 10` or `p > 4` (answers `false`), and compares in constant time. Any text it cannot parse answers `false`.
- `Keys.Fixed`: master key 32 bytes of `0x2a`; nonce is the first 12 bytes of `hmac_sha256(sealing key, plain + aad)`; `random(n)` is bytes `0, 1, 2, ...` modulo 256; passwords use `m=64, t=1, p=1` and a 16-byte zero salt.
- A failed read of the OS random source in `Keys.Live` or `MasterKey.generate`, and an `AeadError` or `Argon2Error` from input this package built itself, trap (`assert false`): the package never returns weak bytes. Input is bounded first so a caller's data cannot reach the trap: `password_hash` and `password_verify` treat a password longer than 4096 bytes as its `sha256` digest.

- [ ] **Step 1: Write the failing known-answer tests**

```blood
// conformance/vectors_tests.blood — RFC 4231 test cases 1 and 2, through the seam
test "a caller-keyed mac matches RFC 4231" {
    provide { Keys.Fixed } {
        let key1: Vec<u8> = []
        for i in 0..20 { key1.push(11) }
        assert hex(Keys.mac_with(key1, std.bytes.of_str("Hi There")))
            == "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7"
        assert hex(Keys.mac_with(std.bytes.of_str("Jefe"), std.bytes.of_str("what do ya want for nothing?")))
            == "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843"
    }
}
```

`hex` is a test-local helper. Add one golden test per format under `Keys.Fixed` (`sign("login", "hello")`, `encrypt("login", "hello")`, `Keys.seal("p", "hello", "")`, `Keys.password_hash("secret")`): run it once with a wrong expected string, copy the real value from the failure into the test, and note in the WP note that the value was recorded, not derived. A later change to a derivation or a format then fails these tests.

Run: `blood test pkg/vein/crypto/conformance/`
Expected: FAIL (`Keys.Fixed` is unbound).

- [ ] **Step 2: Implement `codec.blood`, `ring.blood`, `fixed.blood`, `live.blood`, `password.blood`; run until Step 1 passes**

- [ ] **Step 3: Write the failing behaviour tests**

```blood
test "a signed message verifies under its purpose" {
    provide { Keys.Fixed, std.sys.Clock.Fixed } {
        let token = sign("login", std.bytes.of_str("user-7"))
        assert token.starts_with("v1.")
        assert token.split(".").len() == 3
        assert verify("login", token)? == std.bytes.of_str("user-7")
    }
}
test "a message for another purpose is refused as the wrong purpose" {
    provide { Keys.Fixed, std.sys.Clock.Fixed } {
        let token = sign("login", std.bytes.of_str("user-7"))
        assert (try verify("reset", token)).err() is .Some(.WrongPurpose)
    }
}
test "one changed character is a bad signature" { ... flip the last payload character ... .Some(.BadSignature) }
test "a padded or non-canonical segment is malformed" {
    // append "=" to a segment; replace "-" with "+"; add a trailing space; drop a segment; use "v2."
    ... each .Some(.Malformed)
}
test "a message expires at its instant, not after it" {
    provide { Keys.Fixed, std.sys.Clock.Test } {
        let now = std.sys.Clock.wall()
        let at = std.time.add(now, std.time.seconds(60))?
        let token = sign("login", std.bytes.of_str("x"), SignOptions { expires_at: .Some(at) })
        std.sys.Clock.TestControl.advance(std.time.nanos(59_999_999_999))
        assert verify("login", token)? == std.bytes.of_str("x")
        std.sys.Clock.TestControl.advance(std.time.nanos(1))
        assert (try verify("login", token)).err() is .Some(.Expired)
    }
}
test "an encrypted message hides its payload and round-trips" { ... !token.contains("user-7"); decrypt == payload ... }
test "a rotated key still verifies and opens what the old key made" {
    // tokens and seals made under Keys.Live([old]); checked under Keys.Live([new, old]); refused under Keys.Live([new])
}
test "sealing twice gives different bytes under the live keys" { ... Keys.Live with std.sys.Random.Live ... }
test "opening under another purpose or other associated data fails" { ... .Some(.BadSignature) ... }
test "sealed bytes shorter than a header are malformed, not a trap" { for n in 0..29 ... .Some(.Malformed) }
test "a password hash verifies its password and no other" { ... }
test "a hash that asks for a gigabyte of memory is refused without hashing" {
    assert Keys.password_verify(std.bytes.of_str("x"), "$argon2id$v=19$m=1048576,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAA") == false
}
test "a master key reads from 64 hex digits and nothing else" { ... 63, 65, "zz.." → .Malformed ... }
test "a secret shorter than 32 bytes is too weak to be a key" { ... .WeakSecret ... }
test "a key seals and opens the credentials without a Keys layer" { ... MasterKey.seal / open round trip, wrong purpose → .BadSignature; each key ends with k.wipe() ... }
```

Run: `blood test pkg/vein/crypto/`
Expected: FAIL on each.

- [ ] **Step 4: Implement `master_key.blood` and `messages.blood`; run until every test passes**

- [ ] **Step 5: Property and fuzz tests**

- Property (`verify.property(seed: 11, trials: 300)`): for any payload up to 256 bytes and any purpose up to 32 bytes, `verify(p, sign(p, x)) == x` and `decrypt(p, encrypt(p, x)) == x`; flipping any one bit of a token never verifies.
- `fuzz: verify and decrypt never trap on arbitrary text`; `fuzz: open never traps on arbitrary bytes`; `fuzz: password_verify never traps on arbitrary hash text`.

- [ ] **Step 6: Mutation checks (gate 7)**

One at a time, make each change, run the named test, see it fail, and restore: remove the MAC check in `verify` ("one changed character is a bad signature"); remove the purpose-tag comparison ("...refused as the wrong purpose"); change `>=` to `>` in the expiry check ("a message expires at its instant"); make `mac_matches` look only at the first ring entry ("a rotated key still verifies"); remove the canonical-base64 check ("a padded or non-canonical segment is malformed"); remove the parameter bounds in `password_verify`. Record each in the WP note as `guard, test, failed as expected`.

- [ ] **Step 7: Gates and commit**

Run gates 1 to 7. Expected: all pass; `pending: 0` for `pkg/vein/crypto`; `blood run vein_check.main` exits 0 (the keyed calls are inside `pkg/vein/crypto`).

```sh
git add -- pkg/vein/crypto plans/wp/WP-11.md
git commit -m "feat(vein.crypto): keys, rotation, signed and encrypted messages, password hashes (WP-11)"
```
