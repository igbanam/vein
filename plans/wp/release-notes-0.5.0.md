# Vein 0.5.0 — what's new, and upgrading from 0.4.0

## What's new

Version 0.5.0 moves Vein from Blood 0.0.23 to Blood 0.0.25 (wave 3b; Blood 0.0.24 is skipped,
0.0.25 being a patch over it). It adds no feature and changes no API of Vein: it is the same
default stack as 0.4.0 (`plans/wp/release-notes-0.4.0.md`), built on the Blood you get when you
install Blood today.

- **The toolchain.** Vein's packages and the `vein` command build on Blood 0.0.25, and the pin is
  exact. `vein new` writes an app pinned `toolchain: "0.0.25"` that fetches Vein at `tag: "v0.5.0"`;
  `vein about` prints `vein 0.5.0` and `blood toolchain 0.0.25`.
- **Why it matters now.** Blood 0.0.25 refuses a folder pinned 0.0.23. Every `blood` command, and
  so every `vein` command that runs one, stops with

  ```
  blood: ./package.blood pins Blood 0.0.23, which is older than the minimum allowed checkout pin 0.0.24; raise the pin, or set BLOOD_TOOLCHAIN=0.0.23 (or BLOOD_TOOLCHAIN=local) if you trust this checkout
  ```

  So the 0.4.0 install recipe and every app made by 0.4.0 stopped working for anyone whose Blood
  is 0.0.25, unless `BLOOD_TOOLCHAIN=0.0.23` was exported. With 0.5.0 that variable is no longer
  needed, and it must go: an upgraded app is refused while it is set (upgrade step 1).
- **Nothing a generator writes changed but the pins.** An app made by 0.5.0 differs from the same
  app made by 0.4.0 in two files: `package.blood` (the `toolchain` line and the tag of every
  `vein*` dependency) and `Dockerfile` (the three lines that install Blood). That was measured by
  generating both and comparing them, and it is why the upgrade below is short.

What you may notice after the upgrade:

- **`vein check` names the place of a lint finding.** Blood 0.0.25 starts a lint finding with
  `path:line:col` (0.0.23 started it with the symbol). For a finding inside a compiled view,
  `vein check` now shows the template and its line (`app/views/posts/show.html.vein:1: advice
  lint[unused_needs] …`) where it used to show the generated function's name.
- **JPEG variants can differ in bytes.** Blood's `image` package changed how its JPEG encoder
  rounds. A JPEG variant made after the upgrade may differ, byte for byte, from the one 0.4.0 would
  have made from the same file, so its checksum and size can differ. Variants already stored are
  reused, not made again, so an app serves old and new ones side by side, each valid. It matters
  only if you compare variant checksums or cache variants outside Vein.

What did not change, though Blood's own release notes may make you ask:

- **Lists in settings.** Blood 0.0.24 changed how its `config` package layers a TOML list. Vein
  does not hand TOML to it, so lists in `config/app.toml` read as they did in 0.4.0, and tests pin
  it now. An environment's list is laid over the default section's item by item: `["p.example"]` in
  `[production]` over three names in `[default]` reads as `p.example` and then the default's second
  and third names. An empty list in an environment's section clears nothing: the default's list is
  read whole. A list set only in `[default]` is kept. A variable (`<PREFIX>_WEB__HOSTS`, names
  separated by commas) replaces the whole list. So the rule is the one a generated `app.toml`
  states: set each list in one section only, and use the variable when a list must be replaced
  wholesale.
- **Grants.** Blood 0.0.24 bounds what a derive from another package may write by that package's
  grants. An app that fetches Vein checks with exactly the grants `vein new` and the generators
  write; none was added or widened.

## Upgrading an app made by 0.4.0

The steps below are the ones that were run, in this order, on two apps made by the released
`vein` 0.4.0 on Blood 0.0.23 (one SQLite, one `--database postgresql`; each with `vein generate
scaffold Post title:str body:str`, `generate job Cleanup`, `generate mailer Notifications welcome`
and `generate authentication`; 115 of 115 tests passing before). After them each app's `vein check`
is clean and `vein test` passes 115 of 115 on Blood 0.0.25. See "What was run, and what was not"
for the limits of that proof.

Before step 3 nothing works with Blood 0.0.25: the old `vein`, and the new one too, show Blood's
sentence about the pin for every command that runs `blood`. That is expected. The way out is to
raise the pin, not to set `BLOOD_TOOLCHAIN`.

