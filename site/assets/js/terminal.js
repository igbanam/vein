// First Pulse: a terminal that types a first run of `vein` 0.8.0.
// The script and its helpers are pure (FIRST_PULSE, commandsOf, stepsOf, lineHtml,
// transcriptHtml); initTerminal wires them to the page (ruling R3).

/** @typedef {{kind: 'cmd'|'out', text: string}} Entry */

/** A first run of v0.8.0: a new app, a scaffold whose body is rich text (with its editor),
 *  sign-in, the database, the tests and the dev loop. Every line is what `vein` 0.7.0 printed in
 *  a scratch app on 2026-12-30 (built from the wave-5 trunk at 985f0f8, the merge of its Task 8a, Vein read by
 *  `--vein-path`, so each command also printed a `Setting BLOOD_PKG_ALLOW_LOCAL=1` line, left
 *  out), and `vein` 0.8.0 printed the same lines on 2027-01-01 (built from the branch `up30` at
 *  19e26ba, Vein read by `--vein-path` at 0da35cb; `vein new` also printed which commit the app
 *  builds against, left out like the `Setting` lines; only the migrations' timestamps differed);
 *  the output is shortened, and a line that starts with `…` says what was left out
 *  (the counts are real). Keep it in step with the static transcript in index.html, and run the
 *  commands again when a version changes. */
export const FIRST_PULSE = [
  { kind: 'cmd', text: 'vein new hello' },
  {
    kind: 'out',
    text: [
      '  create  package.blood',
      '  create  main.blood',
      '  create  app/site.blood',
      '  … 44 more files, the deploy files among them, and 3 notes',
      '  create  config/master.key (keep it secret; it is never printed)',
      '  create  config/credentials.enc',
      'pkg: 40 verified dependencies',
      'locked: blood pkg lock',
    ].join('\n'),
  },
  { kind: 'cmd', text: 'cd hello' },
  { kind: 'cmd', text: 'vein generate scaffold Post title:str body:rich_text' },
  {
    kind: 'out',
    text: [
      '  create  app/models/post.blood',
      '  create  db/migrate/20261230123825_create_posts.blood',
      '  create  db/migrate/20261230123826_create_vein_rich_texts.blood',
      '  create  app/controllers/posts.blood',
      '  … 6 more files: five views and the tests',
      '  create  assets/vendor/lexxy.js',
      "  … 10 more files: the editor's stylesheets, licence and notices, its upload script, its route and tests",
      '  edit    package.blood',
      '  edit    db/migrations.blood',
      '  edit    main.blood',
      '  edit    app/site.blood',
      '  edit    config/importmap.toml',
      '  edit    config/app.toml',
      '  … 4 notes, and the dependencies locked again',
    ].join('\n'),
  },
  { kind: 'cmd', text: 'vein generate authentication' },
  {
    kind: 'out',
    text: [
      '  create  app/mailers/mail.blood',
      '  create  app/models/user.blood',
      '  create  db/migrate/20261230123827_create_users.blood',
      '  … 11 more files, 6 edits, 11 notes, and the dependencies locked again',
    ].join('\n'),
  },
  { kind: 'cmd', text: 'vein db migrate' },
  {
    kind: 'out',
    text: [
      'build: hello is missing or older than its sources, building it first',
      'views: compiled 14 templates into gen/views (16 files written, 0 unchanged)',
      'assets: 18 files (1235214 bytes) into public/assets',
      'ok: built hello.main -> hello',
      'build: wrote hello',
      '6 migrations applied',
    ].join('\n'),
  },
  { kind: 'cmd', text: 'vein test' },
  {
    kind: 'out',
    text: [
      '  … 4 lines: the views checked, and the cases of the one fuzz test',
      'ok listed=0 picked=186 executed=186 passed=186 failed=0 skipped=0 refused=0',
    ].join('\n'),
  },
  { kind: 'cmd', text: 'vein dev' },
  {
    kind: 'out',
    text: [
      'dev: watching app/, db/, config/, assets/ and main.blood every 500 ms; Ctrl-C stops',
      'views: compiled 14 templates into gen/views (0 files written, 15 unchanged)',
      'assets: 18 files (1235214 bytes) into public/assets',
      'dev: building hello (build 1)…',
      '  … the build, and the server\'s two start-up records',
      'dev: build 1 serves on port 3000',
    ].join('\n'),
  },
];

