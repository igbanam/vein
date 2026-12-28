# WP-40g (wave 4 Task 5): generators for inbound mail and rich text

Branch `w4/wp-40g` from `wave-4` at 6ca50aa. Brief `plans/wp/briefs/WP-40g-brief.md` (with both
addenda); task text `.superpowers/sdd/2026-12-27-vein-wave-4/task-5-brief.md`.

Read: `impl-common.md`, the task brief, the WP brief and its addenda, `AGENTS.md`, `COMMON.md`
("Wave 4 conventions"), contracts 22, 23, 28 and 29, the ledger's "Wave 4 (lead)", and the
generators `job`, `mailer`, `channel`, `authentication`, `kinds`, `model`, `scaffold`,
`scaffolding`, `templates`, `resource`, `api_controller`, `app/site.blood`, `app/main_file.blood`,
`app/config_files.blood`, `app/api.blood`, and `apps/vein` (`cli`, `generate_cmd`, `planner`,
`apply`, `secrets`, `credentials_cmd`).

## Status: blocked on the relay's place (W4-17, contracts 23)

W4-17 puts the relay route on `Site.Root` at three anchors inside it (`// vein:root-routes`,
`// vein:root-heads`, `// vein:root-handlers`). As written that cannot work in a generated app:

1. The root must judge the password in `check_head`. The password is a credential
   (`mailbox.ingress_password`), so `Site.Root` must reach a source of it (`vein.Secrets`, or a
   service of the generator's holding it). `Site.Root`'s `needs` line has no anchor, and its
   handler also needs `sql.Db` and `vein.storage.Blobs` (for `vein.mailbox.accept_then`), which
   it does not name today.
2. Whatever is added to `Site.Root`'s `needs` must then be provided by every `provide` that
   provides `Site.Root`. `main.blood` can be reached (`// vein:layers`, `// vein:services`), but
   the app's own tests cannot: `app/app_tests.blood` provides `Site.Root(test_config())` in 24
   tests, none with a credential source, and has no anchor. Probe (scratch app from `vein new`
   at 6ca50aa, outside the repository, own `BLOOD_DB`): adding `vein.Secrets` to the root's
   `needs` makes `blood check` refuse 24 definitions of `app/app_tests.blood`, each
   `missing_provider: layer Site.Root needs vein.Secrets, which nothing provides here`. So
   `vein generate mailbox` would leave an app whose tests do not compile.
3. The slot state for "at most two bodies at once" needs a field of the layer (no anchor
   there), and giving a slot back where the upload route does it (`on_send`, `on_close`) needs
   two more places with no anchor.

Recommended (proved by a probe in the same scratch app, `blood test`: 1 of 1): the relay is a
process root of its own that wraps `Site.Root`. Blood 0.0.25 accepts a layer for
`http.Exchange` that needs `http.Exchange`; provided after `Site.Root`, it is the server's
exchange, answers its own route and hands every other call to `Site.Root` (`routes`,
`check_head`, `handle`, `on_send`, `on_close`, the rest by default). The probe's wrapper had its
own route with its own body plan, a `Shared<Mutex<..>>` field, `vein.Secrets` in its `needs`;
through `http.TestServer` its route answered it, a cable stream still answered 404 from
`Site.Root`, and a 100 MiB upload head with a forged token still answered 404 before its body.

- `app/mailboxes.blood` (first `generate mailbox`) declares `pub layer MailRelay(config:
  vein.web.Config): http.Exchange needs { http.Exchange, vein.Secrets, sql.Db,
  vein.storage.Blobs, vein.crypto.Keys, std.sys.Clock, std.Log }` with the ten requirements of
  addendum 2, its two slots in its own field, given back in `handle`, `on_send` and `on_close`
  (requirement 3 in full), and an old slot taken back after two minutes.
- `Site.Root` and the app's own tests do not change; the three root anchors are not needed.
- One anchor instead: `main.blood`'s `serve_site` provide, written over lines by `vein new` from
  0.6.0 with `// vein:roots` after `Site.Root(web), Site.Tick,` (contracts 23: the three
  `app/site.blood` rows become one `main.blood` row). `generate mailbox` inserts `MailRelay(web),`
  there; an app made before 0.6.0 gets one `skip` line saying where to add it.
- The relay's tests (`app/mailboxes_tests.blood`) provide `MailRelay(test_config())` after
  `Site.Root(test_config())`, with `vein.Secrets.Memory([...])`.

The alternative that keeps W4-17's anchors in `Site.Root`: `vein new` writes the root's `needs`
with `vein.Secrets, sql.Db, vein.storage.Blobs` always, a fourth anchor for a field, and
`vein.Secrets.Memory([])` in each of the 24 test `provide`s; slots given back only in `handle`
and by age unless two more anchors (`on_send`, `on_close`). More lines of `vein new` change, the
example app's root changes, and requirement 3 is met less well.

The `rich_text` kind (Step 4) does not depend on this and is not started.

## Smaller points found while designing (my defaults on resume unless the lead rules otherwise)

- `config/recurring.toml` has no anchor, so the nightly `MailboxSweep` task cannot be added.
  Default: `vein new` writes `# vein:recurring` as the file's last line (`app/config_files.blood`
  is in my file list; contracts 23 gains the row); an older app gets a `skip` line with the task.
- A second mailbox, or a second model with a `rich_text` field, must not write the shared file,
  the table's migration or the package again (`vein generate` refuses a second migration of the
  same name). Default: the `vein` tool tells the generator (`mailbox(app, name, pattern, version,
  database, first)`; `model`/`resource`/`scaffold` gain `rich_text_table: bool = false`), read
  from whether `app/mailboxes.blood` and a `*_create_vein_rich_texts.blood` migration exist.
  Contracts 22 text for the lead.
- The job settles `failed` on `Malformed` before routing (addendum 2, requirement 6), so it
  parses the entity once and routing reads it: `route_mail(inbound, entity)` (W4-17 wrote
  `route_mail(inbound)`).
- `run_job` cannot name `sql.Db` or `vein.storage.Blobs` (as for the reset job, 38c), so the
  worker side is a service in `AppServices` whose layer opens the app's database itself (by
  engine, as `PasswordResetMail` does) and `vein.storage.Blobs.Disk("storage")`, the store
  `serve_site` uses; an app that moves its files elsewhere changes both.
- API apps: `vein.richtext.write` needs `vein.storage.Blobs` and always reads and writes
  `vein_attachments` (it detaches before it attaches), which an API app does not have. Default:
  an API app's first `rich_text` migration also creates the storage tables, and the JSON
  controller gives `write` a `vein.storage.Blobs.Memory` of its own (an API app stores no file,
  so no embed is ever kept). Contracts 29 text for the lead.
- Patterns are embedded in generated source as string literals; the generator accepts ASCII
  letters, digits and `. _ + - * @` only, besides W4-14's limits, and a `*` on the domain side
  only as the whole domain or a whole first label (`*@*.example.com`, never `*@*example.com`;
  addendum 2, requirement 7).

## Rulings

Ruling: stop at the relay's place rather than add anchors or `needs` to `Site.Root` — W4-17 and
contracts 23 fix the three anchors and the file list grants `app/site.blood` for them only; any
working shape changes what `vein new` writes beyond them (impl-common: a seam that cannot work as
written is a stop-and-report) — cost if wrong: one round trip.
