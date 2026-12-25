# blog: agent guide

A Vein app (a Rails-like framework written in Blood). Read this first.

## Commands

- `vein check`: compiles any templates, then `blood check`, `blood lint` and Vein's own checks.
- `vein test`: compiles any templates, then the app's tests (`blood test`).
- `vein generate model|controller|resource|scaffold|migration NAME field:type ...`: writes source
  and edits the files at their `// vein:...` anchors. Keep the anchor comments.
- `vein db migrate`, `vein routes`, `vein build`: migrate, list the routes, build the binary.

## Where things live

- `main.blood`: the process entry: settings, keys, logging and the admin commands
  (`blog serve`, `blog db ...`, `blog jobs work`, `blog routes`).
- `app/site.blood`: the root service `Site` (every route) and `Site.Web`, the request path.
- `app/controllers/`: one service and its `.Live` layer per controller.
- `app/models/`: records. `db/migrate/`: one migration per file, listed in `db/migrations.blood`.
- `app/views/`: `.html.vein` templates, compiled into `gen/` (not committed) by `vein views build`.
- `app/jobs.blood`: the jobs. `app/test_layers.blood`: the provide list every test copies.
- `config/app.toml`: settings per environment. `config/credentials.enc`: secrets, opened with
  `config/master.key` or `VEIN_MASTER_KEY`; never commit the key or print it.
- `public/`: error pages and static files. `assets/`: stylesheets and scripts.

Tests are sentences in `*_tests.blood` beside the source they test.
