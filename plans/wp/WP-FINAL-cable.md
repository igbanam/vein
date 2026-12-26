# WP-FINAL-cable: wave 3 final-review fixes, cable part (FW-cable)

Branch `w3/fw-cable` from `wave-3` at 7129930. Brief: `fixwave-brief.md`, section "FW-cable"
(rulings L1 to L6 and the minors). Report:
`.superpowers/sdd/2026-12-26-vein-wave-3/fixwave-cable-report.md`.

Files: `pkg/vein/cable/**` (with `pg/`, `redis/`, `js/`), `pkg/vein/gen/generators/channel.blood`,
`pkg/vein/gen/generators/scripts/vein_cable.blood`, `examples/blog/app/channels/**`, their tests.

## Lead rulings

- Ruling L1: per-message cursors: `PubSub.poll` answers each message with its own id; every SSE
  frame carries its own id; a refused push or a queue close resumes after the last delivered id
  (seam change, contracts 20). (lead)
- Ruling L2: catch-up turns rotate their starting topic every tick; a stream whose push was
  refused skips a turn; fairness test with 16 stuck streams. (lead)
- Ruling L3: `catch_up` confirms with `PubSub.head` when nothing came back and `after < live`;
  it stays in the backlog when the head fails (Redis back-off window). (lead)
- Ruling L4: `vein_cable.js` remembers the token it connected with; on `subscribe` and
  `turbo:load`, a different meta token closes and reopens the socket. (lead)
- Ruling L5: `Incoming` for `Message` and `Unsubscribe` carries the confirmed stream (seam
  change, contracts 20); the channel template and the blog's comments channel route by it;
  `subscribed` validates its params before building a stream name. (lead)
- Ruling L6: `pump` gets a round-robin per-tick topic budget; `PubSub.head` calls are capped per
  tick and backed off while they fail; a per-socket message rate beside the per-tick budget.
  (lead)
- Minors as the brief lists them. (lead)

## Rulings

