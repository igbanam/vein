# WP-17 brief: Task 10: `vein` kernel (WP-17)

Branch `w1/wp-17-kernel`, worktree `../blood-rails.worktrees/wp-17-kernel`, cut from `wave-1` (trunk `wave-1`, prefix `w1`). Merged into `wave-1` with `--no-ff` by the lead.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` (wave 1 conventions at the end of its rules).
2. `docs/design/2026-12-24-vein-design.md`: section(s) 9.1, 9.3, and decisions D1 to D12 in section 5.
3. `docs/design/2026-12-24-vein-contracts.md`: section(s) 2, 4 (the `MasterKey` items the kernel calls).
4. `docs/design/2026-12-24-vein-work-packages.md`: your row in section 6, wave 1.
5. Your note `plans/wp/WP-17.md`: create it in your first commit; rulings go there as `Ruling: what — why — cost if wrong` (P63).

## Rulings that touch this package

| # | Ruling | Why | Cost if wrong |
|---|---|---|---|
| P63 | Implementers write rulings in their own note `plans/wp/<WP>.md`; the lead copies them into `plans/wp/ledger.md` and updates `plans/STATUS.md` at merge. Implementers edit neither file. | Twelve branches appending to two shared files conflicted on every merge in wave 0. | Lead bookkeeping per merge. |
| P55 | `vein.crypto.Keys` gains `fn mac_matches(purpose: str, data: [u8], tag: [u8]) -> bool`: constant time, true when `tag` is the MAC of `data` under any entry of the rotation list. | `mac` answers under the first secret only, so `verify` could not accept a token signed before a rotation. | One more operation on every `Keys` layer. |
| P56 | `vein.crypto.MasterKey.wipe(move k: MasterKey)` is the consuming call contracts 4 promised. `Keys.Live` keeps its frozen signature and moves its secrets into a plain derived ring in its first `let` step. | Probed on 0.0.22: a `shareable` layer whose state is `Vec<MasterKey>` is refused (`layer_service_mismatch`: not `Shareable` and `Portable`); the `let` form checks and runs. | None; the signature is unchanged. |
| P57 | `vein.Env.detect()` answers `Development` when `VEIN_ENV` is unset. Production is set explicitly with `VEIN_ENV=production`. Owner decision, 2026-12-24. Design 9.1 is amended. | Blood 0.0.22 has no way for code to read the build mode, so "a release build defaults to Production, a dev build to Development" cannot be written; the owner chose the Rails default. | A deployed binary started without the variable runs in development. Hand-offs: WP-39's generated Dockerfile and Kamal config set `VEIN_ENV=production`; WP-23's `serve` logs the environment when it starts, at `Warn` when it is `Development` and the address is not loopback. |
| P58 | `vein.JobsCommand.Retry(JobRef)` and `Discard(JobRef)`, with `pub struct JobRef { @cli.Command(positional: true) pub id: str }`. The text `all` means every failed job. | `jobs retry` took no job; the kernel does not depend on `vein.job`, so the id travels as text. | WP-35 changes the payload. Hand-off: WP-27 adds `vein.job.Id.parse(text)`. |
| P64 | WP-17 starts after WP-11 merges. | The kernel's credentials functions call `MasterKey.open`, `seal`, `from_hex` and `from_secret`, which are pending until WP-11. | The kernel waits for one merge. |

Global Constraints of the wave plan apply: toolchain pin `0.0.22`; do not change a seam (a signature that cannot work is a stop-and-report); no trap reachable from input; every parser has limits, a property test and a fuzz test; keyed cryptography only in `vein.crypto`; no package README; pending rule; commit by explicit paths, never `git add -A`, never push; name unlisted upstream symbols in the report.

---

## The task

Starts after Task 3 has merged (P64).

**Files:**
- Modify: `pkg/vein/env.blood`, `settings.blood`, `secrets.blood` (add `Secrets.Live`), `credentials.blood`, `command.blood`
- Test: `pkg/vein/env_tests.blood`, `settings_tests.blood`, `secrets_tests.blood`, `credentials_tests.blood`, `command_tests.blood`

**Interfaces:**
- Consumes: Task 3's `MasterKey.from_hex`, `from_secret`, `seal`, `open`, `wipe`; `config.Loader.new`, `with_toml_str`, `with_dotenv_file`, `with_env_prefixed`, `with_override_pairs`, `finish`; `config.Snapshot.get`; `cli.parse_bytes<T>(args: [std.bytes.Bytes]) -> T fails { cli.Usage }`; the `toml` package's reader (find it with `blood map --sig 'toml.*'`); `std.sys.Fs.read_text`, `write`, `rename`, `stat`, `exists`; `std.sys.Env.var`; `std.enc` base64.
- Produces: contracts 2 complete, with `pub layer Secrets.Live(move snapshot: config.Snapshot): Secrets`. WP-2A's generated `main` calls `Env.detect`, `settings`, `master_key`, `credentials_open`, `key_ring`, `Command.parse`.

**Decisions:**
- `Env.detect()`: `VEIN_ENV` unset or empty is `Development` (P57, owner decision); `development`, `test`, `production` in any letter case are their variants; anything else is `UnknownEnv { name }`.
- `settings(env, root, prefix)` merges, later sources winning: `[default]` of `<root>/config/app.toml`; the table named by the environment in lower case; `<root>/.env` when the environment is `Development` and the file exists; process variables named `<PREFIX>_<KEY>` with the key in upper case and `__` for a dot (`BLOG_DATABASE__URL` is `database.url`); the decrypted credentials. Nested tables flatten to dotted keys. A top-level table of `app.toml` other than `default`, `development`, `test` and `production` is reported in `Settings { issues }`, so a misspelt section is not silently ignored. A missing `app.toml` is an empty source.
- Credentials in `settings`: no `config/credentials.enc` means no credentials; a file with no master key is `MasterKeyMissing`; a file that does not open is `Credentials(...)`.
- `master_key(root)`: `VEIN_MASTER_KEY` when set, else the trimmed text of `<root>/config/master.key`; neither is `MasterKeyMissing`; text that is not 64 hex digits is `Credentials(.Malformed)`. A key file whose mode grants anything to group or others (`mode & 0o077 != 0`, when the file system reports a mode) is `Usage { message: "config/master.key is readable by others: run chmod 600 config/master.key" }`.
- `config/credentials.enc` holds standard base64 of `MasterKey.seal(key, "vein.credentials", plain)` and one line feed. `credentials_save` writes `config/credentials.enc.tmp` and renames it over the file, so a crash leaves the old file whole.
- `key_ring(credentials)`: the TOML text must have `secret_key_base` (text) and may have `secret_key_base_previous` (a list of texts). The result is a linear vector, first the base then the previous ones, each through `MasterKey.from_secret`. No base is `MasterKeyMissing`; a short secret is `Credentials(.WeakSecret)`; text that is not TOML is `Settings { issues }`.
- `Secrets.Live.get(key)` answers the snapshot's value for the key as `std.Redacted<str>`, or `None`.
- `Command.parse(args)` is `cli.parse_bytes<Command>(args)`.
- No error value, log record or message built here holds a secret value, a key, or decrypted text. Messages name keys and files only.

- [ ] **Step 1: Write the failing tests**

```blood
test "the environment comes from VEIN_ENV and is development when unset" {
    provide { std.sys.Env.Test } {
        assert Env.detect()? == .Development
        std.sys.Env.TestControl.set("VEIN_ENV", "")
        assert Env.detect()? == .Development
        std.sys.Env.TestControl.set("VEIN_ENV", "production")
        assert Env.detect()? == .Production
        std.sys.Env.TestControl.set("VEIN_ENV", "Test")
        assert Env.detect()? == .Test
        std.sys.Env.TestControl.set("VEIN_ENV", "staging")
        assert (try Env.detect()).err() is .Some(.UnknownEnv { .. })
    }
}
test "later settings sources win, in the documented order" {
    provide { std.sys.MemFs, std.sys.Env.Test } {
        std.sys.write_text("/app/config/app.toml", "[default]\nport = 3000\nname = \"blog\"\n[default.database]\nurl = \"x\"\n[development]\nport = 3001\n")?
        // read `port` from settings(env, "/app", "BLOG") after adding each source in turn:
        // default only: port 3000; with [development]: 3001; with .env PORT=3002: 3002;
        // with BLOG_PORT=3003: 3003; with credentials port = 3004: 3004
    }
}
test "a section that is not an environment is reported" { ... [producton] → .Some(.Settings { .. }) ... }
test "the dotenv file is read in development only" { ... .Production ignores /app/.env ... }
test "a double underscore in a variable is a dot in the key" { ... BLOG_DATABASE__URL → "database.url" ... }
test "credentials save and open with the master key" {
    provide { std.sys.MemFs, std.sys.Random.Fixed } {
        let key = vein.crypto.MasterKey.from_hex(HEX)?
        credentials_save("/app", key, "secret_key_base = \"0123456789abcdef0123456789abcdef\"\n")?
        assert credentials_open("/app", key)? == "secret_key_base = \"0123456789abcdef0123456789abcdef\"\n"
        assert !std.sys.Fs.read_text("/app/config/credentials.enc")?.contains("secret_key_base")
        key.wipe()
    }
}
test "the wrong key does not open the credentials" { ... .Some(.Credentials(.BadSignature)) ... }
test "the master key comes from the variable before the file" { ... }
test "no master key anywhere is reported as missing" { ... .Some(.MasterKeyMissing) ... }
test "a key file others can read is refused" {
    // std.r#test.TempDir on the real file system; write config/master.key with mode 0o644 → .Some(.Usage { .. }); with 0o600 → ok
}
test "the key ring lists the current secret, then the previous ones" {
    let ring = key_ring("secret_key_base = \"0123456789abcdef0123456789abcdef\"\nsecret_key_base_previous = [\"fedcba9876543210fedcba9876543210\"]\n")?
    assert ring.len() == 2
    Vec.drain_with(move ring) { move k => k.wipe() }
}
test "a ring without a secret, or with a short one, is refused" { ... .MasterKeyMissing; .Credentials(.WeakSecret) ... }
test "secrets are answered redacted" {
    provide { Secrets.Live(snapshot) } {
        assert Secrets.get("stripe.key") is .Some(_)
        assert Secrets.get("nope") is .None
        assert !std.text.show(Secrets.get("stripe.key")).contains("sk_live")
    }
}
test "an app binary's commands parse" {
    assert Command.parse(args(["serve", "--port", "4000"]))? is .Serve(_)
    assert Command.parse(args(["db", "migrate"]))? is .Db(.Migrate)
    assert Command.parse(args(["jobs", "work", "--workers", "2"]))? is .Jobs(.Work(_))
    assert Command.parse(args(["jobs", "retry", "42"]))? is .Jobs(.Retry(_))
    assert Command.parse(args(["jobs", "discard", "all"]))? is .Jobs(.Discard(_))
    assert Command.parse(args(["credentials", "fetch", "secret_key_base"]))? is .Credentials(.Fetch(_))
    assert Command.parse(args(["version"]))? is .Version
    assert (try Command.parse(args(["serve", "--port", "70000"]))).is_err()
    assert (try Command.parse(args(["nope"]))).is_err()
}
```

`args` is a test-local helper that builds `Vec<std.bytes.Bytes>`. Add `test_caps: [.Env, .Fs, .Clock, .Random]` to `pkg/vein/package.blood` if the real-file test needs it. Run: `blood test pkg/vein/*_tests.blood`. Expected: FAIL.

- [ ] **Step 2: Implement the five files; run until every test passes**

If `config.Loader.with_env_prefixed` cannot override a key no file names, read the prefixed variables through `std.sys.Env` and pass them with `with_override_pairs`; record which in the WP note.

- [ ] **Step 3: Leak test**

```blood
test "a settings error names the key and never the secret value" {
    // credentials: port = "not-a-number-s3cr3t"; decode a struct that wants port: u16;
    // the config.Error rendered to text contains "port" and does not contain "s3cr3t"
}
```

If upstream renders the raw value for a credentials key, mark every credentials pair as secret when it enters the loader (see `config.Issue.invalid_value(..., secret: bool)`), and record it.

- [ ] **Step 4: Gates and commit**

Run gates 1, 2, 3 and 6 for the kernel's own files (`blood test pkg/vein/*_tests.blood`, `blood run vein_check.main -- pkg/vein`). Expected: all pass; no `// pending: WP-17` remains (`grep -rn "pending: WP-17" pkg` prints nothing). Report the `config`, `toml` and `cli` symbols used under "Upstream symbols". Write the WP-27 hand-off (`vein.job.Id.parse`) in the WP note.

```sh
git add -- pkg/vein/env.blood pkg/vein/settings.blood pkg/vein/secrets.blood pkg/vein/credentials.blood pkg/vein/command.blood pkg/vein/package.blood pkg/vein/env_tests.blood pkg/vein/settings_tests.blood pkg/vein/secrets_tests.blood pkg/vein/credentials_tests.blood pkg/vein/command_tests.blood plans/wp/WP-17.md
git commit -m "feat(vein): environment, layered settings, credentials, secrets, commands (WP-17)"
```
