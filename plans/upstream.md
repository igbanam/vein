# Upstream friction (ready-to-file reports for the owner)

Entry format: title, Blood version, minimal reproduction, what Vein did instead.

## Tape-driven tests cannot run under allocator checks

- Blood 0.0.22.
- Reproduction: a test `test "fuzz: x" (seed: u64, mut t: std.Tape) { assert t.bool() || true }`,
  then `BLOOD_RT_SCRUB=1 BLOOD_RT_NOCACHE=1 blood test --release <dir>` (with or without
  `--engine native`): the test is refused, "allocator checks require native execution".
- What Vein did instead: gate 5 runs every other test of the package under the memory checks; the
  `fuzz:` tests run under gate 4 (`--fuzz 60s`) on the VM only. Found in WP-14a (`vein.dom`).
