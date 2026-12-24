# Spike S3: asset embedding (WP-04, Task 11)

> Evidence for ruling S3 at Blood 0.0.22. Not run by the gates; may stop building as pkg/ and examples/ change. Not current guidance.

## Question

Can generated Blood source embed the vendored assets as byte constants with acceptable build
time and memory? Pass: a release build of the skeleton with embedded Turbo, Stimulus and a
stylesheet takes at most twice as long as the plain build (work packages 5).

## Method

`embed_spike` is a standalone package (not a workspace member). Blood 0.0.22.

- `embed_spike stage ROOT DIR FORM CSS_KIB` copies `pkg/` and `examples/blog` into a new
  workspace at `DIR`. A workspace cannot name members outside its own folder or through a
  symbolic link ("member ... is not inside the checkout"; "a package path is a real directory
  inside the checkout"), so the copy carries the Vein packages too. With a form other than
  `none` it writes `blog/assets.blood` and a `blog assets` command that appends every constant
  to one buffer and prints the byte count, so the data reaches the binary.
- Two literal forms, both split into constants of at most 16,000 input bytes (so even the
  `\xNN` form stays under 64 KiB of source per literal):
  - `bytes`: `priv const TURBO_0: [u8; 16000] = b"\x2f\x2a..."` (4.0 source bytes per byte).
  - `text`: `priv const TURBO_0: str = "..."`, the text itself with `"`, `\`, newline and control
    bytes escaped and `$` written `$$` (1.04 source bytes per byte). Only for UTF-8 assets.
- Asset sets: Turbo (203,701 B) + Stimulus (88,680 B) + a generated stylesheet of 100 KiB
  = 394,781 B (the brief), and the same with a 1,762 KiB stylesheet = 2,096,626 B (the "about
  2 MiB" in the spike question).
- `embed_spike measure 3 DB_ROOT plain bytes text bytes2m text2m` runs, round robin over the five
  staged workspaces, three times: a cold `blood --db <new empty dir> --self-profile build
  --release blog.main` (fresh store), a warm rebuild on that store with no change, and a rebuild
  after appending a comment line to a view. Wall time is measured around the child; peak memory
  is the `peak rss:` line of `--self-profile`. An unmeasured build per workspace runs first so
  package fetching is not timed.
- Each embedded binary was run: `blog assets` printed `394781 bytes embedded` and
  `2096626 bytes embedded`, matching the inputs.

Commands, from this folder (`R` is the repository root, `S` a scratch folder):

```sh
blood build embed_spike.main -o $S/embed_spike
$S/embed_spike stage $R $S/plain none 0
$S/embed_spike stage $R $S/bytes bytes 100
$S/embed_spike stage $R $S/text text 100
$S/embed_spike stage $R $S/bytes2m bytes 1762
$S/embed_spike stage $R $S/text2m text 1762
$S/embed_spike measure 3 $S/db $S/plain $S/bytes $S/text $S/bytes2m $S/text2m
```

The machine was shared: load average 12 to 24 on 15 cores during the runs (an unrelated
process at about 370% CPU and other agents' builds). Run 1 of `plain` cold (16.6 s) is an
outlier from that.

## Raw numbers (wall ms / peak RSS MiB)

| run | variant | cold | warm | edit |
|---|---|---|---|---|
| 1 | plain | 16610 / 1661.8 | 743 / 43.0 | 2565 / 770.8 |
| 1 | bytes | 9025 / 1980.9 | 476 / 44.8 | 1224 / 915.9 |
| 1 | text | 7504 / 2191.9 | 330 / 44.1 | 1141 / 860.1 |
| 1 | bytes2m | 10177 / 1879.1 | 311 / 58.7 | 1294 / 1083.9 |
| 1 | text2m | 7783 / 1941.2 | 294 / 51.9 | 909 / 872.9 |
| 2 | plain | 8419 / 1892.6 | 317 / 42.2 | 1256 / 763.9 |
| 2 | bytes | 10318 / 1801.5 | 291 / 44.5 | 955 / 825.2 |
| 2 | text | 8807 / 1923.3 | 227 / 44.8 | 2909 / 708.2 |
| 2 | bytes2m | 15891 / 1654.4 | 532 / 58.2 | 1651 / 1087.6 |
| 2 | text2m | 8305 / 2278.7 | 227 / 51.8 | 808 / 869.3 |
| 3 | plain | 7975 / 2031.9 | 258 / 42.2 | 807 / 855.1 |
| 3 | bytes | 8403 / 1916.7 | 240 / 44.6 | 804 / 915.9 |
| 3 | text | 9149 / 1927.2 | 220 / 43.9 | 812 / 860.1 |
| 3 | bytes2m | 10364 / 1825.7 | 211 / 58.0 | 1311 / 931.0 |
| 3 | text2m | 10175 / 1872.8 | 267 / 52.2 | 981 / 735.2 |

## Medians

| variant | asset bytes | source bytes | cold ms | × plain | warm ms | edit ms | cold peak MiB | binary bytes |
|---|---|---|---|---|---|---|---|---|
| plain | 0 | 0 | 8419 | 1.00 | 317 | 1256 | 1892.6 | 5,531,281 |
| bytes | 394,781 | 1,581,568 | 9025 | 1.07 | 291 | 955 | 1916.7 | 5,944,097 |
| text | 394,781 | 410,769 | 8807 | 1.05 | 227 | 1141 | 1927.2 | 5,944,097 |
| bytes2m | 2,096,626 | 8,397,238 | 10364 | 1.23 | 311 | 1311 | 1825.7 | 7,694,369 |
| text2m | 2,096,626 | 2,155,796 | 8305 | 0.99 | 267 | 909 | 1941.2 | 7,694,369 |

Peak memory moves within the run-to-run noise (1.65 to 2.28 GiB for every variant). The edit
rebuild's peak is about 40% higher with the 2 MiB `bytes` file (median 1084 vs 771 MiB for
plain); the other variants stay within 860 to 916 MiB.

## Literal forms tried

- `b"\xNN..."` is a fixed `[u8; N]`: the declaration must state the exact `N`.
- `"..."` (a `str` constant) works for UTF-8 assets at a quarter of the source size, and built
  slightly faster. In it `$` must be written `$$`; a generator written in Blood therefore emits
  it with `"$$$$"`. `\x7f` and `\n` escapes work.
- `r#"..."#` raw strings exist (multi-line, no escapes) but there is no raw byte form: `br#"..."#`
  is refused (syntax_error).
- The 64 KiB chunking is not needed at this size: one 203,701-byte constant compiles in both
  forms (`str` and an 814,857-byte `b"..."` literal), built separately in a scratch package.

## Seam finding

`vein.assets.Embedded { pub bytes: [u8] }` (contracts 15) cannot be filled from a constant:
`Embedded { bytes: TURBO_0 }` returned in a `Vec<Embedded>`, stored in a `const` table, or with
`.clone()`, is refused with `view_escapes` ("the view is kept past what it borrows"). An owned
field works: `bytes: Vec<u8>` filled at start-up from the constant (one copy of the assets when
the process starts). This spike's accessors, which append each constant to a
`std.bytes.Bytes`, work too. Contracts 15 was amended to `Embedded.bytes: Vec<u8>` (ruling P38).

## Answer

Yes. Embedding Turbo, Stimulus and a 100 KiB stylesheet costs 1.05× (text form) to 1.07×
(`\xNN` form) of the plain cold release build; about 2 MiB costs 0.99× to 1.23×. All are well
inside the 2× limit, and peak memory does not change measurably. `Manifest.Embedded` stays.
`embed_source` should write UTF-8 assets as escaped `str` constants and other files as
`b"\xNN"` constants, and `Embedded.bytes` needs an owned type (see the seam finding); contracts
15 was amended to `Embedded.bytes: Vec<u8>` (ruling P38).
