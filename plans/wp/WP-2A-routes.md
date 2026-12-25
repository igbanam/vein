# WP-2A-routes — wave 2b Task 2: the route table

Branch `w2b/wp-2a-routes`, cut from `wave-2b` (870f5ea). Plan: `docs/superpowers/plans/2026-12-25-vein-wave-2b.md`, Task 2; brief `plans/wp/briefs/WP-2A-routes-brief.md`.

## Read

`AGENTS.md`; `plans/wp/briefs/COMMON.md`; contracts 2 (`RoutesArgs`, P84) and 12; design 9.16 (`vein routes [--openapi]`); upstream at 0.0.22 (`blood show`): `http.ApiContract`, `http.EndpointContract`, `http.ApiContract.openapi`, `http.ApiContract.to_endpoints`, `http.openapi`, `http.internal.make_contract`, `http.internal.push_endpoint`, `http.internal.mount_endpoints`, `std.json.Value`.

## Scope

`pkg/vein/web/routes.blood`, `pkg/vein/web/routes_tests.blood`, the two lines in contracts 12. No manifest change (`vein.web` already depends on `http`).

## Upstream facts (0.0.22)

- `http.ApiContract { name, prefix, summary, endpoints: Vec<EndpointContract> }`; `EndpointContract.operation` is the bare operation name (`index`), and a mounted child's endpoints are flattened into the root's list with their paths joined (`http.internal.mount_endpoints`): the child service's name is not kept anywhere.
- `http.ApiContract.openapi(c) -> str` is `http.openapi(c.to_endpoints())`; `http.openapi` writes `info` as the fixed `{"title":"API","version":"1.0.0"}`. Neither takes a title or a version.

## What this task did

- `routes_text(contract)`: copies the endpoints, sorts them by path then method name (`std.text.cmp`, bytes), pads the method and path columns to the widest entry, separates columns by two spaces, ends every line with a line feed; one `std.bytes.Bytes` grows linearly. An empty contract gives `""`.
- `routes_openapi(contract, title, version)`: parses upstream's `contract.openapi()` into a `std.json.Value`, replaces `info.title` and `info.version` in place (every other member, and member order, is upstream's), re-encodes with `std.json.encode`. If upstream's text does not parse or has no `info`, it is returned unchanged (no trap).
- Contracts 12: the two signatures with one-line guarantees.

## Rulings

Ruling: the third column of `routes_text` is the bare operation name (`index`), not `service.op` — at 0.0.22 `EndpointContract.operation` is the bare name and `http.internal.mount_endpoints` flattens a mounted child (`Posts` under `Site`) into the root's contract without the child's name, so `<contract.name>.<op>` would print `Site.index` for `Posts.index`, which is false; the path column beside it says which controller — cost if wrong: if the lead wants `service.op`, upstream must keep the mounted service's name (or `routes_text` must take the child contracts too, a seam change); two operations with the same name under different mounts are told apart only by their paths.

Ruling: `routes_openapi` sets `info.title` and `info.version` by rewriting upstream's parsed JSON, not by building a document — upstream's `http.openapi` takes no title or version and writes `"API"`/`"1.0.0"`, while the seam takes both; rewriting one member keeps "the JSON `http.ApiContract.openapi` produces" for everything else (paths, `{name}` parameters, escaping) — cost if wrong: one parse and one encode per `vein routes --openapi`; if upstream later takes a title and version, this becomes a direct call.

Ruling: methods sort by their name text (`DELETE` < `GET` < `PATCH` < `POST` < `PUT`), not by enum order — byte order is the one rule a reader can predict without knowing `http.Method`'s declaration order — cost if wrong: a reader expecting Rails' GET-POST-PATCH-PUT-DELETE grouping sees `DELETE` first on a shared path; generated apps' tests that compare the table follow whatever this prints.

Ruling: columns are padded by byte length — paths come from the app's own route attributes, normally ASCII — cost if wrong: a non-ASCII path misaligns its row by a few columns; nothing breaks.

## Upstream friction (for the lead to copy into `plans/upstream.md`)

- `http.openapi` hard-codes `info.title = "API"` and `info.version = "1.0.0"`; no parameter sets them.
- `EndpointContract` keeps no service name for mounted endpoints, so a route table cannot say `Posts.show`.