### 1. Unset the variable and check your Blood

```sh
unset BLOOD_TOOLCHAIN
blood --version
```

The line should start with `blood 0.0.25`. The `unset` matters if you exported
`BLOOD_TOOLCHAIN=0.0.23` to keep Vein 0.4 working (and remove it from your shell's start-up file
and your CI too). With the variable still set, the upgraded app is refused: `blood check` answers
"package.lock: `config` exceeds its package.blood edge: the ref pin (expected refs/tags/v0.0.23 for
toolchain 0.0.23; run blood pkg update)", and `vein test` ends with `refused=1`.

### 2. Rebuild `vein`

Build `vein` again from the README recipe, which now names `toolchain: "0.0.25"` and `tag:
"v0.5.0"`, and put the new binary on your `PATH`. `vein about` prints `vein 0.5.0`.

### 3. Raise the pins in `package.blood`

In the app's `package.blood`:

- change `toolchain: "0.0.23"` to `toolchain: "0.0.25"`;
- change `tag: "v0.4.0"` to `tag: "v0.5.0"` on every `vein*` dependency, the `vein.testing` line
  under `test_deps` included.

Nothing else in the file changes: the dependencies, capabilities and grants stay as they are.

### 4. Update the lock

```sh
blood pkg update
```

It moves Blood's own packages to the ones of 0.0.25 and Vein's to v0.5.0, and rewrites
`package.lock`. (`blood pkg lock` did the same in a copy of the app.)

### 5. Run Blood's migration rules

```sh
blood rewrite --to 0.0.24 --from 0.0.23
```

This is a dry run: it prints what Blood's rules for 0.0.24 would change and writes nothing. Blood
0.0.25 has no rules of its own. `--from 0.0.23` is needed because the pin has already moved
(without it the command answers "cannot rewrite backwards from 0.0.25 to 0.0.24").

In an app whose code is what the generators wrote, it ends with `0 files would change, 5 notes.`
The notes are guesses by method name and none applies: they say a `.close(...)` in `gen/views/` or
the `.send(...)` in `app/jobs.blood` "may target" `http.Pool`, which Blood removed and Vein never
used. If your own code uses a Blood API that 0.0.24 renamed, the dry run shows a diff instead;
Blood's upgrade notes say to run the command again with `--apply` (not run here: there was nothing
to apply).

### 6. The Dockerfile

If you deploy with the generated `Dockerfile`, change `0.0.23` to `0.0.25` in the three lines that
install Blood:

```
RUN curl -fsSL https://raw.githubusercontent.com/anomalyco/blood/v0.0.25/tools/install/install.sh -o /tmp/install.sh \
 && sh /tmp/install.sh --version 0.0.25 \
 && /root/.blood/bin/blood toolchain install 0.0.25
```

### 7. Check, test, build

```sh
vein check
vein test
vein build
```

`vein check` ends with `check: ok` and `vein test` passes every test. There is no migration in this
release: `vein db migrate` answers `0 migrations applied`, and the upgraded binary serves the
database the old one made.

### An app made by 0.1.0 to 0.3.0

The steps of `plans/wp/release-notes-0.4.0.md` still describe what changes in such an app's code.
Taking one straight to 0.5.0 was not run for this release.

### What was run, and what was not

Run, on both apps: steps 1 to 7 (with `BLOOD_TOOLCHAIN` never set, so step 1's `unset` itself did
nothing) and `vein ci` ("ci: ok (2 steps)"). On the SQLite app also: step 5's command without
`--from`, for its refusal; `blood check` and `vein test` with `BLOOD_TOOLCHAIN=0.0.23` set after
the upgrade, for the refusal step 1 quotes; `vein db migrate` ("0 migrations applied"),
`./shop db check` ("the schema is up to date"), and the upgraded binary served `/`, `/posts`,
`/session/new` and `/up` (200 each) from the development database the 0.4.0 binary had migrated.
`vein` 0.5.0 was built from the recipe and printed `vein 0.5.0`.

Not run:

- **The tag.** The steps were run before `v0.5.0` was tagged, against the release candidate's
  commit: `rev: "<commit>"` on a local Git source stood where the recipe and step 3 say `tag:
  "v0.5.0"`. The owner's acceptance run against the published tag closes this.
- `blood rewrite … --apply` (nothing to apply in generated code).
- Building the image from a `Dockerfile` edited by hand, and a deploy. The same three lines did
  run, in a `Dockerfile` freshly generated by 0.5.0, on Linux arm64 (see "Real runs on 0.5.0").
