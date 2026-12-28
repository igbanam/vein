# vein-inventory

## Purpose

A package that names, in compiling Blood, every upstream symbol Vein relies on (contracts 25), so a
Blood release that removes or re-signs one fails to compile here first. Nothing in it runs.

## Seams

```text
blood check tools/vein-inventory
blood test tools/vein-inventory
```

`inventory.blood` holds the uses; `tools/vein-upstream/symbols.blood` lists the same symbols, and a
test there holds the two equal.

## Guarantees

- A symbol in the list is a compiled use here; a missing or re-signed upstream symbol is a
  `blood check` failure, not a run-time surprise.

## Limits

- It covers the symbols listed. A symbol a package starts to use is added to both lists and to
  contracts 25 in one commit (ruling P48), and the baseline is re-recorded.
