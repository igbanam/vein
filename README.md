# Vein

**Give your web apps a pulse.** An opinionated web framework for
[Blood](https://github.com/anomalyco/blood).

Vein is a Rails-like web framework written in Blood (not Ruby): conventions over configuration,
generators, an ORM-style record layer, templates, jobs and mail, live updates with Hotwire (Turbo
and Stimulus), file uploads and deploy files, compiled into one binary.

The website has the tour, the demos and the documentation: <https://igbanam.github.io/vein/>.

## What you get

One `vein new` writes an app that builds, passes its tests and serves a page. In v0.5.0 it has:

- **Records and pages.** Models, migrations, validations, typed routes, templates that escape
  every value by where it sits, and a scaffold generator that writes all of it with tests.
- **Live pages.** Turbo and Stimulus, vendored. A change is broadcast in the transaction that
  stores it and reaches every open page over server-sent events from the app's own process.
- **Files.** Uploads that go straight from the browser to storage (disk or S3-compatible), signed
  paths, image variants, and stills of videos and PDFs when `ffmpeg` and `pdftoppm` are installed.
- **Jobs and mail.** A queue in the app's own database, recurring jobs, mailers with previews,
  SMTP delivery.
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
vein generate scaffold Post title:str body:str
vein generate authentication
vein db migrate
vein test
vein dev
```

That is a blog with posts, a sign-in page and a passing test suite, served on port 3000.
Generating sign-in does not guard the posts: you add `Authentication.require()` to the actions
that write, as the tutorial shows. `vein new`
fetches Vein's packages from GitHub at the tag matching the `vein` you built (`v0.6.0`); to use an
unreleased commit, pin it with `vein new blog --vein-rev <commit>`. Without the dev loop,
`vein build` makes the release binary and `./blog serve` runs it.

Making the list of posts update in every open window comes down to two lines. The page listens:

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
connection catches up when it returns. Around those two lines go a partial for the list item and
the transaction itself: the
[First Pulse tutorial](https://igbanam.github.io/vein/docs/first-pulse/) has every line, and
`examples/blog` is the finished app, taken further.

## Status

Early. v0.5.0 (wave 3b) is v0.4.0 moved to Blood 0.0.25, the current Blood release as of
2026-12-27; it adds no feature. v0.4.0 (wave 3) was the rest of the default stack: live updates over
server-sent events and WebSocket channels, file storage with direct uploads and previews,
recurring jobs and an outbox, cache adapters, an authentication generator, `vein dev`, `vein ci`
and deploy files (a Dockerfile and Kamal config). What changed, how to upgrade an app made by
v0.4.0 (seven short steps, each of them run on real apps) and the known limits of this version
are in the [release notes](plans/wp/release-notes-0.5.0.md); the
[notes for 0.4.0](plans/wp/release-notes-0.4.0.md) have the steps for older apps. What is still
to come is in `plans/STATUS.md`. PostgreSQL support is written but has not been run against a server yet, and S3 has been run
against MinIO only. The cryptography (`vein.crypto`) is unaudited (decision D2): do not use it to
protect anything that matters yet.

## Requirements

- Blood 0.0.25 (the toolchain pin is exact)
- Clang

**If you have an app made by Vein 0.4.** It is pinned to Blood 0.0.23, which Blood 0.0.25 refuses
("pins Blood 0.0.23, which is older than the minimum allowed checkout pin 0.0.24"). Raise its pins
as the [upgrade steps](https://igbanam.github.io/vein/docs/upgrading/#from-0-4-0) say. If you had
exported `BLOOD_TOOLCHAIN=0.0.23` for Vein 0.4, unset it first: Vein 0.5.0 needs no such variable,
and an upgraded app is refused while it is set.

## Install `vein`

Install [Blood](https://github.com/anomalyco/blood) first; `blood` downloads the pinned toolchain
and Blood's own packages itself. No checkout of Vein or Blood is needed.

Until prebuilt binaries ship, build `vein` from a two-file host package, because only a root
package's `main` may provide `std.sys.Host` (design 9.16):

```sh
mkdir vein-host && cd vein-host
```

`package.blood`:

```text
Package {
    name: "veinhost"
    entry: "veinhost.main"
    src: "."
    toolchain: "0.0.25"
    caps: [.Clock, .Env, .Fs, .Process, .Random, .Stdio, .Tty]
    deps: [
        Dep { name: "veincli", source: .Git { url: "https://github.com/igbanam/vein.git", tag: "v0.6.0", path: "apps/vein" }, caps: [.Clock, .Env, .Fs, .Process, .Random, .Stdio, .Tty] }
    ]
    grants: [
        Grant { via: ["veincli", "vein", "config"], caps: [.Env, .Fs] }
        Grant { via: ["veincli", "vein"], caps: [.Clock, .Env, .Fs, .Random] }
        Grant { via: ["veincli", "vein.assets"], caps: [.Fs] }
        Grant { via: ["veincli", "vein.crypto"], caps: [.Clock, .Random] }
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

Put the resulting `vein` on your `PATH`; `vein about` prints `vein 0.6.0`. To build an unreleased
commit instead, replace `tag: "v0.6.0"` with `rev: "<commit>"`.

`blood` asks before it downloads a toolchain it does not have, and fails without a terminal; in a
script or CI, set `BLOOD_TOOLCHAIN_AUTO=1` so it downloads 0.0.25 without asking.

Then follow [A first example](#a-first-example) above.

## What is coming

None of this is in v0.5.0. It is planned for wave 4 (`plans/STATUS.md`), which is next now that
the move to Blood 0.0.25 is done:

- inbound mail (`vein.mailbox`) and rich text (`vein.richtext`);
- a written guide for building real applications, with every code sample compiled by a test;
- a pass that is to run every PostgreSQL path against a real server where one is available (a
  path that cannot be run is recorded as blocked);
- a hardening pass: the project's own security review against the design's security rules,
  longer fuzz campaigns and the first measured baselines (until then, no performance figure is
  quoted anywhere);
- a prebuilt `vein` binary for macOS arm64 and Linux, so installing it becomes a download.

The website says why each matters: <https://igbanam.github.io/vein/#coming>.

## Documents

- [The website](https://igbanam.github.io/vein/): the tour, the demos and the documentation
  (its source is `site/`; `docs/website.md` is its maintenance guide).
- [Design](docs/design/2026-12-24-vein-design.md): the authority.
- [Contracts](docs/design/2026-12-24-vein-contracts.md): package seams and capability ceilings.
- [Work packages](docs/design/2026-12-24-vein-work-packages.md): how the work is cut.
- [Upgrading Blood](docs/upgrading-blood.md): how the toolchain pin moves.
- `AGENTS.md`: the guide for agents working in this repository.

The user guide (WP-42) is not written yet.

## License

See `LICENSE`.
