# WP-2A exit fix FX-A: generator fixes from the wave 2b final review

Branch `w2b/fx-a`, from `wave-2b` at a837e89. Scope: `pkg/vein/gen/**`, `examples/blog/**`,
`apps/vein/about.blood` line 4, and one test in `tools/vein-check/graph_tests.blood`.

## What changed

1. Generated locals. Every local the generated HTML and JSON controllers, the plain controller
   and the generated tests name themselves starts with `_` (`_page`, `_draft`, `_errors`,
   `_changes`, `_saved`, `_found`, `_e`, `_req`, `_input`, `_out`, `_t`, `_ns`; in tests `_b`,
   `_listing`, `_older`, `_newer`, `_again`, `_shown`, `_sent`, `_refused`, `_theirs`,
   `_their_form`, `_their_token`, `_mine`, `_missing`, `_reply`, `_listed`, `_first`, `_made`,
   `_problem`). The `show` template's page parameter is `_page` and its `Option` bindings `_t`
   and `_d`; `new`, `edit` and `form` name no record and keep plain names. `generated_value_names`
   is now `b h out id invalid views vein sql std http config log`, and `scaffold_spec` also
   refuses a model named as the app.
2. Generated `db reset` is refused in production unless `<APP>_ALLOW_RESET=1`; `database` takes
   `env`.
3. Generated `.gitignore` adds `.blood/`, `/<app>` and `public/assets/` for every source.
4. Generated `main` logs `log.Stderr.Format.Json` in production, `.Auto` otherwise (W2B-10).
5. Dockerfile: "Run `vein build` before `docker build`"; the installer is fetched at
   `v<toolchain>` (HTTP 200 for `v0.0.22`, checked 2026-12-25); the toolchain comes from
   `VEIN_TOOLCHAIN`.
6. `pub const vein.gen.VEIN_TOOLCHAIN` (`new_app.blood`) replaces `APP_TOOLCHAIN` in
   `manifest.blood`, the literal in the Dockerfile and the literal in `apps/vein/about.blood`;
   `tools/vein-check/graph_tests.blood` tests it equals `toolchain:` in `workspace.blood`.
7. Minors: a full app's `resource` plan notes that its JSON writes need the `X-CSRF-Token`
   header; the reference note says PostgreSQL's `CREATE TABLE` fails when the referenced table's
   migration comes later; PostgreSQL `db create` says the database must already exist;
   production `web.trusted_proxies` ships commented out with the reason; `deploy.yml` says `/up`
   passes the host and TLS guards; the workspace `AGENTS.md` drops "(not committed)".
8. `examples/blog` regenerated with the real tool (`vein new blog --vein-path`, `vein generate
   scaffold Post title:str body:str`, `vein views build`), keeping `blog_extra_tests.blood` and
   the migration `20261225161522_create_posts.blood`; the diff is only what items 1-7 cause.

## Rulings

- Ruling FX-A-1: generated code names its own locals with a leading `_`, which no model name can
  have (`names_of` requires a leading letter), so the refusal list keeps only names that cannot be
  renamed: the view functions' `b`, `h`, `out` (`vein.template`, not this package), `id` (the
  record field and route parameter), the packages and namespaces the code names, `invalid`
  (`invalid_json`, the 422 answer every JSON controller shares, meets `<singular>_json`), and the
  app's own namespace — why: the review asked that `Page`, `Reply`, `Issue`, ... scaffold, and a
  prefix no model can produce removes the clash for good instead of growing a list — cost if
  wrong: generated code reads `_page` where it read `page`; renaming back means growing the
  refusal list again.
- Ruling FX-A-1a: `Problem` stays refused (`app_type_names`: an API app's tests declare
  `Problem`), and `Theirs` is refused by W1-21 (its plural is its singular), not by a local —
  why: neither clash is a generated local — cost if wrong: two names cannot be scaffolded.
- Ruling FX-A-1b: two refusals are new: a model named as the app (`Blog` in `blog`: the show
  template's `blog: blog.Blog` parameter would shadow the namespace) and `Invalid` — why: both
  produced code that does not compile — cost if wrong: two names cannot be scaffolded.
- Ruling FX-A-2: the production override of `db reset` is the variable `<APP>_ALLOW_RESET=1`,
  not a `--yes-reset-production` flag — why: `vein.DbCommand` (`pkg/vein`, not this part's path)
  parses the commands and its `Reset` has no arguments; a variable is set on purpose in the
  deploy's environment — cost if wrong: one variable to document; a flag can be added later.
- Ruling FX-A-3: production `web.trusted_proxies` is commented out (fail closed): with
  `web.force_tls` and no trusted proxy every request is redirected and the server warns at start
  (`vein.web.serve`) — why: a sample address that is not the deploy's proxy would trust forged
  forwarded headers from it — cost if wrong: a first deploy redirects until the line is set.
- Deferred: the `/up` exemption from the host and TLS guards (the `deploy.yml` comment only);
  recorded for the ledger.

## Observed, not in this part's paths

- Two generators run in the same second get the same migration version: `vein generate scaffold
  Page`, `Reply` and `resource Issue` back to back wrote three `20261225165823_*` files and one
  registration (`same db/migrations.blood`). The version comes from `apps/vein` (FX-B's path).

## Evidence

- `blood test pkg/vein/gen/`: 406 passed. With the implementation files of items 2-7 stashed,
  10 failed (the new tests and the conformance table); the 12 item-1 tests failed before the
  renames. `tools/vein-check/graph_tests.blood` failed with `VEIN_TOOLCHAIN = "0.0.99"`.
- Scratch app `examples/fxa_scratch` (removed): scaffolds `Page title:str`, `Reply body:str`,
  `Older name:str`, `Mine name:str`, resource `Issue title:str`; `vein views build`; `blood
  test`: 45 passed; `blood lint`: 0; `blood check`: ok; `VEIN_ENV=production ./app db reset`:
  refused, exit 1; with `FXA_SCRATCH_ALLOW_RESET=1`: ran, exit 0; `jobs work` logged JSON in
  production and text in development; `vein generate scaffold Views` and `Http`: refused, exit 2.
