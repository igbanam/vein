# WP-15 brief: Task 8: `vein.i18n` (WP-15)

Branch `w1/wp-15-i18n`, worktree `../blood-rails.worktrees/wp-15-i18n`, cut from `wave-1` (trunk `wave-1`, prefix `w1`). Merged into `wave-1` with `--no-ff` by the lead.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (wave 1 conventions at the end of its rules).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.5, 11.3, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 9.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 1.
5. The kept probe `tools/vein-upstream/probes/yaml_locale/`.
6. Your note `plans/wp/WP-15.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from input; every parser has limits, a property test and a fuzz test; keyed cryptography only in `vein.crypto`; no package README; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

**Files:**
- Modify: `pkg/vein/i18n/tag.blood`, `catalog.blood`, `locale.blood`, `translate.blood`
- Create: `pkg/vein/i18n/tables.blood` (`Tables`, `load_dir`, `from_entries`, flattening), `plural.blood` (the rules), `localize.blood` (`l_date`, `l_time` and their directive reader)
- Test: `pkg/vein/i18n/tag_tests.blood`, `tables_tests.blood`, `translate_tests.blood`, `localize_tests.blood`, `negotiate_tests.blood`, `conformance/plurals_tests.blood`, `fuzz_tests.blood`

**Interfaces:**
- Consumes: `yaml.parse(text)`, `yaml.Doc.get`, `kind`, `first_child`, `next_sibling`, `as_str` (see the kept probe `tools/vein-upstream/probes/yaml_locale/probe.blood`); `std.sys.Fs.list`, `read_text`; `std.Log.emit`; `std.time.Date`, `DateTime`, `weekday`.
- Produces: contracts 9 complete, with `pub layer Catalog.Live(move tables: Tables): Catalog`.

**Decisions:**
- `Tag.parse` accepts a language of 2 to 8 letters, then optional subtags of 1 to 8 letters or digits joined by `-`, 35 bytes at most. It stores the language in lower case, a four-letter subtag in title case, a two-letter subtag in upper case, and everything else in lower case. `_` and anything else is `BadTag`.
- `Tables.load_dir` reads every `*.yaml` and `*.yml` file in the folder (not below it), in name order. A file's top-level keys must be tags (`BadLocaleFile` with the line otherwise, `at` being the 1-based line or 0 when unknown). Nested maps flatten to dotted keys. A sequence flattens to its index: `en.date.month_names.1`. A later file replaces a text set by an earlier one. A key that is text in one place and a parent in another is `BadLocaleFile`. A file larger than 1 MiB is `BadLocaleFile`.
- `Catalog.Live.fallbacks(tag)` is the tag with subtags removed one at a time from the right, not including the tag itself: `pt-BR` gives `[pt]`. The app's default locale is not consulted in version 1; say so in the `///` comment.
- `t(key)` looks up the current locale, then each fallback. A miss returns `"translation missing: <locale>.<key>"` and logs at `Warn` with target `vein.i18n.missing` and the fields `locale` and `key`.
- `t_with` replaces each `%{name}` with its value; a name with no value stays as written; `%%{` writes `%{`. Values are not escaped here: `t` returns `str`, and the markup builder escapes it.
- `t_count(key, n)` looks up `<key>.<category>` for `Catalog.plural(locale, n)`, then `<key>.other`, and replaces `%{count}` with `n`.
- Plural rules are for integers, from CLDR 44, on the absolute value of `n`. A language with no rule here uses `One` for 1 and `Other` otherwise.
- `l_date` and `l_time` read the pattern at `date.formats.<format>` or `time.formats.<format>`, and names at `date.month_names.N`, `date.abbr_month_names.N` (1 to 12), `date.day_names.N`, `date.abbr_day_names.N` (0 is Sunday), `time.am`, `time.pm`. Without a catalog entry they use `%Y-%m-%d`, `%Y-%m-%d %H:%M:%S` and English names, and log nothing. Directives: `%Y %y %m %-m %d %-d %e %H %-H %I %-I %M %S %p %B %b %A %a %%`. Any other `%x` is written as it stands.
- `negotiate` reads at most 1,024 bytes and 32 ranges, orders them by `q` (default 1, three decimals, `q=0` excluded), and for each range answers the first available tag that equals it, then one whose language equals the range's language. `*` answers the first available tag. No match is `None`.

- [ ] **Step 1: Write the plural table and its failing test**

`conformance/plurals_tests.blood`: rows of (language, n, category), at least:

```text
en: 0 Other, 1 One, 2 Other, -1 One          | de nl sv tr: 1 One, 2 Other
ja zh ko: 0 Other, 1 Other, 2 Other
fr: 0 One, 1 One, 2 Other, 1000000 Many, 2000000 Many, 1000001 Other
pt: 0 One, 1 One, 2 Other, 1000000 Many
es it: 0 Other, 1 One, 2 Other, 1000000 Many, 3000000 Many
ru uk: 1 One, 21 One, 11 Many, 2 Few, 4 Few, 22 Few, 12 Many, 14 Many, 5 Many, 0 Many, 100 Many, 101 One
pl: 1 One, 2 Few, 4 Few, 5 Many, 12 Many, 14 Many, 22 Few, 21 Many, 0 Many
cs: 1 One, 2 Few, 4 Few, 5 Other, 0 Other
ar: 0 Zero, 1 One, 2 Two, 3 Few, 10 Few, 11 Many, 99 Many, 100 Other, 102 Other, 103 Few
cy: 0 Zero, 1 One, 2 Two, 3 Few, 6 Many, 4 Other, 7 Other
xx (no rule): 1 One, 2 Other
```

