// First Pulse: a terminal that types the planned first run of `vein`.
// The script and its helpers are pure (FIRST_PULSE, commandsOf, stepsOf, lineHtml,
// transcriptHtml); initTerminal wires them to the page (ruling R3).

/** @typedef {{kind: 'cmd'|'out', text: string}} Entry */

/** The planned first run: `vein new` prints the banner, then a scaffold, a migration, the tests
 *  and the dev loop. Output illustrates the design; file names and wording may change. */
export const FIRST_PULSE = [
  { kind: 'cmd', text: 'vein new hello' },
  {
    kind: 'out',
    text: [
      '       ╲ ╲   ╱ ╱',
      '        ╲ ╲ ╱ ╱',
      '         ╲ ╳ ╱',
      '          ╲ ╱',
      '           V',
      '',
      '  vein — Blood on Rails',
      '',
      '  ✓ Application created',
      '  ✓ Routes configured',
      '  ✓ Database initialised',
      '',
      '  Your application has a pulse.',
    ].join('\n'),
  },
  { kind: 'cmd', text: 'cd hello' },
  { kind: 'cmd', text: 'vein generate scaffold Post title:str body:str' },
  {
    kind: 'out',
    text: [
      '  create  app/models/post.blood',
      '  create  app/controllers/posts.blood',
      '  create  app/views/posts/index.html.vein',
      '  create  app/views/posts/show.html.vein',
      '  create  app/views/posts/form.html.vein',
      '  create  db/migrate/20261225120000_create_posts.blood',
      '  update  app/site.blood',
      '  update  db/migrations.blood',
    ].join('\n'),
  },
  { kind: 'cmd', text: 'vein db migrate' },
  {
    kind: 'out',
    text: [
      '  build    hello',
      '  run      hello db migrate',
      '  migrate  20261225120000_create_posts',
    ].join('\n'),
  },
  { kind: 'cmd', text: 'vein test' },
  {
    kind: 'out',
    text: [
      '  views  app/views → gen/views',
      '  ✓ the posts page lists every post',
      '  ✓ a post without a title is not saved',
      '  ✓ creating a post redirects to it',
    ].join('\n'),
  },
  { kind: 'cmd', text: 'vein dev' },
  {
    kind: 'out',
    text: [
      '  watch  app/ config/ assets/',
      '  serve  http://localhost:3000',
      '  Save a file: Vein rebuilds and restarts the app.',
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

/** One output line as HTML: escaped, with the banner's V and every ✓ marked for colour. */
export function lineHtml(text) {
  if (V_LINE.test(text)) return `<span class="t-v">${text}</span>`;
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
