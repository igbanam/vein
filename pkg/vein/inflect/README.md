# vein.inflect

## Purpose

English word forms for names: plurals and singulars, case changes, table and type names, URL
slugs and ordinals. Generators, derivers and views use it to turn `BlogPost` into `blog_posts`
and back. The contract is section 3 of `docs/design/2026-12-24-vein-contracts.md`.

## Seams

- `Rules.english()`, `Rules.with_irregular(rules, singular, plural)`,
  `Rules.with_uncountable(rules, word)`.
- `pluralize`, `pluralize_with(word, rules)`, `singularize`.
- `camelize` (`blog_post` → `BlogPost`), `underscore` (`BlogPost` → `blog_post`), `dasherize`,
  `humanize` (`author_id` → `Author`), `titleize`, `tableize` (`BlogPost` → `blog_posts`),
  `classify` (`blog_posts` → `BlogPost`), `foreign_key` (`BlogPost` → `blog_post_id`),
  `parameterize` (`Hello, World!` → `hello-world`), `ordinalize` (1 → `1st`), `transliterate`
  (an ASCII approximation).

## Guarantees

- Every function is pure: no capabilities, no effects, usable inside derivers and generators.
- For every regular English noun in the conformance table (`conformance/`),
  `singularize(pluralize(w)) == w`.

## Limits

- English only. Other languages' plurals for display are `vein.i18n`'s (`t_count`), not this
  package's.
- Words outside the rules and the irregular list follow the regular rules, which can be wrong for
  a rare word: add it with `Rules.with_irregular` or `Rules.with_uncountable` and use
  `pluralize_with`.
