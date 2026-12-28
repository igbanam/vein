# WP-43c: Task 9's fix wave, part 1 (the security audit's fixes outside `vein.web` and `vein.gen`)

Brief: `.superpowers/sdd/2026-12-27-vein-wave-4/task-9-fix-1-brief.md` (ten items, the lead's
rulings in `progress.md`). Findings: `task-9-audit-a.md`, `-b.md`, `-c.md` beside it. Base
15e4345. One commit per item.

## Item 1: the topic split (A-2, L-topic-split) with the budget and the cap (C-1, L-cable-budget)

Built as the lead's seam says: `pub const vein.cable.CHANNEL_TOPIC_PREFIX = "vein.channel:"`;
the sockets follow, poll and publish `prefix + stream`; a channel stream is at most 499 bytes;
the stream route answers 404 for a well-signed name with the prefix; `vein.turbo.stream_from`
writes nothing and `vein.turbo.broadcast` fails for it; `pub fn vein.cable.publish_to_channel`.

- Ruling: the sockets keep their cursors, back-offs and held broadcasts under the stream name
  and translate to the topic only at the three `PubSub` calls (head through a new private
  `first_cursor_of(c, key, topic)`, poll, publish) — why: `Received.Message`/`Unsubscribe` hand
  the app its own stream name, and one translation point per call is the smallest change —
  cost if wrong: none outside the package (all private).
- Ruling: a new variant `vein.cable.Error.Refused` (no existing one fits): `vein.turbo.broadcast`
  of a prefixed name, `publish_to_channel` with an empty stream or data that is not a JSON
  object. A stream past 499 bytes is `TooLarge` (the topic limit, as before) — why: `TooLarge`
  and `Signature` say something else, and the brief allows a new variant — cost if wrong: an
  exhaustive `match` on `vein.cable.Error` outside Vein needs one more arm (none in Vein's tree,
  the blog or the generated texts; `tools/vein-pg` has a `_` arm).
- Ruling: `publish_to_channel` refuses data that is not one JSON object (64 KiB, depth 32, the
  sockets' own `is_json_object`) instead of publishing what the sockets would drop — why: a
  silent drop hides a server-side bug — cost if wrong: none (the sockets drop it anyway).
- Ruling (the cap's cadence): the count cap runs on every publish, after its insert, for the
  topic just published (`DELETE … WHERE topic = $1 AND id <= (SELECT id … ORDER BY id DESC LIMIT
  1 OFFSET 1000)`), not only on the 100th publish with the age trim — why: the 100th-publish
  counter counts across topics, so a topic whose publishes never land on a multiple of 100 (two
  topics alternating) would never be capped; per publish the bound is exact ("at most 1,000")
  — cost if wrong: one more indexed statement per publish (a walk of at most 1,001 entries of
  `(topic, id)`); in a PostgreSQL transaction a failed cap aborts the publish (`Backend`), where
  on SQLite and outside a transaction it is logged (`op: "cap"`) and the message kept.
- Ruling (the budget's shape): 64 KiB of message bytes a socket a second (all texts it hands
  `receive`, a subscribe included), enforced exactly: the frame reader looks at the size of the
  text a final frame would end before reading it and leaves it in the reader when it would pass
  the second's bytes; the socket is then not read until its window ends. The budget is at least
  `max_message_bytes`, so a window that took nothing yet always takes the next message — why:
  "no more than the budget in one second", and a raised message limit must not stall a socket
  for ever — cost if wrong: a message of 64 KiB behind any other bytes in its second waits up
  to one second.
- Redis: `vein.cable.redis.PubSub` already keeps a topic's newest 1,000 (`ZREMRANGEBYRANK` in
  its publish script, its doc): unchanged.
- C-3 question 8 (the stall): REAL, and narrower than reasoned. A masked frame under 65,536
  bytes has an 8-byte head (not 14), so the frames a 64 KiB read cannot hold are payloads of
  65,529 to 65,536 bytes (65,537 to 65,550 on the wire); the 65,530 and 65,536 tests failed
  before the fix (0 replies in three ticks). Fixed: a socket is read while its reader holds
  less than `max(64 KiB, max_message_bytes + 14)`.
- Not migrated: messages stored under an old topic name before the split stay under it and are
  trimmed by age and the cap; a channel's subscribers reconnecting after the upgrade start from
  the new topic's head.
- PostgreSQL: the cap's statement ran on a real `postgres:19` (19.0) through
  `tools/vein-pg`'s `cable.db` check, extended (1,150 publishes, 1,000 kept, the oldest kept is
  `m150`); all ten `cable.*` checks passed there (one skipped: needs `--container`).

