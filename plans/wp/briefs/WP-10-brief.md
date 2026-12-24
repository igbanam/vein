# WP-10 brief: Task 2: `vein.inflect` (WP-10)

Branch `w1/wp-10-inflect`, worktree `../blood-rails.worktrees/wp-10-inflect`, cut from `wave-1` (trunk `wave-1`, prefix `w1`). Merged into `wave-1` with `--no-ff` by the lead.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (wave 1 conventions at the end of its rules).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.2, 11.3, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 3.
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 1.
5. Your note `plans/wp/WP-10.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from input; every parser has limits, a property test and a fuzz test; keyed cryptography only in `vein.crypto`; no package README; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

**Files:**
- Modify: `pkg/vein/inflect/rules.blood`, `number.blood`, `case.blood`, `text.blood`
- Create: `pkg/vein/inflect/english.blood` (the ordered suffix rules, irregular pairs and uncountable words as data)
- Test: `pkg/vein/inflect/number_tests.blood`, `case_tests.blood`, `text_tests.blood`, `conformance/words_tests.blood`

**Interfaces:**
- Consumes: nothing (`caps: []`, no dependencies).
- Produces: every function of contracts 3, pure and usable inside a deriver. Tasks 11 and 13 call `underscore`, `camelize`, `pluralize`, `singularize`, `humanize`, `tableize`, `classify`, `foreign_key`.

**Decisions:**
- Rules are an ordered suffix table written by hand; the package has no `regex` dependency. The last matching rule wins.
- Irregular pairs and uncountable words match a whole word or the last word of a compound, where a word boundary is `_` or a lower-to-upper case change. So `sales_person` becomes `sales_people` and `human` becomes `humans`.
- The first letter keeps its case: `Person` becomes `People`.
- Only `_` separates words for `camelize`. `underscore` puts `_` before an upper-case letter that follows a lower-case letter or digit, and before the last capital of a run that is followed by a lower-case letter (`HTMLParser` becomes `html_parser`). There is no acronym table: `camelize("html_parser")` is `HtmlParser`.
- Bytes above 127 pass through every case and number function unchanged. `transliterate` maps Latin-1 and Latin Extended-A letters to ASCII (`æ` to `ae`, `ß` to `ss`, `ø` to `o`) and every other character above 127 to `?`.
- `parameterize` is `transliterate`, lower-case, each run of bytes outside `a-z0-9` to one `-`, leading and trailing `-` removed.
- `humanize` drops a trailing `_id`, turns `_` into spaces and capitalises the first letter. `titleize` is `humanize(underscore(text))` with every word capitalised.
- `ordinalize` uses the last two digits of the absolute value, computed without negating `i64.MIN`.

- [ ] **Step 1: Write the conformance table and its failing test**

`conformance/words_tests.blood` holds `priv fn pairs() -> Vec<(str, str)>` (singular, plural) with at least these rows, and `priv fn uncountable() -> Vec<str>`:

```text
post posts | category categories | box boxes | bus buses | status statuses | alias aliases
quiz quizzes | day days | key keys | boy boys | wish wishes | church churches | address addresses
process processes | knife knives | wife wives | half halves | wolf wolves | leaf leaves
analysis analyses | basis bases | crisis crises | axis axes | datum data | medium media
matrix matrices | vertex vertices | index indices | mouse mice | louse lice | ox oxen
tomato tomatoes | buffalo buffaloes | photo photos | query queries | ability abilities
agency agencies | movie movies | house houses | horse horses | shoe shoes | hive hives
person people | man men | woman women | child children | move moves | zombie zombies | sex sexes
comment comments | user users | tag tags | human humans
uncountable: equipment information rice money species series fish sheep jeans police news
```

```blood
test "every pair pluralizes and singularizes both ways" {
    for pair in pairs() {
        assert pluralize(pair.0) == pair.1
        assert singularize(pair.1) == pair.0
        assert pluralize(pair.1) == pair.1
        assert singularize(pair.0) == pair.0
    }
}
test "an uncountable word has one form" {
    for word in uncountable() {
        assert pluralize(word) == word
        assert singularize(word) == word
    }
}
```

Run: `blood test pkg/vein/inflect/conformance/`
Expected: FAIL (the pending bodies trap).

- [ ] **Step 2: Implement `Rules`, `pluralize`, `pluralize_with`, `singularize`**

`Rules.english()` returns the built-in irregular pairs and uncountable words; `with_irregular` and `with_uncountable` append; `pluralize(word)` is `pluralize_with(word, Rules.english())`.

- [ ] **Step 3: Run the table**

Run: `blood test pkg/vein/inflect/conformance/`
Expected: PASS.

- [ ] **Step 4: Write the failing tests for the remaining functions**

```blood
test "compound and capitalised words inflect at the last word" {
    assert pluralize("blog_post") == "blog_posts"
    assert pluralize("BlogPost") == "BlogPosts"
    assert pluralize("sales_person") == "sales_people"
    assert pluralize("Person") == "People"
    assert pluralize("fresh_fish") == "fresh_fish"
}
test "an app adds its own irregular and uncountable words" {
    let rules = Rules.english().with_irregular("cactus", "cacti").with_uncountable("luggage")
    assert pluralize_with("cactus", rules) == "cacti"
    assert pluralize_with("luggage", rules) == "luggage"
}
test "names change case" {
    assert camelize("blog_post") == "BlogPost"
    assert camelize("a__b") == "AB"
    assert underscore("BlogPost") == "blog_post"
    assert underscore("HTMLParser") == "html_parser"
    assert underscore("blogPost2") == "blog_post2"
    assert dasherize("blog_post") == "blog-post"
    assert humanize("author_id") == "Author"
    assert humanize("blog_post") == "Blog post"
    assert titleize("blog_post") == "Blog Post"
    assert tableize("BlogPost") == "blog_posts"
    assert tableize("Person") == "people"
    assert classify("blog_posts") == "BlogPost"
    assert classify("people") == "Person"
    assert foreign_key("BlogPost") == "blog_post_id"
}
test "text becomes a url slug" {
    assert parameterize("Hello, World!") == "hello-world"
    assert parameterize("  Crème brûlée  ") == "creme-brulee"
    assert parameterize("---") == ""
    assert transliterate("Ærøskøbing") == "AEroskobing"
    assert transliterate("日本") == "??"
}
test "numbers take their ordinal ending" {
    assert ordinalize(1) == "1st"
    assert ordinalize(2) == "2nd"
    assert ordinalize(3) == "3rd"
    assert ordinalize(4) == "4th"
    assert ordinalize(11) == "11th"
    assert ordinalize(12) == "12th"
    assert ordinalize(13) == "13th"
    assert ordinalize(21) == "21st"
    assert ordinalize(112) == "112th"
    assert ordinalize(0) == "0th"
    assert ordinalize(-1) == "-1st"
    assert ordinalize(-9223372036854775807 - 1) == "-9223372036854775808th"
}
test "empty and non-ASCII input passes through" {
    assert pluralize("") == ""
    assert camelize("") == ""
    assert underscore("") == ""
    assert underscore("Über") == "Über"
    assert camelize("naïve_word") == "NaïveWord"
}
```

Run: `blood test pkg/vein/inflect/`
Expected: FAIL on each new test.

- [ ] **Step 5: Implement `case.blood`, `text.blood`, `ordinalize`; run until every test passes**

- [ ] **Step 6: Add the property test**

In `number_tests.blood`, with `verify.property(seed: 10, trials: 500)`: for any byte string drawn up to 64 bytes and turned into text with `std.text.from_utf8_slice` (skip the trial when it is not UTF-8), none of the fifteen functions traps, and `underscore(camelize(underscore(s))) == underscore(s)`.

- [ ] **Step 7: Gates and commit**

Run gates 1, 2, 3 and 6 of `COMMON.md`. Expected: all pass; `blood run vein_check.main -- pkg/vein/inflect` prints `pending: 0`.

```sh
git add -- pkg/vein/inflect plans/wp/WP-10.md
git commit -m "feat(vein.inflect): English inflection, case and slug functions (WP-10)"
```
