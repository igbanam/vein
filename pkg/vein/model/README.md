# vein.model

## Purpose

Validation, field lists and names for plain Blood structs, at compile time: derives that a model
or a form object writes instead of reflection. `vein.record` builds on it for database rows;
`vein.view`'s forms read its field lists and error kinds. The contract is section 10 of
`docs/design/2026-12-24-vein-contracts.md`.

## Seams

- `Kind` (`Blank`, `TooShort { min }`, `TooLong { max }`, `Invalid`, `Taken`, `NotInList`,
  `OutOfRange`, `Mismatch`, `Custom { key }`) and `Kind.key` (the translation key, such as
  `errors.blank`).
- `Errors` (`new`, `is_empty`, `insert`, `on`, `items`, `absorb`) and its checks `presence`,
  `length`, `format`, `one_of`, `range`, `matches`, each adding at most one issue; `Issue { field,
  kind }`; `Invalid { errors }`.
- `@derive(vein.model.Validate)` with `@vein.model.Validate(presence:, min:, max:, format:,
  one_of:, validate:)` on fields (`ValidateAttrs`); `check(x)` fails `Invalid` when any issue was
  added.
- `@derive(vein.model.Fields)` (`field_names`, `field_text`), `@derive(vein.model.Named)`
  (`singular`, `plural`, `param_key`, `human`; `NamedAttrs`), the trait `Normalize` (a no-op by
  default).

## Guarantees

- Checks run per field in declaration order, and within a field in the order `presence`,
  `min`/`max`, `format`, `one_of`, `validate`. On a `str` field `min` and `max` are lengths in
  characters (Unicode scalar values); on an integer field an inclusive range.
- `Blank` is an empty value or one of only ASCII white space. On an `Option` field `presence`
  adds `Blank` for `None`, and every other check is skipped for `None`.
- A rule a field's type cannot take, `min > max`, or a `format` pattern that does not compile
  refuses the derive at compile time with the compiler's reason.
- A custom check (`validate: path.to.fn`, `fn(value, mut errors)`) gets fresh `Errors`, and every
  issue it adds is filed under the attributed field, whatever field it named.

## Limits

- `validate:` is refused by the compiler on a field of generic type such as `Option<str>`; write
  such a rule in the model's own `validate` function. `ValidateAttrs` has no `with:` option.
- A `format` pattern is compiled again on every `validate` call.
- Turning errors into sentences needs translations, so it lives in `vein.view`
  (`error_messages`), not here. Uniqueness (`Taken`) needs the database and is `vein.record`'s.
