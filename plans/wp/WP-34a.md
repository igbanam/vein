# WP-34a: `vein.cable` core, SSE and signed streams (wave 3 Task 2)

Branch `w3/wp-34a`, cut from `wave-3` at b04ff8d. Brief `plans/wp/briefs/WP-34a-brief.md`.

## Read

AGENTS.md; `plans/wp/briefs/COMMON.md` (Wave 3 conventions); the brief; STATUS row WP-34; ledger
"Wave 2d" and "Wave 3 (lead)" (W3-1..W3-32, PF-0..PF-28, S12, S13, W3-19a); design 9.13, 7, 10.4;
contracts 20, 1, 4, 24; the Task 2 plan text; upstream `http.SseHub` (`server/sse_hub.blood`),
`http.Outcome`, `http.RequestMeta`, `http.Request`, `sql`, `vein.crypto.Keys` at 0.0.23.

## Scope

`pkg/vein/cable/`: `listeners.blood` (`Listeners.Memory`), `memory.blood` (`PubSub.Memory`),
`db.blood` (`PubSub.Db`, `schema_sql`, the PF-11 functions), `signed.blood` (`signed_stream`,
`stream_path`, the token reader), `streams.blood` (`routes`, `answer`, `forget`, `pump`), tests
beside each, `conformance/pubsub_sql_tests.blood`, `fuzz_tests.blood`.

## Rulings

(Filled in as the work goes.)
