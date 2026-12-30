# vein-accept

## Purpose

`vein_accept` is the end-to-end acceptance tool (design 9.16, gate 8): it builds `vein` from the
workspace, makes apps with `vein new` (full and `--api`, SQLite and PostgreSQL), runs every
generator, `vein ci`, `vein check`, `vein test` and `vein build` on them, starts their servers and
workers, and checks what they answer. The trunk verifier runs it after every merge.

## Seams

```text
blood run vein_accept.main [-- [--plan] [--verbose] [--keep] [--published]
                               [--vein-rev REV | --vein-tag TAG]
                               [--postgres-url URL | --postgres-url-file PATH]]
```

- `--plan`: print the steps and run nothing.
- `--keep`: keep the temporary folder (and, with a server, the databases) for inspection.
- `--vein-rev`, `--vein-tag`, `--published`: make the apps fetch Vein from the repository instead of
  the workspace (after a tag is pushed).
- `--postgres-url URL` or `--postgres-url-file PATH`: also run the PostgreSQL steps on that
  server. 82 steps in all: without a server the 46 PostgreSQL steps are `blocked`, never `ok`.

The full SQLite app also checks the rich-text editor (wave 5): before its first `rich_text` field
neither it nor the `--api` app has any of the editor's files, pins, embed route or setting, and
its pages' policy names no `img-src`; after `generate scaffold Article title:str body:rich_text` it
has all of them; its served editor page carries `<lexxy-editor` and `img-src 'self' blob:`; and a
file uploaded as the editor's upload script uploads it, posted to `POST /vein/richtext/embeds`
(200, `{"ref","url"}`), then sent in a form as Lexxy's `<action-text-attachment sgid>`, is drawn
by the show page as an embed and opened again in the edit page's `<lexxy-editor>`.

Exit codes: 0 when every step passed, 1 when one failed or the run could not be prepared, 2 for a
usage error.

## Guarantees

- In the default mode `vein` is built from the workspace's committed HEAD and the apps use
  `--vein-path` to it: uncommitted changes are not included (the plan line says so).
- Everything runs in a new temporary folder outside the workspace, with its own Blood store; it is
  removed after the run, passing or failing, unless `--keep`. Folders of this tool older than a
  day are removed first.
- A child gets none of the apps' setting variables from this process and no `*_MASTER_KEY`; each
  child step has a 10-minute limit. The server's URL is redacted: never printed, never in a step's
  title or a child's arguments, and an unknown argument is not repeated in a usage error (it may
  hold a password).

## Limits

- With `--keep` after a `--postgres-url` run, the kept folder's `.env` files hold the server's
  password (mode 0600); delete the folder when done.
- It reuses the workspace's store for `vein build`; a fresh build of the same app takes longer.
