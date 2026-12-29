# vein.view

## Purpose

View helpers for Vein apps: the page a layout wraps, tags and links, forms built from a model and
its errors, text, numbers and dates, sanitising and Markdown, and fragment caching. Every helper
returns `html.Html` built with `vein.html"..."`, or `str`. Generated templates call them. The
contract is section 13 of `docs/design/2026-12-24-vein-contracts.md`; design 9.4 the rules.

## Seams

- `Page { title, path, csrf_token, nonce, flash }` with `Page.new`, `Page.current`, `Page.fill`,
  `Page.slot`.
- Tags: `tag`, `void_tag`, `link_to`, `button_to`, `image_tag`, `stylesheet_link_tag`,
  `javascript_importmap_tags`, `csrf_meta_tags`, `meta_tag`, `dom_id`.
- Forms: `Form.new(page, model, errors)`, `open`, `close`, `label`, `text_field`, `text_area`,
  `check_box`, `select`, `hidden_field`, `file_field`, `password_field`, `submit`, `errors`;
  `error_messages(errors)`.
- Text: `simple_format`, `truncate`, `pluralize`, `number_with_delimiter`, `number_to_currency`,
  `number_to_human_size`, `time_ago_in_words`, `l`, `sanitize`, `markdown`.
- `cached(key, ttl, body)`.

## Guarantees

- Attributes are `(str, str)` pairs and URLs `str`, checked by Vein: a URL attribute that
  `vein.html.is_safe_url` refuses is dropped, as are event handlers; `tag` and `void_tag` refuse the
  URL lists `srcset`, `imagesrcset` and `ping` (write those in a template, where the gate checks
  every URL). No helper takes upstream's `html.Attrs` or `html.Url`.
- Every form carries the CSRF token and the method-override field. `password_field` is never
  prefilled from the model.
- `sanitize(markup)` keeps only `vein.dom.Policy.basic()` (no `class`, no `style`, no handlers,
  links only to `http`, `https`, `mailto` and relative addresses). `markdown(text)` renders with
  `md`, then sanitises the same way; raw HTML in the text is shown as text, never rendered.
- `csrf_meta_tags` writes the `csrf-param` and `csrf-token` metas and never the nonce: there is no
  `csp-nonce` meta, because Turbo would copy that nonce onto every script it inserts (a browser
  check showed a nonce-less script in a turbo-frame response then runs). Do not add one.
- `simple_format` escapes and writes U+0000 as U+FFFD, as a gate hole does.

## Limits

- **A cached fragment is trusted as markup this app rendered**: a hit is not checked again, so the
  cache store must not be writable by anything but the app (whoever can write `vein.view:` keys can
  put any markup on the page). A cached fragment must not hold per-request values: `Form.open`,
  `button_to`, `csrf_meta_tags` and `javascript_importmap_tags` write the visitor's CSRF token or
  the request's nonce. Two requests that miss together both render `body`.
- The attribute values the helpers write themselves keep U+0000 as it is (`html.escape_attr`).
- Eleven `raw_trusted` uses in this package (asset tags, forms, fragments, tags, text) are reviewed
  and listed in the ledger; a change to `vein.view` re-checks them.
