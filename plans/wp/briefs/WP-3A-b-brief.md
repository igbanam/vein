# WP-3A-b brief: Task 6b: PostgreSQL on a real server, generated apps (WP-3A)

Task 6b of wave 4 (`docs/superpowers/plans/2026-12-27-vein-wave-4.md`; its text is below). Branch `w4/wp-3a-b`, worktree `../vein.worktrees/wp-3a-b`, cut from `wave-4` (prefix `w4`). Merged `--no-ff` by the lead. Group D, after Tasks 6a and 7 have merged: you are the last holder of `pkg/vein/gen/` and `apps/vein/` (after Tasks 5 and 7).

## Read first, in order

1. `AGENTS.md` and `plans/wp/briefs/COMMON.md` ("Wave 4 conventions": real services).
2. This brief.
3. Your rows in `plans/STATUS.md`: WP-3A-b, and the design row WP-3A.
4. `plans/wp/ledger.md`: "Wave 4 (lead)": W4-6, W4-17, W4-25, W4-31; "Final review and fix wave": L7, rr-park-2; "Task 16" (WP-39, the Docker runs).
5. Task 6a's note `plans/wp/WP-3A.md` (you add your part to it) and `plans/wp/WP-39.md` ("Real runs", "Real runs on Blood 0.0.25"; you add the PostgreSQL image run beside them).
6. `docs/design/2026-12-24-vein-contracts.md`: 22 (`vein.gen`, the generated `main`), 2 (`ServeArgs.prepare`), 20 (`vein.cable.pg.PubSub`), 28, 29.
7. `docs/design/2026-12-24-vein-design.md`: 9.16, 9.17.

## The task (the plan's text)

**Files:** `pkg/vein/gen/generators/app/main_file.blood`, `authentication.blood`, `deploy/**` (PostgreSQL paths only), `tools/vein-accept/**`, `plans/wp/WP-3A.md`.

**Interfaces:** Consumes Tasks 5 and 6a. Produces `blood run vein_accept.main -- --postgres-url <url>` (extra steps; without the option they are reported `blocked`, and the 26 SQLite steps are unchanged). Every step of this task is run against PostgreSQL 19 and 15 (W4-6).

- **Step 1:** the acceptance tool's PostgreSQL steps: `vein new pgblog --database postgresql`, scaffold, job, mailer, authentication, mailbox, a `rich_text` field; `db migrate` on the server (the storage and job migrations' multi-statement `up` and split `down`, then `db rollback` to zero and up again); `db seed`; `vein ci`; `vein build`; serve, `GET /up`, a cable stream, a broadcast that arrives.
- **Step 2:** the paths never run: the password-reset job opening its own pool in the worker; `serve --prepare` when the database exists and when it does not (the message a user reads); the cable's own pool, given size 1 and a 5 s connect timeout (ruling rr-park-2) in the generated `main`.
- **Step 3:** a PostgreSQL app's image: build it with the generated Dockerfile, run it on a Docker network with each server in turn, `/up` answers and a post is created. Recorded in `plans/wp/WP-39.md` beside the SQLite runs.
- **Step 4:** gates 1 to 7 on the touched folders; gate 8 with and without `--postgres-url`. Commit.

## What is where today

- The acceptance tool: `tools/vein-accept/` (`main.blood:26`, `steps.blood`); 26 steps on SQLite. The generated app it makes lives outside the repository with its own `BLOOD_DB` (COMMON.md, "Isolation").
- The `--postgres-url` value carries a password: a `std.Redacted<str>` in the tool, never printed, never in a step's name, and passed to children only where the child needs it (as an environment entry or the app's own setting, never an argument that `ps` shows unless there is no other way: say which you chose). Children take argument arrays, a timeout and no `*_MASTER_KEY`.
- The generated `main` for PostgreSQL: `pkg/vein/gen/generators/app/main_file.blood:53` (the cable's own pool, opened with default size and timeouts today) and `:63` (the layer), `:111` (`serve --prepare`'s SQLite half).
- The reset job: `pkg/vein/gen/generators/authentication.blood:734` (`PasswordResetMail(database)`), wired at `:105`.
- The storage migration in a generated app: `pkg/vein/gen/generators/app/site.blood:187` (migration 3, `vein.storage.schema_sql`); Task 7 held that file before you and may have moved the line.
- Step 3's image must fetch Vein somewhere: the earlier Docker runs carried the trunk's Vein as a local path source in the build context (PF-23, `plans/wp/WP-39.md`). The Git fetch of Vein from its tag inside an image stays the owner's at the checkpoint (Task 14).

## Rulings that bind this task (quoted)

