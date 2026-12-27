# WP-FINAL-data: wave 3 final-review fix, data docs

Docs only (`pkg/vein/job`, `pkg/vein/record`, `pkg/vein/cache`); no code changed.

- Ruling: D4/D5 — document now, restructure the PostgreSQL claim in WP-3A with a real server (lead).
  The advisory locks cover only keys existing when the lock statement runs, so a key appearing
  before the claim statement is unserialised (two claims on a limit-1 key); every open key is locked
  per claim. Untested on PostgreSQL.
- Ruling: D1 — job-table statements for old apps are run once by hand, not a migration (lead).
- Ruling: D6 — recurring is at most once except a push that fails after committing (lead).
- Ruling: relay keeps the job's own key, else `vein.outbox:<id>`; one relay per outbox (lead).

Done: D1 (README, `queue.blood`), D4/D5 (`db.blood` x2, README), D6 (README, `recurring.blood`,
`schedule.blood`), relay key and one-relay docs (README, `outbox.blood`), `vein.cache.db`
increment fails open (`store.blood`), `revive` keeps the cursor (README, `queue.blood`,
`db.blood`), `check_times` scope (`times.blood`).