- The PostgreSQL app against a server (its tests need none; PostgreSQL is still not run against a
  server, see the known limits).
- An app with stored image variants, a channel, or code of its own beyond what the generators
  write.
- A machine that has only Blood 0.0.25 and never had 0.0.23.

## Real runs on 0.5.0

Two runs on the release candidate, 2026-12-27, beside the upgrade above.

- **Linux arm64, Docker, Blood 0.0.25** (`plans/wp/WP-39.md`, "Real runs on Blood 0.0.25"). A
  generated app (scaffold and authentication) and an API app were built with the generated
  Dockerfile, its installer lines unchanged and Vein copied in from a local source in place of the
  Git fetch. The full app passed its 112 tests on Linux (`blood test`, and `vein test` with a
  `vein` built there), migrated and served with `serve --prepare`, answered `/up`, refused foreign
  hosts, ran as a non-root user without the master key in the image, and stopped cleanly on
  SIGTERM with its `stopping` and `stopped` records. The API app built, served, refused a foreign
  host and stopped the same way; its tests were not run on Linux. Not run: fetching Vein from its
  Git tag inside the image (there was no `v0.5.0` tag yet), a PostgreSQL image, x86_64 Linux,
  `kamal setup` and `kamal deploy`; `kamal config` was not run again.
- **A browser on the example app** (`plans/wp/browser-checks-0.5.0.md`). The lead drove
  `examples/blog`, built on Blood 0.0.25, with Playwright and Chromium: the live index, direct
  uploads with their events, a refused checksum, channels both ways and across a server restart,
  sign-out and sign-in under Turbo, the anonymous refusals and the stop lines passed. Not run:
  Safari, Firefox, a screen reader, the terminal-editor checks, previews of a video and a PDF,
  Turbo back-navigation after an upload, two schedulers.

The two runs found the three limits marked "found by the 0.5.0 runs" below.

## Known limits in 0.5.0

Blood 0.0.25 lifts none of 0.4.0's limits: each upstream limit behind them was tried again on
0.0.25 (`plans/upstream.md`, "Re-tried on Blood 0.0.25"). The list is 0.4.0's and three more, found
by the 0.5.0 runs above. Two of the three are not new in 0.5.0, only newly seen; the third was
measured on Blood 0.0.25 only.

- A PNG file over about 16 MiB has no variants (found by the 0.5.0 runs; the same on Blood 0.0.23
  and 0.0.25). It is stored and served as a file, but Blood's `image.decode` answers `Malformed`
  for it (a file of 16,699,429 bytes decoded, one of 16,853,813 did not), so every variant fails
  `Integrity`, the answer a damaged file gets, though `vein.storage` accepts an image of up to 50
  MiB and 16,777,216 pixels for variants. A cover frame built like the example's says "The cover
  cannot be shown." The limit is on the file's size, not its pixels (a 2700×2000 PNG of 32 KB
  decodes); JPEG files of 20 and 36 MB decoded. A better answer is WP-43's; `plans/upstream.md`.
- Turbo's progress-bar style is refused by the app's own Content-Security-Policy (found by the
  0.5.0 runs; not new in 0.5.0). The policy is `default-src 'self'; script-src 'self'
  'nonce-…'`, with no `style-src`, and Turbo adds an inline `<style>` with no nonce. A browser's
  console shows one policy error on every page load of a full app, and the progress bar of a slow
  visit is unstyled. Nothing else is refused. Seen in Chromium. The fix changes a security header
  and is WP-43's. The console shows one more line, once per browser session: a 404 for
  `/favicon.ico`, which the browser asks for by itself and a new app does not have (WP-43).
- A second `blood` command in a later image layer fails on Blood 0.0.25 (found by the 0.5.0 runs;
  not measured on 0.0.23). The generated Dockerfile runs one `blood` command on the app's code and
  is not affected. A `RUN blood test` or `RUN blood check` added after its build line, and any
  `blood` command in a container started from the build stage, ends `error: cannot inspect
  "/root/.cache/blood/v1/ws/<id>" (errno 18)`, exit 2. Join the commands in one `RUN` with `&&`,
  or run `rm -rf /root/.cache/blood/v1/ws` first; both worked. `plans/upstream.md`.

