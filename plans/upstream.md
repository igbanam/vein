# Upstream friction (ready-to-file reports for the owner)

Entry format: title, Blood version, minimal reproduction, what Vein did instead.

## A `std.Tape` test is refused under allocator checks, even with `--engine native`

- Blood 0.0.22.
- Reproduction: any `test "fuzz: ..." (seed: u64, mut t: std.Tape) { ... }`, then
  `BLOOD_RT_SCRUB=1 BLOOD_RT_NOCACHE=1 blood test --release --engine native -k fuzz <folder>`:
  `refused ...: allocator checks require native execution` (`pkg/vein/html/fuzz_tests.blood`).
- Vein: gate 5 reports the tape test as refused by the runner; it runs under gate 4
  (`--fuzz 60s`, VM) and under gate 1. The other tests of the package pass gate 5.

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

## Tape-driven tests cannot run under allocator checks

- Blood 0.0.22.
- Reproduction: a test `test "fuzz: x" (seed: u64, mut t: std.Tape) { assert t.bool() || true }`,
  then `BLOOD_RT_SCRUB=1 BLOOD_RT_NOCACHE=1 blood test --release <dir>` (with or without
  `--engine native`): the test is refused, "allocator checks require native execution".
- What Vein did instead: gate 5 runs every other test of the package under the memory checks; the
  `fuzz:` tests run under gate 4 (`--fuzz 60s`) on the VM only. Found in WP-14a (`vein.dom`).

## A tape-taking test cannot provide `std.sys.MemFs` (WP-15)

- Blood 0.0.22.
- Reproduction: `test "fuzz: x" (seed: u64, mut t: std.Tape) { provide { std.sys.MemFs } {
  std.sys.Fs.make_dir_all("/l")? } }`, then `blood test <dir>` (also with `--engine native`, and
  under `--fuzz 5s`): the test is refused, "host effects require native execution"; tape tests
  run on the VM engine, which refuses the in-memory file system as a host effect.
- Vein: `vein.i18n`'s locale-file fuzz test drives the parser and flattener `Tables.load_dir`
  runs on each file's text (`load_text`) directly; a non-tape test takes 23 fixed hostile texts
  through `std.sys.MemFs` and `load_dir` itself.
