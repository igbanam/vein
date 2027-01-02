# Vein

[![Listed on blood.so](https://blood.so/badges/igbanam--vein.svg)](https://blood.so/project/igbanam--vein/)

**Give your web apps a pulse.** An opinionated web framework for
[Blood](https://github.com/anomalyco/blood).

Vein is a Rails-like web framework written in Blood (not Ruby): conventions over configuration,
generators, an ORM-style record layer, templates, jobs and mail, live updates with Hotwire (Turbo
and Stimulus), file uploads and deploy files, compiled into one binary.

The website has the tour, the demos and the documentation: <https://igbanam.github.io/vein/>.

## What you get

One `vein new` writes an app that builds, passes its tests and serves a page. In v0.8.0 it has:

- **Records and pages.** Models, migrations, validations, typed routes, templates that escape
  every value by where it sits, and a scaffold generator that writes all of it with tests.
- **Live pages.** Turbo and Stimulus, vendored. A change is broadcast in the transaction that
  stores it and reaches every open page over server-sent events from the app's own process.
- **Files.** Uploads that go straight from the browser to storage (disk or S3-compatible), signed
  paths, image variants, and stills of videos and PDFs when `ffmpeg` and `pdftoppm` are installed.
- **Jobs and mail.** A queue in the app's own database, recurring jobs, mailers with previews,
  SMTP delivery.
- **Inbound mail.** `vein generate mailbox Support "support@*"` takes mail from a relay, stores
  each message once, routes it to your code by recipient and sweeps old ones.
- **Rich text, with an editor.** A `body:rich_text` field is written in Lexxy (37signals, MIT),
  vendored like Turbo: headings, lists, links, tables, code blocks and files dropped into the
  text, uploaded through Vein's own direct uploads. It is stored as markup sanitised on write and
  on render, with files embedded by signed reference.
- **Clean-up built in.** Nightly jobs remove unattached files, settled mail and expired API
  sessions; every store that holds personal data has a documented retention and deletion path,
  and the clean-up jobs have settings.
- **Sign-in from one command.** `vein generate authentication` writes users, sessions and password
  reset as code you own; API apps get bearer tokens.
- **Channels.** WebSocket channels that deny by default.
- **One binary.** The app is its own web server, job worker, scheduler and admin tool, with a
  generated `Dockerfile` and Kamal config. `vein dev` rebuilds and restarts it as you work.

Vein and Blood are both experimental. Read the status below before you rely on any of it.

## A first example

After [installing `vein`](#install-vein):

```sh
vein new blog && cd blog
vein generate scaffold Post title:str body:rich_text
vein generate authentication
vein db migrate
vein test
vein dev
```

That is a blog with posts whose body is sanitised rich text written in an editor, a sign-in page
and a passing test suite, served on port 3000.
Generating sign-in does not guard the posts: you add `Authentication.require()` to the actions
that write, as the tutorial shows. `vein new`
fetches Vein's packages from GitHub at the tag matching the `vein` you installed (`v0.8.0`); to use an
unreleased commit, pin it with `vein new blog --vein-rev <commit>`. Without the dev loop,
`vein build` makes the release binary and `./blog serve` runs it.

Making the list of posts update in every open window comes down to one line in the page and one
call in the model. The page listens:

```
<%= vein.turbo.stream_from(blog.POSTS_STREAM) %>
```

and the model broadcasts each new post, inside the transaction that stores it:

<!-- sample: repo:examples/blog/app/models/post.blood -->
```blood
vein.turbo.broadcast(POSTS_STREAM, vein.turbo.stream(.Prepend, "posts", views.posts.post(post))) catch {
    _ => fail sql.Error.Internal,
}
```

The post and its broadcast are written together or not at all, and a page that lost its
connection catches up when it returns. Around those two go a partial for the list item and
the transaction itself: the
[First Pulse tutorial](https://igbanam.github.io/vein/docs/first-pulse/) has every line, and
`examples/blog` is the finished app, taken further.

## Status

Early. v0.8.0 (wave 5b) moves v0.7.0 to Blood 0.0.30 and adds no feature. An app now names
the TLS and the cryptography it runs under, at its root: Blood's pure-Blood layers
`tls.Unaudited` and, for PostgreSQL, `crypto.Unaudited`, the same unaudited code that ran unnamed
before; and every grant in a manifest names its source. An app made by 0.7.0 moves with the steps
on the [upgrading page](https://igbanam.github.io/vein/docs/upgrading/#from-0-7-0).

v0.7.0 (wave 5) gives a `rich_text` field a real editor: Lexxy, vendored from its gem
with checksums, loaded only on a page whose form has one, and written into an app with its first
`rich_text` field (`vein generate editor` puts it into an older app); files dropped into it
upload through Vein's direct uploads and a third Vein-authored script, stored rich text keeps
tables and code blocks, and an app with the editor adds `img-src 'self' blob:` to its policy. The
editor of a newly generated app passed the release's browser pass in Chromium 159, Firefox 159
and WebKit 27.2 (`plans/wp/browser-checks-0.7.0.md`; its editing checks run again on the
released code); pasted plain text is read as Markdown and
HTML, and captions on embedded files are not kept yet.

v0.6.0 (wave 4) added inbound mail (`vein.mailbox`, `vein generate mailbox`) and rich text
(`vein.richtext`, the `rich_text` field); ran PostgreSQL apps on a real server (PostgreSQL 19 is
recommended, 15 and newer are supported, and both were run for v0.6.0); added the nightly
clean-up, with settings, and a documented retention and deletion path for every store that holds
personal data; fixed what the project's own security review found; held every code sample on the website to the code by a test, with a
README for every package and a skill for coding agents (`skills/vein/SKILL.md`); and shipped
prebuilt `vein` binaries for macOS arm64, Linux arm64 and Linux x86-64 (the last proved under
emulation only). v0.5.0 (wave 3b) moved v0.4.0 to Blood 0.0.25; v0.4.0 (wave 3) was the rest of
the default stack: live updates, channels, file storage, recurring jobs, an authentication
generator, `vein dev`, `vein ci` and deploy files. How to upgrade an app made by an earlier
version, and the known limits of this one, are on the
[upgrading page](https://igbanam.github.io/vein/docs/upgrading/). What is still to come is in
`plans/STATUS.md`. S3 has been run against MinIO only, and `kamal setup` has never been run. A
PostgreSQL server that hangs stalls every process that queries it (the app's server and its
health check, the job worker, the scheduler, the outbox relay and migrations) until it answers
(Blood's `pg` has no read deadline yet,
[anomalyco/blood#10933](https://github.com/anomalyco/blood/issues/10933)). The
cryptography (`vein.crypto`) is unaudited (decision D2): do not use it to protect anything that
matters yet.

## Requirements

- Blood 0.0.30 (the toolchain pin is exact)
- Clang 18 or newer on arm64 (Apple Clang 17 or newer on a Mac), Clang 16 or newer on x86-64; lld
  on Linux; and Git
- macOS on Apple silicon, or Linux on arm64 or x86-64
- for a PostgreSQL app, PostgreSQL 15 or newer (19 recommended)

**If you have an app made by Vein 0.5.0, 0.6.0 or 0.7.0.** It is pinned to Blood 0.0.25, which
Blood 0.0.30 refuses ("pins Blood 0.0.25, which is older than the minimum allowed checkout pin
0.0.30"). Move it to 0.8.0 with the
[upgrade steps](https://igbanam.github.io/vein/docs/upgrading/#from-0-7-0). Until then, put
`BLOOD_TOOLCHAIN=0.0.25` in front of each command in that app (`BLOOD_TOOLCHAIN=0.0.25 vein test`,
with the `vein` that made it; `blood toolchain install 0.0.25` once), and do not export it: Blood
0.0.25 cannot read what Vein 0.8.0 writes, so while it is set, the recipe below and an upgraded
app fail with "Grant has no field 'source'". An app made by Vein 0.4 is pinned to Blood 0.0.23;
the upgrading page has its steps too.

## Install `vein`

Install [Blood](https://github.com/anomalyco/blood) first; `blood` downloads the pinned toolchain
and Blood's own packages itself, and `vein` runs `blood` for you. No checkout of Vein or Blood is
needed.

### Homebrew

On macOS (Apple silicon), or Linux with glibc 2.36 or newer:

```sh
brew tap igbanam/servings
brew install igbanam/servings/vein
```

### Download

From v0.6.0 each release carries a prebuilt `vein`: for v0.8.0, `vein-0.8.0-macos-arm64.tar.gz`,
`vein-0.8.0-linux-arm64.tar.gz` and `vein-0.8.0-linux-x86_64.tar.gz`, with `SHA256SUMS`.
Download with `curl` (on macOS a browser's download is quarantined and refused):

```sh
curl -fLO https://github.com/igbanam/vein/releases/download/v0.8.0/vein-0.8.0-macos-arm64.tar.gz
curl -fLO https://github.com/igbanam/vein/releases/download/v0.8.0/SHA256SUMS
shasum -a 256 -c --ignore-missing SHA256SUMS
tar -xzf vein-0.8.0-macos-arm64.tar.gz
```

On Linux name `linux-arm64` or `linux-x86_64` instead and check with
`sha256sum -c --ignore-missing SHA256SUMS`. The Linux archives are built on Debian 13 and need
glibc 2.36 or newer (for example Debian 12 or Ubuntu 24.04); they do not start on Ubuntu 22.04 or
RHEL 9. On an older distribution, build from source. Put `vein-0.8.0-<target>/vein` on your `PATH`. A
downloaded `vein about` ends with a line naming the commit and the target it was built from.
The [installation page](https://igbanam.github.io/vein/docs/installation/) has the details.

### Build from source

For another machine, an older release or an unreleased commit, build `vein` from a two-file host
package, because only a root package's `main` may provide `std.sys.Host` (design 9.16):

```sh
mkdir vein-host && cd vein-host
```

`package.blood`:

```text
Package {
    name: "veinhost"
    entry: "veinhost.main"
    src: "."
    toolchain: "0.0.30"
    caps: [.Clock, .Env, .Fs, .Process, .Random, .Stdio, .Tty]
    deps: [
        Dep { name: "veincli", source: .Git { url: "https://github.com/igbanam/vein.git", tag: "v0.8.0", path: "apps/vein" }, caps: [.Clock, .Env, .Fs, .Process, .Random, .Stdio, .Tty] }
    ]
    grants: [
        Grant { via: ["veincli", "vein", "config"], source: .Blood, caps: [.Env, .Fs] }
        Grant { via: ["veincli", "vein"], source: .Git { url: "https://github.com/igbanam/vein.git", path: "pkg/vein" }, caps: [.Clock, .Env, .Fs, .Random] }
        Grant { via: ["veincli", "vein.assets"], source: .Git { url: "https://github.com/igbanam/vein.git", path: "pkg/vein/assets" }, caps: [.Fs] }
        Grant { via: ["veincli", "vein.crypto"], source: .Git { url: "https://github.com/igbanam/vein.git", path: "pkg/vein/crypto" }, caps: [.Clock, .Random] }
    ]
}
```

`main.blood`:

```text
namespace veinhost

pub fn main() -> u8 {
    provide { std.sys.Host } {
        veincli.run(std.os.args())
    }
}
```

Then:

```sh
blood pkg lock
blood build veinhost.main -o vein
```

Put the resulting `vein` on your `PATH`; `vein about` prints `vein 0.8.0`. To build an unreleased
commit instead, replace `tag: "v0.8.0"` with `rev: "<commit>"`.

`blood` asks before it downloads a toolchain it does not have, and fails without a terminal; in a
script or CI, set `BLOOD_TOOLCHAIN_AUTO=1` so it downloads 0.0.30 without asking.

Then follow [A first example](#a-first-example) above.

## What is coming

None of this is in v0.8.0. Each is marked Later (`plans/STATUS.md`, design section 12, ruling
W5-12):

- captions on files embedded in rich text (the editor lets a writer type one; Vein drops it on
  save, since keeping it needs a stored form of its own);
- webhooks for mail providers that deliver inbound mail by HTTP, as packages of their own;
- waiting on Blood: trusted proxies matched against the connection's address, upload bodies
  spooled to disk, `vein dev` waiting for its server on Ctrl-C;
- revoking a signed stream name or a cable token without rotating the key (it needs a design of
  its own).

The website says why each matters: <https://igbanam.github.io/vein/#coming>.

## Documents

- [The website](https://igbanam.github.io/vein/): the tour, the demos and the documentation
  (its source is `site/`; `docs/website.md` is its maintenance guide).
- [Design](docs/design/2026-12-24-vein-design.md): the authority.
- [Contracts](docs/design/2026-12-24-vein-contracts.md): package seams and capability ceilings.
- [Work packages](docs/design/2026-12-24-vein-work-packages.md): how the work is cut.
- [Upgrading Blood](docs/upgrading-blood.md): how the toolchain pin moves.
- `AGENTS.md`: the guide for agents working in this repository.
- `skills/vein/SKILL.md`: how an agent writes a Vein app; a new app's `AGENTS.md` names it.
- A `README.md` in every package under `pkg/` and `apps/`, and every tool under `tools/`: its
  purpose, seams, guarantees, limits and the personal data it keeps.

The website is the user guide: every Blood sample on it is held to the code by a test.

## License

See `LICENSE`.
