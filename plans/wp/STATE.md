# STATE — Vein (resume map; rewritten when the shape of the run changes)

Read this first after a context reset, then the tail of `HANDOVER.md`.

## 1. Trunk

- `wave-0` head: see git log; last verified green: none yet.

## 2. Live work

| WP | Branch / worktree | Session id (model) | Stage | Next step |
|---|---|---|---|---|
| WP-00 | | | implementing | Task 1 and Task 2 of the wave 0 plan |

Queued (waiting for a strong-model slot or a dependency): everything else in `plans/STATUS.md`.

## 3. Briefs

`plans/wp/briefs/COMMON.md` only. Wave 1 briefs are written once wave 0 has shipped and the owner has given the go-ahead (D8).

## 4. Order of work

Section 7 of `docs/design/2026-12-24-vein-work-packages.md`:

```text
wave 0    WP-00 -> WP-01 -> WP-02 -> WP-03 -> WP-04 -> owner go-ahead
          WP-05 after WP-02, alongside WP-03 and WP-04
wave 1    WP-10 .. WP-19 in parallel;  WP-18 (Named) and WP-1A after WP-10;  WP-1B after WP-12
wave 2a   WP-20 WP-21 WP-22 WP-23 WP-24 WP-25 WP-26 WP-27 WP-28 WP-29 in parallel
          WP-2B after WP-22, WP-23;  WP-2C after WP-20, WP-23
wave 2b   WP-2A after all of wave 2a
wave 3    WP-31 .. WP-38 in parallel;  WP-30 after WP-34;  WP-39 after WP-38
wave 4    WP-40 WP-41 WP-42 in parallel;  then WP-3A, WP-43, WP-44 one at a time
```

## 5. Rules

`AGENTS.md` and `plans/wp/briefs/COMMON.md`. No lead rule added yet.

## 6. Open for the owner (numbered; never renumber; mark DONE, don't delete)

1. O4: client scripts for WebSocket channels, direct uploads and a rich-text editor. Left out; the lead raises it when wave 3 reaches those features.
2. O6: the Git remote and tag apps fetch Vein from. Apps use `--vein-path`; the generated Dockerfile copies a prebuilt binary until the owner says the repository exists.
3. O7: a spend or time limit for the run. None assumed; the per-wave checkpoint (D8) is where the owner can stop or redirect.

## 7+. Pause / resume entries (dated)

None.