## Item 2: the checks (Step 2)

- L-scan-dots built in both scanners: `apps/vein/code_lines.blood` (`normalised`, `code_lines`)
  for the markup scan and the new code rules; `tools/vein-check/rules.blood` (`normalised_pair`,
  `logical_lines`) for the keyed-crypto rule and `SqlRaw`. Runs of spaces and tabs become one
  space; the space next to a `.` and before a `(` goes; a line starting with `.` joins the code
  line before it (comment and blank lines between skipped); a finding names the first line.
- Ruling: in `vein_check`, a byte counts as white space only when it is blank both in the code
  with strings blanked and in the code with strings kept — why: the two copies must stay the same
  length and a string's own text must never be cut — cost if wrong: none (string text is not code).
- Ruling: a reasoned trusted marker on any physical line of a joined code line covers it — why:
  the marker sits at a line's end, and either line of a split path is where an author puts it —
  cost if wrong: a marker on a continuation line also covers the head line's other calls.
- Ruling (L-sqlraw-scope, the literal): "a plain string literal free of `${`" also refuses `$name`
  (`$` before a letter or `_`; `$$` is a dollar sign), since Blood interpolates `$name` too — why:
  `"… WHERE id = $id"` is as built as `${id}` — cost if wrong: none found in any tree.
