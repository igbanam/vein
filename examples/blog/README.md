# blog

A Vein app: a Rails-like web framework written in Blood. `AGENTS.md` says where things live.

## Develop

- `vein dev`: serves the app on http://localhost:3000 and rebuilds it when a file changes.
- `vein test` runs the tests; `vein check` compiles, lints and runs Vein's own checks; `vein ci`
  runs both (`config/ci.toml`).
- `vein db migrate`, `vein routes`, `vein generate ...`: see `AGENTS.md`.
- `vein db seed` stores two readers to sign in as, in development only (`db/seeds.blood` lists
  their addresses and passwords, which are public).

## Who can write

Anyone reads: the posts, their covers and every stored file a signed path names. Only a signed-in
reader writes: the new and edit forms and creating, updating and deleting a post answer anyone
else with the redirect to the sign-in page (`Authentication.require()` in
`app/controllers/posts.blood`), and asking for an upload target or uploading a file answers anyone
else 403 (`upload_refusal` in `app/site.blood`). Comments go over the WebSocket and need a
signed-in reader too (the Comments channel rejects a page without an identity token).

Any signed-in reader may change any post: the example has users, not authors or roles. There is
no sign-up page, so a user exists only once something creates it: the development seeds here, and
in production a seed of your own (`User.register`, with a password read from the credentials,
never written in a file). Before you deploy anything built from this example, decide who may sign
in and what each of them may change.

## Rich text and comments by mail

A post's body is rich text (`vein.richtext`), written in the form's editor (Lexxy, which `vein
generate editor` added; images and files dropped into it upload straight to storage and are
embedded where they were dropped): the form's markup is sanitised when it is stored, and the show
page renders it; an empty or blank body is refused (422). A cover chosen in the form
is embedded at the head of the body, so the body shows it as a figure and the cover frame shows
its sized variants. A new cover takes the place of the embed at the very head of the body (the
old cover, or a first embed you wrote there yourself, which is swapped too); embeds further on
stay. Bodies written before
were moved into rich text by the migration `move_post_bodies_to_rich_text`.

A reader can also comment by mail. The relay delivers each message to `POST
/vein/mailbox/relay` (`vein generate mailbox Comments 'comments+*@*'` wrote it), and `jobs work`
hands a message to `comments+<post id>@<your domain>` to `Comments.receive`
(`app/mailboxes/comments.blood`): when its `From` is a reader's address, its plain text (at most
500 bytes, as a typed comment) goes live to the pages following that post's comments. The `From`
header is the sender's word: let the relay accept only mail that passes your domain's SPF, DKIM
and DMARC checks. The relay's password is `mailbox.ingress_password` in the credentials (`vein
credentials show`); `jobs schedule` sweeps settled messages nightly (`mailbox_sweep`).

## Secrets

`config/credentials.enc` holds the secrets, sealed with `config/master.key`; open them with
`vein credentials edit`. The key is never committed (`.gitignore` lists it) and never copied into
the image: production reads it from `VEIN_MASTER_KEY`, which Kamal passes from `.kamal/secrets`.
`edit` writes the plain text under `$XDG_RUNTIME_DIR/vein-credentials/` when that folder is
yours alone, else under `$HOME/.cache/vein-credentials/` (made mode 0700), never in a shared
temporary folder, into a file of mode 0600 in a folder of its own; then it overwrites that file
with zeros and removes the folder. An editor's swap or backup files there are removed but not
zeroed (`EDITOR="vim -n"` writes no swap file).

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
2. Set `MAIL_FROM` in `app/mailers/mail.blood` to your sending address, and `SITE_URL` in
   `app/controllers/passwords.blood` to the site's `https://` address (reset links start with
   it; it is never taken from a request).
3. Decide who may sign in ("Who can write" above): the seeds store no user in production.
4. `vein build` before every deploy: the image copies the compiled views in `gen/` and the built
   assets in `public/assets/`, which `.gitignore` leaves out (a new app's leaves `gen/` out too),
   so `config/deploy.yml` builds from this folder as it is (`builder.context: .`), not from a Git
   clone of the last commit.
5. `export KAMAL_REGISTRY_PASSWORD=...`: `.kamal/secrets` reads it, and the master key from
   `config/master.key`.
6. `kamal setup` the first time, then `kamal deploy`.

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
  clients behind one of its edges share one rate-limit bucket. Each server worker process
  counts on its own (the cache is in memory), so with `server.workers` above 1 a client gets up
  to that many times the limit.
- With `forward_headers: true` (kamal-proxy's default when it does not terminate TLS),
  kamal-proxy passes a client's own `X-Forwarded-Proto` through to the app, so `web.force_tls`
  trusts it unless the layer in front sets that header. Keep TLS on kamal-proxy (the default in
  `config/deploy.yml`), or have the front layer overwrite `X-Forwarded-Proto`.
- Behind a reverse proxy other than kamal-proxy, that proxy must pass the client's `Host`
  header through unchanged (the host check reads it, for the WebSocket and the event streams as
  for every page) and forward WebSocket upgrades (the `Upgrade` and `Connection` headers) to
  `/vein/cable/socket`; kamal-proxy does both.
- kamal-proxy probes `/up` over plain HTTP with the container's address as `Host`. That path,
  and only that exact path, passes the host check and the HTTPS redirect (it still gets the
  security headers), so it must never answer anything secret.
- On `SIGTERM` the app stops taking connections and finishes the requests in flight for 5
  seconds (`web.drain_ms`, 5000 unless it is set); `drain_timeout` in `config/deploy.yml`
  matches. An app that sets `web.drain_ms` in `[production]` of `config/app.toml` changes
  `drain_timeout` to the same time.
- The `jobs` role runs `blog jobs work`. For recurring jobs (`config/recurring.toml`; this
  example's clean-up job is one) uncomment the `schedule` role in `config/deploy.yml`, which runs
  `blog jobs schedule`, on one host only.
- Uploaded files are kept under `storage/` on their own volume, and the media tools run in
  `tmp/`; both, and the database's `db/`, are the only folders the app can write.
- At most four uploads are taken in at once per worker process (each body, up to 100 MiB, is held
  in memory while it arrives); a fifth is answered 503 with `Retry-After: 1`
  (`MOST_UPLOADS_AT_ONCE` in `app/site.blood`).
- A reader's page carries a cable identity token good for 12 hours. Signing out ends the page's
  socket (the script opens a new one whenever the page's token changes), but a copy of the token
  keeps naming that reader until it expires; only rotating `secret_key_base` ends it early.

## Time zones

The image installs the system's zone data (`tzdata`). `Zones.System` answers `UTC` itself; a
zone name that is a symbolic link in `/usr/share/zoneinfo` (an alias such as `US/Eastern`) is
refused upstream, so store canonical names (`America/New_York`).

## Unaudited cryptography

Vein's cryptography and TLS are pure Blood (`std.crypto`, `tls`) and have not been audited.
Production HTTPS terminates at the proxy in front of the app (kamal-proxy here). Weigh this
before the app holds data that matters.
