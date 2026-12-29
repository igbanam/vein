# vein-upstream

## Purpose

`vein_upstream` follows Blood releases for Vein: it re-runs the kept probes for the facts of design
3, records a baseline of the upstream symbols Vein uses, and surveys a new toolchain against it
before a pin moves (`docs/upgrading-blood.md`). The facts, calls, stand-ins and symbols are data in
Blood beside it (contracts 26). The spikes of earlier waves are under `spikes/`, each with its own
README.

## Seams

```text
blood run vein_upstream.main -- probes [--toolchain VERSION]
blood run vein_upstream.main -- baseline [--toolchain VERSION] [--out FILE] [--symbols FILE]
blood run vein_upstream.main -- survey --to VERSION [--from FILE] [--symbols FILE] [--stand-ins FILE]
blood run vein_upstream.main -- impact [--survey DIR]
```

Every command answers 2 on a usage or I/O error.

## Guarantees

- `probes` runs each kept probe and reports which design facts still hold on the toolchain.
- `baseline` records the signatures of the listed symbols (`plans/upstream/baseline-0.0.25.json`
  is the current one); `survey` compares another toolchain against it; `impact` names what in
  Vein a survey's changes touch.

## Limits

- It reads Blood through the `blood` command found on `PATH`, whatever `BLOOD_TOOLCHAIN` says: put
  the toolchain you mean first on `PATH`.
- The symbol list is kept by hand with `tools/vein-inventory` and contracts 25 (ruling P48).
