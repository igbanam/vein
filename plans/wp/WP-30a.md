# WP-30a: `vein.turbo` (wave 3 Task 8)

Branch `w3/wp-30a`, cut from `wave-3` at 16966e6 (Task 2 merged). Brief
`plans/wp/briefs/WP-30a-brief.md`.

## Read

AGENTS.md; `plans/wp/briefs/COMMON.md` (Wave 3 conventions); the brief; STATUS row WP-30; ledger
"Wave 2d" (H1 to H20) and "Wave 3 (lead)"; the Task 8 plan text (with PF-16 and W3-32a from the
lead's dispatch); contracts 16, 5, 20, 1; `pkg/vein/html/builder.blood`, `url.blood`;
`pkg/vein/cable/signed.blood`, `memory.blood`; upstream `http.Response` at 0.0.23.

## Scope

`pkg/vein/turbo/`: `frames.blood` (`frame`, `is_frame_request`), `streams.blood` (`stream`,
`respond`, `stream_from`, `broadcast`), `turbo.blood`; tests `frames_tests.blood`,
`streams_tests.blood`. Contracts 16 unchanged.

## Rulings

- Ruling frame builder: `frame` writes its open tag with the gate's own builder
  (`vein.html.begin`, `Builder.lit`, `Builder.val`, `Builder.finish`, in one function,
  `frames.blood`), not a `vein.html"..."` literal — an attribute name cannot be a hole (the gate
  refuses `AttrName`) and a template's literal text is fixed at compile time, so a frame with
  caller-chosen attributes (contracts 16, `attrs: Vec<(str, str)>`) cannot be written as a
  template, and no combination of `html.Html.concat` pieces can put a value in attribute context.
  These are exactly the calls a `vein.html"..."` template compiles to (H8): every value still goes
  through `Builder.val` (escaped; URL attributes scheme-checked on the decoded value; the body
  H5a-checked), and only the literal tag text and a name already matched against
  `[A-Za-z][A-Za-z0-9_:-]{0,99}` reach `lit`, so the gate's scanner reads the name and picks the
  value's position from it. No `raw_trusted`, no upstream `html.begin`/`Interpolator`. The H13/H13a
  text scan over the package therefore finds `vein.html.begin(` and `.lit(` in `frame` (vein.*
  packages are exempt from the scan, P61) and nothing else — cost if wrong: if the lead rules the
  builder out for `vein.*` packages, `frame` must take a fixed set of attribute names, which
  still cannot vary attribute presence with templates alone, so contracts 16 would need a seam
  change (for example named optional parameters per Turbo attribute).
- Ruling dropped attributes: besides names outside the pattern, `frame` drops `id` (written from
  its own argument), event handlers (`on…`) and `srcdoc` (the gate refuses their values and would
  write an empty one, which for `onload=""` is noise), the URL lists `srcset`, `imagesrcset`,
  `ping` (as `vein.view.tag`), and a URL attribute whose value `vein.html.is_safe_url` refuses —
  names compared in any case — a frame never needs them; an empty handler or list attribute is
  surprising markup — cost if wrong: an app that wants one of them on a frame writes its own
  template.
- Ruling decoded URL check (PF-16): a URL attribute's value is kept only when `is_safe_url`
  accepts it both as given and after `html.decode_entities_in(…, .Attribute)`. `is_safe_url` reads
  `&#106;avascript:alert(1)` as having no scheme (the `#` ends the scheme scan), and the gate
  writes it as `&amp;#106;…`, a harmless relative path; PF-16 asks for it to be refused or dropped,
  so the second check drops it, while `/a?x=&#106;avascript:1` (decoded `/a?x=javascript:1`, a
  path) is kept and rendered escaped — safe even if something decodes the value twice — cost if
  wrong: a legitimate value whose decoded form opens a scheme is dropped (none is a Turbo `src`).
- Ruling stream source guard: `stream_from` writes nothing unless the stream path passes
  `vein.html.is_safe_url` (P79) and the W3-32/W3-32a alphabet (`[A-Za-z0-9._%/?=-]` and `_`),
  checked in the private `source_tag` that the tests drive with hostile values — `stream_path` is
  base64url and hex today, so both checks hold by construction; the guard keeps it so if the
  cable's format changes — cost if wrong: none. The `is_safe_url` half is implied by the alphabet
  (it has no `:`), so its mutation survives; the alphabet half is mutation-checked.
- Ruling target: `stream`'s `target` is an escaped attribute hole, not checked against the id
  pattern — Turbo targets are element ids an app may choose freely, and the plan pins only
  escaping — cost if wrong: none (a target outside the pattern matches no element).
- Ruling name check as a parser: the `Turbo-Frame` header is request data, so `is_name` reads at
  most 100 bytes, has a `fuzz:` test (`fuzz_tests.blood`, against the rule written out) and a
  1 MiB large-input test — PF-26 — cost if wrong: none.
