# WP-FINAL-examples: final-review fix wave, the example app (wave 3)

Branch `w3/fw-examples`, worktree `../vein.worktrees/w3-fw-examples`, cut from `wave-3` at e143514
(FW-cable, FW-storage, FW-data and FW-web merged).

## Read

`AGENTS.md`; `.superpowers/sdd/2026-12-26-vein-wave-3/impl-common.md`;
`fixwave-examples-brief.md`; `fixwave-brief.md` ("After the code parts: FW-examples");
the four part reports (`fixwave-cable-report.md`, `fixwave-storage-report.md`,
`fixwave-web-report.md`, `fixwave-data-report.md`); `plans/wp/WP-FINAL-web.md`; `plans/wp/WP-03c.md`
(the example's Task 17 note and its rulings); a freshly generated app (`vein new`, then
`vein generate authentication` and `vein generate channel Comments`, in a scratch folder with its
own `BLOOD_DB`, deleted afterwards), compared file by file with `examples/blog`.

## Scope

`examples/blog/**` and this note. No framework file is edited.

## Lead rulings (binding)

Ruling W1 (lead): the example's `Site.Root` takes the site's config and calls
`vein.web.guard(req, config)` before the cable's stream and socket routes, as the generator writes
it.
Ruling S1 (lead): `Site.Root.check_head` caps concurrent disk-upload bodies per process, as
generated.
Ruling W2 (lead): `Posts.new`, `create`, `edit`, `update` and `destroy` require a signed-in reader
(`Authentication.require()`); the `Files` mount forwards an upload `POST`/`PUT` only for a
signed-in reader; reads stay public. This replaces WP-03c's ruling "the posts' create, update and
destroy actions are intentionally open to anonymous callers": that ruling no longer holds.
Ruling G1 (lead): `config/ci.toml` uses the array form; `vein ci` passes on the example.
Ruling G2 (lead): `config/deploy.yml` sets `builder.context: .`, with a README line.
Ruling W3 (lead): `AGENTS.md` is the new generated text plus the example's own additions.
Ruling G5 (lead): `db/seeds.blood` and `main.blood` follow the generated shape for seeding with
the key ring.

## Rulings (this part)

(Added as the work goes; see the end of this note.)
