# A README whose samples drifted

This one holds:

<!-- sample: repo:tools/vein-check/fixtures/samples/quoted/post.txt -->
```blood
pub fn Post.heading(post: Post) -> str {
    // ...
}
```

This one names no source:

```blood
post.title.clone()
```

This one quotes a line its source no longer has:

<!-- sample: repo:tools/vein-check/fixtures/samples/quoted/post.txt -->
```blood
pub fn Post.heading(post: Post) -> str {
    post.title.to_upper()
```
