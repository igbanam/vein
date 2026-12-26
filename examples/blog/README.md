# blog

A Vein app: a Rails-like web framework written in Blood. `AGENTS.md` says where things live.

## Develop

- `vein dev`: serves the app on http://localhost:3000 and rebuilds it when a file changes.
- `vein test` runs the tests; `vein check` compiles, lints and runs Vein's own checks.
- `vein db migrate`, `vein routes`, `vein generate ...`: see `AGENTS.md`.

## Secrets

`config/credentials.enc` holds the secrets, sealed with `config/master.key`; open them with
`vein credentials edit`. The key is never committed (`.gitignore` lists it) and never copied into
the image: production reads it from `VEIN_MASTER_KEY`, which Kamal passes from `.kamal/secrets`.

Mail in production goes out through SMTP. Set `mail.smtp.host`, `mail.smtp.port`,
`mail.smtp.implicit_tls` and `mail.smtp.username` in `[production]` of `config/app.toml`, and
put the password in the credentials as `mail.smtp.password`, never in `config/app.toml`.

## Deploy

The app ships as a Docker image (`Dockerfile`) deployed with Kamal (`config/deploy.yml`,
`.kamal/secrets`). This example's image also installs `ffmpeg` and `poppler-utils`: a post's
cover may be a video or a PDF, and its preview is made with `ffmpeg`, `ffprobe` and `pdftoppm`
(`vein.storage.Previewer.Tools`); without them such a cover shows "The cover cannot be shown."

Steps:

1. In `config/deploy.yml` set the servers, the registry and `proxy.host`; in `config/app.toml`
   set `web.hosts` of `[production]` to the same public name.
2. `vein build`: the image copies the compiled views in `gen/`.
3. `export KAMAL_REGISTRY_PASSWORD=...`: `.kamal/secrets` reads it, and the master key from
   `config/master.key`.
4. `kamal setup` the first time, then `kamal deploy`.

What the deployed app does:

- The container runs `blog serve --prepare` as the user `app`: it creates the SQLite database
  on its volume if it is missing, applies the pending migrations, then serves on port 3000.
- kamal-proxy terminates TLS and forwards plain HTTP. `web.trusted_proxies` in `[production]`
  names the Docker network range kamal-proxy reaches the app from (`172.16.0.0/12`), but the
  app does not match it against the connection, whose address it cannot see: with any entry
  listed it believes `X-Forwarded-For` and `X-Forwarded-Proto` from every peer, and says so in
  a warning at start. The app's port must be reachable only through kamal-proxy: publish no
  port of the container itself.
- The client address the rate limits count by (the sign-in limit among them) is the rightmost
  `X-Forwarded-For` entry, which kamal-proxy appends from the connection it sees. A CDN or
  another proxy in front of kamal-proxy makes that entry the front proxy's address, so the
  clients behind one of its edges share one rate-limit bucket.
- With `forward_headers: true` (kamal-proxy's default when it does not terminate TLS),
  kamal-proxy passes a client's own `X-Forwarded-Proto` through to the app, so `web.force_tls`
  trusts it unless the layer in front sets that header. Keep TLS on kamal-proxy (the default in
  `config/deploy.yml`), or have the front layer overwrite `X-Forwarded-Proto`.
- kamal-proxy probes `/up` over plain HTTP with the container's address as `Host`. That path,
  and only that exact path, passes the host check and the HTTPS redirect (it still gets the
  security headers), so it must never answer anything secret.
- On `SIGTERM` the app stops taking connections and finishes the requests in flight for 5
  seconds; `drain_timeout` in `config/deploy.yml` matches.
- The `jobs` role runs `blog jobs work`. For recurring jobs (`config/recurring.toml`) add a role
  that runs `blog jobs schedule`, on one host only.
- Uploaded files are kept under `storage/` on their own volume, and the media tools run in
  `tmp/`; both, and the database's `db/`, are the only folders the app can write.

## Time zones

The image installs the system's zone data (`tzdata`). `Zones.System` answers `UTC` itself; a
zone name that is a symbolic link in `/usr/share/zoneinfo` (an alias such as `US/Eastern`) is
refused upstream, so store canonical names (`America/New_York`).

## Unaudited cryptography

Vein's cryptography and TLS are pure Blood (`std.crypto`, `tls`) and have not been audited.
Production HTTPS terminates at the proxy in front of the app (kamal-proxy here). Weigh this
before the app holds data that matters.
