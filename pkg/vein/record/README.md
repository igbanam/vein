# vein.record

## Purpose

Database rows as models: writes with validation, timestamps and optimistic locking, relations
(queries as values), associations, migrations and a schema check, over Blood's `sql` on SQLite and
PostgreSQL. Generated models are plain structs with `sql.Table`, `sql.Row` and
`@derive(vein.record.Model)`. The contract is section 11 of
`docs/design/2026-12-24-vein-contracts.md`.

## Seams

- `Model` (`@derive(vein.record.Model)`, attributes `timestamps`, `lock`, `unique`), `Draft`
  (`@derive(vein.record.Draft)`), `Time` (a UTC instant as nanoseconds in a `BIGINT` column).
- Writes: `create`, `patch`, `destroy`, `require`, `touch`, `increment`; extras `insert_all`,
  `upsert_all`.
- `Relation<T>` from `all<T>()`: `filter`, `order`, `limit`, `offset`, `joins`, `select_columns`,
  `group`, `distinct`, `lock`, `none`, `to_query`; reads `load`, `first`, `count`, `exists`,
  `ids`, `pluck`, `sum`, `min`, `max`, `average`, `each_batch`; `update_all`, `delete_all`.
- Associations: `belongs_to`, `has_many`, `has_one`, `has_many_through`, `has_many_as`,
  `preload`.
- Migrations: `Migration` (`create_table`, `drop_table`, `add_column`, `remove_column`,
  `rename_column`, `change_column_null`, `add_index`, `remove_index`, `add_reference`, `execute`,
  `up_sql`, `down_sql`, `is_empty`), `Column`, `Table`, `migrate`, `rollback`, `pending`, `structure`,
  `check_schema`, `check_times`.
- Extras: `Sealed` (an encrypted column), `signed_id` and `require_signed`, `@derive(vein.record.Enum)`.
- `Error`: `NotFound`, `Invalid(errors)`, `Stale`, `Irreversible { version }`,
  `SchemaMismatch { table, detail }`, `Database(sql.Error)`.

## Guarantees

- Values travel only as bound parameters; identifiers are quoted through `sql.ident`.
- **Optimistic locking** (`lock: true`): `patch` writes `lock_version + 1` under
  `WHERE id = ? AND lock_version = ?`, and `destroy` deletes under the same condition, so of two
  writes from one version only the first takes effect; the other fails `Stale`. Without a lock,
  the last `patch` of a column wins.
- `increment` is one atomic `SET column = column + by`, safe under concurrent increments of one
  row (no lost update). A read-modify-write in app code is not.
- `create` and `patch` validate first (`Invalid`, nothing written). A unique violation becomes
  `Invalid` with `Taken` on the declared unique field (several declared: on each whose value
  exists; none found: `Database(.UniqueViolation)`).
- `insert_all` validates every draft and inserts all or nothing (one transaction when it takes
  more than one statement of 999 values).
- **One migrator at a time**: a `migrate` run is one write transaction (SQLite's write lock; on
  PostgreSQL also `pg_advisory_xact_lock(8342001)`); a failing migration undoes the whole run. An
  applied migration whose rendered SQL changed fails `MigrationMismatch`; a pending migration
  older than the newest applied one is refused before anything runs, with a hint to renumber it.
- A migration that runs no statement (`Migration.is_empty`: no operation, as `vein generate
  migration` writes it, or only blank `execute`s) is skipped: not applied, not recorded in
  `schema_migrations`, still listed by `pending`. Once it has an operation it applies and is
  recorded like any other (ruling R18).
- On PostgreSQL every Vein write transaction runs at READ COMMITTED whatever the server's
  default. Every PostgreSQL statement of this package was run on PostgreSQL 19.0 and 15.20 by
  `tools/vein-pg`: Vein recommends 19 and works from 15.
- A delete refused by a foreign key is `Database(.ForeignKeyViolation)` on every supported server
  (PostgreSQL 18 and later answer SQLSTATE 23001 for `ON DELETE RESTRICT`; Vein reads it back).
- `count` of a grouped relation is the number of groups, and `each_batch` walks one row per group
  (the smallest key), on both dialects.
- `require_signed` answers `NotFound` for every failure (another purpose or model, tampered,
  expired, a missing row).

## Limits

- `Relation.lock` (`FOR UPDATE`) renders on PostgreSQL only (nothing on SQLite, whose write lock
  serialises writers); run it inside `sql.tx_write`. PostgreSQL refuses it with `group` or
  `distinct`.
- On PostgreSQL, `load` of whole rows grouped by a column other than the key is refused (42803);
  SQLite answers arbitrary rows.
- `Column.Integer` is `INTEGER` (int4) on PostgreSQL: a key over 2^31 needs a hand migration.
- Migrations are refused out of order (Rails would run them): renumber interleaved migrations.
- `Sealed` binds a value to its purpose, not its row: a column writer can swap ciphertexts
  between rows of one purpose; seal a value that includes the row id to bind it.
- A signed id made without an expiry lasts as long as the signing key; renaming a model
  invalidates its signed ids.
- `structure()` on PostgreSQL leaves out views, triggers, functions and `serial` sequences.
- `check_times` covers `created_at` and `updated_at`; another `Time` field in a `TEXT` column is
  refused on read, and caught by `check_schema` only when it declares
  `@sql.Table(sql_type: "BIGINT")`.
- A request parameter cannot be read as a `Time` directly (`vein.web.Params` has no `Time`
  reading: the two packages do not depend on each other).
