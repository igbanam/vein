# Vein

Vein is a Rails-like web framework written in Blood (not Ruby): conventions over configuration,
generators, an ORM-style record layer, templates, jobs and mail, live updates with Hotwire (Turbo
and Stimulus), file uploads and deploy files, compiled into one binary.

Status: early. v0.4.0 (wave 3) is the rest of the default stack: live updates over server-sent
events and WebSocket channels, file storage with direct uploads and previews, recurring jobs and
an outbox, cache adapters, an authentication generator, `vein dev`, `vein ci` and deploy files (a
Dockerfile and Kamal config). What is new, how to upgrade an app made by v0.1.0 to v0.3.0, and the
known limits of this version are in the
[release notes](plans/wp/release-notes-0.4.0.md); what is still to come is in `plans/STATUS.md`.
PostgreSQL support is written but has not been run against a server yet, and S3 has been run
against MinIO only. The cryptography (`vein.crypto`) is unaudited (decision D2): do not use it to
protect anything that matters yet.

## Requirements

- Blood 0.0.23 (the toolchain pin is exact)
- Clang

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
    toolchain: "0.0.23"
    caps: [.Clock, .Env, .Fs, .Process, .Random, .Stdio, .Tty]
    deps: [
        Dep { name: "veincli", source: .Git { url: "https://github.com/igbanam/vein.git", tag: "v0.4.0", path: "apps/vein" }, caps: [.Clock, .Env, .Fs, .Process, .Random, .Stdio, .Tty] }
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

Put the resulting `vein` on your `PATH`; `vein about` prints `vein 0.4.0`. To build an unreleased
commit instead, replace `tag: "v0.4.0"` with `rev: "<commit>"`.

`blood` asks before it downloads a toolchain it does not have, and fails without a terminal; in a
script or CI, set `BLOOD_TOOLCHAIN_AUTO=1` so it downloads 0.0.23 without asking.

## Try it

```sh
vein new blog && cd blog
vein generate scaffold Post title:str body:str
vein db migrate
vein test
vein build
./blog serve
```

`vein new` fetches Vein's packages from GitHub at the tag matching the `vein` you built (`v0.4.0`).
To use an unreleased commit, pin it with `vein new blog --vein-rev <commit>`.

## Documents

- [Design](docs/design/2026-12-24-vein-design.md): the authority.
- [Contracts](docs/design/2026-12-24-vein-contracts.md): package seams and capability ceilings.
- [Work packages](docs/design/2026-12-24-vein-work-packages.md): how the work is cut.
- [Upgrading Blood](docs/upgrading-blood.md): how the toolchain pin moves.
- `AGENTS.md`: the guide for agents working in this repository.

The user guide (WP-42) is not written yet.

## License

See `LICENSE`.
