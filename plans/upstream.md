# Upstream friction (ready-to-file reports for the owner)

Entry format: title, Blood version, minimal reproduction, what Vein did instead.

## A layer does not resolve a method defined in another file (WP-11)

- Blood 0.0.22.
- Reproduction: in one package, `priv struct R { priv v: Vec<u64> }` and
  `priv fn R.make() -> R { R { v: [] } }` in `a.blood`; in `b.blood`,
  `priv shareable service S { fn n() -> u64 }` and
  `priv layer S.L: S { let r: R = R.make() fn n() -> u64 { r.v.len() } }`. `blood check` refuses
  the layer: `trait_impl: no trait impl providing 'make' for 'R'`. A method call in an op body
  (`r.size()` with `R.size` in `a.blood`) is refused the same way (`dot_call: no method`). Both
  check when the method lives in `b.blood`, and a free function in `a.blood` checks from `b.blood`.
  When the `let` step's call is refused, a `move` constructor parameter of the layer is also
  reported as `layer_service_mismatch` (not `Shareable` and `Portable`), which is a cascade.
- Vein: `vein.crypto` writes the key ring's operations as free functions (`key_ring`,
  `ring_mac`, `ring_open`, ...) and the password costs as `live_cost()` / `fixed_cost()`.

## Tape-taking tests cannot run under the allocator checks (WP-11)

- Blood 0.0.22.
- Reproduction: a test `test "fuzz: x" (seed: u64, mut t: std.Tape) { ... }` run with
  `BLOOD_RT_SCRUB=1 BLOOD_RT_NOCACHE=1 blood test --release <dir>` (also with `--engine native`)
  is refused: `allocator checks require native execution`; tape tests run on the VM engine.
- Vein: gate 5 runs every other test of the package under the checks (including the property
  test, which drives the same decoders with 300 trials); the `fuzz:` tests run under gate 4.
