# vein-release

## Purpose

`vein_release` builds the downloadable `vein` archives (ruling W4-40; WP-44): macOS arm64 on the
host, Linux arm64 and Linux x86-64 inside `debian:trixie-slim` containers. Nothing is uploaded;
the owner uploads the archives to the tag's GitHub Release.

## Seams

```text
blood run vein_release.main -- build --out DIR [--plan] [--verbose] [--keep]
blood run vein_release.main -- linux --arch arm64|amd64 --out DIR [--plan] [--verbose] [--keep]
```

Each writes `DIR/vein-<version>-<target>.tar.gz` (`vein`, `LICENSE`, the two Hotwire licences,
`LICENSE-lexxy` and `NOTICES-lexxy` from `vendor/lexxy/`, `README.txt`) and rewrites `DIR/SHA256SUMS`. Exit codes: 0 when every step passed, 1 when one
failed or the run could not be prepared, 2 for a usage error.

## Guarantees

- The workspace must be clean: the archive is the commit its stamp names. A stamped `vein about`
  prints a last line `build <commit, 12 characters> <target>`.
- An output folder is bound to one release by a one-line record (version, commit): a run refuses a
  folder whose record names another, or archives with no record, before anything is built.
  `SHA256SUMS` lists exactly that release's archives, in the form `sha256sum -c` reads.
- The licences come from the commit, not the working tree. The unpacked binary is tried (`about`,
  `new`, `check`, `test`) before the archive is published into `DIR`.
- Inside a container, Blood's installer is run only after its SHA-256 matches
  `vein.gen.BLOOD_INSTALLER_SHA256` (the sum covers the installer script, not what it downloads).
- Child processes take argument arrays, a time limit and an environment without `*_MASTER_KEY`,
  `BLOOD_DB` or the CPU setting (a step that needs one sets it; Linux builds use
  `BLOOD_CPU=generic`). Each run's containers are named for the run, and only its own are removed.

## Limits

- **Linux x86-64 is proved under emulation only** (built and tried on an arm64 machine).
- Archives are not byte-reproducible: the sums uploaded must come from the same run as the
  archives.
- A workspace path with a space is refused. Ctrl-C leaves this run's containers and temporary
  folder (their names are printed first). A failed publish can leave a record and no archive: empty
  the folder by hand.
- macOS quarantines a binary a browser downloads; the install page downloads with `curl`.
