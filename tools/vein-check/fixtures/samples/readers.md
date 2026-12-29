# Readers fixture

A command is not a sample:

```sh
blood test tools/vein-check
```

A sample that names its source:

<!-- sample: repo:tools/quoted/post.txt -->
```blood
    post.title.clone()
```

A sample that does not:

```blood
let unmarked = 1
```

A comment that is not directly above its fence names nothing:

<!-- sample: unchecked:too far away -->

```blood
let distant = 2
```

A template sample:

<!-- sample: unchecked:illustrates the design -->
```vein-template
<h1><%= post.title %></h1>
```
