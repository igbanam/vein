# WP-19 brief: Task 12: `vein.cache` (WP-19)

Branch `w1/wp-19-cache`, worktree `../blood-rails.worktrees/wp-19-cache`, cut from `wave-1` (trunk `wave-1`, prefix `w1`). Merged into `wave-1` with `--no-ff` by the lead.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (wave 1 conventions at the end of its rules).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 6.3, 7, 11.3, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 14.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 1.
5. Your note `plans/wp/WP-19.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from input; every parser has limits, a property test and a fuzz test; keyed cryptography only in `vein.crypto`; no package README; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

**Files:**
- Modify: `pkg/vein/cache/typed.blood`
- Create: `pkg/vein/cache/memory.blood` (`Store.Memory`)
- Test: `pkg/vein/cache/memory_tests.blood`, `typed_tests.blood`

**Interfaces:**
- Consumes: `cache.Cache<K, V>` (`new(config) fails { Error }`, `get_at`, `put_at`, `put_with_ttl`, `remove_at`, `clear`, `with_get_mut_at`), `cache.Config { max_entries, ... }`; `std.sys.Clock.now() -> u64` (monotonic nanoseconds); `std.sync.Shared.new_mutex`; `bind.Pack` (`pack(x, mut out)`, `unpack(bytes, mut r)`).
- Produces: `pub layer Store.Memory(config: Config): Store needs { std.sys.Clock }`; `fetch`, `read_as`, `write_as`. Private: `priv fn stored_key(config: Config, key: str) -> str`. WP-22, WP-23 and WP-25 use them; WP-36 writes the other two layers against the same behaviour.

**Decisions:**
- `Store.Memory` holds `std.sync.Shared<std.sync.Mutex<cache.Cache<str, Vec<u8>>>>` in a `let` step. `config.max_entries` of 0 is treated as 1. Every key is stored as `stored_key(config, key)`, a private pure function that answers `config.key_prefix + key`; a memory store is never shared, so the prefix is pinned on that function and WP-36 pins it for the shared stores.
- Expiry uses the monotonic clock (`std.sys.Clock.now()`), never the wall clock. A `ttl` of `None` never expires; a `ttl` of zero or less is not stored.
- `increment` reads, adds and writes under one lock. The value is stored as decimal text, so `read` after `increment` answers the digits. A missing, expired or non-numeric value counts as 0. The sum saturates at the `i64` limits. `ttl` applies only when the call creates the key; an existing key keeps its expiry.
- `remove` answers whether a live entry was removed. `clear` empties this store.
- `fetch`: a hit that unpacks answers it and does not call `compute`; a miss, or bytes that do not unpack as `T`, calls `compute` once, writes the packed answer for `ttl` and returns it. A `compute` that fails writes nothing and the failure passes through.
- Guarantee, in the `///` comment on `fetch`: it is not single-flight. Two tasks that miss the same key at once both compute, and the later write stays.
- The packed form is one version byte `0x01` followed by `bind.Pack`'s bytes; another first byte reads as a miss.

- [ ] **Step 1: Write the failing store tests**

```blood
test "a written value reads back until it is removed" {
    provide { std.sys.Clock.Test, Store.Memory(Config {}) } {
        Store.write("k", std.bytes.of_str("v"), .None)
        assert Store.read("k") == .Some(std.bytes.of_str("v"))
        assert Store.remove("k") == true
        assert Store.remove("k") == false
        assert Store.read("k") is .None
    }
}
test "a value expires when its time has passed on the test clock" {
    provide { std.sys.Clock.Test, Store.Memory(Config {}) } {
        Store.write("k", std.bytes.of_str("v"), .Some(std.time.seconds(10)))
        std.sys.Clock.TestControl.advance(std.time.nanos(9_999_999_999))
        assert Store.read("k") is .Some(_)
        std.sys.Clock.TestControl.advance(std.time.nanos(1))
        assert Store.read("k") is .None
    }
}
test "a counter starts at its first step and adds after that" {
    provide { std.sys.Clock.Test, Store.Memory(Config {}) } {
        assert Store.increment("n", 5, .None) == 5
        assert Store.increment("n", -2, .None) == 3
        assert Store.read("n") == .Some(std.bytes.of_str("3"))
    }
}
test "a counter keeps the expiry it was created with" {
    // increment with ttl 10 s; advance 6 s; increment with ttl 10 s again; advance 5 s; read is None and increment answers its step
}
test "a counter over text that is not a number starts again" { ... write "abc"; increment 1 → 1 ... }
test "a counter stops at the largest number instead of trapping" { ... increment(i64.MAX) then increment(1) == i64.MAX ... }
test "the oldest entry leaves when the store is full" { ... Config { max_entries: 2 }; write a, b, c; a is gone ... }
test "a key is stored under the configured prefix" {
    assert stored_key(Config { key_prefix: "blog:" }, "k") == "blog:k"
    assert stored_key(Config {}, "k") == "k"
}
test "clear empties the store" { ... }
```

Run: `blood test pkg/vein/cache/memory_tests.blood`. Expected: FAIL (`Store.Memory` is unbound). Implement `memory.blood`; run until PASS.

- [ ] **Step 2: Write the failing typed tests**

```blood
test "a miss computes once and a hit does not compute" {
    provide { std.sys.Clock.Test, Store.Memory(Config {}) } {
        let calls: u64 = 0
        let a: u64 = fetch("answer", .None) { => calls = calls + 1; 42 }
        let b: u64 = fetch("answer", .None) { => calls = calls + 1; 42 }
        assert a == 42
        assert b == 42
        assert calls == 1
    }
}
test "a failing compute stores nothing and passes its failure on" { ... then a second fetch computes ... }
test "bytes that are not the wanted type read as a miss" {
    // write_as("k", "text"); read_as<u64>("k") may unpack garbage or miss: pin with raw bytes instead:
    // Store.write("k", [9, 9, 9], .None); read_as<u64>("k") is .None; fetch<u64>("k", ...) computes
}
test "a typed value round-trips" { ... write_as then read_as for u64, str and a @derive(bind.Pack) struct ... }
```

Run, expect FAIL, implement `typed.blood`, run until PASS.

- [ ] **Step 3: Gates and commit**

Run gates 1, 2, 3 and 6 on `pkg/vein/cache/` (the adapter folders `db/` and `redis/` are not this task's). Expected: all pass; no `// pending: WP-19` remains. Report the `cache` symbols used under "Upstream symbols".

```sh
git add -- pkg/vein/cache/memory.blood pkg/vein/cache/typed.blood pkg/vein/cache/memory_tests.blood pkg/vein/cache/typed_tests.blood pkg/vein/cache/contract_tests.blood plans/wp/WP-19.md
git commit -m "feat(vein.cache): memory store with expiry and atomic counters; typed fetch (WP-19)"
```
