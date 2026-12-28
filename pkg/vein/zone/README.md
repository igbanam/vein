# vein.zone

## Purpose

Time zones and calendar arithmetic for Vein apps: the zone a piece of work presents times in, zone
files loaded from the operating system, and calendar periods (months and days are not fixed
durations). The contract is section 8 of `docs/design/2026-12-24-vein-contracts.md`.

## Seams

- The service `Zone` (`current()`), with the layers `Zone.Utc` and `Zone.Fixed(zone)`.
- The service `Zones` (`load(name)`), with the layers `Zones.System` (the OS database at
  `/usr/share/zoneinfo`) and `Zones.UtcOnly` (answers `UTC`, refuses every other name).
- `Period { months, days, nanos }` with `months(n)`, `days(n)`, `hours(n)`.
- `now`, `local`, `add`, `ago`, `from_now`, `beginning_of_day`, `end_of_day`,
  `beginning_of_month`, `end_of_month`, all in the current `Zone`.
- `load_or_utc(name)`: the named zone, or UTC with one `Warn` record on the target `vein.zone`
  (fields `zone`, `reason`).
- `Error`: `UnknownZone { name }`, `DatabaseMissing`.

## Guarantees

- `Zones.System` answers `UTC` itself, before any file is touched, so `UTC` loads with no zone
  folder and wherever the OS makes it a symbolic link.
- A name that is not a safe relative zone name (empty, longer than 255 bytes, starting with `/`,
  holding a `.` or `..` segment, a control byte, `\` or `:`) is `UnknownZone` before any file is
  touched, so a name from a request cannot read outside the zone folder.
- No zone folder is `DatabaseMissing`; a missing, unreadable, symlinked or malformed zone file
  (over 1 MiB, or not TZif) is `UnknownZone`.
- A refused name is shown, in the error and in the log record, cut to its first 64 bytes on a
  character boundary, with control characters as spaces.
- `add`, `ago` and `from_now` fail `std.Overflow` instead of wrapping.

## Limits

- **Symbolic links are refused.** Blood's zone loader refuses a symlinked zone file, so alias
  names that the OS ships as links (on many Linux systems `Etc/UTC`, `GMT`, `US/Eastern` and
  others) may not load there; `UTC` itself always does. Use the canonical name
  (`America/New_York`).
- `Zones.System` keeps the first 64 zones it loads for the life of the `provide`; past that a zone
  is loaded from disk each time it is asked for.
- Any zone but `UTC` needs the system's zone data; the generated `Dockerfile` installs `tzdata`.