- Stopping can take the whole drain. With a browser open, a stop waits the whole drain: upstream
  counts a browser's spare sockets as open requests. That is 1 s in development in a new app
  (`web.drain_ms = 1000`) and 5 s elsewhere, or in an app that has not added the setting. In
  development a request that takes more than a second is cut when the server stops. A second
  Ctrl-C does not shorten the drain (upstream reads no signal while draining; `plans/upstream.md`).
  `jobs work` says `stopping` only when the job in hand ends (it reads signals between jobs).
  `vein dev` exits at once on Ctrl-C while its server drains in the background (up to the drain
  time), still holding the port, and its `stopping` and `stopped` records are not shown.
- Upload bodies are held in memory before the handler runs (Blood 0.0.25 has no body spooling); the
  bound is the per-process cap of 4 concurrent disk-upload bodies in `Site.Root`, up to 100 MiB
  each.
- `web.trusted_proxies` is not matched against the peer (upstream gives the app no address): with
  any entry the app trusts `X-Forwarded-For` and `X-Forwarded-Proto` from every peer. Publish no
  port of the container (Kamal publishes none for a proxied role); CIDR matching is planned.
- Unattached blobs and stale `.tmp` files are not cleaned (WP-43); an upload target can be
  requested 60 times an hour per client, each up to 100 MiB (6 GB an hour per client) until then.
- Replies the process root answers itself (`Site.Root`: the cable's stream and socket replies, and
  the disk-upload route's refusals before the body: 404, 422, 503) write no access log; only a
  guard refusal is logged (through `finish_early`, masked). Requests for an upload target go
  through `Site.Web` and are logged.
- One holder of a valid upload token can occupy all 4 upload slots with slow or aborted uploads for
  up to two minutes at a time (a target stays valid for an hour); require sign-in for upload
  targets, as the example app does.
- The cable: past 64 listened topics the SSE pump reads each topic only every few ticks, so live
  latency grows; SSE topics and socket streams share one `PubSub` namespace; a close frame after a
  partial write can arrive as 1006; `vein.cable.pg` publishing inside your own transaction holds
  its per-topic lock until you commit; a retried 100th publish can store a message twice.
- A generated PostgreSQL app opens the cable's pool with default size and timeouts; while
  PostgreSQL is down, one listen attempt per back-off window (5 s doubling to 60 s) can wait inside
  the server tick for the connect timeout (WP-3A sets a pool of one with a short timeout).
- `db seed` and `db reset` open the key ring, so they need `config/master.key` (or
  `VEIN_MASTER_KEY`) and the credentials file, also in CI.
- The PostgreSQL job claim can exceed a concurrency limit in a narrow race (a key appearing between
  the lock statement and the claim) and locks every open key (WP-3A, lead ruling D45).
- A recurring job is pushed at most once per fire time, except after a push with an unknown outcome
  (it failed after committing), which is retried and may run twice.
- Signed stream names and 12-hour cable tokens cannot be revoked short of rotating the key; a
  sign-out elsewhere does not close an open socket. Redis cable counters never expire: run Redis
  with `maxmemory-policy noeviction`.
- A recorded `Integrity` or `TooLarge` failed still is cleared only by `purge`; a `Timeout` is
  retried after an hour. Tool children (`ffmpeg`, `pdftoppm`) have no memory limit of their own.
- Previews, analysis and S3 retries block the single-threaded server for every other request of
  the worker: make previews in a job and answer only recorded previews from a request.
- Rate limits count per worker process.
- PostgreSQL behaviour (the claim, `vein.cable.pg`, locks) is recorded SQL, not yet run against a
  server (WP-3A).
- `vein.storage.s3` has been run against one real S3 server, not against AWS S3 itself: MinIO
  built from source (commit `7aac2a2c5b7c`, 2026-02-12; its images are no longer public), on
  loopback, path style over HTTP, on Blood 0.0.23; the run was not repeated on 0.0.25. Stores,
  reads, ranged reads, `exists`, `remove`, the error mapping (missing key, missing bucket, wrong
  credentials), presigned downloads (signed type and disposition, refused when changed or expired),
  presigned direct uploads (length, type and checksum pinned) and the retry on refused connections
  behaved as documented; no defect was found. Not yet checked: virtual-hosted addressing with TLS,
  a region other than `us-east-1`, policies other than the root user's, bucket CORS with a real
  browser's direct upload, and the retry on 5xx replies and timeouts. The run is repeatable by hand
  (`plans/wp/WP-33.md`).
