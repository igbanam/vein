# Blood upgrade survey: 0.0.19 to 0.0.22

17 findings.

## Break (2)

Fix in the packages named; no ruling needed.

- **sql.sqlite.Memory**: touches vein.testing
  - before: `pub layer Memory: sql.Db, Sqlite fails { sql.Error }`
  - after: `pub layer Memory: sql.Db, Sqlite needs { std.sys.Clock } fails { sql.Error }`
- **std.sync.Mutex.with_try**: touches vein.web
  - before: `pub fn Mutex.with_try<T: ?Discard + std.Portable, R: ?Discard>(m: view Mutex<T>, body: |mut T| -> R from { body } fails E) -> R fails E`
  - after: `(absent)`

## FactFlipped (2)

Re-run the reasoning behind each C-numbered call named, rule on it and record the ruling in plans/wp/ledger.md; a D-numbered decision goes to the owner.

- **F17 static_file**: touches vein.web
  - before: `Refused: [load] rejected unbound_name: http.Precondition (probe.blood) at probe.blood:8:36`
  - after: `Passes`
- **F18 sealed_field_read**: touches all Vein packages
  - before: `Passes`
  - after: `Refused: [check] rejected sealed_field_read: raw (sealed_field_read.peek) at probe.blood:4:37 (expr 0)`

## StandInOvertaken (1)

Decide whether to retire the stand-in for the upstream name; record the call. Adding or swapping a dependency goes to the owner.

- **static files**: touches vein.web
  - after: `http.serve_file`

## Convention (12)

Re-read the guide topic and bring code and docs in line; no ruling needed.

- **language**
  - before: `03feadf1a11b0b84136f3283cd1c93e2455731e743cb7bc220fb1730d44ce6ea`
  - after: `33741efd75d952f8f14ff06983d14391e3a8e188aed27972e8b3e82ef2797258`
- **ownership**
  - before: `4feff77606080537d874b69851422be5efa3917624c0b77615a7ee1906870570`
  - after: `d77b080d2be9709ad81e8d80620f3d4921c5a647d735b1b4555a5017edf1011d`
- **effects**
  - before: `18c103632cdbb4a1e822a8ad34bc74f5e402e10417a326c891498d8dad2ab462`
  - after: `7b4878b8523931a5df10e89777c203fc43bdca0b7074d5aa543217a5500fe199`
- **bytes**
  - before: `18a72d01568ece23abcfb636ea9cee0fef76362e6542f99df5c2c0f648ab13cb`
  - after: `cb41cf264634418167514556ad27eb374020379ffae8253a1031ea459cb959c7`
- **packages**
  - before: `62eaa96a5823e41aeefdb3ae7158a50c78958367df215f808e49f39fc468d04f`
  - after: `9fc8f5acff4cdd550e68b3ec24e0de49427248daeb78ea8300fcf3525663cd30`
- **concurrency**
  - before: `541f013e338cfb1b057a9499c466653d01485f9879dd7bba2613384d323bcfc9`
  - after: `58ae25f09799aff2b059051af4c711e58a3511380d9420e9ef81269c2e7a89d6`
- **testing**
  - before: `81e072dd291a15d0a05f03011c44066f03128693f403f499de3d3f9b5b289842`
  - after: `9bd6dff59992e06efa96f8fa05bf97e66c40309f5bed65ba8080d02b6c41e32e`
- **ui**
  - before: `a63b8546f07eb6fbc85cb6f47eab000d5e20cf7986f322851ab212e004f6471e`
  - after: `19919c95a32d7cbbe61d71f05e43db5f77337b6ff64cf360b6d1a0afc9c13849`
- **perf**
  - before: `5cfe1e373267abad96783210d0b339d31f74e1dc5c1e449dd3c8b38109c01a08`
  - after: `f777519d53a012b8fef4a48de3313dad76505293231b72fce25c4f84a2a2de69`
- **ffi**
  - before: `e42153a153c309dfa27328633b71b901f83d2f3f796eefd5b3dcff43472dcb2f`
  - after: `3af6d1c09f9ebd94f68fde9232e4dad50a6c5425e5e6db9f2f11cb66cb1d0021`
- **naming**
  - before: `a2746cf775754afa2a0d18ff49b65dd991daa074ff8774917f73371ce8b30723`
  - after: `cecf59005de1cef7ab2d50aef4ea2f146185809a674b5d318fadddcd4082140c`
- **traps**
  - before: `198fbb1c9e9e78b3f55239eac6f5f8bb0cd2cfaddb03804ee6d7af6b37463f4a`
  - after: `e1eecb738d3b757b117ab7feece0ec7a18dbb00212d671c9a1c76634684dcf78`

## Blocked (10)

Not compared, because a tool run failed. Never read these as changes; re-run when the cause is fixed.

- 0.0.19 signature derive:http.Query: blocked: show --expanded: [load] rejected unbound_name: http.serve_file (vein-inventory/inventory.blood) at vein-inventory/inventory.blood:86:5
- 0.0.19 signature derive:http.Api: blocked: show --expanded: [load] rejected unbound_name: http.serve_file (vein-inventory/inventory.blood) at vein-inventory/inventory.blood:86:5
- 0.0.19 signature derive:std.Json: blocked: show --expanded: [load] rejected unbound_name: http.serve_file (vein-inventory/inventory.blood) at vein-inventory/inventory.blood:86:5
- 0.0.19 signature derive:sql.Table: blocked: show --expanded: [load] rejected unbound_name: http.serve_file (vein-inventory/inventory.blood) at vein-inventory/inventory.blood:86:5
- 0.0.19 signature derive:sql.Row: blocked: show --expanded: [load] rejected unbound_name: http.serve_file (vein-inventory/inventory.blood) at vein-inventory/inventory.blood:86:5
- 0.0.19 signature derive:sql.Patch: blocked: show --expanded: [load] rejected unbound_name: http.serve_file (vein-inventory/inventory.blood) at vein-inventory/inventory.blood:86:5
- 0.0.19 signature derive:sql.Params: blocked: show --expanded: [load] rejected unbound_name: http.serve_file (vein-inventory/inventory.blood) at vein-inventory/inventory.blood:86:5
- 0.0.19 signature derive:config.Config: blocked: show --expanded: [load] rejected unbound_name: http.serve_file (vein-inventory/inventory.blood) at vein-inventory/inventory.blood:86:5
- 0.0.19 signature derive:bind.Pack: blocked: show --expanded: [load] rejected unbound_name: http.serve_file (vein-inventory/inventory.blood) at vein-inventory/inventory.blood:86:5
- 0.0.19 probe watch_dep: blocked: pkg: `walk` exceeds its package.blood edge: transitive dep 'walk' (via watch -> walk) requires caps: [] and allow_ffi: false unless a root Grant approves this tree (blake3:93dabafa80fafaf00dbc83bd6d2d36e446a9a8f9e37697cdaa3f169ce7d051b0); ffi (0 c_sources, 0 libs); add to grants: Grant { via: ["watch", "walk"], caps: [.Env, .Fs], allow_ffi: true }
