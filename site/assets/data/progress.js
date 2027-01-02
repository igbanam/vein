// Vein progress: the waves and the Rails parity map (design section 12).
//
// JS renders the map from this file; other copies to update are listed in docs/website.md
// ("Recording progress when a wave lands"): static wave lists, status page prose, changelog.
// - A feature landed: change that row's `status` (for example 'building' → 'built').
// - A wave finished: set its `status` to 'built' and give it a `date` ('YYYY-MM-DD').
//   Then set the next wave's `status` to 'building'. Only finished waves carry a date.
// - Status words: 'built' (merged into release and in a tagged version), 'building', 'planned',
//   'later' (an extension point for a later decision), 'not-planned' (a non-goal).
// - `wave` is free text shown as is: '1', '2 · 3' for a row split across waves, 'later', '—'.
// - `note` is optional: one short line under the feature, for rows split across waves.
// Rows follow the order of design section 12; keep each Rails area together.

export const STATUSES = ['built', 'building', 'planned', 'later', 'not-planned'];

export const STATUS_LABELS = {
  built: 'Built',
  building: 'Building',
  planned: 'Planned',
  later: 'Later',
  'not-planned': 'Not planned',
};

export const WAVES = [
  { id: '0', title: 'Groundwork', status: 'built', date: '2026-12-24', summary: 'workspace, spikes, contracts, walking skeleton' },
  { id: '1', title: 'Building blocks', status: 'built', date: '2026-12-25', summary: 'foundation and core packages' },
  { id: '2a', title: 'Records to pages', status: 'built', date: '2026-12-25', summary: 'the web stack' },
  { id: '2b', title: 'Scaffolding', status: 'built', date: '2026-12-25', summary: 'generators, the `vein` command, acceptance' },
  { id: '2c', title: 'Blood 0.0.23', status: 'built', date: '2026-12-25', summary: 'the toolchain upgrade (v0.2.0)' },
  { id: '2d', title: 'Upstream html', status: 'built', date: '2026-12-26', summary: "Blood's html behind the vein.html gate (v0.3.0)" },
  { id: '3', title: 'Live and deployed', status: 'built', date: '2026-12-27', summary: 'Hotwire, storage, cable, dev loop, deploy (v0.4.0)' },
  { id: '3b', title: 'Blood 0.0.25', status: 'built', date: '2026-12-27', summary: 'the toolchain upgrade (v0.5.0)' },
  { id: '4', title: 'Breadth and release', status: 'built', date: '2026-12-29', summary: 'inbound mail, rich text, docs held to the code, PostgreSQL and hardening sweeps, prebuilt binaries (v0.6.0)' },
  { id: '5', title: 'The rich-text editor', status: 'built', date: '2026-12-30', summary: 'Lexxy vendored, uploads through Vein, tables and code blocks kept (v0.7.0)' },
  { id: '5b', title: 'Blood 0.0.30', status: 'built', date: '2027-01-02', summary: 'the toolchain upgrade (v0.8.0)' },
];

