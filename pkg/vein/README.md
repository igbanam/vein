# vein (the kernel)

## Purpose

What every Vein app binary needs before any request: the environment (`VEIN_ENV`), the merged
settings, the master key and the encrypted credentials, the secrets service, and the admin
commands the app answers (`serve`, `db`, `jobs`, `routes`, `credentials`, `version`). The contract
is section 2 of `docs/design/2026-12-24-vein-contracts.md`.

## Seams

- `Env` (`Development`, `Test`, `Production`) and `Env.detect()`.
- `settings(env, root, prefix) -> config.Snapshot`.
- The service `Secrets` (`get(key) -> Option<std.Redacted<str>>`) with `Secrets.Live(snapshot)` and
  `Secrets.Memory(pairs)`.
- `master_key(root)`, `credentials_open(root, key)`, `credentials_save(root, key, plain)`,
  `key_ring(credentials)` (the rotation list for `vein.crypto.Keys.Live`).
- `Command` and its payloads (`ServeArgs`, `DbCommand`, `JobsCommand`, `WorkArgs`, `JobRef`,
  `RoutesArgs`, `CredentialsCommand`, `FetchArgs`); `Command.parse(args)`.
- `Error`: `UnknownEnv { name }`, `Settings { issues }`, `Credentials(vein.crypto.Error)`,
  `MasterKeyMissing`, `Usage { message }`.

## Guarantees

- `Env.detect`: `development`, `test` or `production` in any letter case; unset or empty is
  `Development` (a deployed app sets `VEIN_ENV=production`); anything else fails `UnknownEnv`.
- `settings` lays its sources over each other in this order, later winning: `[default]` of
  `config/app.toml`, the environment's section, `.env` (development only), process variables
  `<PREFIX>_<KEY>` (`__` for a dot: `BLOG_DATABASE__URL` is `database.url`), the decrypted
  `config/credentials.enc`. Tables merge key by key.
- **Lists replace.** A list (a TOML array) is one value: a list set in a later source replaces the
  earlier one whole, and an empty list clears it; a variable `<APP>_WEB__HOSTS=a,b` replaces the
  list whole. The environment replaces a list only through that bare key: `<APP>_WEB__HOSTS__1`
  replaces that one item and keeps the rest of the earlier list (it merges into the list; ruling
  L-fw-env-list). What an empty list means is the
  setting's own: an empty `web.hosts` accepts every host; an empty `web.trusted_proxies` believes
  no forwarded header.
- Every problem in the settings files is reported together in `Settings { issues }`, naming keys
  and files, never a value. A top-level table of `app.toml` that is not one of the four sections
  is reported, never ignored.
- `VEIN_ENV`, `VEIN_MASTER_KEY`, `secret_key_base` and `secret_key_base_previous` never become
  settings, so `Secrets.Live` never holds the keys; every value `Secrets` answers is
  `std.Redacted` (shown as `<REDACTED>`).
- `master_key` reads `VEIN_MASTER_KEY` when set and not empty, else `config/master.key`; a
  `VEIN_MASTER_KEY` line in `.env` is ignored. A key file whose mode grants anything to group or
  others is refused before it is read.
- `credentials_save` writes a new `config/credentials.enc.tmp` (mode 0600, refusing a file or link
  already there) and renames it over the file: a crash leaves the old file whole.
- `key_ring` wipes every master key it does not hand on; no error holds a secret or the decrypted
  text.

## Limits

- `db console` is not available: the generated `main` prints that and points at the database's
  own client.
- The kernel's `master_key` does not wipe the key's hex text it reads (the `vein` tool's
  credential commands do; see `apps/vein`).
- Rotation: set a new `secret_key_base` and move the old one into `secret_key_base_previous`;
  sessions, signed ids and tokens made under a secret that leaves the list stop verifying.
