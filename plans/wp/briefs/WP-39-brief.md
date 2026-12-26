# WP-39 brief: Task 16: deploy generator templates (WP-39)

Task 16 of `docs/superpowers/plans/2026-12-26-vein-wave-3.md` (the lead gives you the task text). Branch `w3/wp-39-deploy`, worktree `../vein.worktrees/wp-39-deploy`, cut from `wave-3` (prefix `w3`). Merged `--no-ff` by the lead. Slot 1, last of the chain, after Task 15 (WP-38 fully merged).

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 3 conventions").
2. This brief.
3. Your row in `plans/STATUS.md`: WP-39.
4. `plans/wp/ledger.md`: "Wave 2b", "Wave 2c" (W2-31 and the proxy rulings), "Wave 2d", "Wave 3 (lead)" (W3-11, W3-26, PF-0, PF-23, Q8).
5. `docs/design/2026-12-24-vein-design.md`: 9.17, 10.1, 10.4 (drain, workers), D2.
6. `docs/design/2026-12-24-vein-contracts.md`: 12 (`Config.health_path`), 2 (`ServeArgs.prepare`), 22, 1.
7. `docs/design/2026-12-24-vein-work-packages.md`: WP-39 row.
8. Your note `plans/wp/WP-39.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## Scope and paths

- Create `pkg/vein/gen/generators/deploy/` (the Dockerfile, `config/deploy.yml`, the `.kamal/secrets` template, README text; moved from `generators/app/deploy_files.blood`, which then calls into `deploy/`); tests.
- Handed over (W3-2, **with PF-0's correction**): `pkg/vein/web/pipeline/early.blood` and `pipeline.blood` (the web guards; there are no `before*.blood` files, only `before_tests.blood`), `serve.blood`, and their tests. Nobody else touches them in wave 3 after Task 1's `tick_ms`.
- Not yours: `generators/app/config_files.blood` and `assets_files.blood` (Tasks 19 and 13).

## Seams as built by Task 1b

- `vein.web.Config.health_path: str = "/up"` is a field only; its behaviour is yours (W3-26). `ServeOptions.tick_ms` is real, passed through the private `server_config_of(options, config, addr, reuseport)` in `pipeline/serve.blood`.
- `ServeArgs.prepare` is real in the kernel; the `serve --prepare` behaviour (create, migrate, serve) is Task 14's, so the Dockerfile `CMD` can use it.

## Rulings that bind this task

- **W3-26**: `config.health_path` is checked by exact path match before the host guard and the TLS redirect; a request to it still gets the security headers. Kamal's probe reaches the app over plain HTTP with the container's address as `Host`. Tests: `Host: evil.example` and plain HTTP to `/up` answer 200; any other path keeps 403 and the redirect.
- **W3-11**: the Dockerfile `CMD` is the argument array `["./<app>", "serve", "--prepare", "--addr", "0.0.0.0", "--port", "3000"]`; no shell hook (C18).
- Dockerfile (design 9.17): `ENV VEIN_ENV=production` (P57); the runtime stage installs `tzdata` and `ca-certificates`; `STOPSIGNAL SIGTERM`; `HEALTHCHECK` is left to Kamal. `deploy.yml`: `env.clear: VEIN_ENV: production`, `env.secret: [VEIN_MASTER_KEY]`, `proxy: { app_port: 3000, healthcheck: { path: /up } }`, `volumes` per database (unchanged), `drain_timeout` matching `config.drain`. `config/app.toml` production: `trusted_proxies` set to `172.16.0.0/12` (the Docker bridge range kamal-proxy uses), with the comment that it must match the proxy (D2, W2-31). The generated README carries the "unaudited cryptography" notice (D2, F12), the deploy steps, and the zone-data note: `Zones.System` answers `UTC` itself and alias names that are symlinks in `/usr/share/zoneinfo` are refused upstream.
- `serve --workers`: the parent logs each child's real pid and the decoded exit status (the "pid=0" and "Unknown error: 0" item), tested through the recording process runner; `finish_early`'s doc says 64 characters, not 200 (W2-40).
- No generated file contains a master key; golden tests pin every deploy file.
- **PF-23** (real runs, Q8 (a)): the real Docker run first tries a build context that carries the trunk's Vein as a local path source, so `serve --prepare` and the `/up` exemption are what is tested. If Docker cannot build that (an image can fetch Vein only from a published Git source and agents never push), record the `--prepare` and `/up` checks as **blocked**; Task 18 or the owner's checkpoint then runs them against the published `v0.4.0` (v0.3.0 lacks both). The fallback build generates `demo` with `--vein-tag v0.3.0` and replaces its `Dockerfile` and `config/deploy.yml` with your templates, then `docker build`, `docker run`, `GET /up` answers 200; record the commands and results. Never push or publish. P41: inside the container, `serve --workers 4` and 200 new connections; count per worker from the request logs; record the spread.
- Edit files with the edit tool; no Python, `sed` or `perl`.

## Named risks you pin

The `/up` exemption is an exact match (not a prefix) and security headers still apply (an app that serves secrets at `/up` would expose them over HTTP; document it); the Dockerfile and deploy config never embed `VEIN_MASTER_KEY`; `env.secret` names it only.

## STATUS hand-offs this task closes

WP-39 row: (P57) `VEIN_ENV=production` in the generated Dockerfile and Kamal config; (WP-16/WP-17) zone data (README note). STATE 7 routed here: Kamal `/up` exempt from the host and TLS guards; `serve --workers` `pid=0` and "Unknown error: 0"; `finish_early` doc; P41 connection spread of `serve --workers` on Linux.

## Review

A second, security-focused reviewer reads this task (deploy secrets, the guards).

## Gates and report

Global Constraints of the wave plan apply: toolchain `0.0.23` first on `PATH`; no seam change; no secrets in a generated file, log or message; child processes take argument arrays, a timeout and an environment without `*_MASTER_KEY`; pending rule; commit by explicit paths, never push; name unlisted upstream symbols (P48). Gates 1 to 8. Report as in COMMON.md, with the real-run results (or "blocked" and why).
