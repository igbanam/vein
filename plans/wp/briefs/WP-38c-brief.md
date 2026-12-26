# WP-38c brief: Task 15: the authentication generator (WP-38c)

Task 15 of `docs/superpowers/plans/2026-12-26-vein-wave-3.md` (the lead gives you the task text). Branch `w3/wp-38c-auth`, worktree `../vein.worktrees/wp-38c-auth`, cut from `wave-3` (prefix `w3`). Merged `--no-ff` by the lead. Slot 1, after Task 14; Task 16 follows you.

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 3 conventions", H13/H13a).
2. This brief.
3. Your row in `plans/STATUS.md`: WP-38 (38a, 38b, 38c share it).
4. `plans/wp/ledger.md`: "Wave 2b", "Wave 2d", "Wave 3 (lead)" (W3-2, PF-22, PF-0).
5. `docs/design/2026-12-24-vein-design.md`: 9.16 (the authentication generator), 9.18 (API-only apps), 10.1, 9.3 (`Keys.password_hash`).
6. `docs/design/2026-12-24-vein-contracts.md`: 22, 12 (`rate_limit`, `Session`), 4 (`password_hash`, `password_verify`, `sign`), 17 (`mail`).
7. `docs/design/2026-12-24-vein-work-packages.md`: WP-38 row.
8. Your note `plans/wp/WP-38c.md`: create it in your first commit; rulings as `Ruling: what — why — cost if wrong`. Do not edit the ledger, STATUS or STATE.

## Scope and paths

- Create: `pkg/vein/gen/generators/authentication.blood` and tests (conformance beside it).
- Handed over (W3-2): `pkg/vein/web/record/` (WP-24's; `reply` honours `json_errors`); nobody else touches it in wave 3.
- Modify: `apps/vein/generate_cmd.blood` (the `authentication` arm; Task 14 left it "arrives later"), and the pending `authentication` arm in `generators/features.blood`.
- Not yours: Task 14's `mailer` (you call it for `PasswordsMailer.reset`), `generators/app/` files other than anchor edits through the generator's own edit mechanism.

## Seams as built

The `authentication` arm is a pending body in `features.blood`. Task 14 provides `mailer` and the `// vein:layers`, `// vein:jobs`, `// vein:deps`, `// vein:grants` anchors you edit; `vein.web.rate_limit` over `Store.increment` is in `vein.web` (WP-23/24, done).

## Rulings that bind this task

- **PF-22**: the global "purposes start `vein.`" binds `vein.*` packages; generated app code uses a program constant the generator writes: `priv const RESET_PURPOSE: str = "<app>.password_reset"`, a literal in the app, never a run-time interpolated purpose.
- **PF-0**: generated templates and markup obey H13/H13a (`vein.html"..."`, `html.Html`); template scans go through `vein.template.tags`; no `// vein:trusted` marker is needed.
- Design 9.16 as the plan states: full app: `User` (`email` unique, lower-cased, `password_digest`), migration, `Sessions` controller (`new`, `create`, `destroy`) at `/session`, `Passwords` controller (`new`, `create`, `edit`, `update`) at `/passwords`, `PasswordsMailer.reset` (through Task 14's `mailer`), an `Authentication` wrapping layer redirecting to `/session/new` when `Session.get("user_id")` is absent, a `Current` user accessor, `vein.web.rate_limit` on `Sessions.create` (10 per 3 minutes per remote address).
- Passwords: `Keys.password_hash`/`password_verify` (Argon2id, C11); an unknown email runs `password_verify` against a fixed dummy hash so both paths do the same work, and failure answers the same message for both. Sign-in renews the session (new session id, CSRF secret rotated). Reset tokens: `vein.crypto.sign(RESET_PURPOSE, <user id + first 16 hex of the SHA-256 of password_digest>, SignOptions { expires_at: now + 15 min })`; a used token stops matching once the password changes.
- `--api` app: a `sessions` table of bearer tokens (store the SHA-256 hex of a `vein.crypto.token(32)`, never the token), `POST /session` answers `{"token": …}`, a wrapping layer reads `Authorization: Bearer`; errors are JSON (hence the `reply` hand-off).
- Secrets: tokens, digests, reset links and recipient addresses never appear in an error, log field or generated test output (contracts 24).

## Named risks you pin (Review Focus 8)

The generated app's own tests prove: a wrong password and an unknown email take the same path (same message, same `password_verify` call count); the 11th sign-in within 3 minutes answers 429; the session id differs after sign-in; a reset token works once and fails after 15 minutes with `Clock.Test`. Compile proof for both app kinds (`examples/zzapp/`, deleted before the commit).

## STATUS hand-offs this task closes

WP-38 row (38c share): the authentication generator of design 9.16; routed STATE 7 item "`vein.web.record.reply` honouring `json_errors`" (hand-over of `pkg/vein/web/record/`).

## Review

A second, security-focused reviewer reads this task (authentication).

## Gates and report

Global Constraints of the wave plan apply: toolchain `0.0.23` first on `PATH`; no seam change; generated code passes `blood check`/`blood lint` with 0 findings and its own tests pass the moment it is generated; `vein.gen` stays pure; commit by explicit paths, never push; name unlisted upstream symbols (P48). Gates 1 to 8. Report as in COMMON.md.