/** The commands of a script, one per line (what the copy button puts on the clipboard). */
export function commandsOf(script) {
  return script.filter((e) => e.kind === 'cmd').map((e) => e.text).join('\n');
}

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escape = (s) => s.replace(/[&<>"]/g, (c) => ESCAPES[c]);
const V_LINE = /^[ ╲╱╳V]*[╲╱╳V][ ╲╱╳V]*$/;

const NOTE_LINE = /^\s*…/;
const OK_LINE = /^(ok\b.*|\d+ migrations? applied)$/;

/** One output line as HTML: escaped. A line that starts with `…` stands for lines left out and
 *  is muted; a line that reports success is marked; a V banner and every ✓ keep their colour. */
export function lineHtml(text) {
  if (V_LINE.test(text)) return `<span class="t-v">${text}</span>`;
  if (NOTE_LINE.test(text)) return `<span class="t-note">${escape(text)}</span>`;
  if (OK_LINE.test(text)) return `<span class="t-pass">${escape(text)}</span>`;
  return escape(text).replaceAll('✓', '<span class="t-ok">✓</span>');
}

/** The prompt shown before a command typed in `dir`. */
function promptHtml(dir) {
  return `<span class="t-dir">${escape(dir)}</span> <span class="t-prompt">$</span> `;
}

/** The working folder after a command (only `cd NAME` changes it). */
function nextDir(dir, cmd) {
  const m = /^cd\s+(\S+)$/.exec(cmd);
  return m ? `${dir}/${m[1]}` : dir;
}

/** The whole transcript as HTML lines joined by \n (the static fallback and the size guide). */
export function transcriptHtml(script) {
  const lines = [];
  let dir = '~';
  for (const e of script) {
    if (e.kind === 'cmd') {
      lines.push(promptHtml(dir) + `<span class="t-cmd">${escape(e.text)}</span>`);
      dir = nextDir(dir, e.text);
    } else {
      for (const line of e.text.split('\n')) lines.push(lineHtml(line));
    }
  }
  return lines.join('\n');
}

/**
 * The script as timed steps. Each step waits `wait` ms, then does `op`:
 * `prompt` (a new command line in folder `dir`), `char` (type `text`), `enter`, `line` (print
 * `text`). Typing rhythm is a fixed pattern, so the same script always plays the same way.
 */
export function stepsOf(script) {
  const steps = [];
  let dir = '~';
  let first = true;
  for (const e of script) {
    if (e.kind === 'cmd') {
      steps.push({ op: 'prompt', dir, wait: first ? 250 : 650 });
      first = false;
      [...e.text].forEach((ch, i) => {
        steps.push({ op: 'char', text: ch, wait: ch === ' ' ? 70 : 34 + ((i * 37) % 5) * 9 });
      });
      steps.push({ op: 'enter', wait: 260 });
      dir = nextDir(dir, e.text);
    } else {
      e.text.split('\n').forEach((line, i) => {
        steps.push({ op: 'line', text: line, wait: i === 0 ? 320 : 55 });
      });
    }
  }
  return steps;
}

const CURSOR = '<span class="t-cursor" aria-hidden="true"></span>';

/**
 * Wires a terminal. Parts inside `root` (all optional but the screen):
 *   [data-terminal-screen]  the static transcript (kept for screen readers and as the size guide)
 *   [data-terminal-replay]  replay button; [data-terminal-copy] copy-the-commands button
 *   [data-terminal-status]  a polite live region for "Copied"
 * Plays when it scrolls into view, pauses when it leaves or the tab is hidden, and prints
 * everything at once when the reader prefers reduced motion.
 */
export function initTerminal(root, script = FIRST_PULSE) {
  if (root.dataset.terminalReady) return;
  const screen = root.querySelector('[data-terminal-screen]');
  if (!screen) return;
  root.dataset.terminalReady = 'true';
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const replay = root.querySelector('[data-terminal-replay]');
  const copy = root.querySelector('[data-terminal-copy]');
  const status = root.querySelector('[data-terminal-status]');

  screen.innerHTML = transcriptHtml(script);
  screen.classList.add('is-ghost');
  const live = doc.createElement('pre');
  live.className = 'terminal__screen terminal__live';
  live.setAttribute('aria-hidden', 'true');
  screen.after(live);

  const steps = stepsOf(script);
  const motion = win.matchMedia?.('(prefers-reduced-motion: reduce)');
  let lines = [];
  let typed = '';
  let dir = '~';
  let at = 0;
  let timer = 0;
  let visible = false;

  const setState = (s) => { root.dataset.state = s; };
  const draw = (cursor) => {
    const out = lines.slice();
    if (cursor) out[out.length - 1] = (out[out.length - 1] ?? '') + CURSOR;
    live.innerHTML = out.join('\n');
  };
  const apply = (step) => {
    if (step.op === 'prompt') {
      dir = step.dir;
      typed = '';
      lines.push(promptHtml(dir));
    } else if (step.op === 'char') {
      typed += step.text;
      lines[lines.length - 1] = promptHtml(dir) + `<span class="t-cmd">${escape(typed)}</span>`;
    } else if (step.op === 'line') {
      lines.push(lineHtml(step.text));
    }
  };
  const finish = () => {
    win.clearTimeout(timer);
    while (at < steps.length) apply(steps[at++]);
    draw(!motion?.matches);
    setState('done');
  };
  const tick = () => {
    if (at >= steps.length) { finish(); return; }
    apply(steps[at++]);
    draw(true);
    schedule();
  };
  const schedule = () => {
    win.clearTimeout(timer);
    if (at >= steps.length) { finish(); return; }
    timer = win.setTimeout(tick, steps[at].wait);
  };
  const pause = () => {
    if (root.dataset.state !== 'playing') return;
    win.clearTimeout(timer);
    setState('paused');
  };
  const play = () => {
    if (motion?.matches) { finish(); return; }
    if (root.dataset.state === 'done') return;
    setState('playing');
    schedule();
  };
  const restart = () => {
    win.clearTimeout(timer);
    lines = [];
    typed = '';
    at = 0;
    if (motion?.matches) { finish(); return; }
    draw(true);
    setState('idle');
    if (visible) play();
  };

  // Before it is seen: an empty prompt with a cursor (or everything, with reduced motion).
  if (motion?.matches) finish();
  else { lines = [promptHtml('~')]; draw(true); lines = []; setState('idle'); }

  motion?.addEventListener?.('change', () => { if (motion.matches) finish(); });

  if ('IntersectionObserver' in win) {
    const io = new win.IntersectionObserver((entries) => {
      for (const e of entries) {
        visible = e.isIntersecting;
        if (visible && doc.visibilityState !== 'hidden') play();
        else pause();
      }
    }, { threshold: 0.35 });
    io.observe(root);
  } else {
    visible = true;
    play();
  }
  doc.addEventListener('visibilitychange', () => {
    if (doc.visibilityState === 'hidden') pause();
    else if (visible) play();
  });

  if (replay) {
    replay.hidden = false;
    replay.addEventListener('click', restart);
  }
  if (copy) {
    copy.hidden = false;
    const label = copy.querySelector('span') ?? copy;
    const idle = label.textContent;
    let reset = 0;
    copy.addEventListener('click', async () => {
      let ok = false;
      try {
        await win.navigator.clipboard.writeText(commandsOf(script));
        ok = true;
      } catch {
        ok = false;
      }
      const word = ok ? 'Copied' : 'Copy failed';
      label.textContent = word;
      if (status) status.textContent = ok ? 'Commands copied' : 'Copy failed';
      copy.dataset.state = ok ? 'done' : 'failed';
      win.clearTimeout(reset);
      reset = win.setTimeout(() => {
        label.textContent = idle;
        if (status) status.textContent = '';
        delete copy.dataset.state;
      }, 1800);
    });
  }
}
