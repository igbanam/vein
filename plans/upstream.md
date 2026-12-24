# Upstream friction (ready-to-file reports for the owner)

Entry format: title, Blood version, minimal reproduction, what Vein did instead.

## A `std.Tape` test is refused under allocator checks, even with `--engine native`

- Blood 0.0.22.
- Reproduction: any `test "fuzz: ..." (seed: u64, mut t: std.Tape) { ... }`, then
  `BLOOD_RT_SCRUB=1 BLOOD_RT_NOCACHE=1 blood test --release --engine native -k fuzz <folder>`:
  `refused ...: allocator checks require native execution` (`pkg/vein/html/fuzz_tests.blood`).
- Vein: gate 5 reports the tape test as refused by the runner; it runs under gate 4
  (`--fuzz 60s`, VM) and under gate 1. The other tests of the package pass gate 5.
