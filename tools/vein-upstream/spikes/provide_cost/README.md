# Spike S6b: the cost of providing layers per request

> Evidence for ruling S6b at Blood 0.0.22. Not run by the gates; may stop building as pkg/ and examples/ change. Not current guidance.

**Question.** Design 7 provides the controller layers inside `Site.Web.handle`, once per
request. What does providing ten stateless layers and one layer over `Shared<Mutex<T>>` cost per
request? Pass: under 2 µs added per iteration.

**Method.** `bench.blood`, run with `blood bench` (release build, `-O3`) from this folder on an
Apple M5 Pro, macOS (Darwin 27.2), Blood 0.0.22. Ten stateless controller layers
`C0.Live` .. `C9.Live` each need one request service, `Current`, whose layer holds a
`Shared<Mutex<Visit>>` handle, as `vein.web.Current.Live(visit.share())` will. Every benchmark
calls one operation, `C0.show`, which reads and changes the request state.

- `bench_provided_once`: the baseline; all eleven layers provided once, outside the loop.
- `bench_provided_per_iteration`: the measured case; each iteration calls `state.share()`,
  provides the eleven layers and calls `C0.show`.
- `bench_two_layers_per_iteration`: only the state layer and `C0.Live` per iteration.
- `bench_fresh_state_per_iteration`: what a request really adds on top, a new
  `Shared<Mutex<Visit>>` per iteration (as `vein.web.Visit.open` makes one per request) and its
  release.

```sh
blood bench                 # then twice more with --samples 50
```

**Raw numbers** (median and p95 ns per iteration, three runs):

| benchmark | run 1 | run 2 | run 3 |
|---|---|---|---|
| `bench_provided_once` | 11.24 / 12.30 | 14.83 / 25.21 | 9.90 / 10.53 |
| `bench_provided_per_iteration` | 12.73 / 13.39 | 15.05 / 19.25 | 11.02 / 14.07 |
| `bench_two_layers_per_iteration` | 12.32 / 13.25 | 14.62 / 22.01 | 12.33 / 16.54 |
| `bench_fresh_state_per_iteration` | 31.87 / 35.09 | 37.42 / 42.38 | 26.87 / 29.77 |

Peak RSS 2.1 MiB in every run.

**Answer.** Passes by three orders of magnitude. Providing the eleven layers per iteration adds
0.2 to 1.5 ns over providing them once (median against median in the same run); the stateless
layers cost nothing measurable beyond the two-layer case. A fresh `Shared<Mutex<T>>` per request
adds 16 to 22 ns more, which the visit pays once per request whatever the layers do.
Design 7 stands: controller layers stay request-scoped inside `Site.Web.handle`.

This is a best case. Every call is statically visible to the optimiser at `-O3`, so the
stateless layers may be inlined away entirely. In an app the layers are provided around
`http.dispatch` through a derived router, which the optimiser may not see through as well; the
margin (three orders of magnitude) leaves room for that, but the number is not a measurement of
the real request path.
