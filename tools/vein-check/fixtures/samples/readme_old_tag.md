# A README left behind by a release

`package.blood`:

```text
Package {
    name: "veinhost"
    deps: [
        Dep { name: "veincli", source: .Git { url: "https://github.com/igbanam/vein.git", tag: "v0.5.0", path: "apps/vein" } }
    ]
}
```

Put the resulting `vein` on your `PATH`; `vein about` prints `vein 0.5.0`.
