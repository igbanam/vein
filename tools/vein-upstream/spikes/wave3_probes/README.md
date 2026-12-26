# Wave 3 Step 5 probes: tick, SSE framing, image pixels, preview tools

> Evidence for wave 3, Task 1, Step 5 at Blood 0.0.23 (2026-12-26). Recorded runs, not package
> tests: `tick` opens a loopback port and `media` runs real tools (PF-21, Global "package tests
> open no port"). Not run by the gates; may stop building as Blood changes.

A standalone package pinned to 0.0.23, depending on `http` and `image`.

```sh
# from a scratch copy of this folder, outside the checkout, with its own store
export PATH=$HOME/.blood/toolchains/v0.0.23:$PATH
export BLOOD_DB=<tmp>/stores/p
blood pkg lock
blood build wave3_probes.main --release -o <tmp>/bin/w3p
<tmp>/bin/w3p tick
<tmp>/bin/w3p media <tmp>/media
```

The `media` inputs and the shell references, typed in `<tmp>/media`:

```sh
ffmpeg -nostdin -v error -y -f lavfi -i testsrc=duration=2:size=64x48:rate=10 -pix_fmt yuv420p in.mp4
ffmpeg -nostdin -v error -ss 1 -i in.mp4 -frames:v 1 -f image2 -c:v png ref.png
ffprobe -v error -print_format json -show_streams -show_format in.mp4 > ref.json
ffmpeg -nostdin -v error -f lavfi -i color=c=red:s=3x2 -frames:v 1 -pix_fmt rgb24 rgb.png
ffmpeg -nostdin -v error -f lavfi -i "color=c=red@0.5:s=3x2,format=rgba" -frames:v 1 -pix_fmt rgba rgba.png
ffmpeg -nostdin -v error -f lavfi -i color=c=gray:s=3x2 -frames:v 1 -pix_fmt gray gray.png
pdftoppm -png -singlefile -r 72 -f 1 -l 1 one.pdf ref-pdf
```

`one.pdf` is written by hand (a 144 × 72 pt page with one filled red rectangle, no `xref`
table):

```
%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 144 72] /Contents 4 0 R >>
endobj
4 0 obj
<< /Length 35 >>
stream
1 0 0 rg 10 10 50 30 re f
endstream
endobj
trailer
<< /Root 1 0 R /Size 5 >>
%%EOF
```

Tools: `/opt/homebrew/bin/ffmpeg`, `ffprobe`, `pdftoppm`. Machine: Apple M5 Pro, macOS (Darwin
27.2).

## 1. The tick runs only when `tick_ms` is set (for Task 2)

`tick.blood` serves an exchange through `http.BoundServer.bind(http.ServerConfig { tick_ms })`
and `http.BoundServer.run` (the path `vein.web.serve` takes), stopped by
`ServerHandle.shutdown()` from another task, and counts `http.Ticker.on_tick` calls.

```
tick_ms None: 0 ticks in 800 ms
tick_ms Some(100): 9 ticks in 800 ms
```

(The ticking run lasts a little longer than 800 ms: the wait starts after the SSE read below.)
So `Site.Tick` never runs unless `ServerConfig.tick_ms` is set (W3-3).

## 2. How `http.SseHub.publish` frames a `data` holding `\n` (for Task 2)

In the ticking run, a raw socket opens `/live` (an `add_stream` route answered
`Outcome.Sse { head: ResponseHead.sse() }` after `SseHub.subscribe`), and the tick publishes
`SseFrame { event: "probe", id: "7", data: "one\ntwo\n\nfour\n" }` once. The bytes on the wire
(`\r` and `\n` made visible, one wire line per printed line):

```
HTTP/1.1 200 OK\r\n
Date: Sat, 26 Dec 2026 07:41:58 GMT\r\n
Content-Type: text/event-stream\r\n
Cache-Control: no-cache\r\n
X-Accel-Buffering: no\r\n
Connection: close\r\n
\r\n
event: probe\n
id: 7\n
data: one\n
data: two\n
data: \n
data: four\n
data: \n
\n
```

Every `\n` in `data` starts a new `data:` line, an empty line included, and a trailing `\n` gives
a final empty `data: ` line; the frame ends with a blank line. A WHATWG client therefore
rebuilds `one\ntwo\n\nfour\n` exactly (data lines joined with `\n`, last `\n` removed). So the
cable may publish a Turbo Stream's multi-line HTML as one frame's `data` without escaping; the
body is written close-delimited (`Connection: close`, no chunking).

## 3. `image.Image.pixels` layout (for Task 9)

`image.decode(bytes, image.Caps {})` and `image.probe` on PNGs made by `ffmpeg`:

```
rgb.png:  format=Format.Png w=3 h=2 channels=3 has_alpha=false; Image.w=3 Image.h=2 pixels.len=24 first bytes=[252,0,0,255,252,0,0,255,252,0,0,255]
rgba.png: format=Format.Png w=3 h=2 channels=4 has_alpha=true;  Image.w=3 Image.h=2 pixels.len=24 first bytes=[255,0,0,127,255,0,0,127,255,0,0,127]
gray.png: format=Format.Png w=3 h=2 channels=1 has_alpha=false; Image.w=3 Image.h=2 pixels.len=24 first bytes=[128,128,128,255,128,128,128,255,128,128,128,255]
out-pdf.png (pdftoppm): format=Format.Png w=144 h=72 channels=3 has_alpha=false; Image.w=144 Image.h=72 pixels.len=41472
```

`Image.pixels` is always 8-bit RGBA, 4 bytes per pixel, row-major from the top-left, with no row
padding: `pixels.len() == w * h * 4`, pixel (x, y) at `(y * w + x) * 4`. A source without alpha
decodes with alpha 255; grey decodes to R = G = B. The source's channel count and alpha are only
in `image.Header` (`channels`, `has_alpha`). (The 252 in `rgb.png` is ffmpeg's colour conversion
of `red`, not the decoder.)

## 4. The preview tools through `std.sys.Command` (for Task 9; PF-17)

`media.blood` runs each tool with `std.sys.Process.run_status(std.sys.Command { program: <name>,
args, cwd: <media>, env: .Some(["PATH=/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin"]),
stdout, stderr: .Capture, timeout_ns: 30 s })` (W3-19's shape) and compares the result with the
shell reference byte for byte:

```
ffmpeg: status=code(0) timed_out=false stderr="" elapsed_ms=27
out.png (2421 bytes) vs ref.png (2421 bytes): identical
ffmpeg: status=code(0) timed_out=false stderr="" elapsed_ms=28
pipe.png (2421 bytes) vs ref.png (2421 bytes): identical
ffprobe: status=code(0) timed_out=false stderr="" elapsed_ms=23
probe.json (2625 bytes) vs ref.json (2625 bytes): identical
pdftoppm: status=code(0) timed_out=false stderr="" elapsed_ms=13
out-pdf.png (228 bytes) vs ref-pdf.png (228 bytes): identical
```

- `ffmpeg -nostdin -v error -ss 1 -i in.mp4 -frames:v 1 -f image2 -c:v png out.png` (stdout
  `.Null`) writes the same PNG as the shell, byte for byte.
- The same frame written to stdout (`-f image2pipe -c:v png -`) with
  `stdout: .File { path: <media>/pipe.png }` is also byte-identical: `Stream.File` carries binary
  stdout intact.
- `ffprobe -v error -print_format json -show_streams -show_format in.mp4` with
  `stdout: .File { path: <media>/probe.json }` is byte-identical to `> ref.json`.
- `pdftoppm -png -singlefile -r 72 -f 1 -l 1 one.pdf out-pdf` works on the hand-written PDF
  (no `xref` table; no warning printed with `stderr` captured) and writes `out-pdf.png`
  (144 × 72 at 72 dpi, the page size), identical to the shell's.

### `program` is found on the parent's `PATH`, not on `env`'s

The same binary started with a `PATH` that lacks `/opt/homebrew/bin`
(`/usr/bin/env PATH=/usr/bin:/bin <tmp>/bin/w3p media <tmp>/media`):

```
ffmpeg: could not run
out.png vs ref.png: a file is missing
ffmpeg: could not run
pipe.png (0 bytes) vs ref.png (2421 bytes): DIFFERENT
ffprobe: could not run
probe.json (0 bytes) vs ref.json (2625 bytes): DIFFERENT
pdftoppm: could not run
```

`run_status` fails (the program is not found) although the child's `env` carries a `PATH` that
holds it: a bare `program` name is looked up on the **calling** process's `PATH`, and `env` is
only what the child sees. Also, a `Stream.File` target is created (empty) even when the program
never starts. So W3-19's "runs `ffmpeg`, `ffprobe` and `pdftoppm` by name with
`env: .Some(["PATH=..."])`" finds the tools only when the app's own `PATH` holds them; to make the
fixed `PATH` decide, `Previewer.Tools` must resolve the name itself against the fixed folders
(first `<dir>/<name>` that exists) and pass the absolute path as `program`, and must treat a
`Stream.File` output as untrusted when the run failed (remove the folder, as W3-19 already says).
