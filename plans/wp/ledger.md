# Ledger — rulings and findings per work package

## Lead

- 2026-12-24: Wave 0 started on Blood 0.0.22.

## WP-02 (Task 6: inflect, crypto, html, mime, dom, zone)

- Ruling vein.html: `impl Hole for view str` refused with internal_error ("impl target has no store name") — no `view str` impl; the `str` impl already accepts a `view str` hole (pinned by the test "every listed hole type renders as element text") — cost if wrong: a later toolchain that stops coercing `view str` to `str` for a trait-bound hole breaks templates that pass `m.as_str()`; WP-12 re-probes.
- Ruling vein.crypto: `MasterKey { priv bytes: std.crypto.Secret }` refused with type_argument (`Secret<T>` takes 1 type argument) — `MasterKey { priv bytes: std.crypto.Secret<[u8; 32]> }` — cost: none beyond the spelling.
- Finding vein.crypto: `MasterKey` compiles as a plain `struct` but is linear through its `Secret` field (a generic `<T>` refuses it with type_argument / `Discard`). "Wiped on drop" therefore means "consumed explicitly": WP-11 must add a consuming call (and `Keys.Live(move secrets: Vec<MasterKey>)` must take linear elements). Contracts 4 says so now.
- Finding vein.crypto, vein.zone: `shareable` on `Keys`, `Zone` and `Zones` compiles on 0.0.22 (kept; S11 still studies it).
- Lint vein.crypto, vein.html, vein.mime, vein.dom: `unmarked_copy` advice — `@derive(Copy)` added to `vein.crypto.Error`, `vein.crypto.SignOptions`, `vein.html.Issue`, `vein.mime.Error`, `vein.mime.Limits`, `vein.dom.Error`, `vein.dom.Limits`; contracts 4 to 7 updated.
- Lint (workspace): `unused_needs` and `unused_fails` added to `allow` in `blood-lint.json`, because a pending body (`assert false` and a value) reaches none of its written `needs` and raises none of its `fails`. Remove both when `pending` reaches 0.
- Test seam (vein.crypto): no `Keys` layer exists until WP-11, so `contract_tests.blood` holds a test-only `priv layer Keys.Unwired` whose operations trap, only so the seam test can name `sign`, `verify`, `encrypt`, `decrypt`, `token` and the `Keys` operations inside a `provide`. The test never calls one. Delete it when WP-11 lands `Keys.Fixed`.
