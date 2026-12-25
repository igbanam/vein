# WP-25b: `vein.view` forms and error messages

Task 10 of the wave 2a plan (brief `plans/wp/briefs/WP-25b-brief.md`, task brief
`.superpowers/sdd/2026-12-25-vein-wave-2a/task-10-brief.md`).

## Read

- `AGENTS.md`, `plans/wp/briefs/COMMON.md`, `plans/wp/briefs/WP-25b-brief.md`, `plans/wp/WP-25a.md`
  (rulings W2-24 and W2-25), the WP-25b row of `plans/STATUS.md`.
- Design 9.9, contracts 13 and 1.
- Code used: `vein.view` (`tags.blood`: `void_tag`, `tag`, `push_attrs`, `has_control_byte`,
  `is_same_site`, `override_of`), `vein.html` (`escape`, `raw_trusted`, `is_safe_url`, `concat`),
  `vein.model` (`Fields`, `Named`, `Errors`, `Issue`, `Kind`, `Kind.key`), `vein.i18n`
  (`Catalog.lookup`, `Catalog.fallbacks`, `Locale.current`), `vein.inflect.humanize`,
  `vein.web` (`CSRF_FIELD`, `METHOD_FIELD`).

## Scope

`pkg/vein/view/form.blood`, `error_messages` in `text.blood`, their tests
(`form_tests.blood`, `errors_tests.blood`, `conformance/form_markup_tests.blood`), and the
test-only `Post` in `contract_tests.blood` (moved to `form_tests.blood` as the brief's derived
model, since one package's test files share one namespace).

## Rulings

- Ruling: `Form.open` applies W2-24 as `button_to` does, through the same free helpers of
  `tags.blood` (`has_control_byte`, `is_same_site`, `override_of`): an action with a byte below
  0x20 or 0x7F, or one `vein.html.is_safe_url` refuses, answers empty markup; the token is written
  only for a same-site action; an off-site action keeps `_method`. `HEAD` is a `get` form like
  `GET`; `OPTIONS`, `CONNECT` and `TRACE` post with the token and no override. `_method` is lower
  case (W2-25). — The lead's ruling for Task 9 carried over; one rule for both helpers. — `close`
  still writes `</form>` after a refused `open`; a stray end tag a browser ignores.
- Ruling: `error_messages(errors)` labels a field `attributes.<field>`, else `humanize(field)`;
  `Form.label` and `Form.errors` first try `attributes.<param_key>.<field>`, then the same two.
  — `error_messages` has no model and so no `param_key`; the brief's "Título" case
  (`attributes.post.title`) is tested through `Form.errors`, with the brief's values. — A locale
  file that names attributes only per model gets humanized labels from the free function.
- Ruling: markup shapes. Attributes are written `type`, `name`, `id`, `value`, `aria-invalid`,
  then the caller's `attrs` (filtered by the rules of `tag`); a field the model does not list has
  no `value`; `checked="checked"` and `selected="selected"`; the submit is
  `<input type="submit" name="commit" value="...">`; `helpers.submit` has `%{model}` replaced by
  `Named.human`; `aria-invalid` is written on every field kind with an issue, the check box's
  visible input included. — Rails' shapes where the brief is silent. — Golden strings change.
- Ruling: `password_field` drops a `value` from `attrs` too, compared without regard to case. —
  "Never writes a value" (P69); an app passing `value` would prefill it. — An app cannot preset a
  password input through the helper.
- Ruling: `text_area` writes one more line feed before a text that starts with `\n` or `\r`. — A
  browser drops the first line feed after `<textarea>` (HTML 13.2.6.4.7), so the text would lose
  one on every round trip. — None for browsers; see the `vein.dom` hand-off below.
- Ruling: `Form.new` reads every listed field's text once and keeps it in the `Form`, the password
  text included (only `password_field` knows a field is a password, and it never reads it). —
  `Form` is not generic, so the model cannot be kept. — A password string lives as long as the form
  value does; it is never written to markup.
- Ruling: the test-only `Post` moved from `contract_tests.blood` to `form_tests.blood` as the
  brief's derived model (`title`, `body`, `published`, `password`); the seam test builds its form
  with `Form.new`. — One package's test files share a namespace, and the old `Post`'s `Fields`
  bodies trapped for this WP. — None.
- Ruling: only `too_short` and `too_long` messages get `%{count}`; a translated message of another
  kind is used as written. — The brief's defaults. — A locale cannot use `%{count}` elsewhere.

## Mutation checks (gate 7)

Each guard removed alone in `form.blood`; the named tests failed; the file restored (tree clean).

| Guard removed | Failing tests |
|---|---|
| M1 `password_field` never reads the model (`with_value` true) | "a password field is never prefilled"; "a password field drops a value given in its attributes"; golden table; property |
| M2 `password_field` drops `value` from `attrs` | "a password field drops a value given in its attributes" |
| M3 token only for same-site actions (`is_same_site`) | "a form on another site gets no token"; "a protocol-relative form gets no token but keeps its override"; "a backslash after the slash is not on the site"; "a leading space is not on the site"; golden table |
| M4 control-byte refusal | "a control byte in the action writes nothing"; golden table |
| M5 `is_safe_url` refusal | "an action the url rule refuses writes nothing"; golden table |
| M6 error list escaping (`escape(sentence)` → `raw_trusted`) | "the error list escapes its messages"; "the error list escapes a translated message"; "the error list holds one item per issue"; golden table; property |
| M7 hidden field value escaping (token) | "the token is escaped"; property |
| M8 no token on a `get` form | "a get form carries no token"; golden table |

## Hand-offs

- WP-14a (`vein.dom`): `parse_fragment("<textarea>\nx</textarea>")` reads the text as `"\nx"`;
  HTML 13.2.6.4.7 drops a line feed right after `<textarea>` (and `<pre>`, `<listing>`). The form
  property test skips the text comparison for text starting with a line feed.

## Left out

- No `id` sanitising: a field name is a template literal, written escaped as given.

## Final review fixes

- `text_field` and `hidden_field` docs: they write the text the model lists; never for a password or secret.
