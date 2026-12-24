# STATUS — one single-line row per work package

Rules: one row per WP id (merge notes into it, never a second row); the row
stays on one line; notes newest first; hand-offs from other WPs start with
**From <WP> (<date>):**. A new row lands in the same commit as every file a
test derives from it.

| WP | Phase | Status | Source | Branch | Owner | Notes |
|---|---|---|---|---|---|---|
| WP-00 | 0 | done | design | | | Workspace bootstrap. Depends on nothing. |
| WP-01 | 0 | done | design | | | Language spikes. Depends on WP-00. |
| WP-02 | 0 | done | design | | | Contract freeze. Depends on WP-01. |
| WP-03 | 0 | done | design | | | Walking skeleton. Depends on WP-02. |
| WP-04 | 0 | done | design | | | Runtime spikes. Depends on WP-03. |
| WP-05 | 0 | done | design | | | Upstream tracking. Depends on WP-02. |
| WP-10 | 1 | done | design | | | vein.inflect. Depends on WP-04. |
| WP-11 | 1 | done | design | | | vein.crypto. Depends on WP-04. |
| WP-12 | 1 | done | design | | | vein.html. Depends on WP-04. |
| WP-13 | 1 | todo | design | | | vein.mime. Depends on WP-04. |
| WP-14a | 1 | done | design | | | vein.dom parser, selectors, serializer. Depends on WP-04. |
| WP-14b | 1 | todo | design | | | vein.dom sanitiser. Depends on WP-14a; second, security-focused reviewer (P62). |
| WP-15 | 1 | todo | design | | | vein.i18n. Depends on WP-04. |
| WP-16 | 1 | todo | design | | | vein.zone. Depends on WP-04. |
| WP-17 | 1 | done | design | | | vein kernel files. Depends on WP-04 and WP-11 (P64). |
| WP-18 | 1 | done | design | | | vein.model. Depends on WP-04, WP-10. |
| WP-19 | 1 | done | design | | | vein.cache core. Depends on WP-04. |
| WP-1A | 1 | done | design | | | vein.gen plan. Depends on WP-04, WP-10. |
| WP-1B | 1 | done | design | | | vein.template. Depends on WP-04, WP-12. |
| WP-20 | 2a | todo | design | | | vein.record core. Depends on WP-02, WP-10, WP-11, WP-18. |
| WP-21 | 2a | todo | design | | | vein.record schema and migrations. Depends on WP-02, WP-10, WP-11, WP-18. |
| WP-22 | 2a | todo | design | | | vein.web visit, sessions, CSRF. Depends on WP-02, WP-11, WP-12, WP-13, WP-15, WP-19. |
| WP-23 | 2a | todo | design | | | vein.web pipeline. Depends on WP-02, WP-11, WP-12, WP-13, WP-15, WP-19. Hand-off (P57): `serve` logs the environment when it starts, at `Warn` when it is `Development` and the address is not loopback. Open item (P41): measure SO_REUSEPORT connection spread for `serve --workers` on Linux before documenting it as the scaling path. |
| WP-24 | 2a | todo | design | | | vein.web params. Depends on WP-02, WP-11, WP-12, WP-13, WP-15, WP-19. |
| WP-25 | 2a | todo | design | | | vein.view. Depends on WP-02, WP-10, WP-12, WP-14, WP-15, WP-16, WP-18, WP-19. |
| WP-26 | 2a | todo | design | | | vein.assets. Depends on WP-02, WP-12. |
| WP-27 | 2a | todo | design | | | vein.job core. Depends on WP-02. |
| WP-28 | 2a | todo | design | | | vein.mail core. Depends on WP-02, WP-12, WP-13. |
| WP-29 | 2a | todo | design | | | vein.mail.smtp. Depends on WP-02. |
| WP-2B | 2a | todo | design | | | vein.testing. Depends on WP-02, WP-12, WP-14, WP-22, WP-23. |
| WP-2C | 2a | todo | design | | | vein.web.record bridge. Depends on WP-02, WP-20, WP-23. |
| WP-2A | 2b | todo | design | | | Generators, veincli and acceptance. Depends on WP-17, WP-1A, WP-1B, WP-20, WP-21, WP-22, WP-23, WP-24, WP-25, WP-26, WP-27, WP-28, WP-29, WP-2B, WP-2C. |
| WP-30 | 3 | todo | design | | | vein.turbo. Depends on WP-2A, WP-11, WP-12, WP-34. |
| WP-31 | 3 | todo | design | | | vein.storage core. Depends on WP-2A, WP-11, WP-13. |
| WP-32 | 3 | todo | design | | | vein.storage media. Depends on WP-2A, WP-11, WP-13. |
| WP-33 | 3 | todo | design | | | vein.storage.s3. Depends on WP-2A, WP-11. |
| WP-34 | 3 | todo | design | | | vein.cable and adapters. Depends on WP-2A, WP-11. |
| WP-35 | 3 | todo | design | | | vein.job recurring, steps, outbox. Depends on WP-2A, WP-27. |
| WP-36 | 3 | todo | design | | | vein.cache db and redis adapters. Depends on WP-2A, WP-19. |
| WP-37 | 3 | todo | design | | | vein.record extras. Depends on WP-2A, WP-20. |
| WP-38 | 3 | todo | design | | | veincli dev loop and more generators. Depends on WP-2A. |
| WP-39 | 3 | todo | design | | | Deploy generator templates. Depends on WP-38. Hand-off (P57): the generated Dockerfile and Kamal config set `VEIN_ENV=production`. |
| WP-40 | 4 | todo | design | | | vein.mailbox. Depends on WP-2A, WP-13, WP-27, WP-28, WP-31. |
| WP-41 | 4 | todo | design | | | vein.richtext. Depends on WP-2A, WP-12, WP-14, WP-20, WP-31. |
| WP-42 | 4 | todo | design | | | Guide, agent skill, package READMEs. Depends on WP-39. |
| WP-3A | 4 | todo | design | | | PostgreSQL sweep. Depends on WP-40, WP-41, WP-42. |
| WP-43 | 4 | todo | design | | | Hardening sweep. Depends on WP-3A. |
| WP-44 | 4 | todo | design | | | Release tooling. Depends on WP-43. |

Status values: `todo` → `claimed` → `in progress` → `review` → `done`
(`blocked` with a reason).