- **W4-6**: Real services (OQ-1): two servers, `docker run -d --rm --name vein-w4-pg19 -p 127.0.0.1:5449:5432 -e POSTGRES_PASSWORD=<generated> postgres:19` and the same as `vein-w4-pg15` on port 5445 with `postgres:15`. Every run of `tools/vein-pg` and of the acceptance tool's PostgreSQL steps is made against both, and a record names the server version it ran on (`SHOW server_version`). A statement or behaviour that 15 refuses is changed to one both accept; a difference that cannot be removed stops for the lead. The passwords are generated per run and never written to a file in the repository; the containers are removed when the run ends. The owner's Homebrew server is never used.
- **rr-park-2** (wave 3 final review): a generated PostgreSQL app opens the cable's pool with default size and timeouts, while `vein.cable.pg` advises a pool of one with a short connect timeout — WP-3A sets it. This task: size 1 and a 5 s connect timeout.
- **W4-5**: WP-3A is two: 3A-a packages and `tools/vein-pg`, 3A-b generated PostgreSQL apps.

## Named risks you pin (Review Focus 4, the app's half)

**PostgreSQL under concurrency and failure.** Two workers on one concurrency key; four publishers on one topic; the server restarted while an app listens; a migration run twice at once. Expected: W4-34's bound, no lost or duplicated broadcast within one process, re-listen within the documented back-off, one migrator. Pinned in Task 6a by `tools/vein-pg` and here by the generated-app run.

Also: the 26 SQLite steps are byte for byte what they were (the step count is recorded before and after); a step that cannot run is `blocked`, never `ok`; `serve --prepare`'s message when the database does not exist is one a user can act on; no generated file holds the database password.

## STATUS items routed to this task (row WP-3A; numbered as the report's table numbers them)

1. **A1, from Task 15 (WP-38c):** "the reset job's PostgreSQL path (`PasswordResetMail` opens the app's database in the worker; checked by `blood check` and the app's tests, never run against a server)." Where: `pkg/vein/gen/generators/authentication.blood:734`. Step 2.
2. **A2, from Task 14 (WP-38b):** "the storage migration's split `down` on PostgreSQL (and its two empty `up` statements, which ran on SQLite only)." Where: `pkg/vein/gen/generators/app/site.blood:187` (the migration), `pkg/vein/storage/schema.blood` (the statements; Task 6a's file, so a refused statement is reported to the lead if 6a has merged). Step 1.
3. **A13, from the wave 3 final review (L7):** "a generated PostgreSQL full app's `vein.cable.pg.PubSub` over its own pool." Where: `pkg/vein/gen/generators/app/main_file.blood:53` and `:63`. Steps 1 (a broadcast that arrives) and 2 (rr-park-2).
4. **From the Linux runs (STATUS row WP-43, "never run"): a PostgreSQL image.** Where: `pkg/vein/gen/generators/deploy/dockerfile.blood` (the generated Dockerfile), `plans/wp/WP-39.md:260`. Step 3.

Routed elsewhere, for your information: the items of Task 6a's brief; x86-64 Linux is Task 12's; the Git fetch of Vein inside the image and `kamal setup` are the checkpoint's and W4-38's.

## Gates and report

Global Constraints as in COMMON.md "Wave 4 conventions". Gates 1 to 7 on `pkg/vein/gen`, `apps/vein` and `tools/vein-accept`; gate 8 with and without `--postgres-url`, against PostgreSQL 19 and 15. Report as `impl-common.md` says, with: the step counts; each PostgreSQL step's result on each server and the versions; the image run; "What users see" (the `serve --prepare` messages, the cable pool's settings, anything a PostgreSQL user must set); that no container is left.

## Addendum 2 (lead, 2026-12-28; overrides the text above where they differ)

- Ruling L-sample-owner: a task whose change breaks a `repo:` or `generated:` sample on the site re-copies that sample's text on the page in its own branch (the sample text only, nothing else on the page) — why: the sample test is a gate on every branch — cost if wrong: site edits outside the lead's hands, limited to quoted code. `blood test tools/vein-check` is a gate on your branch.
- **What the documentation must say about a relay** (Task 2's security review; input for the READMEs and for the lead's site task, Task 13): the relay strips any incoming `X-Original-To` and prepends its own; an address is a name, not a credential; the relay's retries must be byte-stable (the same `Message-ID` on different bytes is a second message); the endpoint has no rate limit of its own; size and rate limits belong on the relay; a configured password over 756 bytes refuses every request (the password limit). The relay URL is `https://` or loopback. Also from Task 2: where an operator finds messages settled `unrouted`; and a relay that does not stamp `X-Original-To`: a sender-written `X-Original-To` is then the only routing recipient (`To` and `Cc` are not read, contracts 28), so the message routes on the sender's address, or nowhere when that header gives no address.