export const PARITY = [
  { area: 'Core', feature: 'Environments, layered settings', vein: 'vein.Env, config loader', wave: '1', status: 'built' },
  { area: 'Core', feature: 'Encrypted credentials, credentials:fetch', vein: 'config/credentials.enc, <app> credentials fetch', wave: '1 · 3', status: 'built', note: 'The file and fetch in wave 1; vein credentials edit in wave 3.' },
  { area: 'Core', feature: 'Initialisers, engines, plugins', vein: 'Explicit wiring in main.blood; a plugin is a package with layers', wave: '2b', status: 'built' },
  { area: 'Core', feature: 'Console', vein: "Scripts; db console is not available; use the database's own client", wave: '—', status: 'not-planned', note: 'A generated app parses db console and answers that it is not available. Run one-off code as a script with blood run.' },
  { area: 'Core', feature: 'Local CI (bin/ci)', vein: 'vein ci, config/ci.toml', wave: '3', status: 'built' },
  { area: 'Core', feature: 'Structured event reporting', vein: 'std.Log targets', wave: '1', status: 'built', note: 'Events are std.Log records with typed fields and a documented target each; log sinks and filters are the subscribers. There is no second event bus.' },

  { area: 'Active Support', feature: 'Inflector, transliteration', vein: 'vein.inflect', wave: '1', status: 'built' },
  { area: 'Active Support', feature: 'Message verifier, encryptor, key rotation', vein: 'vein.crypto', wave: '1', status: 'built' },
  { area: 'Active Support', feature: 'Time zones, durations, time helpers', vein: 'vein.zone', wave: '1', status: 'built' },
  { area: 'Active Support', feature: 'Cache stores, fetch, counters', vein: 'vein.cache', wave: '1 · 3', status: 'built', note: 'Memory store in wave 1; database and Redis stores in wave 3.' },
  { area: 'Active Support', feature: 'Core extensions on built-in classes', vein: 'Plain functions where needed', wave: '—', status: 'not-planned' },

  { area: 'Active Model', feature: 'Validations, errors, naming, normalisation', vein: 'vein.model', wave: '1', status: 'built' },
  { area: 'Active Model', feature: 'Secure password', vein: 'Argon2id through vein.crypto', wave: '2', status: 'built' },
  { area: 'Active Model', feature: 'Dirty tracking', vein: 'The Patch shape', wave: '2', status: 'built' },

  { area: 'Active Record', feature: 'Models, create, update, destroy', vein: 'vein.record', wave: '2', status: 'built' },
  { area: 'Active Record', feature: 'Query interface, scopes, batches, calculations', vein: 'Relation<T>', wave: '2', status: 'built' },
  { area: 'Active Record', feature: 'Migrations with rollback, schema snapshot', vein: 'Migration DSL, structure.sql', wave: '2', status: 'built' },
  { area: 'Active Record', feature: 'Associations, preloading, counter cache', vein: 'Accessors and preload', wave: '2 · 3', status: 'built', note: 'Basic in wave 2; through and polymorphic in wave 3. There is no counter-cache helper: you write the UPDATE yourself.' },
  { area: 'Active Record', feature: 'Transactions, savepoints', vein: 'sql directly', wave: '2', status: 'built' },
  { area: 'Active Record', feature: 'Optimistic locking', vein: 'lock_version', wave: '2', status: 'built' },
  { area: 'Active Record', feature: 'Pessimistic locking', vein: 'lock()', wave: '3', status: 'built', note: 'FOR UPDATE on PostgreSQL; nothing is added on SQLite.' },
  { area: 'Active Record', feature: 'Enums, encryption, signed ids, bulk upsert', vein: 'Enum derive, Sealed, helpers', wave: '3', status: 'built' },
  // Design section 12 has one row, "Multiple databases, replicas", with one status (wave 3) and
  // the form "Scoped provide". It is two rows here so the untried half says so beside itself
  // (ruling W4-38: read replicas were never tried and the row stays Later).
  { area: 'Active Record', feature: 'A second database', vein: 'Scoped provide', wave: '3', status: 'built', note: 'No package code: provide another sql.Db around a call. A generated app does it for a job queue in a database of its own (queue.database).' },
  { area: 'Active Record', feature: 'Read replicas', vein: 'Scoped provide', wave: 'later', status: 'later', note: 'Never tried, and no wave schedules a test. Nothing in Vein is specific to replicas: you would provide a second sql.Db around the reads you send to one.' },
  { area: 'Active Record', feature: 'Deprecated associations', vein: 'Lint in vein check', wave: '3', status: 'built', note: 'A warning for each call of an accessor marked // vein:deprecated.' },
  { area: 'Active Record', feature: 'Callbacks with side effects, STI, lazy loading', vein: 'Explicit operations', wave: '—', status: 'not-planned' },
  { area: 'Active Record', feature: 'MySQL', vein: 'Later adapter', wave: 'later', status: 'later' },

  { area: 'Action Pack', feature: 'Routing, reverse URLs, mounts', vein: '@derive(http.Api)', wave: '2', status: 'built' },
  { area: 'Action Pack', feature: 'Sessions, cookies, flash, CSRF', vein: 'vein.web.Visit', wave: '2', status: 'built' },
  { area: 'Action Pack', feature: 'Parameters, uploads', vein: 'Params derive, multipart', wave: '2', status: 'built' },
  { area: 'Action Pack', feature: 'Filters, rescue', vein: 'Wrapping layers, http.Answered', wave: '2', status: 'built' },
  { area: 'Action Pack', feature: 'Redirects, formats, conditional GET, streaming, send_file', vein: 'vein.web helpers over http', wave: '2', status: 'built' },
  { area: 'Action Pack', feature: 'Rate limiting, host authorisation, force TLS, security headers, CSP', vein: 'Pipeline steps', wave: '2', status: 'built' },
  { area: 'Action Pack', feature: 'Markdown responses', vein: 'Format.Markdown', wave: '2', status: 'built' },
  { area: 'Action Pack', feature: 'API-only mode, CORS, OpenAPI description', vein: 'vein new --api', wave: '2b', status: 'built' },

  { area: 'Action View', feature: 'Template files, layouts, partials', vein: '.html.vein files compiled by vein.template; hand-written functions allowed', wave: '2b', status: 'built' },
  { area: 'Action View', feature: 'Helpers, forms', vein: 'vein.html, vein.view', wave: '2', status: 'built' },
  { area: 'Action View', feature: 'Fragment caching', vein: 'vein.view.cached', wave: '2', status: 'built' },
  { area: 'Action View', feature: 'HTML sanitiser', vein: 'vein.dom', wave: '1', status: 'built' },

  { area: 'Assets', feature: 'Digests, manifest, import map', vein: 'vein.assets', wave: '2', status: 'built' },
  { area: 'Assets', feature: 'CSS and JS bundlers, Tailwind', vein: 'Outside the approved list', wave: 'later', status: 'later' },

  { area: 'Hotwire', feature: 'Turbo frames, streams, broadcasts; Stimulus', vein: 'vein.turbo, vendored scripts', wave: '3', status: 'built' },

  { area: 'Action Mailer', feature: 'Mailers, multipart, attachments, deliver later', vein: 'vein.mail', wave: '2', status: 'built' },
  { area: 'Action Mailer', feature: 'Previews in development', vein: 'A generated table of preview functions', wave: '3', status: 'built' },
  { area: 'Action Mailer', feature: 'SMTP', vein: 'vein.mail.smtp', wave: '2', status: 'built', note: 'Plain delivery run against a local test server; a successful STARTTLS upgrade and implicit TLS have never been run.' },

  { area: 'Active Job', feature: 'Jobs, queues, retries, priorities, scheduling', vein: 'vein.job', wave: '2', status: 'built' },
  { area: 'Active Job', feature: 'Recurring jobs, continuations, concurrency limits', vein: 'vein.job', wave: '3', status: 'built' },
  { area: 'Active Job', feature: 'Other queue backends', vein: 'The seam allows them', wave: '—', status: 'not-planned' },

  { area: 'Active Storage', feature: 'Disk, attachments, signed URLs', vein: 'vein.storage', wave: '3 · 4', status: 'built', note: 'The nightly clean-up of unattached and temporary files in wave 4.' },
  { area: 'Active Storage', feature: 'S3-compatible storage', vein: 'vein.storage.s3', wave: '3', status: 'built', note: 'Run against MinIO only, not against AWS S3.' },
  { area: 'Active Storage', feature: 'Mirroring to a second backend', vein: 'Later', wave: 'later', status: 'later' },
  { area: 'Active Storage', feature: 'Image variants; video and PDF previews', vein: 'image; Previewer.Tools', wave: '3', status: 'built', note: 'Previews need ffmpeg, ffprobe and pdftoppm installed.' },
  { area: 'Active Storage', feature: 'Direct uploads', vein: "vein_upload.js, Vein's own script and protocol", wave: '3', status: 'built' },

  { area: 'Action Cable', feature: 'Broadcast to pages', vein: 'SSE through Turbo', wave: '3', status: 'built' },
  { area: 'Action Cable', feature: 'WebSocket channels', vein: 'vein.cable', wave: '3', status: 'built' },
  { area: 'Action Cable', feature: 'Client library', vein: "vein_cable.js, Vein's own client and protocol", wave: '3', status: 'built' },

  { area: 'Action Mailbox', feature: 'Inbound mail, relay ingress', vein: 'vein.mailbox', wave: '4', status: 'built', note: 'A relay you run posts each message to the app. Vein checks no SPF, DKIM or DMARC: the relay must.' },
  { area: 'Action Mailbox', feature: 'Provider webhooks', vein: 'Later packages', wave: 'later', status: 'later' },

  { area: 'Action Text', feature: 'Rich content model, sanitising, attachments', vein: 'vein.richtext', wave: '4 · 5', status: 'built', note: 'The rich_text field kind in the generators in wave 4; tables and code blocks kept from wave 5. Captions on embedded files are not kept.' },
  { area: 'Action Text', feature: 'Editor', vein: 'Lexxy, vendored; vein.view.rich_text_editor, vein_editor_upload.js', wave: '5', status: 'built', note: "An app gets it with its first rich_text field; vein generate editor puts it into an older app. Uploads go through Vein's own direct uploads." },

  { area: 'Testing', feature: 'Unit, request and integration tests', vein: 'Blood tests, vein.testing', wave: '2', status: 'built' },
  { area: 'Testing', feature: 'Fixtures', vein: 'Typed functions', wave: '2', status: 'built' },
  { area: 'Testing', feature: 'System tests', vein: 'Extension point', wave: 'later', status: 'later' },

  { area: 'Tooling', feature: 'New app, generators, authentication generator', vein: 'vein', wave: '2b · 3 · 4 · 5', status: 'built', note: 'Core in wave 2b; job, mailer, channel and authentication in wave 3; mailbox and the rich_text field in wave 4; the editor in wave 5.' },
  { area: 'Tooling', feature: 'Dev server with reload', vein: 'vein dev', wave: '3', status: 'built', note: 'Rebuilds and restarts the app on a change; the browser page is not reloaded for you.' },
  { area: 'Tooling', feature: 'Docker, Kamal config', vein: 'Generated files', wave: '3', status: 'built', note: 'The Dockerfile was built and run on Linux arm64 for SQLite, API and PostgreSQL apps, with Vein from a local source; kamal config was run for v0.4.0; kamal setup never was.' },
];
