# WP-16 brief: Task 9: `vein.zone` (WP-16)

Branch `w1/wp-16-zone`, worktree `../blood-rails.worktrees/wp-16-zone`, cut from `wave-1` (trunk `wave-1`, prefix `w1`). Merged into `wave-1` with `--no-ff` by the lead.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (wave 1 conventions at the end of its rules).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.5, 11.3, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 8.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 1.
5. Your note `plans/wp/WP-16.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |
| P59 | `vein.zone` gains `end_of_month(t)` and `load_or_utc(name) -> time.TimeZone needs { Zones, std.Log }`. `Zones.System` keeps `needs { std.sys.Fs }` and fails `DatabaseMissing`; the fall-back to UTC with a warning is `load_or_utc`. Design 9.5 is amended. | The contract has a `DatabaseMissing` error, so the layer must be able to answer it; the caller that wants the lenient behaviour asks for it by name. | A caller that wanted the silent fall-back calls `load_or_utc`. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from input; every parser has limits, a property test and a fuzz test; keyed cryptography only in `vein.crypto`; no package README; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

**Files:**
- Modify: `pkg/vein/zone/services.blood` (add `Zones.System`), `period.blood`, `local.blood`
- Test: `pkg/vein/zone/zones_tests.blood`, `period_tests.blood`, `local_tests.blood`, `fixture_tests.blood` (a TZif writer used only by tests)

**Interfaces:**
- Consumes: `time.load_system(name) -> TimeZone needs { std.sys.Fs } fails { TzError, std.sys.IoError }` (reads `/usr/share/zoneinfo/<name>`), `time.is_valid_zone_name(name) -> bool`, `TimeZone.parse(bytes)`, `TimeZone.utc()`, `TimeZone.fixed(offset_secs, abbrev)`, `TimeZone.date_time_at(tz, t)`, `TimeZone.resolve_civil(tz, dt) -> LocalResolve` (`Unique`, `Ambiguous { earlier, later }`, `Gap { before, after, gap_secs }`), `std.time.add_days`, `add_months`, `days_in_month`.
- Produces: contracts 8 complete with P59: `pub layer Zones.System: Zones needs { std.sys.Fs }`, `months`, `days`, `hours`, `now`, `local`, `add`, `ago`, `from_now`, `beginning_of_day`, `end_of_day`, `beginning_of_month`, `end_of_month`, `load_or_utc`.

**Decisions:**
- `Zones.System.load(name)`: a name that fails `time.is_valid_zone_name`, holds `..` or starts with `/` is `UnknownZone` before any file is touched; a missing `/usr/share/zoneinfo` folder is `DatabaseMissing`; a missing or unreadable zone file is `UnknownZone`. Loaded zones are kept in a `std.sync.Shared<std.sync.Mutex<Map<str, time.TimeZone>>>` in the layer's `let` step, at most 64 of them; past that the layer loads without keeping.
- `load_or_utc(name)`: `Zones.load(name)`, or on any failure UTC and one `Warn` record with target `vein.zone` and the fields `zone` and `reason`.
- `months(n)`, `days(n)` fill one field. `hours(n)` is `nanos: n * 3_600_000_000_000`, saturating at the `i64` limits.
- `add(t, p)` works on the local calendar: take the local date and time of `t`; add `p.months` (a day past the end of the month becomes its last day); add `p.days`; turn the local time back into an instant; then add `p.nanos` as a fixed length. Any step that leaves the calendar's range or `i64` nanoseconds fails `std.Overflow`.
- Turning a local time into an instant: `Unique` is that instant; `Ambiguous` is the earlier instant; `Gap` is the first instant after the gap.
- `beginning_of_day(t)` is local 00:00:00 of `t`'s local date by that rule. `end_of_day(t)` is one nanosecond before the beginning of the next local day. `beginning_of_month` and `end_of_month` follow the same pattern.
- `ago(p)` is `add(now, negated p)`; `from_now(p)` is `add(now, p)`.
- Tests never read the machine's zone database. `fixture_tests.blood` writes TZif version 2 bytes with explicit transitions; `Zones.System` is tested over `std.sys.MemFs` with those bytes at `/usr/share/zoneinfo/<name>`.

- [ ] **Step 1: Write the fixture and prove it**

`priv fn new_york_2024() -> time.TimeZone`: EST (-18000) until 2024-03-10T07:00:00Z, EDT (-14400) until 2024-11-03T06:00:00Z, then EST. `priv fn sao_paulo_2018() -> time.TimeZone`: -03:00 until 2018-11-04T03:00:00Z, then -02:00 (local midnight on 4 November does not exist).

```blood
test "the New York fixture changes offset at the two 2024 instants" {
    let tz = new_york_2024()
    assert tz.offset_at_timestamp(at("2024-03-10T06:59:59Z")).offset_secs == -18000
    assert tz.offset_at_timestamp(at("2024-03-10T07:00:00Z")).offset_secs == -14400
    assert tz.offset_at_timestamp(at("2024-11-03T06:00:00Z")).offset_secs == -18000
}
```

`at(text)` is `std.time.parse_rfc3339(text)?`. Run: `blood test pkg/vein/zone/fixture_tests.blood`. Expected: PASS once the writer is right (this step tests the test data, so there is no failing run first).

- [ ] **Step 2: Write the failing zone tests**

```blood
test "a day begins and ends on the local calendar" {
    provide { Zone.Fixed(new_york_2024()) } {
        assert beginning_of_day(at("2024-07-04T15:30:00Z")) == at("2024-07-04T04:00:00Z")
        assert end_of_day(at("2024-07-04T15:30:00Z")) == at("2024-07-05T03:59:59.999999999Z")
    }
}
test "the day clocks go forward is 23 hours long" {
    provide { Zone.Fixed(new_york_2024()) } {
        assert beginning_of_day(at("2024-03-10T12:00:00Z")) == at("2024-03-10T05:00:00Z")
        assert end_of_day(at("2024-03-10T12:00:00Z")) == at("2024-03-11T03:59:59.999999999Z")
    }
}
test "a day whose midnight does not exist begins after the gap" {
    provide { Zone.Fixed(sao_paulo_2018()) } {
        assert beginning_of_day(at("2018-11-04T15:00:00Z")) == at("2018-11-04T03:00:00Z")
    }
}
test "adding a day keeps the local time across a clock change" {
    provide { Zone.Fixed(new_york_2024()) } {
        assert add(at("2024-03-09T17:00:00Z"), days(1))? == at("2024-03-10T16:00:00Z")
        assert add(at("2024-03-09T17:00:00Z"), hours(24))? == at("2024-03-10T17:00:00Z")
    }
}
test "a local time that happens twice resolves to the first" {
    provide { Zone.Fixed(new_york_2024()) } {
        // 2024-11-02 01:30 EDT plus one day is 2024-11-03 01:30, which occurs twice; the earlier is EDT
        assert add(at("2024-11-02T05:30:00Z"), days(1))? == at("2024-11-03T05:30:00Z")
    }
}
test "a local time that does not exist moves past the gap" {
    provide { Zone.Fixed(new_york_2024()) } {
        // 2024-03-09 02:30 EST plus one day is 02:30 on the 10th, which does not exist
        assert add(at("2024-03-09T07:30:00Z"), days(1))? == at("2024-03-10T07:00:00Z")
    }
}
test "a month added to the 31st ends on the last day" {
    provide { Zone.Utc } {
        assert add(at("2024-01-31T10:00:00Z"), months(1))? == at("2024-02-29T10:00:00Z")
        assert add(at("2023-01-31T10:00:00Z"), months(1))? == at("2023-02-28T10:00:00Z")
        assert add(at("2024-03-31T10:00:00Z"), months(-1))? == at("2024-02-29T10:00:00Z")
        assert beginning_of_month(at("2024-02-15T10:00:00Z")) == at("2024-02-01T00:00:00Z")
        assert end_of_month(at("2024-02-15T10:00:00Z")) == at("2024-02-29T23:59:59.999999999Z")
    }
}
test "a period too large for the calendar overflows instead of trapping" {
    provide { Zone.Utc } {
        assert (try add(at("2024-01-01T00:00:00Z"), months(9_000_000_000_000_000))).is_err()
        assert hours(9_000_000_000_000_000).nanos == 9223372036854775807
    }
}
test "the system zones load by name from the zone folder" {
    provide { std.sys.MemFs } {
        // write new_york_2024's bytes at /usr/share/zoneinfo/America/New_York
        provide { Zones.System } {
            assert Zones.load("America/New_York")?.offset_at_timestamp(at("2024-07-01T00:00:00Z")).offset_secs == -14400
            assert (try Zones.load("Mars/Olympus")).err() is .Some(.UnknownZone { .. })
        }
    }
}
test "a zone name cannot leave the zone folder" {
    provide { std.sys.MemFs } {
        // write a readable file at /etc/passwd and create /usr/share/zoneinfo
        provide { Zones.System } {
            for name in ["../../../etc/passwd", "/etc/passwd", "America/../../../etc/passwd", ""] {
                assert (try Zones.load(name)).err() is .Some(.UnknownZone { .. })
            }
        }
    }
}
test "no zone folder is a missing database" {
    provide { std.sys.MemFs, Zones.System } {
        assert (try Zones.load("America/New_York")).err() is .Some(.DatabaseMissing)
    }
}
test "the lenient loader answers UTC and says why" {
    // MemFs with no zone folder, Zones.System, a recording std.Log layer
    // load_or_utc("America/New_York") has offset 0; one Warn record, target "vein.zone"
}
```

Run: `blood test pkg/vein/zone/`. Expected: FAIL.

- [ ] **Step 3: Implement `Zones.System`, `period.blood`, `local.blood`; run until every test passes**

- [ ] **Step 4: Property test**

Property (`seed: 16, trials: 500`), under `Zone.Fixed(new_york_2024())`, for any instant `t` in 2024 and any `d` from -400 to 400: `beginning_of_day(t) <= t`; `t <= end_of_day(t)`; the instant one nanosecond after `end_of_day(t)` is the beginning of a day (`beginning_of_day(x) == x`); and `add(t, days(d))` never traps.

- [ ] **Step 5: Mutation check and gates**

Remove the name check in `Zones.System.load`: "a zone name cannot leave the zone folder" must fail. Record it. Run gates 1, 2, 3, 6 and 7. Expected: all pass; `pending: 0` for `pkg/vein/zone`. Report the `time` symbols used under "Upstream symbols".

```sh
git add -- pkg/vein/zone plans/wp/WP-16.md
git commit -m "feat(vein.zone): system zones, periods and local day and month boundaries (WP-16)"
```
