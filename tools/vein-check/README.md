# vein-check

## Purpose

`vein_check` checks the repository against Vein's own rules (gate 3), and its tests hold the
documentation to the code (gate 1): the dependency graph and capability ceilings of contracts 1,
keyed cryptography, ownership, file names, vendored checksums, the three Vein-authored scripts
and the surface of the vendored editor they serve, the
namespaces, Vein's own SQL, and every code sample on the site, in the READMEs and in the skill.

## Seams

```text
blood run vein_check.main [-- <folder>]
blood test tools/vein-check
```

`vein_check.main` prints one `rule path: detail` line per finding, then `pending: N`, and exits 0
with no findings, 1 with findings, 2 when there is no repository root, it cannot be read, or the
folder does not exist or holds no workspace member. The rules: `UndeclaredDep`,
`UnapprovedPackage`, `Ffi`, `GitSource`, `KeyedCrypto`, `Checksum`, `Unowned`, `SpecFileName`,
`Capability`, `OwnedTwice`, `KeysFixedOutsideTests`, `ReservedPurpose`, `ScriptPlace`, `JsStyle`,
`JsProtocol`, `ScriptOwner`, `ForeignNamespace`, `SqlRaw`, `MailboxSecureEq`.

## Guarantees

- `Checksum`: every file in `vendor/hotwire/`, `vendor/lexxy/`, `pkg/vein/richtext/css/` and the
  Vein-authored scripts' `js/` folders has the SHA-256 its folder's `SHA256SUMS` lists; a listed
  file that is missing, and a `.js` or `.css` file with no line, are findings too.
- `SqlRaw`: `sql.unsafe_raw`, or `sql.frag` of anything but one plain string literal, in Vein's own
  packages, without a reasoned `// vein:trusted`.
- `MailboxSecureEq`: `vein.mailbox.authorized` compares through `vein.crypto.secure_eq`, both before
  it answers, with no `==`.
- `KeysFixedOutsideTests`: `vein.crypto.Keys.Fixed` outside test files and `bench.blood`.
- The sample test (rulings W4-26, W4-27): each `<pre>` with `data-lang="blood"` or
  `"vein-template"` on the site, and each fenced `blood` block in `README.md`, a package or tool
  README and the skill, names its source (`data-sample="…"`, or `<!-- sample: … -->` directly
  above the fence): `repo:<path>`, `generated:<script>:<path>` or `unchecked:<reason>`. After the
  common indent is removed, each line of the sample is found in the source in order; a line holding
  only `// ...` or `<%# ... %>` stands for any run of source lines. A failure names the page, the
  sample's first line and the first line that differs.
- The version tests hold the install recipes' `tag:` and the quoted `vein about` lines to
  `vein.gen.VEIN_VERSION`; the example test holds `examples/blog` to what `vein new blog` writes.
- The README test: every package folder under `pkg/` and `apps/` has a README with `## Purpose`,
  `## Seams`, `## Guarantees`, `## Limits`, and `## Personal data` for the packages that keep it;
  `vein.crypto`'s says its primitives are unaudited; the skill is at most 16 KiB.

## Limits

- An `unchecked` sample can still drift; the test prints each one and their count, and the site's
  are capped (`SITE_UNCHECKED_CEILING`).
- The text scans are a search for Vein's own authors, not a security boundary.
- A site-only change must run `blood test tools/vein-check` too: the site is read by a code gate.
