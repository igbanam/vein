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

## Addendum 3 (lead, 2026-12-28; overrides the text above where they differ)

Tasks 6a (8dbe3c6), 5 (5aea9d5) and 8 (f18ff63) have merged; you start after Task 7 and Task 7b. Read the ledger's entries "Task 6a (WP-3A-a, …)", "Task 5 (WP-40g, …)" and "Task 8 (WP-43b, …)" and contracts 18, 19, 20, 22, 23 and 28 as records pass 2 wrote them.

- **Ruling L-gate8-early (gate 8 gains the mailbox and rich-text steps here, not in Task 13).** `tools/vein-accept` generates, into the app that already has a scaffold, a job, a mailer and authentication, a mailbox (`vein generate mailbox Support "support@*"`) and a `rich_text` scaffold (`vein generate scaffold Post title:str body:rich_text` or a field on the existing scaffold), then runs `vein ci`; on SQLite (the 26 steps stay byte for byte what they were: these are new steps after them) and on each PostgreSQL server. Why: no repository gate compiled or ran a generated mailbox app until now (Task 5's task review), and a mailbox and a mailer in one app once failed to load (`deliver_mail`, fixed as `deliver_inbound`): gate 8 is where generators meet.
- **Ruling L-job-arm (the arm line is held here).** Gate 8 posts a relay message to the generated app (`POST /vein/mailbox/relay`, `Content-Type: message/rfc822`, `Authorization: Basic` with user `relay` and the password `vein credentials show` prints, a `Content-Length`) and runs its worker until the message is `delivered` (read back from `vein_inbound_messages`, or from the `received` log record of `<app>.mailbox`); a step that cannot do it is `blocked`, never `ok`. This is the only proof that the `Jobs.Inbound` arm in `app/jobs.blood` calls `Mailboxes.deliver`: no generated test holds that line, and on PostgreSQL the worker's path through `Mailboxes.Live` (which opens the app's database by engine and `Blobs.Disk("storage")`) is proved only here. Never print the relay password, never put it in a step's name or an argument `ps` shows; say in your report how it reaches the request.
- **What Task 5 left for you:** the PostgreSQL proof of the generated statements: the sweep job's stuck-message count (`COUNT(*)` of messages `pending` for more than an hour, in `sweep_mail`), and an `--api` app's rich-text migration that also creates the stored files' tables, on PostgreSQL; `vein generate mailbox` in a PostgreSQL app was only `vein check`ed (the scratch `vein ci` 138 of 138 ran with no server). A PostgreSQL app's `app/mailboxes/<snake>_tests.blood` writes no worker test (one comment line says the path is proved by running the app): gate 8 is that run.
- **What Task 6a left for you:** the cable's own pool in a generated PostgreSQL `main` (rr-park-2: size 1 and a 5 s connect timeout): Task 6a measured that the listener stalls one poll for the pool's connect timeout (10 s with `sql.pg`'s default) once per back-off window when the server cannot be reached, and listening resumed within one back-off window after a restart, so the short `connect_timeout` in the pool's URL is what bounds the stall in an app. Every write transaction Vein makes on PostgreSQL is READ COMMITTED (`sql.pg` begins it so); a generated statement that a server refuses is reported to the lead if it is in a package (Task 6a's and Task 8's files), and changed here if it is generated text. A `destroy` refused by a RESTRICT key answers `ForeignKeyViolation` on both servers now.
- **What Task 8 left for you (through Task 7b):** the generated nightly clean-up (`expire_pending`, the mailbox `sweep`, `sweep_unattached` walked with the cursor, `sweep_disk_tmp` on disk) and `PubSub.DbWith` / `vein.cable.pg.Config.retention` in the generated `main`, wired by Task 7b; run its statements on both servers as part of the PostgreSQL app's run (for example, one `jobs` pass of the `StorageSweep` job after the relay step), so that a generated call the packages' `tools/vein-pg` checks do not cover is run once.
- **`tools/vein-pg`** (Task 6a, W4-31) is the packages' checker: `blood run --db <worktree>/.blood/store vein_pg.main -- --url "postgres://postgres:<password>@127.0.0.1:<port>/postgres?sslmode=disable" --container vein-w4-pg<v>` (`-k <name>` selects checks, `--list` lists them; exit 0, 1, or 2 with `blocked: no server`). It is not your gate, but run it once on each server at your head (50 of 50 at f18ff63) to show the servers you use are the ones the packages pass on, and report the line. It hides the password in its output; a usage error never repeats an argument.
- **Containers (W4-6, restated).** Docker Hub images only, bound to `127.0.0.1` only: `postgres:19` as `vein-w4-pg19` on 5449 and `postgres:15` as `vein-w4-pg15` on 5445 (`docker run -d --rm --name vein-w4-pg19 -p 127.0.0.1:5449:5432 -e POSTGRES_PASSWORD=<generated> postgres:19`, the same for 15). A password generated per start, kept outside the repository (Task 8 kept it in a mode-0600 file in its session scratch folder, deleted with the containers), never written to a report or a commit, never printed; read back from `docker inspect` by the command line if needed. Record `SHOW server_version` for each run. Remove every `vein-w4-*` container at the end (`docker ps -a --filter name=vein-w4` lists nothing) and say so in the report; never the owner's own PostgreSQL. Step 3's image run uses a Docker network of its own with each server in turn, removed afterwards.
- **The relay URL.** Addendum 2's "the relay URL is `https://` or loopback" is replaced by ruling L-relay-http: the app cannot see a request's peer; with `web.force_tls` on, a relay request that did not arrive as HTTPS is refused 403, also from the same machine; with it off, plain HTTP is taken in. Gate 8's relay step runs with `force_tls` as the test environment sets it; say which.
