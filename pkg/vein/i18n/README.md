# vein.i18n

## Purpose

Translations, plural rules, locale negotiation and localised dates for Vein apps, read from YAML
locale files under `config/locales/`. Views, error messages and mailers translate through it. The
contract is section 9 of `docs/design/2026-12-24-vein-contracts.md`.

## Seams

- `Tag.parse(text)` (a validated BCP 47 tag such as `en`, `pt-BR`), `Tag.as_str`; `Plural`
  (`Zero`, `One`, `Two`, `Few`, `Many`, `Other`).
- The service `Catalog` (`lookup`, `plural`, `fallbacks`) with `Catalog.Live(tables)` and
  `Catalog.Memory(pairs)`; `Tables.load_dir(dir)`, `Tables.from_entries(entries)`.
- The service `Locale` (`current`) with `Locale.Default` (`en`) and `Locale.Fixed(tag)`.
- `t(key)`, `t_with(key, args)` (`%{name}` replaced), `t_count(key, n)` (the plural form for `n`,
  `%{count}` replaced), `l_date(d, format)`, `l_time(t, format)`, `negotiate(accept_language,
  available)`.
- `Error`: `BadLocaleFile { path, at }`, `BadTag { tag }`.

## Guarantees

- A missing key never fails: it answers `translation missing: <locale>.<key>` and logs one `Warn`
  on the target `vein.i18n.missing` (fields `locale`, `key`). `t` and its kin walk the locale's
  fallbacks (`pt-BR` then `pt`) before answering missing; `Catalog.lookup` answers the exact
  locale only.
- `t_with` writes values as given and answers `str`: the markup gate escapes it where it lands.
  It runs in time linear in the text times the number of names.
- `Tables.load_dir` reads every `*.yaml` and `*.yml` directly in the folder, in name order, a later
  file replacing a text an earlier one set; a file it refuses fails `BadLocaleFile` naming the
  file and, where known, the line.
- `l_date` and `l_time` take a format name, never a pattern from the caller; nothing is logged.

## Limits

- A locale file is at most 1 MiB, 32 levels deep, 100,000 nodes with aliases expanded, and a
  dotted key at most 1,024 bytes.
- Tables come from the developer's files or generated code, not from request data: lookups are
  hashed without a secret seed.
- `Catalog.Live`'s plural rules are CLDR 44's for integers, on the absolute value of `n`; a
  language without a rule here answers `One` for 1 and `Other` otherwise. `Catalog.Memory`
  answers `Other` for every count and has no fallbacks.
- The app's default locale is not a fallback: `fallbacks` is the tag with subtags removed from the
  right (`zh-Hant-TW` gives `zh-Hant`, then `zh`).