The test builds `Catalog.Live(Tables.from_entries([]))` and asserts `Catalog.plural(Tag.parse(lang)?, n) == category` for every row. Run, expect FAIL.

- [ ] **Step 2: Implement `tag.blood`, `plural.blood`, `tables.blood`, `Catalog.Live`; run until Step 1 passes**

- [ ] **Step 3: Write the failing lookup, format and negotiation tests**

```blood
test "a tag is validated and put in its usual case" {
    assert Tag.parse("EN")?.as_str() == "en"
    assert Tag.parse("pt-br")?.as_str() == "pt-BR"
    assert Tag.parse("zh-hant-tw")?.as_str() == "zh-Hant-TW"
    for bad in ["", "e", "en_US", "en-", "-en", "english-language-tag-that-is-far-too-long", "en US", "../en"] {
        assert (try Tag.parse(bad)).is_err()
    }
}
test "a locale folder loads into dotted keys" {
    provide { std.sys.MemFs, std.Log.Null } {
        std.sys.write_text("/l/en.yaml", "en:\n  posts:\n    edit: \"Edit\"\n    count:\n      one: \"1 post\"\n      other: \"%{count} posts\"\n  date:\n    month_names: [~, January, February]\n")?
        std.sys.write_text("/l/pt.yaml", "pt:\n  posts:\n    edit: \"Editar\"\n")?
        provide { Catalog.Live(Tables.load_dir("/l")?), Locale.Fixed(Tag.parse("pt-BR")?) } {
            assert t("posts.edit") == "Editar"
            assert Catalog.lookup(Tag.parse("en")?, "date.month_names.2") == .Some("February")
        }
    }
}
test "a key that is both text and a parent is a bad locale file" { ... two files; .is_err() ... }
test "a file whose top key is not a tag is a bad locale file" { ... }
test "a missing key says so and is logged" {
    // Catalog.Memory([]), Locale.Default, a recording std.Log layer
    assert t("posts.nope") == "translation missing: en.posts.nope"
    // exactly one record: level Warn, target "vein.i18n.missing", fields locale=en key=posts.nope
}
test "names are filled in and unknown names are left" {
    // "hi": "Hello %{name}, %{other} %%{x}"
    assert t_with("hi", [("name", "Ada")]) == "Hello Ada, %{other} %{x}"
}
test "a count picks its plural form and falls back to other" {
    assert t_count("posts.count", 1) == "1 post"
    assert t_count("posts.count", 5) == "5 posts"
    // a catalog with only "other" answers it for 1 as well
}
test "a date and a time format without a catalog" {
    // 2026-12-24 15:04:05, a Thursday
    assert l_date(d) == "2026-12-24"
    assert l_date(d, "long") == "Thursday 24 December 2026"      // date.formats.long: "%A %-d %B %Y"
    assert l_time(dt) == "2026-12-24 15:04:05"
    assert l_time(dt, "short") == "3:04 PM"      // time.formats.short: "%-I:%M %p"
}
test "a request's languages pick the best available locale" {
    let available = [Tag.parse("en")?, Tag.parse("pt-BR")?, Tag.parse("fr")?]
    assert negotiate("fr-CH, fr;q=0.9, en;q=0.8", available) == .Some(Tag.parse("fr")?)
    assert negotiate("pt", available) == .Some(Tag.parse("pt-BR")?)
    assert negotiate("de, en;q=0.5", available) == .Some(Tag.parse("en")?)
    assert negotiate("de, *;q=0.1", available) == .Some(Tag.parse("en")?)
    assert negotiate("en;q=0, fr", available) == .Some(Tag.parse("fr")?)
    assert negotiate("de", available) is .None
    assert negotiate("", available) is .None
}
```

The second argument of `l_date` and `l_time` is always a format name, never a pattern. Run: `blood test pkg/vein/i18n/`. Expected: FAIL.

- [ ] **Step 4: Implement `translate.blood`, `localize.blood`, `negotiate`; run until every test passes**

Delete the pending bodies; keep `Catalog.Memory` as it is.

- [ ] **Step 5: Fuzz tests**

`fuzz: Tag.parse never traps`, `fuzz: negotiate never traps and answers only an available tag`, `fuzz: t_with never traps on arbitrary text and arguments`, `fuzz: a locale file of arbitrary text loads or fails, never traps` (through `std.sys.MemFs`).

- [ ] **Step 6: Gates and commit**

Run gates 1 to 6. Expected: all pass; `pending: 0` for `pkg/vein/i18n`. Report the `yaml` symbols used under "Upstream symbols".

```sh
git add -- pkg/vein/i18n plans/wp/WP-15.md
git commit -m "feat(vein.i18n): tags, locale files, lookup, plurals, formats, negotiation (WP-15)"
```
