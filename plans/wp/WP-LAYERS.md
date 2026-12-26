# WP-LAYERS (wave 3 Task 20, lead-inserted): adapter layers in their own namespace

Branch `w3/layers` from `wave-3` at 59bd01e. Brief
`.superpowers/sdd/2026-12-26-vein-wave-3/task-20-brief.md`; evidence spike S14. Owner decision F4
(2026-12-26): an adapter names its layer after the service it provides, in its own namespace.

## What changed

| Before (refused when fetched) | Now | Declared in |
|---|---|---|
| `vein.cache.Store.Db` | `vein.cache.db.Store` | `pkg/vein/cache/db/store.blood` |
| `vein.cache.Store.Redis(config)` | `vein.cache.redis.Store(config)` | `pkg/vein/cache/redis/store.blood` |
| `vein.mail.Delivery.Smtp(config)` | `vein.mail.smtp.Delivery(config)` | `pkg/vein/mail/smtp/layer.blood` |
| `vein.storage.Blobs.S3(config)` | `vein.storage.s3.Blobs(config)` | `pkg/vein/storage/s3/blobs.blood` (declaration line only) |
| `vein.cable.PubSub.Pg(config, pool)` | `vein.cable.pg.PubSub(config, pool)` | `pkg/vein/cable/pg/pubsub.blood` |
| `vein.cable.PubSub.Redis(config)` | `vein.cable.redis.PubSub(config)` | `pkg/vein/cable/redis/pubsub.blood` |

Every `needs`, argument and body is as merged; only the declared name changed. Each declaration
is `pub layer <Service>(…): vein.<parent>.<Service> needs { … }` inside the adapter's
`namespace`. Uses changed with them: package tests (blobs 76, cache db 35, redis 2, cable redis 1,
smtp 1), doc comments, `pkg/vein/storage/README.md`.

Generated apps: `vein.gen.mailer_packages()` is `["vein.mail", "vein.mail.smtp"]`; the shared
`app/mailers/mail.blood` gains `smtp_config()` and `MailDelivery(production)` delivers through
`vein.mail.smtp.Delivery` in production (Task 14's stopgap ends).

`tools/vein-check`: new rule `ForeignNamespace` (`namespaces.blood`), run by `run` on every
`.blood` file under `pkg/` with the nearest manifest's package name (`nearest_package`).

Gate 8 (`tools/vein-accept`): three steps after the host build write an app that fetches the six
adapters from the same source and pin as the host, `blood pkg lock` and `blood check` it; `blog`
gains `vein generate mailer Notifications welcome` before `db migrate`. 17 steps → 21.

## Rulings

Ruling: the AGENTS.md line keeps "Every item is `pub` or `priv`." and replaces only "Layers are
named `Service.Impl`." with the owner-approved wording — the approved text is about layers, and
dropping the visibility rule would remove an invariant the owner did not touch — cost if wrong:
the lead deletes one sentence.

Ruling: a seventh foreign declaration, found by the new rule and not by spike S14 (it scanned
`release`; WP-30a's test file is on the trunk), is renamed: `pkg/vein/turbo/frames_tests.blood`
`priv layer vein.web.Current.Framed(headers)` → `priv layer Framed(headers): vein.web.Current`
(8 uses) — the rule reads test files too, because a fetched package ships them; a test-only layer
needs no service-shaped name — cost if wrong: none (a private test helper).

Ruling: `ForeignNamespace` reads `namespace` lines and the names after `layer`, `fn`, `struct`,
`enum`, `service`, `const`, `trait`, `bundle`, `type` (with or without `pub`/`priv`). A name whose
first segment is capitalised is relative to the file (`Store.Db`, `Wire.Live.read`) and is not
read; otherwise its namespace is the segments before the first capitalised one, or all but the
last when none is (`vein.cache.read`). Text in comments and string literals (plain, block, raw)
is blanked by the existing `code_of`, so generator templates and goldens are not read. Only
`pkg/` (tools and apps are never fetched by apps; their kebab-case names have an underscore
namespace by convention); manifests are skipped — spike S14's scan method; false positives listed
there do not fire (`vein check` on the trunk tree reported only the seventh declaration above) —
cost if wrong: a lowercase relative name (`fn sub.f`) would be reported; none exists.

Ruling: gate 8's adapter app is a hand-written manifest (`adapters_manifest`): the six adapters
and `vein.crypto` from the Git source with the caps of their contracts 1 rows, `sql`, `sql.pg` and
`http` for the types the probe functions name, and the nine grants `blood pkg lock` asked for
(probed in a scratch app, `BLOOD_DB` and `BLOOD_PKG_ALLOW_LOCAL=1`; then the same app against the
trunk commit 59bd01e failed `blood check` with six "external package … cannot declare anything in
namespace" refusals, one per adapter, and passed against 4e8ac70) — `vein_accept` cannot use
`vein.gen.grants_for` without a new dependency edge — cost if wrong: when an adapter's row changes
caps or dependencies, step 5 fails with Blood's grant message, and `ADAPTERS` and the grant lines
are updated by hand.

Ruling: the adapter steps run in both modes. In `--published` mode at a tag made before this
change, step 6 fails — correctly: those tags' adapters cannot be fetched — cost if wrong: a
published-mode run against v0.1.0–v0.3.0 stops at step 6 instead of reaching the apps.

Ruling: production SMTP settings are `mail.smtp.host`, `mail.smtp.port` (587 unless set; a value
that is not a number from 1 to 65535 makes `smtp_config` `.None`), `mail.smtp.implicit_tls`
(`true`; unset means on for port 465), `mail.smtp.username`, `mail.smtp.password`, all read
through `vein.Secrets` so the password stays `std.Redacted` (WP-38b's ruling named `vein.Secrets`).
With no host, a production delivery logs at `Error` on `<app>.mail` and fails `Transport`, so the
job stays in `jobs failed`, as before. `config/app.toml` is not given the keys: it is written by
`config_files.blood`, Task 19's file; the mailer's note names them — cost if wrong: a developer
adds the keys by hand (the note and the release notes say which).

Ruling: inside the adapters, doc comments that named the parent service bare (`` `Store.read` ``,
`` `PubSub.publish` ``, `` `PubSub.Db` ``) now name it in full, since the bare name is the adapter's
layer there; prose elsewhere names the layers in full (`vein.cache.db.Store`) — cost if wrong:
none.

Ruling: `pkg/vein/storage/blobs.blood:15` (the `upload_target` doc, "`Blobs.S3` answers a
presigned `PUT`") is left for the lead: Task 19 edits that doc in parallel. Text for the merge:
"`vein.storage.s3.Blobs` answers a presigned `PUT`" — cost if wrong: one stale name in a doc.

## Evidence

- Gate 8 found one real error in the new generated text on its first run
  (`provide { vein.mail.smtp.Delivery(move config) }`: the layer reads its argument by view);
  fixed in 62a3753 and pinned by the mailer test.
- `vein check` on the renamed tree: no `ForeignNamespace` finding; with the SMTP declaration put
  back in its old form, `vein check pkg/vein/mail` reports it (line 33).

## Minors left

- Some doc-comment lines the renames lengthened run past 100 columns (36 lines, none flagged by
  `blood lint`).
- `vein.gen.a manifest of a hundred thousand dependency lines reads in one pass` needed its golden
  updated for two packages; on a loaded machine it runs near its 30 s native default (59 s wall
  with compile under `--timeout 120`). Not changed.
