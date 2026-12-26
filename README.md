# Vein

Vein is a Rails-like web framework written in Blood (not Ruby): conventions over configuration, generators, an ORM-style record layer, templates, jobs and
mail, compiled into one binary. Hotwire (Turbo and Stimulus) arrives in a later wave.

Status: early. Wave 2b delivered the `vein` command line and the generators; v0.3.0 (wave 2d)
adopts Blood's `html` through the `vein.html` gate. The rest of the framework is still being built
(see `plans/STATUS.md`). Upgrading an app from v0.2.0: add `Dep { name: "html", source: .Blood }`,
change `vein.html.Markup` to `html.Html`, and replace `vein.html.escape`/`join`/`empty`/`concat`/
`when` with `html.escape_text`/`html.each`/`html.Html.empty`/`html.Html.concat`/`html.when`. The cryptography (`vein.crypto`) is
unaudited (decision D2): do not use it to protect anything that matters yet.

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
        Dep { name: "veincli", source: .Git { url: "https://github.com/igbanam/vein.git", tag: "v0.3.0", path: "apps/vein" }, caps: [.Clock, .Env, .Fs, .Process, .Random, .Stdio, .Tty] }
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

Put the resulting `vein` on your `PATH`. Until the tag `v0.3.0` is published, replace
`tag: "v0.3.0"` with `rev: "<commit>"`.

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

`vein new` fetches Vein's packages from GitHub at the tag matching the `vein` you built. Until the
tag `v0.3.0` is published, pin a commit with `vein new blog --vein-rev <commit>`.

## Documents

- [Design](docs/design/2026-12-24-vein-design.md): the authority.
- [Contracts](docs/design/2026-12-24-vein-contracts.md): package seams and capability ceilings.
- [Work packages](docs/design/2026-12-24-vein-work-packages.md): how the work is cut.
- [Upgrading Blood](docs/upgrading-blood.md): how the toolchain pin moves.
- `AGENTS.md`: the guide for agents working in this repository.

The user guide (WP-42) is not written yet.

## License

See `LICENSE`.
