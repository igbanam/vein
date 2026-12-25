# Vein

Vein is a Rails-like web framework written in Blood (not Ruby): conventions over configuration, generators, an ORM-style record layer, templates, jobs,
mail and Hotwire (Turbo and Stimulus), compiled into one binary.

Status: early. Wave 2b delivered the `vein` command line and the generators; the rest of the
framework is still being built (see `plans/STATUS.md`). The cryptography (`vein.crypto`) is
unaudited (decision D2): do not use it to protect anything that matters yet.

## Requirements

- Blood 0.0.22 (the toolchain pin is exact)
- Clang

## Install `vein`

Until prebuilt binaries ship, build `vein` from a two-file host package, because only a root
package's `main` may provide `std.sys.Host`. The complete recipe (the `package.blood` with its
dependency and four grants, and `main.blood`) is in
[design 9.16](docs/design/2026-12-24-vein-design.md). In short:

```sh
mkdir vein-host && cd vein-host
# write package.blood and main.blood as in design 9.16, then:
blood pkg lock
blood build veinhost.main -o vein
```

Put the resulting `vein` on your `PATH`.

## Try it

```sh
vein new blog && cd blog
vein generate scaffold Post title:str body:str
vein db migrate
vein test
vein build
./blog serve
```

Until the tag `v0.1.0` is published, `vein new` cannot fetch a release: pin a commit with
`vein new blog --vein-rev <commit>` (and use `rev:` in the host package's `Dep`).

## Documents

- [Design](docs/design/2026-12-24-vein-design.md): the authority.
- [Contracts](docs/design/2026-12-24-vein-contracts.md): package seams and capability ceilings.
- [Work packages](docs/design/2026-12-24-vein-work-packages.md): how the work is cut.
- [Upgrading Blood](docs/upgrading-blood.md): how the toolchain pin moves.
- `AGENTS.md`: the guide for agents working in this repository.

The user guide (WP-42) is not written yet.

## License

See `LICENSE`.