- Ruling (the code rules' scope): `vein check`'s new code rules (statements built from text,
  `Keys.Fixed`, `Message.html`) read the app's non-test `.blood` files (outside `gen/`, not the
  manifest) — why: the generated scaffold tests and the blog's own tests call
  `sql.exec_script("… ${_older.id}")` (B-9, part 2's), so every scaffolded app would fail its
  check until part 2 lands, and no request reaches a test — cost if wrong: a built statement in a
  test file passes unflagged. ASK THE LEAD to confirm (or to widen once B-9 is fixed).
- Ruling (`Message.html`): the flag fires on an `html:` field directly inside a
  `vein.mail.Message { … }` literal (tracked across lines by brace depth) and on any `.html =`
  assignment (not `==`); a reasoned `// vein:trusted` is the way out — why: the ruling names no
  way out, and an app's own struct with a field `html` would otherwise fail its check with no
  recourse — cost if wrong: an app can mark the line instead of using `with_html`.
- `.lit(` with a built argument is both a markup finding (as before) and a code finding.
- `Keys.Fixed`: no way out; allowed in `*_tests.blood` and a file named `bench.blood`.
- The `secure_eq` rule is a `vein_check` rule, `MailboxSecureEq` (`check_relay`), on every gate
  run; it holds what the five file-reading tests held (both comparisons through
  `vein.crypto.secure_eq`, no `==`, no `return` after the first comparison, the answer
  `user_ok && password_ok`), so those five tests are removed from
  `pkg/vein/mailbox/relay_tests.blood` (they depended on running from the repository's root).
- The "keyed-crypto rule follows `use` aliases" item CLOSES: Blood 0.0.25 has neither `use` nor
  `import`. Probes: auditor B (`use std.crypto as c` refused at load: "Blood has no `use`: write a
  name's full path where you use it"; `import std.crypto as c` refused too) and auditor A (`use
  html as h` refused the same way); `task-9-audit-a.md` Coverage, `task-9-audit-b.md` Coverage.
- `SqlRaw` reads every non-test `.blood` file of the tree (tools included); the three
  `sql.frag(JOB_LOCK_CLASS)` lines carry `// vein:trusted a constant integer`.
- H12d: `parse_signatures` keeps an unindented `fn …` line (an operation asked for alone); the
  baseline itself is the lead's to re-record at the exit.

## Item 3: `vein.dom` limits (C-2, C-9) and the form attributes (A-11)

- `Limits` gains `max_nodes: u64 = 100_000` and `max_attributes: u64 = 256`, both `TooLarge`.
- Ruling: the node count is checked before each token (one token adds at most two nodes), so the
  tables hold at most `max_nodes + 2` before the refusal; the attribute count is checked in the
  tokenizer before it reads the next attribute, and counts attributes as written (a repeated
  name each time), so no tag ever collects more than the limit — why: the memory C-2 measured
  (2 million bare attributes on one tag) is spent while reading, before any later check — cost
  if wrong: a tag repeating one name 257 times is refused although it keeps one attribute.
- The sanitiser's second read of its own output lifts the bytes, the nodes and the attributes
  (`own_output()`; ruling on C-9 question 1); no input found tells the two apart, so this is not
  mutation-checked (stated).
- `vein.richtext.held` takes the smaller of each of the four fields and the default.
- `form formmethod formtarget formenctype formnovalidate` join `NEVER_KEPT_ATTRS`; `Policy`'s
  doc names them.
- Six large-input tests that exceeded 100,000 nodes now say what holds: the parse tests lift the
  node limit (they hold the reader linear), the sanitize and `plain_text` ones read a list of
  49,000 items and a list past the limit (as text / empty), and rich text's "four mebibytes of
  markup are stored" stores 32,768 paragraphs of 128 bytes (65,536 nodes).
- What users see (item 3): a rich-text body (or any `sanitize` input) with more than 100,000
  nodes or a tag with more than 256 attributes is refused by `vein.richtext.write`
  (`Markup(TooLarge)`) and written as escaped text by `sanitize`.

## Item 4: helpers safe only through their callers (C-3, A-12, C-8)

Each clamps inside itself, with a fixed out-of-range test and a `fuzz:` test with arbitrary
positions in a new file beside it: `vein.dom` `lower_range`, `same_text`
(`helpers_fuzz_tests.blood`); `vein.i18n` `copy_of` (`locale_fuzz_tests.blood`, since
`fuzz_tests.blood` there is Task 10's); `vein.storage` `first_dir`, `key_dir` (a shorter key
names the bytes it has; `disk_fuzz_tests.blood`); `vein.html` `push_range`
(`builder_fuzz_tests.blood`); `vein.mailbox` `is_word`, `find_in` (`helpers_fuzz_tests.blood`).

- Ruling: `vein.view`'s `push_grouped` (`pkg/vein/view/numbers.blood`, A-12's second helper) is
  clamped here too, with `numbers_fuzz_tests.blood`, although `pkg/vein/view/**` is not in the
  brief's file list — why: the brief's item 4 names "the second helper A-12 names", which is this
  one, and no other live task holds `vein.view` — cost if wrong: a two-line conflict for the
  folder's holder.
- `vein.mailbox`'s two clamps go in without their own security review (lead's ruling on C-8
  question 2); the fix wave's scoped re-review covers them.
- Every fixed test trapped before its clamp (watched: `bounds_check` or `integer_overflow` at
  the helper's line).

## Item 5: `vein.zone`'s echo (C-4)

- `shown_name`: the first 64 bytes, cut on a character boundary, C0, DEL and C1 controls as
  spaces; used in every `UnknownZone` (both layers) and in `load_or_utc`'s `zone` log field.
- Ruling: the fuzz test the brief names (`fuzz: any zone name loads, or is unknown, and never
  names a path outside the zone folder`) is a tape test over the pure guard and the echo, and
  its loading half is a `verify.property` against `Zones.System` on `std.sys.MemFs` (a zone
  folder with New York and an `/etc/passwd` that is valid TZif: only `UTC` and
  `America/New_York` ever load) — why: a tape test cannot provide `std.sys.MemFs` (COMMON) —
  cost if wrong: none (both run in gate 1; the tape half in gate 4).
- What users see: `vein.zone.Error.UnknownZone { name }` and the `vein.zone` warning's `zone`
  field carry at most 64 bytes of the name, control characters as spaces.

## Items 6 and 7: missing test kinds (C-5) and the outbox clamp (C-7)

- `pkg/vein/mime/sniff_fuzz_tests.blood`: `fuzz: sniff never traps and answers only a listed
  type`, and a large-input test (two mebibytes of comment openings). `sniff` needed no change.
- `pkg/vein/job/outbox/options_fuzz_tests.blood`: `fuzz: any stored options text reads as
  options or as the defaults` (never above an int4), `fuzz: options read back as they were
  written` (the round trip, every number within what `enqueue` accepts).
- C-7: `options_decode` clamps `max_attempts` and the concurrency limit to 2,147,483,647; test:
  a row holding `4000000000` is pushed with 2,147,483,647 and the row behind it moves too
  (SQLite: the push itself would not fail there; the clamped value is asserted on the job row).
- What users see: none (a hand-written outbox row above an int4 is relayed with the int4 most).

## Item 8: mail (L-mail-subject, C's question 6)

- `vein.mail.deliver` logs `to_count`, `transport` and `outcome`; no `subject` (tests: no field
  named `subject`, the subject's text in no field, delivered or failed).
- Ruling: `Delivery.Log` (the development transport that logs a summary instead of sending)
  keeps its `subject` field — why: the ruling names `deliver`, and that layer's purpose is to
  show the developer the mail; generated production settings never select it — cost if wrong:
  an app that runs `Delivery.Log` in production logs subjects (say so on the mail page).
- Measured (C's question 6): a mail with a 300 KiB attachment encodes to more than one mebibyte
  of JSON (an attachment's bytes are JSON numbers, up to four bytes each), so it does not fit
  `vein.job.enqueue`'s payload limit; 250 KiB does. The limit is not raised; `deliver`'s doc
  says so. What users see: a queued mail's attachments fit only up to about 250 KiB in all
  (`Encoding` past it); send larger ones with `vein.mail.deliver` directly.

## Item 9: secrets (B-6, B-7, B-8)

- B-6: `apps/vein/secrets.blood` wipes the master key's hex text after writing it (`defer
  wipe_text`, `ingress.blood`'s), and also the key's hex read back and the plain
  `secret_key_base` line in `write_credentials`. No test can observe a freed buffer; this is
  held by review (stated).
- Ruling (B-7, the parent): the plain folders live in `<temp>/vein-credentials` (the ruling's
  "under the user's temporary folder"), made 0700 the first time; before each edit it must be a
  folder (not a link: `stat_os` does not follow it) and its mode must give a group and others
  nothing, else the edit stops with a message and writes nothing; the stale sweep lists only it
  — why: `std.sys.Stat` has no owner field (read with `blood show std.sys.Stat` on 0.0.25: kind,
  len, modified, inode, mode, dev, changed, nlink), so ownership cannot be checked; a parent
  another user made 0700 is one this user cannot write into (the edit fails, nothing leaks),
  and one with open bits is refused; the app's `tmp/` was not chosen because only a full app's
  generated `.gitignore` lists `/tmp/` (`deploy_files.blood:129`; an `--api` app's does not), so
  a killed edit's plain file could be committed there — cost if wrong: on a shared `/tmp` another
  local user can stop `credentials edit` (not read it) by making `/tmp/vein-credentials`
  first; the message says to remove it (macOS gives each user a temporary folder of its own).
- B-8: `tools/vein-release` checks the installer between the download and `sh`: `docker exec
  <c> sha256sum /tmp/install.sh` must print exactly `<vein.gen.BLOOD_INSTALLER_SHA256>
  /tmp/install.sh` (an expected output, the tool's own `child_expecting`).
- Ruling (B-8, the form): `sha256sum` with an expected output instead of `sha256sum -c` — why:
  `-c` reads its line from a pipe or a file, which needs a shell or a file written into the
  container; the tool's steps are argument arrays — cost if wrong: none (the same digest of the
  same file, the same refusal).
- What users see: superseded by fix round 1 (L-cred-parent) below.

## Fix round 1 (the security review and the task review of part 1)

- Ruling L-dom-items (applied): attributes count against `max_nodes` with the nodes; an element
  and its attributes are charged before they are pushed (memory bound; not observable in a
  result, since the check before the next token refuses the same input one tag later).
- Ruling (L-scan-dots, completed): a line whose code ends with `.` is joined by the next code
  line; `code_lines` strips a string-aware trailing `//` comment first (`vein_check`'s
  `code_of` already did). A line starting with `{` joins a line ending with a dotted path; the
  space before `:` goes.
- Ruling (minor 5): a marker covers what lies on its own physical line; a joined line keeps
  each physical line's start and reason, and a named text is covered when a line it lies on
  carries a reason (so a split sink is covered by a marker on either of its lines, and a sink
  wholly on another line is not). The reviewer's literal fixture (`sql.frag("SELECT 1") //
  vein:trusted fixed` then `.frag(x)`) is not a sink on its second line in either scanner (no
  rule matches a bare `.frag(`), so the fixture used is `wrap(sql.frag("SELECT 1")) //
  vein:trusted fixed` then `.and(sql.frag(x))`.
- Ruling (minor 4): `sql.Db.run` is judged on its third argument (its signature: `tx, kind, s,
  params, stmt_id`); `sql.Db.exec` is listed although `sql.Db` has no such operation on 0.0.25;
  a `sql.BatchOp { … sql: … }` literal (tracked across lines as the `Message` literal is) is
  judged on its `sql:` value.
- Minor 3: the anonymous `let m: vein.mail.Message = .{ …, html: … }` is flagged (`type_path =
  .{` in any spacing). Not seen: a `.{ … }` literal whose type is only inferred (`f(.{ html: …
  })` passed to a `Message` parameter).
- Minor 6: `vein check`'s `Keys.Fixed` exemption is the app root's `bench.blood` only;
  `vein_check`'s rule is unchanged.
- Minor 10: `check_relay` rejects `!=` and `.eq(` on a line naming `user` or `password`.
- Ruling L-cred-parent (applied): the plain parent is `$XDG_RUNTIME_DIR/vein-credentials` when
  `XDG_RUNTIME_DIR` is set and is a private folder (a folder, not a link, no group or other
  bits), else `$HOME/.cache/vein-credentials` (`.cache` made when missing); with neither set,
  `credentials edit` refuses, saying to set `XDG_RUNTIME_DIR` or `HOME`. Ruling (the choice):
  an `XDG_RUNTIME_DIR` that is set but not private (or missing) is passed over for `$HOME/.cache`,
  not refused — why: it is a convenience the system sets, `$HOME` is the user's own, and refusing
  would stop editing on a machine where only that variable is wrong — cost if wrong: a user who
  set `XDG_RUNTIME_DIR` to a shared folder on purpose gets `$HOME/.cache` silently. What the new
  base guarantees: another local user cannot create or replace the parent unless they can write
  into the user's own runtime folder or home; nothing else is claimed.
- What users see: `vein credentials edit` writes its plain file under
  `$XDG_RUNTIME_DIR/vein-credentials/` (when that folder is private) or
  `$HOME/.cache/vein-credentials/`, made 0700, never in a shared temporary folder; with neither
  variable set it refuses.
