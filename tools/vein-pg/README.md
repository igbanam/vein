# vein-pg

## Purpose

`vein_pg` runs every PostgreSQL statement Vein renders against a real server, as named checks
(ruling W4-31; WP-3A). Package tests open no port, so this is how Vein's PostgreSQL behaviour is
exercised: on PostgreSQL 19 (recommended) and 15 (the oldest supported) before a release.

## Seams

```text
blood run vein_pg.main -- --url <postgres url> [-k <name>]... [--container <name>] [--list]
```

- `--url`: the server (it may carry a password).
- `-k <text>` (repeatable): run only the checks whose name holds the text.
- `--container <name>`: the Docker container of the server, for the restart check (skipped
  without it).
- `--list`: print the checks' names and run nothing.

Exit codes: 0 when every selected check passed; 1 when one failed or none matched `-k`; 2 with
`blocked: no server` when `--url` is absent, or for a usage error.

## Guarantees

- Each check runs in a schema of its own that it creates and drops.
- One line per check: `ok   <name>` (with `: <note>` when it measured something), `FAIL <name>:
  <message>` or `skip <name>: <why>`, then a summary naming the server's version (`SHOW
  server_version`).
- The URL is held as a `std.Redacted<str>`: it is never printed, every message has the password
  replaced by `<password>` before it is printed, and a usage error names a flag or a position,
  never an argument's text.

## Limits

- It needs a server you start (the wave's runs: Docker Hub `postgres:19` and `postgres:15` bound
  to `127.0.0.1`, a password generated per run and kept in no file). Never point it at a database
  you care about: it creates and drops schemas.
- Without a server it is reported `blocked`, never passed.
- **`--url` puts the password in the process's arguments.** The tool never prints it, but while
  it runs any user of the machine who can list processes (`ps`, `/proc/<pid>/cmdline`) can read
  the URL, password included, and a shell may keep the command in its history. Use a throwaway
  server with a password made for the run, as the wave's runs do, never a real one. A
  `--url-file` that reads the URL from a file is planned for a later wave.
